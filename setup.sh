#!/usr/bin/env bash
# Recreate the ~/.pi/agent/ symlinks that point at this repo.
# Run once per machine after cloning. Idempotent — safe to re-run.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AGENT="$HOME/.pi/agent"
mkdir -p "$AGENT"

for item in agents extensions AGENTS.md settings.json models.json; do
	target="$AGENT/$item"
	want="$REPO/$item"
	if [ -L "$target" ] && [ "$(readlink "$target")" = "$want" ]; then
		echo "ok (already linked): $item"
	elif [ -L "$target" ]; then
		# wrong or dangling symlink (e.g. the repo was moved/renamed) — repoint it
		ln -sfn "$want" "$target"
		echo "relinked: $item"
	elif [ -e "$target" ]; then
		echo "WARN: $target exists and is NOT a symlink — move it aside, then re-run"
	else
		ln -s "$want" "$target"
		echo "linked: $item"
	fi
done
