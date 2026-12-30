# The apps of Illerom for iPhone, iPad, Mac, Windows and Linux

The projects are web apps: these are the thin native apps around their pages, as `<app>/android` is for Android. Everything a
person sees comes from the site, so a change to a project reaches every app without a new version.

| Where | What | Apps |
|---|---|---|
| `apple/` | One Xcode project, one target per app, one shared shell in Swift: iPhone, iPad and Mac (Mac Catalyst) | 16: ten games, FoodTrack, MyCurriculum, Fucina, Giftwise, OpenBistro, Shhanta |
| `desktop/` | One shared shell in Electron, one package per app: Windows (`.exe`), Debian and Ubuntu (`.deb`), Fedora (`.rpm`) | MyCurriculum, Fucina, OpenBistro |
| `<app>/android` | One Android project per app | the same 16 |
| `android/` | The widgets of those Android projects, which `generate.mjs` writes into each of them | the same 16 |

`apps.json` says which app is where, and its version there. Names, colours, languages and store texts are not repeated:
`facts.mjs` reads them from `data/projects.php` and from the Android projects.

`widgets.json` holds the widgets of the apps: what they show is in [`../widgets/README.md`](../widgets/README.md). `paint.mjs` works out
their colours, light and dark, and stops when a text cannot be read on its background (4.5:1); `icons.mjs` takes the icons of the
tiles from the apps themselves. After a change to any of these: `node native/apple/generate.mjs --no-icons` and
`node native/android/generate.mjs`. What is new in each version of the Android apps is in `native/android/releases.json`
(by app and `versionName`): `tools/android/play_upload.py` puts it before the news of the site.

## What the apps change in the pages

`apple/Shell/page.js`, `desktop/src/preload.js` and `assets/shell.js` of the newer Android apps run before the scripts of a page:

- **No Google sign-in**: Google refuses it inside an app. Who has an account made with Google signs in with the same email address
  (password forgotten, a code by email, or SavAccount).
- `window.ILLEROM_APP` is `'apple'` or `'desktop'`: no donations in the Apple apps (App Store rule 3.1.1), no invitation to turn on
  notifications that cannot arrive, no invitation to Google Play (`assets/getapp.js`).
- FoodTrack shows its notices through the notifications of the system on iPhone, iPad and Mac.

Links to other sites open outside the app; signing in with SavAccount stays inside and comes back.

On Android a sign-in is written on the phone as soon as it is made (`android/SignIn/KeepSignIn.java`, in all the apps): a web view
does it half a minute later, and an app closed before that would open again signed out.

## Apple

`Shell/` is the app, `Widget/` its widget, `Shared/` what the first leaves to the second: the session of the person in the keychain
(iPhone, iPad) or in the folder of the two (Mac), or the last answer of `widget.js`. `Shell/WidgetLink.swift` writes it each time the
app is left. A widget that a game has never opened shows `Example.imageset`, a picture that its `widget.js` drew.

What App Review is told about each app is in `apple/review.mjs`: read it again when an app changes, then copy it in App Store Connect.

```bash
node native/apple/generate.mjs          # after a change to apps.json, the store texts or an icon (needs Google Chrome, python3 with Pillow, php)
node native/apple/generate.mjs --no-icons
```

It writes `Illerom.xcodeproj`, `Apps/<app>/` (icon, colours, languages) and `store/<app>/<language>/` (the texts for App Store
Connect, from the Google Play ones and `store.json`). Do not edit them by hand. Then open the project in Xcode and choose an app, or:

```bash
xcodebuild -project native/apple/Illerom.xcodeproj -scheme openbistro -destination 'generic/platform=iOS Simulator' build
bash native/apple/tools/dmg.sh openbistro OpenBistro /tmp/dmg
```

### Once, for the App Store

1. Done: the Team ID is `teamId` in `apps.json`. With it the generator also writes `.well-known/apple-app-site-association`,
   which opens the links of a project in its app.
2. Done: a key of App Store Connect with the role Admin (Users and Access › Integrations), and the three secrets listed at the top of
   `.github/workflows/apple-release.yml`.
3. Done for the 16 apps: the record in App Store Connect (My Apps › +) with the bundle id (`com.saverio.…`, the same as on Android),
   for iOS and macOS. A new app needs its own: Apple lets nobody create it from here.
4. The texts come from `store/<app>/`, the pictures from `tools/store/apple/` (capture, compose, upload: see `tools/store/README.md`).
5. The age rating, the privacy answers, the contact and the access for the review are given in App Store Connect; then the version is
   submitted by hand, also after an automatic upload.

The Mac App Store refuses an app with the name of one of macOS (Chess): `apple.macStoreName` in `apps.json`, by language, is the name
the app has there, and only there.

### The DMGs for Mac without a notice

`tools/dmg.sh` signs with the certificate "Developer ID Application" of the keychain, when there is one. To have Apple check
(notarize) the app too: `NOTARY_PROFILE=<name> bash native/apple/tools/dmg.sh …`, with the access saved once by
`xcrun notarytool store-credentials <name>`; on GitHub, the two secrets of the certificate listed in the workflow.
`"macNotarized": true` in `apps.json` says that every published DMG is notarized: the pages of the projects show no notice for
the Mac, and the workflow releases no DMG that is not. Until GitHub has those secrets, a new version for Mac is released from
the Mac with the certificate, after the push to `main`:

```bash
NOTARY_PROFILE=illerom bash native/apple/tools/release-mac.sh
```

## Windows and Linux

```bash
cd native/desktop && npm ci
node tools/prepare.mjs openbistro       # which app
npm start                               # try it
npm run smoke                           # the automatic test
npx electron-builder --config electron-builder.config.js --win nsis --x64 --publish never
```

`python3 tools/icons.py` makes the icons again after those of Apple. The Windows app updates itself from the GitHub releases
(`src/updater.js`); on Linux it says that there is a new version.

## Releases

Raise the version of an app in `apps.json` (and run the Apple generator): when it reaches `main` the workflows do the rest.

| Workflow | On `main`, for each version not yet released |
|---|---|
| `desktop-release.yml` | builds, installs and tests on Windows, Debian, Ubuntu and Fedora, then the GitHub release `desktop-<app>-v<version>` |
| `apple-release.yml` | the GitHub release `mac-<app>-v<version>` with the DMG; with the secrets, the upload to App Store Connect (`appstore-<app>-v<version>`) |
| `android-release.yml` | started by hand: the signed APK on GitHub and a draft on Google Play |

The page of each project on Illerom (`pages/project.php`) links the files of the versions in `apps.json`: after a push with a new
version those links work once the release is out, in about a quarter of an hour.

What is new goes in `apps.json`, next to the version: `"news": { "en": ["…"], "it": ["…"] }`.
