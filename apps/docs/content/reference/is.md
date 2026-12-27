---
title: is()
description: Evaluate a condition and use the answer in an if statement.
---

## Signature

```ts
decision.is(condition, input, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const message = 'I was charged twice.'
if (await decision.is('Reports a duplicate charge', message)) {
  console.log('Review the payment')
}
```

## Return value

A promise resolving to a boolean. Pass a string or a [boolean check](/reference/boolean).

Use `decision.safe.is()` to handle decision errors as values. With `output: "detailed"`, inspect both the answer and its probability.
