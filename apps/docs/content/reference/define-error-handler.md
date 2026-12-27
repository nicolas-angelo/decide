---
title: defineErrorHandler()
description: Handle provider errors during branch selection.
---

## Signature

```ts
defineErrorHandler(handler)
```

## Example

```ts
import { defineErrorHandler } from 'decide-ai'
const recover = defineErrorHandler((error, text: string) => ({
  text,
  issues: error.issues,
}))
```

## Return value

The supplied error handler. Pass it as `onError` in the third argument to [branch()](/reference/branch).

Cancellation and errors from a selected handler bypass this callback.
