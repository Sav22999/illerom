#!/bin/bash
# The app for Mac in a DMG, for who installs it from GitHub: bash native/apple/tools/dmg.sh <app> <Name> <folder for the DMG>
# Signed "ad hoc": without an Apple Developer account macOS asks the person to allow it, once. BUILD: folder of the build.
set -euo pipefail
slug=$1 name=$2 out=$(mkdir -p "$3" && cd "$3" && pwd)
here=$(cd "$(dirname "$0")/.." && pwd)
build=${BUILD:-$(mktemp -d)}

xcodebuild -quiet -project "$here/Illerom.xcodeproj" -scheme "$slug" -configuration Release -destination 'generic/platform=macOS,variant=Mac Catalyst' \
  -derivedDataPath "$build" CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM= CODE_SIGN_ENTITLEMENTS=Mac.entitlements CODE_SIGN_INJECT_BASE_ENTITLEMENTS=NO build

# the file of the app has the name of its target (LetterHop, PrismMine…): in the DMG it is called as the project
app=$(xcodebuild -project "$here/Illerom.xcodeproj" -scheme "$slug" -configuration Release -destination 'generic/platform=macOS,variant=Mac Catalyst' -derivedDataPath "$build" -showBuildSettings 2>/dev/null \
  | awk -F' = ' '/ TARGET_BUILD_DIR/ {d=$2} / FULL_PRODUCT_NAME/ {n=$2} END {print d "/" n}')
stage=$(mktemp -d)
ditto "$app" "$stage/$name.app"
ln -s /Applications "$stage/Applications"
codesign --verify --deep --strict "$stage/$name.app"
lipo -archs "$stage/$name.app/Contents/MacOS/"* | grep -q 'x86_64.*arm64\|arm64.*x86_64' || { echo "$name: not for both kinds of Mac" >&2; exit 1; }
dmg="$out/$(echo "$name" | tr -d ' ').dmg"
rm -f "$dmg"
hdiutil create -quiet -volname "$name" -srcfolder "$stage" -fs HFS+ -format UDZO "$dmg"
rm -rf "$stage"
echo "$dmg"
