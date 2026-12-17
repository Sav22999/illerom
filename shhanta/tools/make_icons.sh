#!/bin/sh
# The PNG icons come from icons/favicon.svg and icons/maskable.svg (the same drawing, full-bleed), drawn by a headless
# Chrome with a profile of its own in a temporary folder.
cd "$(dirname "$0")/.." || exit 1
C="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
T=$(mktemp -d)
shot() { # name source
  echo "<body style='margin:0'><img src='file://$PWD/icons/$2' style='display:block;width:512px;height:512px'>" > "$T/i.html"
  "$C" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --default-background-color=00000000 --user-data-dir="$T/c" --window-size=512,512 --screenshot="$PWD/icons/$1" "file://$T/i.html" 2>/dev/null
}
shot icon-512.png favicon.svg
shot icon-maskable-512.png maskable.svg
sips -Z 192 icons/icon-512.png --out icons/icon-192.png >/dev/null
sips -Z 32 icons/icon-512.png --out icons/favicon-32.png >/dev/null
sips -Z 180 icons/icon-maskable-512.png --out icons/apple-touch-icon.png >/dev/null
rm -rf "$T"
