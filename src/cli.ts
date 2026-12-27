#!/usr/bin/env bun
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createDecisions, isDecisionsError } from '@/index'

const help = `Usage: decide <command> [arguments] < input
  is "condition"          Evaluate a boolean
  classify label ...      Classify into one of several labels
  choose option ...       Choose one option
  score "question" levels...  Score ordered levels (0 to 1)
  run ./definition.ts     Run a trusted default-exported definition

--json parses stdin as JSON. --detailed includes model metadata.
--min-probability 0.9 sets a threshold. --quiet is for boolean conditions
(exit 0 true, 1 false, 2 error, 3 insufficient probability).`

export async function execute(
  args: string[],
  read: () => Promise<string>,
  decision: Pick<
    ReturnType<typeof createDecisions>,
    'boolean' | 'options' | 'score'
  > = createDecisions()
) {
  const {
    values,
    positionals: [cmd, ...params],
  } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      json: { type: 'boolean' },
      detailed: { type: 'boolean' },
      quiet: { type: 'boolean' },
      'min-probability': { type: 'string' },
    },
  })
  if (values.help || !cmd) return { code: 0, text: help }
  if (values.quiet && (cmd !== 'is' || values.detailed))
    throw Error('--quiet requires is without --detailed')
  const raw = values['min-probability']
  const minProbability = raw === undefined ? undefined : Number(raw)
  if (
    raw !== undefined &&
    (!raw.trim() || !(Number(raw) >= 0 && Number(raw) <= 1))
  )
    throw Error('Expected a probability between 0 and 1')
  const [first, ...rest] = params
  if (!first || params.some(p => !p.trim())) throw Error(help)
  const definition = await (async () => {
    if (cmd === 'is' && !rest.length) return decision.boolean(first)
    if (cmd === 'run' && !rest.length) {
      const mod = await import(pathToFileURL(resolve(first)).href)
      if (typeof mod.default?.evaluate !== 'function')
        throw Error('Expected a default export with evaluate()')
      return mod.default
    }
    if (cmd === 'score')
      return decision.score({ instructions: first, levels: rest })
    if (
      (cmd === 'choose' || cmd === 'classify') &&
      rest.length &&
      new Set(params).size === params.length
    )
      return decision.options(Object.fromEntries(params.map(p => [p, p])))
    throw Error(help)
  })()
  const input = await read()
  if (!input.trim()) throw Error('Provide input on stdin')
  const result = await definition.evaluate(
    values.json ? JSON.parse(input) : input,
    {
      ...(values.detailed ? { output: 'detailed' } : {}),
      ...(minProbability === undefined ? {} : { minProbability }),
    }
  )
  if (values.quiet) return { code: result ? 0 : 1 }
  return {
    code: 0,
    text: typeof result === 'string' ? result : JSON.stringify(result),
  }
}

if (import.meta.main) {
  try {
    const { code, text } = await execute(process.argv.slice(2), () =>
      Bun.stdin.text()
    )
    if (text !== undefined) console.log(text)
    process.exitCode = code
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : 'Decision failed'
    )
    process.exitCode =
      isDecisionsError(error) &&
      error.issues.some(i => i.code === 'insufficient_probability')
        ? 3
        : 2
  }
}
