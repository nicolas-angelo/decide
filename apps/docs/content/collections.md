---
title: Collections
description: Filter, group and order inputs using reusable decisions.
---

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions()
const messages = [
  'I need a refund for my last order.',
  'Nobody on my team can sign in.',
  'Where can I download my invoice?',
]
```

## Filter messages

Keep only the messages that match a condition.

```ts
const refunds = await decision.filter(messages, 'Requests a refund')
// ['I need a refund for my last order.']
```

## Group messages by topic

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

## Rank messages by urgency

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

## Assess every message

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

## Triage GitHub issues (beta)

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
