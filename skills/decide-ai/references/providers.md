# Choose a provider

String model IDs use Vercel AI Gateway. Set `AI_GATEWAY_API_KEY` on the server. Use `createDecisions()` for `typesafe-ai/jev` or pin a version for repeatable deployments.

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions({ model: 'typesafe-ai/jev-1.16.0' })
```

## Connect directly

Pass an AI SDK V4 decision model to use its own authentication and transport. For TypeSafe, install `@ai-sdk/typesafe-ai` and set `TYPESAFE_AI_API_KEY`.

```ts
import { createDecisions } from 'decide-ai'
import { typeSafeAi } from '@ai-sdk/typesafe-ai'

const direct = createDecisions({
  model: typeSafeAi.decisionModel('jev-1.16.0'),
})
```
