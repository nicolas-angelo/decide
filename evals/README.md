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

## Replay a snapshot

Run `bun run eval:replay evals/runs/<file>.json` without a key. The table
shows accuracy among accepted cases, coverage, review count and accepted
mistake IDs. A zero threshold accepts any answer. Missing probabilities
require review at positive thresholds. Ties always require review.

For composed decisions the threshold applies to each judgment needed to
reach the bump. A patch needs both higher bumps ruled out and either a fix
or a distributed change. This minimum score is a policy heuristic, not a
calibrated probability. Agreement requires both strategies to clear the
threshold and select the same bump.

## Compare strategies

Run `bun run eval:compare development` first (200 paid requests). Freeze
instructions and thresholds before `bun run eval:compare holdout` (80 more).
Each case compares original and revised questions with and without structural
hints, plus direct classification. Comparison replay uses the revised
questions with hints. The main eval uses revised questions alone.

The hybrid simulation reuses the combined answers, overriding them for
unpublished files, removed exports and purely additive declarations.
The extractor assumes these single-file synthetic fixtures and a known
package layout. It cannot analyze arbitrary repository diffs. No model
ever receives labels or case IDs. All variants are advisory.

A tied response is recorded as a review and earns no accuracy credit.
Other request failures leave an incomplete snapshot. To finish missing
cases, append its path to the same comparison command with unchanged code
and fixtures. Once inspected, reserve a fresh holdout for future tuning.
