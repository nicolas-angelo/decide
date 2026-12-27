---
title: checks()
description: Attach named semantic checks to parsed input.
---

## Signature

```ts
form.checks(shape)
```

## Example

```ts
import { createDecisions } from 'decide-ai'
import { z } from 'zod'

const decision = createDecisions()
const form = decision.input(z.object({ text: z.string().min(10) }))
const review = form.checks({
  spam: decision.boolean('Contains promotional spam').expect(false),
})
```

## Return value

A builder exposing validate, transform, enrich and an output schema.

The `output` property validates existing model answers without inference.
