---
title: input()
description: Start with an existing Standard Schema validator.
---

## Signature

```ts
decision.input(schema)
```

## Example

```ts
import { createDecisions } from 'decide-ai'
import { z } from 'zod'

const decision = createDecisions()
const form = decision.input(z.object({ text: z.string().min(10) }))
```

## Return value

A builder that runs structural validation before semantic checks. Invalid input skips inference.

Add [checks()](/reference/checks) or pass a shape directly to validate, transform or enrich.
