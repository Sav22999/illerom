#!/bin/bash
# The app for Mac in a DMG, for who installs it from GitHub: bash native/apple/tools/dmg.sh <app> <Name> <folder for the DMG>
# Signed with the "Developer ID Application" certificate of the keychain, when there is one, and checked by Apple (notarized)
# with one of these; then macOS opens it without a notice, and the file "notarized" beside the DMG says so (releases.mjs):
#   NOTARY_PROFILE                                              saved once with: xcrun notarytool store-credentials <name>
#   APPLE_API_KEY_ID, APPLE_API_ISSUER_ID, APPLE_API_KEY (.p8)  a key of App Store Connect, as for appstore.sh
# Without the certificate it is signed "ad hoc": macOS asks the person to allow it, once. BUILD: folder of the build.
set -euo pipefail
slug=$1 name=$2 out=$(mkdir -p "$3" && cd "$3" && pwd)
here=$(cd "$(dirname "$0")/.." && pwd)
build=${BUILD:-$(mktemp -d)}
identity=$(security find-identity -v -p codesigning | sed -n 's/.*"\(Developer ID Application: [^"]*\)".*/\1/p' | head -1)
notary=()
if [ -n "${NOTARY_PROFILE:-}" ]; then notary=(--keychain-profile "$NOTARY_PROFILE")
elif [ -n "${APPLE_API_KEY:-}" ]; then notary=(--key "$APPLE_API_KEY" --key-id "$APPLE_API_KEY_ID" --issuer "$APPLE_API_ISSUER_ID"); fi

xcodebuild -quiet -project "$here/Illerom.xcodeproj" -scheme "$slug" -configuration Release -destination 'generic/platform=macOS,variant=Mac Catalyst' \
  -derivedDataPath "$build" CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM= CODE_SIGN_ENTITLEMENTS=Mac.entitlements CODE_SIGN_INJECT_BASE_ENTITLEMENTS=NO build

# the file of the app has the name of its target (LetterHop, PrismMine…): in the DMG it is called as the project
app=$(xcodebuild -project "$here/Illerom.xcodeproj" -scheme "$slug" -configuration Release -destination 'generic/platform=macOS,variant=Mac Catalyst' -derivedDataPath "$build" -showBuildSettings 2>/dev/null \
  | awk -F' = ' '/ TARGET_BUILD_DIR/ {d=$2} / FULL_PRODUCT_NAME/ {n=$2} END {print d "/" n}')
stage=$(mktemp -d)
ditto "$app" "$stage/$name.app"
ln -s /Applications "$stage/Applications"
# The widget shares a folder with the app, which macOS gives to the two of the same team only: without the certificate there is none.
inside="$stage/$name.app/Contents/PlugIns"
if [ -n "$identity" ]; then
  codesign --force --options runtime --timestamp --entitlements "$here/Links/MacWidget-$slug.entitlements" --sign "$identity" "$inside"/*.appex
  codesign --force --options runtime --timestamp --entitlements "$here/Links/Dmg-$slug.entitlements" --sign "$identity" "$stage/$name.app"
else
  rm -r "$inside"
  codesign --force --entitlements "$here/Mac.entitlements" --sign - "$stage/$name.app"
fi
codesign --verify --deep --strict "$stage/$name.app"
lipo -archs "$stage/$name.app/Contents/MacOS/"* | grep -q 'x86_64.*arm64\|arm64.*x86_64' || { echo "$name: not for both kinds of Mac" >&2; exit 1; }
dmg="$out/$(echo "$name" | tr -d ' ').dmg"
rm -f "$dmg" "$out/notarized"
hdiutil create -quiet -volname "$name" -srcfolder "$stage" -fs HFS+ -format UDZO "$dmg"
rm -rf "$stage"
if [ -n "$identity" ]; then
  codesign --timestamp --sign "$identity" "$dmg"
  if [ ${#notary[@]} -gt 0 ]; then
    xcrun notarytool submit "$dmg" "${notary[@]}" --wait --timeout 30m | tee "$build/notary.txt" >&2
    grep -q 'status: Accepted' "$build/notary.txt" || { echo "$name: Apple did not accept it (xcrun notarytool log <id> says why)" >&2; exit 1; }
    xcrun stapler staple -q "$dmg"
    touch "$out/notarized"
  fi
fi
echo "$dmg"
