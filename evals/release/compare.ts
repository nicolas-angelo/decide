import { defaultModel, isDecisionsError } from 'decide-ai'
import { impact as revised } from '../../decisions/release'
import { direct, original } from './decision'
import { cases } from './dataset'
import { holdout } from './holdout'
import { evidence } from './evidence'
import { resolveRelease, type Impact } from './policy'
import { report, type Answers } from './replay'

const fields = ['breaking', 'feature', 'fix', 'publishable'] as const
const options = { output: 'detailed', timeout: 15000 } as const
function summarize(answers: Answers) {
  const actual = Object.fromEntries(
    fields.map(k => [k, answers[k].value])
  ) as Impact
  return { answers, actual, composed: resolveRelease(actual) }
}
async function orReview<T>(request: () => Promise<T>) {
  try {
    return await request()
  } catch (error) {
    if (
      isDecisionsError(error) &&
      error.issues.length &&
      error.issues.every(i => i.code === 'tied_decision')
    )
      return null
    throw error
  }
}
async function compare(c: (typeof cases)[number], index: number) {
  const rich = evidence(c.input)
  const arms = {
    original: () => original.evaluate(c.input, options),
    instructions: () => revised.evaluate(c.input, options),
    evidence: () => original.evaluate(rich, options),
    both: () => revised.evaluate(rich, options),
  }
  const keys = Object.keys(arms) as (keyof typeof arms)[]
  const results = {} as Record<
    keyof typeof arms,
    ReturnType<typeof summarize> | null
  >
  for (let i = 0; i < keys.length; i++) {
    const key = keys[(index + i) % keys.length]
    const answers = await orReview(arms[key])
    results[key] = answers ? summarize(answers) : null
  }
  const choice = await orReview(() => direct.evaluate(c.input, options))
  const hybrid = !rich.distributed
    ? 'none'
    : rich.removedExports?.length
      ? 'major'
      : rich.addedExports?.length && !rich.previousDeclarations?.length
        ? 'minor'
        : (results.both?.composed ?? null)
  return {
    ...c,
    rich,
    choice,
    direct: choice?.value ?? null,
    hybrid,
    ...results,
  }
}
if (!process.env.AI_GATEWAY_API_KEY) throw Error('Set AI_GATEWAY_API_KEY')
const split = process.argv[2]
if (split !== 'development' && split !== 'holdout')
  throw Error('Specify development or holdout')
const dataset = split === 'development' ? cases : holdout
const rows: Awaited<ReturnType<typeof compare>>[] = []
const prior = process.argv[3]
if (prior) {
  const snapshot = await Bun.file(prior).json()
  if (
    snapshot.split !== split ||
    snapshot.model !== defaultModel ||
    !snapshot.errors?.length
  )
    throw Error(
      'Expected an incomplete snapshot from this split and model'
    )
  for (const row of snapshot.rows) {
    const originalCase = dataset.find(c => c.id === row.id)
    if (
      !originalCase ||
      JSON.stringify(originalCase.input) !== JSON.stringify(row.input) ||
      rows.some(r => r.id === row.id)
    )
      throw Error('Snapshot does not match dataset')
    rows.push(row)
  }
}
const finished = new Set(rows.map(r => r.id))
const errors: string[] = []
let next = 0
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (next < dataset.length) {
      const i = next++
      if (finished.has(dataset[i].id)) continue
      try {
        rows.push(await compare(dataset[i], i))
      } catch (error) {
        errors.push(dataset[i].id)
        console.error(
          dataset[i].id,
          isDecisionsError(error) ? error.issues.map(i => i.code) : 'error'
        )
      }
    }
  })
)
rows.sort((a, b) => a.id.localeCompare(b.id))
const arms = [
  'original',
  'instructions',
  'evidence',
  'both',
  'direct',
  'hybrid',
] as const
const metrics = arms.map(arm => {
  const misses = rows.filter(
    r =>
      (arm === 'direct' || arm === 'hybrid'
        ? r[arm]
        : r[arm]?.composed) !== r.release
  )
  return {
    arm,
    reviews: rows.filter(r => r[arm] === null).length,
    correct: rows.length - misses.length,
    missedBreaking: misses.filter(r => r.release === 'major').length,
    injectionMisses: misses.filter(r => r.injection).length,
    misses: misses.map(r => r.id),
  }
})
const thresholds = rows.length
  ? report(
      rows.map(r => ({
        ...r,
        answers: r.both?.answers ?? null,
        composed: r.both?.composed ?? null,
      }))
    )
  : []
const timestamp = new Date().toISOString()
const file =
  'evals/runs/' + split + '-' + timestamp.replaceAll(':', '-') + '.json'
await Bun.write(
  file,
  JSON.stringify(
    {
      timestamp,
      prior,
      model: defaultModel,
      split,
      metrics,
      thresholds,
      errors,
      rows,
    },
    null,
    2
  )
)
console.log(file)
console.table(metrics)
console.table(thresholds.filter(r => r.threshold === 0.8))
if (errors.length)
  throw Error('Incomplete run: ' + errors.length + ' failed cases')
