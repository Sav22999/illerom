#!/bin/bash
# Uploads an app to App Store Connect, for iPhone and iPad and for Mac: bash native/apple/tools/appstore.sh <app> <build number>
# It needs teamId in native/apps.json and a key of App Store Connect with the role Admin (Users and Access › Integrations):
#   APPLE_API_KEY_ID, APPLE_API_ISSUER_ID, APPLE_API_KEY (the path of the .p8). Certificates and profiles are made by Apple.
# With KEEP=<folder> it uploads nothing: the signed files stay in that folder, to look at them.
# With ONLY=mac or ONLY=ios it does one of the two.
# The app must already exist in App Store Connect (My Apps › +): Apple lets nobody create it from here.
set -euo pipefail
slug=$1 number=$2
here=$(cd "$(dirname "$0")/.." && pwd)
team=$(node -p "require('$here/../apps.json').teamId")
[ -n "$team" ] || { echo "No teamId in native/apps.json" >&2; exit 1; }
key=(-allowProvisioningUpdates -authenticationKeyID "$APPLE_API_KEY_ID" -authenticationKeyIssuerID "$APPLE_API_ISSUER_ID" -authenticationKeyPath "$APPLE_API_KEY")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cat > "$work/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>$([ -n "${KEEP:-}" ] && echo export || echo upload)</string>
  <key>teamID</key><string>$team</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
for where in 'platform=iOS' 'platform=macOS,variant=Mac Catalyst'; do
  mac=; [ "$where" = 'platform=iOS' ] || mac=1
  case "${ONLY:-}" in mac) [ -n "$mac" ] || continue ;; ios) [ -z "$mac" ] || continue ;; esac
  # The Mac App Store refuses the name of an app of macOS (Chess): there the app has the name of "macStoreName" in native/apps.json.
  name=(); taken=$([ -z "$mac" ] || jq -c ".apps[\"$slug\"].apple.macStoreName // empty" "$here/../apps.json")
  [ -z "$taken" ] || name=("ILLEROM_FILE=$(jq -r .en <<< "$taken")" "ILLEROM_NAME=$(jq -r .en <<< "$taken")")
  rm -rf "$work/app.xcarchive"
  # Not signed by Xcode here, which would want a development profile, and so a registered device; the signature of the App Store
  # comes with the export, and takes the entitlements from the one put by hand.
  xcodebuild -quiet -project "$here/Illerom.xcodeproj" -scheme "$slug" -configuration Release -destination "generic/$where" \
    -archivePath "$work/app.xcarchive" CURRENT_PROJECT_VERSION="$number" CODE_SIGNING_ALLOWED=NO ${name[@]+"${name[@]}"} archive
  if [ -n "$taken" ]; then
    for f in "$work/app.xcarchive/Products/Applications"/*.app/Contents/Resources/*.lproj/InfoPlist.strings; do
      l=$(basename "$(dirname "$f")" .lproj)
      plutil -convert binary1 "$f"
      plutil -replace CFBundleDisplayName -string "$(jq -r --arg l "$l" '.[$l] // .en' <<< "$taken")" "$f"
    done
  fi
  links=$slug widget=Widget-$slug
  [ -z "$mac" ] || links=Mac-$slug widget=MacWidget-$slug
  app=$(echo "$work/app.xcarchive/Products/Applications"/*.app)
  # the widget is inside the app, and is signed before it
  codesign --force --sign - --entitlements "$here/Links/$widget.entitlements" "$app"${mac:+/Contents}/PlugIns/*.appex
  codesign --force --sign - --entitlements "$here/Links/$links.entitlements" "$app"
  xcodebuild -quiet -exportArchive -archivePath "$work/app.xcarchive" -exportOptionsPlist "$work/export.plist" -exportPath "${KEEP:-$work}/${where##*=}" "${key[@]}"
  [ -n "${KEEP:-}" ] || echo "$slug: build $number uploaded ($where)"
done
