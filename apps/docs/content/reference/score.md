---
title: score()
description: Define a numeric scale with ordered descriptions.
---

## Signature

```ts
decision.score({ levels, instructions? }, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const impact = decision.score({
  instructions: 'How disruptive is the problem?',
  levels: ['Cosmetic', 'Workaround available', 'Work stopped'],
})
const score = await impact.evaluate('Nobody can type in the editor.')
```

## Return value

A numeric check. Supply at least two distinct, nonempty levels.

The score is the probability-weighted average of zero-based level positions. With probabilities of 10%, 30% and 60%, this scale yields `0 × 0.1 + 1 × 0.3 + 2 × 0.6 = 1.5`. See [weigh()](/reference/weigh).
