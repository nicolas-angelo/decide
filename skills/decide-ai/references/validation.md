# Input validation

Pass an existing Standard Schema validator to `decision.input`. It parses the input before the model runs. This example uses Zod. Reuse the project's validator when available.

```ts
import { createDecisions } from 'decide-ai'
import { z } from 'zod'

const input = z.object({ text: z.string().trim().min(1) })
const decision = createDecisions()
const report = decision.input(input).checks({
  reproducible: decision
    .boolean('The report describes steps to reproduce the bug')
    .fields('text')
    .expect(true, 'Describe the steps that trigger the bug')
    .path('text'),
})

const schema = report.enrich()
const result = await schema['~standard'].validate({
  text: 'Click Export, select CSV, then click Save. The page freezes.',
})
```

## Choose what reaches the handler

| Method               | Successful value    |
| -------------------- | ------------------- |
| `report.validate()`  | Parsed input        |
| `report.transform()` | Typed checks        |
| `report.enrich()`    | `{ input, checks }` |

Pass one schema to the framework validator, for example `sValidator('json', report.enrich())` in Hono. Read the validated result in the handler to avoid running inference twice.

## Diagnose a failure

- A structural issue stops inference. `.fields()` selects keys from the parsed object. Ensure they exist after parsing. Apply field selection to every check that should see a restricted subset.
- A failed `.expect()` or score `.gte()` becomes a Standard Schema issue at `.path()`. Direct evaluation throws `DecisionsError` instead.
- An uncertain answer or provider failure throws `DecisionsError`. Handle it as an operational failure or route to review. Avoid blaming the user for an unavailable provider.
- To validate saved checks without inference, use `report.output`. Generating JSON Schema for the input also requires a validator that supplies Standard JSON Schema metadata.
