# Daily Cleanup for Online Games and Apps

`cleanup.php` performs two tasks:

- **Games:** Deletes rooms for Connect Four, Chess, FaceGuess, Sea Battle and Prism Mine that have had no changes and no
  connected players for 24 hours, along with players, chat messages, and cards. Run once a day, data remains for at
  most ~48 hours since last activity: this matches the retention stated in privacy policies and store listings.
  Reports of players that an administrator has closed, and blocks between players, go after 12 months; a player who was
  silenced for some time gets the word back when that time is over (`gamekit/safety.php`).
- **FoodTrack, Giftwise, Fucina, ThinkHop, Forkville, MyCurriculum, Shhanta and OpenBistro:** Cleans up expired
  sessions and login attempts older than 2 hours (IP addresses are only used for rate limiting over the past 60 minutes)
  and strips IP/browser data left on sessions from earlier versions. In Giftwise it also deletes the reports closed more
  than 12 months ago. It never alters lists, items, wishes, stats,
  progress, or other user data.

The same scripts on saveriomorelli.com (`projects/cron/`) forward here what concerns these projects, so jobs scheduled
on the old
addresses keep working. Schedule each job on one address only.

## ThinkHop Reminders

`thinkhop-reminders.php` sends non-live reminders (daily challenge or streak at risk) to players who have not played
today, respecting the custom reminder hour chosen by each player (default 18:00 in server timezone `Europe/Rome`).
It can be scheduled **hourly** (e.g. `0 * * * *`) or once a day at 18:00. At most one reminder per player per day.
It also deletes unread notifications older than 3 days. Passing `?force=1` (or `--force` via CLI) immediately sends
reminders to all pending players.

- **URL:** `https://www.illerom.eu/cron/thinkhop-reminders.php?key=YOUR_KEY` (same key)
- **Command line:** `php /path/to/site/cron/thinkhop-reminders.php` (no key required)

## Installation

1. Upload the entire `cron/` directory to the server, including `credentials.php` (excluded from git). If missing, copy
   `credentials-sample.php` to `credentials.php` and set a long random key.
2. Schedule the cleanup job every day at 00:00 using either:
    - **URL:** `https://www.illerom.eu/cron/cleanup.php?key=YOUR_KEY`
    - **Command line:** `php /path/to/site/cron/cleanup.php` (no key required)

## Responses

- `200` with cleanup summary, for example:
  `{"ok": true, "deleted_rooms": {"connect-four": 3, "chess": 0, "faceguess": 1, "sea-battle": 0, "prism-mine": 0}, "deleted_expired": {"foodtrack": {"sessions_anonymised": 0, "sessions": 2, "attempts": 14}, "giftwise": {"sessions_anonymised": 0, "sessions": 0, "attempts": 5}, "fucina": {"sessions_anonymised": 0, "sessions": 1, "attempts": 2}, "thinkhop": {"sessions_anonymised": 0, "sessions": 0, "attempts": 1}}}`
- `403` Invalid or missing key
- `503` Missing `credentials.php` or key is too short
- `500` Cleanup of at least one game or app failed (code in response, details in PHP error log) or database did not
  respond. `SQLSTATE 42S02` indicates missing tables: run that game's `api/setup.php`.

## Fucina Reminders

`fucina-reminders.php` sends non-live reminders (streak at risk first, otherwise daily challenge) to learners who have
not practiced today, respecting the custom reminder hour chosen by each learner (default 18:00 in server timezone
`Europe/Rome`).
It can be scheduled **hourly** (e.g. `0 * * * *`) or once a day at 18:00. At most one reminder per learner per day.
Passing `?force=1` (or `--force` via CLI) immediately sends reminders regardless of the hour.

- **URL:** `https://www.illerom.eu/cron/fucina-reminders.php?key=YOUR_KEY` (same key)
- **Command line:** `php /path/to/site/cron/fucina-reminders.php` (no key required)

## SavOffice

SavOffice has its own site, www.savoffice.eu, and its own repository, https://github.com/Sav22999/savoffice, since
December 2026: its checks, reminders, newsletters, shares, cleanup and backups run there (`cron/README.md` of that
repository). Here `savoffice-checks.php`, `savtasks-reminders.php`, `savnewsletters-*.php`, `opennewsletter-*.php`,
`savoffice-shares.php` and `backup.php` only answer `{"ok": true, "moved": …}`, so that a job still scheduled on them does
not fail: they can be taken off the schedule.

## Maintenance

While the file `/.maintenance` exists, every page, API and app of the site answers "maintenance in progress" (HTTP
503: a page for browsers, `{"error": "maintenance"}` for apps), except for whoever has the key.

1. **Once:** set `maintenance_key` (16+ characters) in `cron/credentials.php`, then open
   `…/cron/maintenance.php?key=YOUR_KEY&action=install`. It writes `/.user.ini` with the path of
   `include/maintenance-gate.php` on this server, so the gate runs before every PHP script (within 5 minutes). Open
   `…/cron/maintenance.php?key=YOUR_KEY` after a few minutes: `"gate_running": true` means it works. If it stays
   `false`, PHP runs as an Apache module: add the `htaccess_line` it gives to `/.htaccess`.
2. **On:** `…/cron/maintenance.php?key=YOUR_KEY&action=on` (optional `&until=2026-12-13 10:00`, `&note_it=…`,
   `&note_en=…`), or by FTP: copy `cron/maintenance-sample.json` to the root of the site as `.maintenance`, then edit
   or remove `until` (time of Rome) and `note`. An empty `.maintenance` works too (no time, no note). Or from the
   [admin portal](#the-admin-portal). At `until` the maintenance is over by itself.
3. **See the site anyway:** open any page with `?maintenance=YOUR_MAINTENANCE_KEY` once: a cookie (7 days) lets that
   browser in, with a badge at the bottom; tap the badge (or `?maintenance=off`) to leave.
4. **Off:** `…/cron/maintenance.php?key=YOUR_KEY&action=off`, or delete `/.maintenance`.

**Only a part:** with `"paths": ["savoffice", "savdrive", …]` in `/.maintenance` only those top folders wait. The admin
portal of SavOffice writes it so (`"scope": "savoffice"`, `/savoffice/` and every app of the suite); `maintenance.php`
and a file written by hand stop the whole site.

**SavOffice needs no setup:** every page and API of SavOffice (`/savoffice/` and each app's `index.php`, `api/`,
`dav/`…) loads the gate on its first line, so its maintenance works at once, on any server, with no `/.user.ini`.
Step 1 is only for a maintenance of the whole site. A new entry point of an app gets the same first line.

A whole-site `/.maintenance` stops everything at once: the portal, the games and every app of SavOffice. The apps opened from
their cache (installed apps, SavOffice for Mac) get a 503 with `X-Maintenance: on` from their API, and
`assets/savoffice/savoffice.js` covers them with the same notice (until when, the note), which tries again every minute
and reopens the app when the site is back.

`maintenance.php`, `backup.php` and the admin portal of the backups always work, also during maintenance; the other cron jobs called by URL wait (from
the command line they still run). From the command
line: `php maintenance.php status|on|off|install [--until="…"]`. `/.maintenance` and `/.user.ini` belong to the server
only and are never in git.
