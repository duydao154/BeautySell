#!/usr/bin/env bash
# Push the current branch's commits straight to origin/main.
#
# Safety checks before pushing:
#   - runs from the repo root, whatever folder you start it in
#   - fetches origin, then refuses unless main can fast-forward to HEAD
#     (so nothing on origin/main is ever overwritten; no force push)
#   - lists the commits that will land on main and asks for a "y"
#
# Usage:  scripts/push-main.sh          (asks before pushing)
#         scripts/push-main.sh --yes    (no question)
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

remote=origin
target=main

echo "Fetching $remote..."
git fetch --quiet "$remote"

if ! git merge-base --is-ancestor "$remote/$target" HEAD; then
  echo "Stop: $remote/$target has commits that are not in your branch." >&2
  echo "Rebase first:  git rebase --autostash $remote/$target" >&2
  exit 1
fi

commits=$(git log --oneline "$remote/$target..HEAD")
if [ -z "$commits" ]; then
  echo "Nothing to push: $remote/$target already has everything in HEAD."
  exit 0
fi

echo
echo "These commits will be pushed to $remote/$target:"
echo "$commits"
echo

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "Note: you have uncommitted changes. They will NOT be pushed:"
  git status --short --untracked-files=no
  echo
fi

if [ "${1:-}" != "--yes" ]; then
  read -r -p "Push to $remote/$target? [y/N] " answer
  case "$answer" in
    y | Y | yes) ;;
    *) echo "Cancelled."; exit 1 ;;
  esac
fi

git push "$remote" "HEAD:$target"
echo "Done. $remote/$target is now at $(git rev-parse --short HEAD)."
