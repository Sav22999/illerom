<?php
/**
 * The accounts of SavOffice, for the admin portal (/savoffice/admin/users/): the masters of SavDrive (master_emails),
 * signed in. The accounts are the ones of the whole suite (../../identity/suite.php, t('users')); here because the session
 * of the suite reaches the paths of its apps, and SavDrive keeps the space of the whole suite (quotas, usage).
 * users.php?r=<action>
 *
 *   GET  list        ?q= name or email · ?show=all|new|unverified|blocked|waiting|masters: the counts of the whole suite,
 *                    the accounts (with their space in every app, their sessions, their state) and what the masters did
 *   POST block       {id, reason, note}: blocked in every app of the suite and signed out everywhere (never a master)
 *   POST unblock     {id}: active again
 *   POST signout     {id}: every session of the account ends (in every app, on every device)
 *   POST verify      {id}: the address counts as confirmed (the person could not open the link)
 *   POST resend      {id}: a new email with the link to confirm the address (the older link stops working); at most one
 *                    every 2 minutes for the same account
 *   POST quota       {id, quota | unlimited}: the space of the whole suite, in bytes, or null = the default one
 *   POST activate    {id, on}: SavDrive and SavPhotos open (or not) for the account; the activation is told by email
 *   POST delete      {id, email}: the account, everything it has in the apps of the database and its files, for ever
 *                    (never a master, never oneself; email: the address typed again, as a confirmation)
 *
 * POST is JSON with the X-CSRF-Token header (given by list). Every change is written in the audit log of the masters
 * (../../identity/moderation.php). It passes the maintenance gate (../../include/maintenance-gate.php), like backups.php.
 */

declare(strict_types=1);

require __DIR__ . '/../lib/bootstrap.php';
require_once dirname(__DIR__, 2) . '/identity/identity.php'; // ident_picture(): the picture of SavAccount

header('X-Robots-Tag: noindex');
@ini_set('display_errors', '0');

set_exception_handler(function (Throwable $e) {
    error_log('SavDrive users: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => $e->getMessage()], 500); // only masters get this far
});

$r = (string)($_GET['r'] ?? '');
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
if ($post && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
if (!$post && $r !== 'list') fail('method_not_allowed', 405); // every change is a POST, with the CSRF token of the session

if (!credentials()) fail('not_installed', 503);
ensure_schema();
$me = current_user();
if (!$me || $me['status'] !== 'active') send_json(['ok' => false, 'error' => 'unauthorized'], 401);
if (!is_master($me)) send_json(['ok' => false, 'error' => 'forbidden', 'me' => (string)$me['email'], 'csrf' => $me['csrf_token'] ?? null], 403); // who is signed in: to sign out
if ($post) require_csrf($me);

/** The actions of the masters on the accounts, as the audit log keeps them (block and unblock: moderation.php). */
const USER_AUDIT = ['block', 'unblock', 'user_signout', 'user_verify', 'user_resend', 'user_quota', 'user_activate', 'user_deactivate', 'user_delete'];

function body_json(): array
{
    static $d = null;
    if ($d === null) {
        $d = json_decode((string)file_get_contents('php://input'), true);
        if (!is_array($d)) $d = [];
    }
    return $d;
}

/** The account a POST is about (body id), or 404. */
function target(): array
{
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([(int)(body_json()['id'] ?? 0)]);
    $x = $st->fetch();
    if (!$x) fail('not_found', 404);
    $x['id'] = (int)$x['id'];
    return $x;
}

/** A time of the database (UTC) for the page, in seconds; null when there is none. */
function secs(?string $utc): ?int
{
    return $utc ? (int)strtotime($utc . ' UTC') : null;
}

$masters = (array)config_value('master_emails', []);

switch ($r) {
    case 'list':
        $U = t('users');
        $T = t('auth_tokens');
        $now = gmdate('Y-m-d H:i:s');
        $month = gmdate('Y-m-d H:i:s', time() - 30 * 86400);
        $n = fn(string $sql) => (int)db()->query($sql)->fetchColumn();
        // the counts of the whole suite, whatever the filter
        $stats = [
            'total' => $n("SELECT COUNT(*) FROM $U"),
            'verified' => $n("SELECT COUNT(*) FROM $U WHERE email_verified_at IS NOT NULL"),
            'new' => $n("SELECT COUNT(*) FROM $U WHERE created_at >= '$month'"),
            'active' => $n("SELECT COUNT(*) FROM $U u WHERE u.last_login_at >= '$month' OR EXISTS (SELECT 1 FROM $T a WHERE a.user_id = u.id AND a.last_seen_at >= '$month')"),
            'online' => $n("SELECT COUNT(DISTINCT user_id) FROM $T WHERE expires_at > '$now' AND last_seen_at >= '" . gmdate('Y-m-d H:i:s', time() - 900) . "'"),
            'blocked' => $n("SELECT COUNT(*) FROM $U WHERE status <> 'active'"),
            'waiting' => $n("SELECT COUNT(*) FROM $U WHERE activated = 0"),
        ];

        $q = s($_GET, 'q', 80);
        $like = '%' . addcslashes($q, '%_\\') . '%';
        $show = (string)($_GET['show'] ?? 'all');
        $args = [$like, $like];
        $extra = '';
        if ($show === 'new') $extra = " AND u.created_at >= '$month'";
        elseif ($show === 'unverified') $extra = ' AND u.email_verified_at IS NULL';
        elseif ($show === 'blocked') $extra = " AND u.status <> 'active'";
        elseif ($show === 'waiting') $extra = ' AND u.activated = 0';
        elseif ($show === 'masters') {
            if (!$masters) $extra = ' AND 0';
            else {
                $extra = ' AND LOWER(u.email) IN (' . implode(',', array_fill(0, count($masters), '?')) . ')';
                $args = array_merge($args, $masters);
            }
        }
        $st = db()->prepare("SELECT u.*,
                (SELECT COUNT(*) FROM $T a WHERE a.user_id = u.id AND a.expires_at > '$now') sessions,
                (SELECT MAX(a.last_seen_at) FROM $T a WHERE a.user_id = u.id) seen,
                (SELECT COALESCE(SUM(x.size),0) FROM " . t('nodes') . " x WHERE x.user_id = u.id AND x.kind = 'file')
                  + (SELECT COALESCE(SUM(v.size),0) FROM " . t('vault_nodes') . " v WHERE v.user_id = u.id AND v.kind = 'file' AND v.bkey IS NOT NULL)
                  + (SELECT COALESCE(SUM(i.size),0) FROM " . t('temp_items') . " i WHERE i.user_id = u.id AND i.bkey IS NOT NULL) drive,
                (SELECT COUNT(*) FROM " . t('nodes') . " x WHERE x.user_id = u.id AND x.kind = 'file') files
            FROM $U u WHERE (u.name LIKE ? OR u.email LIKE ?)$extra ORDER BY u.id DESC LIMIT 1001");
        $st->execute($args);
        $rows = $st->fetchAll();
        $more = count($rows) > 1000;
        if ($more) array_pop($rows);
        // what every person keeps in the other apps of SavOffice (by email): their space is the one of SavDrive
        $other = [];
        foreach (db()->query('SELECT email, app, bytes FROM ' . t('usage') . " WHERE bytes > 0 AND app <> 'savdrive'")->fetchAll() as $g) $other[mb_strtolower($g['email'])][$g['app']] = (int)$g['bytes'];
        $quotas = array_map('intval', array_column(db()->query('SELECT email, quota FROM ' . t('quotas'))->fetchAll(), 'quota', 'email'));
        $def = default_quota();
        $users = array_map(function ($x) use ($other, $quotas, $def) {
            $e = mb_strtolower((string)$x['email']);
            $parts = array_filter(['savdrive' => (int)$x['drive']] + ($other[$e] ?? []));
            arsort($parts);
            $space = $quotas[$e] ?? $def;
            return ['id' => (int)$x['id'], 'name' => (string)$x['name'], 'email' => (string)$x['email'], 'verified' => !empty($x['email_verified_at']),
                'status' => (string)$x['status'], 'reason' => (string)($x['block_reason'] ?? ''), 'note' => (string)($x['block_note'] ?? ''), 'blockedAt' => secs($x['blocked_at'] ?? null),
                'master' => is_master($x), 'activated' => is_activated($x), 'waiting' => isset($x['activated']) && $x['activated'] !== null && !(int)$x['activated'] && !is_master($x),
                'password' => (string)($x['password_hash'] ?? '') !== '', 'savAccount' => !empty($x['sav_sub']), 'google' => !empty($x['google_sub']), 'picture' => ident_picture($x), 'lang' => (string)($x['ui_lang'] ?? ''),
                'created' => secs($x['created_at']), 'login' => secs($x['last_login_at']), 'seen' => secs($x['seen']), 'sessions' => (int)$x['sessions'],
                'used' => array_sum($parts), 'parts' => (object)$parts, 'files' => (int)$x['files'], 'quota' => $space, 'unlimited' => is_unlimited($space), 'ownQuota' => isset($quotas[$e])];
        }, $rows);

        // what the masters did to the accounts (the newest first), with the name of who did it
        $audit = [];
        try {
            $in = implode(',', array_fill(0, count(USER_AUDIT), '?'));
            $st = db()->prepare('SELECT a.action, a.target, a.note, a.created_at, u.name admin_name, u.email admin_email FROM ' . t('audit') . " a LEFT JOIN $U u ON u.id = a.admin_id WHERE a.action IN ($in) ORDER BY a.id DESC LIMIT 200");
            $st->execute(USER_AUDIT);
            foreach ($st->fetchAll() as $a) $audit[] = ['action' => $a['action'], 'target' => $a['target'], 'note' => $a['note'], 'at' => secs($a['created_at']), 'by' => (string)($a['admin_name'] ?: $a['admin_email'] ?: '')];
        } catch (PDOException $e) {
            // the audit log comes with version 10 of the tables
        }
        send_json(['ok' => true, 'csrf' => $me['csrf_token'] ?? null, 'me' => (string)$me['email'], 'meId' => (int)$me['id'], 'name' => (string)$me['name'], 'picture' => ident_picture($me),
            'now' => time(), 'stats' => $stats, 'defaultQuota' => $def, 'maxQuota' => MAX_QUOTA, 'reasons' => MOD_BLOCK_REASONS, 'more' => $more, 'users' => $users, 'audit' => $audit]);

    case 'block':
        $x = target();
        if (is_master($x) || $x['id'] === (int)$me['id']) fail('forbidden', 403);
        $reason = (string)(body_json()['reason'] ?? '');
        if (!in_array($reason, MOD_BLOCK_REASONS, true)) fail('bad_request', 422);
        mod_block_account($me, $x, $reason, trim(mb_substr(str_replace("\r", '', (string)(body_json()['note'] ?? '')), 0, 500)));
        send_json(['ok' => true]);

    case 'unblock':
        $x = target();
        mod_unblock_account($me, $x);
        send_json(['ok' => true]);

    case 'signout':
        $x = target();
        $st = db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?');
        $st->execute([$x['id']]);
        mod_audit($me, 'user_signout', (string)$x['email'], (string)$st->rowCount());
        send_json(['ok' => true, 'ended' => $st->rowCount()]);

    case 'verify':
        $x = target();
        if (empty($x['email_verified_at'])) {
            db()->prepare('UPDATE ' . t('users') . ' SET email_verified_at = ? WHERE id = ? AND email_verified_at IS NULL')->execute([now_utc(), $x['id']]);
            db()->prepare('DELETE FROM ' . t('email_tokens') . " WHERE user_id = ? AND purpose = 'verify'")->execute([$x['id']]); // its link is no longer needed
            mod_audit($me, 'user_verify', (string)$x['email']);
        }
        send_json(['ok' => true]);

    case 'resend':
        // the same email as at the sign-up (SavDrive, lib/mail.php): its link opens SavDrive, which confirms the account of the suite
        $x = target();
        if (!empty($x['email_verified_at'])) fail('verified', 409);
        if ($x['status'] !== 'active') fail('forbidden', 403);
        if (!mail_settings()) fail('no_mail', 503);
        $st = db()->prepare('SELECT MAX(created_at) FROM ' . t('email_tokens') . " WHERE user_id = ? AND purpose = 'verify'");
        $st->execute([$x['id']]);
        $last = secs($st->fetchColumn() ?: null);
        if ($last && $last > time() - 120) fail('too_soon', 429);
        $L = in_array($x['ui_lang'] ?? '', LANGS, true) ? $x['ui_lang'] : 'en';
        send_account_link($x, $L, 'verify');
        mod_audit($me, 'user_resend', (string)$x['email']);
        send_json(['ok' => true]);

    case 'quota':
        // the space of the whole suite (SavDrive keeps it, by email): bytes of its own, unlimited, or null = the default one
        $x = target();
        $email = mb_strtolower((string)$x['email']);
        $b = body_json();
        $q = !empty($b['unlimited']) ? UNLIMITED : ($b['quota'] ?? null);
        if ($q !== null) {
            $q = (int)$q;
            if ($q < 1048576 || ($q > MAX_QUOTA && $q !== UNLIMITED)) fail('bad_quota', 422);
            db()->prepare('INSERT INTO ' . t('quotas') . ' (email, quota, updated_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE quota = VALUES(quota), updated_at = VALUES(updated_at)')->execute([$email, $q, now_utc()]);
        } else db()->prepare('DELETE FROM ' . t('quotas') . ' WHERE email = ?')->execute([$email]);
        db()->prepare('UPDATE ' . t('users') . ' SET quota = NULL WHERE id = ?')->execute([$x['id']]);
        $now = email_quota($email) ?? default_quota();
        mod_audit($me, 'user_quota', (string)$x['email'], $q === null ? 'default' : (is_unlimited($q) ? 'unlimited' : (string)$q));
        send_json(['ok' => true, 'quota' => $now, 'unlimited' => is_unlimited($now), 'ownQuota' => $q !== null]);

    case 'activate':
        // as master.activate of SavDrive: activated (told by email) or not (signed out everywhere)
        $x = target();
        $on = !empty(body_json()['on']);
        if (is_master($x)) fail('forbidden', 403);
        if ((bool)$x['activated'] !== $on || $x['activated'] === null) {
            db()->prepare('UPDATE ' . t('users') . ' SET activated = ?, activated_at = ? WHERE id = ?')->execute([$on ? 1 : 0, $on ? now_utc() : null, $x['id']]);
            if (!$on) db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$x['id']]);
            elseif (!empty($x['email_verified_at']) && mail_settings()) {
                $L = in_array($x['ui_lang'], LANGS, true) ? $x['ui_lang'] : 'en';
                $M = mail_t($L);
                send_notice((string)$x['email'], (string)$x['name'], $L, $M['active_subject'], $M['active_title'],
                    [fill($M['hello'], ['name' => $x['name']]), fill($M['active_body'], ['quota' => human_bytes(user_quota($x))])], app_url(), $M['active_button']);
            }
            mod_audit($me, $on ? 'user_activate' : 'user_deactivate', (string)$x['email']);
        }
        send_json(['ok' => true]);

    case 'delete':
        $x = target();
        if (is_master($x) || $x['id'] === (int)$me['id']) fail('forbidden', 403); // a master is removed from credentials.php first
        if (mb_strtolower(trim((string)(body_json()['email'] ?? ''))) !== mb_strtolower((string)$x['email'])) fail('confirm', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$x['id']]);
        delete_user_storage($x['id']);
        mod_audit($me, 'user_delete', (string)$x['email'], (string)$x['name']);
        send_json(['ok' => true]);

    default:
        fail('not_found', 404);
}
