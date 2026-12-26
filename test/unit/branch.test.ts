import { expect, expectTypeOf, test } from 'bun:test'
import {
  createDecisions,
  defineBranchHandler,
  DecisionsError,
} from '@/index'
import { mockDecision } from '@/testing'

const billing = defineBranchHandler({
  description: 'Charges and invoices',
  async run(text: string, { probability, choice, probabilities }) {
    expect(choice).toBe('billing')
    expect(probability).toBe(probabilities?.billing)
    return text.length
  },
})
test('exported handlers preserve descriptions, context and results', async () => {
  const model = mockDecision(() => 'billing')
  const decision = createDecisions({ model })
  const value = await decision.branch('bill', {
    billing,
    fallback: () => false,
  })
  expectTypeOf(value).toEqualTypeOf<number | boolean>()
  expect(value).toBe(4)
  expect(Object.values(model.calls[0].questions)[0]).toMatchObject({
    criteria: {
      billing: billing.description,
      fallback: 'None of the other options match the input.',
    },
  })
})
test('fallback only handles unmatched choices and leaves the definition unchanged', async () => {
  const decision = createDecisions({
    model: mockDecision(({ state }) =>
      state[0].value.value === 'other'
        ? 'fallback'
        : {
            type: 'choice',
            choice: 'billing',
            probabilities: { billing: 0.6, support: 0.3, fallback: 0.1 },
          }
    ),
  })
  const route = decision.options(
    { billing: 'Charges', support: 'Help' },
    { minProbability: 0.8 }
  )
  const run = (input: string) =>
    route.branch(input, {
      billing,
      support: () => {
        throw Error()
      },
      fallback: (text, ctx) => [text, ctx.choice, ctx.probability],
    })
  expect(await run('other')).toEqual(['other', 'fallback', 1])
  await expect(run('maybe')).rejects.toBeInstanceOf(DecisionsError)
  const result = await decision.branch('maybe', {
    billing: (_, ctx) => [ctx.choice, ctx.probability],
    support: () => {
      throw Error('Unexpected support')
    },
    fallback: () => {
      throw Error('Unexpected fallback')
    },
  })
  expect(result).toEqual(['billing', 0.6])
  expect(route.question).toMatchObject({
    criteria: { billing: 'Charges', support: 'Help' },
  })
  if (route.question.type === 'choice')
    expect(Object.keys(route.question.criteria)).toHaveLength(2)
})
test('only decision failures invoke onError', async () => {
  const decision = createDecisions({
    model: mockDecision(() => {
      throw Error('offline')
    }),
    maxRetries: 0,
  })
  let calls = 0
  const onError = async (error: DecisionsError, input: string) => {
    expect(error).toBeInstanceOf(DecisionsError)
    calls++
    return input
  }
  const branches = { billing, fallback: () => false }
  const result = await decision.branch('bill', branches, { onError })
  expectTypeOf(result).toEqualTypeOf<number | boolean | string>()
  expect(result).toBe('bill')
  await expect(
    decision.branch('bill', branches, {
      onError,
      abortSignal: AbortSignal.abort(),
    })
  ).rejects.toThrow()
  const working = createDecisions({ model: mockDecision(() => 'billing') })
  const fail = defineBranchHandler((_text: string) => {
    throw Error('handler')
  })
  await expect(
    working.branch('bill', { billing: fail }, { onError })
  ).rejects.toThrow('handler')
  expect(calls).toBe(1)
})

test('description-only branches skip all handlers and omit implicit fallback', async () => {
  const model = mockDecision(() => 'spam')
  const d = createDecisions({ model })
  const branches = { billing: () => 42, spam: 'Unsolicited ads' }
  const result = await d.branch('ad', branches)
  expectTypeOf(result).toEqualTypeOf<number | undefined>()
  expect(result).toBeUndefined()
  const question = model.calls[0].questions.answer
  if (question.type !== 'choice') throw Error('Expected choice')
  expect(question.criteria).toEqual({
    billing: 'billing',
    spam: 'Unsolicited ads',
  })
  const detail = await d.safe.branch(
    'ad',
    {
      ...branches,
      fallback: () => {
        throw Error('Unexpected fallback')
      },
    },
    { output: 'detailed' }
  )
  expect(detail).toMatchObject({
    success: true,
    data: { choice: 'spam', value: undefined, probability: 1 },
  })
})
test('reusable options keep descriptions local to each call', async () => {
  const model = mockDecision(() => 'spam')
  const d = createDecisions({ model })
  const intent = d.options({ billing: 'Payments', spam: 'Ads' })
  const value = await intent.branch('ad', {
    billing: () => 1,
    spam: 'Unsolicited ads',
    fallback: () => 2,
  })
  expectTypeOf(value).toEqualTypeOf<number | undefined>()
  expect(value).toBeUndefined()
  await intent.branch('ad', { billing: () => 1, spam: () => 2 })
  expect(
    model.calls.map(call => {
      const question = call.questions.answer
      return question.type === 'choice' && question.criteria
    })
  ).toEqual([
    {
      billing: 'Payments',
      spam: 'Unsolicited ads',
      fallback: 'None of the other options match the input.',
    },
    { billing: 'Payments', spam: 'Ads' },
  ])
})
