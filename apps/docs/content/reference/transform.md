---
title: transform()
description: Replace input with the results of its checks.
---

## Signature

```ts
review.transform(options?)
form.transform(shape, options?)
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
const schema = review.transform()
const result = await schema['~standard'].validate({
  text: 'Here is my review.',
})
```

## Return value

A Standard Schema validator. Successful validation produces the typed check results.

Failed expectations produce validation issues. Provider failures and insufficient probability throw `DecisionsError`.
