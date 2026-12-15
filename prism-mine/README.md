# Prism Mine

A deduction game developed by Saverio Morelli, inspired by light-and-mirror puzzles: send beams of light into a dark
mine (6 × 6, 8 × 8 or 10 × 10, depending on the level), watch where they come out and in which colour, and work out
where the gems are hidden.

Inspired by the classic deduction games with beams of light, such as *Black Box* (Eric Solomon, 1977) and *Orapa Mine*
(Junghee Choi and Wanjin Gill, 2024). Prism Mine has its own rules, gems and graphics, and is not affiliated with those
games or their publishers. Keep other games' names out of the app title, store listing and keywords.

## How it works

- 4 × size entrances around the mine. A beam travels straight, bounces straight back off a flat side and turns 90° off a
  slanted side.
- Ten gem shapes (shard, cube, wedge, slab, pyramid, diamond, rod, peak, corner, bridge) built from square and
  triangular cells; the rules show how each one bounces the beam.
- Colours mix: red, yellow and blue like paint, white makes the mix paler; a clear gem bounces the beam without colour,
  a black one swallows it.
- You know which gems are hidden. Any layout that gives the same answer at every entrance is right, so the answer is
  never ambiguous.
- Every generated mine is fair: each gem changes at least one answer.

## Modes

- **Solo**: three levels: easy 6 × 6 with 3 gems, medium 8 × 8 with 4, hard 10 × 10 with 5 (adding a clear or black
  gem). Score = beams + 3 per wrong answer + 3 per revealed gem; best score kept per level.
- **Mine of the day**: the same mine for everyone (seeded by the date), one counted try, a shareable result; an
  unfinished try survives a reload.
- **Example game**: a fixed mine explained in 9 steps (Back/Next, arrow keys), showing the real path of each beam; it
  ends by starting a real easy mine.
- **Learn** (GameKit tile, `learn.js`): nine short lessons on how to reason (how a beam travels, flat and slanted
  sides, colours, clear and black gems, beams that work both ways, crossing out empty lines, checking a sketch), each
  on a small 6 × 6 mine and ending with an exercise on the board that has exactly one answer.
- **Online duel**: like Sea Battle, both players get the same gems and hide them in their own mine (2 minutes, then at
  random); then they take turns on the other mine: one beam or one answer. Each player can switch between the other mine
  (own beams and sketch) and the own mine (the opponent's beams). The first right answer wins, with the same number of
  turns for both: if the player who started solves, the other one has one last turn for an answer only (right is a draw,
  otherwise the first one wins); three wrong answers lose. Room codes, invite links (`?join=CODE`), random opponents, a
  time limit per turn (when it runs out the turn passes), chat, rematch. An opponent who stays disconnected for 2
  minutes loses automatically, with a countdown on screen.

- **GameKit** (`../gamekit/`, settings in `kit.json`): optional account, XP and coins, badges, friends; 300 Levels
  (6 × 6 with 2 gems up to 10 × 10 with 6 gems, clear and black; `kitConfig` in `engine.js`), Survival (giving up or a
  third wrong answer ends the run), the Mine of the day as the daily challenge. Solo levels count as training; a
  revealed gem costs 10 coins with an account. Accounts live in the `pm_` tables (`api/index.php?r=…`).

## Helpers

The harder the mine, the fewer the helpers (`AIDS` in `game.js`, one row per GameKit difficulty; a duel goes by the level
of its room). The settings can only switch off what the level allows.

| Difficulty | Colour of a beam | Check my sketch | Beam paths | Gems to reveal |
|---|---|---|---|---|
| Very easy, Easy | every colour of the mix | beam by beam | yes | all but one |
| Medium | final colour only | only how many beams | yes | 2 |
| Hard, Expert | final colour only | no | no | 1 |
| Extreme, Nightmare | final colour only | no | no | none |

After a wrong answer in a game played alone, where the sketch is checked (up to Medium), an entrance that disagrees with
the sketch lights up (`showWrongEntrance`). If every beam sent is explained, the beam of another entrance is added as a
gift: it is not counted in the beams or in the score.

- **Sketch**: place the known gems on the board as you reason.
- **Check my sketch**: marks which beams the sketch already explains.
- **Beam paths**: point at an entrance to see the path a beam would take through the sketch.

## Files

- `engine.js` – rules (beam tracing, colours, mine generation, answer check), mirrored by `api/engine.php`
- `game.js` – controller for all modes; `i18n.js`, `rules.js`, `releases.js` – texts in en, it, es, fr, de
- `learn.js` – the lessons (texts in the nine languages inside)
- `api/index.php` – online duels; `api/setup.php` – creates the tables (prefix `pm_`)
- Bundled fonts (Fredoka, Nunito, SIL OFL) in `fonts/`; works offline for solo games (`sw.js`)

## Setup

1. Copy `api/db.example.php` to `api/db.php` (ignored by git) and fill in the database credentials. The games share one
   database.
2. Open `api/setup.php` once to create the `pm_rooms`, `pm_players` and `pm_messages` tables.
3. Inactive rooms are purged nightly by `cron/cleanup.php`.

## Android app (Google Play)

The `android/` directory is an Android Studio project (Java) with a full-screen WebView shell around the web app
(package `com.saverio.prismmine`):

- Edge-to-edge layout; the system bars follow the theme of the page (`AndroidTheme` bridge called by `theme.js`)
- App Links: invite links (`/prism-mine/?join=CODE`) open straight in the app
- Back closes the open sheets of the game first (`window.onAndroidBack` in `game.js`)
- Offline error screen with a retry button; the service worker lets the local games open without a connection
- Adaptive launcher icon with the Android 13+ themed (monochrome) layer
- Play Store assets: `play-store-icon-512.png`, `store/en-GB/` (feature graphic and 1080×1920 screenshots),
  `store/listing.md` (texts in English and Italian, data safety answers)

### Building and publishing

1. Open `prism-mine/android` in Android Studio (File → Open) and wait for the Gradle sync.
2. Copy `keystore.properties.sample` to `keystore.properties` (ignored by git) and fill in the data of your upload key.
3. Build → Generate Signed App Bundle / APK → Android App Bundle; upload `app/release/app-release.aab` to the Play
   Console.
4. After the first upload, copy the SHA-256 of the **app signing key** (Play Console → Test and release → App integrity)
   into `assetlinks.sample.json` and add that entry to `/.well-known/assetlinks.json` on the site, so the invite links
   open in the app.
5. Copy the store texts from `android/store/listing.md`.
