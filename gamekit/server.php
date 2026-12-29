<?php
/**
 * GameKit — accounts and progress of the games (Chess, Sudoku, Prism Mine, LetterHop, Sea Battle, DiscHop,
 * FaceGuess, Jigsaw). One copy of the code, but every game keeps its own accounts: its own tables (prefix of kit.json), its
 * own cookie and, if wanted, its own database.
 *
 * A game calls it from <game>/api/account.php:   gamekit_run(dirname(__DIR__));
 * and its api/index.php hands over every request that has ?r=…  (the rooms keep using ?action=…).
 *
 * Settings of a game: <game>/credentials.php (see gamekit/credentials-sample.php; git-ignored, blocked from the
 * browser), or the file named by its environment variable (kit.json: env). The accounts of all the games are in the
 * same database (on illerom.eu the second one), each game with its own prefix. Without the file the game works as before
 * and the accounts are hidden.
 *
 * The game itself runs on the device. The server keeps the account and one row for each finished game, and it is
 * the server that decides what a game is worth: experience and coins are worked out here from the result (the same
 * rules as kit.js, which shows them at once), never taken from the device.
 *
 * Compatible with PHP 7.4+ and MySQL 5.7+ / MariaDB 10.3+. Errors are codes: the app translates them.
 */

declare(strict_types=1);

const GK_SCHEMA = 5;
const GK_MAX_FRIENDS = 200;
const GK_VERIFY_HOURS = 48;
const GK_RESET_MINUTES = 60;
const GK_ONLINE_PER_OPPONENT = 10; // rewarded games a day against the same player
const GK_WELCOME_COINS = 60; // the gift a new account starts with
const GK_MIN_WIN_SECONDS = 15; // the shortest believable win (and the shortest believable Survival round)
/** Rewarded games a UTC day, by mode: generous for real players, a ceiling for scripts. */
const GK_DAY_CAP = ['training' => 150, 'survival' => 40, 'online' => 120];

require_once __DIR__ . '/rules.php';

// ---------------------------------------------------------------- settings

function gk(string $key, $default = null)
{
    return $GLOBALS['gamekit'][$key] ?? $default;
}

/** kit.json of the game: slug (the id its data is saved under, not always its folder), name, prefix, env, par, tips, daily, lessons; was: the folder it had before. */
function gk_load(string $dir): array
{
    $kit = json_decode((string)@file_get_contents($dir . '/kit.json'), true);
    if (!is_array($kit) || empty($kit['slug'])) throw new RuntimeException('kit.json missing');
    return $kit + ['name' => $kit['slug'], 'prefix' => $kit['slug'] . '_', 'env' => '', 'par' => [], 'tips' => [], 'daily' => true, 'lessons' => 0, 'dir' => $dir];
}

function credentials(): ?array
{
    static $cfg = false;
    if ($cfg !== false) return $cfg;
    $dir = (string)gk('dir');
    $localhost_db = $username_db = $password_db = $database_name = null;
    $table_prefix = (string)gk('prefix');
    $debug = false;
    $google_client_id = $savaccount_client_id = $savaccount_client_secret = '';
    $mail_config = null;
    $admin_emails = [];
    $env = gk('env') ? getenv((string)gk('env')) : '';
    $file = $env ?: $dir . '/credentials.php';
    if (is_file($file)) require $file;
    if (!$localhost_db || !$username_db || !$database_name) return $cfg = null;
    return $cfg = [
        'host' => (string)$localhost_db, 'user' => (string)$username_db, 'pass' => (string)$password_db, 'name' => (string)$database_name,
        'prefix' => (string)($table_prefix ?: gk('prefix')), 'debug' => (bool)$debug,
        'google_client_id' => trim((string)$google_client_id),
        'savaccount_client_id' => trim((string)$savaccount_client_id), 'savaccount_client_secret' => trim((string)$savaccount_client_secret),
        'mail' => is_array($mail_config) ? $mail_config : ($mail_config === false ? false : null),
        'admin_emails' => is_array($admin_emails) ? $admin_emails : [(string)$admin_emails],
    ];
}

function config_value(string $key, $default = null)
{
    $c = credentials();
    return $c[$key] ?? $default;
}

/** Table name with prefix, already quoted: t('users') -> `sudoku_users`. */
function t(string $name): string
{
    $prefix = (string)config_value('prefix', gk('prefix'));
    if (!preg_match('/^[A-Za-z0-9_]{1,20}$/', $prefix)) throw new RuntimeException('Invalid table prefix');
    return '`' . $prefix . $name . '`';
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = credentials();
        if (!$c) throw new RuntimeException('not_installed');
        $host = $c['host'];
        $port = 3306;
        if (preg_match('/^(.+):(\d+)$/', $host, $m)) {
            $host = $m[1];
            $port = (int)$m[2];
        }
        $pdo = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $c['name']), $c['user'], $c['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_TIMEOUT => 10,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
        gk_schema($pdo);
    }
    return $pdo;
}

function q(string $sql, array $args = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}

function now_utc(): string
{
    return gmdate('Y-m-d H:i:s');
}

function is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') return true;
    if (($_SERVER['SERVER_PORT'] ?? '') === '443') return true;
    return strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
}

/** The address the request really came from: forwarded headers are never trusted, anyone can write them. */
function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
}

/** Folder of the game (e.g. "/sudoku/"), used as the cookie path. A game that was renamed still answers at its old folder to the apps installed before. */
function app_base_path(): string
{
    $was = '/' . gk('was', '') . '/';
    if ($was !== '//' && str_starts_with((string)($_SERVER['REQUEST_URI'] ?? ''), $was)) return $was;
    $dir = dirname(str_replace('\\', '/', (string)($_SERVER['SCRIPT_NAME'] ?? '/')));
    if (basename($dir) === 'api') $dir = dirname($dir);
    $dir = rtrim($dir, '/');
    return $dir === '' ? '/' : $dir . '/';
}

/**
 * The address of the game, for the links of the emails and the return from SavAccount. The Host header is written by
 * whoever sends the request: only the site's own host (or a local copy) is taken from it, anything else becomes the
 * site, so a link can never point to someone else's server.
 */
function app_url(): string
{
    $host = strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
    $ok = preg_match('/^(www\.)?illerom\.eu$/', $host) || preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/', $host);
    return $ok ? (is_https() ? 'https://' : 'http://') . $host . app_base_path() : 'https://www.illerom.eu' . app_base_path();
}

// ---------------------------------------------------------------- JSON

function send_json($data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $errorCode, int $code = 400): void
{
    send_json(['ok' => false, 'error' => $errorCode], $code);
}

function body(): array
{
    static $b = null;
    if ($b !== null) return $b;
    $raw = file_get_contents('php://input', false, null, 0, 600000);
    if ($raw === '' || $raw === false) return $b = [];
    $d = json_decode($raw, true);
    if (!is_array($d)) fail('bad_request', 400);
    return $b = $d;
}

/** Trimmed string from the request, without control characters, cut at $max characters. */
function s(array $src, string $key, int $max = 255): string
{
    $v = $src[$key] ?? '';
    if (!is_string($v) && !is_numeric($v)) $v = '';
    $v = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string)$v) ?? '');
    return mb_substr($v, 0, $max);
}

function only(string $method): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $method) fail('bad_request', 405);
}

// ---------------------------------------------------------------- tables

/** The tables of a game: this one, or ($prefix) another game in the same database (admin-api.php, test accounts). */
function gk_schema(PDO $pdo, ?string $prefix = null): void
{
    $p = $prefix ?? (string)config_value('prefix', gk('prefix'));
    if (!preg_match('/^[A-Za-z0-9_]{1,20}$/', $p)) throw new RuntimeException('Invalid table prefix');
    try {
        $v = (int)$pdo->query("SELECT v FROM `{$p}meta` WHERE k = 'schema_version'")->fetchColumn();
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S02') throw $e;
        $v = 0;
    }
    if ($v >= GK_SCHEMA) return;
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $user = "CONSTRAINT `fk_{$p}%s` FOREIGN KEY (`%s`) REFERENCES `{$p}users` (`id`) ON DELETE CASCADE";
    foreach ([
        "CREATE TABLE IF NOT EXISTS `{$p}meta` (`k` VARCHAR(40) NOT NULL PRIMARY KEY, `v` VARCHAR(255) NOT NULL) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}users` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `name` VARCHAR(80) NOT NULL,
            `username` VARCHAR(20) NULL,
            `avatar` VARCHAR(60) NULL,
            `email` VARCHAR(190) NOT NULL,
            `email_verified_at` DATETIME NULL,
            `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
            `google_sub` VARCHAR(64) NULL,
            `role` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `status` ENUM('active','disabled') NOT NULL DEFAULT 'active',
            `xp` INT UNSIGNED NOT NULL DEFAULT 0,
            `coins_in` INT UNSIGNED NOT NULL DEFAULT 0,
            `coins_out` INT UNSIGNED NOT NULL DEFAULT 0,
            `max_level` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `survival_best` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `games` INT UNSIGNED NOT NULL DEFAULT 0,
            `wins` INT UNSIGNED NOT NULL DEFAULT 0,
            `flawless` INT UNSIGNED NOT NULL DEFAULT 0,
            `rival_wins` INT UNSIGNED NOT NULL DEFAULT 0,
            `daily_total` INT UNSIGNED NOT NULL DEFAULT 0,
            `daily_streak` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `daily_best` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `daily_last` DATE NULL,
            `created_at` DATETIME NOT NULL,
            `last_login_at` DATETIME NULL,
            UNIQUE KEY `uq_email` (`email`), UNIQUE KEY `uq_username` (`username`), UNIQUE KEY `uq_google` (`google_sub`)
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}auth_tokens` (
            `token_hash` CHAR(64) NOT NULL PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `csrf_token` CHAR(48) NOT NULL,
            `created_at` DATETIME NOT NULL,
            `last_seen_at` DATETIME NOT NULL,
            `expires_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`), " . sprintf($user, 'tok_user', 'user_id') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}attempts` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `kind` VARCHAR(20) NOT NULL, `ip` VARCHAR(45) NOT NULL, `created_at` DATETIME NOT NULL,
            KEY `ix_kind_ip` (`kind`, `ip`, `created_at`)
        ) $e",
        // Single-use links: confirming an email address, choosing a new password. Only their hash is kept
        "CREATE TABLE IF NOT EXISTS `{$p}email_tokens` (
            `token_hash` CHAR(64) NOT NULL PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `kind` VARCHAR(8) NOT NULL DEFAULT 'verify',
            `name` VARCHAR(80) NULL COMMENT 'verify: the name of the registration this link belongs to',
            `username` VARCHAR(20) NULL COMMENT 'verify: its username',
            `password_hash` VARCHAR(255) NULL COMMENT 'verify: its password, given to the account by who opens the link',
            `created_at` DATETIME NOT NULL, `expires_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`), " . sprintf($user, 'etok_user', 'user_id') . "
        ) $e",
        // One row per finished game. `uid` is made by the device: sending the same game twice changes nothing
        "CREATE TABLE IF NOT EXISTS `{$p}results` (
            `user_id` INT UNSIGNED NOT NULL,
            `uid` CHAR(16) CHARACTER SET ascii NOT NULL,
            `mode` VARCHAR(10) NOT NULL,
            `level` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `tier` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `outcome` ENUM('win','loss','draw') NOT NULL,
            `stars` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `score` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `seconds` INT UNSIGNED NOT NULL DEFAULT 0,
            `hints` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `mistakes` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `xp` INT UNSIGNED NOT NULL DEFAULT 0,
            `coins` INT UNSIGNED NOT NULL DEFAULT 0,
            `opp_id` INT UNSIGNED NULL,
            `day` DATE NOT NULL,
            `played_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `uid`), KEY `ix_user_played` (`user_id`, `played_at`), KEY `ix_daily` (`mode`, `day`), KEY `ix_opp` (`user_id`, `opp_id`),
            " . sprintf($user, 'res_user', 'user_id') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}levels` (
            `user_id` INT UNSIGNED NOT NULL, `level` SMALLINT UNSIGNED NOT NULL,
            `stars` TINYINT UNSIGNED NOT NULL, `seconds` INT UNSIGNED NOT NULL,
            PRIMARY KEY (`user_id`, `level`), " . sprintf($user, 'lvl_user', 'user_id') . "
        ) $e",
        // Coins spent: a tip, something of the shop
        "CREATE TABLE IF NOT EXISTS `{$p}spends` (
            `user_id` INT UNSIGNED NOT NULL,
            `uid` CHAR(16) CHARACTER SET ascii NOT NULL,
            `kind` VARCHAR(6) NOT NULL, `ref` VARCHAR(30) NOT NULL, `coins` INT UNSIGNED NOT NULL,
            `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `uid`), KEY `ix_item` (`user_id`, `kind`, `ref`), " . sprintf($user, 'sp_user', 'user_id') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}badges` (
            `user_id` INT UNSIGNED NOT NULL, `badge` VARCHAR(20) NOT NULL, `earned_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `badge`), " . sprintf($user, 'bdg_user', 'user_id') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}lessons` (
            `user_id` INT UNSIGNED NOT NULL, `lesson` SMALLINT UNSIGNED NOT NULL, `done_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `lesson`), " . sprintf($user, 'les_user', 'user_id') . "
        ) $e",
        // One row for each friend added: it goes one way, and only the username is ever shown
        "CREATE TABLE IF NOT EXISTS `{$p}friends` (
            `user_id` INT UNSIGNED NOT NULL, `friend_id` INT UNSIGNED NOT NULL, `created_at` DATETIME NOT NULL,
            PRIMARY KEY (`user_id`, `friend_id`), KEY `ix_friend` (`friend_id`),
            " . sprintf($user, 'fr_user', 'user_id') . ", " . sprintf($user, 'fr_friend', 'friend_id') . "
        ) $e",
        // A friend invited to a room
        "CREATE TABLE IF NOT EXISTS `{$p}invites` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `from_id` INT UNSIGNED NOT NULL, `to_id` INT UNSIGNED NOT NULL,
            `room` VARCHAR(12) CHARACTER SET ascii NOT NULL, `created_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_once` (`from_id`, `to_id`, `room`), KEY `ix_to` (`to_id`, `created_at`),
            " . sprintf($user, 'inv_from', 'from_id') . ", " . sprintf($user, 'inv_to', 'to_id') . "
        ) $e",
        // Who, among the signed-in players, is sitting in a room: so each one can see the username of the other
        // What the administrators did (admin.php): kept when the account they changed is deleted
        "CREATE TABLE IF NOT EXISTS `{$p}admin_log` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `admin_id` INT UNSIGNED NULL, `user_id` INT UNSIGNED NULL,
            `action` VARCHAR(20) NOT NULL, `detail` VARCHAR(500) NOT NULL DEFAULT '{}', `created_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`), KEY `ix_created` (`created_at`),
            CONSTRAINT `fk_{$p}log_admin` FOREIGN KEY (`admin_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL,
            CONSTRAINT `fk_{$p}log_user` FOREIGN KEY (`user_id`) REFERENCES `{$p}users` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}presence` (
            `room` VARCHAR(12) CHARACTER SET ascii NOT NULL, `user_id` INT UNSIGNED NOT NULL, `seen_at` DATETIME NOT NULL,
            PRIMARY KEY (`room`, `user_id`), KEY `ix_seen` (`seen_at`), " . sprintf($user, 'pre_user', 'user_id') . "
        ) $e",
        // Who plays without an account: only totals by day, nothing about the single player or device (see gk_count_guests)
        "CREATE TABLE IF NOT EXISTS `{$p}guest_games` (
            `day` DATE NOT NULL, `via` VARCHAR(3) CHARACTER SET ascii NOT NULL, `mode` VARCHAR(10) CHARACTER SET ascii NOT NULL,
            `games` INT UNSIGNED NOT NULL DEFAULT 0, `wins` INT UNSIGNED NOT NULL DEFAULT 0, `seconds` INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (`day`, `via`, `mode`)
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}guest_devices` (
            `day` DATE NOT NULL, `via` VARCHAR(3) CHARACTER SET ascii NOT NULL,
            `gap` TINYINT UNSIGNED NOT NULL COMMENT 'days since the device had last played (0 = first time, 14 = 14 or more)',
            `devices` INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (`day`, `via`, `gap`)
        ) $e",
    ] as $sql) $pdo->exec($sql);
    // 2: the name and password of the registration travel with its link
    $cols = $pdo->query("SHOW COLUMNS FROM `{$p}email_tokens`")->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('password_hash', $cols, true)) $pdo->exec("ALTER TABLE `{$p}email_tokens` ADD COLUMN `name` VARCHAR(80) NULL AFTER `kind`, ADD COLUMN `password_hash` VARCHAR(255) NULL AFTER `name`");
    if (!in_array('username', $cols, true)) $pdo->exec("ALTER TABLE `{$p}email_tokens` ADD COLUMN `username` VARCHAR(20) NULL AFTER `name`");
    // 5: the app or the site, for accounts and games; games already counted as a guest's
    foreach (['users' => ['web_at' => 'DATETIME NULL', 'app_at' => 'DATETIME NULL'],
                 'results' => ['via' => 'VARCHAR(3) CHARACTER SET ascii NULL', 'guest' => 'TINYINT UNSIGNED NOT NULL DEFAULT 0']] as $table => $columns) {
        $cols = $pdo->query("SHOW COLUMNS FROM `{$p}$table`")->fetchAll(PDO::FETCH_COLUMN);
        foreach ($columns as $col => $type) {
            if (in_array($col, $cols, true)) continue;
            try {
                $pdo->exec("ALTER TABLE `{$p}$table` ADD COLUMN `$col` $type");
            } catch (PDOException $x) {
                if ((int)($x->errorInfo[1] ?? 0) !== 1060) throw $x; // another request has just added it
            }
        }
    }
    $pdo->prepare("INSERT INTO `{$p}meta` (k, v) VALUES ('schema_version', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)")->execute([(string)GK_SCHEMA]);
}

// ---------------------------------------------------------------- sessions (HttpOnly cookie, only the SHA-256 of the token is kept)

function auth_cookie(): string
{
    return preg_replace('/[^a-z0-9]/', '', (string)gk('slug')) . '_auth';
}

function set_auth_cookie(string $value, int $expires): void
{
    setcookie(auth_cookie(), $value, ['expires' => $expires, 'path' => app_base_path(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
}

function create_auth_session(int $userId): string
{
    $token = bin2hex(random_bytes(32));
    $csrf = bin2hex(random_bytes(24));
    $expires = time() + 60 * 60 * 24 * 60;
    q('DELETE FROM ' . t('auth_tokens') . ' WHERE expires_at < UTC_TIMESTAMP()');
    q('INSERT INTO ' . t('auth_tokens') . ' (token_hash, user_id, csrf_token, created_at, last_seen_at, expires_at) VALUES (?,?,?,?,?,?)',
        [hash('sha256', $token), $userId, $csrf, now_utc(), now_utc(), gmdate('Y-m-d H:i:s', $expires)]);
    set_auth_cookie($token, $expires);
    return $csrf;
}

function destroy_auth_session(): void
{
    $token = $_COOKIE[auth_cookie()] ?? '';
    if (is_string($token) && $token !== '') q('DELETE FROM ' . t('auth_tokens') . ' WHERE token_hash = ?', [hash('sha256', $token)]);
    set_auth_cookie('', time() - 3600);
}

function current_user(): ?array
{
    static $cached = false;
    if ($cached !== false) return $cached;
    $token = $_COOKIE[auth_cookie()] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) return $cached = null;
    $u = q('SELECT u.*, a.csrf_token, a.last_seen_at AS token_seen, a.token_hash FROM ' . t('auth_tokens') . ' a
        JOIN ' . t('users') . ' u ON u.id = a.user_id WHERE a.token_hash = ? AND a.expires_at > UTC_TIMESTAMP()', [hash('sha256', $token)])->fetch();
    if (!$u) return $cached = null;
    if (strtotime($u['token_seen'] . ' UTC') < time() - 300) q('UPDATE ' . t('auth_tokens') . ' SET last_seen_at = ? WHERE token_hash = ?', [now_utc(), $u['token_hash']]);
    unset($u['token_hash'], $u['token_seen']);
    $u['id'] = (int)$u['id'];
    ident_seen($u); // the last time on the app or the website, and the language
    return $cached = $u;
}

function verification_required(): bool
{
    return mail_settings() !== null;
}

/** An account made with email and password is usable only once its address is confirmed. */
function must_verify(array $u): bool
{
    return empty($u['email_verified_at']) && verification_required();
}

function require_user(bool $unverifiedOk = false): array
{
    $u = current_user();
    if (!$u) fail('unauthenticated', 401);
    if ($u['status'] !== 'active') fail('disabled', 403);
    if (!$unverifiedOk && must_verify($u)) fail('email_unverified', 403);
    return $u;
}

function require_csrf(array $u): void
{
    $sent = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if ($sent === '' || !hash_equals((string)$u['csrf_token'], $sent)) fail('csrf', 403);
}

function writer(bool $unverifiedOk = false): array
{
    only('POST');
    $u = require_user($unverifiedOk);
    require_csrf($u);
    return $u;
}

// ---------------------------------------------------------------- rate limiting

function too_many_attempts(string $kind, int $max, int $minutes): bool
{
    return (int)q('SELECT COUNT(*) FROM ' . t('attempts') . ' WHERE kind = ? AND ip = ? AND created_at > ?', [$kind, client_ip(), gmdate('Y-m-d H:i:s', time() - $minutes * 60)])->fetchColumn() >= $max;
}

function record_attempt(string $kind): void
{
    // The addresses of the attempts are kept for 48 hours at most (see privacy.html)
    q('DELETE FROM ' . t('attempts') . ' WHERE created_at < ?', [gmdate('Y-m-d H:i:s', time() - 48 * 3600)]);
    q('INSERT INTO ' . t('attempts') . ' (kind, ip, created_at) VALUES (?,?,?)', [$kind, client_ip(), now_utc()]);
}

function clear_attempts(string $kind): void
{
    q('DELETE FROM ' . t('attempts') . ' WHERE kind = ? AND ip = ?', [$kind, client_ip()]);
}

// ---------------------------------------------------------------- Sign in with Google

/** Verifies a Google ID token with Google's tokeninfo endpoint (audience, issuer, expiry, verified email). */
function verify_google_token(string $credential): array
{
    $clientId = (string)config_value('google_client_id', '');
    if ($clientId === '') fail('google_disabled', 400);
    if (!preg_match('/^[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+$/', $credential) || strlen($credential) > 4096) fail('google_token', 422);
    $url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($credential);
    $raw = false;
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_FOLLOWLOCATION => false]);
        $raw = curl_exec($ch);
        if ((int)curl_getinfo($ch, CURLINFO_HTTP_CODE) !== 200) $raw = false;
    } else {
        $raw = @file_get_contents($url, false, stream_context_create(['http' => ['timeout' => 8, 'follow_location' => 0]]));
    }
    $c = $raw ? json_decode((string)$raw, true) : null;
    if (!is_array($c) || empty($c['sub'])) fail('google_token', 401);
    if (!hash_equals($clientId, (string)($c['aud'] ?? ''))) fail('google_token', 401);
    if (!in_array($c['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)) fail('google_token', 401);
    if ((int)($c['exp'] ?? 0) < time()) fail('google_token', 401);
    if (empty($c['email']) || !in_array($c['email_verified'] ?? '', ['true', true, 1, '1'], true)) fail('google_email', 401);
    return ['sub' => substr((string)$c['sub'], 0, 64), 'email' => mb_strtolower((string)$c['email']), 'name' => mb_substr(trim((string)($c['name'] ?? '')), 0, 80)];
}

// ---------------------------------------------------------------- shop and badges

/** The shop: gamekit/shop.json, {id: [kind, price]}. */
function gk_shop(): array
{
    static $shop = null;
    if ($shop === null) $shop = json_decode((string)file_get_contents(__DIR__ . '/shop.json'), true) ?: [];
    return $shop;
}

/**
 * The badges: [id => fn(array $user, array $extra): bool]. $extra: stars3 (levels with three stars), friends, lessons.
 * Their names and drawings are in the app (kit.js, badges.js).
 */
function gk_badges(): array
{
    $b = [
        'win_1' => fn($u) => $u['wins'] >= 1, 'win_10' => fn($u) => $u['wins'] >= 10, 'win_50' => fn($u) => $u['wins'] >= 50, 'win_200' => fn($u) => $u['wins'] >= 200,
        'level_10' => fn($u) => $u['max_level'] >= 10, 'level_50' => fn($u) => $u['max_level'] >= 50, 'level_100' => fn($u) => $u['max_level'] >= 100,
        'level_200' => fn($u) => $u['max_level'] >= 200, 'level_300' => fn($u) => $u['max_level'] >= GK_LEVELS,
        'stars_30' => fn($u, $x) => $x['stars3'] >= 30, 'stars_150' => fn($u, $x) => $x['stars3'] >= 150,
        'survival_5' => fn($u) => $u['survival_best'] >= 5, 'survival_10' => fn($u) => $u['survival_best'] >= 10, 'survival_20' => fn($u) => $u['survival_best'] >= 20,
        'flawless_10' => fn($u) => $u['flawless'] >= 10,
        'friend_1' => fn($u, $x) => $x['friends'] >= 1, 'friend_5' => fn($u, $x) => $x['friends'] >= 5,
        'rival_1' => fn($u) => $u['rival_wins'] >= 1, 'rival_10' => fn($u) => $u['rival_wins'] >= 10,
        'rank_4' => fn($u) => gk_rank((int)$u['xp']) >= 4, 'rank_7' => fn($u) => gk_rank((int)$u['xp']) >= 7, 'rank_9' => fn($u) => gk_rank((int)$u['xp']) >= 9,
    ];
    if (gk('daily')) $b += ['daily_1' => fn($u) => $u['daily_total'] >= 1, 'daily_7' => fn($u) => $u['daily_best'] >= 7, 'daily_30' => fn($u) => $u['daily_best'] >= 30];
    if ((int)gk('lessons') > 0) $b += ['learn_all' => fn($u, $x) => $x['lessons'] >= (int)gk('lessons')];
    return $b;
}

// ---------------------------------------------------------------- accounts

function validate_password(string $pw): void
{
    if (mb_strlen($pw) < 8) fail('password_short', 422);
    if (mb_strlen($pw) > 200) fail('password_long', 422);
}

function valid_name(string $name): void
{
    if (mb_strlen($name) < 2) fail('name_required', 422);
}

/** The username is the only public data of an account. Unique whatever the case, thanks to the collation. */
function clean_username(array $b, int $self = 0): string
{
    $name = trim((string)($b['username'] ?? ''));
    if (!preg_match('/^[A-Za-z0-9_]{3,20}$/', $name)) fail('username_invalid', 422);
    if (q('SELECT 1 FROM ' . t('users') . ' WHERE username = ? AND id <> ?', [$name, $self])->fetchColumn()) fail('username_taken', 409);
    return $name;
}

function mail_lang(array $b): string
{
    $l = (string)($b['lang'] ?? '');
    return in_array($l, GK_LANGS, true) ? $l : 'en';
}

function user_row(int $id): array
{
    return q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$id])->fetch() ?: [];
}

function new_user(string $name, string $username, string $email, string $hash): int
{
    q('INSERT INTO ' . t('users') . ' (name, username, email, password_hash, coins_in, created_at, last_login_at) VALUES (?,?,?,?,?,?,?)', [mb_substr($name, 0, 80), $username, $email, $hash, GK_WELCOME_COINS, now_utc(), now_utc()]);
    return (int)db()->lastInsertId();
}

/** What the account itself may know about it (identity.php and the sign-in answer with this). */
function public_user(array $u): array
{
    return [
        'id' => (int)$u['id'], 'name' => $u['name'], 'username' => $u['username'] ?? null, 'avatar' => $u['avatar'] ?? null, 'email' => $u['email'],
        'picture' => function_exists('ident_picture') ? ident_picture($u) : null,
        'hasPassword' => ($u['password_hash'] ?? '') !== '', 'googleLinked' => !empty($u['google_sub']), 'savLinked' => !empty($u['sav_sub']),
        'verified' => !empty($u['email_verified_at']), 'mustVerify' => must_verify($u),
        'isAdmin' => gk_is_admin($u), // the admin area of the game (admin.php)
    ];
}

/** Everything the app shows of the progress of an account. */
function gk_profile(array $u): array
{
    $uid = (int)$u['id'];
    $stars = '';
    $three = 0;
    $rows = q('SELECT level, stars FROM ' . t('levels') . ' WHERE user_id = ? ORDER BY level', [$uid])->fetchAll();
    $by = array_column($rows, 'stars', 'level');
    for ($i = 1; $i <= (int)$u['max_level']; $i++) {
        $s = (int)($by[$i] ?? 1);
        $stars .= $s;
        if ($s >= 3) $three++;
    }
    $today = gmdate('Y-m-d');
    $streak = (int)$u['daily_streak'];
    if ($u['daily_last'] !== $today && $u['daily_last'] !== gmdate('Y-m-d', time() - 86400)) $streak = 0;
    return [
        'xp' => (int)$u['xp'], 'coins' => max(0, (int)$u['coins_in'] - (int)$u['coins_out']), 'rank' => gk_rank((int)$u['xp']),
        'maxLevel' => (int)$u['max_level'], 'stars' => $stars, 'stars3' => $three, 'survivalBest' => (int)$u['survival_best'],
        'games' => (int)$u['games'], 'wins' => (int)$u['wins'],
        'daily' => ['done' => $u['daily_last'] === $today, 'streak' => $streak, 'best' => (int)$u['daily_best'], 'total' => (int)$u['daily_total'], 'day' => $today],
        'badges' => array_column(q('SELECT badge, earned_at FROM ' . t('badges') . ' WHERE user_id = ? ORDER BY earned_at', [$uid])->fetchAll(), 'earned_at', 'badge'),
        'owned' => array_column(q('SELECT ref FROM ' . t('spends') . " WHERE user_id = ? AND kind = 'item'", [$uid])->fetchAll(), 'ref'),
        'lessons' => array_map('intval', array_column(q('SELECT lesson FROM ' . t('lessons') . ' WHERE user_id = ?', [$uid])->fetchAll(), 'lesson')),
    ];
}

function signed_in(int $uid): void
{
    q('UPDATE ' . t('users') . ' SET last_login_at = ? WHERE id = ?', [now_utc(), $uid]);
    $csrf = create_auth_session($uid);
    $u = user_row($uid);
    send_json(['ok' => true, 'user' => public_user($u), 'profile' => must_verify($u) ? null : gk_profile($u), 'csrf' => $csrf]);
}

// ---------------------------------------------------------------- results

/** Checks one finished game sent by the device; null when it makes no sense. */
function gk_clean_result(array $g): ?array
{
    $uid = (string)($g['uid'] ?? '');
    $mode = (string)($g['mode'] ?? '');
    $day = (string)($g['day'] ?? '');
    $outcome = (string)($g['outcome'] ?? '');
    if (!preg_match('/^[a-z0-9]{16}$/', $uid) || !in_array($mode, GK_MODES, true) || !in_array($outcome, ['win', 'loss', 'draw'], true)) return null;
    if ($mode === 'daily' && !gk('daily')) return null;
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $day) || !checkdate((int)substr($day, 5, 2), (int)substr($day, 8, 2), (int)substr($day, 0, 4))) return null;
    $ts = strtotime($day . ' UTC');
    if ($ts > time() + 2 * 86400 || $ts < strtotime('2026-01-01 UTC')) return null;
    // The daily challenges of the last month only: enough for the games played without an account before signing up (or
    // offline), and one reward a day at most, so they cannot be made up by the hundred
    if ($mode === 'daily' && $ts < strtotime(gmdate('Y-m-d') . ' UTC') - 31 * 86400) return null;
    $int = fn(string $k, int $max) => max(0, min($max, (int)($g[$k] ?? 0)));
    $level = $int('level', 1000);
    if ($mode === 'level' && ($level < 1 || $level > GK_LEVELS)) return null;
    if ($mode === 'learn' && ($level < 1 || $level > (int)gk('lessons') || $outcome !== 'win')) return null;
    $opp = (string)($g['opp'] ?? '');
    // A win needs some time: nobody solves a grid or beats the computer in a few seconds. Lessons and online games
    // (timed by the room) are exempt; a Survival run needs that much for each round it claims
    $seconds = $int('seconds', 86400);
    if ($outcome === 'win' && in_array($mode, ['level', 'daily', 'training'], true) && $seconds < GK_MIN_WIN_SECONDS) return null;
    if ($mode === 'survival' && $seconds < GK_MIN_WIN_SECONDS * $int('score', 200)) return null;
    return [
        'uid' => $uid, 'mode' => $mode, 'level' => in_array($mode, ['level', 'learn'], true) ? $level : 0, 'tier' => $int('tier', 6), 'outcome' => $outcome,
        'score' => $mode === 'survival' ? $int('score', 200) : 0, 'seconds' => $int('seconds', 86400), 'hints' => $int('hints', 999), 'mistakes' => $int('mistakes', 999),
        'day' => $day, 'opp' => preg_match('/^[A-Za-z0-9_]{3,20}$/', $opp) ? $opp : '', 'room' => preg_match('/^[A-Za-z0-9]{4,12}$/', (string)($g['room'] ?? '')) ? (string)$g['room'] : '',
        'guest' => !empty($g['counted']) ? 1 : 0, // played before signing in and already in the totals of the guests
    ];
}

/**
 * Keeps one finished game and gives its reward. The row of the account is locked first, so two devices sending at
 * the same time can neither count a game twice nor both pass the same level for the first time.
 */
function gk_apply_result(int $uid, array $c): void
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $u = q('SELECT * FROM ' . t('users') . ' WHERE id = ? FOR UPDATE', [$uid])->fetch();
        if (!$u || q('SELECT 1 FROM ' . t('results') . ' WHERE user_id = ? AND uid = ?', [$uid, $c['uid']])->fetchColumn()) {
            $pdo->rollBack();
            return;
        }
        $win = $c['outcome'] === 'win';
        $tier = $c['tier'];
        $stars = 0;
        $xp = $coins = 0;
        $oppId = null;
        $set = ['games = games + 1'];
        $args = [];
        switch ($c['mode']) {
            case 'level':
                if ($c['level'] > (int)$u['max_level'] + 1) { // a level that is not open yet
                    $pdo->rollBack();
                    return;
                }
                $tier = gk_level_tier($c['level']);
                $stars = $win ? gk_stars($tier, $c['seconds'], $c['hints'], $c['mistakes']) : 0;
                [$xp, $coins] = gk_reward($tier, $c['outcome'], max(1, $stars), 100);
                $old = q('SELECT stars, seconds FROM ' . t('levels') . ' WHERE user_id = ? AND level = ?', [$uid, $c['level']])->fetch();
                if ($old || !$win) { // played again, or lost: a quarter
                    $xp = intdiv($xp, 4);
                    $coins = $win ? intdiv($coins, 4) : 0;
                }
                if ($win) {
                    q('INSERT INTO ' . t('levels') . ' (user_id, level, stars, seconds) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE stars = GREATEST(stars, VALUES(stars)), seconds = LEAST(seconds, VALUES(seconds))', [$uid, $c['level'], $stars, max(1, $c['seconds'])]);
                    if ($c['level'] > (int)$u['max_level']) $set[] = 'max_level = ' . (int)$c['level'];
                }
                break;
            case 'daily':
                $tier = gk_daily_tier($c['day']);
                $stars = $win ? gk_stars($tier, $c['seconds'], $c['hints'], $c['mistakes']) : 0;
                $done = q('SELECT 1 FROM ' . t('results') . " WHERE user_id = ? AND mode = 'daily' AND day = ? AND outcome = 'win'", [$uid, $c['day']])->fetchColumn();
                if ($win && !$done) {
                    [$xp, $coins] = gk_reward($tier, 'win', $stars, GK_MODE_PCT['daily']);
                    // The streak grows only with the challenge of today or of the day after the last one
                    $last = $u['daily_last'];
                    if ($last === null || $c['day'] > $last) {
                        $streak = $last !== null && gmdate('Y-m-d', strtotime($last . ' UTC') + 86400) === $c['day'] ? (int)$u['daily_streak'] + 1 : 1;
                        $set[] = 'daily_streak = ' . $streak;
                        $set[] = 'daily_best = GREATEST(daily_best, ' . $streak . ')';
                        $set[] = 'daily_last = ?';
                        $args[] = $c['day'];
                    }
                    $set[] = 'daily_total = daily_total + 1';
                }
                break;
            case 'survival':
                $c['outcome'] = 'loss'; // a run always ends by losing: what counts is how far it went
                $win = false;
                [$xp, $coins] = gk_survival_reward($c['score']);
                $tier = min(6, intdiv(max(0, $c['score'] - 1), 2));
                if ($c['score'] > (int)$u['survival_best']) $set[] = 'survival_best = ' . (int)$c['score'];
                break;
            case 'training':
                $stars = $win ? gk_stars($tier, $c['seconds'], $c['hints'], $c['mistakes']) : 0;
                [$xp, $coins] = gk_reward($tier, $c['outcome'], max(1, $stars), GK_MODE_PCT['training']);
                break;
            case 'online':
                // The other player counts only if both were seen in the same room: then the game also goes in the head-to-head
                $tier = 3;
                if ($c['opp'] !== '' && $c['room'] !== '') {
                    $oppId = (int)q('SELECT u.id FROM ' . t('users') . ' u JOIN ' . t('presence') . ' p ON p.user_id = u.id AND p.room = ? JOIN ' . t('presence') . ' me ON me.room = p.room AND me.user_id = ?
                        WHERE u.username = ? AND u.id <> ?', [$c['room'], $uid, $c['opp'], $uid])->fetchColumn() ?: null;
                }
                // Games without an opponent seen in the same room count together, as if against one more opponent
                $same = (int)q('SELECT COUNT(*) FROM ' . t('results') . " WHERE user_id = ? AND mode = 'online' AND " . ($oppId ? 'opp_id = ?' : 'opp_id IS NULL') . ' AND played_at > ?',
                    $oppId ? [$uid, $oppId, gmdate('Y-m-d H:i:s', time() - 86400)] : [$uid, gmdate('Y-m-d H:i:s', time() - 86400)])->fetchColumn();
                if ($same < GK_ONLINE_PER_OPPONENT) [$xp, $coins] = gk_reward($tier, $c['outcome'], 3, GK_MODE_PCT['online']);
                if ($win && $oppId) $set[] = 'rival_wins = rival_wins + 1';
                $stars = $win ? 3 : 0;
                break;
            case 'learn':
                if (q('SELECT 1 FROM ' . t('lessons') . ' WHERE user_id = ? AND lesson = ?', [$uid, $c['level']])->fetchColumn()) {
                    $pdo->rollBack();
                    return;
                }
                q('INSERT INTO ' . t('lessons') . ' (user_id, lesson, done_at) VALUES (?,?,?)', [$uid, $c['level'], now_utc()]);
                [$xp, $coins] = GK_LESSON_REWARD;
                $set = []; // a lesson is not a game
                break;
        }
        // A game lost in a few seconds teaches nothing: it gives nothing either
        if (!$win && $c['mode'] !== 'survival' && $c['seconds'] < 20) $xp = 0;
        // Past the ceiling of the day for its mode the game is kept, but it is worth nothing
        if (isset(GK_DAY_CAP[$c['mode']]) && (int)q('SELECT COUNT(*) FROM ' . t('results') . ' WHERE user_id = ? AND mode = ? AND xp + coins > 0 AND played_at > ?', [$uid, $c['mode'], gmdate('Y-m-d H:i:s', time() - 86400)])->fetchColumn() >= GK_DAY_CAP[$c['mode']]) $xp = $coins = 0;
        if ($win && $c['mode'] !== 'learn') {
            $set[] = 'wins = wins + 1';
            if ($c['hints'] === 0 && $c['mistakes'] === 0 && $c['mode'] !== 'online') $set[] = 'flawless = flawless + 1';
        }
        q('INSERT INTO ' . t('results') . ' (user_id, uid, mode, level, tier, outcome, stars, score, seconds, hints, mistakes, xp, coins, opp_id, day, played_at, via, guest) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [$uid, $c['uid'], $c['mode'], $c['level'], $tier, $c['outcome'], $stars, $c['score'], $c['seconds'], $c['hints'], $c['mistakes'], $xp, $coins, $oppId, $c['day'], now_utc(), ident_via(), $c['guest']]);
        $set[] = 'xp = xp + ' . (int)$xp;
        $set[] = 'coins_in = coins_in + ' . (int)$coins;
        q('UPDATE ' . t('users') . ' SET ' . implode(', ', $set) . ' WHERE id = ?', array_merge($args, [$uid]));
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}

/**
 * The games of who plays without an account, added to the totals of their day. Nothing tells one player or device from
 * another: the device itself says which of its days are new and how long it had not played (0 = never before), which is
 * enough to know how many different devices played in a period. The address is only used against abuse, as a code
 * that cannot be turned back and whose key changes every day; it goes with the other attempts, within 48 hours.
 */
function gk_count_guests(array $b): void
{
    $today = gmdate('Y-m-d');
    $salt = (string)q('SELECT v FROM ' . t('meta') . " WHERE k = 'guest_salt'")->fetchColumn();
    if (strpos($salt, $today . ':') !== 0) {
        $salt = $today . ':' . bin2hex(random_bytes(16));
        q('INSERT INTO ' . t('meta') . " (k, v) VALUES ('guest_salt', ?) ON DUPLICATE KEY UPDATE v = IF(v LIKE ?, v, VALUES(v))", [$salt, $today . ':%']);
        $salt = (string)q('SELECT v FROM ' . t('meta') . " WHERE k = 'guest_salt'")->fetchColumn();
    }
    $who = substr(hash_hmac('sha256', client_ip(), $salt), 0, 40);
    q('DELETE FROM ' . t('attempts') . ' WHERE created_at < ?', [gmdate('Y-m-d H:i:s', time() - 48 * 3600)]);
    if ((int)q('SELECT COUNT(*) FROM ' . t('attempts') . " WHERE kind = 'guest' AND ip = ? AND created_at > ?", [$who, gmdate('Y-m-d H:i:s', time() - 3600)])->fetchColumn() >= 120) fail('rate_limited', 429);
    q('INSERT INTO ' . t('attempts') . " (kind, ip, created_at) VALUES ('guest', ?, ?)", [$who, now_utc()]);

    // A day of the last month, never one still to come
    $day = function ($v) use ($today): ?string {
        $v = (string)$v;
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) || $v < gmdate('Y-m-d', time() - 31 * 86400)) return null;
        return $v > $today ? $today : $v;
    };
    $via = ident_via();
    $sum = [];
    foreach (array_slice((array)($b['games'] ?? []), 0, 40) as $g) {
        if (!is_array($g) || !($d = $day($g['day'] ?? ''))) continue;
        $mode = (string)($g['mode'] ?? '');
        if (!in_array($mode, GK_MODES, true) || !in_array($g['outcome'] ?? '', ['win', 'loss', 'draw'], true)) continue;
        $x = $sum[$d][$mode] ?? [0, 0, 0];
        $sum[$d][$mode] = [$x[0] + 1, $x[1] + ($g['outcome'] === 'win' ? 1 : 0), $x[2] + max(0, min(86400, (int)($g['seconds'] ?? 0)))];
    }
    foreach ($sum as $d => $modes) {
        foreach ($modes as $mode => [$games, $wins, $seconds]) {
            q('INSERT INTO ' . t('guest_games') . ' (day, via, mode, games, wins, seconds) VALUES (?,?,?,?,?,?)
                ON DUPLICATE KEY UPDATE games = games + VALUES(games), wins = wins + VALUES(wins), seconds = seconds + VALUES(seconds)', [$d, $via, $mode, $games, $wins, $seconds]);
        }
    }
    $seen = [];
    foreach (array_slice((array)($b['days'] ?? []), 0, 32) as $x) {
        if (!is_array($x) || !($d = $day($x['day'] ?? '')) || isset($seen[$d]) || !isset($sum[$d])) continue; // a day counts only with its games
        $seen[$d] = true;
        q('INSERT INTO ' . t('guest_devices') . ' (day, via, gap, devices) VALUES (?,?,?,1) ON DUPLICATE KEY UPDATE devices = devices + 1', [$d, $via, max(0, min(14, (int)($x['gap'] ?? 0)))]);
    }
}

/** Coins spent: a tip (its price is in kit.json) or something of the shop. False when the coins are not enough. */
function gk_apply_spend(int $uid, array $sp): bool
{
    $id = (string)($sp['uid'] ?? '');
    $kind = (string)($sp['kind'] ?? '');
    $ref = (string)($sp['ref'] ?? '');
    if (!preg_match('/^[a-z0-9]{16}$/', $id) || !preg_match('/^[a-z0-9_]{1,30}$/', $ref)) return false;
    if ($kind === 'tip') $price = ((array)gk('tips'))[$ref] ?? null;
    elseif ($kind === 'item') $price = gk_shop()[$ref][1] ?? null;
    else return false;
    if (!is_int($price) || $price < 0) return false;
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $u = q('SELECT coins_in, coins_out FROM ' . t('users') . ' WHERE id = ? FOR UPDATE', [$uid])->fetch();
        $ok = $u && (int)$u['coins_in'] - (int)$u['coins_out'] >= $price
            && !q('SELECT 1 FROM ' . t('spends') . ' WHERE user_id = ? AND (uid = ? OR (kind = ? AND ref = ? AND kind = \'item\'))', [$uid, $id, $kind, $ref])->fetchColumn();
        if ($ok) {
            q('INSERT INTO ' . t('spends') . ' (user_id, uid, kind, ref, coins, created_at) VALUES (?,?,?,?,?,?)', [$uid, $id, $kind, $ref, $price, now_utc()]);
            q('UPDATE ' . t('users') . ' SET coins_out = coins_out + ? WHERE id = ?', [$price, $uid]);
        }
        $pdo->commit();
        return (bool)$ok;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}

/** Gives the badges that have just been reached; returns their ids. */
function gk_award_badges(int $uid): array
{
    $u = user_row($uid);
    $have = array_flip(array_column(q('SELECT badge FROM ' . t('badges') . ' WHERE user_id = ?', [$uid])->fetchAll(), 'badge'));
    $extra = null;
    $new = [];
    foreach (gk_badges() as $id => $rule) {
        if (isset($have[$id])) continue;
        if ($extra === null) $extra = [
            'stars3' => (int)q('SELECT COUNT(*) FROM ' . t('levels') . ' WHERE user_id = ? AND stars >= 3', [$uid])->fetchColumn(),
            'friends' => (int)q('SELECT COUNT(*) FROM ' . t('friends') . ' WHERE user_id = ?', [$uid])->fetchColumn(),
            'lessons' => (int)q('SELECT COUNT(*) FROM ' . t('lessons') . ' WHERE user_id = ?', [$uid])->fetchColumn(),
        ];
        if (!$rule($u, $extra)) continue;
        if (q('INSERT IGNORE INTO ' . t('badges') . ' (user_id, badge, earned_at) VALUES (?,?,?)', [$uid, $id, now_utc()])->rowCount()) $new[] = $id;
    }
    return $new;
}

function gk_friend_id(int $me, string $username): int
{
    $id = (int)q('SELECT id FROM ' . t('users') . " WHERE username = ? AND status = 'active'", [$username])->fetchColumn();
    if (!$id || $id === $me) fail('not_found', 404);
    return $id;
}

// ---------------------------------------------------------------- the API

function gamekit_run(string $dir): void
{
    $GLOBALS['gamekit'] = gk_load($dir);
    header('X-Robots-Tag: noindex');
    set_exception_handler(function (Throwable $e) {
        if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
        error_log('GameKit ' . gk('slug') . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
        send_json(['ok' => false, 'error' => 'server'], 500);
    });
    require_once __DIR__ . '/mail.php';
    require_once __DIR__ . '/admin-api.php';

    $r = (string)($_GET['r'] ?? '');
    $off = ['ok' => true, 'accounts' => false, 'googleClientId' => '', 'savAccount' => false];
    if (!credentials()) $r === 'auth.config' ? send_json($off) : fail('not_installed', 503);
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);
    if ($r === 'auth.config') {
        try {
            db();
        } catch (PDOException $e) { // the database does not answer: the game goes on without accounts
            error_log('GameKit ' . gk('slug') . ': ' . $e->getMessage());
            send_json($off);
        }
    }

    require_once dirname(__DIR__) . '/identity/identity.php';
    $lang = function (): string {
        $h = strtolower((string)($_SERVER['HTTP_X_LANG'] ?? ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')));
        return strpos($h, 'it') === 0 ? 'it' : 'en';
    };
    identity_setup([
        'name' => (string)gk('name'), 'cookie' => preg_replace('/[^a-z0-9]/', '', (string)gk('slug')), 'lang' => $lang,
        'fail' => function (string $code, int $http): void {
            fail($code, $http);
        },
        'accepted' => fn(array $b) => !empty($b['acceptPrivacy']),
        'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], clean_username($b), $who['email'], ''),
        'writer' => fn() => writer(),
        'langs' => GK_LANGS,
        // SavAccount answers only at the address it knows: the one of before, which passes it on
        'sav_folder' => gk('was') ? '/' . gk('was') . '/' : null,
    ]);
    identity_route($r);
    if (strpos($r, 'admin.') === 0) gk_admin_route($r);

    switch ($r) {
        case 'auth.config':
            send_json(['ok' => true, 'accounts' => true, 'googleClientId' => (string)config_value('google_client_id', ''), 'savAccount' => sav_enabled(), 'mail' => mail_settings() !== null]);

        case 'auth.me':
            only('GET');
            $u = current_user();
            if (!$u || $u['status'] !== 'active') send_json(['ok' => true, 'user' => null]);
            $row = user_row($u['id']);
            send_json(['ok' => true, 'user' => public_user($row), 'profile' => must_verify($row) ? null : gk_profile($row), 'csrf' => $u['csrf_token']]);

        case 'auth.register':
            only('POST');
            if (too_many_attempts('register', 5, 60)) fail('rate_limited', 429);
            $b = body();
            $name = s($b, 'name', 80);
            $email = mb_strtolower(s($b, 'email', 190));
            $pw = (string)($b['password'] ?? '');
            valid_name($name);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('email_invalid', 422);
            validate_password($pw);
            $username = clean_username($b);
            if (empty($b['acceptPrivacy'])) fail('privacy_required', 422);
            record_attempt('register');
            $row = q('SELECT * FROM ' . t('users') . ' WHERE email = ?', [$email])->fetch();
            $hash = password_hash($pw, PASSWORD_DEFAULT);
            if (!verification_required()) {
                // No email can be sent, so the address cannot be checked: a new one comes straight in, a known one is refused
                if ($row) fail('email_taken', 409);
                signed_in(ident_signup_mark(new_user($name, $username, $email, $hash), 'email'));
            }
            // The same answer whether the address is new or already registered, so nobody can find out who has an account.
            // Each link carries the name and password of its own registration: whoever proves the address by opening it gets
            // those, never the password someone else may have registered the same address with
            if (!$row) send_verification(user_row(ident_signup_mark(new_user($name, $username, $email, $hash), 'email')), mail_lang($b), $name, $hash, $username);
            elseif (empty($row['email_verified_at']) && $row['status'] === 'active' && !too_many_attempts('verify_mail', 3, 60)) {
                record_attempt('verify_mail');
                send_verification($row, mail_lang($b), $name, $hash, $username);
            }
            send_json(['ok' => true, 'checkEmail' => true]);

        case 'auth.login':
            only('POST');
            if (too_many_attempts('login', 10, 15)) fail('rate_limited', 429);
            $b = body();
            $pw = (string)($b['password'] ?? '');
            $row = q('SELECT * FROM ' . t('users') . ' WHERE email = ?', [mb_strtolower(s($b, 'email', 190))])->fetch();
            // One answer for an unknown address, a wrong password and an account without password, in about the same time
            $ok = $row && $row['password_hash'] !== '' ? password_verify($pw, $row['password_hash']) : password_hash($pw, PASSWORD_DEFAULT) === '';
            if (!$ok) {
                record_attempt('login');
                fail('bad_credentials', 401);
            }
            if ($row['status'] !== 'active') fail('disabled', 403);
            // The failed attempts are not cleared here: anyone could reset the counter by signing into their own account
            // between guesses at someone else's password. They expire by themselves after 15 minutes
            if (password_needs_rehash($row['password_hash'], PASSWORD_DEFAULT)) q('UPDATE ' . t('users') . ' SET password_hash = ? WHERE id = ?', [password_hash($pw, PASSWORD_DEFAULT), $row['id']]);
            signed_in((int)$row['id']);

        case 'auth.google':
            only('POST');
            if (too_many_attempts('login', 20, 15)) fail('rate_limited', 429);
            $b = body();
            ident_sign_in('google', verify_google_token((string)($b['credential'] ?? '')), $b);

        case 'auth.resend':
            $u = writer(true);
            if (!empty($u['email_verified_at'])) send_json(['ok' => true]);
            if (too_many_attempts('verify_mail', 3, 60)) fail('rate_limited', 429);
            record_attempt('verify_mail');
            send_verification(user_row((int)$u['id']), mail_lang(body()), null, null);
            send_json(['ok' => true]);

        case 'auth.verify':
            // The link of the email opens the app, which asks for this with a button: mail scanners that open links do nothing
            only('POST');
            if (too_many_attempts('verify', 20, 15)) fail('rate_limited', 429);
            $tok = q('SELECT user_id, name, username, password_hash FROM ' . t('email_tokens') . " WHERE token_hash = ? AND kind = 'verify' AND expires_at > ?", [hash('sha256', (string)(body()['token'] ?? '')), now_utc()])->fetch();
            $uid = $tok ? (int)$tok['user_id'] : 0;
            if (!$uid) {
                record_attempt('verify');
                fail('token_invalid', 410);
            }
            if (empty(user_row($uid)['email_verified_at'])) {
                // The address is proved for the first time: the account takes the name and password of the registration of
                // this link (when it carries them), and every session opened before, by anyone, is closed
                if (!empty($tok['password_hash'])) q('UPDATE ' . t('users') . ' SET password_hash = ?, name = COALESCE(?, name) WHERE id = ?', [$tok['password_hash'], $tok['name'], $uid]);
                // and its username, unless someone else took it in the meantime (then the account keeps the one it has)
                if (!empty($tok['username'])) q('UPDATE IGNORE ' . t('users') . ' SET username = ? WHERE id = ?', [$tok['username'], $uid]);
                q('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?', [$uid]);
            }
            q('UPDATE ' . t('users') . ' SET email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?', [now_utc(), $uid]);
            q('DELETE FROM ' . t('email_tokens') . " WHERE user_id = ? AND kind = 'verify'", [$uid]);
            if (user_row($uid)['status'] !== 'active') fail('disabled', 403);
            signed_in($uid);

        case 'auth.forgot':
            // Always the same answer: nobody can find out whether an address has an account
            only('POST');
            if (too_many_attempts('forgot', 5, 60)) fail('rate_limited', 429);
            record_attempt('forgot');
            $b = body();
            $row = q('SELECT * FROM ' . t('users') . " WHERE email = ? AND status = 'active'", [mb_strtolower(s($b, 'email', 190))])->fetch();
            if ($row && mail_settings()) send_reset($row, mail_lang($b));
            send_json(['ok' => true]);

        case 'auth.reset':
            only('POST');
            if (too_many_attempts('verify', 20, 15)) fail('rate_limited', 429);
            $b = body();
            $pw = (string)($b['password'] ?? '');
            validate_password($pw);
            $uid = (int)q('SELECT user_id FROM ' . t('email_tokens') . " WHERE token_hash = ? AND kind = 'reset' AND expires_at > ?", [hash('sha256', (string)($b['token'] ?? '')), now_utc()])->fetchColumn();
            if (!$uid) {
                record_attempt('verify');
                fail('token_invalid', 410);
            }
            // The link came by email, so the address is confirmed too; every other device is signed out
            q('UPDATE ' . t('users') . ' SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?', [password_hash($pw, PASSWORD_DEFAULT), now_utc(), $uid]);
            q('DELETE FROM ' . t('email_tokens') . ' WHERE user_id = ?', [$uid]);
            q('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?', [$uid]);
            if (user_row($uid)['status'] !== 'active') fail('disabled', 403);
            signed_in($uid);

        case 'auth.logout':
            only('POST');
            $u = current_user();
            if ($u) require_csrf($u);
            destroy_auth_session();
            send_json(['ok' => true]);

        case 'auth.profile':
            $u = writer();
            $name = s(body(), 'name', 80);
            valid_name($name);
            q('UPDATE ' . t('users') . ' SET name = ? WHERE id = ?', [$name, $u['id']]);
            send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

        case 'auth.username':
            $u = writer();
            q('UPDATE ' . t('users') . ' SET username = ? WHERE id = ?', [clean_username(body(), (int)$u['id']), $u['id']]);
            send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

        case 'auth.password':
            $u = writer();
            $b = body();
            $row = user_row($u['id']);
            if (too_many_attempts('password', 10, 15)) fail('rate_limited', 429);
            if ($row['password_hash'] !== '' && !password_verify((string)($b['current'] ?? ''), $row['password_hash'])) {
                record_attempt('password');
                fail('bad_password', 422);
            }
            $pw = (string)($b['password'] ?? '');
            validate_password($pw);
            q('UPDATE ' . t('users') . ' SET password_hash = ? WHERE id = ?', [password_hash($pw, PASSWORD_DEFAULT), $u['id']]);
            // The other devices are signed out: whoever knew the old password is out too
            q('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ? AND token_hash <> ?', [$u['id'], hash('sha256', (string)($_COOKIE[auth_cookie()] ?? ''))]);
            send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

        case 'auth.delete':
            $u = writer(true);
            $row = user_row($u['id']);
            if (too_many_attempts('password', 10, 15)) fail('rate_limited', 429);
            if ($row['password_hash'] !== '' && !password_verify((string)(body()['password'] ?? ''), $row['password_hash'])) {
                record_attempt('password');
                fail('bad_password', 422);
            }
            q('DELETE FROM ' . t('users') . ' WHERE id = ?', [$u['id']]); // everything of the account follows (ON DELETE CASCADE)
            set_auth_cookie('', time() - 3600);
            send_json(['ok' => true]);

        case 'sync':
            // The device sends the games (and the coins spent) the server has not seen yet and gets back the whole progress
            $u = writer();
            $b = body();
            $uid = (int)$u['id'];
            // At most 1500 games a day for an account: enough to bring in years of games played without one, not to make points up
            $room = max(0, 1500 - (int)q('SELECT COUNT(*) FROM ' . t('results') . ' WHERE user_id = ? AND played_at > ?', [$uid, gmdate('Y-m-d H:i:s', time() - 86400)])->fetchColumn());
            $results = array_slice(array_values(array_filter((array)($b['results'] ?? []), 'is_array')), 0, min(1000, $room));
            // Levels in order, so those passed on the device while offline open one after the other; and days in order, so
            // the daily challenges played offline (or before the account) make up their streak
            usort($results, fn($x, $y) => [(int)($x['level'] ?? 0), (string)($x['day'] ?? '')] <=> [(int)($y['level'] ?? 0), (string)($y['day'] ?? '')]);
            foreach ($results as $g) {
                $c = gk_clean_result($g);
                if ($c) gk_apply_result($uid, $c);
            }
            $refused = [];
            foreach (array_slice((array)($b['spends'] ?? []), 0, 200) as $sp) {
                if (is_array($sp) && !gk_apply_spend($uid, $sp)) $refused[] = (string)($sp['uid'] ?? '');
            }
            $new = gk_award_badges($uid);
            send_json(['ok' => true, 'profile' => gk_profile(user_row($uid)), 'newBadges' => $new, 'refused' => $refused]);

        case 'guest.count':
            only('POST');
            if (!in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin', ['same-origin', 'none'], true)) fail('bad_request', 403);
            gk_count_guests(body());
            send_json(['ok' => true]);

        case 'avatar.set':
            $u = writer();
            $parts = explode(':', s(body(), 'avatar', 60));
            if (count($parts) !== 3) fail('bad_request', 422);
            $owned = array_flip(array_column(q('SELECT ref FROM ' . t('spends') . " WHERE user_id = ? AND kind = 'item'", [$u['id']])->fetchAll(), 'ref'));
            foreach (['emblem', 'tint', 'frame'] as $i => $kind) {
                $it = gk_shop()[$parts[$i]] ?? null;
                if (!$it || $it[0] !== $kind || ($it[1] > 0 && !isset($owned[$parts[$i]]))) fail('not_owned', 422);
            }
            q('UPDATE ' . t('users') . ' SET avatar = ? WHERE id = ?', [implode(':', $parts), $u['id']]);
            send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

        case 'history':
            only('GET');
            $u = require_user();
            $rows = q('SELECT r.mode, r.level, r.tier, r.outcome, r.stars, r.score, r.seconds, r.xp, r.coins, r.day, r.played_at, o.username AS opp FROM ' . t('results') . ' r
                LEFT JOIN ' . t('users') . " o ON o.id = r.opp_id AND o.status = 'active' WHERE r.user_id = ? AND r.mode <> 'learn' ORDER BY r.played_at DESC LIMIT 60", [$u['id']])->fetchAll();
            send_json(['ok' => true, 'games' => array_map(fn($x) => ['mode' => $x['mode'], 'level' => (int)$x['level'], 'tier' => (int)$x['tier'], 'outcome' => $x['outcome'], 'stars' => (int)$x['stars'],
                'score' => (int)$x['score'], 'seconds' => (int)$x['seconds'], 'xp' => (int)$x['xp'], 'coins' => (int)$x['coins'], 'at' => $x['played_at'], 'opp' => $x['opp']], $rows)]);

        case 'friends.list':
            // The friends with their progress (the ranking among friends) and the games played against each of them
            only('GET');
            $u = require_user();
            $rows = q('SELECT f.username, f.avatar, f.xp, f.max_level, f.survival_best,
                    (SELECT COUNT(*) FROM ' . t('results') . " r WHERE r.user_id = ? AND r.opp_id = f.id AND r.outcome = 'win') AS w,
                    (SELECT COUNT(*) FROM " . t('results') . " r WHERE r.user_id = ? AND r.opp_id = f.id AND r.outcome = 'loss') AS l,
                    (SELECT COUNT(*) FROM " . t('results') . " r WHERE r.user_id = ? AND r.opp_id = f.id AND r.outcome = 'draw') AS d,
                    EXISTS(SELECT 1 FROM " . t('friends') . ' b WHERE b.user_id = f.id AND b.friend_id = ?) AS back
                FROM ' . t('friends') . ' x JOIN ' . t('users') . " f ON f.id = x.friend_id WHERE x.user_id = ? AND f.status = 'active' AND f.username IS NOT NULL ORDER BY f.xp DESC, f.username", array_fill(0, 5, $u['id']))->fetchAll();
            send_json(['ok' => true, 'friends' => array_map(fn($x) => ['username' => $x['username'], 'avatar' => $x['avatar'], 'xp' => (int)$x['xp'], 'rank' => gk_rank((int)$x['xp']), 'level' => (int)$x['max_level'],
                'survival' => (int)$x['survival_best'], 'w' => (int)$x['w'], 'l' => (int)$x['l'], 'd' => (int)$x['d'], 'back' => (bool)$x['back']], $rows)]);

        case 'friends.search':
            $u = writer();
            if (too_many_attempts('search', 60, 5)) fail('rate_limited', 429);
            record_attempt('search');
            $term = trim((string)(body()['q'] ?? ''));
            if (!preg_match('/^[A-Za-z0-9_]{2,20}$/', $term)) send_json(['ok' => true, 'players' => []]);
            $rows = q('SELECT u.username, u.avatar, u.xp, f.friend_id IS NOT NULL AS friend FROM ' . t('users') . ' u LEFT JOIN ' . t('friends') . " f ON f.friend_id = u.id AND f.user_id = ?
                WHERE u.username LIKE ? ESCAPE '\\\\' AND u.id <> ? AND u.status = 'active' ORDER BY u.username LIMIT 20", [$u['id'], str_replace('_', '\\_', $term) . '%', $u['id']])->fetchAll();
            send_json(['ok' => true, 'players' => array_map(fn($x) => ['username' => $x['username'], 'avatar' => $x['avatar'], 'rank' => gk_rank((int)$x['xp']), 'friend' => (bool)$x['friend']], $rows)]);

        case 'friends.add':
        case 'friends.remove':
            $u = writer();
            $id = gk_friend_id((int)$u['id'], (string)(body()['username'] ?? ''));
            if ($r === 'friends.remove') {
                q('DELETE FROM ' . t('friends') . ' WHERE user_id = ? AND friend_id = ?', [$u['id'], $id]);
                send_json(['ok' => true]);
            }
            if ((int)q('SELECT COUNT(*) FROM ' . t('friends') . ' WHERE user_id = ?', [$u['id']])->fetchColumn() >= GK_MAX_FRIENDS) fail('too_many_friends', 422);
            q('INSERT IGNORE INTO ' . t('friends') . ' (user_id, friend_id, created_at) VALUES (?,?,?)', [$u['id'], $id, now_utc()]);
            send_json(['ok' => true, 'newBadges' => gk_award_badges((int)$u['id'])]);

        case 'room.hello':
            // "I am in this room": answers with the usernames of the other signed-in players sitting there
            $u = writer();
            $room = (string)(body()['room'] ?? '');
            if (!preg_match('/^[A-Za-z0-9]{4,12}$/', $room)) fail('bad_request', 422);
            q('DELETE FROM ' . t('presence') . ' WHERE seen_at < ?', [gmdate('Y-m-d H:i:s', time() - 86400)]);
            q('INSERT INTO ' . t('presence') . ' (room, user_id, seen_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE seen_at = VALUES(seen_at)', [$room, $u['id'], now_utc()]);
            $rows = q('SELECT o.username, o.avatar, o.xp, f.friend_id IS NOT NULL AS friend FROM ' . t('presence') . ' p JOIN ' . t('users') . " o ON o.id = p.user_id AND o.status = 'active' AND o.username IS NOT NULL
                LEFT JOIN " . t('friends') . ' f ON f.user_id = ? AND f.friend_id = o.id WHERE p.room = ? AND p.user_id <> ? AND p.seen_at > ? LIMIT 8', [$u['id'], $room, $u['id'], gmdate('Y-m-d H:i:s', time() - 6 * 3600)])->fetchAll();
            send_json(['ok' => true, 'players' => array_map(fn($x) => ['username' => $x['username'], 'avatar' => $x['avatar'], 'rank' => gk_rank((int)$x['xp']), 'friend' => (bool)$x['friend']], $rows)]);

        case 'invite.send':
            // Only who has been added as a friend by the other can invite them: nobody gets invitations from strangers
            $u = writer();
            $b = body();
            $room = (string)($b['room'] ?? '');
            if (!preg_match('/^[A-Za-z0-9]{4,12}$/', $room)) fail('bad_request', 422);
            $id = gk_friend_id((int)$u['id'], (string)($b['username'] ?? ''));
            if (!q('SELECT 1 FROM ' . t('friends') . ' WHERE user_id = ? AND friend_id = ?', [$u['id'], $id])->fetchColumn()) fail('not_found', 404);
            if (!q('SELECT 1 FROM ' . t('friends') . ' WHERE user_id = ? AND friend_id = ?', [$id, $u['id']])->fetchColumn()) fail('not_mutual', 403);
            if ((int)q('SELECT COUNT(*) FROM ' . t('invites') . ' WHERE from_id = ? AND created_at > ?', [$u['id'], gmdate('Y-m-d H:i:s', time() - 3600)])->fetchColumn() >= 30) fail('rate_limited', 429);
            q('INSERT IGNORE INTO ' . t('invites') . ' (from_id, to_id, room, created_at) VALUES (?,?,?,?)', [$u['id'], $id, $room, now_utc()]);
            send_json(['ok' => true]);

        case 'invites':
            only('GET');
            $u = require_user();
            q('DELETE FROM ' . t('invites') . ' WHERE created_at < ?', [gmdate('Y-m-d H:i:s', time() - 3600)]);
            $rows = q('SELECT i.id, i.room, i.created_at, f.username, f.avatar FROM ' . t('invites') . ' i JOIN ' . t('users') . " f ON f.id = i.from_id AND f.status = 'active' WHERE i.to_id = ? AND i.created_at > ? ORDER BY i.id DESC LIMIT 10",
                [$u['id'], gmdate('Y-m-d H:i:s', time() - 900)])->fetchAll();
            send_json(['ok' => true, 'invites' => array_map(fn($x) => ['id' => (int)$x['id'], 'room' => $x['room'], 'from' => $x['username'], 'avatar' => $x['avatar'], 'at' => $x['created_at']], $rows)]);

        case 'invite.done':
            $u = writer();
            q('DELETE FROM ' . t('invites') . ' WHERE id = ? AND to_id = ?', [(int)(body()['id'] ?? 0), $u['id']]);
            send_json(['ok' => true]);

        case 'board.daily':
            // Today's challenge: the fastest among who solved it, by username. The player is always in the list
            only('GET');
            if (!gk('daily')) fail('not_found', 404);
            $me = current_user();
            $mine = $me ? (int)$me['id'] : 0;
            $rows = q('SELECT u.id, u.username, u.avatar, r.stars, r.seconds, EXISTS(SELECT 1 FROM ' . t('friends') . ' f WHERE f.user_id = ? AND f.friend_id = u.id) AS friend
                FROM ' . t('results') . ' r JOIN ' . t('users') . " u ON u.id = r.user_id AND u.status = 'active' AND u.username IS NOT NULL
                WHERE r.mode = 'daily' AND r.day = ? AND r.outcome = 'win' AND r.xp > 0 AND r.seconds >= " . GK_MIN_WIN_SECONDS . " ORDER BY r.stars DESC, r.seconds, r.played_at LIMIT 500", [$mine, gmdate('Y-m-d')])->fetchAll();
            $out = [];
            foreach ($rows as $i => $x) {
                if ($i >= 30 && (int)$x['id'] !== $mine && !$x['friend']) continue;
                $out[] = ['pos' => $i + 1, 'username' => $x['username'], 'avatar' => $x['avatar'], 'stars' => (int)$x['stars'], 'seconds' => (int)$x['seconds'], 'me' => (int)$x['id'] === $mine, 'friend' => (bool)$x['friend']];
            }
            send_json(['ok' => true, 'day' => gmdate('Y-m-d'), 'rows' => $out]);
    }
    fail('not_found', 404);
}
