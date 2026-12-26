import { test, expect } from 'bun:test'
import { createDecisions } from '@/index'
import { mockDecision } from '@/testing'

const choices = { billing: 'Payments', support: 'Help' }
test('branch and cache preserve separate provider confidence and selected probability', async () => {
  const model = mockDecision({})
  let calls = 0
  model.doDecide = async () => {
    calls++
    return {
      answers: {
        answer: {
          type: 'choice',
          choice: 'billing',
          probabilities: { billing: 0.8, support: 0.2 },
        },
      },
      providerMetadata: { typesafe: { confidence: { answer: 0.31 } } },
    }
  }
  const d = createDecisions({
    model,
    cache: { ttl: '1h' },
    minProbability: 0.7,
  })
  const check = d.options(choices)
  const detail = await check.evaluate('bill', { output: 'detailed' })
  expect(detail).toMatchObject({ confidence: 0.31, probability: 0.8 })
  const result = await check.branch(
    'bill',
    {
      billing: (_, ctx) => [ctx.confidence, ctx.probability],
      support: () => [],
    },
    { output: 'detailed' }
  )
  expect(result).toMatchObject({
    value: [0.31, 0.8],
    probability: 0.8,
    confidence: 0.31,
  })
  expect(calls).toBe(1)
})
test('confidence cannot substitute for missing probability and vice versa', async () => {
  const model = mockDecision(() => ({
    type: 'choice',
    choice: 'billing',
    confidence: 0.99,
  }))
  const d = createDecisions({ model })
  const result = await d.choose('bill', choices, { output: 'detailed' })
  expect(result.probability).toBeUndefined()
  expect(result.confidence).toBe(0.99)
  expect(
    await d.safe.choose('bill', choices, { minProbability: 0.5 })
  ).toMatchObject({
    success: false,
    error: { issues: [{ code: 'insufficient_probability' }] },
  })
  const negative = await d.is('Spam?', 'hi', {
    output: 'detailed',
    model: mockDecision(() => ({ type: 'boolean', probability: 0.02 })),
  })
  expect(negative.probability).toBe(0.98)
  expect(negative.confidence).toBeUndefined()
})
test('batched metadata follows remapped question IDs and preserves zero', async () => {
  const model = mockDecision({})
  model.doDecide = async ({ questions }) => {
    const ids = Object.keys(questions)
    return {
      answers: Object.fromEntries(
        ids.map(id => [id, { type: 'boolean' as const, probability: 0.2 }])
      ),
      providerMetadata: {
        google: { confidence: { [ids[0]]: 0, [ids[1]]: 0.6 } },
      },
    }
  }
  const d = createDecisions({ model, batching: 'shared' })
  const results = await d
    .boolean('Spam?')
    .evaluateAll(['a', 'b'], { output: 'detailed' })
  expect(results.map(r => r.confidence)).toEqual([0, 0.6])
  expect(results.map(r => r.probability)).toEqual([0.8, 0.8])
})
