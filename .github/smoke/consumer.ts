import { strict as assert } from 'node:assert'
import { createDecisions } from 'decide-ai'
import { standard } from 'decide-ai/standard'
import { mockDecision } from 'decide-ai/testing'
import { d } from 'decide-ai/validation'

const model = mockDecision({ topic: 'billing', urgent: false })
const decision = createDecisions({ model })
const assessment = decision.schema({
  topic: d.options({ billing: 'Payments', support: 'Technical issues' }),
  urgent: d.boolean('The user cannot continue working'),
})
const result = await assessment.evaluate({ text: 'Can I get a receipt?' })

type Expected = { topic: 'billing' | 'support'; urgent: boolean }
const checked: Expected = result
// @ts-expect-error the published types must reject labels outside the options
const invalid: typeof result.topic = 'unknown'
void invalid

assert.equal(typeof standard, 'function')
assert.deepEqual(checked, { topic: 'billing', urgent: false })
assert.equal(model.calls.length, 1)

assert.equal(createDecisions().model, 'typesafe-ai/jev')
process.env.AI_GATEWAY_API_KEY = 'mock'
globalThis.fetch = async (_url, init) => {
  assert.equal(
    new Headers(init?.headers).get('ai-model-id'),
    'typesafe-ai/jev'
  )
  return Response.json({
    answers: { answer: { type: 'boolean', probability: 0.95 } },
  })
}
assert.equal(await createDecisions().is('Urgent?', 'Help!'), true)
