---
title: Batching and caching
description: Reduce repeat requests and observe what reaches the model.
---

## Batch related questions

Group questions about the same input in a [schema](/definitions). Decide combines compatible questions into a single model request. Questions that select different input fields may require separate calls.

## Cache model answers

Keep a decision instance around between calls to reuse its in-memory cache.

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions({
  cache: { ttl: '1h', maxEntries: 256 },
  timeout: 1500,
  telemetry: ({ status, questions, durationMs }) => {
    console.log(status, questions, durationMs)
  },
})

const urgent = decision.boolean('The customer cannot work')
const message = 'My whole team is locked out.'

await urgent.evaluate(message)
await urgent.safeEvaluate(message, { minProbability: 0.95 })
```

Decide reapplies the [probability threshold](/probabilities) on each call. A cached answer can pass the first call and fall short on the second.

## Share storage

Supply `cache.storage` to reuse answers across processes. Implement the `DecisionCache` interface with asynchronous `get(key)`, `set(key, value, ttl)` and `delete(key)` methods. The TTL passed to storage is in milliseconds. Preserve JSON values when reading and writing.

Cache keys fingerprint the input, questions, model identity, provider options and cache scope. Treat cached answers as sensitive application data.
