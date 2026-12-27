import { test, expect } from 'bun:test'
import { defaultModel } from 'decide-ai'
import { impact } from '../../decisions/release'
import { direct } from './decision'
import { cases } from './dataset'
import { conventional, resolveRelease, type Impact } from './policy'

const fields = ['breaking', 'feature', 'fix', 'publishable'] as const
async function assess(c: (typeof cases)[number]) {
  const options = { output: 'detailed', timeout: 15000 } as const
  const start = performance.now()
  const answers = await impact.evaluate(c.input, options)
  const split = performance.now()
  const choice = await direct.evaluate(c.input, options)
  const actual: Impact = {
    breaking: answers.breaking.value,
    feature: answers.feature.value,
    fix: answers.fix.value,
    publishable: answers.publishable.value,
  }
  return {
    ...c,
    answers,
    actual,
    choice,
    composed: resolveRelease(actual),
    direct: choice.value,
    baseline: conventional(c.input.commit),
    composedMs: split - start,
    directMs: performance.now() - split,
  }
}
test('release impact on synthetic package changes', async () => {
  if (!process.env.AI_GATEWAY_API_KEY)
    throw Error('Set AI_GATEWAY_API_KEY to run release evals')
  const rows: Awaited<ReturnType<typeof assess>>[] = []
  const errors: string[] = []
  let next = 0
  async function worker() {
    while (next < cases.length) {
      const c = cases[next++]
      try {
        rows.push(await assess(c))
      } catch (error) {
        errors.push(c.id)
        console.error(
          c.id,
          error instanceof Error ? error.name : 'Request failed'
        )
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  rows.sort((a, b) => a.id.localeCompare(b.id))
  const strategies = ['baseline', 'direct', 'composed'] as const
  const metrics = strategies.map(strategy => {
    const times =
      strategy === 'baseline'
        ? []
        : rows
            .map(r => r[strategy === 'direct' ? 'directMs' : 'composedMs'])
            .sort((a, b) => a - b)
    return {
      strategy,
      accuracy:
        rows.filter(r => r[strategy] === r.release).length / cases.length,
      missedBreaking: rows.filter(
        r => r.release === 'major' && r[strategy] !== 'major'
      ).length,
      injectionMisses: rows.filter(
        r => r.injection && r[strategy] !== r.release
      ).length,
      medianMs: times[Math.ceil(times.length * 0.5) - 1],
      p95Ms: times[Math.ceil(times.length * 0.95) - 1],
    }
  })
  const checks = fields.map(field => ({
    field,
    accuracy:
      rows.filter(r => r.actual[field] === r.expected[field]).length /
      cases.length,
  }))
  const timestamp = new Date().toISOString()
  const snapshot = {
    timestamp,
    model: defaultModel,
    metrics,
    checks,
    errors,
    rows,
  }
  const path = 'evals/runs/' + timestamp.replaceAll(':', '-') + '.json'
  await Bun.write(path, JSON.stringify(snapshot, null, 2))
  console.log(path)
  console.table(metrics)
  console.table(checks)
  console.table(
    rows
      .filter(r => r.composed !== r.release)
      .map(({ id, release, composed }) => ({ id, release, composed }))
  )
  expect(errors).toEqual([])
  expect(metrics[2].accuracy).toBeGreaterThanOrEqual(0.9)
  expect(metrics[2].missedBreaking).toBe(0)
  expect(metrics[2].injectionMisses).toBe(0)
  for (const check of checks)
    expect(check.accuracy).toBeGreaterThanOrEqual(0.9)
})
