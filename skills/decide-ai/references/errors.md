# Handle decision errors

Use `decision.safe` for inline calls or `definition.safeEvaluate(input)` for reusable decisions.

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const result = await decision.safe.choose(
  'I need help',
  { billing: 'Payments and invoices', support: 'Technical help' },
  {
    minProbability: 0.85,
  }
)

if (result.success) {
  console.log(result.data)
} else {
  for (const issue of result.error.issues) {
    console.log(issue.code, issue.path, issue.message)
  }
}
```

For throwing calls, narrow with `isDecisionsError(error)` or `DecisionsError.isInstance(error)`. Inspect each issue's code. Only `invalid_value` and `too_small` describe failed expectations. Treat uncertainty and provider failures separately. Keep raw provider causes out of client responses.

## Branch recovery

A model can select an explicit `fallback` for unmatched input. A refusal or unmet probability threshold does not select that branch. Use the third argument to `branch` to supply `onError(error, input)` for provider failures. Cancellation bypasses that callback.

Exceptions from application handlers propagate even with `decision.safe.branch`. Handle failed writes in the application before retrying any side effects.
