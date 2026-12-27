---
title: choose()
description: Choose the best next action from described options.
---

## Signature

```ts
decision.choose(input, choices, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const action = await decision.choose('All builds fail', {
  escalate: 'An outage needs immediate attention',
  queue: 'The issue can wait',
})
```

## Return value

A promise resolving to a key from the description map or [options definition](/reference/options).

No handler runs. Use [branch()](/reference/branch) to run the selected action.
