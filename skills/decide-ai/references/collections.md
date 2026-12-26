# Work with collections

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const issues = [
  'Export fails on Safari',
  'Nobody can sign in',
  'Love the redesign!',
]
const actionable = decision.boolean('Reports a specific problem')
const area = decision.options({
  exports: 'Export failures',
  authentication: 'Sign-in failures',
  other: 'Other issues',
})
const impact = decision.score({
  levels: ['Cosmetic', 'Workaround available', 'Blocked'],
})

const matches = await decision.filter(issues, actionable)
const groups = await decision.categorize(matches, area)
const ordered = await decision.rank(matches, impact)
```

Choose the operation that produces the result you need. `categorize` accepts category names or a map of names to descriptions. `rank` sorts highest first and preserves input order for ties. Use `impact.evaluateAll(issues)` to get one score per item in input order.

## Triage issues (beta)

When you need all three operations, replace the three calls above with a single triage call. Compatible checks can share a model request.

```ts
const queues = await decision.beta.triage(issues, {
  by: area,
  priority: impact,
  include: actionable,
})
```

Omit `include` to keep every item. Use `decision.beta.safe.triage` for a result object. Triage returns organized data. Assign issues or notify teams separately.
