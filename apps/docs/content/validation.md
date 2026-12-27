---
title: Validation
description: Add semantic checks to any Standard Schema-compatible validator.
---

Start with any [Standard Schema](https://standardschema.dev/) validator. This example uses Zod. The text must pass the length check before the model sees it.

```ts
import { createDecisions } from 'decide-ai'
import { z } from 'zod'

const decision = createDecisions()
const input = z.object({ text: z.string().min(10) })
```

## Add a semantic check

Reject promotional spam and attach the issue to the text field.

```ts
const submission = decision.input(input).checks({
  spam: decision
    .boolean('Contains promotional spam')
    .fields('text')
    .expect(false, 'Remove promotional content')
    .path('text'),
  topic: decision.options({
    billing: 'Charges and refunds',
    support: 'Technical issues',
    other: 'Anything else',
  }),
})
```

## Choose what your handler receives

| Schema                   | Result              |
| ------------------------ | ------------------- |
| `submission.validate()`  | Parsed input        |
| `submission.transform()` | Typed checks        |
| `submission.enrich()`    | `{ input, checks }` |

For example, use `sValidator('json', submission.enrich())` in Hono. Failed expectations become validation issues. Provider failures and insufficient probability throw `DecisionsError`.

Use `submission.output` to validate existing answers or `toJSONSchema()` on a [decision schema](/definitions) to document the result without calling a model.
