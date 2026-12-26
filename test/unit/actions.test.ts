import { expect, expectTypeOf, test } from 'bun:test'
import {
  createDecisions,
  DecisionsError,
  type DecisionEvent,
} from '@/index'
import { mockDecision } from '@/testing'

test('one instance handles predicates, typed routing, and existing checks', async () => {
  const model = mockDecision(({ question }) =>
    question.type === 'choice' ? 'bug' : true
  )
  const ai = createDecisions({ model })
  const message = 'It keeps crashing'
  expect(await ai.is('Frustrated?', message)).toBe(true)
  const intent = await ai.choose(message, {
    bug: 'Broken',
    feature: 'Suggestion',
  })
  expectTypeOf(intent).toEqualTypeOf<'bug' | 'feature'>()
  expect(intent).toBe('bug')
  const calls: string[] = []
  const result = await ai.branch(message, {
    bug: {
      description: 'Broken',
      run: async value => {
        calls.push(value)
        return 42
      },
    },
    feature: () => {
      calls.push('wrong')
      return 'feature'
    },
  })
  expectTypeOf(result).toEqualTypeOf<number | string>()
  expect(result).toBe(42)
  expect(calls).toEqual([message])
  const checks = ai.schema({
    urgent: ai.boolean('Urgent?'),
    intent: ai.options({ bug: 'Broken', feature: 'Suggestion' }),
  })
  const data = await ai.evaluate(checks, { message })
  expectTypeOf(data).toEqualTypeOf<{
    urgent: boolean
    intent: 'bug' | 'feature'
  }>()
  expect(data).toEqual({ urgent: true, intent: 'bug' })
  expect(model.calls).toHaveLength(4)
})
test('filter, stable rank and categorize return original objects without mutation', async () => {
  const items = [{ text: 'A' }, { text: 'B' }, { text: 'C' }]
  const model = mockDecision(({ state, question }) => {
    const b = JSON.stringify(state).includes('"B"')
    if (question.type === 'score') return b ? 4 : 1
    if (question.type === 'choice') return b ? 'support' : 'sales'
    return !b
  })
  const ai = createDecisions({ model })
  expect(await ai.filter(items, 'Useful?')).toEqual([items[0], items[2]])
  const ranked = await ai.rank(items, 'Relevant?')
  expect(ranked).toEqual([items[1], items[0], items[2]])
  expect(ranked[0]).toBe(items[1])
  const grouped = await ai.categorize(items, [
    'sales',
    'billing',
    'support',
  ])
  expectTypeOf(grouped).toEqualTypeOf<
    Record<'sales' | 'billing' | 'support', typeof items>
  >()
  expect(grouped).toEqual({
    sales: [items[0], items[2]],
    billing: [],
    support: [items[1]],
  })
  expect(await ai.filter([], 'Useful?')).toEqual([])
  expect(model.calls).toHaveLength(9)
})
test('shared collection batching respects chunk boundaries and maps answers', async () => {
  const model = mockDecision(({ id }) => id !== 'q1_0')
  const ai = createDecisions({ model, batching: 'shared' })
  expect(
    await ai.filter(['a', 'b', 'c'], 'Useful?', { batchSize: 2 })
  ).toEqual(['a', 'c'])
  expect(model.calls).toHaveLength(2)
  await ai.filter(['a', 'b'], 'Useful?', { batching: false })
  expect(model.calls).toHaveLength(4)
})
test('cache separates scopes, rechecks expectations and shares controls with adapters', async () => {
  const model = mockDecision(() => true)
  const events: DecisionEvent[] = []
  const ai = createDecisions({
    model,
    cache: { ttl: '1h' },
    telemetry: event => {
      events.push(event)
    },
  })
  await ai.is('Useful?', 'secret')
  const adapter = ai.use(createDecisions)
  await adapter.is('Useful?', 'secret')
  await ai.is('Useful?', 'secret', { cacheScope: 'another' })
  const check = ai.schema({
    answer: ai.boolean('Useful?').expect(false, 'Unexpected'),
  })
  await expect(ai.evaluate(check, 'secret')).rejects.toBeInstanceOf(
    DecisionsError
  )
  expect(model.calls).toHaveLength(2)
  expect(events.map(e => e.status)).toEqual([
    'success',
    'cached',
    'success',
    'cached',
  ])
  expect(JSON.stringify(events)).not.toContain('secret')
})
test('timeouts and cancelled workers do not dispatch', async () => {
  const model = mockDecision(async () => {
    await Bun.sleep(40)
    return 'bug'
  })
  const ai = createDecisions({ model, timeout: 5 })
  let ran = false
  const branches = {
    bug: () => {
      ran = true
    },
  }
  await expect(ai.branch('broken', branches)).rejects.toBeInstanceOf(
    DecisionsError
  )
  await expect(
    ai.branch('broken', branches, { abortSignal: AbortSignal.abort() })
  ).rejects.toBeInstanceOf(DecisionsError)
  expect(model.calls).toHaveLength(1)
  expect(ran).toBe(false)
})

test('cache reuses a choice but always runs the selected branch, expires and evicts', async () => {
  const model = mockDecision({ answer: 'bug' })
  const ai = createDecisions({
    model,
    cache: { ttl: '1h', maxEntries: 1 },
  })
  let count = 0
  const handlers = { bug: () => ++count, other: () => 0 }
  expect(await ai.branch('a', handlers)).toBe(1)
  expect(await ai.branch('a', handlers)).toBe(2)
  expect(model.calls).toHaveLength(1)
  await ai.branch('b', handlers)
  await ai.branch('a', handlers)
  expect(model.calls).toHaveLength(3)
  const short = createDecisions({ model, cache: { ttl: 1 } })
  await short.branch('a', handlers)
  await Bun.sleep(5)
  await short.branch('a', handlers)
  expect(model.calls).toHaveLength(5)
})

test('classify and categorize preserve category descriptions and empty groups', async () => {
  const categories = { bug: 'Broken feature', question: 'Asking for help' }
  const model = mockDecision(({ question }) => {
    if (question.type !== 'choice') throw new Error('Expected choice')
    expect(question.criteria).toEqual(categories)
    return 'bug'
  })
  const decision = createDecisions({ model })
  const label = await decision.classify('Crash', categories)
  expectTypeOf(label).toEqualTypeOf<'bug' | 'question'>()
  expect(label).toBe('bug')
  const groups = await decision.categorize(['Crash'], categories)
  expectTypeOf(groups).toEqualTypeOf<
    Record<'bug' | 'question', string[]>
  >()
  expect(groups).toEqual({ bug: ['Crash'], question: [] })
  await expect(decision.categorize([], {})).rejects.toThrow(TypeError)
  await expect(decision.categorize([], ['a', 'a'])).rejects.toThrow(
    TypeError
  )
})

test('weigh retains fractional scores and evaluateAll batches in input order', async () => {
  const model = mockDecision(({ id }) => (id === 'q1_0' ? 2 : 3.93))
  const decision = createDecisions({ model, batching: 'shared' })
  const scale = {
    levels: ['Missing', 'Vague', 'Partial', 'Clear', 'Complete'],
    instructions: 'How informative?',
  }
  expect(await decision.weigh('Review', scale)).toBeCloseTo(3.93)
  const schema = decision.schema({ quality: decision.score(scale) })
  const results = await decision.evaluateAll(schema, ['a', 'b', 'c'], {
    batchSize: 2,
  })
  expectTypeOf(results).toEqualTypeOf<{ quality: number }[]>()
  expect(results.map(r => r.quality)).toEqual([3.93, 2, 3.93])
  expect(await decision.evaluateAll(schema, [])).toEqual([])
  expect(model.calls).toHaveLength(3)
})

test('definitions work across collections and detailed calls', async () => {
  const model = mockDecision(({ question }) => {
    if (question.type === 'boolean')
      return { type: 'boolean', probability: 0.1 }
    if (question.type === 'choice') return 'bug'
    if (question.type !== 'score') throw Error('Unexpected question')
    expect(question.criteria).toEqual([
      'Cosmetic',
      'Workaround available',
      'Blocked',
    ])
    return {
      type: 'score',
      score: 1.1,
      probabilities: { 0: 0.05, 1: 0.8, 2: 0.15 },
    }
  })
  const decision = createDecisions({ model })
  const urgent = decision.boolean('Requires immediate action')
  const topic = decision.options({ bug: 'Broken', other: 'Other' })
  const severity = decision.score({
    levels: ['Cosmetic', 'Workaround available', 'Blocked'],
  })
  const assessment = decision.schema({ urgent, topic, severity })
  const detail = { output: 'detailed' } as const
  const report = 'Export failed'
  const result = await decision.evaluate(assessment, report, detail)
  expect(model.calls.length).toBe(1)
  expect(result.urgent).toEqual({ value: false, probability: 0.9 })
  expect(result.severity.value).toBe(1.1)
  expect(result.severity.probabilities?.[1]).toBe(0.8)
  expectTypeOf(result.topic.value).toEqualTypeOf<'bug' | 'other'>()
  expect(await decision.is(report, urgent, detail)).toEqual(result.urgent)
  expect(await decision.weigh(report, severity, detail)).toEqual(
    result.severity
  )
  expect(await decision.classify(report, topic, detail)).toEqual(
    result.topic
  )
  expect(await decision.choose(report, topic)).toBe('bug')
  expect(await decision.filter([report], urgent)).toEqual([])
  expect(await decision.rank([report], severity)).toEqual([report])
  expect(await decision.categorize([report], topic)).toEqual({
    bug: [report],
    other: [],
  })
  const all = await decision.evaluateAll(assessment, [report], detail)
  expect(all[0].severity.value).toBe(1.1)
  const branch = await decision.branch(
    report,
    {
      bug: () => 42,
      other: () => {
        throw Error()
      },
    },
    { ...detail, choices: topic }
  )
  expect(branch).toEqual({
    value: 42,
    choice: 'bug',
    probability: 1,
    confidence: undefined,
    probabilities: { bug: 1, other: 0 },
  })
})

test('score tolerates omitted distributions and rejects empty descriptions', async () => {
  const decision = createDecisions({
    model: mockDecision(() => ({ type: 'score', score: 0.7 })),
  })
  expect(() => decision.score({ levels: ['', 'Good'] })).toThrow()
  const result = await decision.weigh(
    'A',
    { levels: ['Bad', 'Good'] },
    { output: 'detailed' }
  )
  expect(result.value).toBe(0.7)
  expect(result.probabilities).toBeUndefined()
})

test('classify accepts category names with inferred keys and optional descriptions', async () => {
  const model = mockDecision(() => 'billing')
  const decision = createDecisions({ model })
  const category = await decision.classify({ text: 'Refund' }, [
    'billing',
    'support',
  ])
  expectTypeOf(category).toEqualTypeOf<'billing' | 'support'>()
  expect(category).toBe('billing')
  expect(model.calls[0].questions.answer).toMatchObject({
    criteria: { billing: 'billing', support: 'support' },
  })
  const detail = await decision.classify(
    'Refund',
    ['billing', 'support'],
    { output: 'detailed' }
  )
  expectTypeOf(detail.value).toEqualTypeOf<'billing' | 'support'>()
  expect(detail.value).toBe('billing')
  for (const invalid of [[], ['billing', 'billing']]) {
    await expect(decision.classify('Refund', invalid)).rejects.toThrow(
      'distinct category names'
    )
  }
  expect(model.calls).toHaveLength(2)
})
