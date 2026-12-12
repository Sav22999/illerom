<?php
/**
 * Backups of the site: every database and every file of SavOffice, encrypted, the last few kept. See README.md.
 *
 * Once a day (from backup_hour, Europe/Rome) a new backup starts:
 *   1. the databases: one file per database found in the credentials.php of the projects (the same database is dumped
 *      once), db-<database>-<stamp>.sql.gz.enc: SQL (tables, rows, views) compressed with gzip;
 *   2. the files: the storage folder of SavDrive, which holds the files of every app of SavOffice (apps/ inside it, see
 *      ../identity/storage.php), plus what is still in the old folders of the apps: files-<stamp>.tar.enc, a tar.
 * Every file is encrypted as `openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -md sha256` does, with backup_password of
 * cron/credentials.php, so it opens anywhere without this code:
 *   openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 -in db-….sql.gz.enc | gunzip > db.sql
 *   openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 -in files-….tar.enc | tar -x
 * The last backup_keep backups of each kind are kept (7), the older ones deleted once a new one is complete.
 *
 * It works for at most backup_seconds per call, then stops and goes on at the next call, where it left off: the hosting
 * stops long requests, and a big storage folder does not fit in one. It is one of the jobs of savoffice-checks.php (every
 * 30 minutes): nothing else to schedule. Until a backup is complete it is a ".part" file, never counted as a backup.
 * Each call writes whole gzip members and whole AES blocks and saves where it is; a call stopped half-way is undone by
 * the next one (the file is cut back to the size saved), so the result is the same as one long run.
 *
 *   URL:          https://www.illerom.eu/cron/backup.php?key=SECRET_KEY  (&force=1: start a new backup now)
 *   Command line: php backup.php [--force]
 *
 * cron/credentials.php: backup_password (required, at least 16 characters: without it nothing is backed up; lose it and
 * the backups cannot be opened), backup_dir (default cron/backups/; better a folder outside the site), backup_keep (7),
 * backup_files (true: the files too), backup_hour (3), backup_seconds (200).
 */

declare(strict_types=1);

require_once __DIR__ . '/../identity/storage.php';

const BACKUP_ITER = 200000;   // PBKDF2 rounds, as in the openssl command above
const ROWS_PER_QUERY = 500;   // rows read at a time (fewer for tables with pictures, see dump_table)
const STATEMENT_BYTES = 1048576; // an INSERT holds rows up to about 1 MB
const READ_BYTES = 4194304;   // a piece of a file

header('Content-Type: application/json');
header('X-Robots-Tag: noindex, nofollow');
date_default_timezone_set('Europe/Rome');

function finish_backup(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
    exit($status === 200 ? 0 : 1);
}

$cron = is_file(__DIR__ . '/credentials.php') ? require __DIR__ . '/credentials.php' : [];
if (!is_array($cron)) $cron = [];
if (PHP_SAPI !== 'cli') {
    $key = (string)($cron['cron_key'] ?? '');
    if (strlen($key) < 32) finish_backup(503, ['error' => 'cron_key is not configured']);
    if (!hash_equals($key, (string)($_GET['key'] ?? ''))) finish_backup(403, ['error' => 'forbidden']);
}
$password = (string)($cron['backup_password'] ?? '');
if (strlen($password) < 16) finish_backup(503, ['error' => 'backup_password is not configured (at least 16 characters, in cron/credentials.php)']);
if (!function_exists('openssl_encrypt') || !function_exists('deflate_init')) finish_backup(503, ['error' => 'the openssl and zlib extensions of PHP are needed']);

$dir = rtrim((string)($cron['backup_dir'] ?? '') ?: __DIR__ . '/backups', '/\\');
$keep = max(1, (int)($cron['backup_keep'] ?? 7));
$withFiles = (bool)($cron['backup_files'] ?? true);
$hour = max(0, min(23, (int)($cron['backup_hour'] ?? 3)));
$force = PHP_SAPI === 'cli' ? in_array('--force', $argv ?? [], true) : !empty($_GET['force']);

@set_time_limit(0);
ignore_user_abort(true);
$seconds = max(20, (int)($cron['backup_seconds'] ?? 200));
$limit = (int)ini_get('max_execution_time');
if ($limit > 0) $seconds = min($seconds, max(10, $limit - 10)); // when the hosting does not let the limit go
define('DEADLINE', microtime(true) + $seconds);

function out_of_time(): bool
{
    return microtime(true) > DEADLINE;
}

// ---------------------------------------------------------------- the folder, the lock, the state

if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) finish_backup(500, ['error' => 'the backup folder cannot be created']);
if (!is_file("$dir/.htaccess")) @file_put_contents("$dir/.htaccess", "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
$work = "$dir/.work";
if (!is_dir($work) && !@mkdir($work, 0750, true) && !is_dir($work)) finish_backup(500, ['error' => 'the backup folder is not writable']);
$lock = fopen("$work/lock", 'c');
if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) finish_backup(200, ['ok' => true, 'skipped' => 'still running']);

function load_state(string $work): array
{
    $s = is_file("$work/state.json") ? json_decode((string)file_get_contents("$work/state.json"), true) : null;
    return is_array($s) ? $s : ['phase' => 'idle', 'last' => 0];
}

function save_state(string $work, array $s): void
{
    if (@file_put_contents("$work/state.json.tmp", json_encode($s, JSON_UNESCAPED_SLASHES)) === false || !@rename("$work/state.json.tmp", "$work/state.json")) {
        throw new RuntimeException('the backup folder is not writable');
    }
}

// ---------------------------------------------------------------- the encrypted stream (openssl enc compatible)

/**
 * AES-256-CBC with the key and IV of PBKDF2-SHA256 over a random salt, written as "Salted__" + salt + ciphertext, as
 * openssl enc -pbkdf2 does. With gzip, each call writes one gzip member: gunzip reads the members one after the other.
 * pause() keeps what is needed to go on (the last block, the bytes not yet a whole block, the size of the file).
 */
final class SealedFile
{
    private $fh;
    private string $key;
    private string $iv;
    private string $tail = '';
    private $z = null;
    private int $level;

    private function __construct($fh, string $key, string $iv, int $level)
    {
        $this->fh = $fh;
        $this->key = $key;
        $this->iv = $iv;
        $this->level = $level;
    }

    private static function derive(string $password, string $salt): array
    {
        $k = hash_pbkdf2('sha256', $password, $salt, BACKUP_ITER, 48, true);
        return [substr($k, 0, 32), substr($k, 32, 16)];
    }

    public static function create(string $path, string $password, int $level): self
    {
        $fh = @fopen($path, 'wb');
        if (!$fh) throw new RuntimeException('the backup folder is not writable');
        $salt = random_bytes(8);
        [$key, $iv] = self::derive($password, $salt);
        $f = new self($fh, $key, $iv, $level);
        $f->out('Salted__' . $salt);
        return $f;
    }

    public static function resume(string $path, string $password, array $st, int $level): self
    {
        $fh = @fopen($path, 'c+b');
        if (!$fh) throw new RuntimeException('the backup in progress cannot be opened');
        $head = (string)fread($fh, 16);
        if (strlen($head) !== 16 || strncmp($head, 'Salted__', 8) !== 0) throw new RuntimeException('the backup in progress is damaged');
        [$key] = self::derive($password, substr($head, 8, 8));
        ftruncate($fh, (int)$st['size']); // what a call stopped half-way wrote after the last pause goes
        fseek($fh, 0, SEEK_END);
        $f = new self($fh, $key, (string)hex2bin((string)$st['iv']), $level);
        $f->tail = (string)hex2bin((string)$st['tail']);
        return $f;
    }

    private function out(string $bytes): void
    {
        if ($bytes !== '' && fwrite($this->fh, $bytes) !== strlen($bytes)) throw new RuntimeException('the disk is full');
    }

    private function blocks(): void
    {
        $n = strlen($this->tail) - strlen($this->tail) % 16;
        if ($n === 0) return;
        $c = openssl_encrypt(substr($this->tail, 0, $n), 'aes-256-cbc', $this->key, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING, $this->iv);
        if ($c === false) throw new RuntimeException('encryption failed');
        $this->iv = substr($c, -16);
        $this->tail = (string)substr($this->tail, $n);
        $this->out($c);
    }

    private function push(string $data): void
    {
        $this->tail .= $data;
        if (strlen($this->tail) >= 1048576) $this->blocks();
    }

    public function write(string $data): void
    {
        if ($data === '') return;
        if ($this->level > 0) {
            if ($this->z === null) $this->z = deflate_init(ZLIB_ENCODING_GZIP, ['level' => $this->level]);
            $data = (string)deflate_add($this->z, $data, ZLIB_NO_FLUSH);
        }
        $this->push($data);
    }

    private function endMember(): void
    {
        if ($this->z === null) return;
        $this->push((string)deflate_add($this->z, '', ZLIB_FINISH));
        $this->z = null;
    }

    /** The end of this call: what the next one needs to go on. */
    public function pause(): array
    {
        $this->endMember();
        $this->blocks();
        fflush($this->fh);
        $size = (int)fstat($this->fh)['size'];
        fclose($this->fh);
        return ['iv' => bin2hex($this->iv), 'tail' => bin2hex($this->tail), 'size' => $size];
    }

    /** The end of the backup: the last block with its padding (PKCS#7). */
    public function finish(): void
    {
        $this->endMember();
        $this->blocks();
        $c = openssl_encrypt($this->tail, 'aes-256-cbc', $this->key, OPENSSL_RAW_DATA, $this->iv);
        if ($c === false) throw new RuntimeException('encryption failed');
        $this->out($c);
        fflush($this->fh);
        fclose($this->fh);
    }
}

// ---------------------------------------------------------------- the databases

/** The databases of the site: one entry per host and name, from the credentials.php of the projects (never cron/). */
function find_databases(): array
{
    $root = dirname(__DIR__);
    $read = static function (string $__file): array {
        $localhost_db = $username_db = $password_db = $database_name = null;
        require $__file;
        return [(string)$localhost_db, (string)$username_db, (string)$database_name];
    };
    $dbs = [];
    foreach (glob($root . '/*/credentials.php') ?: [] as $file) {
        if (basename(dirname($file)) === 'cron') continue;
        try {
            [$host, $user, $name] = $read($file);
        } catch (Throwable $e) {
            continue;
        }
        if ($host === '' || $user === '' || $name === '') continue;
        $id = strtolower($host) . '|' . $name;
        if (!isset($dbs[$id])) $dbs[$id] = ['file' => substr($file, strlen($root) + 1), 'name' => $name];
    }
    ksort($dbs);
    return array_values($dbs);
}

function connect_db(string $file): PDO
{
    $c = (static function (string $__file): array {
        $localhost_db = $username_db = $password_db = $database_name = null;
        require $__file;
        return [(string)$localhost_db, (string)$username_db, (string)$password_db, (string)$database_name];
    })(dirname(__DIR__) . '/' . $file);
    [$host, $user, $pass, $name] = $c;
    $port = 3306;
    if (preg_match('/^(.+):(\d+)$/', $host, $m)) [$host, $port] = [$m[1], (int)$m[2]];
    $pdo = new PDO("mysql:host=$host;port=$port;dbname=$name;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_STRINGIFY_FETCHES => true, // numbers exactly as the server writes them
        PDO::ATTR_TIMEOUT => 10,
    ]);
    $pdo->exec("SET time_zone = '+00:00'");
    $pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    $pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT'); // within a call, every table as at the same moment
    return $pdo;
}

function qi(string $name): string
{
    return '`' . str_replace('`', '``', $name) . '`';
}

/** Tables first, then views (which may read them). */
function list_tables(PDO $pdo): array
{
    $out = [];
    foreach (['BASE TABLE', 'VIEW'] as $type) {
        $st = $pdo->prepare('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = ? ORDER BY TABLE_NAME');
        $st->execute([$type]);
        foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $t) $out[] = ['name' => (string)$t, 'view' => $type === 'VIEW'];
    }
    return $out;
}

/**
 * One table, from where the last call left it ($pos: rows done, or the last key): CREATE first, then INSERTs.
 * Answers the new position, or null when the table is done.
 */
function dump_table(PDO $pdo, SealedFile $out, array $table, ?array $pos): ?array
{
    $t = $table['name'];
    if ($pos === null) {
        if ($table['view']) {
            $create = (string)($pdo->query('SHOW CREATE VIEW ' . qi($t))->fetch(PDO::FETCH_NUM)[1] ?? '');
            $create = (string)preg_replace('/\sDEFINER=`[^`]*`@`[^`]*`/', '', $create);
            $out->write("\n-- View $t\nDROP VIEW IF EXISTS " . qi($t) . ";\n$create;\n");
            return null;
        }
        $create = (string)($pdo->query('SHOW CREATE TABLE ' . qi($t))->fetch(PDO::FETCH_NUM)[1] ?? '');
        $out->write("\n-- Table $t\nDROP TABLE IF EXISTS " . qi($t) . ";\n$create;\n");
        $pos = ['rows' => 0, 'key' => null];
    }
    $st = $pdo->prepare('SELECT COLUMN_NAME, DATA_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION');
    $st->execute([$t]);
    $cols = $st->fetchAll(PDO::FETCH_KEY_PAIR);
    $binary = [];
    foreach ($cols as $c => $type) if (preg_match('/blob|binary|bit|geometry|point|linestring|polygon/i', (string)$type)) $binary[$c] = true;
    $st = $pdo->prepare("SELECT COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = 'PRIMARY' ORDER BY ORDINAL_POSITION");
    $st->execute([$t]);
    $pk = $st->fetchAll(PDO::FETCH_COLUMN);
    $byKey = count($pk) === 1 && !isset($binary[$pk[0]]); // one key: the next rows are found by it, however far
    $batch = $binary ? 20 : ROWS_PER_QUERY; // rows with pictures can be big
    $head = 'INSERT INTO ' . qi($t) . ' (' . implode(', ', array_map('qi', array_keys($cols))) . ') VALUES ';
    while (true) {
        if ($byKey) {
            $sql = 'SELECT * FROM ' . qi($t) . ($pos['key'] !== null ? ' WHERE ' . qi($pk[0]) . ' > ' . $pdo->quote((string)$pos['key']) : '') . ' ORDER BY ' . qi($pk[0]) . " LIMIT $batch";
        } else {
            $sql = 'SELECT * FROM ' . qi($t) . ($pk ? ' ORDER BY ' . implode(', ', array_map('qi', $pk)) : '') . " LIMIT $batch OFFSET " . (int)$pos['rows'];
        }
        $rows = $pdo->query($sql)->fetchAll();
        $stmt = '';
        foreach ($rows as $r) {
            $vals = [];
            foreach ($r as $c => $v) {
                if ($v === null) $vals[] = 'NULL';
                elseif (isset($binary[$c])) $vals[] = $v === '' ? "''" : '0x' . bin2hex((string)$v);
                else $vals[] = $pdo->quote((string)$v);
            }
            $stmt .= ($stmt === '' ? $head : ",\n") . '(' . implode(',', $vals) . ')';
            if (strlen($stmt) >= STATEMENT_BYTES) {
                $out->write($stmt . ";\n");
                $stmt = '';
            }
            $pos['rows']++;
            if ($byKey) $pos['key'] = $r[$pk[0]];
        }
        if ($stmt !== '') $out->write($stmt . ";\n");
        if (count($rows) < $batch) return null;
        if (out_of_time()) return $pos;
    }
}

/** The databases, from where the last call left them. Answers true when all are done. */
function backup_databases(array &$s, string $dir, string $work, string $password): bool
{
    while ($s['d'] < count($s['dbs'])) {
        $db = $s['dbs'][$s['d']];
        $part = "$dir/" . $db['out'] . '.part';
        $pdo = connect_db($db['file']);
        if (!isset($s['stream'])) {
            $out = SealedFile::create($part, $password, 6);
            $out->write("-- Backup of the database {$db['name']}, " . gmdate('Y-m-d H:i:s') . " UTC\n"
                . "SET NAMES utf8mb4;\nSET time_zone = '+00:00';\nSET FOREIGN_KEY_CHECKS = 0;\nSET UNIQUE_CHECKS = 0;\nSET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';\n");
            $s['tables'] = list_tables($pdo);
            $s['t'] = 0;
            $s['pos'] = null;
        } else {
            $out = SealedFile::resume($part, $password, $s['stream'], 6);
        }
        while ($s['t'] < count($s['tables'])) {
            $s['pos'] = dump_table($pdo, $out, $s['tables'][$s['t']], $s['pos']);
            if ($s['pos'] === null) $s['t']++;
            if (out_of_time() && $s['t'] < count($s['tables'])) {
                $s['stream'] = $out->pause();
                $pdo->exec('COMMIT');
                save_state($work, $s);
                return false;
            }
        }
        $out->write("\nSET FOREIGN_KEY_CHECKS = 1;\nSET UNIQUE_CHECKS = 1;\n-- End of the backup\n");
        $out->finish();
        $pdo->exec('COMMIT');
        if (!@rename($part, "$dir/" . $db['out'])) throw new RuntimeException('the backup cannot be completed');
        unset($s['stream'], $s['tables'], $s['t'], $s['pos']);
        $s['d']++;
        $s['done'][] = $db['out'];
        save_state($work, $s);
        if (out_of_time() && $s['d'] < count($s['dbs'])) return false;
    }
    return true;
}

// ---------------------------------------------------------------- the files

/** What the files backup holds: the storage folder of SavDrive, then the old folders of the apps not empty yet. */
function file_roots(): array
{
    $roots = ['storage' => suite_storage_drive()];
    foreach (['savpresentations', 'savwhiteboard', 'savsplits'] as $app) {
        $old = dirname(__DIR__) . "/$app/storage";
        if (is_dir($old) && realpath($old) !== realpath(suite_storage_app($app))) $roots["old-storage/$app"] = $old;
    }
    return $roots;
}

/** The list of the files, written once at the start: "<name in the tar>\t<path>" per line, and the total size. */
function list_files(string $listFile): array
{
    $fh = fopen($listFile, 'wb');
    if (!$fh) throw new RuntimeException('the backup folder is not writable');
    $n = 0;
    $bytes = 0;
    foreach (file_roots() as $name => $root) {
        if (!is_dir($root)) continue;
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
        foreach ($it as $f) {
            if (!$f->isFile() || substr($f->getFilename(), -5) === '.part') continue; // uploads still arriving
            $path = $f->getPathname();
            if (strpos($path, "\t") !== false || strpos($path, "\n") !== false) continue;
            fwrite($fh, $name . '/' . str_replace('\\', '/', substr($path, strlen($root) + 1)) . "\t" . $path . "\n");
            $n++;
            $bytes += (int)$f->getSize();
        }
    }
    fclose($fh);
    return [$n, $bytes];
}

/** A tar (ustar) header; sizes of 8 GB or more in base-256, as GNU tar and bsdtar read them. */
function tar_header(string $name, int $size, int $mtime): string
{
    $prefix = '';
    if (strlen($name) > 100) {
        $cut = strrpos(substr($name, 0, 156), '/');
        if ($cut === false || strlen($name) - $cut - 1 > 100) throw new RuntimeException('name too long');
        [$prefix, $name] = [substr($name, 0, $cut), substr($name, $cut + 1)];
    }
    $sizeField = $size < 8589934592 ? sprintf('%011o', $size) . "\0" : "\x80" . str_pad(pack('J', $size), 11, "\0", STR_PAD_LEFT);
    $h = str_pad($name, 100, "\0") . "0000644\0" . "0000000\0" . "0000000\0" . $sizeField . sprintf('%011o', max(0, $mtime)) . "\0"
        . '        ' . '0' . str_repeat("\0", 100) . "ustar\0" . '00' . str_repeat("\0", 64) . "0000000\0" . "0000000\0" . str_pad($prefix, 155, "\0") . str_repeat("\0", 12);
    $sum = 0;
    for ($i = 0; $i < 512; $i++) $sum += ord($h[$i]);
    return substr_replace($h, sprintf('%06o', $sum) . "\0 ", 148, 8);
}

/** The files, from where the last call left them. Answers true when the tar is complete. */
function backup_files(array &$s, string $dir, string $work, string $password): bool
{
    $part = "$dir/" . $s['files_out'] . '.part';
    $out = isset($s['stream']) ? SealedFile::resume($part, $password, $s['stream'], 0) : SealedFile::create($part, $password, 0);
    $fh = fopen("$work/files.list", 'rb');
    if (!$fh) throw new RuntimeException('the list of the files is missing');
    fseek($fh, (int)$s['list_at']);
    while (true) {
        if (!isset($s['cur'])) {
            $line = fgets($fh);
            if ($line === false) break;
            [$name, $path] = explode("\t", rtrim($line, "\n"), 2) + [1 => ''];
            $s['list_at'] = ftell($fh);
            $size = is_file($path) ? (int)@filesize($path) : -1;
            if ($size < 0) continue; // deleted meanwhile
            try {
                $out->write(tar_header($name, $size, (int)@filemtime($path)));
            } catch (RuntimeException $e) {
                $s['skipped'] = ($s['skipped'] ?? 0) + 1;
                continue;
            }
            $s['cur'] = ['path' => $path, 'size' => $size, 'at' => 0];
        }
        // the bytes of the file, as many as its header says (a file changed meanwhile is cut or filled with zeros)
        $c = &$s['cur'];
        $src = @fopen($c['path'], 'rb');
        if ($src) fseek($src, $c['at']);
        while ($c['at'] < $c['size']) {
            $want = min(READ_BYTES, $c['size'] - $c['at']);
            $buf = $src ? (string)fread($src, $want) : '';
            if ($buf === '') $buf = str_repeat("\0", $want);
            $out->write($buf);
            $c['at'] += strlen($buf);
            if (out_of_time() && $c['at'] < $c['size']) break;
        }
        if ($src) fclose($src);
        if ($c['at'] < $c['size']) {
            unset($c);
            break;
        }
        $pad = (512 - $c['size'] % 512) % 512;
        if ($pad) $out->write(str_repeat("\0", $pad));
        unset($c, $s['cur']);
        $s['files_done'] = ($s['files_done'] ?? 0) + 1;
        if (out_of_time()) break;
    }
    $more = isset($s['cur']) || fgets($fh) !== false;
    fclose($fh);
    if ($more) {
        $s['stream'] = $out->pause();
        save_state($work, $s);
        return false;
    }
    $out->write(str_repeat("\0", 1024)); // the end of a tar
    $out->finish();
    if (!@rename($part, "$dir/" . $s['files_out'])) throw new RuntimeException('the backup cannot be completed');
    @unlink("$work/files.list");
    unset($s['stream']);
    $s['done'][] = $s['files_out'];
    save_state($work, $s);
    return true;
}

// ---------------------------------------------------------------- keeping the last ones

/** The complete backups in the folder: kind (db, files) => stamp => [file => bytes], newest first. */
function list_backups(string $dir): array
{
    $out = ['db' => [], 'files' => []];
    foreach (scandir($dir) ?: [] as $f) {
        if (!preg_match('/^(db|files)-.*?(\d{4}-\d{2}-\d{2}-\d{4})\.(sql\.gz|tar)\.enc$/', $f, $m)) continue;
        $out[$m[1]][$m[2]][$f] = (int)@filesize("$dir/$f");
    }
    foreach ($out as &$k) krsort($k);
    return $out;
}

function rotate(string $dir, string $kind, int $keep): int
{
    $gone = 0;
    foreach (array_slice(list_backups($dir)[$kind], $keep, null, true) as $files) {
        foreach (array_keys($files) as $f) if (@unlink("$dir/$f")) $gone++;
    }
    return $gone;
}

// ---------------------------------------------------------------- the run

$s = load_state($work);
$started = false;
try {
    // a backup stuck for more than a day (a folder that cannot be read…) is given up and started again
    if ($s['phase'] !== 'idle' && time() - (int)($s['since'] ?? 0) > 86400) {
        foreach (glob("$dir/*.part") ?: [] as $f) @unlink($f);
        $s = ['phase' => 'idle', 'last' => (int)($s['last'] ?? 0), 'abandoned' => (int)($s['since'] ?? 0)];
    }
    $due = strtotime(date('Y-m-d') . sprintf(' %02d:00:00', $hour));
    if ($s['phase'] === 'idle' && ($force || (time() >= $due && (int)$s['last'] < $due))) {
        foreach (glob("$dir/*.part") ?: [] as $f) @unlink($f); // left by a backup given up
        $stamp = date('Y-m-d-Hi');
        $dbs = find_databases();
        foreach ($dbs as &$db) $db['out'] = 'db-' . preg_replace('/[^A-Za-z0-9_-]/', '_', $db['name']) . "-$stamp.sql.gz.enc";
        unset($db);
        $s = ['phase' => 'db', 'since' => time(), 'last' => time(), 'stamp' => $stamp, 'dbs' => $dbs, 'd' => 0, 'done' => []];
        $started = true;
        save_state($work, $s);
    }
    if ($s['phase'] === 'db') {
        if (!backup_databases($s, $dir, $work, $password)) finish_backup(200, ['ok' => true, 'phase' => 'db', 'database' => $s['d'] + 1, 'of' => count($s['dbs'])]);
        $s['rotated_db'] = rotate($dir, 'db', $keep);
        $s['phase'] = $withFiles ? 'files-list' : 'idle';
        save_state($work, $s);
    }
    if ($s['phase'] === 'files-list') {
        [$n, $bytes] = list_files("$work/files.list");
        // room for one more copy: if there is none, the oldest copies go first (one is always kept)
        $free = @disk_free_space($dir);
        $need = (int)($bytes * 1.02) + 104857600;
        if ($free !== false && $free < $need) {
            rotate($dir, 'files', max(1, $keep - 1));
            $free = @disk_free_space($dir);
        }
        if ($free !== false && $free < $need) {
            @unlink("$work/files.list");
            $s['phase'] = 'idle';
            $s['files_error'] = 'no room on the disk for a copy of ' . round($bytes / 1048576) . ' MB';
            save_state($work, $s);
        } else {
            $s += ['files_out' => 'files-' . $s['stamp'] . '.tar.enc'];
            $s['phase'] = 'files';
            $s['files_total'] = $n;
            $s['files_bytes'] = $bytes;
            $s['files_done'] = 0;
            $s['list_at'] = 0;
            save_state($work, $s);
        }
    }
    if ($s['phase'] === 'files') {
        if (!backup_files($s, $dir, $work, $password)) finish_backup(200, ['ok' => true, 'phase' => 'files', 'files' => $s['files_done'], 'of' => $s['files_total']]);
        $s['rotated_files'] = rotate($dir, 'files', $keep);
        $s['phase'] = 'idle';
        save_state($work, $s);
    }
} catch (Throwable $e) {
    error_log('Backup failed: ' . $e->getMessage());
    finish_backup(500, ['ok' => false, 'phase' => $s['phase'] ?? '', 'error' => $e->getMessage()]);
}

$have = list_backups($dir);
$size = static fn(array $kind) => round(array_sum(array_map('array_sum', $kind)) / 1048576, 1);
finish_backup(empty($s['files_error']) ? 200 : 500, [
    'ok' => empty($s['files_error']),
    'phase' => 'idle',
    'started' => $started,
    'last' => isset($s['last']) && $s['last'] ? date('Y-m-d H:i', (int)$s['last']) : null,
    'next' => date('Y-m-d H:i', time() >= $due ? strtotime('+1 day', $due) : $due),
    'made' => $s['done'] ?? [],
    'error' => $s['files_error'] ?? null,
    'kept' => ['db' => array_keys($have['db']), 'files' => array_keys($have['files'])],
    'mb' => ['db' => $size($have['db']), 'files' => $size($have['files'])],
]);
