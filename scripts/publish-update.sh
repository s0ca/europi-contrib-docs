#!/usr/bin/env bash
# Run only in a clean Actions checkout. Never check out the candidate branch.
set -euo pipefail
artifact=$1
revision=$2
branch=automation/europi-upstream
ref=refs/heads/$branch
base=$(git rev-parse HEAD)
[[ $(git ls-remote origin refs/heads/main | cut -f1) == "$base" ]] || {
  echo "main moved during validation. Run again." >&2
  exit 1
}
git apply --cached --whitespace=nowarn "$artifact/update.patch"
node scripts/update-report.mjs "$revision" --verify
tree=$(git write-tree)
old=$(git ls-remote origin "$ref" | cut -f1)
bot='41898282+github-actions[bot]@users.noreply.github.com'
if [[ -n "$old" ]]; then
  git fetch --no-tags origin "$ref"
  [[ $(git log -1 --format=%ae "$old") == "$bot" ]] || {
    echo 'Automation branch contains manual work. Review it before retrying.' >&2
    exit 1
  }
fi
if [[ -z "$old" || $(git rev-parse "$old^{tree}") != "$tree" ]]; then
  git -c user.name='github-actions[bot]' -c user.email="$bot" commit -m "Update EuroPi documentation to ${revision:0:7}"
  git push --force-with-lease="$ref:$old" origin "HEAD:$ref"
fi

number=$(gh api "repos/$GITHUB_REPOSITORY/pulls?state=open&base=main&head=$GITHUB_REPOSITORY_OWNER:$branch" --jq '.[0].number // empty')
if [[ -z "$number" ]]; then
  gh pr create --base main --head "$branch" --title 'Update EuroPi contrib documentation' --body-file "$artifact/report.md"
else
  gh api --method PATCH "repos/$GITHUB_REPOSITORY/pulls/$number" -F "body=@$artifact/report.md" --jq .html_url
fi
