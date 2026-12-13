# dotfiles

Personal configuration for macOS, Windows, and Fedora GNOME.

## Layout

- `zed/` — shared [Zed](https://zed.dev) settings and keybindings.
- `setup-macos.sh` — links Zed config into the current macOS user profile.
- `macos/Brewfile` — Homebrew apps and CLI tools for macOS.
- `macos/setup-apps.sh` — installs the Brewfile and applies defaults: CotEditor for text/config files (iA Writer keeps `.md`), three-finger swipe up for Mission Control, AltTab's three-finger horizontal swipe for window switching, and Hex releasing the mic when idle (60 s grace period).
- `setup-windows.ps1` — links Zed config into the current Windows user profile.
- `linux/` and `setup-fedora.sh` — Handy dictation on Fedora GNOME Wayland with the personal modifier-key mapping.
- `archive/` — config for tools no longer in use (Pi), kept for reference and not installed.

The setup scripts are idempotent. If a destination contains a different regular file or directory, the script moves it to a timestamped backup before creating the symlink.

## Fresh machine

### macOS

```sh
git clone https://github.com/benzene73/dotfiles.git ~/Documents/Projects/dotfiles
~/Documents/Projects/dotfiles/setup-macos.sh
~/Documents/Projects/dotfiles/macos/setup-apps.sh   # apps + system defaults
```

Rayburst comes from its developer's own tap, which Homebrew won't load until you
trust it. Before running `setup-apps.sh`, run
`brew tap aninsomniacy/rayburst && brew trust --cask aninsomniacy/rayburst/rayburst`.
Otherwise that one cask fails and the script carries on without it. The app is
unsigned: if macOS says it's damaged, run
`xattr -dr com.apple.quarantine /Applications/Rayburst.app`.

`macos/setup-apps.sh` needs Homebrew. Some steps can only be done by hand afterwards:
grant AltTab Accessibility and Screen & System Audio Recording, approve LuLu's
system extension and content filter, approve Karabiner-Elements' system extension and
Input Monitoring, activate the Cold Turkey Pro licence, and log out/in if trackpad
gestures don't apply.

Karabiner: `setup-macos.sh` links the rule in `macos/karabiner/` into Karabiner's
assets. Enable it once in Karabiner-Elements under Complex Modifications → Add
predefined rule → enable both "Swap ⌘⌫ and ⌥⌫" and "Swap ⌘←/→ and ⌥←/→".
Both are off in Finder, where ⌘⌫ is Move to Trash. In Firefox, Back becomes ⌥←.

AltTab's three-finger swipe tends to stop working after the Mac sleeps. The
`sleepwatcher` service runs `macos/wakeup.sh` (linked as `~/.wakeup`) on every
wake, which restarts AltTab. If the swipe still stops, quit and reopen AltTab.

Installed manually, not tracked here: iA Writer, CleanShot X, and qBittorrent
(its Homebrew cask is disabled because the app is not notarized; download it from qbittorrent.org).

### Windows

Enable Windows Developer Mode so unprivileged symbolic links work, then run PowerShell:

```powershell
git clone https://github.com/benzene73/dotfiles.git "$HOME\Documents\dotfiles"
& "$HOME\Documents\dotfiles\setup-windows.ps1"
```

Zed extensions and machine-specific binaries are deliberately not synchronized. Keep OS-specific paths and shell configuration out of the shared `zed/settings.json`.

### Fedora GNOME: Handy dictation

Install the official Fedora RPM from [Handy's releases](https://github.com/cjpais/Handy/releases),
launch Handy once, download a speech model, then **quit Handy** before applying settings:

```sh
./setup-fedora.sh --system  # sudo: install typing tools and configure ydotoold
./setup-fedora.sh           # user: link helpers and merge selected preferences
handy
```

This config is specific to the personal `altwin:ctrl_alt_win` mapping:
physical Alt is logical Ctrl, Windows is Alt, and Ctrl is Super. The primary
GNOME shortcut is logical Ctrl+E (**physical Alt+E**), pressed once to start
and again to stop. The alternate is logical Super+Shift+D (**physical Ctrl+Shift+D**).
GNOME runs `handy --toggle-transcription`; these shortcuts are independent of
the shortcut displayed in Handy. Avoid registering the same keys in both places.

The paste helper sends physical Alt+V so the remapped desktop receives Ctrl+V.
Without this adjustment, a physical Ctrl+V becomes Super+V and opens GNOME's
notification panel. Update both the XKB option and paste helper if changing the
modifier mapping. Normal text fields use Ctrl+V; terminals requiring Ctrl+Shift+V
need a separate paste configuration.

The service socket is restricted to the installing user's UID/GID, generated at
setup time. The launcher supplies its socket path. This is a single-user machine
configuration; `ydotoold` provides privileged virtual-keyboard input.

Only selected preferences are merged into Handy's existing settings, preserving
model, microphone, and other choices. Conflicting helper files are backed up
before linking. Do not track Handy's full settings store (it can contain API
keys), models, recordings, history, logs, or caches. Fedora setup does not install
the Zed configuration.

This follows Handy's [documented GNOME workaround](https://github.com/cjpais/Handy/blob/main/docs/troubleshooting/ubuntu-26-04-gnome-wayland/README.md),
adapted and tested locally with Handy 0.9.8 on Fedora 44. It is not a guarantee
of native Wayland compatibility across versions.

#### Troubleshooting

- Confirm the intended microphone is connected and selected; this machine uses
  a Fifine USB microphone. A stale Bluetooth default previously prevented recording.
- Check `systemctl status ydotool` and the socket permissions at `/run/ydotoold/socket`.
- If transcription succeeds but the interface freezes and pastes queue up, inspect
  Handy's logs and thread stacks. One observed freeze was a GTK icon-loading call
  waiting on `gvfs-metadata`. Restarting it with
  `systemctl --user restart gvfs-metadata.service` unblocked the app. The underlying
  cause is unknown; do not restart it automatically at login or on a timer.
- After setup, verify repeated dictation and insertion in a disposable text field.
  The helper must return promptly rather than waiting for the clipboard owner to exit.
