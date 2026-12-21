#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/scripts" "$tmp/bin"
ln -s "$PWD/node_modules" "$tmp/node_modules"
cp scripts/{update.sh,generate.mjs,sidebar.mjs,overview.mjs} "$tmp/scripts/"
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
for file in home about; do
  printf 'local %s\n```Python\n.png.png\n' "$file" > "$docs/$file.md"
done
printf '%s\n' '---' 'title: Original' '---' '```Python' 'x' '```' > "$src/demo.md"
printf '%s\n' '---' 'title: Local' '---' > "$docs/stale.md"
begin='<!-- BEGIN AUTO-GENERATED SCRIPTS -->'
end='<!-- END AUTO-GENERATED SCRIPTS -->'
printf '%s\n' "$begin" old "$end" 'Custom footer' >> "$docs/home.md"
cat > "$src/README.md" <<'MARKDOWN'
# Contributions

# List of packaged scripts

### Demo \[ [documentation](/software/contrib/demo.md) | [script](/software/contrib/demo.md) \]

Demo description

<details>
<summary><h2>Proof of Concept Scripts</h2></summary>

### Extra \[ [script](/software/contrib/extra.py) \]

</details>
MARKDOWN
echo 'pass' > "$src/extra.py"
echo img > "$src/demo-docs/demo.png"
printf 'print(1)' > "$src/demo.py"
cp -R "$docs" before
bash scripts/update.sh --dry-run > preview
diff -r before "$docs"
test ! -e git.log
grep -q '^ADD code/demo.md$' preview
grep -q '^ADD sidebar Original /demo/$' preview
grep -q '^ADD sidebar extra /code/extra/$' preview
grep -q '^UPDATE home.md' preview
grep -Fq '[script](code/demo)' preview

# Invalid input must fail before any generated page is published.
expect_failure() {
  cp -R "$docs" snapshot
  if bash scripts/update.sh --local > log 2>&1; then echo 'Expected failure'; exit 1; fi
  diff -r snapshot "$docs"
  mv snapshot "$tmp/failed-$1"
}
for markers in missing duplicate reversed; do
  case "$markers" in
    missing) echo "$begin" ;;
    duplicate) printf '%s\n' "$begin" "$begin" "$end" ;;
    reversed) printf '%s\n' "$end" "$begin" ;;
  esac > "$docs/home.md"
  expect_failure "$markers"
done
cp before/home.md "$docs/home.md"
mv "$src/README.md" readme
expect_failure absent
echo '# List of packaged scripts' > "$src/README.md"
expect_failure empty
echo '### Broken entry' >> "$src/README.md"
expect_failure malformed
mv readme "$src/README.md"
bash scripts/update.sh --local
sed '/<!-- BEGIN AUTO-GENERATED SCRIPTS -->/,$d' before/home.md > prefix
sed '/<!-- BEGIN AUTO-GENERATED SCRIPTS -->/,$d' "$docs/home.md" > actual
cmp prefix actual
test "$(tail -1 "$docs/home.md")" = 'Custom footer'
grep -Fq '[script](code/extra)' "$docs/home.md"
grep -Fq '[script](code/demo)' "$docs/home.md"
grep -Fq '<details>' "$docs/home.md"
for file in about stale; do cmp "before/$file.md" "$docs/$file.md"; done
for file in overview README index demo-docs/demo; do test ! -e "$docs/$file.md"; done
cmp "$src/demo-docs/demo.png" "$docs/demo-docs/demo.png"
test "$(grep -c '^title:' "$docs/demo.md")" = 1
grep -q '^title: Original$' "$docs/demo.md"
grep -q '^```python$' "$docs/demo.md"
grep -q '^print(1)$' "$docs/code/demo.md"
bash scripts/update.sh --dry-run > preview
if grep -E '^(ADD|UPDATE) ' preview; then exit 1; fi
test ! -e git.log
if bash scripts/update.sh --local --dry-run 2>/dev/null; then exit 1; fi
echo 'Update tests passed.'
