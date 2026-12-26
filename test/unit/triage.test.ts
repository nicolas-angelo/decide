import { expect, expectTypeOf, test } from 'bun:test'
import { createDecisions, DecisionsError } from '@/index'
import { mockDecision } from '@/testing'

const labels = {
  bug: 'Broken behavior',
  docs: 'Documentation',
  feature: 'New capability',
}
const severity = { levels: ['Minor', 'Degraded', 'Blocked'] }

test('triage groups original issues, keeps ties stable and combines compatible checks', async () => {
  const issues = [
    { id: 1, title: 'Typo in docs' },
    { id: 2, title: 'Minor rendering glitch' },
    { id: 3, title: 'Crash on login' },
    { id: 4, title: 'Spam' },
    { id: 5, title: 'Crash on checkout' },
  ]
  const model = mockDecision(({ state, question }) => {
    const id = Number(state[0].value.id)
    if (question.type === 'choice')
      return id === 1 ? 'docs' : id === 4 ? 'feature' : 'bug'
    if (question.type === 'score') return id >= 3 ? 2 : 0
    return id !== 4
  })
  const d = createDecisions({ model })
  const result = await d.beta.triage(issues, {
    by: d.options(labels),
    priority: d.score(severity),
    include: d.boolean('Actionable issue?'),
  })
  expectTypeOf(result).toEqualTypeOf<
    Record<keyof typeof labels, typeof issues>
  >()
  expect(result).toEqual({
    bug: [issues[2], issues[4], issues[1]],
    docs: [issues[0]],
    feature: [],
  })
  expect(result.bug[0]).toBe(issues[2])
  expect(issues.map(item => item.id)).toEqual([1, 2, 3, 4, 5])
  expect(model.calls).toHaveLength(issues.length)
  for (const call of model.calls)
    expect(Object.keys(call.questions)).toEqual([
      'category',
      'priority',
      'include',
    ])
})

test('detailed triage uses category signals, preserves fractional priorities and supports empty inputs', async () => {
  const model = mockDecision({
    category: {
      type: 'choice',
      choice: 'bug',
      probabilities: { bug: 0.7, docs: 0.2, feature: 0.1 },
      confidence: 0.4,
    },
    priority: 1.3,
  })
  const d = createDecisions({ model })
  const options = { by: d.options(labels), priority: d.score(severity) }
  expect(await d.beta.triage([], options)).toEqual({
    bug: [],
    docs: [],
    feature: [],
  })
  expect(model.calls).toHaveLength(0)
  const result = await d.beta.safe.triage(['crash'], {
    ...options,
    output: 'detailed',
  })
  if (!result.success) throw result.error
  expectTypeOf(result.data.bug[0].category).toEqualTypeOf<'bug'>()
  expect(result.data.bug).toEqual([
    {
      item: 'crash',
      category: 'bug',
      priority: 1.3,
      probability: 0.7,
      confidence: 0.4,
    },
  ])
  expect(Object.keys(model.calls[0].questions)).toEqual([
    'category',
    'priority',
  ])
})

test('triage preserves field selection and surfaces model failures through safe and throwing paths', async () => {
  const model = mockDecision({ category: 'bug', priority: 2 })
  const d = createDecisions({ model })
  const options = {
    by: d.options(labels).fields('title'),
    priority: d.score(severity).fields('body'),
  }
  const issues = [
    { title: 'Crash', body: 'Unable to log in', secret: 'omit' },
  ]
  await d.beta.triage(issues, options)
  expect(model.calls.map(call => call.state[0].value)).toEqual([
    { title: 'Crash' },
    { body: 'Unable to log in' },
  ])
  const unavailable = mockDecision(() => {
    throw Error('Unavailable')
  })
  const opts = { ...options, model: unavailable }
  await expect(d.beta.triage(issues, opts)).rejects.toBeInstanceOf(
    DecisionsError
  )
  const result = await d.beta.safe.triage(issues, opts)
  if (result.success) throw Error('Expected failure')
  expect(result.error).toBeInstanceOf(DecisionsError)
})
