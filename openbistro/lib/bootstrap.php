<?php
/**
 * OpenBistro — bootstrap of the API.
 *
 * Tables, orders and menu of restaurants, bars and pubs. Every venue is an instance of its own, with its own people.
 *
 * Accounts (users.role):  1 person · 10 master administrator (the addresses in $master_emails of credentials.php)
 *   They have no passwords: a code sent by email, Google or SavAccount (../identity/). Who may open a venue is a rule the
 *   administrators choose (open_rule) and, for a single account, users.can_create.
 * People of a venue (members.role): owner, manager, waiter, kitchen, cashier: what each one may do is in lib/venues.php.
 *
 * Errors are sent as codes: the app translates them (err_* in assets/i18n.js).
 */

declare(strict_types=1);

require_once __DIR__ . '/admin-log.php';

const APP_NAME = 'OpenBistro';
const APP_FOLDER = 'openbistro';
const AUTH_COOKIE = 'openbistro_auth';
const CODE_COOKIE = 'openbistro_code';
const SCHEMA_VERSION = 16;
const LANGS = ['en', 'it'];
const ROLE_PERSON = 1;
const ROLE_MASTER = 10;
const SESSION_DAYS = 90;      // since the last visit
const CODE_MINUTES = 15;
const CODE_TRIES = 5;

// ---------- Configuration ----------

function credentials_file(): string
{
    return getenv('OPENBISTRO_CREDENTIALS') ?: dirname(__DIR__) . '/credentials.php';
}

/** Reads credentials.php (see credentials-sample.php). Null when the app is not installed yet. */
function credentials(): ?array
{
    static $cfg = false;
    if ($cfg !== false) return $cfg;
    $file = credentials_file();
    if (!is_file($file)) return $cfg = null;
    $localhost_db = $username_db = $password_db = $database_name = null;
    $table_prefix = 'ob_';
    $debug = false;
    $mail_config = null;
    $google_client_id = $savaccount_client_id = $savaccount_client_secret = '';
    $master_emails = [];
    require $file;
    if (!$localhost_db || !$username_db || !$database_name) return $cfg = null;
    return $cfg = [
        'host' => (string)$localhost_db,
        'user' => (string)$username_db,
        'pass' => (string)$password_db,
        'name' => (string)$database_name,
        'prefix' => (string)($table_prefix ?: 'ob_'),
        'debug' => (bool)$debug,
        'google_client_id' => trim((string)$google_client_id),
        'savaccount_client_id' => trim((string)$savaccount_client_id),
        'savaccount_client_secret' => trim((string)$savaccount_client_secret),
        'mail' => $mail_config === false ? false : (is_array($mail_config) ? $mail_config : null),
        'master_emails' => array_values(array_filter(array_map(fn($e) => mb_strtolower(trim((string)$e)), (array)$master_emails))),
    ];
}

function config_value(string $key, $default = null)
{
    $c = credentials();
    return $c[$key] ?? $default;
}

/** Table name with prefix, already quoted: t('users') -> `ob_users`. */
function t(string $name): string
{
    $prefix = (string)config_value('prefix', 'ob_');
    if (!preg_match('/^[A-Za-z0-9_]{0,20}$/', $prefix)) throw new RuntimeException('Invalid table prefix');
    return '`' . $prefix . $name . '`';
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) return $pdo;
    $c = credentials();
    if (!$c) throw new RuntimeException('not_installed');
    $host = $c['host'];
    $port = 3306;
    if (preg_match('/^(.+):(\d+)$/', $host, $m)) {
        $host = $m[1];
        $port = (int)$m[2];
    }
    $pdo = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $c['name']), $c['user'], $c['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 10,
    ]);
    $pdo->exec("SET time_zone = '+00:00'");
    try {
        $v = (int)$pdo->query('SELECT v FROM ' . t('meta') . " WHERE k = 'schema_version'")->fetchColumn();
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S02') throw $e;
        $v = 0;
    }
    if ($v < SCHEMA_VERSION) {
        require_once __DIR__ . '/schema.php';
        install_schema($pdo, $c['prefix'], $v);
    }
    return $pdo;
}

/** Runs a query with its arguments. */
function q(string $sql, array $args = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}

/** Runs $f in a transaction. fail() inside it rolls back. Two that wait for each other: the one the database stops is run again. */
function atomic(callable $f)
{
    for ($try = 1; ; $try++) {
        db()->beginTransaction();
        try {
            $r = $f();
            db()->commit();
            return $r;
        } catch (Throwable $e) {
            if (db()->inTransaction()) db()->rollBack();
            if (!($e instanceof PDOException && in_array($e->errorInfo[1] ?? 0, [1213, 1205], true)) || $try === 3) throw $e;
            usleep(random_int(20000, 80000));
        }
    }
}

function now_utc(): string
{
    return gmdate('Y-m-d H:i:s');
}

function iso(?string $utc): ?string
{
    return $utc ? gmdate('Y-m-d\TH:i:s\Z', strtotime($utc . ' UTC')) : null;
}

function is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') return true;
    if (($_SERVER['SERVER_PORT'] ?? '') === '443') return true;
    return strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
}

function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
}

/** Folder of the project (e.g. "/openbistro/"), also when the request is for one of the folders inside it. */
function app_base_path(): string
{
    $dir = dirname(str_replace('\\', '/', (string)($_SERVER['SCRIPT_NAME'] ?? '/')));
    $dir = rtrim((string)preg_replace('#/(api/v1|api|app|m|t)$#', '', $dir), '/');
    return $dir === '' ? '/' : $dir . '/';
}

/** Absolute URL of the project (the app is in app/). It goes into the emails, so only a host of this site is accepted, never a made-up Host header. */
function app_url(): string
{
    static $url = null;
    if ($url !== null) return $url;
    if (PHP_SAPI === 'cli' || !isset($_SERVER['HTTP_HOST'])) return $url = 'https://www.illerom.eu/' . APP_FOLDER . '/';
    $host = preg_replace('/[^a-z0-9.:-]/i', '', (string)$_SERVER['HTTP_HOST']);
    $name = strtolower((string)preg_replace('/:\d+$/', '', $host));
    if (!in_array($name, ['www.illerom.eu', 'illerom.eu'], true) && !preg_match('/^(localhost|127\.0\.0\.1|[a-z0-9-]+(\.[a-z0-9-]+)*\.(localhost|test))$/', $name)) $host = 'www.illerom.eu';
    return $url = (is_https() ? 'https://' : 'http://') . $host . app_base_path();
}

/** The language of the request: the X-Lang header of the app, then the browser. */
function lang(): string
{
    $l = strtolower(substr((string)($_SERVER['HTTP_X_LANG'] ?? ''), 0, 2));
    if (in_array($l, LANGS, true)) return $l;
    return stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0 ? 'it' : 'en';
}

// ---------- JSON helpers ----------

function send_json($data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('OpenBistro-Version: ' . app_version()); // an open page sees that a new one is out
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $errorCode, int $code = 400): void
{
    try {
        if (credentials() && db()->inTransaction()) db()->rollBack();
    } catch (Throwable $e) { /* no database */
    }
    send_json(['ok' => false, 'error' => $errorCode], $code);
}

function body(): array
{
    static $b = null;
    if ($b !== null) return $b;
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return $b = [];
    $d = json_decode($raw, true);
    if (!is_array($d)) fail('bad_request', 400);
    return $b = $d;
}

/** A list of the body: only when it is one, and never longer than $max. */
function rows(array $src, string $key, int $max): array
{
    $v = $src[$key] ?? [];
    if (!is_array($v)) return [];
    if (count($v) > $max) fail('too_many', 422);
    return array_values($v);
}

/** Trimmed string on one line, without control characters, cut at $max characters. */
function s(array $src, string $key, int $max = 255): string
{
    $v = $src[$key] ?? '';
    if (!is_string($v) && !is_numeric($v)) $v = '';
    $v = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string)$v) ?? '');
    return mb_substr($v, 0, $max);
}

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
}

// ---------- Sessions (HttpOnly cookie, only the SHA-256 of the token is stored) ----------

function put_cookie(string $name, string $value, int $expires): void
{
    setcookie($name, $value, ['expires' => $expires, 'path' => app_base_path(), 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
}

function create_auth_session(int $userId): string
{
    $token = bin2hex(random_bytes(32));
    $csrf = bin2hex(random_bytes(24));
    $expires = time() + SESSION_DAYS * 86400;
    q('DELETE FROM ' . t('auth_tokens') . ' WHERE expires_at < UTC_TIMESTAMP()');
    q('INSERT INTO ' . t('auth_tokens') . ' (token_hash, user_id, csrf_token, created_at, last_seen_at, expires_at) VALUES (?,?,?,?,?,?)',
        [hash('sha256', $token), $userId, $csrf, now_utc(), now_utc(), gmdate('Y-m-d H:i:s', $expires)]);
    put_cookie(AUTH_COOKIE, $token, $expires);
    promote_master($userId);
    return $csrf;
}

function destroy_auth_session(): void
{
    $token = $_COOKIE[AUTH_COOKIE] ?? '';
    if (is_string($token) && $token !== '') q('DELETE FROM ' . t('auth_tokens') . ' WHERE token_hash = ?', [hash('sha256', $token)]);
    put_cookie(AUTH_COOKIE, '', time() - 3600);
}

function current_user(): ?array
{
    static $cached = false;
    if ($cached !== false) return $cached;
    $token = $_COOKIE[AUTH_COOKIE] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) return $cached = null;
    $u = q('SELECT u.*, a.csrf_token, a.last_seen_at AS token_seen FROM ' . t('auth_tokens') . ' a
        JOIN ' . t('users') . ' u ON u.id = a.user_id WHERE a.token_hash = ? AND a.expires_at > UTC_TIMESTAMP()', [hash('sha256', $token)])->fetch();
    if (!$u) return $cached = null;
    if (strtotime($u['token_seen'] . ' UTC') < time() - 3600) { // still used: it lasts longer
        $expires = time() + SESSION_DAYS * 86400;
        q('UPDATE ' . t('auth_tokens') . ' SET last_seen_at = ?, expires_at = ? WHERE token_hash = ?', [now_utc(), gmdate('Y-m-d H:i:s', $expires), hash('sha256', $token)]);
        put_cookie(AUTH_COOKIE, $token, $expires);
    }
    unset($u['token_seen']);
    $u['id'] = (int)$u['id'];
    $u['role'] = (int)$u['role'];
    return $cached = $u;
}

/** The addresses of $master_emails become master administrators when they sign in (the address is always confirmed by then). */
function promote_master(int $uid): void
{
    $list = (array)config_value('master_emails', []);
    $u = user_row($uid);
    if ($u && $u['email_verified_at'] && (int)$u['role'] < ROLE_MASTER && in_array(mb_strtolower((string)$u['email']), $list, true)) {
        q('UPDATE ' . t('users') . ' SET role = ? WHERE id = ?', [ROLE_MASTER, $uid]);
    }
}

function user_row(int $id): array
{
    return q('SELECT * FROM ' . t('users') . ' WHERE id = ?', [$id])->fetch() ?: [];
}

/** Who may open a venue: everybody, whoever is accepted after asking, only the accounts turned on by hand, nobody. */
const OPEN_RULES = ['all', 'ask', 'picked', 'none'];
/** What an administrator decides for one account (users.can_create): as the rule says, yes, never. */
const OPEN_OWN = ['rule', 'yes', 'no'];

/** The rule of now. On request, as long as nobody has chosen. */
function open_rule(): string
{
    static $rule = null;
    if ($rule === null) {
        $v = q('SELECT v FROM ' . t('meta') . " WHERE k = 'open_rule'")->fetchColumn();
        $rule = in_array($v, OPEN_RULES, true) ? $v : 'ask';
    }
    return $rule;
}

/** While nobody may, not even the accounts turned on by hand may: only the administrators. */
function may_open(array $u): bool
{
    if ((int)$u['role'] >= ROLE_MASTER) return true;
    $own = OPEN_OWN[(int)$u['can_create']] ?? 'rule';
    return $own !== 'no' && open_rule() !== 'none' && ($own === 'yes' || open_rule() === 'all');
}

/** How many venues each account may own, chosen by the administrators; 0: no limit. */
function max_venues(): int
{
    static $n = null;
    if ($n === null) {
        $v = q('SELECT v FROM ' . t('meta') . " WHERE k = 'max_venues'")->fetchColumn();
        $n = $v === false ? MAX_VENUES : max(0, (int)$v);
    }
    return $n;
}

/** The limit of this account: its own (users.max_venues) or the one of everybody; 0 for the administrators, who have none. */
function venues_limit(array $u): int
{
    if ((int)$u['role'] >= ROLE_MASTER) return 0;
    return isset($u['max_venues']) ? (int)$u['max_venues'] : max_venues();
}

/** A limit as it is sent by the page of the administrators. */
function clean_limit($n): int
{
    if (!is_int($n) || $n < 0 || $n > 1000) fail('bad_request', 422);
    return $n;
}

function may_ask(array $u): bool
{
    return (int)$u['role'] < ROLE_MASTER && (int)$u['can_create'] === 0 && open_rule() === 'ask';
}

function public_user(array $u): array
{
    return [
        'id' => (int)$u['id'],
        'name' => $u['name'],
        'email' => $u['email'],
        'picture' => function_exists('ident_picture') ? ident_picture($u) : null,
        'lang' => $u['ui_lang'],
        'master' => (int)$u['role'] >= ROLE_MASTER,
        'canCreate' => may_open($u),
        'canAsk' => may_ask($u),
        'openRule' => open_rule(),
        'maxVenues' => venues_limit($u),
        'canApi' => (bool)$u['can_api'] || (int)$u['role'] >= ROLE_MASTER,
        'savLinked' => !empty($u['sav_sub']),
        'googleLinked' => !empty($u['google_sub']),
        'created' => iso($u['created_at']),
    ];
}

// ---------- Google ----------

/** Who holds this ID token: the endpoint of Google checks its signature, here the audience, the issuer, the expiry and the email. */
function verify_google_token(string $credential): array
{
    $client = (string)config_value('google_client_id', '');
    if ($client === '') fail('google_token', 400);
    if (strlen($credential) > 4096 || !preg_match('/^[\w-]+\.[\w-]+\.[\w-]+$/', $credential)) fail('google_token', 422);
    $c = curl_init((getenv('GOOGLE_TOKENINFO') ?: 'https://oauth2.googleapis.com/tokeninfo') . '?id_token=' . rawurlencode($credential)); // another address in the local tests only
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 5]);
    $raw = curl_exec($c);
    $d = (int)curl_getinfo($c, CURLINFO_RESPONSE_CODE) === 200 ? json_decode((string)$raw, true) : null;
    if (!is_array($d) || empty($d['sub']) || !hash_equals($client, (string)($d['aud'] ?? ''))
        || !in_array($d['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true) || (int)($d['exp'] ?? 0) < time()) fail('google_token', 401);
    if (empty($d['email']) || !in_array($d['email_verified'] ?? '', ['true', true, 1, '1'], true)) fail('google_email', 401);
    return ['sub' => substr((string)$d['sub'], 0, 64), 'email' => mb_strtolower((string)$d['email']), 'name' => mb_substr(trim((string)($d['name'] ?? '')), 0, 60)];
}

/** $noName: the few calls of an account that has not said its name yet. */
function require_user(bool $noName = false): array
{
    $u = current_user();
    if (!$u) fail('unauthenticated', 401);
    if ($u['status'] !== 'active') fail('disabled', 403);
    if (!$noName && $u['name'] === null) fail('name_required', 403);
    admin_log_actor((int)$u['id']); // the log of the administrators, when this is an admin.* route
    return $u;
}

function require_csrf(array $u): void
{
    $sent = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if ($sent === '' || !hash_equals((string)$u['csrf_token'], $sent)) fail('csrf', 403);
}

// ---------- Rate limiting ----------

/** By IP address, or by $key. The people of a venue share one network: the limits of identity.php are raised. */
function too_many_attempts(string $kind, int $max, int $minutes, ?string $key = null): bool
{
    $max = max($max, ['register' => 40, 'verify_mail' => 20, 'login' => 30, 'sav' => 60][$kind] ?? 0);
    return (int)q('SELECT COUNT(*) FROM ' . t('attempts') . ' WHERE kind = ? AND ip = ? AND created_at > ?',
            [$kind, $key ?? client_ip(), gmdate('Y-m-d H:i:s', time() - $minutes * 60)])->fetchColumn() >= $max;
}

function record_attempt(string $kind, ?string $key = null): void
{
    q('DELETE FROM ' . t('attempts') . ' WHERE created_at < ?', [gmdate('Y-m-d H:i:s', time() - 86400)]); // kept 24 hours at most (privacy notice)
    q('INSERT INTO ' . t('attempts') . ' (kind, ip, created_at) VALUES (?,?,?)', [$kind, $key ?? client_ip(), now_utc()]);
}

require_once __DIR__ . '/version.php';
require_once __DIR__ . '/mail.php';
require_once __DIR__ . '/venues.php';
require_once __DIR__ . '/work.php';
require_once __DIR__ . '/taxes.php';
require_once __DIR__ . '/menu.php';
require_once __DIR__ . '/rooms.php';
require_once __DIR__ . '/charges.php';
require_once __DIR__ . '/orders.php';
require_once __DIR__ . '/seating.php';
require_once __DIR__ . '/bill.php';
require_once __DIR__ . '/slip.php';
require_once __DIR__ . '/bookings.php';
require_once __DIR__ . '/open-api.php';
require_once __DIR__ . '/stats.php';
require_once __DIR__ . '/shifts.php';
