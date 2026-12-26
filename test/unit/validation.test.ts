import { test, expect, expectTypeOf } from 'bun:test'
import { Experimental_DecisionMockModelV4 as Mock } from 'ai/test'
import { d, DecisionsError } from '@/validation'

const category = d.options({
  bike: 'cycling',
  boat: 'sailing',
  other: 'other',
})
const quality = d.score({
  levels: ['Missing', 'Vague', 'Partial', 'Clear', 'Complete'],
  instructions: 'How clear?',
})
const input = { title: 'bike', description: 'red', privateId: 1 }

test('one SDK request, inferred outputs, fractional mean and plurality', async () => {
  const model = new Mock({
    doDecide: async ({ questions }) => {
      expect(questions.category?.instructions).toBeTruthy()
      expect(Object.keys(questions)).toEqual([
        'spam',
        'category',
        'quality',
      ])
      return {
        warnings: [],
        answers: {
          spam: { type: 'boolean', probability: 0.1 },
          category: {
            type: 'choice',
            choice: 'bike',
            probabilities: { bike: 0.4, boat: 0.3, other: 0.3 },
          },
          quality: { type: 'score', score: 3.5 },
        },
      }
    },
  })
  const schema = d.schema({
    spam: d.boolean('Spam?').expect(false, 'spam'),
    category,
    quality,
  })
  const result = await d.evaluate(schema, input, { model })
  expectTypeOf(result).toEqualTypeOf<{
    spam: boolean
    category: 'bike' | 'boat' | 'other'
    quality: number
  }>()
  expect(result).toEqual({ spam: false, category: 'bike', quality: 3.5 })
})

test('groups identical field sets, omits unrelated fields, maps issues across requests', async () => {
  const states: unknown[] = []
  const model = new Mock({
    doDecide: async ({
      state,
      questions,
    }): Promise<Awaited<ReturnType<Mock['doDecide']>>> => {
      states.push(state)
      if ('quality' in questions)
        return {
          warnings: [],
          answers: { quality: { type: 'score', score: 1 } },
        }
      return {
        warnings: [],
        answers: {
          consistent: { type: 'boolean', probability: 0.02 },
          spam: { type: 'boolean', probability: 0.99 },
        },
      }
    },
  })
  const schema = d.schema({
    consistent: d
      .boolean('consistent?')
      .fields('title', 'description')
      .expect(true, 'conflict')
      .path('title'),
    spam: d
      .boolean('spam?')
      .fields('description', 'title')
      .expect(false, 'spam'),
    quality: quality
      .fields('description')
      .path('description')
      .gte(3, 'more details'),
  })
  await expect(schema.evaluate(input, { model })).rejects.toMatchObject({
    issues: [
      { path: ['title'], message: 'conflict' },
      { path: ['spam'], message: 'spam' },
      { path: ['description'], message: 'more details' },
    ],
  })
  expect(states).toEqual([
    [{ type: 'json', value: { description: 'red', title: 'bike' } }],
    [{ type: 'json', value: { description: 'red' } }],
  ])
})

test('missing fields fail before any provider call', async () => {
  let calls = 0
  const model = new Mock({
    doDecide: async () => {
      calls++
      throw Error()
    },
  })
  await expect(
    d
      .schema({ category, quality: quality.fields('missing') })
      .evaluate(input, { model })
  ).rejects.toThrow('Missing field')
  expect(calls).toBe(0)
})

test('uncertainty and auth errors never blame the input', async () => {
  const schema = d.schema({
    spam: d.boolean('spam?').expect(false, 'spam'),
  })
  const model = new Mock({
    doDecide: async () => ({
      warnings: [],
      answers: { spam: { type: 'boolean', probability: 0.6 } },
    }),
  })
  await expect(
    schema.evaluate(input, { model, minProbability: 0.8 })
  ).rejects.toBeInstanceOf(DecisionsError)
  const broken = new Mock({
    doDecide: async () => {
      throw Error('no credentials')
    },
  })
  await expect(
    schema.evaluate(input, { model: broken, maxRetries: 0 })
  ).rejects.toBeInstanceOf(DecisionsError)
})
