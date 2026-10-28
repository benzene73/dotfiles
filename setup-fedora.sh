#!/usr/bin/env bash
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

case "${1:-}" in
  --system)
    # Run as the desktop user; elevate only the system installation commands.
    if [ "$(id -u)" -eq 0 ]; then
      echo 'Run as your desktop user, not root.' >&2
      exit 1
    fi
    sudo dnf install -y ydotool wl-clipboard
    staged="$(mktemp)"
    trap 'unlink "$staged"' EXIT
    cat > "$staged" <<EOF
[Service]
ExecStart=
ExecStart=/usr/bin/ydotoold --socket-path=/run/ydotoold/socket --socket-own=$(id -u):$(id -g) --socket-perm=0600
RuntimeDirectory=ydotoold
RuntimeDirectoryMode=0755
EOF
    sudo install -Dm644 "$staged" /etc/systemd/system/ydotool.service.d/handy.conf
    sudo systemctl daemon-reload
    sudo systemctl enable ydotool
    sudo systemctl restart ydotool
    ;;
  '') python3 "$REPO/linux/setup-handy.py" ;;
  *) echo "Usage: $0 [--system]" >&2; exit 1 ;;
esac
