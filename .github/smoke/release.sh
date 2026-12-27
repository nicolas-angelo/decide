#!/usr/bin/env bash
set -euo pipefail

pack_dir=$(mktemp -d)
trap 'rm -rf "$pack_dir"' EXIT

# Changesets checks npm first. Only unpublished versions run the prepack build.
changeset pack --out-dir "$pack_dir"
shopt -s nullglob
packages=("$pack_dir"/packages/*.tgz)
if (( ${#packages[@]} )); then
  # Keep release credentials out of the temporary consumer.
  env -i HOME="$HOME" PATH="$PATH" bash .github/smoke/check.sh "${packages[@]}"
fi

# Publish the exact artifact we tested. An empty plan is a no-op.
changeset publish --from-pack-dir "$pack_dir"
