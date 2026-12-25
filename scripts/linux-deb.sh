#!/bin/bash
# Builds the PodBox Debian/Ubuntu package from a release build (pnpm tauri build).
#
#   scripts/linux-deb.sh VERSION OUT.deb
#
# YoRHa Software layout on Linux:
#   /opt/yorha-software/podbox/podbox       the app
#   /usr/bin/podbox                         link, so it runs from a terminal too
#   /usr/share/applications/podbox.desktop  menu entry
#
# 0.2.x shipped Tauri's own .deb, named "pod-box", with the binary in /usr/bin/podbox.
# This package conflicts with and replaces it, so apt removes the old package on
# upgrade. Data stays in ~/.local/share/io.github.da3m0nz.podbox.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="${1:?version}"
OUT="${2:?output .deb}"
BIN="src-tauri/target/release/podbox"
[ -x "$BIN" ] || { echo "Build the app first: pnpm tauri build" >&2; exit 1; }

ROOT="$(mktemp -d)"
trap 'rm -rf "$ROOT"' EXIT
APPDIR="$ROOT/opt/yorha-software/podbox"
install -Dm755 "$BIN" "$APPDIR/podbox"
# Mark the binary as coming from a .deb, as Tauri's own bundler does.
perl -pi -e 's/__TAURI_BUNDLE_TYPE_VAR_(UNK|APP)/__TAURI_BUNDLE_TYPE_VAR_DEB/g' "$APPDIR/podbox"
mkdir -p "$ROOT/usr/bin"
ln -s /opt/yorha-software/podbox/podbox "$ROOT/usr/bin/podbox"
for size in 32x32 128x128; do
  install -Dm644 "src-tauri/icons/$size.png" "$ROOT/usr/share/icons/hicolor/$size/apps/podbox.png"
done
install -Dm644 src-tauri/icons/128x128@2x.png "$ROOT/usr/share/icons/hicolor/256x256/apps/podbox.png"
install -Dm644 /dev/stdin "$ROOT/usr/share/applications/podbox.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=PodBox
GenericName=Notes and Tasks
Comment=Notes, tasks, a Persian calendar and focus
Exec=podbox
Icon=podbox
StartupWMClass=podbox
Categories=Office;ProjectManagement;Utility;
Keywords=notes;tasks;todo;calendar;jalali;persian;focus;
Terminal=false
DESKTOP

mkdir -p "$ROOT/DEBIAN"
cat > "$ROOT/DEBIAN/control" <<CONTROL
Package: podbox
Version: $VERSION
Section: utils
Priority: optional
Architecture: amd64
Maintainer: YoRHa Software <https://github.com/da3m0nz>
Homepage: https://github.com/da3m0nz/PodBox
Installed-Size: $(du -ks "$ROOT" | cut -f1)
Depends: libwebkit2gtk-4.1-0, libgtk-3-0, libdbus-1-3
Conflicts: pod-box
Replaces: pod-box
Description: Notes, tasks, a Persian calendar and focus
 PodBox is a Persian workspace for notes, tasks, a Solar Hijri calendar
 and focus sessions. It works offline and keeps its data in a local
 database. Made by YoRHa Software.
CONTROL
# Remove the empty YoRHa Software folder when the last app is removed.
cat > "$ROOT/DEBIAN/postrm" <<'POSTRM'
#!/bin/sh
rmdir /opt/yorha-software 2>/dev/null || true
POSTRM
chmod 755 "$ROOT/DEBIAN/postrm"

mkdir -p "$(dirname "$OUT")"
dpkg-deb --root-owner-group --build "$ROOT" "$OUT"
