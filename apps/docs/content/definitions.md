---
title: Definitions
description: Name a judgment and combine it with other questions.
---

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const message = 'I was charged twice. Can I get one payment back?'
```

Decisions become independently configurable, reusable units of application logic. Define a question once, then evaluate it against different inputs. The model runs only when you evaluate the definition.

```ts
const refund = decision.boolean('The customer wants a refund')

await refund.evaluate(message)
await refund.evaluate('Can you send me my last invoice?')
```

## Choose one answer

```ts
const topic = decision.options({
  billing: 'Charges and refunds',
  support: 'Technical issues',
  other: 'Anything else',
})
const label = await topic.evaluate(message)
```

## Score urgency

Describe the levels from lowest to highest. The first level is 0. With three levels, the score ranges from 0 to 2.

```ts
const urgency = decision.score({
  instructions: 'How much is this blocking the customer?',
  levels: [
    'Minor inconvenience',
    'Workaround available',
    'Unable to work',
  ],
})

const score = await decision.weigh(message, urgency)
```

A score can fall between levels because the model weights each level by its probability. For one label like `low`, `medium`, or `high`, use `classify`.

## Ask several questions together

Combine definitions in a schema. Decide groups compatible questions into a single request.

```ts
const assessment = decision.schema({
  wantsRefund: refund,
  topic,
  urgency,
})

const result = await assessment.evaluate(message)
// { wantsRefund: boolean, topic: 'billing' | 'support' | 'other', urgency: number }
```

You can also pass a schema to `decision.evaluate(assessment, message)`.
