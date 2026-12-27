---
title: Quickstart
description: Install Decide and evaluate a condition in your first server-side script.
---

## Install Decide

```sh
bun add decide-ai
```

Or use `npm install decide-ai`, `pnpm add decide-ai`, or `yarn add decide-ai`.

## Make a decision

Set `AI_GATEWAY_API_KEY` in your server environment.

By default, Decide uses Jev through [Vercel AI Gateway](https://vercel.com/docs/ai-gateway/modalities/decision). You can also [try it without a key](/testing).

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()

const message = 'I was charged twice. Can I get one payment back?'

const wantsRefund = await decision.is(
  'The customer wants a refund',
  message
)
// boolean
```

Keep the key on the server. A live decision makes a provider request and may incur charges.

## Add the coding agent skill

If you use Claude Code, Codex, or Cursor, add the Decide AI skill to your project.

```sh
bunx --bun skills add nicolas-angelo/decide
```
