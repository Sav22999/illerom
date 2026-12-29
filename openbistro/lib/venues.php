<?php
/**
 * OpenBistro — venues, their people and their shared devices.
 *
 * Two ways in: an account (a person who signed in) or a shared device (a tablet connected to one venue, unlocked by a
 * member of the staff who touched their name, and typed their PIN if they have one). A device is for daily work only:
 * people, devices and settings always need an account, because a PIN of a few digits is not enough for them.
 */

declare(strict_types=1);

const KINDS = ['restaurant', 'pizzeria', 'bar', 'cafe', 'pub', 'streetfood', 'other'];
const ROLES = ['owner', 'manager', 'waiter', 'kitchen', 'bar', 'cashier'];
/** What somebody does inside their area. It is only said, it gives no permissions: those come from the role. */
const JOBS = [
    'waiter' => ['headwaiter', 'waiter', 'runner', 'sommelier', 'host'],
    'kitchen' => ['chef', 'souschef', 'cook', 'commis', 'pizzaiolo', 'pastry', 'dishwasher'],
    'bar' => ['barmanager', 'bartender', 'barista', 'barback'],
];
/** The icons for the figures a venue makes for itself. The same list is in assets/ui.js, and all of them are in our files (tools/check-icons.mjs). */
const FIGURE_ICONS = ['wine', 'martini', 'beer', 'coffee', 'grape', 'pizza', 'soup', 'salad', 'fish', 'beef', 'wheat', 'croissant', 'cake-slice', 'ice-cream-cone', 'flame', 'utensils', 'chef-hat', 'hand-platter', 'concierge-bell', 'door-open',
    'star', 'crown', 'briefcase', 'banknote', 'key-round', 'shield', 'bike', 'truck', 'car', 'package', 'sparkles', 'washing-machine', 'wrench', 'headset', 'mic', 'camera', 'megaphone', 'languages', 'graduation-cap', 'flower-2', 'leaf', 'heart'];
const MAX_FIGURES = 30;     // in one venue
const CURRENCIES = ['AED', 'AFN', 'ALL', 'AMD', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN', 'BAM', 'BBD', 'BDT', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BRL', 'BSD', 'BTN', 'BWP', 'BYN', 'BZD', 'CAD', 'CDF', 'CHF', 'CLP', 'CNY', 'COP', 'CRC', 'CUP', 'CVE', 'CZK', 'DJF', 'DKK', 'DOP', 'DZD', 'EGP', 'ERN', 'ETB', 'EUR', 'FJD', 'FKP', 'GBP', 'GEL', 'GHS', 'GIP', 'GMD', 'GNF', 'GTQ', 'GYD',
    'HKD', 'HNL', 'HTG', 'HUF', 'IDR', 'ILS', 'INR', 'IQD', 'IRR', 'ISK', 'JMD', 'JOD', 'JPY', 'KES', 'KGS', 'KHR', 'KMF', 'KPW', 'KRW', 'KWD', 'KYD', 'KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL', 'LYD', 'MAD', 'MDL', 'MGA', 'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR', 'MVR', 'MWK', 'MXN', 'MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR', 'NZD', 'OMR', 'PAB', 'PEN', 'PGK', 'PHP', 'PKR', 'PLN', 'PYG', 'QAR',
    'RON', 'RSD', 'RUB', 'RWF', 'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD', 'SHP', 'SLE', 'SOS', 'SRD', 'SSP', 'STN', 'SVC', 'SYP', 'SZL', 'THB', 'TJS', 'TMT', 'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'UGX', 'USD', 'UYU', 'UZS', 'VES', 'VND', 'VUV', 'WST', 'XAF', 'XCD', 'XCG', 'XOF', 'XPF', 'YER', 'ZAR', 'ZMW', 'ZWG'];
/** How many decimals prices have where it is not two, as people write them there. The same list is in assets/ui.js: browsers do not agree on it. */
const CURRENCY_DIGITS = ['AFN' => 0, 'ALL' => 0, 'AMD' => 0, 'BIF' => 0, 'CLP' => 0, 'COP' => 0, 'DJF' => 0, 'GNF' => 0, 'IDR' => 0, 'IQD' => 0, 'IRR' => 0, 'ISK' => 0, 'JPY' => 0, 'KHR' => 0, 'KMF' => 0, 'KPW' => 0, 'KRW' => 0, 'LAK' => 0, 'LBP' => 0, 'MGA' => 0, 'MMK' => 0, 'MNT' => 0, 'PYG' => 0, 'RSD' => 0, 'RWF' => 0, 'SOS' => 0, 'SYP' => 0, 'TZS' => 0, 'UGX' => 0, 'UZS' => 0, 'VND' => 0, 'VUV' => 0, 'XAF' => 0, 'XOF' => 0, 'XPF' => 0, 'YER' => 0,
    'BHD' => 3, 'JOD' => 3, 'KWD' => 3, 'LYD' => 3, 'OMR' => 3, 'TND' => 3];
/** The daily work: also on a shared device. menu.stock: says what has run out; bill.edit: discounts, cancelled orders, bills opened again. */
const DAILY = [
    'owner' => ['menu.stock', 'orders', 'kitchen', 'bill', 'bill.edit', 'bookings', 'shifts'],
    'manager' => ['menu.stock', 'orders', 'kitchen', 'bill', 'bill.edit', 'bookings', 'shifts'],
    'waiter' => ['menu.stock', 'orders', 'kitchen', 'bill', 'bookings', 'shifts'],
    'kitchen' => ['menu.stock', 'kitchen', 'shifts'],
    'bar' => ['menu.stock', 'orders', 'kitchen', 'bill', 'shifts'],
    'cashier' => ['menu.stock', 'orders', 'bill', 'bill.edit', 'bookings', 'shifts'],
];
const PERMISSIONS = [ // only with an account
    'owner' => ['venue.edit', 'staff', 'devices', 'menu.edit', 'rooms.edit', 'shifts.edit', 'stats', 'api', 'venue.delete'],
    'manager' => ['venue.edit', 'staff', 'devices', 'menu.edit', 'rooms.edit', 'shifts.edit', 'stats'],
    'waiter' => [], 'kitchen' => [], 'bar' => [], 'cashier' => [],
];
const MAX_VENUES = 20;      // owned by one account, as long as the administrators do not choose another number (max_venues)
const MAX_MEMBERS = 200;    // in one venue
const MAX_DEVICES = 50;     // in one venue
const INVITE_DAYS = 7;
const PAIR_MINUTES = 15;    // life of the code that connects a device
const DEVICE_DAYS = 365;    // since its last use
const PIN_TRIES = 5;        // wrong PINs of one person, then a wait
const PIN_WAIT = 5;         // minutes
const LOCK_CHOICES = [1, 2, 5, 15, 30, 60];
const PIN_FOR = ['nobody', 'managers', 'everybody']; // who must have a PIN on the shared devices: for the others it is their choice
const DEVICE_COOKIE = 'openbistro_device';

function can(string $role, string $what): bool
{
    return in_array($what, PERMISSIONS[$role] ?? [], true) || in_array($what, DAILY[$role] ?? [], true);
}

function venue_row(int $id): array
{
    return q('SELECT * FROM ' . t('venues') . ' WHERE id = ?', [$id])->fetch() ?: [];
}

function member_row(int $id): array
{
    return q('SELECT * FROM ' . t('members') . ' WHERE id = ?', [$id])->fetch() ?: [];
}

/** The place of an account in a venue: [venue, member]. A venue of somebody else does not exist for them. */
function my_venue(int $id, array $u, string $need = '', bool $write = true): array
{
    $v = venue_row($id);
    $m = $v ? q('SELECT * FROM ' . t('members') . ' WHERE venue_id = ? AND user_id = ? AND active = 1', [$id, $u['id']])->fetch() : false;
    if (!$v || !$m) fail('not_found', 404);
    if ($need !== '' && !can($m['role'], $need)) fail('forbidden', 403);
    if ($write && $v['status'] !== 'active') fail('venue_suspended', 403);
    return [$v, $m];
}

/** The same, holding the venue until the end of the transaction: two changes to its people never cross. */
function lock_venue(int $id, array $u, string $need): array
{
    q('SELECT id FROM ' . t('venues') . ' WHERE id = ? FOR UPDATE', [$id]);
    return my_venue($id, $u, $need);
}

function venue_card(array $v, array $m): array
{
    return ['id' => (int)$v['id'], 'name' => $v['name'], 'kind' => $v['kind'], 'city' => $v['city'], 'status' => $v['status'], 'currency' => $v['currency'], 'role' => $m['role'], 'figure' => figure_of($m), 'can' => [...DAILY[$m['role']], ...PERMISSIONS[$m['role']]]];
}

function my_venues(int $uid): array
{
    $rows = q('SELECT v.*, m.role, m.figure_id, m.venue_id FROM ' . t('members') . ' m JOIN ' . t('venues') . ' v ON v.id = m.venue_id WHERE m.user_id = ? AND m.active = 1 ORDER BY v.name, v.id', [$uid])->fetchAll();
    return array_map(fn($r) => venue_card($r, $r), $rows);
}

function figure_out(array $f): array
{
    return ['id' => (int)$f['id'], 'name' => $f['name'], 'description' => $f['description'], 'icon' => $f['icon'], 'color' => $f['color'], 'role' => $f['role']];
}

/** The figures a venue made for itself, by id. */
function figures_of(int $venueId): array
{
    static $known = [];
    return $known[$venueId] ??= array_column(q('SELECT * FROM ' . t('figures') . ' WHERE venue_id = ? ORDER BY name, id', [$venueId])->fetchAll(), null, 'id');
}

/** The figure of somebody, when they have one. */
function figure_of(array $m): ?array
{
    $f = empty($m['figure_id']) ? null : figures_of((int)$m['venue_id'])[(int)$m['figure_id']] ?? null;
    return $f ? figure_out($f) : null;
}

function member_out(array $m, bool $full): array
{
    $out = ['id' => (int)$m['id'], 'name' => $m['name'], 'role' => $m['role'], 'job' => $m['job'], 'figure' => figure_of($m)];
    if (!$full) return $out;
    $invited = $m['invite_hash'] !== null && $m['invite_expires'] > now_utc();
    return $out + ['active' => (bool)$m['active'], 'hasPin' => $m['pin_hash'] !== null, 'hasAccount' => $m['user_id'] !== null, 'email' => $m['email'] ?? null,
            'invited' => $invited ? $m['invite_email'] : null, 'inviteUntil' => $invited ? iso($m['invite_expires']) : null, 'since' => iso($m['created_at'])];
}

function device_out(array $d): array
{
    return ['id' => (int)$d['id'], 'name' => $d['name'], 'keepOpen' => (bool)$d['keep_open'], 'connected' => $d['token_hash'] !== null, 'codeExpired' => $d['token_hash'] === null && $d['pair_expires'] < now_utc(),
        'lastSeen' => iso($d['last_seen_at']), 'since' => iso($d['created_at'])];
}

function venue_out(array $v, array $me): array
{
    $out = venue_card($v, $me) + ['me' => (int)$me['id'], 'address' => $v['address'], 'phone' => $v['phone'], 'email' => $v['email'], 'website' => $v['website'],
            'currency' => $v['currency'], 'timezone' => $v['timezone'], 'lockMinutes' => (int)$v['lock_minutes'], 'pinFor' => $v['pin_for'], 'numberShape' => $v['number_shape'], 'myPin' => $me['pin_hash'] !== null, 'pinNeeded' => pin_needed($v, $me), 'created' => iso($v['created_at']),
            'cover' => (int)$v['cover'], 'service' => (float)$v['service'], 'fees' => fees_of($v), 'lang2' => $v['lang2'], 'tips' => (bool)$v['tips'], 'taxes' => can($me['role'], 'venue.edit') ? taxes_of($v) : [],
            'counts' => array_map('intval', q('SELECT (SELECT COUNT(*) FROM ' . t('items') . ' WHERE venue_id = v.id) AS items, (SELECT COUNT(*) FROM ' . t('tables') . ' WHERE venue_id = v.id) AS tables FROM ' . t('venues') . ' v WHERE v.id = ?', [$v['id']])->fetch()), 'menuPublic' => (bool)$v['menu_public'], 'screen' => screen_out($v), 'colors' => colors_of($v), 'look' => look_of($v), 'hours' => hours_of($v), 'special' => specials_of($v), 'slip' => slip_of($v)];
    $full = can($me['role'], 'staff');
    $out['staff'] = array_map(fn($m) => member_out($m, $full), q('SELECT m.*, u.email FROM ' . t('members') . ' m LEFT JOIN ' . t('users') . ' u ON u.id = m.user_id WHERE m.venue_id = ?' . ($full ? '' : ' AND m.active = 1')
        . " ORDER BY m.active DESC, FIELD(m.role, 'owner', 'manager', 'waiter', 'kitchen', 'bar', 'cashier'), m.name", [$v['id']])->fetchAll());
    if ($full) $out['figures'] = array_map('figure_out', array_values(figures_of((int)$v['id'])));
    if (can($me['role'], 'devices')) $out['devices'] = array_map(fn($d) => device_out($d), q('SELECT * FROM ' . t('devices') . ' WHERE venue_id = ? ORDER BY name, id', [$v['id']])->fetchAll());
    return $out;
}

// ---------- What comes from the forms ----------

/** The name of a person: 2–60 characters, as they write it. */
function clean_name(array $b, string $key = 'name'): string
{
    $n = s($b, $key, 60);
    if (mb_strlen($n) < 2 || !preg_match('/\p{L}/u', $n)) fail('name_required', 422);
    return $n;
}

function clean_email(array $b, string $key = 'email', bool $needed = true): string
{
    $e = mb_strtolower(s($b, $key, 200));
    if ($e === '' && !$needed) return '';
    if (!filter_var($e, FILTER_VALIDATE_EMAIL) || strlen($e) > 190) fail('email_invalid', 422);
    return $e;
}

function venue_input(array $b): array
{
    $v = ['name' => s($b, 'name', 80), 'kind' => s($b, 'kind', 20), 'address' => s($b, 'address', 160), 'city' => s($b, 'city', 80), 'phone' => s($b, 'phone', 40),
        'email' => clean_email($b, 'email', false), 'website' => s($b, 'website', 190), 'currency' => s($b, 'currency', 3) ?: 'EUR', 'timezone' => s($b, 'timezone', 64) ?: 'Europe/Rome',
        'lock_minutes' => (int)($b['lockMinutes'] ?? 5)];
    if (mb_strlen($v['name']) < 2) fail('venue_name_required', 422);
    if (!in_array($v['kind'], KINDS, true)) fail('kind_required', 422);
    if ($v['phone'] !== '' && !preg_match('#^[+\d][\d\s()./-]{4,}$#', $v['phone'])) fail('phone_invalid', 422);
    if ($v['website'] !== '') {
        if (!preg_match('#^https?://#i', $v['website'])) $v['website'] = 'https://' . $v['website'];
        if (!filter_var($v['website'], FILTER_VALIDATE_URL) || !preg_match('#^https?://[^/\s]+\.[^/\s]+#i', $v['website']) || strlen($v['website']) > 190) fail('website_invalid', 422);
    }
    if (!in_array($v['currency'], CURRENCIES, true) || !in_array($v['timezone'], timezone_identifiers_list(DateTimeZone::ALL_WITH_BC), true) || !in_array($v['lock_minutes'], LOCK_CHOICES, true)) fail('bad_request', 422);
    if (array_key_exists('pinFor', $b)) {
        if (!in_array($b['pinFor'], PIN_FOR, true)) fail('bad_request', 422);
        $v['pin_for'] = $b['pinFor'];
    }
    if (array_key_exists('numberShape', $b)) {
        if (!in_array($b['numberShape'], NUMBER_SHAPES, true)) fail('bad_request', 422);
        $v['number_shape'] = $b['numberShape'];
    }
    return $v;
}

/** 4 to 6 digits, not the first ones that anybody would try. */
function clean_pin(string $pin): string
{
    if (!preg_match('/^\d{4,6}$/', $pin)) fail('pin_invalid', 422);
    if (preg_match('/^(\d)\1+$/', $pin) || str_contains('0123456789', $pin) || str_contains('9876543210', $pin)) fail('pin_easy', 422);
    return $pin;
}

/** One of the jobs of the area, or a few words of their own. */
function clean_job(array $b, string $role): string
{
    $j = s($b, 'job', 40);
    if ($j === '' || in_array($j, JOBS[$role] ?? [], true)) return $j;
    foreach (JOBS as $list) if (in_array($j, $list, true)) return ''; // of another area: the role has just been changed
    return $j;
}

/** A figure as it comes from its form. An owner is an owner: that role has no other names. */
function figure_input(array $b): array
{
    $f = ['name' => s($b, 'name', 40), 'description' => s($b, 'description', 160), 'icon' => s($b, 'icon', 40), 'color' => mb_strtolower(s($b, 'color', 7)), 'role' => s($b, 'role', 20)];
    if (mb_strlen($f['name']) < 2 || !preg_match('/\p{L}/u', $f['name'])) fail('figure_name_required', 422);
    if (!in_array($f['icon'], FIGURE_ICONS, true) || !preg_match('/^#[0-9a-f]{6}$/', $f['color']) || !in_array($f['role'], ROLES, true) || $f['role'] === 'owner') fail('bad_request', 422);
    return $f;
}

/** One of the figures of a venue, for who may change it. */
function managed_figure(int $id, array $v, array $me): array
{
    $f = q('SELECT * FROM ' . t('figures') . ' WHERE id = ? AND venue_id = ?', [$id, $v['id']])->fetch();
    if (!$f) fail('not_found', 404);
    if (!may_manage($me, $f['role'])) fail('forbidden', 403);
    return $f;
}

/** What somebody may do to the people of a venue: a manager deals with waiters, kitchen and till only. */
function may_manage(array $me, string $role): bool
{
    return $me['role'] === 'owner' || ($me['role'] === 'manager' && !in_array($role, ['owner', 'manager'], true));
}

/** Never a venue without an owner who can sign in. Called after the change, inside its transaction. */
function need_owner(int $venueId): void
{
    if (!q('SELECT 1 FROM ' . t('members') . " WHERE venue_id = ? AND role = 'owner' AND active = 1 AND user_id IS NOT NULL LIMIT 1", [$venueId])->fetchColumn()) fail('last_owner', 409);
}

/** Whoever loses the place, the role or the PIN is out of the shared devices at once (but the one they are using, when they say which). */
function lock_devices_of(int $memberId, int $but = 0): void
{
    q('UPDATE ' . t('devices') . ' SET member_id = NULL, used_at = NULL WHERE member_id = ? AND id <> ?', [$memberId, $but]);
}

/** Whether the venue wants a PIN from this person before they use a shared device. */
function pin_needed(array $v, array $m): bool
{
    return $v['pin_for'] === 'everybody' || ($v['pin_for'] === 'managers' && in_array($m['role'], ['owner', 'manager'], true));
}

/** A PIN as it is typed, compared with the one of the person; device: where it is typed. */
function check_pin(array $m, int $device, string $pin): void
{
    if (too_many_attempts('pin', PIN_TRIES, PIN_WAIT, 'm' . $m['id']) || too_many_attempts('pin', 30, PIN_WAIT, 'd' . $device)) fail('pin_wait', 429);
    // counted before it is compared, and forgotten when it is right: many guesses sent together are all counted
    record_attempt('pin', 'm' . $m['id']);
    record_attempt('pin', 'd' . $device);
    if (!password_verify($pin, $m['pin_hash'])) fail('bad_pin', 422);
    q('DELETE FROM ' . t('attempts') . " WHERE kind = 'pin' AND ip IN (?, ?)", ['m' . $m['id'], 'd' . $device]);
}

// ---------- Invitations ----------

/** A new link for this member (the one before stops working): the token is only in the link. */
function new_invite(int $memberId, string $email): string
{
    $token = bin2hex(random_bytes(20));
    q('UPDATE ' . t('members') . ' SET invite_hash = ?, invite_email = ?, invite_expires = ? WHERE id = ?', [hash('sha256', $token), $email, gmdate('Y-m-d H:i:s', time() + INVITE_DAYS * 86400), $memberId]);
    return $token;
}

/** The member an invitation is for, with its venue. */
function invited_member(string $token): array
{
    if (too_many_attempts('invite', 60, 15)) fail('rate_limited', 429);
    $m = preg_match('/^[a-f0-9]{40}$/', $token) ? q('SELECT * FROM ' . t('members') . ' WHERE invite_hash = ? AND invite_expires > ? AND active = 1 AND user_id IS NULL', [hash('sha256', $token), now_utc()])->fetch() : false;
    $v = $m ? venue_row((int)$m['venue_id']) : [];
    if (!$m || !$v || $v['status'] !== 'active') {
        record_attempt('invite');
        fail('invite_invalid', 404);
    }
    return [$m, $v];
}

// ---------- Shared devices ----------

/** A code easy to read aloud and to type: no 0/O, 1/I/L. */
function pair_code(): string
{
    $abc = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
    $c = '';
    for ($i = 0; $i < 8; $i++) $c .= $abc[random_int(0, strlen($abc) - 1)];
    return $c;
}

/** The device this browser is, with its venue; null when it is not one. */
function current_device(): ?array
{
    static $d = false;
    if ($d !== false) return $d;
    $token = $_COOKIE[DEVICE_COOKIE] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) return $d = null;
    $row = q('SELECT * FROM ' . t('devices') . ' WHERE token_hash = ?', [hash('sha256', $token)])->fetch();
    if (!$row) {
        put_cookie(DEVICE_COOKIE, '', time() - 3600);
        return $d = null;
    }
    if (strtotime($row['last_seen_at'] . ' UTC') < time() - 3600) { // still used: it lasts longer
        q('UPDATE ' . t('devices') . ' SET last_seen_at = ? WHERE id = ?', [now_utc(), $row['id']]);
        put_cookie(DEVICE_COOKIE, $token, time() + DEVICE_DAYS * 86400);
    }
    $row['venue'] = venue_row((int)$row['venue_id']);
    // left alone for too long, or the person is no longer there: locked
    $m = $row['member_id'] !== null ? member_row((int)$row['member_id']) : [];
    $idle = $row['used_at'] === null || (!$row['keep_open'] && strtotime($row['used_at'] . ' UTC') < time() - 60 * (int)$row['venue']['lock_minutes']);
    if ($row['member_id'] !== null && (!$m || !$m['active'] || ($m['pin_hash'] === null && pin_needed($row['venue'], $m)) || $idle || $row['venue']['status'] !== 'active')) {
        q('UPDATE ' . t('devices') . ' SET member_id = NULL, used_at = NULL WHERE id = ?', [$row['id']]);
        $m = [];
    }
    $row['member'] = $m ?: null;
    return $d = $row;
}

function device_state(array $d): array
{
    $v = $d['venue'];
    $m = $d['member'];
    $person = fn(array $x) => member_out($x, false) + ['hasPin' => $x['pin_hash'] !== null, 'pinNeeded' => pin_needed($v, $x)];
    return ['name' => $d['name'], 'keepOpen' => (bool)$d['keep_open'], 'venue' => ['id' => (int)$v['id'], 'name' => $v['name'], 'kind' => $v['kind'], 'status' => $v['status'], 'currency' => $v['currency'], 'timezone' => $v['timezone'], 'lockMinutes' => (int)$v['lock_minutes'], 'can' => $m ? DAILY[$m['role']] : []],
        'member' => $m ? $person($m) : null, 'csrf' => $m ? $d['csrf_token'] : null,
        'staff' => $m ? [] : array_map($person, q('SELECT * FROM ' . t('members') . ' WHERE venue_id = ? AND active = 1 ORDER BY name', [$v['id']])->fetchAll())];
}

function require_device_csrf(array $d): void
{
    $sent = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if (!$d['member'] || $sent === '' || !hash_equals((string)$d['csrf_token'], $sent)) fail('csrf', 403);
}

// ---------- Accounts ----------

/** The venues where this account is the only owner who can sign in. */
function only_owner_of(int $uid): array
{
    return q('SELECT v.name FROM ' . t('members') . ' m JOIN ' . t('venues') . " v ON v.id = m.venue_id WHERE m.user_id = ? AND m.role = 'owner' AND m.active = 1
        AND NOT EXISTS (SELECT 1 FROM " . t('members') . " x WHERE x.venue_id = m.venue_id AND x.id <> m.id AND x.role = 'owner' AND x.active = 1 AND x.user_id IS NOT NULL)", [$uid])->fetchAll(PDO::FETCH_COLUMN);
}

/** An account goes away with its places in the venues. A venue must first be handed over or deleted by its only owner. */
function delete_account(int $uid): void
{
    atomic(function () use ($uid): void {
        $ids = q('SELECT venue_id FROM ' . t('members') . ' WHERE user_id = ? ORDER BY venue_id', [$uid])->fetchAll(PDO::FETCH_COLUMN);
        foreach ($ids as $id) q('SELECT id FROM ' . t('venues') . ' WHERE id = ? FOR UPDATE', [$id]);
        q('DELETE FROM ' . t('members') . ' WHERE user_id = ?', [$uid]);
        foreach ($ids as $id) need_owner((int)$id);
        q('DELETE FROM ' . t('users') . ' WHERE id = ?', [$uid]);
    });
}

/** What the privacy notice promises to delete by itself: run whenever somebody asks for a sign-in code. */
function tidy(): void
{
    $before = fn(int $days) => gmdate('Y-m-d H:i:s', time() - $days * 86400);
    q('DELETE FROM ' . t('codes') . ' WHERE expires_at < ?', [now_utc()]);
    q('DELETE FROM ' . t('users') . ' WHERE name IS NULL AND created_at < ?', [$before(2)]); // never finished
    q('UPDATE ' . t('members') . ' SET invite_hash = NULL, invite_email = NULL, invite_expires = NULL WHERE invite_expires < ?', [$before(30)]);
    // the customers of the venues: who booked, and who collected something, is forgotten a month later (the numbers stay for the statistics)
    q('UPDATE ' . t('bookings') . " SET name = '', phone = '', email = '', note = '', token_hash = NULL WHERE at < ? AND name <> ''", [$before(30)]);
    q('UPDATE ' . t('orders') . " SET name = '', phone = '', note = '' WHERE status <> 'open' AND closed_at < ? AND (name <> '' OR phone <> '' OR note <> '')", [$before(30)]);
    q('UPDATE ' . t('order_lines') . ' l JOIN ' . t('orders') . " o ON o.id = l.order_id SET l.note = '' WHERE l.note <> '' AND o.status <> 'open' AND o.closed_at < ?", [$before(30)]); // an allergy may be written there
    q('DELETE FROM ' . t('shifts') . ' WHERE day < ?', [gmdate('Y-m-d', time() - 400 * 86400)]);
    admin_log_table();
    q('DELETE FROM ' . t('admin_log') . ' WHERE created_at < ?', [$before(365)]);
}
