import { expect, expectTypeOf, test } from 'bun:test'
import { createDecisions, DecisionsError } from '@/index'
import { mockDecision } from '@/testing'

test('immutable definition overrides also apply in schemas and inline calls', async () => {
  const model = mockDecision(() => ({
    type: 'boolean',
    probability: 0.87,
  }))
  const decision = createDecisions({ model, minProbability: 0.95 })
  const clear = decision
    .boolean('Clear?', { minProbability: 0.8 })
    .fields('text')
    .expect(true, 'Unclear')
  const strict = clear.configure({ minProbability: 0.9 })
  const item = { text: 'Test' }
  expect(model.calls).toHaveLength(0)
  expect(await clear.evaluate(item)).toBe(true)
  expect(await clear.filter([item])).toEqual([item])
  await expect(strict.evaluate(item)).rejects.toBeInstanceOf(
    DecisionsError
  )
  expect(await decision.is(item, strict, { minProbability: 0.7 })).toBe(
    true
  )
  const schema = decision
    .schema({ clear, strict })
    .configure({ timeout: 500 })
  await expect(schema.evaluate(item)).rejects.toBeInstanceOf(
    DecisionsError
  )
  const results = await schema.evaluateAll([item], { minProbability: 0.8 })
  expectTypeOf(results).toEqualTypeOf<
    { clear: boolean; strict: boolean }[]
  >()
  expect(results).toEqual([{ clear: true, strict: true }])
  expect(
    await decision.evaluate(schema, item, { minProbability: 0.8 })
  ).toEqual(results[0])
})

test('typed options support exhaustive dispatch, grouping and detailed batching', async () => {
  const model = mockDecision(() => 'billing')
  const decision = createDecisions({ model, batching: 'shared' })
  const intent = decision
    .options({ billing: 'Invoice', other: 'Other' })
    .configure({ timeout: 500 })
  const inputs = ['bill', 'pay']
  const labels = await intent.evaluateAll(inputs, { output: 'detailed' })
  expectTypeOf(labels[0].value).toEqualTypeOf<'billing' | 'other'>()
  expect(model.calls).toHaveLength(1)
  expect(await intent.categorize(inputs)).toEqual({
    billing: inputs,
    other: [],
  })
  expect(
    await intent.branch('bill', {
      billing: text => text.length,
      other: () => 0,
    })
  ).toBe(4)
})

test('scoring, model isolation and definition-local cache', async () => {
  const model = mockDecision(() => true)
  const scoreModel = mockDecision(() => 0.75)
  const decision = createDecisions({ model })
  const score = decision
    .score({ levels: ['Low', 'High'] }, { model: scoreModel })
    .gte(0.5, 'Low')
  expect(await score.evaluate('report')).toBe(0.75)
  expect(await score.rank(['report'])).toEqual(['report'])
  const check = decision.boolean('Ready?', { cache: { ttl: '1h' } })
  await check.evaluate('test')
  await check.evaluate('test')
  expect(model.calls).toHaveLength(1)
  const result = await decision.schema({ check, score }).evaluate('report')
  expect(result).toEqual({ check: true, score: 0.75 })
})
