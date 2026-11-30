# Dotfiles Agent Instructions

See README.md for the repository layout and setup details. `archive/` holds
retired config (Pi); don't install or edit it unless the user asks.

## Bootstrap

When the user asks to install, sync, or repair these dotfiles:

1. Detect the operating system.
2. Pull the latest `main` branch.
3. On macOS, run `./setup-macos.sh` from the repository root, then `./macos/setup-apps.sh` if the user wants apps and system defaults. Afterwards, remind them of the manual steps it prints (AltTab permissions, LuLu approval).
4. On Windows, run `setup-windows.ps1` from the repository root with PowerShell. If script execution is blocked, use a process-scoped execution-policy bypass. Symbolic links require Windows Developer Mode or an elevated shell.
5. Verify every created link resolves into this repository.

The setup scripts back up conflicting destinations before linking. Do not replace them with destructive copy or delete commands.

## Editing

- Edit tracked source files under `zed/`, not their installed symlinks.
- Keep machine-specific paths, shells, binaries, and credentials out of shared Zed settings.
- Never add credentials or runtime state such as `auth.json`, `sessions/`, debug logs, licence files, or generated package directories.
- Keep `macos/setup-apps.sh` idempotent. Only install apps from Homebrew; never add cracked or unsigned apps.
- Before adding a cask or formula to `macos/Brewfile`, run `brew info` and confirm it is not disabled or deprecated. Apps that can't be installed through Homebrew go in the README's "installed manually" list.
- For Fedora Handy setup, follow the Fedora section of README.md. Never run macOS setup on Linux.
