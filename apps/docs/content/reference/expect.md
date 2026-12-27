---
title: expect()
description: Require the answer to equal a specific value.
---

## Signature

```ts
check.expect(expected, message?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const spam = decision
  .boolean('Contains promotional spam')
  .expect(false, 'Remove promotional content')
```

## Return value

A check with an equality constraint. A mismatch produces a validation issue.

Omit the message to use the generated description of the expected and received values.
