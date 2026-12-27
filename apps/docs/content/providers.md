---
title: Providers
description: Use Vercel AI Gateway or supply an AI SDK V4 decision model.
---

## Vercel AI Gateway

Set `AI_GATEWAY_API_KEY` in your server environment. The default model is `typesafe-ai/jev`. Pass a Gateway model ID to pin a specific version.

```ts
import { createDecisions } from 'decide-ai'

const pinned = createDecisions({ model: 'typesafe-ai/jev-1.16.0' })
```

Gateway also supports Vercel OIDC and provider keys configured in your team's Gateway settings.

## Connect directly to a provider

Pass an AI SDK V4 decision model to use its own authentication and transport. For TypeSafe, install `@ai-sdk/typesafe-ai` and set `TYPESAFE_AI_API_KEY`.

```ts
import { createDecisions } from 'decide-ai'
import { typeSafeAi } from '@ai-sdk/typesafe-ai'

const direct = createDecisions({
  model: typeSafeAi.decisionModel('jev-1.16.0'),
})
```
