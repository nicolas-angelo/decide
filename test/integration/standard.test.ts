import { expect, expectTypeOf, test } from 'bun:test'
import { DecisionsError } from 'decide-ai/validation'
import { createDecisions, standard } from 'decide-ai/standard'
import { Experimental_DecisionMockModelV4 as Mock } from 'ai/test'
import { input, check, model, target } from '../fixtures/listing.js'
import type { StandardSchemaV1 } from '@standard-schema/spec'
import { d } from 'decide-ai/validation'

test('output schema is synchronous and deterministic', () => {
  const listing = d.schema({
    spam: d.boolean('Spam?'),
    category: d.options({ a: 'A', b: 'B' }),
    quality: d.score({
      levels: ['Missing', 'Vague', 'Partial', 'Clear', 'Complete'],
      instructions: 'Quality?',
    }),
  })
  const output = listing.output['~standard']
  expect(output.jsonSchema.output(target)).toEqual({
    type: 'object',
    properties: {
      spam: { type: 'boolean' },
      category: { type: 'string', enum: ['a', 'b'] },
      quality: { type: 'number', minimum: 0, maximum: 4 },
    },
    required: ['spam', 'category', 'quality'],
    additionalProperties: false,
  })
  const value = { spam: false, category: 'a' as const, quality: 3.5 }
  expect(output.validate(value)).toEqual({ value })
  expect(
    output.validate({ spam: 'false', category: 'bad', quality: 6 })
  ).toHaveProperty('issues.length', 3)
})

test('factory preserves parsed input in validate and enrich', async () => {
  const bind = createDecisions({ model })
  const validate = bind(check, { input, mode: 'validate' })
  const enrich = bind(check, { input, mode: 'enrich' })
  expectTypeOf<
    StandardSchemaV1.InferOutput<typeof enrich>
  >().toEqualTypeOf<{
    input: { title: string }
    checks: { spam: boolean }
  }>()
  const data = { title: ' bike ' }
  expect(await validate['~standard'].validate(data)).toEqual({
    value: { title: 'bike' },
  })
  expect(await enrich['~standard'].validate(data)).toEqual({
    value: { input: { title: 'bike' }, checks: { spam: false } },
  })
  expect(enrich['~standard'].jsonSchema.output(target)).toHaveProperty(
    'properties.input.properties.title.type',
    'string'
  )
})

test('provider failures propagate', async () => {
  const schema = standard(check, { model: new Mock(), maxRetries: 0 })
  await expect(
    Promise.resolve(schema['~standard'].validate({}))
  ).rejects.toBeInstanceOf(DecisionsError)
})

test('factory override changes batching, documentation never invokes the model', async () => {
  let calls = 0
  const configured = createDecisions({
    batching: false,
    model: new Mock({
      doDecide: async ({ questions }) => {
        calls++
        return {
          warnings: [],
          answers: Object.fromEntries(
            Object.keys(questions).map(id => [
              id,
              { type: 'boolean', probability: 0.8 },
            ])
          ),
        }
      },
    }),
  })
  const checks = d.schema({ a: d.boolean('a'), b: d.boolean('b') })
  const grouped = configured(checks, { input, batching: 'isolated' })
  expect(grouped['~standard'].jsonSchema.input(target)).toHaveProperty(
    'properties.title'
  )
  expect(grouped['~standard'].jsonSchema.output(target)).toEqual(
    checks.toJSONSchema()
  )
  expect(calls).toBe(0)
  await grouped['~standard'].validate({ title: 'bike' })
  expect(calls).toBe(1)
  await configured(checks, { input })['~standard'].validate({
    title: 'bike',
  })
  expect(calls).toBe(3)
})

test('fluent checks expose a typed output contract without inference', () => {
  const d = createDecisions({ model: new Mock() })
  const schema = d.input(input).checks({ helpful: d.boolean('Helpful?') })
  expectTypeOf<
    StandardSchemaV1.InferOutput<typeof schema.output>
  >().toEqualTypeOf<{ helpful: boolean }>()
  const output = schema.output['~standard']
  expect(output.validate({ helpful: false })).toEqual({
    value: { helpful: false },
  })
  expect(output.validate({ helpful: 'yes' })).toHaveProperty(
    'issues.length',
    1
  )
  expect(output.jsonSchema.output(target)).toHaveProperty(
    'properties.helpful.type',
    'boolean'
  )
})

test('enrich passes per-route reporting tags to the decision model', async () => {
  const providerOptions = {
    gateway: { tags: ['app:demo', 'feature:reviews'] },
  }
  let received: unknown
  const factory = createDecisions({
    model: new Mock({
      doDecide: async options => {
        received = options.providerOptions
        return {
          warnings: [],
          answers: { spam: { type: 'boolean', probability: 0.05 } },
        }
      },
    }),
  })
  const schema = factory
    .input(input)
    .checks({ spam: d.boolean('Spam?') })
    .enrich({ providerOptions })
  await schema['~standard'].validate({ title: 'Great battery' })
  expect(received).toEqual(providerOptions)
})
