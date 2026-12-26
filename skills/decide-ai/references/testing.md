# Mock a model in tests

Use `mockDecision()` to control the model's answer and test how your application responds.

```ts
import { expect, test } from 'bun:test'
import { createDecisions } from 'decide-ai'
import { mockDecision } from 'decide-ai/testing'

test('routes billing questions to finance', async () => {
  const model = mockDecision(() => 'billing')
  const decision = createDecisions({ model })

  const team = await decision.branch('Where is my invoice?', {
    billing: () => 'Finance',
    support: () => 'Customer care',
  })

  expect(team).toBe('Finance')
})
```

This test verifies routing. To measure how accurately the model recognizes billing questions, use labeled examples with a real model.

## Inspect requests

Use `mockDecision({ fieldName: value })` for a fixed schema. For generated question IDs, supply a callback receiving `{ id, question, state }`. Inspect `model.calls` to check submitted fields and request counts.

## Test a threshold change

Start with a fixed probability and change one setting at a time. This example verifies the difference between a negative answer and an uncertain one.

```ts
import { createDecisions, DecisionsError } from 'decide-ai'
import { mockDecision } from 'decide-ai/testing'

const model = mockDecision(() => ({ type: 'boolean', probability: 0.1 }))
const decision = createDecisions({ model, cache: { ttl: '1h' } })
const spam = decision.boolean('Contains unsolicited advertising', {
  minProbability: 0.85,
})
const message = 'How do I export a report?'
const answer = await spam.evaluate(message, { output: 'detailed' })
// { value: false, probability: 0.9 }

try {
  await spam.evaluate(message, { minProbability: 0.95 })
  throw new Error('Expected an uncertain decision')
} catch (error) {
  if (!(error instanceof DecisionsError)) throw error
}
if (model.calls.length !== 1) throw new Error('Expected a cache hit')
```
