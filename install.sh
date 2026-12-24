#!/usr/bin/env bash
# Puts the app in the menu and `film` on the path. Safe to run again.
set -e; here=$(dirname "$(readlink -f "$0")"); cd "$here"; [ -d node_modules/electron ] || npm install
[ -d node_modules/electron/dist ] || node node_modules/electron/install.js # it only fetches itself when asked
node build.mjs >/dev/null
mkdir -p ~/.local/share/applications ~/.local/bin
name=$(node -p "require('./package.json').productName"); cat > ~/.local/share/applications/film-studio.desktop <<D
[Desktop Entry]
Type=Application
Name=$name
Comment=Make films by hand or with an AI, and touch them up
Exec="$here/film-studio" %u
Icon=$here/ui/icon.png
Terminal=false
Categories=AudioVideo;AudioVideoEditing;
StartupWMClass=film-studio
D
ln -sf "$here/cli.mjs" ~/.local/bin/film; update-desktop-database ~/.local/share/applications 2>/dev/null || true; echo "$name is in the menu; the command is film."
