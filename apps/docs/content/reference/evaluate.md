---
title: evaluate()
description: Run a definition against one input.
---

## Signature

```ts
definition.evaluate(input, options?)
decision.evaluate(schema, input, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const blocked = decision.boolean('The team cannot work')
const answer = await blocked.evaluate('Nobody can type in the editor.', {
  output: 'detailed',
})
console.log(answer.value, answer.probability)
```

## Return value

A promise resolving to the typed answer. A schema returns an object keyed by check name.

Set `output` to `"detailed"` to include metadata. See [Probabilities](/probabilities).
