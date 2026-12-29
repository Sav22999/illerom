<?php
/**
 * Shhanta — JSON API.  api/index.php?r=<action>
 *
 * Accounts:  auth.config, auth.me, auth.code (asks for a code), auth.verify (the code: signs in or signs up), auth.name
 *            (username, with the terms the first time), auth.lang, auth.logout, auth.export, auth.delete
 *            and SavAccount: ../identity/identity.php
 * Groups:    groups, group, group.invite (public: what a link leads to), group.create, group.save, group.join, group.leave,
 *            group.kick, group.code (a new link), group.draw, group.undraw (cancels the draw), group.delete
 * Admin:     admin.overview, admin.users, admin.user, admin.user.save, admin.user.delete, admin.groups, admin.group,
 *            admin.group.delete          (master administrator; never who gives to whom)
 *
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 */

declare(strict_types=1);

require __DIR__ . '/../lib/bootstrap.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    error_log('Shhanta API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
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

/** A username nobody else has: 3–24 letters, digits, dots, hyphens and underscores. */
function clean_username(array $b, string $key, int $self = 0): string
{
    $name = s($b, $key, 40);
    if ($name === '') fail('username_required', 422);
    if (class_exists('Normalizer')) $name = Normalizer::normalize($name, Normalizer::FORM_C) ?: $name;
    if (!preg_match('/^[\p{L}\p{N}][\p{L}\p{N}._-]{2,23}$/u', $name)) fail('username_invalid', 422);
    if (q('SELECT 1 FROM ' . t('users') . ' WHERE name = ? AND id <> ?', [$name, $self])->fetchColumn()) fail('username_taken', 409);
    return $name;
}

/** Runs a write of a username: somebody else may have taken it a moment ago. */
function unique_name(callable $f)
{
    try {
        return $f();
    } catch (PDOException $e) {
        if ((int)($e->errorInfo[1] ?? 0) === 1062) fail('username_taken', 409);
        throw $e;
    }
}

/** A username like $name that is free, to suggest to who comes from SavAccount. */
function suggest_username(string $name): string
{
    $base = mb_substr(trim((string)preg_replace('/[^\p{L}\p{N}._-]+/u', '', $name), '._-'), 0, 20);
    if (mb_strlen($base) < 3) return '';
    foreach (['', random_int(2, 99), random_int(100, 999)] as $n) {
        if (!q('SELECT 1 FROM ' . t('users') . ' WHERE name = ?', [$base . $n])->fetchColumn()) return $base . $n;
    }
    return '';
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

// ---------- SavAccount: signing in and joining an account that already exists ----------

require dirname(__DIR__, 2) . '/identity/identity.php';

identity_setup([
    'name' => APP_NAME, 'cookie' => 'shhanta', 'lang' => fn() => lang(), 'passwordless' => true,
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptTerms']),
    'extra' => fn(array $who) => ['suggest' => suggest_username($who['name'] !== '' ? $who['name'] : explode('@', $who['email'])[0])],
    'create' => fn(array $who, array $b) => unique_name(fn() => new_user(clean_username($b, 'username'), $who['email'])),
    'writer' => fn() => writer(),
]);
identity_route($r);

admin_log_watch($r); // what the administrators change goes in their log (lib/admin-log.php)
switch ($r) {

    // ================================================================ accounts

    case 'auth.config':
        send_json(['ok' => true, 'installed' => true, 'savAccount' => sav_enabled(), 'mailReady' => mail_settings() !== null || (bool)config_value('debug', false)]);

    case 'auth.me':
        only('GET');
        if (outbox_waiting()) flush_outbox_later();
        $u = current_user();
        if (!$u || $u['status'] !== 'active') send_json(['ok' => true, 'user' => null]);
        ident_schema(); // the columns of SavAccount, the first time
        send_json(['ok' => true, 'user' => public_user(user_row($u['id'])), 'csrf' => $u['csrf_token']]);

    case 'auth.code':
        // The same for who has an account and who does not: the answer never tells which
        only('POST');
        $email = mb_strtolower(s(body(), 'email', 200));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) fail('email_invalid', 422);
        if (!mail_settings() && !config_value('debug', false)) fail('mail_off', 503);
        $key = substr(hash('sha256', $email), 0, 40);
        if (too_many_attempts('code_mail', 1, 1, $key)) fail('code_wait', 429);
        if (too_many_attempts('code_mail', 8, 60, $key) || too_many_attempts('code_ip', 40, 60)) fail('rate_limited', 429);
        record_attempt('code_mail', $key);
        record_attempt('code_ip');
        $old = $_COOKIE[CODE_COOKIE] ?? '';
        q('DELETE FROM ' . t('codes') . ' WHERE expires_at < UTC_TIMESTAMP() OR token_hash = ?', [hash('sha256', is_string($old) ? $old : '')]);
        q('DELETE FROM ' . t('users') . ' WHERE name IS NULL AND created_at < ?', [gmdate('Y-m-d H:i:s', time() - 2 * 86400)]); // never finished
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
        $u = q('SELECT * FROM ' . t('users') . ' WHERE email = ?', [$row['email']])->fetch();
        if ($u && $u['status'] !== 'active') fail('disabled', 403);
        $uid = $u ? (int)$u['id'] : new_user(null, $row['email']);
        q('UPDATE ' . t('users') . ' SET last_login_at = ? WHERE id = ?', [now_utc(), $uid]);
        $csrf = create_auth_session($uid);
        ident_schema();
        send_json(['ok' => true, 'user' => public_user(user_row($uid)), 'csrf' => $csrf]);

    case 'auth.name':
        $u = writer(true);
        $name = clean_username(body(), 'name', $u['id']);
        if ($u['terms_at'] === null && empty(body()['acceptTerms'])) fail('terms_required', 422);
        unique_name(fn() => q('UPDATE ' . t('users') . ' SET name = ?, ui_lang = ?, terms_at = COALESCE(terms_at, ?) WHERE id = ?', [$name, lang(), now_utc(), $u['id']]));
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
        header('Content-Disposition: attachment; filename="shhanta.json"');
        send_json(['app' => APP_NAME, 'exported' => gmdate('c'),
            'account' => ['username' => $u['name'], 'email' => $u['email'], 'language' => $u['ui_lang'], 'created' => iso($u['created_at']), 'lastSignIn' => iso($u['last_login_at']), 'savAccount' => !empty($u['sav_sub'])],
            'groupsCreated' => array_map(fn($g) => group_summary($g), q('SELECT * FROM ' . t('groups') . ' WHERE owner_id = ?', [$u['id']])->fetchAll()),
            'takingPart' => q('SELECT g.name AS `group`, m.joined_at AS joined, x.name AS givingTo FROM ' . t('members') . ' m JOIN ' . t('groups') . ' g ON g.id = m.group_id LEFT JOIN ' . t('users') . ' x ON x.id = m.gives_to WHERE m.user_id = ?', [$u['id']])->fetchAll(),
        ]);

    case 'auth.delete':
        $u = writer(true);
        if ($u['role'] >= ROLE_MASTER) fail('master_delete', 422);
        delete_account($u['id']);
        put_cookie(AUTH_COOKIE, '', time() - 3600);
        send_json(['ok' => true]);

    // ================================================================ groups

    case 'widget': // what the widget of the apps shows (lib/widget.php)
        require __DIR__ . '/../lib/widget.php';
        send_widget(reader());

    case 'groups':
        $u = reader();
        $rows = q('SELECT g.* FROM ' . t('groups') . ' g LEFT JOIN ' . t('members') . ' m ON m.group_id = g.id AND m.user_id = ? WHERE g.owner_id = ? OR m.user_id IS NOT NULL ORDER BY g.created_at DESC, g.id DESC', [$u['id'], $u['id']])->fetchAll();
        send_json(['ok' => true, 'groups' => array_map(fn($g) => group_out($g, $u, false), $rows)]);

    case 'group':
        $u = reader();
        send_json(['ok' => true, 'group' => group_out(my_group((int)($_GET['id'] ?? 0), $u), $u)]);

    case 'group.invite':
        only('GET');
        if (too_many_attempts('invite', 60, 15)) fail('rate_limited', 429);
        $g = q('SELECT * FROM ' . t('groups') . ' WHERE code = ?', [clean_code(s($_GET, 'code', 20))])->fetch();
        if (!$g) {
            record_attempt('invite');
            fail('invite_invalid', 404);
        }
        $u = current_user();
        $in = $u && in_array($u['id'], member_ids((int)$g['id']), true);
        $sum = group_summary($g);
        if (!$in) unset($sum['id']);
        send_json(['ok' => true, 'group' => $sum, 'isMember' => $in]);

    case 'group.create':
        $u = writer();
        [$name, $budget, $closes] = group_input(body());
        if ((int)q('SELECT COUNT(*) FROM ' . t('groups') . ' WHERE owner_id = ?', [$u['id']])->fetchColumn() >= MAX_GROUPS) fail('too_many_groups', 409);
        $id = atomic(function () use ($u, $name, $budget, $closes): int {
            q('INSERT INTO ' . t('groups') . ' (owner_id, name, code, budget_cents, closes_at, created_at) VALUES (?,?,?,?,?,?)', [$u['id'], $name, new_invite_code(), $budget, $closes, now_utc()]);
            $id = (int)db()->lastInsertId();
            if (!empty(body()['join'])) join_group(lock_group($id), $u['id']);
            return $id;
        });
        send_json(['ok' => true, 'id' => $id]);

    case 'group.save':
        $u = writer();
        $b = body();
        atomic(function () use ($u, $b): void {
            $g = own_group((int)($b['id'] ?? 0), $u);
            // a closing date already gone by may stay as it is
            $same = $g['closes_at'] !== null && is_string($b['closesAt'] ?? null) && strtotime($b['closesAt']) === strtotime($g['closes_at'] . ' UTC');
            [$name, $budget, $closes] = group_input($same ? ['closesAt' => null] + $b : $b);
            q('UPDATE ' . t('groups') . ' SET name = ?, budget_cents = ?, closes_at = ? WHERE id = ?', [$name, $budget, $same ? $g['closes_at'] : $closes, $g['id']]);
        });
        send_json(['ok' => true]);

    case 'group.join':
        $u = writer();
        if (too_many_attempts('invite', 60, 15)) fail('rate_limited', 429);
        $id = (int)q('SELECT id FROM ' . t('groups') . ' WHERE code = ?', [clean_code(s(body(), 'code', 20))])->fetchColumn();
        if (!$id) {
            record_attempt('invite');
            fail('invite_invalid', 404);
        }
        atomic(fn() => join_group(lock_group($id), $u['id']));
        send_json(['ok' => true, 'id' => $id]);

    case 'group.leave':
        $u = writer();
        $g = atomic(function () use ($u): array {
            $g = lock_group((int)(body()['id'] ?? 0));
            if ($g['drawn_at'] !== null) fail('already_drawn', 409);
            q('DELETE FROM ' . t('members') . ' WHERE group_id = ? AND user_id = ?', [$g['id'], $u['id']]);
            return $g;
        });
        send_json(['ok' => true, 'isOwner' => (int)$g['owner_id'] === $u['id']]);

    case 'group.kick':
        $u = writer();
        atomic(function () use ($u): void {
            $g = own_group((int)(body()['id'] ?? 0), $u);
            $who = (int)(body()['user'] ?? 0);
            if (q('DELETE FROM ' . t('members') . ' WHERE group_id = ? AND user_id = ?', [$g['id'], $who])->rowCount() && $who !== $u['id']) send_group_mail(user_row($who), $g, 'kicked', ['kicked_body']);
        });
        send_json(['ok' => true]);

    case 'group.code':
        $u = writer();
        $code = atomic(function () use ($u): string {
            $g = own_group((int)(body()['id'] ?? 0), $u);
            $code = new_invite_code();
            q('UPDATE ' . t('groups') . ' SET code = ? WHERE id = ?', [$code, $g['id']]);
            return $code;
        });
        send_json(['ok' => true, 'code' => $code]);

    case 'group.draw':
        $u = writer();
        atomic(fn() => draw_group(own_group((int)(body()['id'] ?? 0), $u)));
        send_json(['ok' => true]);

    case 'group.remind': // only who created the group, after the draw: its email again, to one participant
        $u = writer();
        atomic(fn() => remind_member(own_group((int)(body()['id'] ?? 0), $u, false), $u, (int)(body()['user'] ?? 0)));
        send_json(['ok' => true]);

    case 'group.undraw': // only who created the group
        $u = writer();
        atomic(fn() => undraw_group(own_group((int)(body()['id'] ?? 0), $u, false)));
        send_json(['ok' => true]);

    case 'group.delete':
        $u = writer();
        atomic(fn() => delete_group(own_group((int)(body()['id'] ?? 0), $u, false)));
        send_json(['ok' => true]);

    // ================================================================ master administrator

    case 'admin.overview':
        master();
        $n = fn(string $sql) => (int)q($sql)->fetchColumn();
        send_json(['ok' => true, 'users' => $n('SELECT COUNT(*) FROM ' . t('users')), 'disabled' => $n('SELECT COUNT(*) FROM ' . t('users') . " WHERE status = 'disabled'"),
            'groups' => $n('SELECT COUNT(*) FROM ' . t('groups')), 'drawn' => $n('SELECT COUNT(*) FROM ' . t('groups') . ' WHERE drawn_at IS NOT NULL'),
            'mailWaiting' => $n('SELECT COUNT(*) FROM ' . t('outbox') . ' WHERE tries > 0')]);

    case 'admin.users':
        master();
        $find = s($_GET, 'q', 80);
        $where = $find === '' ? '1' : '(u.name LIKE ? OR u.email LIKE ?)';
        $args = $find === '' ? [] : [like($find), like($find)];
        $total = (int)q('SELECT COUNT(*) FROM ' . t('users') . " u WHERE $where", $args)->fetchColumn();
        [$page, $pages, $from] = page_of($total, 30);
        $rows = q('SELECT u.*, (SELECT COUNT(*) FROM ' . t('members') . ' m WHERE m.user_id = u.id) AS n_groups FROM ' . t('users') . " u WHERE $where ORDER BY u.created_at DESC, u.id DESC LIMIT 30 OFFSET $from", $args)->fetchAll();
        send_json(['ok' => true, 'total' => $total, 'page' => $page, 'pages' => $pages, 'users' => array_map(fn($u) => public_user($u) + ['status' => $u['status'], 'groups' => (int)$u['n_groups'], 'lastLogin' => iso($u['last_login_at'])], $rows)]);

    case 'admin.user':
        master();
        $u = user_row((int)($_GET['id'] ?? 0));
        if (!$u) fail('not_found', 404);
        $rows = q('SELECT g.*, m.user_id AS joined FROM ' . t('groups') . ' g LEFT JOIN ' . t('members') . ' m ON m.group_id = g.id AND m.user_id = ? WHERE g.owner_id = ? OR m.user_id IS NOT NULL ORDER BY g.created_at DESC', [$u['id'], $u['id']])->fetchAll();
        send_json(['ok' => true, 'user' => public_user($u) + ['status' => $u['status'], 'lastLogin' => iso($u['last_login_at'])], 'groups' => array_map(fn($g) => group_summary($g), $rows)]);

    case 'admin.user.save':
        master();
        $b = body();
        $u = user_row((int)($b['id'] ?? 0));
        if (!$u) fail('not_found', 404);
        if (isset($b['name']) && $b['name'] !== $u['name']) {
            $name = clean_username($b, 'name', (int)$u['id']);
            unique_name(fn() => q('UPDATE ' . t('users') . ' SET name = ? WHERE id = ?', [$name, $u['id']]));
        }
        $status = (string)($b['status'] ?? $u['status']);
        if ($status !== $u['status']) {
            if (!in_array($status, ['active', 'disabled'], true)) fail('bad_request', 422);
            if ((int)$u['role'] >= ROLE_MASTER) fail('master_protected', 422);
            atomic(function () use ($u, $status, $b): void {
                q('UPDATE ' . t('users') . ' SET status = ? WHERE id = ?', [$status, $u['id']]);
                if ($status === 'disabled') {
                    q('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?', [$u['id']]);
                    // out of the groups without a draw; a draw already made stays as it is
                    foreach (q('SELECT group_id FROM ' . t('members') . ' WHERE user_id = ? ORDER BY group_id', [$u['id']])->fetchAll(PDO::FETCH_COLUMN) as $id) {
                        if (lock_group((int)$id)['drawn_at'] === null) q('DELETE FROM ' . t('members') . ' WHERE group_id = ? AND user_id = ?', [$id, $u['id']]);
                    }
                }
                send_account_mail($u, $status === 'disabled' ? 'disabled' : 'enabled', $status === 'disabled' ? s($b, 'reason', 300) : '');
            });
        }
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

    case 'admin.groups':
        master();
        $find = s($_GET, 'q', 80);
        $where = $find === '' ? '1' : '(g.name LIKE ? OR o.name LIKE ? OR o.email LIKE ?)';
        $args = $find === '' ? [] : [like($find), like($find), like($find)];
        $from = t('groups') . ' g LEFT JOIN ' . t('users') . " o ON o.id = g.owner_id WHERE $where";
        $total = (int)q("SELECT COUNT(*) FROM $from", $args)->fetchColumn();
        [$page, $pages, $skip] = page_of($total, 30);
        send_json(['ok' => true, 'total' => $total, 'page' => $page, 'pages' => $pages,
            'groups' => array_map(fn($g) => group_summary($g), q("SELECT g.* FROM $from ORDER BY g.created_at DESC, g.id DESC LIMIT 30 OFFSET $skip", $args)->fetchAll())]);

    case 'admin.group':
        master();
        $g = q('SELECT * FROM ' . t('groups') . ' WHERE id = ?', [(int)($_GET['id'] ?? 0)])->fetch();
        if (!$g) fail('not_found', 404);
        send_json(['ok' => true, 'group' => group_summary($g) + ['people' => group_people($g)]]);

    case 'admin.group.delete':
        master();
        only('POST');
        atomic(fn() => delete_group(lock_group((int)(body()['id'] ?? 0))));
        send_json(['ok' => true]);
}

fail('not_found', 404);
