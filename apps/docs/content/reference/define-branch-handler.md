---
title: defineBranchHandler()
description: Define a reusable handler outside a branch call.
---

## Signature

```ts
defineBranchHandler(handler)
```

## Example

```ts
import { defineBranchHandler } from 'decide-ai'
const route = defineBranchHandler((text: string, context) => ({
  text,
  category: context.choice,
}))
```

## Return value

The supplied function or described handler. Defining it runs no model request.

Use [handler()](/reference/handler) when the choice keys are already known.
