import { expect, test } from 'bun:test'
import { createDecisions } from '@/index'
import { mockDecision } from '@/testing'
import { d, DecisionsError } from '@/validation'

const listing = d.schema({
  spam: d.boolean('Spam?').expect(false, 'No spam'),
  category: d.options({ bike: 'Bicycle', other: 'Other' }),
  quality: d
    .score({
      levels: ['Missing', 'Vague', 'Partial', 'Clear', 'Complete'],
      instructions: 'Rate quality',
    })
    .gte(3, 'Add details'),
})

test('mockDecision returns deterministic typed values and records provider calls', async () => {
  const data = { spam: false, category: 'bike' as const, quality: 3.5 }
  const model = mockDecision(data)
  expect(
    await listing.evaluate(
      { title: 'Red bike' },
      { model, minProbability: 0.9 }
    )
  ).toEqual(data)
  expect(model.calls).toHaveLength(1)
  expect(model.calls[0].state).toEqual([
    { type: 'json', value: { title: 'Red bike' } },
  ])
  expect(Object.keys(model.calls[0].questions)).toEqual(Object.keys(data))
})

test('mockDecision callbacks handle shared batched IDs', async () => {
  const model = mockDecision(({ state, question }) => {
    expect(state[0].type).toBe('json')
    return question.type === 'boolean' ? false : 'bike'
  })
  const schema = d.schema({
    spam: d.boolean('Spam?').fields('description'),
    category: d
      .options({ bike: 'Bicycle', other: 'Other' })
      .fields('title'),
  })
  expect(
    await schema.evaluate(
      { title: 'Bike', description: 'Red' },
      { model, batching: 'shared' }
    )
  ).toEqual({ spam: false, category: 'bike' })
  expect(model.calls).toHaveLength(1)
  expect(Object.keys(model.calls[0].questions)).not.toContain('spam')
})

test('mockDecision supports native probability fixtures and rejects missing answers', async () => {
  const schema = d.schema({ spam: d.boolean('Spam?') })
  const model = mockDecision({
    spam: { type: 'boolean', probability: 0.55 },
  })
  await expect(
    schema.evaluate({}, { model, minProbability: 0.8 })
  ).rejects.toBeInstanceOf(DecisionsError)
  await expect(
    schema.evaluate({}, { model: mockDecision({}), maxRetries: 0 })
  ).rejects.toBeInstanceOf(DecisionsError)
})

test('a low probability of true is a confident false for both inline and reusable checks', async () => {
  const model = mockDecision(() => ({
    type: 'boolean',
    probability: 0.02,
  }))
  const decision = createDecisions({ model, minProbability: 0.95 })
  const spam = decision.boolean('Contains spam')
  expect(model.calls).toHaveLength(0)
  expect(await decision.is('Contains spam', 'Hello')).toBe(false)
  expect(await spam.evaluate('Hello', { output: 'detailed' })).toEqual({
    value: false,
    probability: 0.98,
  })
})

test('fractional mock scores distribute probability between adjacent levels', async () => {
  const decision = createDecisions({ model: mockDecision(() => 1.25) })
  const severity = decision.score({
    levels: ['Cosmetic', 'Workaround available', 'Blocked'],
  })
  expect(
    await severity.evaluate('Export failed', { output: 'detailed' })
  ).toEqual({
    value: 1.25,
    probabilities: { 0: 0, 1: 0.75, 2: 0.25 },
  })
})
