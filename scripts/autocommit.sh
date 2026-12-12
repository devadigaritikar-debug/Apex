#!/bin/sh
set -eu
git add -A
node scripts/check.cjs
git diff --cached --quiet && exit 0
git commit -m "${1:-chore: update $(git diff --cached --stat | tail -1)}"
if git remote get-url origin >/dev/null 2>&1; then git push -u origin HEAD; fi
