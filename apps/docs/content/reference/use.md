---
title: use()
description: Pass your instance settings to an adapter.
---

## Signature

```ts
decision.use(adapter)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const model = decision.use(settings => settings.model)
```

## Return value

Returns the adapter’s result. The adapter receives a shallow copy of the instance defaults.
