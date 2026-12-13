#!/usr/bin/env bash
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

link_config() {
  local source="$1"
  local target="$2"
  local backup

  mkdir -p "$(dirname "$target")"

  if [ -L "$target" ]; then
    if [ "$(readlink "$target")" = "$source" ]; then
      echo "ok: $target"
      return
    fi
    ln -sfn "$source" "$target"
    echo "relinked: $target"
    return
  fi

  if [ -e "$target" ]; then
    if [ -f "$source" ] && [ -f "$target" ] && cmp -s "$source" "$target"; then
      rm "$target"
    else
      backup="$target.backup-$(date +%Y%m%d%H%M%S)"
      mv "$target" "$backup"
      echo "backed up: $target -> $backup"
    fi
  fi

  ln -sfn "$source" "$target"
  echo "linked: $target"
}

for item in settings.json keymap.json; do
  link_config "$REPO/zed/$item" "$HOME/.config/zed/$item"
done

# Karabiner rule (enable once in Karabiner: Complex Modifications > Add predefined rule)
link_config "$REPO/macos/karabiner/windows-word-keys.json" \
  "$HOME/.config/karabiner/assets/complex_modifications/dotfiles-windows-word-keys.json"

# Wake hook for sleepwatcher (restarts AltTab so its gesture survives sleep)
link_config "$REPO/macos/wakeup.sh" "$HOME/.wakeup"
