---
title: evaluateDetailed()
description: Inspect the answer and metadata for each check in a schema.
---

## Signature

```ts
schema.evaluateDetailed(input, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const blocked = decision.boolean('The team cannot work')
const schema = decision.schema({ blocked })
const result = await schema.evaluateDetailed('All work has stopped.')
console.log(result.blocked.value, result.blocked.probability)
```

## Return value

A promise resolving to an object of detailed results keyed by check name.

For a single check, use [evaluate()](/reference/evaluate) with `output: "detailed"`.
