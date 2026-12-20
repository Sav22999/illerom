<?php
/**
 * The API of the admin area of Illerom (/admin/api.php?r=…). JSON in and out; every route but signing in needs an
 * administrator (admin/lib.php), and every POST needs the header X-Illerom-Admin: 1 (a page of another site cannot send
 * it without asking first, and the cookie is SameSite=Strict anyway).
 *
 *   GET  me                        who is signed in, and whether the area is set up
 *   POST code     {email}          sends a code to an administrator (the answer is the same for any address)
 *   POST verify   {code}           signs in
 *   POST signout
 *   GET  sav.start                 goes to SavAccount (only when admin/credentials.php has its service)
 *   GET  sav.callback              where SavAccount comes back: signs in an administrator, then back to the page (?sav=…)
 *   GET  overview                  every project: accounts, new and active in 7 days, disabled, unconfirmed, its admins
 *   GET  people   ?q=&limit=       accounts of every project (whose email, name or username contains q), with the totals
 *   POST account  {project, id, action: disable|enable|signout}   in its own database; also in its log when it has one
 *   GET  log                       what administrators did: here and in the logs of the projects
 */

declare(strict_types=1);

require __DIR__ . '/lib.php';
$registry = (static fn() => require __DIR__ . '/projects.php')();
$catalogue = require ROOT . '/data/projects.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');

function out(array $data, int $code = 200): never
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $error, int $code = 400): never
{
    out(['ok' => false, 'error' => $error], $code);
}

function body(): array
{
    $b = json_decode((string)file_get_contents('php://input'), true);
    return is_array($b) ? $b : [];
}

function client_ip(): string
{
    return (string)($_SERVER['REMOTE_ADDR'] ?? '');
}

/** The administrator, or 401. */
function need_admin(): string
{
    $me = admin_current();
    if (!$me) fail('signed_out', 401);
    return $me;
}

/** `prefix` + name, checked and quoted. */
function tb(array $p, string $name): string
{
    return '`' . $p['prefix'] . $name . '`';
}

/** The columns of a table (empty when it is missing). */
function columns(PDO $pdo, string $table): array
{
    static $memo = [];
    if (isset($memo[$table])) return $memo[$table];
    try {
        return $memo[$table] = $pdo->query("SHOW COLUMNS FROM $table")->fetchAll(PDO::FETCH_COLUMN);
    } catch (Throwable) {
        return $memo[$table] = [];
    }
}

/** The projects with accounts, each with its database (null when it cannot be reached) and real prefix. */
function projects(array $registry): array
{
    $out = [];
    foreach ($registry as $slug => $p) {
        $c = project_db_settings($slug, $p['prefix']);
        project_db_problem('');
        $out[$slug] = $p + ['prefix_real' => $c['prefix'] ?? $p['prefix'], 'emails' => $c['admins'] ?? [], 'pdo' => $c ? project_pdo($slug, $p['prefix']) : null, 'configured' => (bool)$c];
        $out[$slug]['problem'] = $out[$slug]['pdo'] ? '' : project_db_problem();
        $out[$slug]['prefix'] = $out[$slug]['prefix_real'];
    }
    return $out;
}

/** Whether an account is an administrator of its project. */
function is_project_admin(array $p, array $u): bool
{
    $a = $p['admin'] ?? [];
    if (($a[0] ?? '') === 'emails') return in_array(mb_strtolower((string)$u['email']), $p['emails'], true);
    if (($a[0] ?? '') === 'role') return (int)($u['role'] ?? 0) >= (int)$a[1] || in_array(mb_strtolower((string)$u['email']), $p['emails'], true);
    return false;
}

function role_name(array $p, array $u, string $lang): string
{
    $name = '';
    foreach ($p['roles'] ?? [] as $min => $n) if ((int)($u['role'] ?? 0) >= $min) $name = $n[$lang === 'it' ? 0 : 1];
    if ($name === '' && is_project_admin($p, $u)) $name = 'Admin';
    return $name;
}

/** One account as the page shows it. */
function account_row(string $slug, array $p, array $u, string $lang): array
{
    return [
        'project' => $slug, 'id' => (int)$u['id'], 'email' => (string)$u['email'],
        'name' => (string)($u[$p['user']] ?? $u['name'] ?? ''), 'status' => (string)($u['status'] ?? 'active'),
        'verified' => !empty($u['email_verified_at']), 'created' => $u['created_at'] ?? null, 'lastLogin' => $u['last_login_at'] ?? null,
        'seen' => $u['seen'] ?? null, 'google' => !empty($u['google_sub']), 'savaccount' => !empty($u['sav_sub']),
        'role' => role_name($p, $u, $lang), 'admin' => is_project_admin($p, $u),
    ];
}

/** What the admin area did, one JSON line each (admin/.log.jsonl, blocked from the browser). */
function own_log(string $admin, string $project, int $id, string $email, string $action): void
{
    @file_put_contents(__DIR__ . '/.log.jsonl', json_encode(['at' => gmdate('Y-m-d H:i:s'), 'admin' => $admin, 'project' => $project,
            'user_id' => $id, 'email' => $email, 'action' => $action], JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
}

$r = (string)($_GET['r'] ?? '');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$lang = admin_lang();
if ($method === 'POST' && ($_SERVER['HTTP_X_ILLEROM_ADMIN'] ?? '') !== '1') fail('forbidden', 403);
if (!in_array($method, ['GET', 'POST'], true)) fail('method', 405);

switch ($r) {
    case 'me':
        out(['ok' => true, 'ready' => admin_ready(), 'email' => admin_current(), 'savaccount' => sav_enabled()]);

    case 'sav.start':
        if (!sav_enabled()) fail('not_ready', 503);
        if (admin_attempts('sav:' . client_ip(), 15) >= 20) fail('too_many', 429);
        admin_attempts('sav:' . client_ip(), 15, true);
        header('Cache-Control: no-store');
        header('Location: ' . sav_start($lang), true, 302);
        exit;

    case 'sav.callback':
        [$email, $result, $lang] = sav_enabled() ? sav_finish() : [null, 'failed', $lang];
        if ($email) {
            admin_sign_in($email);
            own_log($email, '', 0, '', 'signin.sav');
        }
        // back to the page with a link of this site: after a trip to another one the browser would not send the session
        // (SameSite=Strict) on a redirect, but it does on a page of the site that moves on by itself
        $to = '/admin/?sav=' . $result . '&lang=' . $lang;
        header('Content-Type: text/html; charset=utf-8');
        header('Referrer-Policy: no-referrer');
        header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
        echo '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=' . htmlspecialchars($to, ENT_QUOTES) . '"><title>Illerom</title><a href="' . htmlspecialchars($to, ENT_QUOTES) . '">Illerom · admin</a>';
        exit;

    case 'code':
        if ($method !== 'POST') fail('method', 405);
        if (!admin_ready()) fail('not_ready', 503);
        $email = mb_strtolower(trim((string)(body()['email'] ?? '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('email');
        if (admin_attempts('ip:' . client_ip(), 15) >= 10 || admin_attempts('mail:' . $email, 15) >= 3) fail('too_many', 429);
        admin_attempts('ip:' . client_ip(), 15, true);
        admin_attempts('mail:' . $email, 15, true);
        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $exp = time() + ADMIN_CODE_MINUTES * 60;
        // the same answer and the same cookie for any address: who is not in the list simply gets no email
        admin_cookie(ADMIN_COOKIE . '_code', admin_sign(['k' => 'code', 'email' => $email, 'h' => hash_hmac('sha256', $code, admin_config()['secret']), 'exp' => $exp]), $exp);
        if (in_array($email, admin_config()['admins'], true)) {
            // the SMTP client of the games, with the settings of the site (/.mail-config.php)
            function config_value(string $key, $default = null) { return $default; }
            function gk(string $key, $default = null) { return ['name' => 'Illerom', 'slug' => 'illerom-admin'][$key] ?? $default; }
            require ROOT . '/gamekit/mail.php';
            $it = $lang === 'it';
            $subject = ($it ? 'Il codice per l’area admin di Illerom: ' : 'Your code for the Illerom admin area: ') . $code;
            $text = ($it ? "Il codice per entrare nell’area admin di Illerom è $code. Vale " . ADMIN_CODE_MINUTES . " minuti.\n\nSe non l’hai chiesto tu, ignora questa email: senza il codice non entra nessuno."
                : "The code to enter the Illerom admin area is $code. It works for " . ADMIN_CODE_MINUTES . " minutes.\n\nIf you did not ask for it, ignore this email: nobody gets in without the code.");
            $html = '<!doctype html><html lang="' . $lang . '"><body style="margin:0;padding:32px 16px;background:#f4f1f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#2a1430">'
                . '<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border:1px solid #ddd4e4">'
                . '<p style="margin:0 0 6px;font-weight:800;font-size:18px">Illerom · Admin</p>'
                . '<p style="margin:0 0 18px;font-size:15px;line-height:1.5">' . ($it ? 'Il codice per entrare:' : 'Your code to enter:') . '</p>'
                . '<p style="margin:0 0 18px;font-size:34px;font-weight:800;letter-spacing:.18em">' . $code . '</p>'
                . '<p style="margin:0;font-size:13px;line-height:1.5;color:#6a5873">' . htmlspecialchars(explode("\n\n", $text)[1], ENT_QUOTES) . ' ' . ($it ? 'Vale ' : 'It works for ') . ADMIN_CODE_MINUTES . ($it ? ' minuti.' : ' minutes.') . '</p>'
                . '</div></body></html>';
            $sent = gk_send_mails([['to' => $email, 'name' => '', 'subject' => $subject, 'html' => $html, 'text' => $text]])[0] ?? ['ok' => false, 'error' => ''];
            if (!$sent['ok']) {
                error_log('[admin] code not sent: ' . $sent['error']);
                fail('mail', 502);
            }
        }
        out(['ok' => true, 'minutes' => ADMIN_CODE_MINUTES]);

    case 'verify':
        if ($method !== 'POST') fail('method', 405);
        if (admin_attempts('verify:' . client_ip(), 15) >= 10) fail('too_many', 429);
        admin_attempts('verify:' . client_ip(), 15, true);
        $c = admin_unsign((string)($_COOKIE[ADMIN_COOKIE . '_code'] ?? ''));
        $code = preg_replace('/\D/', '', (string)(body()['code'] ?? ''));
        if (!$c || ($c['k'] ?? '') !== 'code') fail('expired');
        if (strlen($code) !== 6 || !hash_equals((string)$c['h'], hash_hmac('sha256', $code, admin_config()['secret']))
            || !in_array((string)$c['email'], admin_config()['admins'], true)) fail('code');
        admin_cookie(ADMIN_COOKIE . '_code', '', time() - 3600);
        admin_sign_in((string)$c['email']);
        own_log((string)$c['email'], '', 0, '', 'signin');
        out(['ok' => true, 'email' => $c['email']]);

    case 'signout':
        if ($method !== 'POST') fail('method', 405);
        admin_sign_out();
        out(['ok' => true]);

    case 'overview':
        need_admin();
        $week = gmdate('Y-m-d H:i:s', time() - 7 * 86400);
        $words = (require ROOT . '/data/strings.php')[$lang];
        $list = [];
        foreach (projects($registry) as $slug => $p) {
            $info = $catalogue[$slug] ?? [];
            $row = ['slug' => $slug, 'name' => $info['name'] ?? $slug, 'accent' => $info['accent'] ?? '#8a2762', 'cat' => $info['cat'] ?? '',
                'kind' => $words['cat_one'][$info['cat'] ?? ''] ?? '', 'level' => $info['level'] ?? 0, 'levelName' => $words['levels'][$info['level'] ?? 0] ?? '',
                'open' => ($info['cat'] ?? '') === 'games' ? $words['play'] : $words['open'], 'url' => $info['url'] ?? "/$slug/", 'panel' => $p['panel'],
                'sections' => array_map(fn($x) => ['href' => $p['panel'] . $x[0], 'label' => $x[$lang === 'it' ? 1 : 2]], $p['sections']),
                'db' => $p['pdo'] ? 'up' : ($p['configured'] ? 'down' : 'missing'), 'problem' => $p['problem'], 'stats' => null, 'admins' => []];
            if ($pdo = $p['pdo']) {
                try {
                    $u = tb($p, 'users');
                    $cols = columns($pdo, $u);
                    $n = fn(string $sql, array $a = []) => (int)(($s = $pdo->prepare($sql)) && $s->execute($a) ? $s->fetchColumn() : 0);
                    $row['stats'] = [
                        'accounts' => $n("SELECT COUNT(*) FROM $u"),
                        'new7' => $n("SELECT COUNT(*) FROM $u WHERE created_at >= ?", [$week]),
                        'active7' => columns($pdo, tb($p, 'auth_tokens')) ? $n('SELECT COUNT(DISTINCT user_id) FROM ' . tb($p, 'auth_tokens') . ' WHERE last_seen_at >= ?', [$week]) : null,
                        'disabled' => in_array('status', $cols, true) ? $n("SELECT COUNT(*) FROM $u WHERE status <> 'active'") : 0,
                        'unverified' => in_array('email_verified_at', $cols, true) ? $n("SELECT COUNT(*) FROM $u WHERE email_verified_at IS NULL") : 0,
                    ];
                    $a = $p['admin'];
                    $who = [];
                    if (($a[0] ?? '') === 'role' && in_array('role', $cols, true)) {
                        $s = $pdo->prepare("SELECT * FROM $u WHERE role >= ? ORDER BY role DESC, id LIMIT 20");
                        $s->execute([(int)$a[1]]);
                        $who = $s->fetchAll();
                    }
                    if ($p['emails']) {
                        $in = implode(',', array_fill(0, count($p['emails']), '?'));
                        $s = $pdo->prepare("SELECT * FROM $u WHERE LOWER(email) IN ($in)");
                        $s->execute($p['emails']);
                        foreach ($s->fetchAll() as $x) if (!in_array($x['id'], array_column($who, 'id'))) $who[] = $x;
                    }
                    $row['admins'] = array_map(fn($x) => account_row($slug, $p, $x, $lang), $who);
                    // an address in the list that has no account yet is an administrator only after signing up
                    foreach ($p['emails'] as $e) if (!in_array($e, array_map('mb_strtolower', array_column($who, 'email')), true)) $row['admins'][] = ['email' => $e, 'missing' => true, 'role' => 'Admin'];
                } catch (Throwable $e) {
                    error_log("[admin] overview $slug: " . $e->getMessage());
                    $row['db'] = 'error';
                    $row['problem'] = $e instanceof PDOException ? (string)($e->errorInfo[0] ?? $e->getCode()) : get_class($e);
                }
            }
            $list[] = $row;
        }
        out(['ok' => true, 'projects' => $list]);

    case 'people':
        need_admin();
        // without q, everybody (the most recent accounts of each project first); with q, who matches. The totals count
        // every match, also beyond what is sent: people by address, across the projects, and their accounts.
        $q = mb_substr(trim((string)($_GET['q'] ?? '')), 0, 100);
        $limit = max(20, min(1000, (int)($_GET['limit'] ?? 200)));
        $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q) . '%';
        $rows = $errors = $emails = [];
        $accounts = 0;
        $more = false;
        foreach (projects($registry) as $slug => $p) {
            if (!$p['pdo']) {
                if ($p['configured']) $errors[] = $slug;
                continue;
            }
            try {
                $u = tb($p, 'users');
                $cols = columns($pdo = $p['pdo'], $u);
                $where = ['email LIKE ?'];
                foreach (array_unique(['name', $p['user']]) as $c) if (in_array($c, $cols, true)) $where[] = "`$c` LIKE ?";
                $cond = $q === '' ? '1 = 1' : '(' . implode(' OR ', $where) . ')';
                $args = $q === '' ? [] : array_fill(0, count($where), $like);
                $s = $pdo->prepare("SELECT LOWER(email) FROM $u WHERE $cond");
                $s->execute($args);
                $all = $s->fetchAll(PDO::FETCH_COLUMN);
                $accounts += count($all);
                foreach ($all as $e) $emails[$e] = true;
                if (count($all) > $limit) $more = true;
                $seen = columns($pdo, tb($p, 'auth_tokens')) ? ', (SELECT MAX(last_seen_at) FROM ' . tb($p, 'auth_tokens') . " t WHERE t.user_id = $u.id) AS seen" : '';
                $s = $pdo->prepare("SELECT $u.*$seen FROM $u WHERE $cond ORDER BY id DESC LIMIT $limit");
                $s->execute($args);
                foreach ($s->fetchAll() as $x) $rows[] = account_row($slug, $p, $x, $lang);
            } catch (Throwable $e) {
                error_log("[admin] people $slug: " . $e->getMessage());
                $errors[] = $slug;
            }
        }
        out(['ok' => true, 'people' => $rows, 'total' => ['people' => count($emails), 'accounts' => $accounts], 'more' => $more, 'errors' => $errors]);

    case 'account':
        $me = need_admin();
        if ($method !== 'POST') fail('method', 405);
        $b = body();
        $slug = (string)($b['project'] ?? '');
        $action = (string)($b['action'] ?? '');
        $all = projects($registry);
        $p = $all[$slug] ?? fail('project', 404);
        if (!in_array($action, ['disable', 'enable', 'signout'], true)) fail('action');
        $pdo = $p['pdo'] ?? fail('db', 503);
        $u = tb($p, 'users');
        $s = $pdo->prepare("SELECT * FROM $u WHERE id = ?");
        $s->execute([(int)($b['id'] ?? 0)]);
        $x = $s->fetch() ?: fail('not_found', 404);
        // an administrator of the project is managed in its own panel (and there may be rules, like the one master)
        if ($action === 'disable' && is_project_admin($p, $x)) fail('is_admin', 409);
        $tokens = columns($pdo, tb($p, 'auth_tokens')) ? tb($p, 'auth_tokens') : null;
        $pdo->beginTransaction();
        if ($action !== 'signout') $pdo->prepare("UPDATE $u SET status = ? WHERE id = ?")->execute([$action === 'disable' ? 'disabled' : 'active', $x['id']]);
        if ($action !== 'enable' && $tokens) $pdo->prepare("DELETE FROM $tokens WHERE user_id = ?")->execute([$x['id']]);
        // the log of the project, when it has the usual one: without an admin of its own (admin_id NULL), with who it was
        if (($p['log'][0] ?? '') === 'admin_log') {
            try {
                $pdo->prepare('INSERT INTO ' . tb($p, 'admin_log') . ' (admin_id, user_id, action, detail, created_at) VALUES (NULL, ?, ?, ?, UTC_TIMESTAMP())')
                    ->execute([$x['id'], $action === 'signout' ? 'sessions' : 'status', json_encode(['by' => $me, 'via' => 'illerom-admin', 'status' => $action === 'signout' ? null : ($action === 'disable' ? 'disabled' : 'active')])]);
            } catch (Throwable $e) {
                error_log("[admin] log $slug: " . $e->getMessage()); // admin_id NOT NULL there: our own log is enough
            }
        }
        $pdo->commit();
        own_log($me, $slug, (int)$x['id'], (string)$x['email'], $action);
        $s->execute([$x['id']]);
        out(['ok' => true, 'account' => account_row($slug, $p, $s->fetch(), $lang)]);

    case 'log':
        need_admin();
        $items = [];
        $f = __DIR__ . '/.log.jsonl';
        if (is_file($f)) foreach (array_slice(file($f, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES), -150) as $l) {
            $d = json_decode($l, true);
            if (is_array($d)) $items[] = ['at' => $d['at'], 'where' => 'illerom', 'project' => $d['project'], 'admin' => $d['admin'], 'target' => $d['email'], 'action' => $d['action'], 'detail' => ''];
        }
        foreach (projects($registry) as $slug => $p) {
            if (!$p['pdo'] || !($p['log'][0] ?? '')) continue;
            $u = tb($p, 'users');
            try {
                $name = in_array($p['user'], columns($p['pdo'], $u), true) ? $p['user'] : 'name';
                $sql = $p['log'][0] === 'audit'
                    ? 'SELECT l.created_at AS at, a.`' . $name . '` AS admin, CONCAT(l.target_type, " ", l.target_id) AS target, l.action, l.detail FROM ' . tb($p, 'audit') . " l LEFT JOIN $u a ON a.id = l.user_id ORDER BY l.id DESC LIMIT 40"
                    : 'SELECT l.created_at AS at, a.`' . $name . '` AS admin, t.`' . $name . '` AS target, l.action, l.detail FROM ' . tb($p, 'admin_log') . " l LEFT JOIN $u a ON a.id = l.admin_id LEFT JOIN $u t ON t.id = l.user_id ORDER BY l.id DESC LIMIT 40";
                foreach ($p['pdo']->query($sql) as $x) {
                    $d = json_decode((string)$x['detail'], true);
                    if (is_array($d) && ($d['via'] ?? '') === 'illerom-admin') continue; // already in our own log
                    $items[] = ['at' => $x['at'], 'where' => 'project', 'project' => $slug, 'admin' => (string)($x['admin'] ?? ''), 'target' => (string)($x['target'] ?? ''),
                        'action' => (string)$x['action'], 'detail' => mb_substr((string)$x['detail'], 0, 160)];
                }
            } catch (Throwable $e) {
                error_log("[admin] log $slug: " . $e->getMessage());
            }
        }
        usort($items, fn($a, $b) => strcmp((string)$b['at'], (string)$a['at']));
        out(['ok' => true, 'items' => array_slice($items, 0, 200)]);

    default:
        fail('route', 404);
}
