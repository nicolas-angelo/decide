# Decide documentation

From the repository root, install both the library and the Blume app.

```sh
bun install --frozen-lockfile
bun run docs:install
bun run dev
```

Open http://localhost:3000. Set `PORT` to use a different port.
Edit `apps/docs/content/index.mdx` for the introduction at `/`.
Register new pages in `apps/docs/blume.config.ts`.

Run `bun run check:docs` and `bun run build:docs` from the root to check and build the site with Turborepo. The app has its own lockfile so Changesets continues to treat the root as the publishable package.

## Playground

The playground interprets a restricted subset of TypeScript. Top-level JSON keys become variables. Mock mode runs in the browser and simulates probabilities using keyword matching.

### Vercel login

Register a [Sign in with Vercel app](https://vercel.com/docs/sign-in-with-vercel/getting-started) with team read access and AI Gateway Use permission. Register the exact callback URL for each environment, for example `http://localhost:4328/api/playground?action=callback`.

Set these environment variables before starting the dev server and in the deployment runtime. Use the exact origin without a trailing slash.

```sh
PLAYGROUND_ORIGIN=http://localhost:4328
VERCEL_APP_CLIENT_ID=...
VERCEL_APP_CLIENT_SECRET=...
```

Login selects Gateway. If multiple teams are available, choose the billing team in the model menu. Only Run submits code and JSON to the docs server, which evaluates the supported operations using the signed-in user’s Gateway credits. Each run allows up to eight model requests. The encrypted HTTP-only session expires within one hour. Sign out from the model menu.

Without credentials, Mock still works. Run `bun run check:docs` to exercise the examples and simulate OAuth and Gateway calls without a live account.
