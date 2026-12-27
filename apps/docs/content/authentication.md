---
title: Authentication
description: Set up credentials for Vercel AI Gateway or connect with your provider’s API key.
---

## AI Gateway API key

For local development, create an [AI Gateway API key](https://vercel.com/dashboard/ai-gateway/api-keys) and add it to your `.env` file.

```sh title=".env"
AI_GATEWAY_API_KEY=your_api_key
```

`createDecisions()` reads `AI_GATEWAY_API_KEY` automatically. See [Providers](/providers) to choose a model.

## Vercel OIDC

If you deploy to Vercel, leave `AI_GATEWAY_API_KEY` unset. The AI SDK automatically uses your project’s [OIDC token](https://vercel.com/docs/ai-gateway/authentication-and-byok/oidc) to authenticate with AI Gateway.

## Bring your own key (BYOK)

To route requests through AI Gateway using your own provider credentials, [add your provider key](https://vercel.com/docs/ai-gateway/byok) in your team’s Gateway settings.

Your app still authenticates with AI Gateway using an API key or OIDC. Gateway uses the provider key for requests it sends on your behalf.

## Direct providers

When you [connect directly to a provider](/providers#connect-directly-to-a-provider), its SDK reads its own credentials. For example, the OpenAI provider reads this variable from your environment.

```sh title=".env"
OPENAI_API_KEY=your_api_key
```

You don’t need an AI Gateway key for direct requests.
