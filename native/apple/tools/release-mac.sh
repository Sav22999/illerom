#!/bin/bash
# Releases from this Mac the versions of apps.json not yet released: signed, checked by Apple, then the GitHub releases
# "mac-<app>-v<version>". For as long as GitHub does not have the certificate (.github/workflows/apple-release.yml):
#   NOTARY_PROFILE=illerom bash native/apple/tools/release-mac.sh [apps]     after the push to main
# While the Mac is locked the saved access cannot be read: then with the key of App Store Connect, as in dmg.sh.
set -euo pipefail
cd "$(dirname "$0")/../../.."
[ -n "${NOTARY_PROFILE:-}${APPLE_API_KEY:-}" ] || { echo "NOTARY_PROFILE, or the key of App Store Connect: see dmg.sh" >&2; exit 1; }
git fetch -q origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] && git diff --quiet HEAD || { echo "Only from main as it is on GitHub, without other changes" >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
node native/releases.mjs list mac "${1:-all}" --new | jq -r '.[] | "\(.slug)\t\(.name)\t\(.version)\t\(.tag)"' | while IFS=$'\t' read -r slug name version tag; do
  BUILD="$work/build" bash native/apple/tools/dmg.sh "$slug" "$name" "$work/$slug" < /dev/null
  [ -f "$work/$slug/notarized" ] || { echo "$name: no Developer ID certificate in the keychain" >&2; exit 1; }
  node native/releases.mjs notes mac "$slug" "$work/$slug" > "$work/notes.md"
  gh release create "$tag" "$work/$slug"/*.dmg --target "$(git rev-parse HEAD)" --latest=false --title "$name $version · Mac" --notes-file "$work/notes.md" < /dev/null
done
