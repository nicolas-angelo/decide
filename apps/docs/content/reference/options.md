---
title: options()
description: Describe a fixed set of possible answers.
---

## Signature

```ts
decision.options(choices, configOrInstructions?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const area = decision.options({
  editor: 'Editing and formatting code',
  other: 'Anything unrelated to editing',
})
const result = await area.evaluate('Nobody can type in the editor.')
```

## Return value

A reusable check whose value is one of the supplied keys. Here the inferred type is `'editor' | 'other'`.

Pass a string as the second argument to customize the selection instruction, or an options object to configure evaluation.
