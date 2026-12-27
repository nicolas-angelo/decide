---
title: DecisionsError.isInstance()
description: Narrow an unknown error to DecisionsError.
---

## Signature

```ts
DecisionsError.isInstance(error)
```

## Example

```ts
import { DecisionsError } from 'decide-ai'
function report(error: unknown) {
  if (DecisionsError.isInstance(error)) console.log(error.issues)
}
```

## Return value

A boolean type guard. The two guards are equivalent.

See [Handling errors](/errors) for issue codes and safe calls.
