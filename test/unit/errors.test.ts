import { expect, expectTypeOf, test } from 'bun:test'
import {
  createDecisions,
  DecisionsError,
  defineErrorHandler,
} from '@/index'
import { mockDecision } from '@/testing'
import { GatewayRateLimitError } from '@ai-sdk/gateway'

test('safeEvaluate returns typed successes and collects mapped expectation issues', async () => {
  const d = createDecisions({
    model: mockDecision({ spam: true, quality: 1 }),
  })
  const review = d.schema({
    spam: d.boolean('Spam?').expect(false, 'Remove spam').path('body'),
    quality: d
      .score({ levels: ['Poor', 'Fair', 'Good'] })
      .gte(2, 'More detail'),
  })
  const result = await review.safeEvaluate({ body: 'Buy now' })
  if (result.success) throw Error('Expected failure')
  expect(result.error).toBeInstanceOf(DecisionsError)
  expect(result.error.issues).toEqual([
    {
      code: 'invalid_value',
      path: ['body'],
      message: 'Remove spam',
      expected: false,
      received: true,
    },
    {
      code: 'too_small',
      path: ['quality'],
      message: 'More detail',
      minimum: 2,
      received: 1,
    },
  ])
  await expect(review.evaluate({})).rejects.toBeInstanceOf(DecisionsError)
  const valid = await d.safeEvaluate(
    review,
    {},
    { model: mockDecision({ spam: false, quality: 2 }) }
  )
  if (!valid.success) throw valid.error
  expectTypeOf(valid.data).toEqualTypeOf<{
    spam: boolean
    quality: number
  }>()
  expect(valid.data).toEqual({ spam: false, quality: 2 })
})
test('safe scalar evaluations honor configuration and output modes', async () => {
  const d = createDecisions({
    model: mockDecision(() => ({ type: 'boolean', probability: 0.7 })),
  })
  const check = d.boolean('Refund?', { minProbability: 0.85 })
  const low = await check.safeEvaluate('refund')
  if (low.success) throw Error('Expected low confidence')
  expect(low.error).toBeInstanceOf(DecisionsError)
  expect(low.error.issues[0]).toMatchObject({
    code: 'insufficient_probability',
    minimum: 0.85,
    probability: 0.7,
  })
  expect(
    await check.safeEvaluate('refund', {
      minProbability: 0.6,
      output: 'detailed',
    })
  ).toEqual({ success: true, data: { value: true, probability: 0.7 } })
  await expect(
    check.safeEvaluate('bad config', { minProbability: 2 })
  ).rejects.toBeInstanceOf(RangeError)
})
test('preserves provider cause and only forwards allowlisted fields', async () => {
  const cause = new GatewayRateLimitError({
    message: 'sensitive',
    statusCode: 429,
    generationId: 'gen1',
  })
  const d = createDecisions({
    model: mockDecision(() => {
      throw cause
    }),
    maxRetries: 0,
  })
  const result = await d.options({ a: 'A', b: 'B' }).safeEvaluate('test')
  if (result.success) throw Error('Expected rate limit')
  expect(result.error).toBeInstanceOf(DecisionsError)
  expect(result.error.cause).toBe(cause)
  expect(result.error.issues[0]).toMatchObject({
    code: 'api_error',
    statusCode: 429,
    isRetryable: cause.isRetryable,
    generationId: 'gen1',
  })
  expect(JSON.stringify(result.error.issues)).not.toContain('sensitive')
  const onError = defineErrorHandler(
    (error, text: string) => text + error.issues[0].code
  )
  expect(await d.branch('request:', { a: () => 0 }, { onError })).toBe(
    'request:api_error'
  )
})
test('distinguishes refusals from malformed answers', async () => {
  const model = mockDecision({})
  model.doDecide = async () => ({ answers: { spam: { type: 'refusal' } } })
  const d = createDecisions({ model })
  const schema = d.schema({ spam: d.boolean('Spam?').path('body') })
  expect(await schema.safeEvaluate({})).toMatchObject({
    success: false,
    error: { issues: [{ code: 'refusal', path: ['body'] }] },
  })
  model.doDecide = async () => ({ answers: {} })
  expect(await schema.safeEvaluate({})).toMatchObject({
    success: false,
    error: { issues: [{ code: 'invalid_response' }] },
  })
})

test('maps every refused question to the configured field', async () => {
  const model = mockDecision({})
  model.doDecide = async () => ({
    answers: { spam: { type: 'refusal' }, useful: { type: 'refusal' } },
  })
  const d = createDecisions({ model })
  const review = d.schema({
    spam: d.boolean('Spam?').path('title'),
    useful: d.boolean('Useful?').path('body'),
  })
  const result = await review.safeEvaluate({})
  if (result.success) throw Error('Expected refusal')
  expect(result.error.issues.map(i => i.path)).toEqual([
    ['title'],
    ['body'],
  ])
})

test('option-bound handlers work on reusable and inline routes', async () => {
  const d = createDecisions({ model: mockDecision(() => 'billing') })
  const intent = d.options({ billing: 'Refunds', support: 'Product help' })
  const billing = intent.handler(
    (text: string, { choice, probabilities }) => [
      text,
      choice,
      probabilities?.billing,
    ]
  )
  const handlers = { billing, support: () => [] }
  expect(await intent.branch('Refund', handlers)).toEqual([
    'Refund',
    'billing',
    1,
  ])
  expect(await d.branch('Refund', handlers)).toEqual([
    'Refund',
    'billing',
    1,
  ])
})
