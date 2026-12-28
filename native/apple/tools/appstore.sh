#!/bin/bash
# Uploads an app to App Store Connect, for iPhone and iPad and for Mac: bash native/apple/tools/appstore.sh <app> <build number>
# It needs teamId in native/apps.json and a key of App Store Connect with the role Admin (Users and Access › Integrations):
#   APPLE_API_KEY_ID, APPLE_API_ISSUER_ID, APPLE_API_KEY (the path of the .p8). Certificates and profiles are made by Apple.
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
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$team</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
for where in 'platform=iOS' 'platform=macOS,variant=Mac Catalyst'; do
  rm -rf "$work/app.xcarchive"
  xcodebuild -quiet -project "$here/Illerom.xcodeproj" -scheme "$slug" -configuration Release -destination "generic/$where" \
    -archivePath "$work/app.xcarchive" CURRENT_PROJECT_VERSION="$number" "${key[@]}" archive
  xcodebuild -quiet -exportArchive -archivePath "$work/app.xcarchive" -exportOptionsPlist "$work/export.plist" -exportPath "$work/export" "${key[@]}"
  echo "$slug: build $number uploaded ($where)"
done
