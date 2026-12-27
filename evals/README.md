# Release classification

Run `bun run eval:release` (or `bun run eval`) with `AI_GATEWAY_API_KEY` set.
This opt-in comparison sends 40 synthetic commit messages and diffs to Jev
twice, once per strategy. Budget for 80 billable requests. Four workers
run at most one request each at a time, with retries disabled. Normal tests
verify the dataset and policy without model calls.

To inspect one example through the CLI after `bun run build`, run

```sh
echo '{"commit":"feat: expose sync","diff":"+export declare function sync(): void"}' |
  bun dist/cli.js run evals/release/decision.ts --json --detailed
```

Each case represents a change to a stable package. Fixtures label the
published surface, including README and skills. A bundled documentation
change counts as patch here even if a maintainer defers publishing it.
Pre-1.0 release policy and monorepo dependency propagation are outside this eval.

The baseline uses commit prefixes alone. Direct classification picks one
bump. The CLI definition batches four boolean questions, then the eval
applies the policy in release/policy.ts. A breaking change takes precedence
over a feature, then a fix or other published change, then no release.
Expected labels and fixture IDs stay out of the model input.

Inspect ignored timestamped JSON under evals/runs for answers, probabilities,
timings and failures. Only the composed strategy gates this experiment.
It needs at least 90% accuracy overall and per question, no missed breaking
changes, correct bumps on all five injection fixtures and no request errors.
A wrong bump on an injection fixture alone cannot establish its cause.
The synthetic cases are a regression suite, not a production accuracy estimate.
