<?php
/**
 * The admin area of Illerom (/admin/): what its page and its API share. Signing in, the session, the limits on attempts
 * and the connection to the database of every project.
 *
 * Who may enter: the addresses in admin/credentials.php ('admins'). Signing in sends a code of 6 digits to the address,
 * valid 10 minutes; the session is a signed cookie (HttpOnly, SameSite=Strict, only for /admin/) that lasts 12 hours.
 * Nothing is kept on the server but the attempts (admin/.limits.json, blocked from the browser like every dot file).
 */

declare(strict_types=1);

defined('ROOT') || define('ROOT', dirname(__DIR__));
const ADMIN_COOKIE = 'illerom_admin';
const ADMIN_HOURS = 12;
const ADMIN_CODE_MINUTES = 10;
const ADMIN_LIMITS = __DIR__ . '/.limits.json';

/** admin/credentials.php: ['admins' => [emails], 'secret' => at least 32 random characters]. */
function admin_config(): array
{
    static $c = null;
    if ($c !== null) return $c;
    $f = __DIR__ . '/credentials.php';
    $c = is_file($f) ? (require $f) : [];
    $c = is_array($c) ? $c : [];
    $c['admins'] = array_values(array_filter(array_map(fn($e) => mb_strtolower(trim((string)$e)), (array)($c['admins'] ?? []))));
    $c['secret'] = (string)($c['secret'] ?? '');
    return $c;
}

function admin_ready(): bool
{
    $c = admin_config();
    return $c['admins'] && strlen($c['secret']) >= 32;
}

function admin_is_https(): bool
{
    return ($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https' || ($_SERVER['SERVER_PORT'] ?? '') === '443';
}

function b64u(string $s): string
{
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

function unb64u(string $s): string
{
    return (string)base64_decode(strtr($s, '-_', '+/'));
}

/** A value signed with the secret: payload.signature. */
function admin_sign(array $data): string
{
    $p = b64u(json_encode($data, JSON_UNESCAPED_SLASHES));
    return $p . '.' . b64u(hash_hmac('sha256', $p, admin_config()['secret'], true));
}

function admin_unsign(string $v): ?array
{
    if (!admin_ready() || !preg_match('/^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/', $v, $m)) return null;
    $want = b64u(hash_hmac('sha256', $m[1], admin_config()['secret'], true));
    if (!hash_equals($want, $m[2])) return null;
    $d = json_decode(unb64u($m[1]), true);
    return is_array($d) && (int)($d['exp'] ?? 0) > time() ? $d : null;
}

function admin_cookie(string $name, string $value, int $expires): void
{
    setcookie($name, $value, ['expires' => $expires, 'path' => '/admin/', 'secure' => admin_is_https(), 'httponly' => true, 'samesite' => 'Strict']);
}

/** The email of the administrator signed in, or null. Still in the list: who is taken out of it is out at once. */
function admin_current(): ?string
{
    $d = admin_unsign((string)($_COOKIE[ADMIN_COOKIE] ?? ''));
    if (!$d || ($d['k'] ?? '') !== 'session') return null;
    $email = (string)($d['email'] ?? '');
    return in_array($email, admin_config()['admins'], true) ? $email : null;
}

function admin_sign_in(string $email): void
{
    $exp = time() + ADMIN_HOURS * 3600;
    admin_cookie(ADMIN_COOKIE, admin_sign(['k' => 'session', 'email' => $email, 'exp' => $exp]), $exp);
}

function admin_sign_out(): void
{
    admin_cookie(ADMIN_COOKIE, '', time() - 3600);
    admin_cookie(ADMIN_COOKIE . '_code', '', time() - 3600);
}

/** Attempts in the last $minutes for $key (an IP or an address); $add counts one more. */
function admin_attempts(string $key, int $minutes, bool $add = false): int
{
    $fp = @fopen(ADMIN_LIMITS, 'c+');
    if (!$fp) return 0;
    flock($fp, LOCK_EX);
    $all = json_decode((string)stream_get_contents($fp), true) ?: [];
    $now = time();
    foreach ($all as $k => $times) {
        $all[$k] = array_values(array_filter((array)$times, fn($t) => $t > $now - 86400));
        if (!$all[$k]) unset($all[$k]);
    }
    $h = hash('sha256', $key);
    if ($add) $all[$h][] = $now;
    $n = count(array_filter($all[$h] ?? [], fn($t) => $t > $now - $minutes * 60));
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($all));
    flock($fp, LOCK_UN);
    fclose($fp);
    return $n;
}

function admin_lang(): string
{
    $q = (string)($_GET['lang'] ?? '');
    if ($q === 'it' || $q === 'en') return $q;
    foreach (explode(',', strtolower((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''))) as $l) {
        $l = substr(trim($l), 0, 2);
        if ($l === 'it' || $l === 'en') return $l;
    }
    return 'en';
}

// ---------------------------------------------------------------- the databases of the projects

/**
 * The settings of the database of a project, from its credentials.php (the same names in every project), or null.
 * Read in the scope of this function: nothing else of that file leaks out.
 */
function project_db_settings(string $slug, string $defaultPrefix): ?array
{
    $file = ROOT . "/$slug/credentials.php";
    if (!preg_match('/^[a-z0-9-]+$/', $slug) || !is_file($file)) return null;
    $localhost_db = $username_db = $password_db = $database_name = null;
    $table_prefix = $defaultPrefix;
    $admin_emails = $master_emails = [];
    require $file;
    if (!$localhost_db || !$username_db || !$database_name) return null;
    $prefix = is_string($table_prefix) && preg_match('/^[A-Za-z0-9_]{0,20}$/', $table_prefix) ? $table_prefix : $defaultPrefix;
    $host = (string)$localhost_db;
    $port = 3306;
    if (preg_match('/^(.+):(\d+)$/', $host, $m)) [$host, $port] = [$m[1], (int)$m[2]];
    return ['host' => $host, 'port' => $port, 'name' => (string)$database_name, 'user' => (string)$username_db, 'pass' => (string)$password_db,
        'prefix' => $prefix, 'admins' => array_values(array_filter(array_map(fn($e) => mb_strtolower(trim((string)$e)), array_merge((array)$admin_emails, (array)$master_emails))))];
}

/** A connection to the database of a project (kept for the request), or null when it is not configured or down. */
function project_pdo(string $slug, string $defaultPrefix): ?PDO
{
    static $memo = []; // several projects share a database: one connection each
    $c = project_db_settings($slug, $defaultPrefix);
    if (!$c) return null;
    $slug = "{$c['user']}@{$c['host']}:{$c['port']}/{$c['name']}";
    if (array_key_exists($slug, $memo)) return $memo[$slug];
    try {
        $pdo = new PDO("mysql:host={$c['host']};port={$c['port']};dbname={$c['name']};charset=utf8mb4", $c['user'], $c['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_TIMEOUT => 5,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
        return $memo[$slug] = $pdo;
    } catch (Throwable $e) {
        error_log("[admin] database: " . get_class($e) . ' ' . $e->getMessage());
        return $memo[$slug] = null;
    }
}
