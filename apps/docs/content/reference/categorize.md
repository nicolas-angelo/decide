---
title: categorize()
description: Group items by their selected category.
---

## Signature

```ts
decision.categorize(items, categories, options?)
choices.categorize(items, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const issues = ['The editor freezes.', 'A label is misspelled.']
const area = decision.options({
  editor: 'Editing and formatting code',
  other: 'Anything unrelated to editing',
})
const groups = await area.categorize(issues)
console.log(groups.editor)
```

## Return value

A promise resolving to an object of arrays. Each category has an array, even if empty. Input order is preserved within each group.

Accepts the same categories as [classify()](/reference/classify).
