---
title: Testing
description: Exercise your application logic with predictable model answers.
---

Use a mock to exercise your code with a predictable answer.

```ts
import { createDecisions } from 'decide-ai'
import { mockDecision } from 'decide-ai/testing'

const model = mockDecision(() => true)
const local = createDecisions({ model })

const urgent = await local.is(
  'The customer is blocked',
  'I cannot sign in.'
)
// true
```

Inspect `model.calls` to see which questions and inputs your code sent.

## Test a threshold

Supply a full boolean answer to simulate a close call. Assert that the result goes to review when neither answer reaches the configured minimum.

```ts
import { expect, test } from 'bun:test'
import { createDecisions } from 'decide-ai'
import { mockDecision } from 'decide-ai/testing'

test('uncertain answers need review', async () => {
  const model = mockDecision(() => ({
    type: 'boolean' as const,
    probability: 0.55,
  }))
  const decision = createDecisions({ model, minProbability: 0.9 })
  const result = await decision.safe.is(
    'The customer is blocked',
    'It is slow'
  )

  expect(result.success).toBe(false)
  if (!result.success) {
    expect(result.error.issues[0]?.code).toBe('insufficient_probability')
  }
  expect(model.calls).toHaveLength(1)
})
```
