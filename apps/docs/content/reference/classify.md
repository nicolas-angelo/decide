---
title: classify()
description: Assign an input to one of several categories.
---

## Signature

```ts
decision.classify(input, categories, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const category = await decision.classify('I cannot sign in', [
  'billing',
  'support',
  'other',
])
```

## Return value

A promise resolving to one of the category names. Here the result is typed as `'billing' | 'support' | 'other'`.

Pass an object of descriptions or an [options definition](/reference/options) to clarify ambiguous categories. Labels must be distinct.
