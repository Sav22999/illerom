<?php
/**
 * SavOffice — ONE account for all the apps of the suite. An account made in any app (email and password, or SavAccount)
 * is the account of every app; signing in or out in one app does it in all of them.
 *
 *   - The accounts are the tables of SavSchedules (its credentials.php, prefix "sch_"): users, auth_tokens (the sessions),
 *     email_tokens (links to confirm the address and to reset the password). Every app reads and writes them through t():
 *     t('users') is always these tables, whatever the prefix of the app (suite_table()).
 *   - One session cookie, SUITE_COOKIE, set on the path of every app (suite_paths()): HttpOnly, never on the rest of the site.
 *   - What belongs to one app stays in its own tables, with its own prefix (sd_documents, dr_nodes…), tied to the account by a
 *     foreign key on users.id: deleting the account deletes what it had in every app of the same database. The settings of
 *     an app live in its own table (sd_profiles, nb_profiles…), never in users.prefs, which SavSchedules and the apps that
 *     always shared its accounts use.
 *   - A few columns on the account belong to one app and are added by suite_install(): blocks by the admins (block_reason,
 *     block_note, blocked_at), the settings of SavPresentations (settings), the space and activation of SavDrive (quota,
 *     activated, activated_at), the favourite templates of SavNewsletters (fav_templates), the order of the apps chosen by the
 *     account (app_order: the grid of every app and SavOffice for Mac; suite_order_get()), the sections of the home of each
 *     app (home_layout: suite_home_get()).
 *   - The accounts may live in another database of the same server (SavNewsletters): the tables are then named with their
 *     database (`db`.`sch_users`), and the same MySQL user must be able to reach both.
 *
 * Once only (the suite was in testing, 2026-11): an app that still had accounts of its own drops all its tables the first
 * time it runs with this file (suite_reset_app()), and starts again on the shared accounts.
 */
declare(strict_types=1);

if (defined('SUITE_COOKIE')) return;

const SUITE_COOKIE = 'savoffice_auth';
const SUITE_APPS = ['savbooks', 'savcalendar', 'savcompresser', 'savcontacts', 'savconverter', 'savdiagrams', 'savdocuments', 'savdrive', 'savforms', 'savmail', 'savnewsletters',
    'savnotes', 'savpdfs', 'savphotos', 'savpodcasts', 'savpresentations', 'savreads', 'savschedules', 'savsplits', 'savspreadsheets', 'savtasks', 'savwhiteboard'];
const SUITE_TABLES = ['users', 'auth_tokens', 'email_tokens'];
/** Other places of the site that need to know who is signed in: the guide of SavOffice (its ratings and admin area), and the
 * apps still in experiment, which share the session before they join SUITE_APPS (SavAuthenticator). */
const SUITE_COOKIE_ALSO = ['savoffice/help', 'savauthenticator'];

/** Where the accounts are: the database and the prefix of SavSchedules. Null when SavSchedules has no credentials.php. */
function suite_accounts(): ?array
{
    static $c = false;
    if ($c !== false) return $c;
    $file = (getenv('SAVOFFICE_CREDENTIALS') ?: getenv('SAVSCHEDULES_CREDENTIALS')) ?: dirname(__DIR__) . '/savschedules/credentials.php';
    if (!is_file($file)) return $c = null;
    $read = static function (string $file): array {
        $localhost_db = $username_db = $password_db = $database_name = null;
        $table_prefix = 'sch_';
        require $file;
        return [(string)$database_name, (string)($table_prefix ?: 'sch_')];
    };
    [$db, $prefix] = $read($file);
    if (!preg_match('/^[A-Za-z0-9_]{1,20}$/', $prefix) || !preg_match('/^[A-Za-z0-9_$-]{1,64}$/', $db)) return $c = null;
    return $c = ['db' => $db, 'prefix' => $prefix];
}

/** An account table seen from an app whose own database is $appDb: `sch_users`, or `db`.`sch_users` in another database. */
function suite_table(string $name, string $appDb): string
{
    $a = suite_accounts();
    if (!$a) throw new RuntimeException('SavOffice: the accounts need savschedules/credentials.php');
    $t = '`' . $a['prefix'] . $name . '`';
    return $appDb !== '' && $a['db'] !== $appDb ? '`' . $a['db'] . '`.' . $t : $t;
}

/** [database or null for the current one, table] of a name made by suite_table() or t(), for information_schema. */
function suite_table_parts(string $quoted): array
{
    $parts = array_map(fn($x) => trim($x, '`'), explode('`.`', $quoted));
    return count($parts) === 2 ? [$parts[0], $parts[1]] : [null, $parts[0]];
}

/** The paths of the session cookie: every app of the suite, next to the one asking ("/savdocuments/", "/savtasks/"…), and the guide. */
function suite_paths(string $appBase): array
{
    $parent = rtrim(dirname(rtrim($appBase, '/')), '/');
    return array_map(fn($a) => $parent . '/' . $a . '/', array_merge(SUITE_APPS, SUITE_COOKIE_ALSO));
}

/** The cookie of the session on every app of the suite. */
function suite_set_cookie(string $value, int $expires, string $appBase, bool $secure): void
{
    foreach (suite_paths($appBase) as $path) setcookie(SUITE_COOKIE, $value, ['expires' => $expires, 'path' => $path, 'secure' => $secure, 'httponly' => true, 'samesite' => 'Lax']);
}

/**
 * The account tables, when no app made them yet (the same as SavSchedules makes them), and the columns some apps keep on
 * the account. Cheap when everything is there: one read of information_schema.
 */
function suite_install(PDO $pdo, string $appDb): void
{
    $a = suite_accounts();
    if (!$a) throw new RuntimeException('SavOffice: the accounts need savschedules/credentials.php');
    $p = $a['prefix'];
    $u = suite_table('users', $appDb);
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $pdo->exec("CREATE TABLE IF NOT EXISTS $u (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `name` VARCHAR(80) NOT NULL,
        `email` VARCHAR(190) NOT NULL,
        `email_verified_at` DATETIME NULL,
        `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
        `google_sub` VARCHAR(64) NULL,
        `ui_lang` VARCHAR(5) NOT NULL DEFAULT 'en',
        `prefs` TEXT NULL,
        `status` ENUM('active','disabled','blocked') NOT NULL DEFAULT 'active',
        `created_at` DATETIME NOT NULL,
        `last_login_at` DATETIME NULL,
        UNIQUE KEY `uq_email` (`email`),
        UNIQUE KEY `uq_google` (`google_sub`)
    ) $e");
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . suite_table('auth_tokens', $appDb) . " (
        `token_hash` CHAR(64) NOT NULL PRIMARY KEY,
        `user_id` INT UNSIGNED NOT NULL,
        `csrf_token` CHAR(48) NOT NULL,
        `created_at` DATETIME NOT NULL,
        `last_seen_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        KEY `ix_user` (`user_id`),
        CONSTRAINT `fk_{$p}tok_user` FOREIGN KEY (`user_id`) REFERENCES $u (`id`) ON DELETE CASCADE
    ) $e");
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . suite_table('email_tokens', $appDb) . " (
        `token_hash` CHAR(64) NOT NULL PRIMARY KEY,
        `user_id` INT UNSIGNED NOT NULL,
        `purpose` VARCHAR(10) NOT NULL DEFAULT 'verify',
        `created_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        KEY `ix_user` (`user_id`),
        CONSTRAINT `fk_{$p}etok_user` FOREIGN KEY (`user_id`) REFERENCES $u (`id`) ON DELETE CASCADE
    ) $e");
    // the columns of single apps, and the "blocked" status of SavPresentations
    [$db, $table] = suite_table_parts($u);
    $st = $pdo->prepare('SELECT column_name, column_type FROM information_schema.columns WHERE table_schema = COALESCE(?, DATABASE()) AND table_name = ?');
    $st->execute([$db, $table]);
    $have = [];
    foreach ($st->fetchAll(PDO::FETCH_NUM) as [$name, $type]) $have[strtolower($name)] = strtolower($type);
    $want = [
        'block_reason' => "VARCHAR(20) NOT NULL DEFAULT ''",
        'block_note' => "VARCHAR(500) NOT NULL DEFAULT ''",
        'blocked_at' => 'DATETIME NULL',
        'settings' => 'TEXT NULL',
        'activated' => 'TINYINT(1) NULL',
        'activated_at' => 'DATETIME NULL',
        'quota' => 'BIGINT UNSIGNED NULL',
        'fav_templates' => "VARCHAR(1000) NOT NULL DEFAULT '[]'",
        'app_order' => SUITE_ORDER_COLUMN,
        'home_layout' => SUITE_HOME_COLUMN,
    ];
    $add = [];
    foreach ($want as $name => $def) if (!isset($have[$name])) $add[] = "ADD COLUMN `$name` $def";
    if (isset($have['status']) && strpos($have['status'], "'blocked'") === false) $add[] = "MODIFY `status` ENUM('active','disabled','blocked') NOT NULL DEFAULT 'active'";
    if ($add) $pdo->exec("ALTER TABLE $u " . implode(', ', $add));
}

// ---------- the order of the apps

const SUITE_ORDER_COLUMN = "VARCHAR(400) NOT NULL DEFAULT ''";

/**
 * The order of the apps chosen by the account: the same in the grid of every app (../assets/savoffice/savoffice.js) and in
 * SavOffice for Mac (the Toolbox, the menus), where the apps not installed are skipped. A list of slugs of SUITE_APPS, kept
 * as text with commas in users.app_order; an app missing from it (a new app of the suite) goes after the others, in
 * alphabetical order. Empty: alphabetical. SavSchedules, the owner of the accounts, gives it (suite.order, suite.order.set).
 * The column is added the first time it is needed, whichever app made the accounts.
 */
function suite_order_clean($list): array
{
    if (!is_array($list)) return [];
    $out = [];
    foreach ($list as $x) if (is_string($x) && in_array($x, SUITE_APPS, true) && !in_array($x, $out, true)) $out[] = $x;
    return $out;
}

function suite_order_run(callable $q)
{
    try {
        return $q();
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) !== 1054) throw $e; // unknown column: the accounts were made before the order existed
        db()->exec('ALTER TABLE ' . t('users') . ' ADD COLUMN `app_order` ' . SUITE_ORDER_COLUMN);
        return $q();
    }
}

function suite_order_get(int $uid): array
{
    $v = suite_order_run(function () use ($uid) {
        $st = db()->prepare('SELECT app_order FROM ' . t('users') . ' WHERE id = ?');
        $st->execute([$uid]);
        return (string)$st->fetchColumn();
    });
    return suite_order_clean($v === '' ? [] : explode(',', $v));
}

function suite_order_set(int $uid, $list): array
{
    $list = suite_order_clean($list);
    suite_order_run(fn() => db()->prepare('UPDATE ' . t('users') . ' SET app_order = ? WHERE id = ?')->execute([implode(',', $list), $uid]));
    return $list;
}

// ---------- the sections of the home of each app

const SUITE_HOME_COLUMN = 'TEXT NULL';

/**
 * The sections of the home of each app chosen by the account (../assets/savoffice/savoffice.js, SavOffice.home): which are
 * pinned in the side menu and in which order. JSON in users.home_layout: {"savdrive": {"o": [ids in order], "h": [ids not
 * pinned], "s": [ids pinned that an app leaves out at first]}, …}; an app missing: its own sections. The ids are the app's,
 * not checked here beyond their shape. Read and written through suite.home and suite.home.set (savschedules/api, next to
 * suite.order); the column is added the first time it is needed, whichever app made the accounts.
 */
function suite_home_clean($all): array
{
    $ids = function ($l): array {
        if (!is_array($l)) return [];
        $out = [];
        foreach ($l as $x) if (is_string($x) && preg_match('/^[a-z0-9_-]{1,24}$/', $x) && !in_array($x, $out, true) && count($out) < 40) $out[] = $x;
        return $out;
    };
    $out = [];
    if (is_array($all)) foreach ($all as $app => $x) {
        if (is_string($app) && in_array($app, SUITE_APPS, true) && is_array($x)) $out[$app] = ['o' => $ids($x['o'] ?? []), 'h' => $ids($x['h'] ?? []), 's' => $ids($x['s'] ?? [])];
    }
    return $out;
}

function suite_home_run(callable $q)
{
    try {
        return $q();
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? 0) !== 1054) throw $e; // unknown column: the accounts were made before the home could be chosen
        db()->exec('ALTER TABLE ' . t('users') . ' ADD COLUMN `home_layout` ' . SUITE_HOME_COLUMN);
        return $q();
    }
}

function suite_home_get(int $uid): array
{
    $v = suite_home_run(function () use ($uid) {
        $st = db()->prepare('SELECT home_layout FROM ' . t('users') . ' WHERE id = ?');
        $st->execute([$uid]);
        return (string)$st->fetchColumn();
    });
    return suite_home_clean($v === '' ? [] : json_decode($v, true));
}

/** The choice of one app (null: back to its own sections); the other apps keep theirs. */
function suite_home_set(int $uid, string $app, $home): array
{
    if (!in_array($app, SUITE_APPS, true)) return suite_home_get($uid);
    $all = suite_home_get($uid);
    $one = is_array($home) ? (suite_home_clean([$app => $home])[$app] ?? null) : null;
    if ($one) $all[$app] = $one; else unset($all[$app]);
    $json = $all ? json_encode($all, JSON_UNESCAPED_SLASHES) : null;
    suite_home_run(fn() => db()->prepare('UPDATE ' . t('users') . ' SET home_layout = ? WHERE id = ?')->execute([$json, $uid]));
    return $all;
}

/**
 * Once only: an app that still has accounts of its own (its table "<prefix>users") drops ALL its tables, the accounts and
 * everything they had, so that it starts again on the shared accounts. True when it did.
 */
function suite_reset_app(PDO $pdo, string $prefix): bool
{
    $a = suite_accounts();
    if (!$a || $prefix === '' || $prefix === $a['prefix'] || !preg_match('/^[A-Za-z0-9_]{1,20}$/', $prefix)) return false;
    $like = $pdo->quote(addcslashes($prefix, '_%\\') . '%');
    if (!$pdo->query('SHOW TABLES LIKE ' . $pdo->quote(addcslashes($prefix, '_%\\') . 'users'))->fetchColumn()) return false;
    $tables = $pdo->query("SHOW TABLES LIKE $like")->fetchAll(PDO::FETCH_COLUMN);
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
    try {
        foreach ($tables as $t) if (strpos((string)$t, $prefix) === 0) $pdo->exec('DROP TABLE IF EXISTS `' . str_replace('`', '', (string)$t) . '`');
    } finally {
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
    }
    error_log("SavOffice: the tables $prefix* were dropped, the app now uses the accounts of the suite");
    return true;
}

/* ---------- an address that was never confirmed ----------
 *
 * Anyone can register an address they do not own: the account stays unconfirmed, with the password they chose. If the
 * real owner then confirmed it (registering in turn, or pressing the link of an email), the stranger's password and
 * sessions stayed valid on a confirmed account. So:
 *   - registering again an unconfirmed address gives the account to who registers NOW: their name and password replace
 *     the old ones and every session opened before ends (suite_register_again(), called by auth.register of each app);
 *   - an address registered more than once is contended: the password counts only for the browser that chose it. That
 *     browser gets a cookie (SUITE_REG_COOKIE) whose hash is kept on the account (users.reg_hash); if the link of the
 *     email is opened anywhere else, the address is confirmed and whoever opened it is signed in, but the account is
 *     left WITHOUT a password (one is set from the account settings or with "forgot password");
 *   - the first confirmation of an address ends the sessions opened before it (suite_first_verify(), auth.verify).
 * An address registered once keeps its password wherever the link is opened (the usual case: the link read on a phone).
 * They use db(), t(), app_base_path() and is_https() of the app that calls them.
 */
const SUITE_REG_COOKIE = 'savoffice_reg';

/** users.reg_hash, added the first time it is needed (the accounts may have been made before it existed). */
function suite_reg_query(string $sql, array $args): PDOStatement
{
    try {
        $st = db()->prepare($sql);
        $st->execute($args);
        return $st;
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S22') throw $e;
        db()->exec('ALTER TABLE ' . t('users') . ' ADD COLUMN `reg_hash` CHAR(64) NULL');
        $st = db()->prepare($sql);
        $st->execute($args);
        return $st;
    }
}

/** True when the account now has the name and password of this registration, and a new link has to be sent. */
function suite_register_again(array $row, string $name, string $password): bool
{
    if (!empty($row['email_verified_at'])) return false;
    $reg = bin2hex(random_bytes(32));
    $st = suite_reg_query('UPDATE ' . t('users') . ' SET name = ?, password_hash = ?, reg_hash = ? WHERE id = ? AND email_verified_at IS NULL',
        [$name, password_hash($password, PASSWORD_DEFAULT), hash('sha256', $reg), $row['id']]);
    if ($st->rowCount() !== 1) return false;
    db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$row['id']]);
    setcookie(SUITE_REG_COOKIE, $reg, ['expires' => time() + 8 * 86400, 'path' => app_base_path(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
    return true;
}

/** Called by auth.verify before the address is marked as confirmed: see above. Nothing for an address already confirmed. */
function suite_first_verify(int $uid): void
{
    $u = suite_reg_query('SELECT email_verified_at, reg_hash FROM ' . t('users') . ' WHERE id = ?', [$uid])->fetch();
    if (!$u || $u['email_verified_at'] !== null) return;
    db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$uid]);
    if ($u['reg_hash'] === null) return;
    $reg = $_COOKIE[SUITE_REG_COOKIE] ?? '';
    $mine = is_string($reg) && preg_match('/^[a-f0-9]{64}$/', $reg) && hash_equals((string)$u['reg_hash'], hash('sha256', $reg));
    db()->prepare('UPDATE ' . t('users') . ' SET reg_hash = NULL' . ($mine ? '' : ", password_hash = ''") . ' WHERE id = ?')->execute([$uid]);
    setcookie(SUITE_REG_COOKIE, '', ['expires' => time() - 3600, 'path' => app_base_path(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
}

/* ---------- SavOffice for Mac: signing in in the browser, the session back to the app ----------
 *
 * Passkeys (Touch ID, the iCloud Keychain) work only in the browsers Apple allows, not inside SavOffice for Mac. So the
 * app can sign in in the browser and get the session back:
 *   1. the app opens  <SavSchedules>/api/?r=auth.handoff&n=<nonce>  in the browser (the nonce: random, known only to it);
 *   2. signed in there already: a code for one use (SUITE_HANDOFF_MINUTES) is made and the page opens
 *      savoffice://signed-in?code=…&n=…  (the app); not signed in: off to SavAccount, and back here when it is done (a new
 *      account, or one to join to SavAccount, is confirmed on the way on a page of SavOffice: ../savoffice/signin.php);
 *   3. the app sends the code and its nonce to  auth.handoff.redeem  and gets a session of its own (its own cookie).
 * The session itself never travels: only the code, which works once, for minutes, with the nonce of who asked for it.
 * Called by the API of SavSchedules (the owner of the accounts): it uses its db(), t(), current_user(), body()…
 */
const SUITE_HANDOFF_COOKIE = 'savoffice_handoff';
const SUITE_HANDOFF_MINUTES = 3;

function suite_handoff_install(): void
{
    $a = suite_accounts();
    $p = $a ? $a['prefix'] : 'sch_';
    db()->exec('CREATE TABLE IF NOT EXISTS ' . t('handoffs') . " (
        `code_hash` CHAR(64) NOT NULL PRIMARY KEY,
        `user_id` INT UNSIGNED NOT NULL,
        `nonce` CHAR(64) NOT NULL,
        `created_at` DATETIME NOT NULL,
        `expires_at` DATETIME NOT NULL,
        KEY `ix_expires` (`expires_at`),
        CONSTRAINT `fk_{$p}hand_user` FOREIGN KEY (`user_id`) REFERENCES " . t('users') . ' (`id`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
    db()->exec('DELETE FROM ' . t('handoffs') . ' WHERE expires_at < UTC_TIMESTAMP()');
}

/** GET auth.handoff (in the browser). $savStart(): the address of SavAccount to sign in, coming back here. */
function suite_handoff(callable $savStart, bool $savEnabled): void
{
    $n = (string)($_GET['n'] ?? ($_COOKIE[SUITE_HANDOFF_COOKIE] ?? ''));
    if (!preg_match('/^[a-f0-9]{32,64}$/', $n)) suite_handoff_page('expired');
    $cookie = fn(string $v, int $exp) => setcookie(SUITE_HANDOFF_COOKIE, $v, ['expires' => $exp, 'path' => app_base_path(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
    $cookie($n, time() + 15 * 60); // remembered while SavAccount asks who you are
    $u = current_user();
    if ($u && $u['status'] === 'active' && !empty($u['email_verified_at'])) {
        suite_handoff_install();
        $code = bin2hex(random_bytes(32));
        db()->prepare('INSERT INTO ' . t('handoffs') . ' (code_hash, user_id, nonce, created_at, expires_at) VALUES (?,?,?,?,?)')
            ->execute([hash('sha256', $code), (int)$u['id'], $n, now_utc(), gmdate('Y-m-d H:i:s', time() + SUITE_HANDOFF_MINUTES * 60)]);
        $cookie('', time() - 3600);
        suite_handoff_page('ready', 'savoffice://signed-in?code=' . $code . '&n=' . $n);
    }
    $sav = (string)($_GET['sav'] ?? '');
    if ($sav === 'signup' || $sav === 'link') {
        // a new account, or one to join: the question is asked on a page of SavOffice (../savoffice/signin.php), never inside
        // one app (it used to open SavSchedules, as if the sign-in had led there); once answered it comes back here
        header('Cache-Control: no-store');
        header('Location: ' . rtrim(dirname(rtrim(app_base_path(), '/')), '/') . '/savoffice/signin.php?sav=' . $sav, true, 302);
        exit;
    }
    if ($sav !== '' && $sav !== 'in') suite_handoff_page($sav === 'cancelled' ? 'cancelled' : 'failed');
    if (!$savEnabled) suite_handoff_page('failed');
    header('Cache-Control: no-store');
    header('Location: ' . $savStart(), true, 302);
    exit;
}

/** POST auth.handoff.redeem {code, n} (from the app): a session of its own, once. */
function suite_handoff_redeem(): void
{
    if (too_many_attempts('handoff', 20, 15)) fail('rate_limited', 429);
    record_attempt('handoff');
    $b = body();
    $code = (string)($b['code'] ?? '');
    $n = (string)($b['n'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $code) || !preg_match('/^[a-f0-9]{32,64}$/', $n)) fail('expired', 410);
    suite_handoff_install();
    $st = db()->prepare('SELECT h.user_id, h.nonce, u.status FROM ' . t('handoffs') . ' h JOIN ' . t('users') . ' u ON u.id = h.user_id WHERE h.code_hash = ? AND h.expires_at > UTC_TIMESTAMP()');
    $st->execute([hash('sha256', $code)]);
    $row = $st->fetch();
    db()->prepare('DELETE FROM ' . t('handoffs') . ' WHERE code_hash = ?')->execute([hash('sha256', $code)]); // once, right or wrong
    if (!$row || !hash_equals((string)$row['nonce'], $n)) fail('expired', 410);
    if ($row['status'] !== 'active') fail('disabled', 403);
    $csrf = create_auth_session((int)$row['user_id']);
    send_json(['ok' => true, 'csrf' => $csrf]);
}

/** The page of the browser: open SavOffice, finish the sign-in in the app, or what went wrong. */
function suite_handoff_page(string $state, string $link = ''): void
{
    $it = stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0;
    $L = fn(string $i, string $e) => htmlspecialchars($it ? $i : $e, ENT_QUOTES, 'UTF-8');
    $retry = htmlspecialchars(app_base_path() . 'api/?r=auth.handoff', ENT_QUOTES, 'UTF-8');
    $href = htmlspecialchars($link, ENT_QUOTES, 'UTF-8');
    $texts = [
        'ready' => [$L('Accesso fatto', 'Signed in'), $L('Torna a SavOffice: sei dentro in tutte le app. Puoi chiudere questa scheda.', 'Go back to SavOffice: you are in every app. You can close this tab.'), $L('Apri SavOffice', 'Open SavOffice')],
        'cancelled' => [$L('Accesso annullato', 'Sign-in cancelled'), $L('Puoi riprovare quando vuoi.', 'You can try again whenever you like.'), ''],
        'expired' => [$L('Richiesta scaduta', 'Request expired'), $L('Torna a SavOffice e premi di nuovo «Accedi con SavAccount».', 'Go back to SavOffice and press “Sign in with SavAccount” again.'), ''],
        'failed' => [$L('Non è riuscito', 'It did not work'), $L('Riprova tra poco.', 'Try again in a moment.'), ''],
    ][$state] ?? [$L('Non è riuscito', 'It did not work'), '', ''];
    http_response_code($state === 'expired' ? 410 : 200);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    $go = $state === 'ready' ? '<meta http-equiv="refresh" content="0;url=' . $href . '">' : '';
    $main = $texts[2] !== '' ? '<a class="b" href="' . $href . '">' . $texts[2] . '</a>' : '';
    $again = in_array($state, ['cancelled', 'failed'], true) ? '<a class="b" href="' . $retry . '">' . $L('Riprova', 'Try again') . '</a>' : '';
    echo '<!doctype html><html lang="' . ($it ? 'it' : 'en') . '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' . $go
        . '<title>SavOffice</title><style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 -apple-system,system-ui,sans-serif;background:light-dark(#f6f4f9,#121016);color:light-dark(#1b1724,#ece8f3)}'
        . 'main{width:min(26rem,calc(100% - 2rem));padding:2rem;border-radius:20px;background:light-dark(#fff,#1b1820);box-shadow:0 18px 40px rgb(30 20 50/.12);text-align:center}'
        . 'img{width:56px;height:56px}h1{font-size:1.4rem;margin:.6rem 0 .3rem}p{margin:0 0 1.2rem;color:light-dark(#625b70,#a39cb0)}'
        . '.b{display:block;margin:.5rem 0 0;padding:.8rem 1rem;border-radius:12px;background:#6a3fe0;color:#fff;text-decoration:none;font-weight:600}.b.o{background:none;color:inherit;border:1px solid light-dark(#e2ddea,#2f2a37)}</style></head>'
        . '<body><main><img src="/savoffice/icons/favicon.svg" alt=""><h1>' . $texts[0] . '</h1><p>' . $texts[1] . '</p>' . $main . $again . '</main></body></html>';
    exit;
}
