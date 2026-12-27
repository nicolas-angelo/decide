---
title: isDecisionsError()
description: Narrow an unknown error to DecisionsError.
---

## Signature

```ts
isDecisionsError(error)
```

## Example

```ts
import { isDecisionsError } from 'decide-ai'
function report(error: unknown) {
  if (isDecisionsError(error)) console.log(error.issues)
}
```

## Return value

A boolean type guard. The two guards are equivalent.

See [Handling errors](/errors) for issue codes and safe calls.
