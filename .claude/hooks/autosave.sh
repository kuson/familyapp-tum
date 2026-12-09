#!/usr/bin/env bash
# Auto-save: runs after every Claude reply (Stop hook).
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0

# Commit anything Claude left uncommitted.
if [ -n "$(git status --porcelain)" ]; then
  git add -A
  git commit -q -m "Auto-save $(date -u +%Y-%m-%dT%H:%MZ)" || true
fi

# Push the current branch (also pushes commits Claude made but didn't push).
git push -q -u origin HEAD >/dev/null 2>&1 || true
exit 0
