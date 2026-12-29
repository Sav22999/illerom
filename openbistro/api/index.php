<?php
/**
 * OpenBistro — JSON API.  api/index.php?r=<action>
 *
 * Accounts:  auth.config, auth.me, auth.code (asks for a code), auth.verify (the code: signs in or signs up), auth.name
 *            (the name, with the terms the first time), auth.lang, auth.logout, auth.export, auth.blockers, auth.delete
 *            Google and SavAccount: ../identity/identity.php
 * Venues:    request.send (asks to open a venue), venue, venue.create, venue.save, venue.delete, venue.leave
 * Staff:     member.save, member.me (the own name and PIN), member.delete, member.invite, member.uninvite, invite (what a link leads to), invite.accept
 *            figure.save, figure.delete (the figures a venue makes for itself, over one of the roles)
 * Devices:   device.create, device.code (a new code), device.save, device.delete  (from an account)
 *            device.pair, device.unlock, device.lock, device.ping, device.pin, device.leave   (on the device itself)
 * Menu:      lib/menu.php, and the taxes on it: lib/taxes.php
 * Rooms, orders, kitchen and bar, bill: lib/rooms.php, lib/orders.php, lib/bill.php
 * Bookings, and what customers do from the QR code of a table: lib/bookings.php
 * Keys and webhooks: lib/open-api.php (the API for other programs is in v1/)
 * Statistics, shifts: lib/stats.php, lib/shifts.php
 * Admin:     admin.overview, admin.rule.save, admin.requests, admin.request.decide, admin.users, admin.user, admin.user.save,
 *            admin.user.delete, admin.venues, admin.venue.save, admin.venue.delete     (master administrator)
 *
 * Every POST of a signed-in account, or of an unlocked device, needs the X-CSRF-Token header.
 */

declare(strict_types=1);

require __DIR__ . '/../lib/bootstrap.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    error_log('OpenBistro API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

if (!credentials()) $r === 'auth.config' ? send_json(['ok' => true, 'installed' => false]) : fail('not_installed', 503);
if ($_SERVER['REQUEST_METHOD'] === 'POST' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);

function only(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) fail('bad_request', 405);
}

function writer(bool $noName = false): array
{
    only('POST');
    $u = require_user($noName);
    require_csrf($u);
    return $u;
}

function reader(): array
{
    only('GET');
    return require_user();
}

function master(): array
{
    $u = $_SERVER['REQUEST_METHOD'] === 'POST' ? writer() : reader();
    if ($u['role'] < ROLE_MASTER) fail('forbidden', 403);
    return $u;
}

/** An unlocked shared device, for a POST. */
function operator(): array
{
    only('POST');
    $d = current_device();
    if (!$d) fail('device_unknown', 401);
    require_device_csrf($d);
    return $d;
}

function new_user(?string $name, string $email): int
{
    q('INSERT INTO ' . t('users') . ' (name, email, email_verified_at, terms_at, ui_lang, created_at, last_login_at) VALUES (?,?,?,?,?,?,?)',
        [$name, $email, now_utc(), $name === null ? null : now_utc(), lang(), now_utc(), now_utc()]);
    return (int)db()->lastInsertId();
}

function page_of(int $total, int $size): array
{
    $pages = max(1, (int)ceil($total / $size));
    $page = min($pages, max(1, (int)($_GET['page'] ?? 1)));
    return [$page, $pages, ($page - 1) * $size];
}

function like(string $s): string
{
    return '%' . addcslashes($s, '%_\\') . '%';
}

/** A member of this venue, whom $me may manage. */
function managed_member(int $id, array $v, array $me): array
{
    $m = member_row($id);
    if (!$m || (int)$m['venue_id'] !== (int)$v['id']) fail('not_found', 404);
    if (!may_manage($me, $m['role'])) fail('forbidden', 403);
    return $m;
}

function venue_device(int $id, array $v): array
{
    $d = q('SELECT * FROM ' . t('devices') . ' WHERE id = ? AND venue_id = ?', [$id, $v['id']])->fetch();
    if (!$d) fail('not_found', 404);
    return $d;
}

function request_out(?array $x): ?array
{
    return $x ? ['id' => (int)$x['id'], 'venue' => $x['venue_name'], 'kind' => $x['kind'], 'city' => $x['city'], 'message' => $x['message'], 'status' => $x['status'], 'created' => iso($x['created_at']), 'decided' => iso($x['decided_at'])] : null;
}

/** What the app needs at every start of a signed-in person. */
function account_state(array $u): array
{
    $u = user_row((int)$u['id']);
    $x = q('SELECT * FROM ' . t('requests') . ' WHERE user_id = ?', [$u['id']])->fetch();
    return ['user' => public_user($u), 'venues' => my_venues((int)$u['id']), 'request' => request_out($x ?: null)]
        + ((int)$u['role'] >= ROLE_MASTER ? ['waiting' => (int)q('SELECT COUNT(*) FROM ' . t('requests') . " WHERE status = 'pending'")->fetchColumn()] : []);
}

// ---------- Google and SavAccount: signing in and joining an account that already exists ----------

require dirname(__DIR__, 2) . '/identity/identity.php';

identity_setup([
    'name' => APP_NAME, 'cookie' => 'openbistro', 'lang' => fn() => lang(), 'passwordless' => true, 'langs' => LANGS, 'pages' => ['app' => 'app/'],
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'create' => fn(array $who, array $b) => new_user(isset($b['name']) ? clean_name($b) : mb_substr($who['name'] !== '' ? $who['name'] : explode('@', $who['email'])[0], 0, 60), $who['email']),
    'writer' => fn() => writer(),
]);
identity_route($r);

menu_route($r);
taxes_route($r);
rooms_route($r);
orders_route($r);
seating_route($r);
bill_route($r);
slip_route($r);
charges_route($r);
bookings_route($r);
if ($r === 'widget') require __DIR__ . '/../lib/widget.php'; // the widget of the apps: the bookings of today
open_api_route($r);
stats_route($r);
shifts_route($r);

admin_log_watch($r); // what the administrators change goes in their log (lib/admin-log.php)
switch ($r) {

    // ================================================================ accounts

    case 'auth.config':
        send_json(['ok' => true, 'installed' => true, 'googleClientId' => (string)config_value('google_client_id', ''), 'savAccount' => sav_enabled(), 'mailReady' => mail_settings() !== null || (bool)config_value('debug', false)]);

    case 'auth.me':
        only('GET');
        if (outbox_waiting()) flush_outbox_later();
        $d = current_device();
        if ($d) send_json(['ok' => true, 'user' => null, 'device' => device_state($d)]);
        $u = current_user();
        if (!$u || $u['status'] !== 'active') send_json(['ok' => true, 'user' => null]);
        ident_schema(); // the columns of Google and SavAccount, the first time
        send_json(['ok' => true, 'csrf' => $u['csrf_token']] + account_state($u));

    case 'auth.code':
        // The same for who has an account and who does not: the answer never tells which
        only('POST');
        $email = clean_email(body());
        if (!mail_settings() && !config_value('debug', false)) fail('mail_off', 503);
        $key = substr(hash('sha256', $email), 0, 40);
        if (too_many_attempts('code_mail', 1, 1, $key)) fail('code_wait', 429);
        if (too_many_attempts('code_mail', 8, 60, $key) || too_many_attempts('code_ip', 40, 60)) fail('rate_limited', 429);
        record_attempt('code_mail', $key);
        record_attempt('code_ip');
        $old = $_COOKIE[CODE_COOKIE] ?? '';
        q('DELETE FROM ' . t('codes') . ' WHERE token_hash = ?', [hash('sha256', is_string($old) ? $old : '')]);
        tidy();
        $token = bin2hex(random_bytes(32));
        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        q('INSERT INTO ' . t('codes') . ' (token_hash, email, code_hash, created_at, expires_at) VALUES (?,?,?,?,?)',
            [hash('sha256', $token), $email, hash_hmac('sha256', $code, $token), now_utc(), gmdate('Y-m-d H:i:s', time() + CODE_MINUTES * 60)]);
        put_cookie(CODE_COOKIE, $token, time() + CODE_MINUTES * 60);
        send_code($email, $code, lang());
        send_json(['ok' => true, 'email' => $email]);

    case 'auth.verify':
        only('POST');
        if (too_many_attempts('login', 30, 15)) fail('rate_limited', 429);
        $token = $_COOKIE[CODE_COOKIE] ?? '';
        $hash = hash('sha256', is_string($token) ? $token : '');
        // the try is counted before the code is compared: guesses sent together do not get more than their share
        if (q('UPDATE ' . t('codes') . ' SET tries = tries + 1 WHERE token_hash = ? AND tries < ? AND expires_at > UTC_TIMESTAMP()', [$hash, CODE_TRIES])->rowCount() !== 1) fail('code_expired', 410);
        $row = q('SELECT * FROM ' . t('codes') . ' WHERE token_hash = ?', [$hash])->fetch();
        if (!$row) fail('code_expired', 410);
        if (!hash_equals($row['code_hash'], hash_hmac('sha256', preg_replace('/\D/', '', s(body(), 'code', 20)), (string)$token))) {
            record_attempt('login');
            fail((int)$row['tries'] >= CODE_TRIES ? 'code_expired' : 'bad_code', 422);
        }
        if (q('DELETE FROM ' . t('codes') . ' WHERE token_hash = ?', [$hash])->rowCount() !== 1) fail('code_expired', 410); // once only
        put_cookie(CODE_COOKIE, '', time() - 3600);
        ident_schema();
        $u = q('SELECT * FROM ' . t('users') . ' WHERE email = ?', [$row['email']])->fetch();
        if ($u && $u['status'] !== 'active') fail('disabled', 403);
        $uid = $u ? (int)$u['id'] : ident_signup_mark(new_user(null, $row['email']), 'email');
        q('UPDATE ' . t('users') . ' SET last_login_at = ? WHERE id = ?', [now_utc(), $uid]);
        $csrf = create_auth_session($uid);
        send_json(['ok' => true, 'csrf' => $csrf] + account_state(['id' => $uid]));

    case 'auth.google': // a new account answers needs_signup until the terms are accepted; an email with an account has to be proved first
        only('POST');
        if (too_many_attempts('google', 40, 15)) fail('rate_limited', 429);
        record_attempt('google');
        ident_sign_in('google', verify_google_token(s(body(), 'credential', 4100)), body());

    case 'auth.name':
        $u = writer(true);
        $name = clean_name(body());
        if ($u['terms_at'] === null && empty(body()['acceptTerms'])) fail('terms_required', 422);
        q('UPDATE ' . t('users') . ' SET name = ?, ui_lang = ?, terms_at = COALESCE(terms_at, ?) WHERE id = ?', [$name, lang(), now_utc(), $u['id']]);
        send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

    case 'auth.lang': // the language of the emails
        $u = writer(true);
        q('UPDATE ' . t('users') . ' SET ui_lang = ? WHERE id = ?', [lang(), $u['id']]);
        send_json(['ok' => true]);

    case 'auth.logout':
        only('POST');
        $u = current_user();
        if ($u) require_csrf($u);
        destroy_auth_session();
        send_json(['ok' => true]);

    case 'auth.export':
        $u = reader();
        header('Content-Disposition: attachment; filename="openbistro.json"');
        $x = q('SELECT * FROM ' . t('requests') . ' WHERE user_id = ?', [$u['id']])->fetch();
        send_json(['app' => APP_NAME, 'exported' => gmdate('c'),
            'account' => ['name' => $u['name'], 'email' => $u['email'], 'language' => $u['ui_lang'], 'created' => iso($u['created_at']), 'termsAccepted' => iso($u['terms_at']), 'lastSignIn' => iso($u['last_login_at']), 'savAccount' => !empty($u['sav_sub']), 'google' => !empty($u['google_sub'])],
            'request' => request_out($x ?: null),
            'venues' => array_map(fn($r) => ['name' => $r['name'], 'role' => $r['role'], 'figure' => figure_of($r)['name'] ?? null, 'nameInTheStaff' => $r['staff_name'], 'pin' => $r['pin_hash'] !== null, 'since' => iso($r['joined'])],
                q('SELECT v.name, m.role, m.venue_id, m.figure_id, m.name AS staff_name, m.pin_hash, m.created_at AS joined FROM ' . t('members') . ' m JOIN ' . t('venues') . ' v ON v.id = m.venue_id WHERE m.user_id = ? ORDER BY v.name', [$u['id']])->fetchAll()),
        ]);

    case 'auth.blockers': // the venues to hand over or delete before the account can go
        $u = reader();
        send_json(['ok' => true, 'venues' => only_owner_of($u['id'])]);

    case 'auth.delete':
        $u = writer(true);
        if ($u['role'] >= ROLE_MASTER) fail('master_delete', 422);
        delete_account($u['id']);
        put_cookie(AUTH_COOKIE, '', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ venues

    case 'request.send':
        $u = writer();
        if (may_open($u)) fail('bad_request', 409);
        if (!may_ask($u)) fail('requests_off', 409);
        $b = body();
        $name = s($b, 'venue', 80);
        if (mb_strlen($name) < 2) fail('venue_name_required', 422);
        if (!in_array(s($b, 'kind', 20), KINDS, true)) fail('kind_required', 422);
        $message = s($b, 'message', 600);
        atomic(function () use ($u, $b, $name, $message): void {
            $old = q('SELECT * FROM ' . t('requests') . ' WHERE user_id = ? FOR UPDATE', [$u['id']])->fetch();
            if ($old && $old['status'] === 'rejected' && strtotime($old['decided_at'] . ' UTC') > time() - 30 * 86400) fail('request_wait', 409);
            q('INSERT INTO ' . t('requests') . " (user_id, venue_name, kind, city, message, created_at) VALUES (?,?,?,?,?,?)
                ON DUPLICATE KEY UPDATE venue_name = VALUES(venue_name), kind = VALUES(kind), city = VALUES(city), message = VALUES(message), created_at = VALUES(created_at), status = 'pending', decided_at = NULL",
                [$u['id'], $name, s($b, 'kind', 20), s($b, 'city', 80), $message, now_utc()]);
            if (!$old || $old['status'] !== 'pending') send_request_mail($u, $name, $message);
        });
        send_json(['ok' => true] + account_state($u));

    case 'venue':
        $u = reader();
        [$v, $m] = my_venue((int)($_GET['id'] ?? 0), $u, '', false);
        send_json(['ok' => true, 'venue' => venue_out($v, $m)]);

    case 'venue.create':
        $u = writer();
        if (!may_open($u)) fail('create_off', 403);
        $in = venue_input(body());
        $id = atomic(function () use ($u, $in): int {
            q('SELECT id FROM ' . t('users') . ' WHERE id = ? FOR UPDATE', [$u['id']]);
            $most = venues_limit($u);
            if ($most && (int)q('SELECT COUNT(*) FROM ' . t('members') . " WHERE user_id = ? AND role = 'owner'", [$u['id']])->fetchColumn() >= $most) fail('too_many_venues', 409);
            q('INSERT INTO ' . t('venues') . ' (' . implode(', ', array_keys($in)) . ', lang, created_at) VALUES (' . str_repeat('?,', count($in)) . '?,?)', [...array_values($in), lang(), now_utc()]);
            $id = (int)db()->lastInsertId();
            q('INSERT INTO ' . t('members') . " (venue_id, user_id, name, role, created_at) VALUES (?,?,?,'owner',?)", [$id, $u['id'], $u['name'], now_utc()]);
            q('UPDATE ' . t('requests') . " SET status = 'approved', decided_at = ? WHERE user_id = ? AND status = 'pending'", [now_utc(), $u['id']]); // no longer waiting for an answer
            return $id;
        });
        send_json(['ok' => true, 'id' => $id] + account_state($u));

    case 'venue.save':
        $u = writer();
        [$v] = my_venue((int)(body()['id'] ?? 0), $u, 'venue.edit');
        $in = venue_input(body());
        q('UPDATE ' . t('venues') . ' SET ' . implode(', ', array_map(fn($k) => "$k = ?", array_keys($in))) . ' WHERE id = ?', [...array_values($in), $v['id']]);
        send_json(['ok' => true] + account_state($u));

    case 'venue.delete':
        $u = writer();
        [$v] = my_venue((int)(body()['id'] ?? 0), $u, 'venue.delete');
        if (s(body(), 'name', 80) !== $v['name']) fail('name_mismatch', 422); // written again by hand
        q('DELETE FROM ' . t('venues') . ' WHERE id = ?', [$v['id']]);
        drop_images((int)$v['id']);
        send_json(['ok' => true] + account_state($u));

    case 'venue.leave':
        $u = writer();
        atomic(function () use ($u): void {
            $id = (int)(body()['id'] ?? 0);
            q('SELECT id FROM ' . t('venues') . ' WHERE id = ? FOR UPDATE', [$id]);
            [$v, $m] = my_venue($id, $u, '', false);
            q('DELETE FROM ' . t('members') . ' WHERE id = ?', [$m['id']]);
            need_owner((int)$v['id']);
        });
        send_json(['ok' => true] + account_state($u));

    // ================================================================ staff

    case 'member.save': // {venue, id?, name, role, or figure (its role is the one of the figure), active, pin: 'digits' | '' (no PIN) | absent (as it is)}
        $u = writer();
        $b = body();
        $id = atomic(function () use ($u, $b): int {
            [$v, $me] = lock_venue((int)($b['venue'] ?? 0), $u, 'staff');
            $id = (int)($b['id'] ?? 0);
            $old = $id ? managed_member($id, $v, $me) : null;
            $name = clean_name($b);
            $role = s($b, 'role', 20);
            $figure = array_key_exists('figure', $b) ? (int)$b['figure'] : ($old && $old['role'] === $role ? (int)$old['figure_id'] : 0);
            if ($figure) $role = managed_figure($figure, $v, $me)['role'];
            if (!in_array($role, ROLES, true)) fail('bad_request', 422);
            if (!may_manage($me, $role)) fail('forbidden', 403);
            if ($role === 'owner' && (!$old || $old['user_id'] === null)) fail('owner_account', 422);
            $job = $figure ? '' : (array_key_exists('job', $b) ? clean_job($b, $role) : ($old && $old['role'] === $role ? $old['job'] : ''));
            $active = $old ? (int)!empty($b['active']) : 1;
            $pin = $old['pin_hash'] ?? null;
            if (array_key_exists('pin', $b)) $pin = s($b, 'pin', 10) === '' ? null : password_hash(clean_pin(s($b, 'pin', 10)), PASSWORD_DEFAULT);
            if (!$old) {
                if ((int)q('SELECT COUNT(*) FROM ' . t('members') . ' WHERE venue_id = ?', [$v['id']])->fetchColumn() >= MAX_MEMBERS) fail('too_many_members', 409);
                q('INSERT INTO ' . t('members') . ' (venue_id, name, role, job, figure_id, pin_hash, created_at) VALUES (?,?,?,?,?,?,?)', [$v['id'], $name, $role, $job, $figure ?: null, $pin, now_utc()]);
                return (int)db()->lastInsertId();
            }
            q('UPDATE ' . t('members') . ' SET name = ?, role = ?, job = ?, figure_id = ?, active = ?, pin_hash = ? WHERE id = ?', [$name, $role, $job, $figure ?: null, $active, $pin, $id]);
            if ($pin !== $old['pin_hash'] || $role !== $old['role'] || !$active) lock_devices_of($id);
            need_owner((int)$v['id']);
            return $id;
        });
        send_json(['ok' => true, 'id' => $id]);

    case 'figure.save': // {venue, id?, name, description, icon, color, role}: whoever has the figure follows its role
        $u = writer();
        $b = body();
        $id = atomic(function () use ($u, $b): int {
            [$v, $me] = lock_venue((int)($b['venue'] ?? 0), $u, 'staff');
            $id = (int)($b['id'] ?? 0);
            $old = $id ? managed_figure($id, $v, $me) : null;
            $f = figure_input($b);
            if (!may_manage($me, $f['role'])) fail('forbidden', 403);
            if (q('SELECT 1 FROM ' . t('figures') . ' WHERE venue_id = ? AND name = ? AND id <> ?', [$v['id'], $f['name'], $id])->fetchColumn()) fail('figure_twice', 409);
            touch_venue((int)$v['id']);
            if (!$old) {
                if (count(figures_of((int)$v['id'])) >= MAX_FIGURES) fail('too_many_figures', 409);
                q('INSERT INTO ' . t('figures') . ' (venue_id, name, description, icon, color, role, created_at) VALUES (?,?,?,?,?,?,?)', [$v['id'], ...array_values($f), now_utc()]);
                return (int)db()->lastInsertId();
            }
            q('UPDATE ' . t('figures') . ' SET name = ?, description = ?, icon = ?, color = ?, role = ? WHERE id = ?', [...array_values($f), $id]);
            if ($f['role'] !== $old['role']) {
                foreach (q('SELECT id FROM ' . t('members') . ' WHERE figure_id = ?', [$id])->fetchAll(PDO::FETCH_COLUMN) as $m) lock_devices_of((int)$m);
                q('UPDATE ' . t('members') . ' SET role = ? WHERE figure_id = ?', [$f['role'], $id]);
            }
            return $id;
        });
        send_json(['ok' => true, 'id' => $id]);

    case 'figure.delete': // whoever has it stays in the staff, with the role it was over
        $u = writer();
        atomic(function () use ($u): void {
            [$v, $me] = lock_venue((int)(body()['venue'] ?? 0), $u, 'staff');
            $f = managed_figure((int)(body()['id'] ?? 0), $v, $me);
            touch_venue((int)$v['id']);
            q('UPDATE ' . t('members') . ' SET figure_id = NULL WHERE figure_id = ?', [$f['id']]);
            q('DELETE FROM ' . t('figures') . ' WHERE id = ?', [$f['id']]);
        });
        send_json(['ok' => true]);

    case 'member.me': // {venue, name, pin}: everyone looks after their own name and PIN
        $u = writer();
        $b = body();
        [, $m] = my_venue((int)($b['venue'] ?? 0), $u);
        $name = clean_name($b);
        $pin = $m['pin_hash'];
        if (array_key_exists('pin', $b)) $pin = s($b, 'pin', 10) === '' ? null : password_hash(clean_pin(s($b, 'pin', 10)), PASSWORD_DEFAULT);
        q('UPDATE ' . t('members') . ' SET name = ?, pin_hash = ? WHERE id = ?', [$name, $pin, $m['id']]);
        if ($pin !== $m['pin_hash']) lock_devices_of((int)$m['id']);
        send_json(['ok' => true]);

    case 'member.delete':
        $u = writer();
        atomic(function () use ($u): void {
            [$v, $me] = lock_venue((int)(body()['venue'] ?? 0), $u, 'staff');
            $m = managed_member((int)(body()['id'] ?? 0), $v, $me);
            q('DELETE FROM ' . t('members') . ' WHERE id = ?', [$m['id']]);
            need_owner((int)$v['id']);
        });
        send_json(['ok' => true]);

    case 'member.invite': // sends the link by email and gives it back, to send it another way
        $u = writer();
        $email = clean_email(body());
        if (too_many_attempts('invite_mail', 60, 60, 'u' . $u['id'])) fail('rate_limited', 429);
        $link = atomic(function () use ($u, $email): string {
            [$v, $me] = lock_venue((int)(body()['venue'] ?? 0), $u, 'staff');
            $m = managed_member((int)(body()['id'] ?? 0), $v, $me);
            if ($m['user_id'] !== null) fail('has_account', 409);
            if (!$m['active']) fail('member_off', 409);
            $token = new_invite((int)$m['id'], $email);
            send_invite_mail($email, $v, $m, (string)$u['name'], $token, lang());
            return app_url() . 'app/?invite=' . $token;
        });
        record_attempt('invite_mail', 'u' . $u['id']);
        send_json(['ok' => true, 'link' => $link, 'sent' => mail_settings() !== null]);

    case 'member.uninvite':
        $u = writer();
        [$v, $me] = my_venue((int)(body()['venue'] ?? 0), $u, 'staff');
        $m = managed_member((int)(body()['id'] ?? 0), $v, $me);
        q('UPDATE ' . t('members') . ' SET invite_hash = NULL, invite_email = NULL, invite_expires = NULL WHERE id = ?', [$m['id']]);
        send_json(['ok' => true]);

    case 'invite': // public: what a link leads to
        only('GET');
        [$m, $v] = invited_member(s($_GET, 'token', 60));
        $u = current_user();
        send_json(['ok' => true, 'venue' => $v['name'], 'kind' => $v['kind'], 'city' => $v['city'], 'name' => $m['name'], 'role' => $m['role'], 'figure' => figure_of($m)['name'] ?? null,
            'already' => $u && q('SELECT 1 FROM ' . t('members') . ' WHERE venue_id = ? AND user_id = ?', [$v['id'], $u['id']])->fetchColumn()]);

    case 'invite.accept':
        $u = writer();
        $id = atomic(function () use ($u): int {
            [$m, $v] = invited_member(s(body(), 'token', 60));
            q('SELECT id FROM ' . t('venues') . ' WHERE id = ? FOR UPDATE', [$v['id']]);
            if (q('SELECT 1 FROM ' . t('members') . ' WHERE venue_id = ? AND user_id = ?', [$v['id'], $u['id']])->fetchColumn()) fail('already_member', 409);
            // once only, also when the link is opened twice at the same moment
            if (q('UPDATE ' . t('members') . ' SET user_id = ?, invite_hash = NULL, invite_email = NULL, invite_expires = NULL WHERE id = ? AND user_id IS NULL AND invite_hash IS NOT NULL', [$u['id'], $m['id']])->rowCount() !== 1) fail('invite_invalid', 404);
            return (int)$v['id'];
        });
        send_json(['ok' => true, 'id' => $id] + account_state($u));

    // ================================================================ shared devices, from an account

    case 'device.create':
    case 'device.code':
        $u = writer();
        [$id, $code] = atomic(function () use ($u, $r): array {
            [$v] = lock_venue((int)(body()['venue'] ?? 0), $u, 'devices');
            $code = pair_code();
            $until = gmdate('Y-m-d H:i:s', time() + PAIR_MINUTES * 60);
            if ($r === 'device.code') { // the device it was connected to, if any, is out
                $d = venue_device((int)(body()['id'] ?? 0), $v);
                q('UPDATE ' . t('devices') . ' SET pair_hash = ?, pair_expires = ?, token_hash = NULL, csrf_token = NULL, member_id = NULL, used_at = NULL WHERE id = ?', [hash('sha256', $code), $until, $d['id']]);
                return [(int)$d['id'], $code];
            }
            $name = s(body(), 'name', 60);
            if ($name === '') fail('device_name_required', 422);
            if ((int)q('SELECT COUNT(*) FROM ' . t('devices') . ' WHERE venue_id = ?', [$v['id']])->fetchColumn() >= MAX_DEVICES) fail('too_many_devices', 409);
            q('INSERT INTO ' . t('devices') . ' (venue_id, name, pair_hash, pair_expires, created_at) VALUES (?,?,?,?,?)', [$v['id'], $name, hash('sha256', $code), $until, now_utc()]);
            return [(int)db()->lastInsertId(), $code];
        });
        send_json(['ok' => true, 'id' => $id, 'code' => $code, 'minutes' => PAIR_MINUTES]);

    case 'device.save':
        $u = writer();
        [$v] = my_venue((int)(body()['venue'] ?? 0), $u, 'devices');
        $d = venue_device((int)(body()['id'] ?? 0), $v);
        $name = s(body(), 'name', 60);
        if ($name === '') fail('device_name_required', 422);
        q('UPDATE ' . t('devices') . ' SET name = ?, keep_open = ? WHERE id = ?', [$name, (int)!empty(body()['keepOpen']), $d['id']]);
        send_json(['ok' => true]);

    case 'device.delete':
        $u = writer();
        [$v] = my_venue((int)(body()['venue'] ?? 0), $u, 'devices');
        q('DELETE FROM ' . t('devices') . ' WHERE id = ?', [venue_device((int)(body()['id'] ?? 0), $v)['id']]);
        send_json(['ok' => true]);

    // ================================================================ on the shared device itself

    case 'device.pair':
        only('POST');
        if (too_many_attempts('pair', 10, 15)) fail('rate_limited', 429);
        $code = strtoupper((string)preg_replace('/[^A-Za-z0-9]/', '', s(body(), 'code', 20)));
        $token = bin2hex(random_bytes(32));
        $done = strlen($code) === 8 && q('UPDATE ' . t('devices') . ' SET token_hash = ?, pair_hash = NULL, pair_expires = NULL, last_seen_at = ? WHERE pair_hash = ? AND pair_expires > ?',
                [hash('sha256', $token), now_utc(), hash('sha256', $code), now_utc()])->rowCount() === 1;
        if (!$done) {
            record_attempt('pair');
            fail('pair_invalid', 404);
        }
        destroy_auth_session(); // whoever set it up does not stay signed in on a device used by everybody
        put_cookie(DEVICE_COOKIE, $token, time() + DEVICE_DAYS * 86400);
        send_json(['ok' => true]);

    case 'device.unlock':
        only('POST');
        $d = current_device();
        if (!$d) fail('device_unknown', 401);
        if ($d['venue']['status'] !== 'active') fail('venue_suspended', 403);
        $m = member_row((int)(body()['member'] ?? 0));
        if (!$m || $m['venue_id'] !== $d['venue_id'] || !$m['active']) fail('not_found', 404);
        $pin = s(body(), 'pin', 10);
        if ($m['pin_hash'] !== null) {
            if ($pin === '') fail('pin_asked', 409); // they have given themselves one in the meantime
            check_pin($m, (int)$d['id'], $pin);
        } elseif (pin_needed($d['venue'], $m)) fail('pin_needed', 409);
        $csrf = bin2hex(random_bytes(24));
        q('UPDATE ' . t('devices') . ' SET member_id = ?, csrf_token = ?, used_at = ?, last_seen_at = ? WHERE id = ?', [$m['id'], $csrf, now_utc(), now_utc(), $d['id']]);
        send_json(['ok' => true, 'device' => device_state(['member' => $m, 'csrf_token' => $csrf] + $d)]);

    case 'device.ping': // somebody is still using it
        $d = operator();
        q('UPDATE ' . t('devices') . ' SET used_at = ? WHERE id = ?', [now_utc(), $d['id']]);
        send_json(['ok' => true]);

    case 'device.lock':
        $d = operator();
        q('UPDATE ' . t('devices') . ' SET member_id = NULL, used_at = NULL WHERE id = ?', [$d['id']]);
        send_json(['ok' => true, 'device' => device_state(['member' => null] + $d)]);

    case 'device.pin': // {pin: 'digits' | '' (none), current}: the own PIN of who is using the device, after the one they have now
        $d = operator();
        $m = $d['member'];
        if ($m['pin_hash'] !== null) check_pin($m, (int)$d['id'], s(body(), 'current', 10));
        $pin = s(body(), 'pin', 10);
        if ($pin === '' && pin_needed($d['venue'], $m)) fail('pin_needed', 409);
        q('UPDATE ' . t('members') . ' SET pin_hash = ? WHERE id = ?', [$pin === '' ? null : password_hash(clean_pin($pin), PASSWORD_DEFAULT), $m['id']]);
        lock_devices_of((int)$m['id'], (int)$d['id']);
        send_json(['ok' => true, 'device' => device_state(['member' => member_row((int)$m['id'])] + $d)]);

    case 'device.leave': // disconnects this device: an owner or a manager
        $d = operator();
        if (!can($d['member']['role'], 'devices')) fail('forbidden', 403);
        q('DELETE FROM ' . t('devices') . ' WHERE id = ?', [$d['id']]);
        put_cookie(DEVICE_COOKIE, '', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ master administrator

    case 'admin.overview':
        master();
        $n = fn(string $sql) => (int)q($sql)->fetchColumn();
        $may = ['all' => 'can_create <> 2', 'none' => '0'][open_rule()] ?? 'can_create = 1';
        send_json(['ok' => true, 'rule' => open_rule(), 'maxVenues' => max_venues(), 'users' => $n('SELECT COUNT(*) FROM ' . t('users')),
            'enabled' => $n('SELECT COUNT(*) FROM ' . t('users') . " WHERE $may AND status = 'active' AND role < " . ROLE_MASTER),
            'venues' => $n('SELECT COUNT(*) FROM ' . t('venues')), 'suspended' => $n('SELECT COUNT(*) FROM ' . t('venues') . " WHERE status = 'suspended'"),
            'staff' => $n('SELECT COUNT(*) FROM ' . t('members')), 'devices' => $n('SELECT COUNT(*) FROM ' . t('devices') . ' WHERE token_hash IS NOT NULL'),
            'waiting' => $n('SELECT COUNT(*) FROM ' . t('requests') . " WHERE status = 'pending'"), 'mailWaiting' => $n('SELECT COUNT(*) FROM ' . t('outbox') . ' WHERE tries > 0')]);

    case 'admin.rule.save': // {rule?: who may open a venue, maxVenues?: how many each account may own, 0 for no limit}. The venues already open stay
        master();
        only('POST');
        $b = body();
        $set = [];
        if (isset($b['rule'])) $set['open_rule'] = in_array($b['rule'], OPEN_RULES, true) ? $b['rule'] : fail('bad_request', 422);
        if (isset($b['maxVenues'])) $set['max_venues'] = (string)clean_limit($b['maxVenues']);
        if (!$set) fail('bad_request', 422);
        foreach ($set as $k => $v) q('INSERT INTO ' . t('meta') . ' (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)', [$k, $v]);
        send_json(['ok' => true]);

    case 'admin.requests':
        master();
        $total = (int)q('SELECT COUNT(*) FROM ' . t('requests'))->fetchColumn();
        [$page, $pages, $from] = page_of($total, 30);
        $rows = q('SELECT r.*, u.name, u.email FROM ' . t('requests') . ' r JOIN ' . t('users') . " u ON u.id = r.user_id ORDER BY (r.status = 'pending') DESC, r.created_at DESC, r.id DESC LIMIT 30 OFFSET $from")->fetchAll();
        send_json(['ok' => true, 'total' => $total, 'page' => $page, 'pages' => $pages, 'requests' => array_map(fn($x) => request_out($x) + ['name' => $x['name'], 'email' => $x['email']], $rows)]);

    case 'admin.request.decide': // {id, status: approved|rejected, note}
        master();
        only('POST');
        $status = (string)(body()['status'] ?? '');
        if (!in_array($status, ['approved', 'rejected'], true)) fail('bad_request', 422);
        if ($status === 'approved' && open_rule() === 'none') fail('nobody_opens', 409); // the email would promise what is not possible
        atomic(function () use ($status): void {
            $x = q('SELECT * FROM ' . t('requests') . ' WHERE id = ? FOR UPDATE', [(int)(body()['id'] ?? 0)])->fetch();
            if (!$x) fail('not_found', 404);
            if ($x['status'] !== 'pending') fail('already_decided', 409);
            q('UPDATE ' . t('requests') . ' SET status = ?, decided_at = ? WHERE id = ?', [$status, now_utc(), $x['id']]);
            if ($status === 'approved') q('UPDATE ' . t('users') . ' SET can_create = 1 WHERE id = ?', [$x['user_id']]);
            send_answer_mail(user_row((int)$x['user_id']), $status, s(body(), 'note', 300));
        });
        send_json(['ok' => true]);

    case 'admin.users':
        master();
        $find = s($_GET, 'q', 80);
        $where = $find === '' ? '1' : '(u.name LIKE ? OR u.email LIKE ?)';
        $args = $find === '' ? [] : [like($find), like($find)];
        $total = (int)q('SELECT COUNT(*) FROM ' . t('users') . " u WHERE $where", $args)->fetchColumn();
        [$page, $pages, $from] = page_of($total, 30);
        $rows = q('SELECT u.*, (SELECT COUNT(*) FROM ' . t('members') . ' m WHERE m.user_id = u.id) AS n_venues FROM ' . t('users') . " u WHERE $where ORDER BY u.created_at DESC, u.id DESC LIMIT 30 OFFSET $from", $args)->fetchAll();
        send_json(['ok' => true, 'total' => $total, 'page' => $page, 'pages' => $pages, 'users' => array_map(fn($u) => public_user($u) + ['opens' => OPEN_OWN[(int)$u['can_create']] ?? 'rule', 'status' => $u['status'], 'venues' => (int)$u['n_venues'], 'lastLogin' => iso($u['last_login_at'])], $rows)]);

    case 'admin.user':
        master();
        $u = user_row((int)($_GET['id'] ?? 0));
        if (!$u) fail('not_found', 404);
        send_json(['ok' => true, 'user' => public_user($u) + ['opens' => OPEN_OWN[(int)$u['can_create']] ?? 'rule', 'status' => $u['status'], 'lastLogin' => iso($u['last_login_at']), 'ownLimit' => isset($u['max_venues']) ? (int)$u['max_venues'] : null], 'limit' => max_venues(), 'venues' => my_venues((int)$u['id']), 'onlyOwnerOf' => only_owner_of((int)$u['id'])]);

    case 'admin.user.save': // {id, opens?: rule|yes|no, maxVenues?: a number (0: no limit) or null (as everybody), canApi?, status?, reason}
        master();
        only('POST');
        $b = body();
        $u = user_row((int)($b['id'] ?? 0));
        if (!$u) fail('not_found', 404);
        if ((int)$u['role'] >= ROLE_MASTER) fail('master_protected', 422);
        if (isset($b['canApi'])) q('UPDATE ' . t('users') . ' SET can_api = ? WHERE id = ?', [(int)!empty($b['canApi']), $u['id']]);
        if (isset($b['opens'])) {
            if (!in_array($b['opens'], OPEN_OWN, true)) fail('bad_request', 422);
            q('UPDATE ' . t('users') . ' SET can_create = ? WHERE id = ?', [array_search($b['opens'], OPEN_OWN, true), $u['id']]);
        }
        if (array_key_exists('maxVenues', $b)) q('UPDATE ' . t('users') . ' SET max_venues = ? WHERE id = ?', [$b['maxVenues'] === null ? null : clean_limit($b['maxVenues']), $u['id']]);
        $status = (string)($b['status'] ?? $u['status']);
        if (!in_array($status, ['active', 'disabled'], true)) fail('bad_request', 422);
        if ($status !== $u['status']) atomic(function () use ($u, $status, $b): void {
            q('UPDATE ' . t('users') . ' SET status = ? WHERE id = ?', [$status, $u['id']]);
            if ($status === 'disabled') q('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?', [$u['id']]);
            send_account_mail($u, $status === 'disabled' ? 'disabled' : 'enabled', $status === 'disabled' ? s($b, 'reason', 300) : '');
        });
        send_json(['ok' => true]);

    case 'admin.user.delete':
        master();
        only('POST');
        $u = user_row((int)(body()['id'] ?? 0));
        if (!$u) fail('not_found', 404);
        if ((int)$u['role'] >= ROLE_MASTER) fail('master_protected', 422);
        delete_account((int)$u['id']);
        send_account_mail($u, 'deleted', s(body(), 'reason', 300));
        send_json(['ok' => true]);

    case 'admin.venues':
        master();
        $find = s($_GET, 'q', 80);
        $where = $find === '' ? '1' : '(v.name LIKE ? OR v.city LIKE ?)';
        $args = $find === '' ? [] : [like($find), like($find)];
        $total = (int)q('SELECT COUNT(*) FROM ' . t('venues') . " v WHERE $where", $args)->fetchColumn();
        [$page, $pages, $from] = page_of($total, 30);
        $rows = q('SELECT v.*, (SELECT COUNT(*) FROM ' . t('members') . ' m WHERE m.venue_id = v.id) AS n_staff, (SELECT GROUP_CONCAT(u.email ORDER BY u.email SEPARATOR \', \') FROM ' . t('members') . ' o JOIN ' . t('users') . " u ON u.id = o.user_id WHERE o.venue_id = v.id AND o.role = 'owner') AS owners
            FROM " . t('venues') . " v WHERE $where ORDER BY v.created_at DESC, v.id DESC LIMIT 30 OFFSET $from", $args)->fetchAll();
        send_json(['ok' => true, 'total' => $total, 'page' => $page, 'pages' => $pages, 'venues' => array_map(fn($v) => ['id' => (int)$v['id'], 'name' => $v['name'], 'kind' => $v['kind'], 'city' => $v['city'], 'status' => $v['status'], 'staff' => (int)$v['n_staff'], 'owners' => $v['owners'], 'created' => iso($v['created_at'])], $rows)]);

    case 'admin.venue.save': // {id, status}
        master();
        only('POST');
        $status = (string)(body()['status'] ?? '');
        if (!in_array($status, ['active', 'suspended'], true)) fail('bad_request', 422);
        $v = venue_row((int)(body()['id'] ?? 0));
        if (!$v) fail('not_found', 404);
        q('UPDATE ' . t('venues') . ' SET status = ? WHERE id = ?', [$status, $v['id']]);
        send_json(['ok' => true]);

    case 'admin.venue.delete':
        master();
        only('POST');
        $v = venue_row((int)(body()['id'] ?? 0));
        if (!$v) fail('not_found', 404);
        if (s(body(), 'name', 80) !== $v['name']) fail('name_mismatch', 422);
        q('DELETE FROM ' . t('venues') . ' WHERE id = ?', [$v['id']]);
        drop_images((int)$v['id']);
        send_json(['ok' => true]);
}

fail('not_found', 404);
