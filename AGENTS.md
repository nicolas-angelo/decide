# Working on Decide

Use Bun 1.5.0 and install with `bun install --frozen-lockfile`. Run commands from the repository root.

- `src/actions.ts` binds reusable definitions and inline calls. Keep their behavior and option precedence consistent.
- `src/validation.ts` compiles checks and applies expectations. Preserve field selection and separate provider errors from semantic issues.
- `src/runtime.ts`, `src/batch.ts` and `src/cache.ts` govern provider calls. Keep separate callers isolated and reapply probability thresholds to cached answers.
- `src/standard.ts` adapts Standard Schema. Output validation and schema introspection must stay deterministic.
- Edit TypeScript source. The build generates `dist/`. Use extensionless `@/…` imports inside `src/`. The build resolves them for Node ESM and declarations.

## Checks

Run `bun run fmt`, `bun run fmt:check`, `bun run lint`, `bun run typecheck` and `bun run test`. Review automatic fixes from `bun run lint:fix`. Bun reads formatting and lint settings from `bunfig.toml`.

- Put isolated Bun tests in `test/unit/` and import source via `@/index`, `@/testing` or another `@/…` alias. `bun test` and `bun run test:unit` run these without building.
- Put offline integration tests in `test/integration/`. Use public `decide-ai` imports and shared fixtures in `test/fixtures/`. Run `bun run test:integration` to build first. `bun run test` runs both offline suites.
- Put compile-only assertions in `test/types/*.test-d.ts`. The typecheck script checks them against built declarations.
- Name live checks `test/live/*.live.test.ts`. Skip unless `LIVE_TESTS=1` and required credentials are present. Live tests are excluded from normal discovery and CI execution.

## Public changes

Update README examples and `skills/decide-ai/SKILL.md` when public APIs change. Use `bun run changeset` for releasable changes and include the generated Markdown file in the PR. The release workflow manages version PRs and npm publishing.

Use @ai-sdk/gateway for string IDs. Keep supplied V4 provider instances intact.
Review src/protocol.ts when Vercel versions its decision model interface.
Keep validation, retries and cancellation shared across adapters.
