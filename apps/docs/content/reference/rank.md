---
title: rank()
description: Order items by how well they match a criterion.
---

## Signature

```ts
decision.rank(items, criterion, options?)
score.rank(items, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const issues = ['The editor freezes.', 'A label is misspelled.']
const ranked = await decision.rank(issues, 'Impact on users')
```

## Return value

A promise resolving to a new array of items ordered by descending score.

Pass a string, a scale object or a [score definition](/reference/score). To keep the numbers, use `score.evaluateAll(items)`.
