# decide-ai

## 0.1.3

### Patch Changes

- bddde11: Fix TypeScript declaration generation for exported decision instances and routes built with bound checks. Inferred types now preserve option labels and chained checks without exposing private symbols.

## 0.1.2

### Patch Changes

- 97cd2d9: Republish with an updated npm CLI to refresh the package README. No runtime changes.

## 0.1.1

### Patch Changes

- 169e633: Organize the bundled coding agent skill under `skills/decide-ai/` and add guidance for choosing, composing and testing decisions.

## 0.1.0

Initial release of Decide for TypeScript.

- Express conditions, classify inputs and choose actions with reusable decision definitions.
- Route inputs to typed handlers, define a catch-all and skip actions with description-only branches.
- Compose semantic checks with Standard Schema validators and handle typed issues with `DecisionsError`, `safeEvaluate()` and `decision.safe`.
- Filter, categorize and rank lists. Use `beta.triage()` or `beta.safe.triage()` to combine compatible checks in one request per item.
- Set `minProbability` for the selected answer and inspect native provider confidence when available.
- Use Jev through Vercel AI Gateway by default or supply a compatible AI SDK decision provider.
- Batch compatible questions, cache model responses and test with `mockDecision()`.
