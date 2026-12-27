---
title: What is Decide?
description: Decide is a TypeScript library for expressing, composing and evaluating judgments with AI.
---

Describe a condition in natural language and use the answer anywhere you’d use a boolean.

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const message = 'My team is locked out. Can you help?'

if (await decision.is('The customer cannot work', message)) {
  console.log('Flag for urgent review')
}
```

## Define once, reuse anywhere

A decision can be an independently configurable unit of application logic. Give the condition a name, then apply it to a single message or a whole inbox.

```ts
const blocked = decision.boolean('The customer cannot work')

const urgent = await blocked.evaluate(message)
const queue = await decision.filter([message, 'Thanks!'], blocked)
```

The model runs when you evaluate the decision. You can reuse the same definition in a [schema](/definitions), a [collection](/collections) or a [validation rule](/validation).

## Where to start

- [Quickstart](/quickstart) walks through your first decision with Jev.
- [Testing](/testing) shows how to mock a model without an API key.
- [Control flow](/control-flow) shows how to route input to a handler.
- [Probabilities](/probabilities) explains how to send uncertain answers to review.
