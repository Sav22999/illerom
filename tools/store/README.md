# Store graphics of the Sav apps

What Google Play (and any other store) needs for SavDocuments, SavPresentations and SavSchedules, in the layout of fastlane:
`<app>/store/<en-US|it-IT>/` holds `title.txt`, `short_description.txt` and `full_description.txt`; the pictures are in
English only, in `<app>/store/en-US/images/`: `phoneScreenshots/1…n.png` (1080 × 1920, the last one says who made the app),
`featureGraphic.png` (1024 × 500) and `icon.png` (512 × 512).

1. **Phone screenshots** of the real apps: `capture.mjs` drives Chrome headless (DevTools protocol, no dependencies) on a
   phone of 412 × 915 at 2.625×. It signs in, so run it on a **local copy with sample data**, never on the real site:
   `node tools/store/capture.mjs http://localhost:8790 <raw dir> <shots.json>` (each shot: app, lang, name, path, login,
   setup — JavaScript run in the page before the picture, e.g. to open a dialog).
2. **Store pictures**: `node tools/store/compose.mjs http://localhost:8790 <raw dir>` draws `frame.html` (a generic phone
   without notch, brush stroke, icon, title) with the texts and colours of `store.json`.

`saverio.png` is the photo of the last picture. Fonts: Bebas Neue (`savpresentations/fonts`), Inter, Stack Sans Notch and
the Illerom wordmark (`assets/fonts`). Chrome: `/Applications/Google Chrome.app`, or the path in `$CHROME`.

## App Store

The pictures for the App Store are in `apple/`, for all the apps and in three sizes (iPhone 6.9", iPad 13", Mac), again on a local
copy with sample data:

1. `node tools/store/apple/capture.mjs <base url> <raw dir> <shots.json>`: the pages, as the app for Apple shows them.
2. `node tools/store/apple/compose.mjs <base url> <raw dir> <out dir> [app …]`: title, colours and device around them (`frame.html`).
   The titles are those of Google Play; `apple/store.json` has the colours and the titles of the apps that are not there.
3. `node tools/store/apple/upload.mjs <out dir> [app …]`: sends them to App Store Connect. It submits nothing for review.

The pictures are not in the repository: they are hundreds of MB, and the site is published from it.
