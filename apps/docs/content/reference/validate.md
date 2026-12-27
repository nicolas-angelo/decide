---
title: validate()
description: Preserve input after semantic validation.
---

## Signature

```ts
review.validate(options?)
form.validate(shape, options?)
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
const schema = review.validate()
const result = await schema['~standard'].validate({
  text: 'Here is my review.',
})
```

## Return value

A Standard Schema validator. Successful validation produces the parsed input.

Failed expectations produce validation issues. Provider failures and insufficient probability throw `DecisionsError`.
