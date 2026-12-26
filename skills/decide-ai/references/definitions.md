# Reusable decisions

Definitions are synchronous. Call `.evaluate(input)` to run one or combine several in a schema.

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const impact = decision.score({
  instructions: 'Assess how the issue affects the customer’s work',
  levels: [
    'The problem is cosmetic and all tasks still work',
    'A task fails but the customer can use a workaround',
    'The customer cannot complete a required task',
  ],
})
const assessment = decision.schema({
  impact,
  reproducible: decision.boolean(
    'The report includes steps to reproduce the issue'
  ),
})

const ticket = 'Click Export, then CSV. The app freezes. XLS still works.'
const result = await assessment.evaluate(ticket)
```

## Define a score

- Describe each score level independently, from lowest to highest. Use at least two distinct descriptions. A three-level score spans 0 through 2. If level 1 gets 75% and level 2 gets 25%, `the score` is 1.25. Use `impact.evaluate(ticket, { output: 'detailed' })` to inspect the distribution when available.
- For discrete outcomes such as `low`, `medium` and `high`, use options. Rounding a mean can select a level the model considers unlikely.
