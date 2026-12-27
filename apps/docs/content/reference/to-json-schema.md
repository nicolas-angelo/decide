---
title: toJSONSchema()
description: Describe the output of a decision schema without running it.
---

## Signature

```ts
schema.toJSONSchema()
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const blocked = decision.boolean('The team cannot work')
const schema = decision.schema({ blocked })
const json = schema.toJSONSchema()
```

## Return value

A JSON Schema document targeting draft 2020-12. No provider request is made.
