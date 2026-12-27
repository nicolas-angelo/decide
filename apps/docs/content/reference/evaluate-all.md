---
title: evaluateAll()
description: Evaluate every item in a list.
---

## Signature

```ts
definition.evaluateAll(items, options?)
decision.evaluateAll(schema, items, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const issues = ['The editor freezes.', 'A label is misspelled.']
const blocked = decision.boolean('The team cannot work')
const answers = await blocked.evaluateAll(issues, { batchSize: 8 })
```

## Return value

A promise resolving to one result per item, in the original order.

Use `output: "detailed"` to keep metadata for each item.
