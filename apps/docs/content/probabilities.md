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
```

Example output

```json
{
  "value": true,
  "probability": 0.98
}
```

For booleans and choices, `probability` belongs to the selected value. If the model gives **yes** a probability of 0.02, the result is `{ value: false, probability: 0.98 }`.

A provider can also report its own `confidence`. The two numbers can differ.

When the model returns probabilities for each level, the score is a [weighted average](https://ai-sdk.dev/docs/ai-sdk-core/decisions) across those levels. It can fall between two levels, so there’s no single selected level to report a probability for.

## Set a probability threshold

`minProbability` checks the selected answer’s probability. With a threshold of 0.9, either yes or no can qualify. If neither reaches 90%, Decide throws `DecisionsError` so you can send the message to review.

```ts
const strictRefund = refund.configure({ minProbability: 0.9 })
await strictRefund.evaluate(message, { timeout: 1500 })
```

Timeouts are in milliseconds. Call settings override definition settings, which override the defaults passed to `createDecisions`.
