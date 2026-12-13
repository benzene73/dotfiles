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

# --- Hex: release the mic when idle, keep it warm 60 s after each dictation --
# Needs Hex running (the `hex` CLI talks to the app); otherwise remind below.
HEX_PENDING=1
if command -v hex >/dev/null 2>&1 && hex status >/dev/null 2>&1; then
  hex settings set release_microphone_while_idle true
  hex settings set labs.keep_microphone_open true
  hex settings set labs.keep_microphone_open_seconds 60
  HEX_PENDING=0
fi

cat <<'EOF'

Done. Manual steps (macOS only allows these by hand):
  - AltTab: grant Accessibility and Screen & System Audio Recording, then relaunch it.
  - AltTab: sleepwatcher restarts it on wake so the swipe keeps working; if it still stops, quit and reopen it.
  - Karabiner-Elements: open it, approve its system extension and Input Monitoring, then
    Complex Modifications > Add predefined rule > enable both "Swap ⌘⌫ and ⌥⌫" and "Swap ⌘←/→ and ⌥←/→".
  - LuLu: open it once and approve its system extension and content filter.
  - Trackpad gestures may need a log out/in to take effect.
EOF
if [ "$HEX_PENDING" = 1 ]; then
  echo "  - Hex: open it, finish onboarding, then re-run this script to apply its mic settings."
fi
