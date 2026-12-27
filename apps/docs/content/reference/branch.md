---
title: branch()
description: Choose a case and run its handler.
---

## Signature

```ts
decision.branch(input, handlers, options?)
```

## Example

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const team = await decision.branch('I need an invoice', {
  billing: {
    description: 'Invoices and payments',
    run: (text, context) => ({
      text,
      team: 'Finance',
      probability: context.probability,
    }),
  },
  fallback: text => ({ text, team: 'Support' }),
})
```

## Return value

A promise resolving to the selected handler’s return value. A case with only a description returns `undefined`.

## Handler context

The second argument contains `choice`, `probability`, `probabilities` and provider-reported `confidence` when available. The model can select `fallback` only if supplied. A refusal or failed threshold does not select it.

Use [defineErrorHandler()](/reference/define-error-handler) for provider errors. Exceptions thrown by your handler propagate even with `decision.safe.branch()`.
