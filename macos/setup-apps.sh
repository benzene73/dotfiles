#!/usr/bin/env bash
# macOS apps and system defaults: editor handlers, window switching, gestures.
# Idempotent; safe to re-run. Requires Homebrew.
set -euo pipefail

if ! command -v brew >/dev/null 2>&1; then
  echo "Homebrew is required: https://brew.sh" >&2
  exit 1
fi

# --- Apps (see macos/Brewfile) ------------------------------------------------
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if ! brew bundle --file="$HERE/Brewfile" --no-upgrade; then
  echo "warning: some Brewfile entries failed, often because the app was installed" >&2
  echo "outside Homebrew. Continuing with defaults." >&2
fi

# --- Default text editor: CotEditor (Markdown stays with iA Writer) ----------
COT=com.coteditor.CotEditor
for uti in public.plain-text public.json public.log com.apple.log; do
  duti -s "$COT" "$uti" all
done
for ext in txt conf ini yaml yml toml json log; do
  duti -s "$COT" ".$ext" all
done

IA=pro.writer.mac
if [ -d "/Applications/iA Writer.app" ]; then
  duti -s "$IA" .md all
  duti -s "$IA" net.daringfireball.markdown all
else
  echo "note: iA Writer not installed; .md handler left unchanged"
fi

# --- Trackpad: three-finger swipe up = Mission Control (four fingers off) ----
for d in com.apple.AppleMultitouchTrackpad com.apple.driver.AppleBluetoothMultitouch.trackpad; do
  defaults write "$d" TrackpadThreeFingerVertSwipeGesture -int 2
  defaults write "$d" TrackpadFourFingerVertSwipeGesture -int 0
done
defaults -currentHost write -g com.apple.trackpad.threeFingerVertSwipeGesture -int 2
defaults -currentHost write -g com.apple.trackpad.fourFingerVertSwipeGesture -int 0
defaults write com.apple.dock showMissionControlGestureEnabled -bool true
killall Dock 2>/dev/null || true

# --- AltTab: three-finger horizontal swipe switches windows (Windows-style) --
defaults write com.lwouis.alt-tab-macos nextWindowGesture -int 1

cat <<'EOF'

Done. Manual steps (macOS only allows these by hand):
  - AltTab: grant Accessibility and Screen & System Audio Recording, then relaunch it.
  - LuLu: open it once and approve its system extension and content filter.
  - Trackpad gestures may need a log out/in to take effect.
EOF
