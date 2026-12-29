#!/usr/bin/env bash
# Stores the signing keys of the Android apps as secrets of the repository, for .github/workflows/android-release.yml.
#   tools/android/secrets.sh chess sudoku prism-mine     (one or more app folders)
# For each app it asks for the .jks file, the alias and the two passwords (typed without being shown), checks them with
# keytool, then stores <APP>_KEYSTORE_BASE64, <APP>_KEYSTORE_PASSWORD, <APP>_KEY_ALIAS, <APP>_KEY_PASSWORD with gh.
# Nothing is written to disk or to the repository; the values reach GitHub through stdin, never on the command line.
# Needs: gh (logged in with access to the repository) and keytool (any JDK).
set -euo pipefail
cd "$(dirname "$0")/../.."
[ $# -gt 0 ] || { echo "Usage: $0 <app> [app…]   e.g. $0 chess sudoku"; exit 1; }
command -v gh > /dev/null || { echo "gh is missing (brew install gh, then gh auth login)"; exit 1; }
command -v keytool > /dev/null || { echo "keytool is missing (install a JDK)"; exit 1; }
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)

last_jks="" last_alias="" last_store="" last_key=""
for app in "$@"; do
  [ -f "$app/android/app/build.gradle.kts" ] || { echo "· $app: not an Android app folder, skipped"; continue; }
  P=$(echo "$app" | sed 's/^dischop$/connect-four/' | tr 'a-z-' 'A-Z_') # the secrets have the name the game had before
  echo
  echo "== $app  (secrets ${P}_…)"
  if [ -n "$last_jks" ]; then
    read -r -p "Same key as the previous app? [y/N] " same
  else
    same=n
  fi
  if [[ "$same" =~ ^[yYsS] ]]; then
    jks=$last_jks alias=$last_alias store=$last_store key=$last_key
  else
    read -r -p "Path of the .jks: " jks
    jks="${jks/#\~/$HOME}"
    [ -f "$jks" ] || { echo "No file $jks"; exit 1; }
    read -r -p "Alias of the key: " alias
    read -r -s -p "Password of the keystore: " store; echo
    read -r -s -p "Password of the key (Enter = same): " key; echo
    [ -n "$key" ] || key=$store
  fi
  # The password reaches keytool through the environment, not the command line
  KS_PASS=$store keytool -list -keystore "$jks" -storepass:env KS_PASS -alias "$alias" > /dev/null 2>&1 \
    || { echo "The keystore password or the alias is wrong for $jks"; exit 1; }
  base64 -i "$jks" | gh secret set "${P}_KEYSTORE_BASE64" --repo "$REPO"
  printf %s "$store" | gh secret set "${P}_KEYSTORE_PASSWORD" --repo "$REPO"
  printf %s "$alias" | gh secret set "${P}_KEY_ALIAS" --repo "$REPO"
  printf %s "$key" | gh secret set "${P}_KEY_PASSWORD" --repo "$REPO"
  if [ -f "$app/android/app/google-services.json" ]; then
    base64 -i "$app/android/app/google-services.json" | gh secret set "${P}_GOOGLE_SERVICES_JSON" --repo "$REPO"
    echo "  + google-services.json"
  fi
  echo "  ✓ stored"
  last_jks=$jks last_alias=$alias last_store=$store last_key=$key
done
unset store key last_store last_key
echo
echo "Done. Build: Actions › Android release › Run workflow (or: gh workflow run android-release.yml -f apps=$(IFS=,; echo "$*"))"
