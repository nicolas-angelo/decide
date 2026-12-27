---
title: standard()
description: Wrap a decision schema with the Standard Schema interface.
---

## Signature

```ts
standard(schema, options)
```

## Example

```ts
import { d, defaultModel, standard } from 'decide-ai'
const checks = d.schema({ blocked: d.boolean('Work has stopped') })
const validator = standard(checks, { model: defaultModel })
```

## Return value

A Standard Schema validator. The default mode is transform.

Use [input()](/reference/input) for the fluent API.
