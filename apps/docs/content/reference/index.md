---
title: createDecisions()
description: Create a decision instance and set defaults for its calls and definitions.
---

```ts
import { createDecisions } from 'decide-ai'

const decision = createDecisions({
  timeout: 1500,
  minProbability: 0.8,
  cache: { ttl: '1h' },
})
```

## Parameters

All settings are optional. Per-call options override definition settings, which override instance defaults.

| Option           | Behavior                                                                            |
| ---------------- | ----------------------------------------------------------------------------------- |
| `model`          | Gateway decision model ID or a V4 decision provider. Defaults to `typesafe-ai/jev`. |
| `timeout`        | Maximum wait in milliseconds.                                                       |
| `abortSignal`    | Cancel work with an AbortSignal.                                                    |
| `minProbability` | Require a minimum probability for a selected answer, from 0 to 1.                   |
| `cache`          | Configure a TTL and optional storage implementing `DecisionCache`.                  |
| `telemetry`      | Receive decision events through a callback.                                         |

## Return value

The instance exposes the configured `model` and methods for [defining checks](/reference/boolean), [branching](/reference/branch), [working with lists](/reference/filter) and [validating inputs](/reference/input).

See [Providers](/providers) for authentication and direct provider setup.
