import { test, expect } from 'bun:test'
import { createDecisions, DecisionsError, isDecisionsError } from '@/index'
import { mockDecision } from '@/testing'

test('default messages use the actual answer and custom messages win', async () => {
  const model = mockDecision({ spam: true, quality: 0, other: false })
  const d = createDecisions({ model })
  const schema = d.schema({
    spam: d.boolean('Spam?').expect(false),
    quality: d.score({ levels: ['bad', 'good'] }).gte(1),
    other: d.boolean('Other?').expect(true, 'Custom'),
  })
  const result = await d.safe.evaluate(schema, {})
  if (result.success) throw Error('Expected issues')
  expect(DecisionsError.isInstance(result.error)).toBe(true)
  expect(isDecisionsError(result.error)).toBe(true)
  expect(isDecisionsError(new Error())).toBe(false)
  expect(result.error.issues.map(i => i.message)).toEqual([
    'Expected false, received true',
    'Expected at least 1, received 0',
    'Custom',
  ])
  expect(model.calls).toHaveLength(1)
})
test('safe dispatch separates decision failures from application errors', async () => {
  const model = mockDecision(() => 'billing')
  const d = createDecisions({ model })
  const failure = new Error('database unavailable')
  await expect(
    d.safe.branch('bill', {
      billing: async () => {
        throw failure
      },
    })
  ).rejects.toBe(failure)
  const nested = new DecisionsError([
    { code: 'refusal', message: 'Nested failure', path: [] },
  ])
  await expect(
    d.safe.branch('bill', {
      billing: () => {
        throw nested
      },
    })
  ).rejects.toBe(nested)
  expect(await d.safe.branch('bill', { billing: () => 42 })).toEqual({
    success: true,
    data: 42,
  })
  model.doDecide = async () => ({
    answers: { answer: { type: 'refusal' } },
  })
  expect(await d.safe.branch('bill', { billing: () => 42 })).toMatchObject(
    { success: false, error: { issues: [{ code: 'refusal' }] } }
  )
  await expect(
    d.safe.branch(
      'bill',
      { billing: () => 42 },
      {
        onError: () => {
          throw failure
        },
      }
    )
  ).rejects.toBe(failure)
})
test('safe choice reports low confidence without dispatching any handler', async () => {
  const d = createDecisions({
    minProbability: 0.85,
    model: mockDecision(() => ({
      type: 'choice',
      choice: 'billing',
      probabilities: { billing: 0.72, fallback: 0.28 },
    })),
  })
  const fail = () => {
    throw Error('Unexpected dispatch')
  }
  const result = await d.safe.branch(
    'bill',
    { billing: fail, fallback: fail },
    { onError: fail }
  )
  expect(result).toMatchObject({
    success: false,
    error: {
      issues: [
        {
          code: 'insufficient_probability',
          minimum: 0.85,
          probability: 0.72,
          choice: 'billing',
          message: 'Expected at least 85% probability, received 72%',
        },
      ],
    },
  })
})
test('inline safe wrappers preserve successful results', async () => {
  const d = createDecisions({
    model: mockDecision(({ question }) =>
      question.type === 'boolean'
        ? true
        : question.type === 'score'
          ? 1
          : 'bug'
    ),
  })
  const items = ['text']
  const choices = { bug: 'Problem', other: 'Other' }
  const score = d.score({ levels: ['Bad', 'Good'] })
  const truth = d.boolean('True?')
  const schema = d.schema({ truth })
  expect(await d.safe.is('text', truth)).toEqual({
    success: true,
    data: true,
  })
  expect(await d.safe.choose('text', choices)).toEqual({
    success: true,
    data: 'bug',
  })
  expect(await d.safe.classify('text', ['bug', 'other'])).toEqual({
    success: true,
    data: 'bug',
  })
  expect(await d.safe.weigh('text', score)).toEqual({
    success: true,
    data: 1,
  })
  expect(await d.safe.filter(items, truth)).toEqual({
    success: true,
    data: items,
  })
  expect(await d.safe.rank(items, score)).toEqual({
    success: true,
    data: items,
  })
  expect(await d.safe.categorize(items, choices)).toEqual({
    success: true,
    data: { bug: items, other: [] },
  })
  expect(await d.safe.evaluateAll(schema, items)).toEqual({
    success: true,
    data: [{ truth: true }],
  })
})
