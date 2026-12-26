import { expectTypeOf } from 'bun:test'
import {
  createDecisions,
  defineErrorHandler,
  DecisionsError,
} from 'decide-ai'
const d = createDecisions()
const input = { id: 1 }
type Topic = 'billing' | 'support'
const result = await d.branch(input, {
  billing: (x, ctx) => {
    expectTypeOf(x).toEqualTypeOf<typeof input>()
    expectTypeOf(ctx.choice).toEqualTypeOf<Topic | 'fallback'>()
    // @ts-expect-error unknown branch
    void ctx.probabilities?.missing
    return x.id
  },
  support: async () => true,
  fallback: () => null,
})
expectTypeOf(result).toEqualTypeOf<number | boolean | null>()
const topic = d.options({ billing: 'Payments', support: 'Help' })
const billing = topic.handler((x: typeof input, ctx) => {
  expectTypeOf(ctx.choice).toEqualTypeOf<Topic>()
  return x.id
})
const r = await topic.branch(input, {
  billing,
  support: (x, ctx) => {
    expectTypeOf(ctx.choice).toEqualTypeOf<Topic>()
    return x.id
  },
})
expectTypeOf(r).toEqualTypeOf<number>()
const onError = defineErrorHandler((error, x: typeof input) => {
  expectTypeOf(error).toEqualTypeOf<DecisionsError>()
  return x.id
})
const detail = await topic.branch(
  input,
  {
    billing,
    support: () => 0,
    fallback: (_, ctx) => {
      expectTypeOf(ctx.choice).toEqualTypeOf<Topic | 'fallback'>()
      return 0
    },
  },
  { output: 'detailed', onError }
)
expectTypeOf(detail.choice).toEqualTypeOf<Topic | 'fallback' | undefined>()
const safe = await topic.safeEvaluate(input)
if (safe.success) expectTypeOf(safe.data).toEqualTypeOf<Topic>()
else expectTypeOf(safe.error.issues[0].message).toEqualTypeOf<string>()

const safeBranch = await d.safe.branch(input, {
  billing: (x, ctx) => {
    expectTypeOf(ctx.choice).toEqualTypeOf<Topic>()
    // @ts-expect-error decisions do not include a synthetic reason
    void ctx.reason
    return x.id
  },
  support: () => false,
})
if (safeBranch.success)
  expectTypeOf(safeBranch.data).toEqualTypeOf<number | boolean>()
const detailed = await d.safe.is('spam?', input, { output: 'detailed' })
if (detailed.success)
  expectTypeOf(detailed.data.probability).toEqualTypeOf<number>()
const classification = await d.safe.classify(input, ['billing', 'support'])
if (classification.success)
  expectTypeOf(classification.data).toEqualTypeOf<Topic>()
else
  for (const issue of classification.error.issues) {
    if (issue.code === 'insufficient_probability') {
      expectTypeOf(issue.minimum).toEqualTypeOf<number>()
      expectTypeOf(issue.probability).toEqualTypeOf<number | undefined>()
      // @ts-expect-error status belongs to api_error
      void issue.statusCode
    }
  }
