---
title: configure()
description: Override settings on a reusable check or schema.
---

## Signature

```ts
definition.configure(options)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const blocked = decision.boolean('The team cannot work')
const strict = blocked.configure({ minProbability: 0.9 })
await strict.evaluate('The editor is down.', { timeout: 1500 })
```

## Return value

A new definition. The original keeps its settings.

Per-call settings take precedence over definition settings and instance defaults.
