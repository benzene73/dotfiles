#!/usr/bin/env bash
# Recreate the ~/.pi/agent/ symlinks that point at this repo.
# Run once per machine after cloning. Idempotent — safe to re-run.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AGENT="$HOME/.pi/agent"
mkdir -p "$AGENT"

for item in agents extensions AGENTS.md settings.json; do
	target="$AGENT/$item"
	if [ -L "$target" ]; then
		echo "ok (already a symlink): $item"
	elif [ -e "$target" ]; then
		echo "WARN: $target exists and is NOT a symlink — move it aside, then re-run"
	else
		ln -s "$REPO/$item" "$target"
		echo "linked: $item"
	fi
done
