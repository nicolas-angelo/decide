# Configure decisions

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions({
  timeout: 1500,
  batching: 'isolated',
  cache: { ttl: '1h' },
})
const spam = decision.boolean('Contains promotional spam', {
  minProbability: 0.85,
})
const result = await spam.safeEvaluate('Save 30% today', {
  minProbability: 0.95,
})
```

The call requires 95% probability. Other calls to `spam` still use 85%.

## Probability and confidence

Request `{ output: 'detailed' }` to inspect the selected answer's probability. The provider may also supply `confidence`. Leave it undefined when absent.

- The raw boolean probability means the chance of **true**. Detailed results give the probability of the selected value. The example gives false 90% support. It clears 85% and falls short of 95%. Exactly 50% throws.
- A choice uses the selected key's probability. A score with a threshold uses the probability mass on the same side of the threshold as the score. A bare score has no pass/fail probability gate.
- Call options override definition settings, which override instance defaults. `.configure()` returns a new definition. Use `timeout` in milliseconds and `abortSignal` for cancellation.

## Batching and caching

- Compatible checks over the same selected input can run together. `batchSize` controls the number of collection items processed together. It does not guarantee one request per chunk.
- Use `batching: 'isolated'` for independent inputs. Shared batching can put multiple inputs in the same provider request. Keep unrelated tenants separate.
- The cache stores provider answers. Changing the probability threshold reuses the raw answer and reapplies the threshold. Include a tenant-specific `cacheScope` when results must stay separate. Custom storage receives TTLs in milliseconds.
