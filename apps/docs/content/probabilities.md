---
title: Probabilities
description: Inspect the selected answer and decide when to escalate.
---

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const message = 'I was charged twice. Can I get one payment back?'
```

## Inspect the probability

```ts
const refund = decision.boolean('The customer wants a refund')
const answer = await refund.evaluate(message, { output: 'detailed' })

console.log(answer.value, answer.probability)
```

For booleans and choices, `probability` belongs to the selected value. If the model gives **yes** a probability of 0.02, the result is `{ value: false, probability: 0.98 }`.

A provider can also report its own `confidence`. The two numbers can differ. A weighted score has a distribution over levels when available, but no single selected level.

## Set a probability threshold

`minProbability` checks the selected answer’s probability. With a threshold of 0.9, either yes or no can qualify. If neither reaches 90%, Decide throws `DecisionsError` so you can send the message to review.

```ts
const strictRefund = refund.configure({ minProbability: 0.9 })
await strictRefund.evaluate(message, { timeout: 1500 })
```

Timeouts are in milliseconds. Call settings override definition settings, which override the defaults passed to `createDecisions`.
