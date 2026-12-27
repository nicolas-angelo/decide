---
title: beta.triage()
description: Filter, categorize and prioritize work in a single schema.
---

## Signature

```ts
decision.beta.triage(items, { by, priority, include?, ...options })
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const issues = ['The editor freezes.', 'A label is misspelled.']
const area = decision.options({
  editor: 'Editing and formatting code',
  other: 'Anything unrelated to editing',
})
const impact = decision.score({
  instructions: 'How disruptive is the problem?',
  levels: ['Cosmetic', 'Workaround available', 'Work stopped'],
})
const queues = await decision.beta.triage(issues, {
  by: area,
  priority: impact,
  include: decision.boolean('Contains enough detail to act on'),
})
```

## Return value

A promise resolving to groups ordered by descending priority. Compatible checks can share a model request.

Set `output: "detailed"` for rows with item, category, priority, probability and confidence. The safe variant is `decision.beta.safe.triage()`.
