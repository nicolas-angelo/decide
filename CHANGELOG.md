# decide-ai

## 0.1.0

Initial release of Decide for TypeScript.

- Express conditions, classify inputs and choose actions with reusable decision definitions.
- Route inputs to typed handlers, define a catch-all and skip actions with description-only branches.
- Compose semantic checks with Standard Schema validators and handle typed issues with `DecisionsError`, `safeEvaluate()` and `decision.safe`.
- Filter, categorize and rank lists. Use `beta.triage()` or `beta.safe.triage()` to combine compatible checks in one request per item.
- Set `minProbability` for the selected answer and inspect native provider confidence when available.
- Use Jev through Vercel AI Gateway by default or supply a compatible AI SDK decision provider.
- Batch compatible questions, cache model responses and test with `mockDecision()`.
