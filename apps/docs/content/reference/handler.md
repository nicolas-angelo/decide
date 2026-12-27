---
title: handler()
description: Type a branch handler with the keys of an options definition.
---

## Signature

```ts
choices.handler(handler)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const area = decision.options({
  editor: 'Editing and formatting code',
  other: 'Anything unrelated to editing',
})
const route = area.handler((text: string, context) => ({
  text,
  category: context.choice,
}))
```

## Return value

The supplied handler with its context typed to the definition’s keys.

Pass it to [branch()](/reference/branch) on the same definition.
