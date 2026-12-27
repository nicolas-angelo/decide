# Control flow

Use `is(question, input)` for a boolean condition. Use `classify` to name what an input is and `choose` to select an action. Both return a literal key. Use `branch` when the application should run the handler and return its result.

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const route = decision.options({
  bug: 'An existing feature fails',
  other: 'The report needs manual triage',
})
const ticket = { text: 'CSV export fails, but XLS works.' }

const queue = await route.branch(ticket, {
  bug: report => ({ team: 'engineering', report }),
  other: report => ({ team: 'support', report }),
})
```

## Dispatch a handler

- Give each key a distinct description. Add a `fallback` handler for unmatched input only. Check probability inside each handler for per-case policies. A configured probability threshold blocks dispatch when unmet. Handlers receive `(input, { choice, probability, confidence, probabilities })`. Probabilities and confidence can be absent. Use `onError(error, input)` in branch options to recover from provider failures. Cancellation and handler exceptions propagate.
- Supply a handler or description per key. A description-only match returns `undefined` without running another handler. The model sees `fallback` only when explicitly defined. Calling `branch` again can repeat those effects even if the model answer was cached.

Use `route.handler(fn)` to preserve the option keys in a reusable handler. Export standalone handlers with `defineBranchHandler` or `defineErrorHandler`. See [Errors](errors.md) for recovery behavior.

## Security

**Treat model decisions as untrusted input.** Keep branch descriptions in application code and pass user content as input. A message can influence which handler runs, even when the selected option has a high probability.

Use the selected branch to identify intent. Before a handler performs a sensitive action, check permissions and business rules independently. For example, a refund handler must verify order ownership and refund eligibility before issuing payment.
