import { expect, expectTypeOf, test } from 'bun:test'
import { DecisionsError } from 'decide-ai/validation'
import { createDecisions, standard } from 'decide-ai/standard'
import { Experimental_DecisionMockModelV4 as Mock } from 'ai/test'
import { input, check, model, target } from '../fixtures/listing.js'
import { sValidator } from '@hono/standard-validator'
import { Hono } from 'hono'

test('Hono validates before inference and transforms results', async () => {
  let calls = 0
  const schema = standard(check, {
    input,
    model: new Mock({
      doDecide: async () => {
        calls++
        return {
          warnings: [],
          answers: {
            spam: {
              type: 'boolean',
              probability: calls === 1 ? 0.05 : 0.95,
            },
          },
        }
      },
    }),
  })
  const app = new Hono().post('/', sValidator('json', schema), c => {
    const result = c.req.valid('json')
    expectTypeOf(result).toEqualTypeOf<{ spam: boolean }>()
    return c.json(result)
  })
  const post = (title: string) =>
    app.request('/', {
      method: 'POST',
      body: JSON.stringify({ title }),
      headers: { 'Content-Type': 'application/json' },
    })
  expect((await post(' ')).status).toBe(400)
  expect(calls).toBe(0)
  expect(await (await post('Item')).json()).toEqual({ spam: false })
  const bad = await post('Promo')
  expect(bad.status).toBe(400)
  expect(await bad.text()).toContain('No spam')
})

test('fluent decisions preserve typed Hono inputs, mapped errors and all three modes', async () => {
  const d = createDecisions({ model })
  const shape = {
    spam: d.boolean('Spam?').expect(false, 'No spam').path('title'),
  }
  const base = d.input(input)
  const review = base.checks(shape)
  const schema = base.enrich(shape)
  const app = new Hono().post('/', sValidator('json', schema), c => {
    const result = c.req.valid('json')
    expectTypeOf(result).toEqualTypeOf<{
      input: { title: string }
      checks: { spam: boolean }
    }>()
    return c.json(result)
  })
  const raw = { title: '  bike ' }
  const response = await app.request('/', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(raw),
  })
  expect(await response.json()).toEqual({
    input: { title: 'bike' },
    checks: { spam: false },
  })
  for (const s of [base.validate(shape), review.validate()])
    expect(await s['~standard'].validate(raw)).toEqual({
      value: { title: 'bike' },
    })
  for (const s of [
    base.transform(shape),
    review.transform({ batching: false }),
  ])
    expect(await s['~standard'].validate(raw)).toEqual({
      value: { spam: false },
    })
  expect(review.enrich()['~standard'].jsonSchema.output(target)).toEqual(
    schema['~standard'].jsonSchema.output(target)
  )
  const fail = base.validate({
    spam: d.boolean('Spam?').expect(true, 'Mismatch').path('title'),
  })
  expect(await fail['~standard'].validate(raw)).toEqual({
    issues: [{ message: 'Mismatch', path: ['title'] }],
  })
})

test('Hono stops before handler for expectation failures and forwards provider errors', async () => {
  let reached = false
  const d = createDecisions({ model, maxRetries: 0 })
  const app = new Hono()
  app.onError((error, c) => {
    if (error instanceof DecisionsError)
      return c.json({ error: 'Decision unavailable' }, 503)
    throw error
  })
  for (const [path, provider] of [
    ['/invalid', model],
    ['/offline', new Mock()],
  ] as const) {
    const schema = d
      .input(input)
      .enrich(
        { spam: d.boolean('Spam?').expect(true, 'Mismatch') },
        { model: provider }
      )
    app.post(path, sValidator('json', schema), c => {
      reached = true
      return c.json(c.req.valid('json'))
    })
  }
  const post = (path: string) =>
    app.request(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'bike' }),
    })
  expect((await post('/invalid')).status).toBe(400)
  expect((await post('/offline')).status).toBe(503)
  expect(reached).toBe(false)
})
