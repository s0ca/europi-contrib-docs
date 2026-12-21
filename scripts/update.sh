#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
docs=src/content/docs
source_dir=upstream/software/contrib
mode=remote
case "$#:${1-}" in
  0:) ;;
  1:--dry-run) mode=preview ;;
  1:--local) mode=local ;;
  1:--help) echo "Usage: scripts/update.sh [--dry-run | --local]"; exit 0 ;;
  *) echo "Usage: scripts/update.sh [--dry-run | --local]" >&2; exit 2 ;;
esac

for page in home about; do
  if [[ ! -s "$docs/$page.md" ]]; then
    echo "Missing local page: $docs/$page.md" >&2
    exit 1
  fi
done

if [[ $mode == preview ]]; then
  echo "Dry run using local upstream only. No fetch or changes to the site."
elif [[ $mode == remote ]]; then
  git submodule update --init --remote --merge -- upstream
fi
if [[ ! -d "$source_dir" ]]; then
  echo "Missing $source_dir. Initialize the upstream submodule first." >&2
  exit 1
fi

stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT

# Keep reserved routes out of both transfers. Never delete destination files.
reserved=(--exclude='/home.md' --exclude='/about.md' --exclude='/overview.md'
          --exclude='README.md' --exclude='/index.md')
imports=("${reserved[@]}" --exclude='/code/')
# Include images inside *-docs, but skip their Markdown (duplicate Starlight IDs).
rsync -r "${imports[@]}" --exclude='*-docs/' --include='*/' \
  --include='*.md' --exclude='*' "$source_dir/" "$stage/"
rsync -r "${imports[@]}" --include='*/' --include='*.png' --include='*.jpg' \
  --include='*.jpeg' --include='*.svg' --exclude='*' "$source_dir/" "$stage/"

node scripts/generate.mjs "$source_dir" "$stage" "$docs"
if [[ $mode == preview ]]; then
  if [[ -f "$stage/home.md" ]]; then
    diff -u "$docs/home.md" "$stage/home.md" || [[ $? == 1 ]]
  fi
else
  # Only publish the prepared files. code/ now contains our own generated pages.
  rsync -rc "${reserved[@]}" "$stage/" "$docs/"
  # home.md is always excluded from rsync. Only publish the validated Overview.
  if [[ -f "$stage/home.md" ]]; then
    mv "$stage/home.md" "$docs/home.md"
  fi
  if [[ $mode == remote ]]; then git status --short; fi
fi
