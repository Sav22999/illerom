# illerom.eu

The portal of the open projects by Saverio Morelli: experiments, games and free alternatives to the usual services.
The bigger and more stable projects stay on [saveriomorelli.com](https://www.saveriomorelli.com/).

The portal is PHP 8 without database, sessions or cookies; no build step; nothing is loaded from other sites. The
projects live
in their own folders next to it, each with its README.

## Run it

    php -S localhost:8100 index.php

On the server Apache needs `mod_rewrite` (see `.htaccess`).

## Where things are

| Path                                | What                                                                                                                    |
|-------------------------------------|-------------------------------------------------------------------------------------------------------------------------|
| `data/projects.php`                 | **The projects**: one entry each, with the Italian and English texts                                                    |
| `data/strings.php`                  | Every other text, in both languages                                                                                     |
| `data/site.php`                     | Addresses: repository, sources, contacts, the bigger projects                                                           |
| `index.php`                         | The only entry point: `/it/`, `/en/`, `/<lang>/projects/<slug>/`, `/<lang>/about/`, `/<lang>/typeface/`, `/<lang>/privacy/`, `/<lang>/logos/`, `/sitemap.xml` |
| `include/`, `pages/`                | Layout, project card and pages                                                                                          |
| `assets/style.css`, `assets/app.js` | Palette and layout; theme, search and filters                                                                           |
| `<slug>/`                           | The projects (Chess, FoodTrack…): independent of the portal                                                             |
| `api/status/`, `data/services.php`  | The public status API and what it checks; `/<lang>/status/` shows it                                                    |
| `identity/`                         | Google and SavAccount sign-in, and joining them to an account that already exists: shared by the projects with accounts |
| `cron/`                             | Daily clean-up and reminders of the projects                                                                            |
| `move/`, `assets/move.js`           | Arrival of who comes from saveriomorelli.com: copies once what a project had saved in the browser                       |
| `assets/sav/`                       | SavComponents 1.3.4 (Tilt style), a local copy of `v/1.3.4/` (same bytes as its `integrity.json`)                       |
| `assets/projects/`                  | `<slug>.png` (icon) and `<slug>/1.jpg`… (screenshots)                                                                   |
| `tools/brand.sh`                    | Redraws the icons and the Open Graph banner                                                                             |
| `include/error.php`, `data/errors.php`, `assets/error.css` | The error pages (400, 403, 404, 500, 503…): `.htaccess` sends every error to `index.php`; inside a project the page has its icon, colour (`accent`) and languages, an API gets JSON, the rest gets the page of the portal |
| `admin/`                            | **The admin area** of the whole site (`/admin/`): the accounts of every project in one place (numbers, administrators, one search, disable/enable/sign out everywhere, the logs), and shortcuts to the panel of each project for the rest. Who may enter: `admin/credentials.php` (see the sample), with a code by email. `admin/projects.php` says what it knows of each project |
| `tools/project-files.php`           | Writes `favicon.ico`, `sitemap.xml` and `llms.txt` in the folder of every project, and their `Sitemap:` lines in `robots.txt` |
| `tools/project-og.sh`               | Draws `<slug>/og-image.png` (the picture of a shared link) for a project that has none of its own                      |
| `widgets/`, `<slug>/lib/widget.php`, `<slug>/widget.js` | What the widgets of the apps show ([how](widgets/README.md)) |
| `native/`, `<slug>/android/` | The apps of the projects: iPhone, iPad, Mac, Windows and Linux in `native/` ([how](native/README.md)), Android in each project. `.github/workflows/` builds and releases them |
| `tools/play-games.py`, `tools/play-games.json` | The achievements of Google Play Games of the Android games: `build` makes the zip Play Console imports (`<slug>/android/store/play-games.zip`, git-ignored), `ids <slug> <file>` writes in the app the ids Google gave. Until then an app has them off (`game_services_project_id` empty in `res/values/play-games.xml`) |
| `data/typeface.json`, `tools/typeface.py` | Illerom Bars: the letters as bars, and the script that builds `assets/fonts/illerom-bars.ttf` and `.woff`; `/<lang>/typeface/` shows it |

## SavOffice

SavOffice (the folders `sav*`, except `savawards/`, and `savoffice/`, `desktop/`) moved in December 2026 to
[www.savoffice.eu](https://www.savoffice.eu), with [a repository of its own](https://github.com/Sav22999/savoffice). Here
`.htaccess` sends its old addresses there: what is left of those folders is not served and not developed any more.

## Add a project

1. Add its entry in `data/projects.php` (the fields are explained at the top of the file).
2. Put its icon in `assets/projects/<slug>.png` (192 px) and its screenshots in `assets/projects/<slug>/`.
3. If it has accounts, add it to `admin/projects.php` (its prefix, who is an administrator, its panel).
4. Run `php tools/project-files.php <slug>` (favicon.ico, sitemap.xml, llms.txt, robots.txt), and `tools/project-og.sh <slug>`
   if it has no picture for shared links. Its errors already get a page of their own, in its `accent` colour.

## Secrets (git-ignored)

`<slug>/credentials.php`, `<slug>/api/db.php` (samples next to them), `cron/credentials.php`, `.mail-config.php` (SMTP)
and
`.fcm-service-account.json` (push to the Android apps). Never commit them.

## From saveriomorelli.com

The projects were at `www.saveriomorelli.com/projects/<slug>/`, which sends here every page (see `projects/illerom.php`
there).
Use the address with www: `https://www.illerom.eu`.

## Levels

The three bars of the mark say how far along a project is: 1 in preparation, 2 in testing, 3 stable.

## Illerom Bars

The typeface of the mark: a graphic one, for the mark, lettering and decorations, not for text to be read (the site uses
Inter for that). Each letter is made either only of upright stems (at most 3, each
whole, only its top half or only its bottom half) or only of horizontal lines (at most 3: top, middle, bottom, all of
one length), drawn on an upright grid and then leaned. Some letters are the same on purpose, like i and l; the digits are drawn like letters (0 like o, 8 like x…). One
axis, `LEAN`: 0 upright, 100 leaned (the default). Capitals and small letters are the same. Punctuation and accents
have shapes of their own: the rules are for the letters only. Two families: Illerom Bars, proportional (narrow
letters close up, as in the mark), and Illerom Bars Mono, where every letter sits in a cell three columns wide.
`tools/typeface-proposals/` holds comparison images of possible changes to some letters (`make.py` redraws them).

To change a letter, edit `data/typeface.json` and run `python3 tools/typeface.py` (needs `pip install fonttools`): the
script refuses letters that break the rules.

## Licence

MIT © 2026 Saverio Morelli, Illerom Bars included. SavComponents is MIT; Stack Sans Notch and Inter are under the SIL Open Font License
(`assets/fonts/`).
