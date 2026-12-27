<div align="center">
  <img src="logo.svg" width="200px" align="center" alt="Decide logo" />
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

## What is Decide?

**Decide is a TypeScript library for expressing, composing and evaluating judgments with AI.**

Express decisions in natural language and use their results in familiar control flow, validation schemas and collection operations.

```ts
if (await decision.is('The customer wants a refund', message)) {
  await openRefundRequest(message)
}
```

## Features

- 🧠 Express conditions and control flow in natural language
- 📊 Filter, rank and categorize data using natural language
- ✅ Add semantic validation to any Standard Schema-compatible validator
- 🎯 Inspect model probabilities and configure decision thresholds
- ⚡ Automatically batch decisions for fewer model requests and faster execution
- 💾 Cache decisions with pluggable storage
- 🔌 Compatible with Vercel AI SDK decision providers

## Installation

```sh
bun add decide-ai
```

Or use `npm install decide-ai`, `pnpm add decide-ai`, or `yarn add decide-ai`.

## Skill for coding agents

If you use Claude Code, Codex, or Cursor, add the Decide AI skill to your project.

```sh
bunx --bun skills add nicolas-angelo/decide
```

## Quick start

Set `AI_GATEWAY_API_KEY` in your server environment.

By default, Decide uses Jev through [Vercel AI Gateway](https://vercel.com/docs/ai-gateway/modalities/decision). You can also [try it without a key](#test-without-an-api-key).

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

## Use the CLI

Pipe text into a decision with Bun and the same gateway key.

```sh
git diff | bunx --package decide-ai decide is "Removes a public API"
echo "Where is my invoice?" | bunx --package decide-ai decide classify billing support
```

Use `choose` for alternatives or `score "Urgency" low medium high` for a weighted score. Add `--detailed` for model metadata.

Save a reusable definition in `release.ts`.

```ts
import { createDecisions } from 'decide-ai'

export default createDecisions().boolean('Removes a public API')
```

```sh
git diff | bunx decide run ./release.ts
```

Install `decide-ai` locally for this example. Only run trusted files. They execute as code with access to your environment. Use `--json` for structured stdin. With `is --quiet`, exit codes are 0 for true, 1 for false, 2 for errors and 3 when the answer falls below `--min-probability`.

## Basic Usage

### Evaluate a condition

Express a condition in natural language and use the result anywhere you'd ordinarily use a boolean.

```ts
if (await decision.is('The customer wants a refund', message)) {
  await requestRefund(message)
}
```

### Classify an input

Classify an input into one of several categories.

```ts
const category = await decision.classify(message, [
  'billing',
  'support',
  'other',
])
```

Or provide a description for each category to help the model distinguish between them.

```ts
const topics = {
  billing: 'Charges, invoices, and refunds',
  support: 'Help using the product',
  other: 'Anything else',
}

const topic = await decision.classify(message, topics)
// 'billing' | 'support' | 'other'
```

### Choose a route

Use `choose` when you want to pick the next step. Like `classify`, it returns one key.

```ts
const route = await decision.choose(message, {
  refundReview: 'Review a request to reverse a payment',
  inbox: 'Handle a general inquiry',
})
```

### Branch on intent

`branch()` builds on `choose()` by running the handler for the selected option.

```ts
await decision.branch(message, {
  billing: text => notifyFinance(text),
  support: text => createTicket(text),
  fallback: text => requestManualReview(text),
})
```

Use `fallback` as a catch-all for inputs that don't match any other branch. Decide includes it as an option for the model only when you define it. A model refusal still raises an error.

You can return a value from any handler. `branch()` waits for the selected handler and returns its result.

```ts
const ticket = await decision.branch(message, {
  billing: text => ({ team: 'Finance', text }),
  support: text => ({ team: 'Customer care', text }),
})
```

### Skip an action

Provide a description instead of a handler when a match should do nothing. If the model selects `spam`, `branch()` returns `undefined` without calling another handler.

```ts
await decision.branch(message, {
  billing: notifyFinance,
  spam: 'Unsolicited promotional content',
  fallback: createTicket,
})
```

### Reuse branch descriptions

Define the options once and supply handlers where you use them.

```ts
const intent = decision.options({
  billing: 'Payments, invoices and refunds',
  support: 'Technical assistance',
})

await intent.branch(message, {
  billing: notifyFinance,
  support: createTicket,
  fallback: requestManualReview,
})
```

The same options work with `intent.evaluate(message)`, `intent.evaluateAll(messages)` and `intent.categorize(messages)`. Adding `fallback` to this call leaves the original options unchanged.

### Reuse a handler

Export a handler with `defineBranchHandler()`. Its description helps the model decide when to run it.

```ts
import { defineBranchHandler } from 'decide-ai'

export const billing = defineBranchHandler({
  description: 'Charges, invoices, and refunds',
  async run(text: string, { confidence }) {
    await notifyFinance(text, confidence)
  },
})
```

Combine it with inline handlers. Use `onError` to recover from a provider failure.

```ts
import { billing } from './billing'

await decision.branch(
  message,
  {
    billing,
    support: text => createTicket(text),
    fallback: text => requestManualReview(text),
  },
  {
    onError: (error, text) => retryLater(text, error),
  }
)
```

### Handler context

The first argument is the original input. The second tells you why the handler ran and how the model scored the other branches.

```ts
await decision.branch(message, {
  billing: async (text, { probability, probabilities }) => {
    if (probability === undefined || probability < 0.6) {
      return requestManualReview(text)
    }

    if ((probabilities?.support ?? 0) > 0.3) {
      await includeSupportTeam(text)
    }

    await notifyFinance(text)
  },
  support: text => createTicket(text),
  fallback: (text, { choice, confidence }) =>
    requestManualReview(text, { choice, confidence }),
})
```

- `choice` is the option the model selected.
- `probability` is the probability of the selected choice.
- `confidence` is the provider’s native confidence in its answer, or `undefined` if the provider omits it.
- `probabilities` contains a score for each branch. Both probability fields are optional because some providers omit the distribution.

Check probability inside a handler to set a threshold for that case. If you configure a threshold for the whole decision, `branch()` throws a `DecisionsError` with an `insufficient_probability` issue before running any handler when probability falls short.

Inline handlers infer the branch names. To keep autocomplete when exporting a handler, define it on a reusable set of options.

```ts
const intent = decision.options({
  billing: 'Charges and refunds',
  support: 'Help using the product',
})

export const handleBilling = intent.handler(
  (text: string, { choice, probabilities }) => {
    // choice is 'billing' | 'support'
    return notifyFinance(text, probabilities?.billing)
  }
)

await intent.branch(message, {
  billing: handleBilling,
  support: text => createTicket(text),
})
```

Use `defineErrorHandler()` to share an `onError` callback across branches. Cancellation and errors thrown inside a handler bypass `onError`.

### Score urgency

Describe the levels from lowest to highest. The first level is 0. With three levels, the score ranges from 0 to 2.

```ts
const urgency = decision.score({
  instructions: 'How much is this blocking the customer?',
  levels: [
    'Minor inconvenience',
    'Workaround available',
    'Unable to work',
  ],
})

const score = await decision.weigh(message, urgency)
```

A score can fall between levels because the model weights each level by its probability. For one label like `low`, `medium`, or `high`, use `classify`.

## Reuse a decision

Decisions become independently configurable, reusable units of application logic. Define a question once, then evaluate it against different inputs. The model runs only when you evaluate the definition.

```ts
const refund = decision.boolean('The customer wants a refund')

await refund.evaluate(message)
await refund.evaluate('Can you send me my last invoice?')
```

### Ask several questions together

Combine definitions in a schema. `decide` groups compatible questions into a single request.

```ts
const assessment = decision.schema({
  wantsRefund: refund,
  topic: decision.options(topics),
  urgency,
})

const result = await assessment.evaluate(message)
// { wantsRefund: boolean, topic: 'billing' | 'support' | 'other', urgency: number }
```

You can also pass a schema to `decision.evaluate(assessment, message)`.

## Work with lists

```ts
const messages = [
  'I need a refund for my last order.',
  'Nobody on my team can sign in.',
  'Where can I download my invoice?',
]
```

### Filter messages

Keep only the messages that match a condition.

```ts
const refunds = await decision.filter(messages, 'Requests a refund')
// ['I need a refund for my last order.']
```

### Group messages by topic

Define the topics once. Each group contains the original messages assigned to that topic.

```ts
const topics = decision.options({
  billing: 'Payments, invoices and refunds',
  support: 'Technical issues and account access',
  other: 'Anything else',
})

const grouped = await decision.categorize(messages, topics)
console.log(grouped.billing)
// ['I need a refund for my last order.', 'Where can I download my invoice?']
```

### Rank messages by urgency

Describe the levels from least to most urgent. `rank()` puts the highest-scoring messages first.

```ts
const urgency = decision.score({
  instructions: 'How much is this issue blocking the customer?',
  levels: ['Routine request', 'Work is slowed', 'Work is blocked'],
})

const ranked = await decision.rank(messages, urgency)
console.log(ranked[0])
// 'Nobody on my team can sign in.'
```

### Assess every message

Combine the topic and urgency definitions into a single `assessment` schema. `evaluateAll()` returns one assessment per message in the original order.

```ts
const assessment = decision.schema({
  topic: topics,
  urgency,
  wantsRefund: decision.boolean('The customer wants a refund'),
})

const results = await assessment.evaluateAll(messages)
console.log(results[0])
// { topic: 'billing', urgency: 0.2, wantsRefund: true }
```

### Triage GitHub issues (beta)

Decide which issues need attention first. Beta APIs may change between minor releases.

Filter, group and prioritize issues in one call. `triage()` combines the decisions behind `filter()`, `categorize()` and `rank()`. Compatible questions can share a model request per issue, reducing the number of requests compared with separate passes.

```ts
const issues = [
  { number: 41, title: 'Tooltip overlaps the toolbar on mobile' },
  { number: 42, title: 'Add CSV export to reports' },
  { number: 43, title: 'All users locked out after upgrading' },
  { number: 44, title: 'Love the new design!' },
]
```

Define which issues to keep, where they belong and how to order them.

```ts
const policy = {
  include: decision.boolean('Reports a problem or requests a change'),
  by: decision.options({
    bug: 'Existing functionality is broken',
    feature: 'A request for new functionality',
  }),
  priority: decision.score({
    instructions: 'How much does this affect users?',
    levels: ['Minor inconvenience', 'Work slowed', 'Work blocked'],
  }),
}

const queues = await decision.beta.triage(issues, policy)

queues.bug.map(issue => issue.number) // [43, 41]
queues.feature.map(issue => issue.number) // [42]
```

Each group contains the original issues, highest priority first. Decide leaves GitHub labels, assignees and comments untouched.

Omit `include` to keep every issue. When you supply it, Decide evaluates all three questions together, including for issues it ultimately skips. If you expect to discard most issues, filtering first can save work.

Use `beta.safe.triage()` to handle decision errors as results. Detailed output includes the original issue and its assessment.

```ts
const result = await decision.beta.safe.triage(issues, {
  ...policy,
  output: 'detailed',
})

if (result.success) {
  const next = result.data.bug[0]
  if (next) console.log(next.item.title, next.priority)
} else {
  console.log(result.error.issues)
}
```

## Handle uncertainty

### Inspect the probability

```ts
const answer = await refund.evaluate(message, { output: 'detailed' })

console.log(answer.value, answer.probability)
```

For booleans and choices, `probability` belongs to the selected value. If the model gives **yes** a probability of 0.02, the result is `{ value: false, probability: 0.98 }`.

A provider can also report its own `confidence`. The two numbers can differ. A weighted score has a distribution over levels when available, but no single selected level.

### Set a probability threshold

`minProbability` checks the selected answer’s probability. With a threshold of 0.9, either yes or no can qualify. If neither reaches 90%, Decide throws `DecisionsError` so you can send the message to review.

```ts
const strictRefund = refund.configure({ minProbability: 0.9 })
await strictRefund.evaluate(message, { timeout: 1500 })
```

Timeouts are in milliseconds. Call settings override definition settings, which override the defaults passed to `createDecisions`.

## Validate input

Start with any [Standard Schema](https://standardschema.dev/) validator. This example uses Zod. The text must pass the length check before the model sees it.

```ts
import { z } from 'zod'

const input = z.object({ text: z.string().min(10) })
```

### Add a semantic check

Reject promotional spam and attach the issue to the text field.

```ts
const submission = decision.input(input).checks({
  spam: decision
    .boolean('Contains promotional spam')
    .fields('text')
    .expect(false, 'Remove promotional content')
    .path('text'),
  topic: decision.options(topics),
})
```

### Choose what your handler receives

| Schema                   | Result              |
| ------------------------ | ------------------- |
| `submission.validate()`  | Parsed input        |
| `submission.transform()` | Typed checks        |
| `submission.enrich()`    | `{ input, checks }` |

For example, use `sValidator('json', submission.enrich())` in Hono. Failed expectations become validation issues. Provider failures and insufficient probability throw `DecisionsError`.

Use `submission.output` to validate existing answers or `assessment.toJSONSchema()` to document the result without calling a model.

## Handling errors

`evaluate()` throws a `DecisionsError` when a decision fails. Each issue includes a code, a path and a message.

```ts
import { DecisionsError } from 'decide-ai'

const review = decision.schema({
  spam: decision
    .boolean('Contains promotional spam')
    .expect(false, 'Remove promotional content')
    .path('text'),
})

try {
  await review.evaluate({ text: 'Buy now! Limited time offer!' })
} catch (error) {
  if (!(error instanceof DecisionsError)) throw error
  console.log(error.issues)
}
```

If the model flags the text as spam, the issue looks like this.

```ts
{
  code: 'invalid_value',
  path: ['text'],
  expected: false,
  received: true,
  message: 'Remove promotional content',
}
```

The model supplies the answer without a written explanation. You can provide your own message or let Decide generate one from the rule and the answer.

```ts
decision.boolean('Contains promotional spam').expect(false)
// If the answer is true: "Expected false, received true"
```

Use `isDecisionsError(error)` or `DecisionsError.isInstance(error)` to narrow an unknown error, including one from another copy of the package.

### Evaluate without throwing

Use `safeEvaluate()` on a boolean, a set of options, a score or a schema to get a result you can check directly.

```ts
const result = await review.safeEvaluate({ text: message })

if (result.success) {
  console.log(result.data.spam)
} else {
  console.log(result.error.issues)
}
```

Use `decision.safe` for inline calls. The arguments and successful return values match the regular methods.

```ts
const result = await decision.safe.choose(message, topics, {
  minProbability: 0.85,
})

if (result.success) {
  console.log(result.data)
} else {
  for (const issue of result.error.issues) {
    if (issue.code === 'insufficient_probability') {
      console.log(issue.choice, issue.probability, issue.minimum)
    }
  }
}
```

| Issue code                                                     | What happened                                                                     |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `invalid_value`, `too_small`                                   | The answer failed an expectation.                                                 |
| `insufficient_probability`, `tied_decision`                    | The threshold wasn't met or a boolean answer was tied.                            |
| `api_error`                                                    | The provider request failed. Check `statusCode` and `isRetryable` when available. |
| `refusal`                                                      | The model declined to answer.                                                     |
| `invalid_response`                                             | The provider returned a malformed answer.                                         |
| `invalid_request`, `unsupported_question`, `unsupported_model` | The request or model is incompatible.                                             |
| `timeout`, `aborted`                                           | The request timed out or was cancelled.                                           |

The original provider error is available as `error.cause`.

### Handle errors inside a branch

`safe.branch()` catches errors from selecting a branch. Once your handler starts, errors it throws propagate to the caller.

```ts
const result = await decision.safe.branch(message, {
  billing: text => database.tickets.create({ team: 'Finance', text }),
  fallback: text => requestManualReview(text),
})
```

If the model refuses to answer, you get `{ success: false, error }`. If the database write fails, the promise rejects with the database error. Invalid configuration, such as a probability threshold above 1, also throws.

## Test without an API key

Use a mock to exercise your code with a predictable answer. This example runs entirely offline.

```ts
import { createDecisions } from 'decide-ai'
import { mockDecision } from 'decide-ai/testing'

const model = mockDecision(() => true)
const local = createDecisions({ model })

const urgent = await local.is(
  'The customer is blocked',
  'I cannot sign in.'
)
// true
```

Inspect `model.calls` to see which questions and inputs your code sent.

## Security

**Treat model decisions as untrusted input.**

- Keep decision instructions separate from user-supplied content.
- Use decisions to classify intent and recommend actions.
- Enforce authorization and business rules independently before executing sensitive operations.
- Never rely on model probability as a security boundary.

A model can recognize that a customer wants a refund. Your application still needs to verify that the customer owns the order and that the order qualifies for a refund.

## Choose a model

### Vercel AI Gateway

The default model is `typesafe-ai/jev`. Pass a Gateway model ID to pin a specific version.

```ts
const pinned = createDecisions({ model: 'typesafe-ai/jev-1.16.0' })
```

Gateway also supports Vercel OIDC and provider keys configured in your team's Gateway settings.

### Connect directly to a provider

Pass an AI SDK V4 decision model to use its own authentication and transport. For TypeSafe, install `@ai-sdk/typesafe-ai` and set `TYPESAFE_AI_API_KEY`.

```ts
import { typeSafeAi } from '@ai-sdk/typesafe-ai'

const direct = createDecisions({
  model: typeSafeAi.decisionModel('jev-1.16.0'),
})
```

## Authors

Nicolas Angelo <https://github.com/nicolas-angelo>

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.
