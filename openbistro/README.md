# OpenBistro

Run your restaurant: tables, orders, menu and bills. A web app for restaurants, pizzerias, bars, cafés and pubs, on a computer, a tablet or
a phone. Free and open source. **In testing**: <https://www.illerom.eu/openbistro/> tells what it does, with step-by-step guides. The app opens
there as soon as `credentials.php` is on the server; until then the page gives an address to write to (`app_open()` in `lib/site.php`).

PHP 8 and MySQL, with the [SavComponents](https://savcomponents.com) of `../assets/sav/` (Soft style); no build step.

## What there is

The project is built one phase at a time, each usable by itself:

| Phase | What                                                                                                      | State |
|-------|-----------------------------------------------------------------------------------------------------------|-------|
| 1     | Accounts, venues, staff with roles, PINs and shared devices, requests to open a venue, administration      | done  |
| 2     | Menu: categories, dishes, variants, photos, allergens, sold out (hidden or in grey), public page, QR code  | done  |
| 3     | Rooms and tables (size, shape, places, chairs) and orders, with the price locked when the order is taken   | done  |
| 4     | Screens for kitchen and bar                                                                               | done  |
| 5     | The bill: cover and other fixed charges, discounts, taxes, tips, split equally, by person or by dish      | done  |
| 5b    | Shared tables, moving people, joining tables, borrowing chairs, finding an order by its dishes            | done  |
| 6     | API keys (only for the accounts an administrator turns on) and webhooks                                   | done  |
| 7     | Bookings, and orders from the table                                                                       | done  |
| 8     | Statistics                                                                                                | done  |
| 9     | Shifts of the staff, by week and by month                                                                 | done  |

## How it works

- **Accounts** have no password: a 6-digit code by email, Google or SavAccount (`../identity/`).
- **Venues** are separate from each other: everything belongs to one, and every request of the API checks the role of who
  asks in that venue (`lib/venues.php`). Who may open a venue is a rule chosen by the administrators, in `app/#/admin/rules`:
  everybody, on approval (as it is at first), only the accounts they turn on, nobody (`open_rule` in the `meta` table). A single
  account can be an exception, both ways (`users.can_create`). There they also choose how many venues an account may own
  (`max_venues` in `meta`, 20 at first, 0 for no limit), and a single account can have a number of its own (`users.max_venues`);
  administrators have no limit.
- **Roles** in a venue: owner, manager, waiter, kitchen, bar, cashier. The role decides what one may do; the job inside it
  (head waiter, runner, chef, pizza maker, bartender…) is only said. Somebody without an account can work with a PIN only.
  A venue can make **figures** of its own (`figure.save`: a sommelier, a rider…) with a name, a description, an icon and a
  colour: each one is built on a role, and its permissions are those of that role, so nothing else has to know about them.
- **The public menu** is `m/<address>`, drawn by the server; photos are drawn again, smaller, into `storage/<venue>/`.
- **Orders have a number**, written in the shape the venue has chosen (`NUMBER_SHAPES`; the usual one is 00-01 … 99-99), and
  after the last one of the shape it is 1 again. The count is the one of the venue (`venues.last_number`), for tables and
  takeaways together, and goes on from one day to the next. A number on an open order is skipped, whatever its shape; what
  customers have in their hands does not change (`orders.code` keeps the number as it was written).
- **Opening hours** have a page of their own in the venue (`assets/hours.js`, `hours.save`), with the week and the special days.
  Without them customers cannot book from the web (`takes_bookings()` in `lib/bookings.php`), and their page says so.
- **Days that are not like the others** are in `venues.special`: from, to, and the hours, none when it is closed. `hours_on()`
  in `lib/work.php` is the only place that puts them together with the usual hours.
- **Customers book at most 30 days ahead** (`BOOK_DAYS`); the staff any day.
- **The screen of the orders** is `screen/<code>`, off until the venue turns it on (`screen.settings`). It gives only numbers:
  being prepared until every dish is ready, then ready until the dishes are served or the bill is closed (`on_screen()`).
- **Charges** (`lib/charges.php`) are the cover, the service and up to eight more with a name, for each person or once per bill
  (`venues.fees`). An order keeps a copy of those of when the table sat down; `bill.charge` takes one off that bill or puts it
  back (`orders.waived`), only for who has `bill.edit`. The page of the table shows them and changes nothing.
- **The bill for the customer** is not a fiscal document. It is written twice with the same words: for the printer by `assets/bill.js`,
  and as a PDF for the email by `lib/slip.php`, with the small writer of `lib/pdf.php` and the letters of Roboto that are needed.
  What it says about the venue is in `venues.slip`. The address it is sent to stays only in the outbox, until the email has left.
- **One answer among a few** is a bar (`oneOf` in `assets/ui.js`); chips are for more answers together, for filters, and for lists
  that the venue writes.
- **A dish can be ordered at some times only** (`times` of the dish or of its category, on the clock of the venue): whoever
  orders from the table is bound, the API too unless it sends `force`, the staff only gets a notice. The rule is written twice,
  in `times_open()` of `lib/menu.php` and in `assets/times.js`, and the two must stay the same.
- **Currencies**: `CURRENCIES` in `lib/venues.php`, with the decimals of those that do not have two (`CURRENCY_DIGITS`).
- **Shared devices** are paired with a code that works once, for 15 minutes. Whoever picks up the device taps their name
  and is in; who has set a PIN types it first. The venue says who must have one (`venues.pin_for`: nobody, owners and
  managers, which is the usual choice, or everybody). It locks by itself after the minutes chosen by the venue. PINs, codes, sessions and invitations are
  stored only as hashes.
- **Master administrators** (`$master_emails`) see requests, accounts, venues and rules in `app/#/admin`; what they change goes
  into `admin_log`, which the admin area of Illerom reads.
- **What changes shows at once** on every open screen: each venue has a number (`venues.rev`) that grows with every change,
  and a screen asks every second and a half whether it is still the same one (`watch` in `assets/ui.js`). An answer is a few
  bytes when nothing is new; a hidden or idle screen asks less.
- **Emails** (`lib/mail.php`) go through an outbox table and are tried again when the mail server is busy.

## Where things are

| Path                      | What                                                                                          |
|---------------------------|-----------------------------------------------------------------------------------------------|
| `index.php`, `lib/site.php` | The presentation, in English and Italian (`?lang=it`), and its texts                        |
| `app/`, `assets/`         | The app: ES modules without a framework; the texts are in `assets/i18n.js` and `i18n-work.js`   |
| `api/index.php`           | The API (`?r=<route>`, JSON); `lib/schema.php` creates and updates the tables                  |
| `lib/rooms.php`, `lib/orders.php`, `lib/seating.php`, `lib/charges.php`, `lib/bill.php` | The daily work; amounts are whole numbers, in cents, always worked out by the server |
| `api/v1/`, `lib/open-api.php`, `developers.php` | The API for other programs, its keys and the webhooks; the guide and `openapi.json` are both made from `lib/open-api-spec.php` |
| `m/`, `lib/public.php`    | The public menu of each venue, and the sitemap of those that search engines may show           |
| `screen/`, `assets/screen.js` | The public screen of the orders, for a television: a plain script, for old browsers          |
| `help.php`, `lib/help.php` | The guides and the questions; their pictures are in `assets/help/` |
| `assets/help/`            | `<guide>-<step>-<language>.webp` from a phone, `…-t.webp` from a tablet, `…-d.webp` from a computer: the reader chooses |
| `assets/video/`           | The films: `<guide>-<language>.mp4` from a phone, `…-d.mp4` from a wide screen, each with its first picture; how long they are and where each step begins is in `lib/films.php` |
| `logos.php`               | The guidelines of the logo                                                                     |
| `privacy.html`, `terms.html` | The Italian text is the legally binding one; the English one is a courtesy copy             |
| `brand/`, `icons/`        | Logos and icons, drawn by `tools/build-logos.py` and `tools/build-icons.mjs`                    |
| `sitemap.xml`, `llms.txt` | Written by `tools/build-seo.php` from the texts of the presentation                            |

## Installing

1. Copy `credentials-sample.php` to `credentials.php` and fill it in (never commit it). The tables are created at the first
   request.
2. Google and SavAccount (optional): the sample says what each one needs.

## Checking

Point `OPENBISTRO_CREDENTIALS` to another credentials file, with `$mail_config = false` and `$debug = true`: the emails,
codes included, are written to the PHP error log.

    OPENBISTRO_CREDENTIALS=/path/to/test-credentials.php php tools/test-api.php   # its database must end in _test: it is emptied
    node tools/check-texts.mjs                                                    # every text, in every language
    node tools/check-icons.mjs                                                    # every icon is in our files: none is loaded from another site

## Versions

`changelog.json` is the only place where the version is written: the newest first, each line in English and in Italian. The
app, its cache (`sw.js`), the API (`OpenBistro-Version`) and `changelog.php` read it from there. Every change that somebody
notices gets a line; the first number is 0 as long as OpenBistro is in testing.

## Credits

Icons by [Lucide](https://lucide.dev) (ISC, `assets/LICENSE-lucide.txt`); [Inter](https://rsms.me/inter/) (SIL Open Font
License, `assets/fonts/`).
