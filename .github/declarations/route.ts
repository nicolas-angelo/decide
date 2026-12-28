import { createDecisions } from 'decide-ai'
import { z } from 'zod'

export const ai = createDecisions({
  model: 'typesafe-ai/jev',
  batching: 'isolated',
})
export const defaults = createDecisions()
export const review = ai.input(z.object({ text: z.string() })).checks({
  helpful: ai
    .boolean('Helpful?')
    .fields('text')
    .configure({ timeout: 500 }),
  sentiment: ai.options({ positive: 'Positive', negative: 'Negative' }),
})

type Standard = { '~standard': { types?: { output: unknown } } }
type Parsed<S extends Standard> = NonNullable<
  S['~standard']['types']
>['output']

declare function input<I extends Standard>(
  schema: I
): {
  output<O extends Standard>(
    schema: O
  ): {
    handler(fn: (ctx: { input: Parsed<I> }) => Parsed<O>): {
      input: I
      output: O
      handle: typeof fn
    }
  }
}

export function createRoute() {
  return input(review.enrich())
    .output(review.output)
    .handler(({ input }) => input.checks)
}
export const POST = createRoute()
