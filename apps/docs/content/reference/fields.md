---
title: fields()
description: Select which fields a check considers.
---

## Signature

```ts
check.fields(first, ...others)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const relevant = decision
  .boolean('The title describes the issue')
  .fields('title', 'description')
```

## Return value

A check scoped to the named fields.

Checks with different field selections may need separate requests.
