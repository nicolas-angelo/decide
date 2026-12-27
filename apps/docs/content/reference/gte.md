---
title: gte()
description: Require a minimum numeric score.
---

## Signature

```ts
score.gte(minimum, message?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const quality = decision
  .score({
    levels: ['No details', 'Some details', 'Reproducible example'],
  })
  .gte(1, 'Add more detail')
```

## Return value

A score check with an inclusive lower bound.

The minimum applies to the weighted score. Use `minProbability` for a selected answer’s probability.
