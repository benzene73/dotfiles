"""Apply only portable Handy preferences; never import private runtime state."""
import ast
import json
import os
from pathlib import Path
import shutil
import subprocess
import time

repo = Path(__file__).resolve().parent
home = Path.home()


def run(*args):
    return subprocess.check_output(args, text=True).strip()


if run('uname', '-s') != 'Linux' or os.getuid() == 0:
    raise SystemExit('Run as your Linux desktop user, not root.')
if subprocess.run(['pgrep', '-u', str(os.getuid()), '-x', 'handy'],
                  stdout=subprocess.DEVNULL).returncode == 0:
    raise SystemExit('Quit Handy before applying settings, then rerun setup.')

data = Path(os.environ.get('XDG_DATA_HOME', home / '.local/share'))
settings = data / 'com.pais.handy/settings_store.json'
if not settings.is_file():
    raise SystemExit('Install and launch Handy once, then quit it before setup.')


def backup(path):
    destination = path.with_name(path.name + '.backup-' + str(time.time_ns()))
    path.rename(destination)
    print(f'backed up: {path} -> {destination}')


def link(source, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.is_symlink() and target.resolve() == source:
        return
    if target.exists() or target.is_symlink():
        backup(target)
    target.symlink_to(source)


for name in ('handy', 'handy-paste'):
    link(repo / name, home / '.local/bin' / name)

# This keyboard option rotates physical Alt -> Ctrl, Win -> Alt, Ctrl -> Super.
# Preserve any other existing XKB options.
schema = 'org.gnome.desktop.input-sources'
options = ast.literal_eval(run('gsettings', 'get', schema, 'xkb-options').removeprefix('@as '))
options = [option for option in options if not option.startswith('altwin:')]
options.append('altwin:ctrl_alt_win')
subprocess.run(['gsettings', 'set', schema, 'xkb-options', repr(options)], check=True)

schema = 'org.gnome.settings-daemon.plugins.media-keys'
paths = ast.literal_eval(run('gsettings', 'get', schema, 'custom-keybindings').removeprefix('@as '))
# Use the same paths as the original local setup; do not create duplicate grabs.
for name, binding in [('handy-alt-e', '<Control>e'), ('handy', '<Super><Shift>d')]:
    path = f'/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/{name}/'
    item_schema = 'org.gnome.settings-daemon.plugins.media-keys.custom-keybinding:' + path
    for key, value in [('name', 'Handy dictation'), ('binding', binding),
                       ('command', str(home / '.local/bin/handy') + ' --toggle-transcription')]:
        subprocess.run(['gsettings', 'set', item_schema, key, value], check=True)
    if path not in paths:
        paths.append(path)
subprocess.run(['gsettings', 'set', schema, 'custom-keybindings', repr(paths)], check=True)

# Patch an allowlist rather than syncing a store that may contain API keys.
document = json.loads(settings.read_text())
document.setdefault('settings', {}).update({
    'typing_tool': 'ydotool',
    'paste_method': 'external_script',
    'external_script_path': str(home / '.local/bin/handy-paste'),
    'clipboard_handling': 'dont_modify',
    'overlay_style': 'none',
    'shortcut_activation': 'toggle',
    'audio_feedback': True,
})
shutil.copy2(settings, settings.with_name(settings.name + '.backup-' + str(time.time_ns())))
settings.write_text(json.dumps(document, indent=2) + '\n')

desktop = data / 'applications/Handy.desktop'
content = Path('/usr/share/applications/Handy.desktop').read_text().replace(
    'Exec=handy', 'Exec=' + str(home / '.local/bin/handy'))
desktop.parent.mkdir(parents=True, exist_ok=True)
if desktop.exists() and desktop.read_text() != content:
    backup(desktop)
desktop.write_text(content)
print('Configured Handy. Launch it and test physical Alt+E in a text field.')
