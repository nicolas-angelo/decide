---
title: Definitions
description: Name a judgment and combine it with other questions.
---

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const message = 'I was charged twice. Can I get one payment back?'
```

## Define once, reuse anywhere

Decisions are independently configurable, reusable units of application logic. Define a condition once, then use it to check a single message or filter an entire inbox. The model runs only when you evaluate the definition.

```ts
const refund = decision.boolean('The customer wants a refund')

const wantsRefund = await refund.evaluate(message)

const inbox = [message, 'Can you send me my last invoice?']
const refundRequests = await decision.filter(inbox, refund)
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
