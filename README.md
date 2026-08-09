# dotfiles

Personal configuration shared across macOS and Windows.

## Layout

- `pi/` — global [Pi](https://pi.dev) agent instructions, agents, extensions, models, and settings.
- `zed/` — shared [Zed](https://zed.dev) settings and keybindings.
- `setup-macos.sh` — links Pi and Zed config into the current macOS user profile.
- `setup-windows.ps1` — links Pi and Zed config into the current Windows user profile.

The setup scripts are idempotent. If a destination contains a different regular file or directory, the script moves it to a timestamped backup before creating the symlink.

## Fresh machine

### macOS

```sh
git clone https://github.com/benzene73/dotfiles.git ~/Documents/Vasanth/pi-lab/dotfiles
~/Documents/Vasanth/pi-lab/dotfiles/setup-macos.sh
```

### Windows

Enable Windows Developer Mode so unprivileged symbolic links work, then run PowerShell:

```powershell
git clone https://github.com/benzene73/dotfiles.git "$HOME\Documents\dotfiles"
& "$HOME\Documents\dotfiles\setup-windows.ps1"
```

Zed extensions and machine-specific binaries are deliberately not synchronized. Keep OS-specific paths and shell configuration out of the shared `zed/settings.json`.

## Pi extension typecheck

```sh
npx -y -p typescript@5.9.3 tsc -p pi/extensions/tsconfig.json
```
