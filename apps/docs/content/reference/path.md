---
title: path()
description: Assign a validation issue to an input field.
---

## Signature

```ts
check.path(first, ...segments)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const spam = decision
  .boolean('Contains promotional spam')
  .expect(false)
  .path('text')
```

## Return value

A check with a custom issue path.

Use [fields()](/reference/fields) to control the input sent to the model.
