---
title: weigh()
description: Calculate a weighted score for one input.
---

## Signature

```ts
decision.weigh(input, scale, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const impact = decision.score({
  instructions: 'How disruptive is the problem?',
  levels: ['Cosmetic', 'Workaround available', 'Work stopped'],
})
const value = await decision.weigh(
  'Nobody can type in the editor.',
  impact
)
```

## Return value

A promise resolving to a number between zero and the last level index. Fractional values are possible.

Accepts a [score definition](/reference/score) or a scale object. Use [rank()](/reference/rank) to order a list.
