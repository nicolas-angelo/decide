---
title: mockDecision()
description: Create a predictable decision provider for tests.
---

## Signature

```ts
mockDecision(resolver)
```

## Example

```ts
import { createDecisions } from 'decide-ai'
import { mockDecision } from 'decide-ai/testing'
const model = mockDecision(() => true)
const decision = createDecisions({ model })
await decision.is('Work has stopped', 'The editor is frozen')
console.log(model.calls)
```

## Return value

A mock provider with a `calls` array recording the requests it receives.

The resolver receives the question, its ID and the input state. Return a compatible fixture for each question.
