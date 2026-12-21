#!/usr/bin/env bash
# Exercise real indexes and binary patches, with no commits, network or PRs.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
root=$PWD
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
base=$(git rev-parse HEAD)
objects=$(git rev-parse --path-format=absolute --git-path objects)
revision=1111111111111111111111111111111111111111
export GITHUB_OUTPUT="$tmp/output" GITHUB_REPOSITORY=example/site GITHUB_REPOSITORY_OWNER=example
export REAL_GIT=$(command -v git)
cd "$tmp"
git init -q
echo "$objects" > .git/objects/info/alternates
git update-ref HEAD "$base"
git read-tree HEAD
mkdir -p scripts bin dist candidate src/content/docs/{code,demo-docs}
cp "$root/scripts/update-report.mjs" scripts/
cat >bin/git <<'MOCK'
#!/usr/bin/env bash
case "$*" in
  '-C upstream diff '*) if [[ -f removed ]]; then printf 'software/contrib/obsolete.py\0'; fi ;;
  'ls-remote origin refs/heads/main') "$REAL_GIT" rev-parse HEAD ;;
  'ls-remote origin refs/heads/automation/europi-upstream') if [[ -f existing ]]; then "$REAL_GIT" rev-parse HEAD; fi ;;
  'fetch '*) exit 0 ;;
  'log -1 --format=%ae '*) echo '41898282+github-actions[bot]@users.noreply.github.com' ;;
  'push '*|'-c user.name='*) echo "$*" >> calls ;;
  *) exec "$REAL_GIT" "$@" ;;
esac
MOCK
cat >bin/gh <<'MOCK'
#!/usr/bin/env bash
echo "$*" >> calls
if [[ -f existing && "$*" == 'api repos/'* ]]; then echo 42; fi
MOCK
chmod +x bin/*
export PATH="$tmp/bin:$PATH"

pin() {
  git read-tree HEAD
  git update-index --add --cacheinfo "160000,$revision,upstream"
}
echo '{"changed":[],"navigation":[],"scripts":54}' > preview.json
report() { node scripts/update-report.mjs "$revision" preview.json > candidate/report.md; }
pin
report
grep -qx 'relevant=false' output
touch removed
report
grep -qx 'relevant=true' output
grep -q 'obsolete.py' candidate/report.md

docs=src/content/docs
for path in "$docs/about.md" "$docs/home.md" scripts/other.mjs; do
  pin
  echo 'Unexpected' > "$path"
  git add "$path"
  if report 2> error; then exit 1; fi
done
pin
git update-index --force-remove "$docs/arp.md"
if report 2> error; then exit 1; fi
pin
git show "HEAD:$docs/home.md" | sed 's/Welcome/Changed introduction/' > "$docs/home.md"
git add "$docs/home.md"
if report 2> error; then exit 1; fi
grep -q 'custom content changed' error

pin
git show "HEAD:$docs/home.md" | sed 's/List of packaged scripts/List of packaged scripts (test)/' > "$docs/home.md"
echo guide > "$docs/arp.md"
echo python > "$docs/code/demo.md"
printf 'sample\0binary' > "$docs/demo-docs/demo.png"
git add "$docs/home.md" "$docs/arp.md" "$docs/code/demo.md" "$docs/demo-docs/demo.png"
if report 2> error; then exit 1; fi
grep -q 'differ from the dry run' error
echo '{"changed":["home.md","arp.md","code/demo.md","demo-docs/demo.png"],"navigation":["/code/demo/"],"scripts":55}' > preview.json
report
grep -q '/code/demo/' candidate/report.md
grep -q '| Guides | 0 | 1 |' candidate/report.md
grep -q '| Python | 1 | 0 |' candidate/report.md
git diff --cached --binary --full-index --submodule=short > candidate/update.patch
expected=$(git write-tree)
for state in new existing; do
  git read-tree HEAD
  touch "$state"
  bash "$root/scripts/publish-update.sh" candidate "$revision"
  [[ $(git write-tree) == "$expected" ]]
done
grep -q '^pr create ' calls
grep -q '^api --method PATCH repos/example/site/pulls/42 ' calls
grep -q '^push --force-with-lease=refs/heads/automation/europi-upstream:' calls

echo '<a href="/europi-contrib-docs/missing/">Missing</a>' > dist/index.html
if node "$root/scripts/check-links.mjs" 2> error; then exit 1; fi
grep -q '/missing/' error
echo 'Automation tests passed.'
