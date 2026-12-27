---
title: filter()
description: Keep items that satisfy a condition.
---

## Signature

```ts
decision.filter(items, condition, options?)
check.filter(items, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const issues = ['The editor freezes.', 'A label is misspelled.']
const bugs = await decision.filter(issues, 'Reports broken behavior')
```

## Return value

A promise resolving to the original matching items in input order.

Accepts a string or [boolean definition](/reference/boolean).
