---
title: enrich()
description: Keep the parsed input alongside the model answers.
---

## Signature

```ts
review.enrich(options?)
form.enrich(shape, options?)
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
const schema = review.enrich()
const result = await schema['~standard'].validate({
  text: 'Here is my review.',
})
```

## Return value

A Standard Schema validator. Successful validation produces an object containing both `input` and `checks`.

Failed expectations produce validation issues. Provider failures and insufficient probability throw `DecisionsError`.
