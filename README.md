<div align="center">
  <a href="https://trydecide.vercel.app/"><img src="logo.svg" width="200px" align="center" alt="Decide logo" /></a>
  <h1 align="center">Decide AI</h1>
  <p align="center">
   A TypeScript library for expressing, composing and evaluating judgments with AI.
    <br/>
    by <a href="https://x.com/_nicolasangelo">@nicolas-angelo</a>
  </p>
</div>
<br/>

<p align="center">
  <a href="https://www.npmjs.com/package/decide-ai"><img alt="npm version: decide-ai" src="https://img.shields.io/npm/v/decide-ai.svg?style=for-the-badge&amp;labelColor=000000" height="28"></a>
  <a href="https://github.com/nicolas-angelo/decide/actions?query=branch%3Amain"><img alt="Decide CI status" src="https://img.shields.io/github/actions/workflow/status/nicolas-angelo/decide/release.yml.svg?event=push&amp;branch=main&amp;style=for-the-badge&amp;labelColor=000000" height="28"></a>
  <a href="https://github.com/nicolas-angelo/decide/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/nicolas-angelo/decide.svg?style=for-the-badge&amp;labelColor=000000" height="28"></a>
  <a href="https://www.skills.sh/nicolas-angelo/decide/decide-ai"><img alt="skills.sh: decide-ai" src="https://img.shields.io/badge/skills.sh-decide--ai-000000?style=for-the-badge&amp;labelColor=000000&amp;color=2563eb" height="28"></a>
</p>

<p align="center">
  <a href="https://trydecide.vercel.app">Documentation</a> ·
    <a href="https://trydecide.vercel.app/playground">Playground</a>
</p>

> [!WARNING]
> **Decide AI is experimental and likely to change between releases.**
> Not recommended for production use.

## What is Decide?

**Decide is a TypeScript library for expressing, composing and evaluating judgments with AI.**

Express decisions in natural language and use their results in familiar control flow, validation schemas and collection operations.

```ts
if (await decision.is('The customer wants a refund', message)) {
  await openRefundRequest(message)
}
```

## Installation

```sh
bun add decide-ai
```

## Skill for coding agents

If you use Claude Code, Codex, or Cursor, add the [Decide AI skill](https://skills.sh/nicolas-angelo/decide/decide-ai) to your project.

```sh
bunx --bun skills add nicolas-angelo/decide
```

## Quick start

Set `AI_GATEWAY_API_KEY` in your environment.

By default, Decide uses Jev through [Vercel AI Gateway](https://vercel.com/docs/ai-gateway/modalities/decision). You can also [try the playground](https://trydecide.vercel.app/playground) without an API key.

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

## Features

- 🧠 Express conditions and control flow in natural language
- 📊 Filter, rank and categorize data using natural language
- ✅ Add semantic validation to any Standard Schema-compatible validator
- 🎯 Inspect model probabilities and configure decision thresholds
- ⚡ Automatically batch decisions for fewer model requests and faster execution
- 💾 Cache decisions with pluggable storage
- 🔌 Compatible with Vercel AI SDK decision providers

## Documentation

Check out the [docs](https://trydecide.vercel.app/) or browse the [reference](https://trydecide.vercel.app/reference).

## Security

**Treat model decisions as untrusted input.**

- Keep decision instructions separate from user-supplied content.
- Use decisions to classify intent and recommend actions.
- Enforce authorization and business rules independently before executing sensitive operations.
- Never rely on model probability as a security boundary.

A model can recognize that a customer wants a refund. Your application still needs to verify that the customer owns the order and that the order qualifies for a refund.

## Authors

Nicolas Angelo <https://github.com/nicolas-angelo>

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.
