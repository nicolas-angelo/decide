---
title: Handling errors
description: Identify validation issues, insufficient probability and provider failures.
---

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const message = 'I was charged twice. Can I get one payment back?'
```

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

## Evaluate without throwing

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
const result = await decision.safe.classify(
  message,
  ['billing', 'other'],
  {
    minProbability: 0.85,
  }
)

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

## Handle errors inside a branch

`safe.branch()` catches errors from selecting a branch. Once your handler starts, errors it throws propagate to the caller.

```ts
const result = await decision.safe.branch(message, {
  billing: text => database.tickets.create({ team: 'Finance', text }),
  fallback: text => requestManualReview(text),
})
```

If the model refuses to answer, you get `{ success: false, error }`. If the database write fails, the promise rejects with the database error. Invalid configuration, such as a probability threshold above 1, also throws.
