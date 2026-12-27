---
title: Control flow
description: Choose the next step from the meaning of an input.
---

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const message = 'I was charged twice. Can I get one payment back?'
```

## Evaluate a condition

Express a condition in natural language and use the result anywhere you'd ordinarily use a boolean.

```ts
if (await decision.is('The customer wants a refund', message)) {
  await requestRefund(message)
}
```

## Classify an input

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

## Choose a route

Use `choose` when you want to pick the next step. Like `classify`, it returns one key.

```ts
const route = await decision.choose(message, {
  refundReview: 'Review a request to reverse a payment',
  inbox: 'Handle a general inquiry',
})
```

## Branch on intent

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

## Skip an action

Provide a description instead of a handler when a match should do nothing. If the model selects `spam`, `branch()` returns `undefined` without calling another handler.

```ts
await decision.branch(message, {
  billing: notifyFinance,
  spam: 'Unsolicited promotional content',
  fallback: createTicket,
})
```

## Reuse branch descriptions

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

## Reuse a handler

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

## Handler context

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
