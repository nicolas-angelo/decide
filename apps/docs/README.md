# Decide documentation

From the repository root, install both the library and the Blume app.

```sh
bun install --frozen-lockfile
bun run docs:install
bun run dev
```

Open http://localhost:3000. Set `PORT` to use a different port.
Edit `apps/docs/content/index.md` for the introduction at `/`.
Register new pages in `apps/docs/blume.config.ts`.

Run `bun run check:docs` and `bun run build:docs` from the root to check and build the site with Turborepo. The app has its own lockfile so Changesets continues to treat the root as the publishable package.

The playground at `/playground` interprets a subset of TypeScript with `decision` and `input` in scope. It calls the local library build with a keyword-based mock. Its probabilities demonstrate how to read results. They do not measure real model performance.

`bun run check:docs` also exercises every example and checks that arbitrary calls are rejected.
