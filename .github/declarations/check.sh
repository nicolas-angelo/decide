#!/usr/bin/env bash
set -euo pipefail

consumer=$(mktemp -d)
trap 'rm -rf "$consumer"' EXIT
npm pack --silent --pack-destination "$consumer"
cp .github/declarations/*.ts "$consumer/"
ts=$(node -p "require('./package.json').devDependencies.typescript")
cd "$consumer"
printf '%s\n' '{"private":true,"type":"module"}' > package.json
npm install --ignore-scripts --no-audit --no-fund ./decide-ai-*.tgz "typescript@$ts" @types/node@24 zod@4

tsc=(./node_modules/.bin/tsc --strict --module nodenext --target es2022 --types node)
"${tsc[@]}" --declaration --emitDeclarationOnly --outDir emitted route.ts
if grep -En 'node_modules|decide-ai/dist/|@/|settings\]' emitted/route.d.ts; then
  echo "Consumer declarations leaked private implementation details" >&2
  exit 1
fi
# Only the emitted declaration is available to the downstream consumer.
"${tsc[@]}" --noEmit downstream.ts
