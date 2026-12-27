#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 1 || ! -f "$1" ]]; then
  echo "Expected one decide-ai tarball" >&2
  exit 1
fi

# Install outside the checkout so self-references cannot resolve local source.
consumer=$(mktemp -d)
trap 'rm -rf "$consumer"' EXIT
cp "$1" "$consumer/package.tgz"
cp .github/smoke/consumer.ts "$consumer/"
ts=$(node -p "require('./package.json').devDependencies.typescript")
cd "$consumer"
printf '%s\n' '{"private":true,"type":"module"}' > package.json
npm install --ignore-scripts --no-audit --no-fund ./package.tgz "typescript@$ts" @types/node@24
node --input-type=module <<'JS'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = 'node_modules/decide-ai'
const { exports } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
for (const entry of Object.values(exports).flatMap(Object.values)) {
  if (!existsSync(join(root, entry))) throw new Error('Missing package entry: ' + entry)
}
JS
./node_modules/.bin/tsc --strict --module nodenext --target es2022 --types node consumer.ts
node consumer.js
bun consumer.js
