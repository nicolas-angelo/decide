---
title: safeEvaluate()
description: Handle a failed decision without a try/catch block.
---

## Signature

```ts
definition.safeEvaluate(input, options?)
decision.safeEvaluate(schema, input, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const blocked = decision.boolean('The team cannot work')
const result = await blocked.safeEvaluate('The editor keeps crashing.')
if (result.success) console.log(result.data)
else console.log(result.error.issues)
```

## Return value

A promise resolving to `{ success: true, data }` or `{ success: false, error }`.

Invalid configuration can still throw. See [Handling errors](/errors).
