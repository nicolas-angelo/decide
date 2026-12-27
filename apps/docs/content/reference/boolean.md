---
title: boolean()
description: Define a yes-or-no judgment.
---

## Signature

```ts
decision.boolean(condition, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const blocked = decision.boolean('The team cannot work')
const result = await blocked.evaluate('Nobody can type in the editor.')
```

## Return value

A reusable boolean check. Creating it makes no model request.

Use [is()](/reference/is) for a single decision or [filter()](/reference/filter) to keep matching items.
