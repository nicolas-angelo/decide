---
name: decide-ai
description: Use when adding AI-powered decisions to TypeScript with decide-ai. Covers natural language conditions, classification, branching, scoring, ranking, semantic validation, provider configuration, and tests with mockDecision.
---

# Decide

Decide is a TypeScript library for decision-driven programming. Express decisions in natural language and use their results in control flow, validation schemas and collection operations.

Decisions are independently configurable, reusable units of application logic.

## Getting started

Install `decide-ai` with the project's package manager. If the project already has a `createDecisions()` instance, reuse it to preserve its provider and runtime settings.

For a new project, set `AI_GATEWAY_API_KEY` in the server environment. The default model is Jev through Vercel AI Gateway.

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const message = 'Can I get my money back?'

if (await decision.is('The customer wants a refund', message)) {
  console.log('Refund requested')
}
```

## Choose the result

| Need            | Define once         | Run inline                                           | Apply to a collection               |
| --------------- | ------------------- | ---------------------------------------------------- | ----------------------------------- |
| Yes or no       | `boolean(question)` | `is(question, input)`                                | `filter` keeps matching items       |
| One label       | `options(labels)`   | `classify(input, labels)` or `choose(input, labels)` | `categorize` groups original items  |
| A number        | `score({ levels })` | `weigh(input, scale)`                                | `rank` sorts highest first          |
| Several answers | `schema(shape)`     | `evaluate(schema, input)`                            | `evaluateAll` preserves input order |

Use an inline call for a single decision. Define it once when several callers share the same criteria. Combine related checks in a schema so compatible questions can share a model request.

## Security

**Treat model decisions as untrusted input.**

- Keep decision instructions separate from user-supplied content.
- Use decisions to classify intent and recommend actions.
- Enforce authorization and business rules independently before executing sensitive operations.
- Never rely on model probability as a security boundary.

## References

Read only the references relevant to the task.

| Task                                                       | Reference                                    |
| ---------------------------------------------------------- | -------------------------------------------- |
| Evaluate conditions, classify inputs or branch on intent   | [Control flow](references/control-flow.md)   |
| Reuse decisions, define score levels or compose schemas    | [Definitions](references/definitions.md)     |
| Filter, rank, categorize or triage a list                  | [Collections](references/collections.md)     |
| Add semantic checks to a Standard Schema validator         | [Validation](references/validation.md)       |
| Choose between Gateway and a direct provider               | [Providers](references/providers.md)         |
| Tune probability thresholds, batching, caching or timeouts | [Configuration](references/configuration.md) |
| Handle uncertainty, failed checks and provider errors      | [Errors](references/errors.md)               |
| Mock a model and inspect requests in tests                 | [Testing](references/testing.md)             |
