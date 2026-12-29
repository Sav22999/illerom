#!/usr/bin/env bash
# Stores the signing keys of the Android apps as secrets of the repository (for .github/workflows/android-release.yml),
# reading them from a folder with one subfolder per app, each with its .jks and a .txt like:
#     password key: <password of the keystore>
#     key-alias: <alias>
#     password key-alias: <password of the key>
#   tools/android/secrets-from-folder.sh "<keys folder>" [app…]      (no app: the 7 games)
# Nothing is printed, written to disk or put in the repository: the values go to gh through stdin and are checked with
# keytool first (the passwords reach keytool through the environment, not the command line).
set -euo pipefail
KEYS=${1:?Usage: $0 "<keys folder>" [app…]}
shift
cd "$(dirname "$0")/../.."
command -v gh > /dev/null || { echo "gh is missing (brew install gh, then gh auth login)"; exit 1; }
command -v keytool > /dev/null || { echo "keytool is missing (install a JDK)"; exit 1; }
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
# SECRETS_ENV=<environment>: the secrets go to that environment of the repository instead (SavOffice: savoffice-android,
# whose secrets only the jobs of main can read; the repository itself holds at most 100 secrets)
WHERE=(--repo "$REPO")
[ -n "${SECRETS_ENV:-}" ] && WHERE+=(--env "$SECRETS_ENV")

# app folder in this repository → its subfolder in the keys folder
folder() {
  case "$1" in
    chess) echo Chess ;; sudoku) echo Sudoku ;; prism-mine) echo "Prism Mine" ;; letterhop) echo LetterHop ;;
    sea-battle) echo "Sea Battle" ;; dischop) echo "Connect Four" ;; faceguess) echo FaceGuess ;;
    thinkhop) echo ThinkHop ;; foodtrack) echo FoodTrack ;; giftwise) echo Giftwise ;; forkville) echo Forkville ;;
    fucina) echo Fucina ;; mycurriculum) echo MyCurriculum ;; openbistro) echo OpenBistro ;; shhanta) echo Shhanta ;;
    # the apps of SavOffice (savoffice/mobile/android): the name of the app
    sav*) grep -o '<string name="app_name"[^>]*>[^<]*' "savoffice/mobile/android/$1/app/src/main/res/values/strings.xml" 2>/dev/null | sed 's/.*>//' ;;
    *) echo "" ;;
  esac
}
# value after "<label>:" in the .txt (first match, spaces around trimmed)
field() { awk -v k="$2" 'BEGIN{IGNORECASE=1} { i=index($0,":"); if (i && tolower(substr($0,1,i-1))==k) { v=substr($0,i+1); gsub(/^[ \t]+|[ \t\r]+$/,"",v); print v; exit } }' "$1"; }

[ $# -gt 0 ] || set -- chess sudoku prism-mine letterhop sea-battle dischop faceguess
ok=0
for app in "$@"; do
  sub=$(folder "$app")
  dir="$KEYS/$sub"
  [ -n "$sub" ] && [ -d "$dir" ] || { echo "✗ $app: no folder for it in $KEYS"; continue; }
  # the current key: the files kept by new-upload-key.sh as <name>-old-<date> are left out
  jks=$(ls "$dir"/*.jks 2>/dev/null | grep -v -- '-old-' | head -1 || true)
  txt=$(ls "$dir"/*.txt 2>/dev/null | grep -v -- '-old-' | head -1 || true)
  [ -f "$jks" ] && [ -f "$txt" ] || { echo "✗ $app: .jks or .txt missing in $dir"; continue; }
  store=$(field "$txt" "password key")
  alias=$(field "$txt" "key-alias")
  key=$(field "$txt" "password key-alias")
  [ -n "$store" ] && [ -n "$alias" ] || { echo "✗ $app: 'password key' or 'key-alias' missing in $(basename "$txt")"; continue; }
  [ -n "$key" ] || key=$store
  if ! KS_PASS=$store keytool -list -keystore "$jks" -storepass:env KS_PASS -alias "$alias" > /dev/null 2>&1; then
    echo "✗ $app: keytool refuses the password or the alias of $(basename "$jks")"; continue
  fi
  P=$(echo "$app" | sed 's/^dischop$/connect-four/' | tr 'a-z-' 'A-Z_') # the secrets have the name the game had before
  base64 -i "$jks" | gh secret set "${P}_KEYSTORE_BASE64" "${WHERE[@]}"
  printf %s "$store" | gh secret set "${P}_KEYSTORE_PASSWORD" "${WHERE[@]}"
  printf %s "$alias" | gh secret set "${P}_KEY_ALIAS" "${WHERE[@]}"
  printf %s "$key" | gh secret set "${P}_KEY_PASSWORD" "${WHERE[@]}"
  if [ -f "$app/android/app/google-services.json" ]; then  # (the apps of SavOffice have none)
    base64 -i "$app/android/app/google-services.json" | gh secret set "${P}_GOOGLE_SERVICES_JSON" "${WHERE[@]}"
  fi
  echo "✓ $app: ${P}_KEYSTORE_BASE64, _KEYSTORE_PASSWORD, _KEY_ALIAS, _KEY_PASSWORD"
  ok=$((ok + 1))
done
unset store key
echo
echo "$ok app(s) stored. Build: gh workflow run android-release.yml -f apps=chess"
