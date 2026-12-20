#!/bin/sh
# Draws with Chrome the picture of a shared link (<slug>/og-image.png, 1200 × 630) of the projects named, from
# tools/project-og.php. For the projects that have no picture of their own:  tools/project-og.sh foodtrack giftwise
cd "$(dirname "$0")/.." || exit 1
C="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
T=$(mktemp -d)
for s in "$@"; do
  php tools/project-og.php "$s" > "$T/$s.html" || exit 1
  "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --allow-file-access-from-files --user-data-dir="$T/c" \
    --window-size=1200,630 --virtual-time-budget=3000 --screenshot="$PWD/$s/og-image.png" "file://$T/$s.html" 2>/dev/null
  echo "$s/og-image.png"
done
rm -rf "$T"
