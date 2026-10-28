# Dotfiles Agent Instructions

This repository is the source of truth for shared Pi and Zed configuration.
It also tracks the personal Fedora GNOME Handy setup under `linux/`.

## Bootstrap

When the user asks to install, sync, or repair these dotfiles:

1. Detect the operating system.
2. Pull the latest `main` branch.
3. On macOS, run `./setup-macos.sh` from the repository root.
4. On Windows, run `setup-windows.ps1` from the repository root with PowerShell. If script execution is blocked, use a process-scoped execution-policy bypass. Symbolic links require Windows Developer Mode or an elevated shell.
5. Verify every created link resolves into this repository.
6. Verify `~/.pi/agent/extensions/` contains `decide.ts`, `edit-args-sanitizer.ts`, and `grep-modes.ts`.
7. Tell the user to restart Pi or run `/reload` after changing Pi resources.

The setup scripts back up conflicting destinations before linking. Do not replace them with destructive copy or delete commands.

## Editing

- Edit tracked source files under `pi/` and `zed/`, not their installed symlinks.
- Keep machine-specific paths, shells, binaries, and credentials out of shared Zed settings.
- Never add Pi credentials or runtime state such as `auth.json`, `sessions/`, debug logs, or generated package directories.
- For Fedora Handy setup, read the Fedora section of README.md. Quit Handy before
  merging its settings. Do not run macOS setup on Linux or sync Handy's complete
  settings store, recordings, history, models, logs, or caches. System service
  installation is explicit via `setup-fedora.sh --system`; user setup is separate.
- After changing Pi extensions, run `npx -y -p typescript@5.9.3 tsc -p pi/extensions/tsconfig.json`.
