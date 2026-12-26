import { expectTypeOf } from 'bun:test'
import { createDecisions } from 'decide-ai'
import { mockDecision } from 'decide-ai/testing'

const decision = createDecisions({ model: mockDecision({}) })
const intent = decision.options({ billing: 'Invoice', other: 'Other' })
expectTypeOf(await intent.evaluate('help')).toEqualTypeOf<
  'billing' | 'other'
>()
// @ts-expect-error all labels require a handler
await intent.branch('bill', { other: () => 0 })
const spam = decision.boolean('Spam?')
expectTypeOf(await spam.evaluate('hello')).toEqualTypeOf<boolean>()
expectTypeOf(
  await spam.evaluate('hello', { output: 'detailed' })
).toEqualTypeOf<{
  value: boolean
  probability: number
  confidence?: number
}>()
