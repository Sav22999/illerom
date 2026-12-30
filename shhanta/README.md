# Shhanta

Secret Santa between friends: create a group, send the link, draw the names. Everyone sees only who they are giving to.
Online at <https://www.illerom.eu/shhanta/>.

- **Accounts** without passwords: a 6-digit code by email, then a username; or SavAccount (`../identity/`).
- **Groups**: an invitation link with a unique code, an optional budget per person and an optional deadline to join. The
  creator sees the participants, never the pairs.
- **The draw** (`lib/groups.php`) puts everyone in one random circle, so nobody gets themselves. The creator can cancel it
  (with a confirmation): every pair is wiped, the group opens again and its people get an email. If an account is deleted
  after the draw, the circle closes again around it and only one person gets a different name.
- **No reloading**: an open group (and the list of groups) asks the API again every 12 seconds while the tab is visible,
  and at once when it comes back into view, and is redrawn only if something changed (`watch()` in `assets/app.js`).
- **Emails** (`lib/mail.php`) go through an outbox table and are tried again when the mail server is busy. They never
  contain the name that was drawn.
- **Master administrator** (`$master_emails`): manages every account and every group, without seeing the pairs.

- **Installed** on a phone or a tablet (`html[data-installed]`, `../assets/installed.js`) it has the frame of an app: a bar at the
  top, the sections at the bottom or beside, one centred screen to sign in, language, theme and credits in the account
  (`frame()` in `assets/app.js`), and a history where a step back closes what is open first (`assets/nav.js`). My groups
  begin with the first thing to do, a group with its three steps (`assets/next.js`), and the name drawn has a screen of its
  own, a parcel to scratch off (`assets/surprise.js`): nothing of it is left on the page of the group, and the device
  remembers only that the parcel was opened, never the name.

PHP and MySQL, with the [SavComponents](https://savcomponents.com) of `../assets/sav/` (Tilt style); no build step.

## Installing

1. Copy `credentials-sample.php` to `credentials.php` and fill it in (never commit it). The tables are created at the first
   request.
2. SavAccount (optional): the sample says which redirect address its service needs.

Local tests: set `SHHANTA_CREDENTIALS` to another credentials file, with `$mail_config = false` and `$debug = true`: the
emails, codes included, are written to the PHP error log.

The name of the app and the headings are in [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (SIL Open Font
License, `assets/fonts/`).

The PNG icons come from `icons/favicon.svg` and `icons/maskable.svg`: `tools/make_icons.sh`.
