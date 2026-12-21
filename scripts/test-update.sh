#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/scripts" "$tmp/bin"
cp scripts/{update.sh,generate.mjs} "$tmp/scripts/"
cd "$tmp"
# Simulate Git locally. The dry run must not invoke it at all.
printf '%s\n' '#!/bin/sh' 'echo "$@" >> git.log' > bin/git
chmod +x bin/git
export PATH="$tmp/bin:$PATH"

src=upstream/software/contrib
docs=src/content/docs
mkdir -p "$src"/{code,demo-docs} "$docs"
for file in home about overview README index code/demo demo-docs/demo; do
  echo upstream > "$src/$file.md"
done
for file in home about stale; do
  printf 'local %s\n```Python\n.png.png\n' "$file" > "$docs/$file.md"
done
printf '%s\n' '---' 'title: Original' '---' '```Python' 'x' '```' > "$src/demo.md"
echo img > "$src/demo-docs/demo.png"
printf 'print(1)' > "$src/demo.py"
cp -R "$docs" before
bash scripts/update.sh --dry-run > preview
diff -r before "$docs"
test ! -e git.log
grep -q '^ADD code/demo.md$' preview
bash scripts/update.sh
for file in home about stale; do cmp "before/$file.md" "$docs/$file.md"; done
for file in overview README index demo-docs/demo; do test ! -e "$docs/$file.md"; done
cmp "$src/demo-docs/demo.png" "$docs/demo-docs/demo.png"
test "$(grep -c '^title:' "$docs/demo.md")" = 1
grep -q '^title: Original$' "$docs/demo.md"
grep -q '^```python$' "$docs/demo.md"
grep -q '^print(1)$' "$docs/code/demo.md"
bash scripts/update.sh --dry-run > preview
if grep -E '^(ADD|UPDATE) ' preview; then exit 1; fi
echo 'Update tests passed.'
