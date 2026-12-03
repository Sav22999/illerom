# Jigsaw

The jigsaw puzzle game developed by Saverio Morelli: a picture cut into pieces that are mixed on the table and can be
turned any way you like. Available as a web app (it installs as a PWA and works offline) and as an Android app
for the Google Play Store.

## How it plays

- **Pieces**: from 12 to 154, cut with tabs and blanks that are never quite the same. They start around the place
  where the picture will be built: straight, turned by quarter turns, or at any angle.
- **Turning**: a tap gives a quarter turn; the round handle above the chosen piece turns it freely. On a touch screen
  a second finger twists the piece being held; with a mouse the wheel does (and the right button turns the other way).
- **Joining, free (the default)**: a tab goes into any blank, right or wrong, as on a real table. The piece is laid
  next to the other one and nothing more: every piece still moves on its own, so anything can be taken apart again.
  Holding still on a piece (or Shift) moves everything joined to it.
- **Joining, "Lock right pieces"**: only the pieces that belong together join, and from then on they are one block
  that cannot be taken apart. It can be switched at any time.
- The puzzle is done when every piece is in its place relative to the others, wherever and however turned the whole
  picture lies on the table.
- **Tools**: the picture, only the edges, tidy the loose pieces, a tip (one piece put in its place), the whole table.

## Worlds, levels and accounts

Accounts and progress are GameKit's (`../gamekit/`, settings in `kit.json`): email and password, SavAccount or Google.

- **Worlds** (with an account): the 300 Levels of the kit are thirty themed worlds of 10 levels each: Blue, Green,
  Vegetable, Fruit, Animal, Italy, England, Building, Sweet, Space, Garden, Winter, Farm, Transport, Toy, and fifteen
  countries: Spain, France, Austria, Wales, Australia, Canada, USA, India, China, Japan, Germany, Greece, Egypt, Brazil,
  Mexico (each with its things, a soft version of its flag and its landscapes). A world opens when the one before is finished.
  The number of pieces never goes down from one level to the next (12 → 150), the pictures get busier, and the pieces
  start straight in the first three levels, by quarter turns up to level 60 and at any angle after.
- **Free game** (no account): any theme, ten sizes, three ways of turning. Recorded as Training.
- **Daily challenge** and **Survival** (a round is lost when its time runs out; every round has more pieces and less
  time for each one).
- Three stars: finished within the time of its difficulty (`par` in `kit.json`) and without tips. A tip costs coins
  with an account (`tips` in `kit.json`).

## Files

- `art.js` — the pictures. Every picture is drawn from a seed on a canvas: nothing is downloaded, the same level gives
  the same picture everywhere, at any size and shape. A world is a set of small drawings and of scenes that compose
  them.
- `engine.js` — the rules with no drawing in them: the cut, the mixing, when two pieces join (free or locked), the
  blocks, the tip, when it is done. It can be loaded in Node for tests.
- `game.js` — the interface: home, worlds, the table (each piece is a small canvas moved with a CSS transform),
  fingers, mouse and keys, timer, saved game.
- `i18n.js`, `releases.js`, `style.css`, `sw.js`, `privacy.html`, `index.php`, `api/index.php`, `admin.php`.
- `tools/make_icons.py <project dir>` — draws the icons and the share image with the same curve as the game (needs
  Pillow). The `tools/` folder is blocked from the browser.

## Android App (Google Play)

The `android/` directory is an Android Studio project (Java) with a full-screen native WebView shell, the same as the
other games:

- Any orientation (a tall table on a phone, a wide one on a tablet), edge-to-edge with system bars matching the
  light/dark theme;
- Back button: closes what is open in the game first (`window.onAndroidBack` in `game.js`);
- Offline error screen; the page zoom is off (the table has its own);
- Adaptive launcher icon with transparent foreground and Android 13+ themed icon;
- Assets ready for the Play Store (`play-store-icon-512.png`, `store/en-GB/`, `store/listing.md`).

Inside the app, signing in with Google does not appear (a WebView cannot run Google's button); SavAccount opens in the
browser and comes back through the verified link of the app.

### Building and Publishing

1. Open the `jigsaw/android` folder in Android Studio (File → Open) and wait for the Gradle sync.
2. Copy `keystore.properties.sample` to `keystore.properties` (ignored by git) and enter your upload key.
3. Generate the bundle: **Build > Generate Signed App Bundle / APK > Android App Bundle**.
4. Upload `app-release.aab` to the Play Console and fill the listing from `android/store/listing.md`.
5. Add the app (`com.saverio.jigsaw`) with the SHA-256 of its Google Play signing key to
   `/.well-known/assetlinks.json` (see `android/assetlinks.sample.json`), then set its id in `data/projects.php`
   (`'play'`).

`tools/make_icons.py` also draws the launcher icons, the store icon and the feature graphic.

## Setting up the accounts

Copy `../gamekit/credentials-sample.php` to `credentials.php` in this folder (git-ignored) and fill it in; the tables
take the prefix `jg_`. For SavAccount, add the redirect address `https://www.illerom.eu/jigsaw/api/?r=auth.sav.callback`
to the service. Without the file the game works and the accounts (so the worlds) are hidden.
