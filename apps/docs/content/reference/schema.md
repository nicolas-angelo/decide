---
title: schema()
description: Group related checks for one input.
---

## Signature

```ts
decision.schema(shape, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const blocked = decision.boolean('The team cannot work')
const area = decision.options({
  editor: 'Editing and formatting code',
  other: 'Anything unrelated to editing',
})
const issue = decision.schema({ blocked, area })
const result = await issue.evaluate('Nobody can type in the editor.')
```

## Return value

A reusable schema. Each key in the shape maps to its check’s inferred value type.

Include at least one check. Compatible questions can share a model request. Use [toJSONSchema()](/reference/to-json-schema) to inspect the result structure.
