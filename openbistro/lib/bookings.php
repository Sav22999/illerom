<?php
/**
 * OpenBistro — bookings, and what customers do by themselves: booking from the public page (m/<venue>/book) and ordering
 * from the QR code of their table (t/<code>). Customers have no account.
 *
 * Staff:      bookings (a day, and what waits for an answer), booking.save, booking.status, booking.move, booking.settings
 *             table.codes (the QR codes), table.code.new, table.settings
 * Customers:  book.slots, book.send, book.cancel;  guest.table, guest.order, guest.call
 */

declare(strict_types=1);

const BOOKING_STATUS = ['asked', 'confirmed', 'arrived', 'noshow', 'cancelled'];
const SLOT_MINUTES = 30;        // between two times that can be booked
const BOOK_NOTICE = 30;         // minutes: not later than this before coming
const BOOK_DAYS = 30;            // customers never book further ahead than this; the staff can
const BOOK_LATE = 45;           // minutes: how long a table waits for who booked it
const GUEST_LINES = 30;         // dishes in one order from the table
const GUEST_WAITING = 40;       // dishes of a table that wait for the staff

function venue_booking(int $id, array $v): array
{
    $b = q('SELECT * FROM ' . t('bookings') . ' WHERE id = ? AND venue_id = ? FOR UPDATE', [$id, $v['id']])->fetch();
    if (!$b) fail('not_found', 404);
    return $b;
}

function booking_out(array $b): array
{
    return ['id' => (int)$b['id'], 'date' => iso($b['at']), 'minutes' => (int)$b['minutes'], 'people' => (int)$b['people'], 'name' => $b['name'], 'phone' => $b['phone'], 'email' => $b['email'], 'note' => $b['note'],
        'table' => $b['table_id'] === null ? null : (int)$b['table_id'], 'order' => $b['order_id'] === null ? null : (int)$b['order_id'], 'status' => $b['status'], 'source' => $b['source'], 'by' => $b['by_name'], 'created' => iso($b['created_at'])];
}

/** The bookings of the next hours that have a table: shown on the plan of the rooms. */
function floor_bookings(array $v): array
{
    return array_map(fn($b) => ['id' => (int)$b['id'], 'table' => (int)$b['table_id'], 'name' => $b['name'], 'people' => (int)$b['people'], 'date' => iso($b['at']), 'minutes' => (int)$b['minutes'], 'status' => $b['status']],
        q('SELECT * FROM ' . t('bookings') . " WHERE venue_id = ? AND status = 'confirmed' AND table_id IS NOT NULL AND at > ? AND at < ? ORDER BY at", [$v['id'], gmdate('Y-m-d H:i:s', time() - BOOK_LATE * 60), gmdate('Y-m-d H:i:s', time() + 3 * 3600)])->fetchAll());
}

/** A table that is booked for the next minutes (as many as the venue decides) is no longer free, but for who booked it. */
function not_booked(array $v, array $table, int $except = 0): void
{
    if ((int)$table['shared'] || !(int)$v['book_hold']) return;
    if (q('SELECT id FROM ' . t('bookings') . " WHERE table_id = ? AND id <> ? AND status = 'confirmed' AND at > ? AND at < ? LIMIT 1", [$table['id'], $except, gmdate('Y-m-d H:i:s', time() - BOOK_LATE * 60), gmdate('Y-m-d H:i:s', time() + $v['book_hold'] * 60)])->fetch()) fail('table_booked', 409);
}

function a_day(string $day): string
{
    $d = DateTimeImmutable::createFromFormat('!Y-m-d', $day);
    if (!$d || $d->format('Y-m-d') !== $day) fail('date_invalid', 422);
    return $day;
}

/** People already expected at some moment of the stretch that starts at $at (UTC). */
function booked_people(array $v, string $at, int $minutes, int $except = 0): int
{
    $end = gmdate('Y-m-d H:i:s', strtotime($at . ' UTC') + $minutes * 60);
    return (int)q('SELECT COALESCE(SUM(people), 0) FROM ' . t('bookings') . " WHERE venue_id = ? AND id <> ? AND status IN ('asked', 'confirmed', 'arrived') AND at < ? AND at + INTERVAL minutes MINUTE > ?", [$v['id'], $except, $end, $at])->fetchColumn();
}

/** The times of a day that customers can choose: [[HH:MM, is there room?]]. A time after midnight belongs to the evening it follows. */
function book_slots(array $v, string $day, int $people): array
{
    $out = [];
    $first = time() + BOOK_NOTICE * 60;
    foreach (openings($v, new DateTimeImmutable($day, new DateTimeZone($v['timezone']))) as [$from, $to]) {
        for ($at = $from; $at <= $to->modify('-60 minutes'); $at = $at->modify('+' . SLOT_MINUTES . ' minutes')) {
            if ($at->getTimestamp() < $first) continue;
            $utc = gmdate('Y-m-d H:i:s', $at->getTimestamp());
            $out[$at->format('H:i')] = [$at->format('H:i'), !(int)$v['book_seats'] || booked_people($v, $utc, (int)$v['book_minutes']) + $people <= (int)$v['book_seats'], $utc];
        }
    }
    return array_values($out);
}

/** Can customers book by themselves now? Not without opening hours: there would be no time to choose. */
function takes_bookings(array $v): bool
{
    return (int)$v['book_on'] && has_hours($v);
}

/** The venue that takes bookings from its public page. */
function booking_venue(string $slug): array
{
    $v = preg_match('/^[a-z0-9-]{3,60}$/', $slug) ? q('SELECT * FROM ' . t('venues') . " WHERE slug = ? AND book_on = 1 AND status = 'active'", [$slug])->fetch() : false;
    if (!$v) fail('not_found', 404);
    return $v;
}

function book_days_ok(array $v, string $day): void
{
    $today = venue_now($v)->format('Y-m-d');
    if ($day < $today || $day > date('Y-m-d', strtotime("$today +" . book_ahead($v) . ' days'))) fail('date_invalid', 422);
}

/** How many days ahead customers can book: what the venue chose, and never more than BOOK_DAYS. */
function book_ahead(array $v): int
{
    return min(BOOK_DAYS, (int)$v['book_days']);
}

function booking_event(array $v, array $b, string $event): void
{
    emit((int)$v['id'], $event, array_diff_key(booking_out($b), ['by' => 1]));
}

/** From the staff or from another program. */
function save_booking(array $v, array $b, ?array $old, string $by, string $source): int
{
    $day = a_day(s($b, 'day', 10));
    $time = s($b, 'time', 5);
    if (!preg_match('/^([01]\d|2[0-3]):([0-5]\d)$/', $time, $m)) fail('time_invalid', 422);
    $name = s($b, 'name', 60);
    if ($name === '') fail('booking_name_required', 422);
    $table = null;
    if (!empty($b['table'])) {
        $table = (int)q('SELECT id FROM ' . t('tables') . ' WHERE id = ? AND venue_id = ?', [(int)$b['table'], $v['id']])->fetchColumn();
        if (!$table) fail('not_found', 404);
    }
    $row = ['at' => local_moment($v, $day, (int)$m[1], (int)$m[2]), 'minutes' => isset($b['minutes']) ? between($b, 'minutes', 15, 720) : (int)($old['minutes'] ?? $v['book_minutes']), 'people' => between($b, 'people', 1, 500), 'name' => $name,
        'phone' => s($b, 'phone', 40), 'email' => clean_email($b, 'email', false), 'note' => s($b, 'note', 300), 'table_id' => $table];
    if ($old) {
        q('UPDATE ' . t('bookings') . ' SET ' . implode(', ', array_map(fn($k) => "$k = ?", array_keys($row))) . ' WHERE id = ?', [...array_values($row), $old['id']]);
        $id = (int)$old['id'];
    } else {
        $row += ['venue_id' => $v['id'], 'status' => 'confirmed', 'source' => $source, 'lang' => in_array($v['lang'], LANGS, true) ? $v['lang'] : 'en', 'by_name' => $by, 'created_at' => now_utc()];
        q('INSERT INTO ' . t('bookings') . ' (' . implode(', ', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')', array_values($row));
        $id = (int)db()->lastInsertId();
    }
    booking_event($v, venue_booking($id, $v), $old ? 'booking.changed' : 'booking.created');
    touch_venue((int)$v['id']);
    return $id;
}

/** The staff, or another program, answers. A customer who left an email is told. */
function set_booking_status(array $v, array $b, string $to): void
{
    if (!in_array($to, BOOKING_STATUS, true) || $to === 'asked') fail('bad_request', 422);
    if ($to === $b['status']) return;
    q('UPDATE ' . t('bookings') . ' SET status = ? WHERE id = ?', [$to, $b['id']]);
    $new = ['status' => $to] + $b;
    if ($b['at'] > now_utc() && ($to === 'cancelled' || ($to === 'confirmed' && $b['status'] === 'asked'))) send_booking_mail($v, $new, $to);
    booking_event($v, $new, 'booking.changed');
    touch_venue((int)$v['id']);
}

// ---------- The table of a customer ----------

/** At a shared table every seat has its own QR code: from one nobody can work out that of the seat next to it. */
function seat_code(array $table, int $seat): string
{
    return $table['id'] . '-' . $seat . '-' . substr(hash_hmac('sha256', 'seat ' . $seat, $table['token']), 0, 16);
}

/** [venue, table, open order or null, seat or 0] of the code in the QR; null when it is of nobody. */
function find_guest_table(string $code, bool $lock = false): ?array
{
    $more = $lock ? ' FOR UPDATE' : '';
    $seat = 0;
    $x = false;
    if (preg_match('/^[a-f0-9]{20}$/', $code)) $x = q('SELECT * FROM ' . t('tables') . ' WHERE token = ?' . $more, [$code])->fetch();
    elseif (preg_match('/^(\d{1,10})-(\d{1,2})-[a-f0-9]{16}$/', $code, $m)) {
        $x = q('SELECT * FROM ' . t('tables') . ' WHERE id = ? AND shared = 1' . $more, [(int)$m[1]])->fetch();
        $seat = (int)$m[2];
        if (!$x || $seat < 1 || $seat > (int)$x['places'] || !hash_equals(seat_code($x, $seat), $code)) return null;
    }
    $v = $x ? venue_row((int)$x['venue_id']) : [];
    if (!$v || $v['status'] !== 'active') return null;
    if ($x['shared'] && !$seat) $v['table_orders'] = 0; // the code of the whole table only shows the menu
    return [$v, $x, q('SELECT * FROM ' . t('orders') . " WHERE status = 'open' AND " . ($seat ? 'table_id = ? AND FIND_IN_SET(' . $seat . ', seats)' : '(table_id = ? OR FIND_IN_SET(' . (int)$x['id'] . ', joined))') . $more, [$x['id']])->fetch() ?: null, $seat];
}

function guest_table(string $code, bool $lock = false): array
{
    return find_guest_table($code, $lock) ?? fail('not_found', 404);
}

/** What the page of the table shows: what has been ordered, without names and notes. */
function guest_out(array $v, ?array $o): array
{
    $lines = $o ? lines_of((int)$o['id']) : [];
    $t = $o ? order_totals($o, $lines) : null;
    // what is added to the dishes, to be read only: who runs the till can take it off (bill.charge)
    $charges = $o ? array_values(array_filter(charges_of($o, $t['dishes']), fn($c) => !$c['off'])) : [];
    return ['ok' => true, 'open' => $o !== null, 'number' => $o && (int)$v['screen_on'] && (int)$v['screen_tables'] ? order_code($o) : null, 'calls' => $o['calls'] ?? '', 'lines' => array_map(fn($l) => ['id' => (int)$l['id'], 'name' => $l['name'], 'options' => array_column(json_decode((string)$l['options'], true) ?: [], 'name'), 'leftOut' => json_decode((string)$l['left_out'], true) ?: [], 'qty' => (int)$l['qty'], 'price' => (int)$l['price'], 'status' => $l['status']],
        array_values(array_filter($lines, fn($l) => $l['status'] !== 'cancelled' || $l['by_name'] === ''))), 'people' => (int)($o['people'] ?? 0), 'dishes' => $t['dishes'] ?? 0, 'charges' => array_map(fn($c) => array_diff_key($c, ['off' => 1]), $charges), 'discount' => $t['discount'] ?? 0, 'percent' => $o && $o['discount_kind'] === 'percent' ? (int)$o['discount'] : 0, 'total' => $t['total'] ?? 0];
}

function bookings_route(string $r): void
{
    switch ($r) {
        case 'bookings': // ?day=YYYY-MM-DD: its bookings, and those of the coming days that wait for an answer
            only('GET');
            [$v] = worker(venue_id(), 'bookings', false);
            same_revision($v);
            $day = a_day((string)($_GET['day'] ?? '') ?: (new DateTimeImmutable(start_of_day($v), new DateTimeZone('UTC')))->setTimezone(new DateTimeZone($v['timezone']))->format('Y-m-d'));
            $next = date('Y-m-d', strtotime("$day +1 day"));
            $of = fn(string $where, array $args) => array_map('booking_out', q('SELECT * FROM ' . t('bookings') . " WHERE venue_id = ? AND name <> '' AND $where ORDER BY at, id LIMIT 500", [$v['id'], ...$args])->fetchAll());
            send_json(['ok' => true, 'rev' => (string)$v['rev'], 'day' => $day, 'special' => special_on($v, $day), 'shut' => array_filter(hours_of($v)) && !hours_on($v, $day), 'bookings' => $of('at >= ? AND at < ?', [local_moment($v, $day, DAY_ENDS), local_moment($v, $next, DAY_ENDS)]), 'waiting' => $of("status = 'asked' AND at > ?", [now_utc()]),
                'tables' => array_map(fn($r) => ['name' => $r['name'], 'tables' => array_map(fn($x) => ['id' => $x['id'], 'name' => $x['name'], 'places' => $x['places'], 'shared' => $x['shared']], $r['tables'])], rooms_of($v)), 'minutes' => (int)$v['book_minutes'],
                'settings' => ['on' => (bool)$v['book_on'], 'confirm' => (bool)$v['book_confirm'], 'people' => (int)$v['book_people'], 'seats' => (int)$v['book_seats'], 'minutes' => (int)$v['book_minutes'], 'days' => book_ahead($v), 'hold' => (int)$v['book_hold'], 'url' => $v['slug'] ? public_url($v) . '/book' : null]]);

        case 'booking.save': // {venue, id?, name, phone, email, people, day, time, minutes?, table, note}
            [$v, $m] = worker(venue_id(), 'bookings');
            $b = body();
            $id = atomic(fn() => save_booking($v, $b, !empty($b['id']) ? venue_booking((int)$b['id'], $v) : null, $m['name'], 'staff'));
            send_json(['ok' => true, 'id' => $id]);

        case 'booking.status': // {venue, id, status}
            [$v] = worker(venue_id(), 'bookings');
            atomic(fn() => set_booking_status($v, venue_booking((int)(body()['id'] ?? 0), $v), s(body(), 'status', 10)));
            send_json(['ok' => true]);

        case 'booking.move': // {venue, id, table (null: to choose later), force}: to another table, that nobody else has booked for those hours (or with force)
            [$v] = worker(venue_id(), 'bookings');
            atomic(function () use ($v): void {
                hold_venue((int)$v['id']);
                $in = body();
                $b = venue_booking((int)($in['id'] ?? 0), $v);
                if (!in_array($b['status'], ['asked', 'confirmed'], true)) fail('not_found', 404);
                $table = null;
                if (!empty($in['table'])) {
                    $table = q('SELECT * FROM ' . t('tables') . ' WHERE id = ? AND venue_id = ?', [(int)$in['table'], $v['id']])->fetch();
                    if (!$table) fail('not_found', 404);
                    if (!(int)$table['shared'] && empty($in['force']) && q('SELECT id FROM ' . t('bookings') . " WHERE table_id = ? AND id <> ? AND status IN ('asked', 'confirmed', 'arrived') AND at < ? + INTERVAL ? MINUTE AND at + INTERVAL minutes MINUTE > ? LIMIT 1", [$table['id'], $b['id'], $b['at'], $b['minutes'], $b['at']])->fetch()) fail('booking_clash', 409);
                }
                q('UPDATE ' . t('bookings') . ' SET table_id = ? WHERE id = ?', [$table['id'] ?? null, $b['id']]);
                booking_event($v, venue_booking((int)$b['id'], $v), 'booking.changed');
                touch_venue((int)$v['id']);
            });
            send_json(['ok' => true]);

        case 'booking.settings': // {venue, on, confirm, people, seats, minutes, days, hold}
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'venue.edit');
            $b = body();
            if (!empty($b['on']) && !has_hours($v)) fail('book_hours', 422);
            q('UPDATE ' . t('venues') . ' SET slug = ?, book_on = ?, book_confirm = ?, book_people = ?, book_seats = ?, book_minutes = ?, book_days = ?, book_hold = ? WHERE id = ?',
                [$v['slug'] ?: (!empty($b['on']) ? free_slug(slug($v['name']), (int)$v['id']) : null), (int)!empty($b['on']), (int)!empty($b['confirm']), between($b, 'people', 1, 100), between($b, 'seats', 0, 5000), between($b, 'minutes', 30, 480), between($b, 'days', 1, BOOK_DAYS), isset($b['hold']) ? between($b, 'hold', 0, 180) : (int)$v['book_hold'], $v['id']]);
            touch_venue((int)$v['id']);
            send_json(['ok' => true]);

        case 'table.codes': // the addresses in the QR codes of the tables
            $u = reader();
            [$v] = my_venue(venue_id(), $u, 'rooms.edit', false);
            send_json(['ok' => true, 'mode' => (int)$v['table_orders'], 'menuPublic' => (bool)$v['menu_public'], 'tables' => array_map(fn($x) => ['id' => (int)$x['id'], 'name' => $x['name'], 'room' => $x['room'], 'url' => app_url() . 't/' . $x['token'], 'seats' => $x['shared'] ? array_map(fn($n) => ['seat' => $n, 'url' => app_url() . 't/' . seat_code($x, $n)], range(1, (int)$x['places'])) : []],
                q('SELECT t.*, r.name AS room FROM ' . t('tables') . ' t JOIN ' . t('rooms') . ' r ON r.id = t.room_id WHERE t.venue_id = ? ORDER BY r.sort, r.id, LENGTH(t.name), t.name', [$v['id']])->fetchAll())]);

        case 'table.code.new': // {venue, id}: the old QR code stops working
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'rooms.edit');
            q('UPDATE ' . t('tables') . ' SET token = ? WHERE id = ? AND venue_id = ?', [bin2hex(random_bytes(10)), (int)(body()['id'] ?? 0), $v['id']]);
            send_json(['ok' => true]);

        case 'table.settings': // {venue, orders: 0 | 1 | 2}
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'rooms.edit');
            q('UPDATE ' . t('venues') . ' SET table_orders = ? WHERE id = ?', [between(body(), 'orders', 0, 2), $v['id']]);
            send_json(['ok' => true]);

        // ---------- customers

        case 'book.slots': // ?venue=<address>&day=&people=
            only('GET');
            $v = booking_venue((string)($_GET['venue'] ?? ''));
            $day = a_day((string)($_GET['day'] ?? ''));
            book_days_ok($v, $day);
            send_json(['ok' => true, 'closed' => !hours_on($v, $day), 'note' => special_on($v, $day)['note'] ?? '', 'slots' => array_map(fn($x) => [$x[0], $x[1]], book_slots($v, $day, max(1, (int)($_GET['people'] ?? 1))))]);

        case 'book.send': // {venue: address, day, time, people, name, phone, email, note, website (a trap for robots: always empty)}
            only('POST');
            $b = body();
            $v = booking_venue(s($b, 'venue', 60));
            if (s($b, 'website') !== '') fail('bad_request', 422);
            if (too_many_attempts('book', 6, 60) || too_many_attempts('book_venue', 80, 60, 'v' . $v['id'])) fail('slow_down', 429);
            $day = a_day(s($b, 'day', 10));
            book_days_ok($v, $day);
            $people = between($b, 'people', 1, 100);
            if ($people > (int)$v['book_people']) fail('book_too_many', 422);
            $name = clean_name($b);
            $phone = s($b, 'phone', 40);
            if (strlen((string)preg_replace('/\D/', '', $phone)) < 6) fail('phone_required', 422);
            $email = clean_email($b, 'email', false);
            $token = bin2hex(random_bytes(20));
            $lang = lang();
            $status = atomic(function () use ($v, $b, $day, $people, $name, $phone, $email, $token, $lang): string {
                hold_venue((int)$v['id']); // the last seats go to one person only
                $slot = array_values(array_filter(book_slots($v, $day, $people), fn($x) => $x[0] === s($b, 'time', 5)))[0] ?? null;
                if (!$slot || !$slot[1]) fail('slot_taken', 409);
                $row = ['venue_id' => $v['id'], 'at' => $slot[2], 'minutes' => $v['book_minutes'], 'people' => $people, 'name' => $name, 'phone' => $phone, 'email' => $email, 'note' => s($b, 'note', 300), 'lang' => $lang,
                    'status' => (int)$v['book_confirm'] ? 'asked' : 'confirmed', 'source' => 'web', 'token_hash' => hash('sha256', $token), 'created_at' => now_utc()];
                q('INSERT INTO ' . t('bookings') . ' (' . implode(', ', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')', array_values($row));
                $new = venue_booking((int)db()->lastInsertId(), $v);
                send_booking_mail($v, $new, $row['status'], $token);
                send_booking_notice($v, $new);
                booking_event($v, $new, 'booking.created');
                touch_venue((int)$v['id']);
                return $row['status'];
            });
            record_attempt('book');
            record_attempt('book_venue', 'v' . $v['id']);
            send_json(['ok' => true, 'status' => $status, 'token' => $token]);

        case 'book.cancel': // {token}
            only('POST');
            $token = s(body(), 'token', 40);
            atomic(function () use ($token): void {
                $b = preg_match('/^[a-f0-9]{40}$/', $token) ? q('SELECT * FROM ' . t('bookings') . ' WHERE token_hash = ? FOR UPDATE', [hash('sha256', $token)])->fetch() : false;
                if (!$b) fail('not_found', 404);
                if (!in_array($b['status'], ['asked', 'confirmed'], true) || $b['at'] < now_utc()) fail('booking_over', 409);
                $v = venue_row((int)$b['venue_id']);
                q('UPDATE ' . t('bookings') . " SET status = 'cancelled' WHERE id = ?", [$b['id']]);
                $b['status'] = 'cancelled';
                send_booking_notice($v, $b);
                booking_event($v, $b, 'booking.changed');
                touch_venue((int)$v['id']);
            });
            send_json(['ok' => true]);

        case 'guest.table': // ?token=
            only('GET');
            [$v, , $o] = guest_table((string)($_GET['token'] ?? ''));
            if (!(int)$v['table_orders']) fail('not_found', 404);
            send_json(guest_out($v, $o));

        case 'guest.order': // {token, lines: [{item, qty, options, leftOut, note}]}
            only('POST');
            $b = body();
            $out = atomic(function () use ($b): array {
                [$v, $x, $o, $seat] = guest_table(s($b, 'token', 40), true);
                if (!(int)$v['table_orders']) fail('guest_off', 403);
                if (too_many_attempts('guest', 12, 10, 't' . $x['id']) || too_many_attempts('guest', 40, 60)) fail('slow_down', 429);
                $lines = [];
                $n = 0;
                foreach (rows($b, 'lines', GUEST_LINES) as $l) {
                    if (!is_array($l)) fail('bad_request', 422);
                    $n += between($l, 'qty', 1, 20);
                    $lines[] = array_intersect_key($l, ['item' => 1, 'qty' => 1, 'options' => 1, 'leftOut' => 1, 'note' => 1]); // the course is the one of the menu
                }
                if ($n > GUEST_LINES) fail('too_many', 409);
                if ($o && (int)q('SELECT COALESCE(SUM(qty), 0) FROM ' . t('order_lines') . " WHERE order_id = ? AND status = 'asked'", [$o['id']])->fetchColumn() + $n > GUEST_WAITING) fail('too_many', 409);
                // straight to the kitchen only where the staff has opened the table: whoever kept the picture of the code cannot order from home
                // at a shared table strangers sit side by side: there the staff always has a look
                $straight = (int)$v['table_orders'] === 2 && !$seat && $o && $o['opened_by'] !== '';
                hold_venue((int)$v['id']);
                $o = $o ?: venue_order(take_table($v, (int)$x['id'], ['seats' => $seat ? [$seat] : null, 'force' => true], ''), $v);
                $batch = add_lines($v, $o, $lines, '', $straight ? 'sent' : 'asked', true, false);
                if ($straight) {
                    hold_courses($o, $batch);
                    tell_sent($v, $o, $batch);
                }
                touch_venue((int)$v['id']);
                return [$v, $x, venue_order((int)$o['id'], $v)];
            });
            record_attempt('guest', 't' . $out[1]['id']);
            record_attempt('guest');
            send_json(guest_out($out[0], $out[2]));

        case 'guest.call': // {token, what: waiter | bill}
            only('POST');
            $out = atomic(function (): array {
                [$v, $x, $o, $seat] = guest_table(s(body(), 'token', 40), true);
                if (!(int)$v['table_orders']) fail('guest_off', 403);
                if (too_many_attempts('call', 10, 10, 't' . $x['id']) || too_many_attempts('call', 40, 60)) fail('slow_down', 429);
                $what = s(body(), 'what', 10);
                if (!in_array($what, ['waiter', 'bill'], true) || ($what === 'bill' && !$o)) fail('bad_request', 422);
                if (!$o) {
                    hold_venue((int)$v['id']);
                    $o = venue_order(take_table($v, (int)$x['id'], ['seats' => $seat ? [$seat] : null, 'force' => true], ''), $v);
                }
                q('UPDATE ' . t('orders') . ' SET calls = ? WHERE id = ?', [$what, $o['id']]);
                touch_venue((int)$v['id']);
                return [$v, $x, ['calls' => $what] + $o];
            });
            record_attempt('call', 't' . $out[1]['id']);
            record_attempt('call');
            send_json(guest_out($out[0], $out[2]));
    }
}
