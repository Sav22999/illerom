<?php
/**
 * GameKit — reporting and blocking in the rooms of the games where two people write to each other (Chess, Connect Four,
 * Sea Battle, Prism Mine: the chat; FaceGuess: the questions). It works on the database of the rooms (api/db.php), not on
 * the one of the accounts: rooms need no account, so a player is known by a random code kept on the device, of which only
 * the hash is stored.
 *
 * <game>/api/index.php uses it like this:
 *   safety_start($pdo, 'chess_', $action);                       before the switch of the actions
 *   if (safety_route($action)) exit;                             safety_report, safety_block, safety_unblock, safety_list
 *   safety_sit($playerId);                                       a player has just sat down in a room
 *   [$sql, $args] = safety_apart($device);                       added to the search of a random opponent
 *   safety_mutes($playerId)                                      they blocked who sits in front: no messages from them
 *   safety_silenced($playerId)                                   an administrator took the word away from this player
 *   safety_filter($text), safety_name($name, $fallback)          insults become ***
 *
 * The tables are made here the first time, so a game that is already online needs no setup. If they cannot be made the
 * games go on without all this. The administrators find the reports in <game>/admin.php (admin-api.php).
 */

declare(strict_types=1);

const SAFETY_REASONS = ['abuse', 'threat', 'name', 'spam', 'other'];
const SAFETY_EVIDENCE = 40; // the last messages of the room kept with a report: the room itself is deleted after two days
const SAFETY_REPORTS_ROOM = 3; // reports of one player in one room
const SAFETY_REPORTS_DAY = 20; // reports of one player in 24 hours
const SAFETY_BLOCKS = 300; // players one device can block
const SAFETY_KEEP_DAYS = 365; // closed reports, and blocks, older than this are deleted

function safety_start(PDO $pdo, string $prefix, string $action): void
{
    if (!preg_match('/^[a-z0-9]+_$/', $prefix)) throw new RuntimeException('Invalid prefix');
    $GLOBALS['safety'] = ['pdo' => $pdo, 'prefix' => $prefix, 'ready' => null];
    // Tables are never made while polling, nor inside a transaction (making a table would close it)
    if ($action !== 'poll') safety_ready(true);
}

function safety_t(string $name): string
{
    return '`' . $GLOBALS['safety']['prefix'] . $name . '`';
}

function safety_q(string $sql, array $args = []): PDOStatement
{
    $st = $GLOBALS['safety']['pdo']->prepare($sql);
    $st->execute($args);
    return $st;
}

/** Whether the tables are there; with $make they are made when missing. */
function safety_ready(bool $make = false): bool
{
    $s = &$GLOBALS['safety'];
    if ($s['ready'] !== null && ($s['ready'] || !$make)) return $s['ready'];
    try {
        safety_q('SELECT 1 FROM ' . safety_t('safety_reports') . ' LIMIT 1');
        return $s['ready'] = true;
    } catch (PDOException $e) {
        if (!$make) return $s['ready'] = false;
    }
    try {
        safety_tables($s['pdo'], $s['prefix']);
        return $s['ready'] = true;
    } catch (PDOException $e) {
        error_log('GameKit safety ' . $s['prefix'] . ': ' . $e->getMessage());
        return $s['ready'] = false;
    }
}

function safety_tables(PDO $pdo, string $p): void
{
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';
    foreach ([
        // The device of who sits in a room; it goes away with the room
        "CREATE TABLE IF NOT EXISTS `{$p}safety_seats` (
            `player_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `device` CHAR(64) CHARACTER SET ascii NOT NULL,
            KEY `ix_device` (`device`),
            FOREIGN KEY (`player_id`) REFERENCES `{$p}players` (`id`) ON DELETE CASCADE
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}safety_blocks` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `device` CHAR(64) CHARACTER SET ascii NOT NULL COMMENT 'Who blocks',
            `blocked` CHAR(64) CHARACTER SET ascii NOT NULL COMMENT 'Who is blocked',
            `name` VARCHAR(50) NOT NULL DEFAULT '' COMMENT 'The name they had then, for the list of the blocked players',
            `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY `uq_pair` (`device`, `blocked`), KEY `ix_blocked` (`blocked`)
        ) $e",
        // Players an administrator silenced: no messages and no random opponents until the date (none: for good)
        "CREATE TABLE IF NOT EXISTS `{$p}safety_silenced` (
            `device` CHAR(64) CHARACTER SET ascii NOT NULL PRIMARY KEY,
            `until` DATETIME NULL,
            `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) $e",
        // The last one: finding it (safety_ready) means that the others are there too
        "CREATE TABLE IF NOT EXISTS `{$p}safety_reports` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `room` VARCHAR(12) NOT NULL,
            `reporter` CHAR(64) CHARACTER SET ascii NOT NULL,
            `reporter_name` VARCHAR(50) NOT NULL,
            `reported` CHAR(64) CHARACTER SET ascii NOT NULL,
            `reported_name` VARCHAR(50) NOT NULL,
            `reason` VARCHAR(10) NOT NULL,
            `note` VARCHAR(300) NOT NULL DEFAULT '',
            `messages` MEDIUMTEXT NOT NULL COMMENT 'JSON: [{mine: written by the reporter, text}]',
            `status` ENUM('open','dismissed','silenced') NOT NULL DEFAULT 'open',
            `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            `closed_at` DATETIME NULL,
            KEY `ix_status` (`status`, `id`), KEY `ix_reporter` (`reporter`, `created_at`), KEY `ix_reported` (`reported`)
        ) $e",
    ] as $sql) $pdo->exec($sql);
}

// ---------------------------------------------------------------- who is who

/** The device that sends the request, as its hash; '' when it does not say (an old copy of the page). */
function safety_device(): string
{
    $d = $_POST['device'] ?? '';
    return is_string($d) && preg_match('/^[0-9a-f]{32}$/', $d) ? hash('sha256', 'device:' . $d) : '';
}

/** Called when a player sits down: remembers the device. It never stops the game. */
function safety_sit(int $playerId, ?string $device = null): void
{
    if (!safety_ready()) return;
    // Without a device the seat stands for the player: they can still be blocked and reported, in this room
    $device = $device ?? safety_device();
    try {
        safety_q('INSERT IGNORE INTO ' . safety_t('safety_seats') . ' (player_id, device) VALUES (?, ?)', [$playerId, $device !== '' ? $device : hash('sha256', 'seat:' . $GLOBALS['safety']['prefix'] . $playerId)]);
    } catch (PDOException $e) {
        error_log('GameKit safety: ' . $e->getMessage());
    }
}

/** The device of a player; a seat taken before this file existed is written down now. */
function safety_device_of(int $playerId): string
{
    if (!safety_ready()) return '';
    $sql = 'SELECT device FROM ' . safety_t('safety_seats') . ' WHERE player_id = ?';
    $d = safety_q($sql, [$playerId])->fetchColumn();
    if ($d !== false) return (string)$d;
    safety_sit($playerId, '');
    return (string)safety_q($sql, [$playerId])->fetchColumn();
}

/** The player of this token and who sits in front, also when one of them has left. */
function safety_pair($token): ?array
{
    if (!is_string($token) || $token === '') return null;
    $me = safety_q('SELECT p.id, p.room_id, p.slot, p.name, r.code FROM ' . safety_t('players') . ' p JOIN ' . safety_t('rooms') . ' r ON r.id = p.room_id WHERE p.token = ?', [$token])->fetch(PDO::FETCH_ASSOC);
    if (!$me) return null;
    $other = safety_q('SELECT id, slot, name FROM ' . safety_t('players') . ' WHERE room_id = ? AND id <> ? ORDER BY slot LIMIT 1', [$me['room_id'], $me['id']])->fetch(PDO::FETCH_ASSOC);
    return ['me' => $me, 'other' => $other ?: null];
}

// ---------------------------------------------------------------- what the games ask

/**
 * The piece of SQL that keeps apart who blocked and who is blocked, whichever of the two is looking for an opponent.
 * The host of the room must be called `host` in the query.
 */
function safety_apart(string $device): array
{
    if ($device === '' || !safety_ready()) return ['', []];
    return [' AND NOT EXISTS (SELECT 1 FROM ' . safety_t('safety_seats') . ' hs JOIN ' . safety_t('safety_blocks') . ' b
        ON (b.device = ? AND b.blocked = hs.device) OR (b.device = hs.device AND b.blocked = ?) WHERE hs.player_id = host.id)', [$device, $device]];
}

/** Whether this player has blocked who sits in front. Asked at every poll: one query, and none about the tables. */
function safety_mutes(int $playerId): bool
{
    try {
        return (bool)safety_q('SELECT 1 FROM ' . safety_t('players') . ' me JOIN ' . safety_t('players') . ' o ON o.room_id = me.room_id AND o.id <> me.id
            JOIN ' . safety_t('safety_seats') . ' a ON a.player_id = me.id JOIN ' . safety_t('safety_seats') . ' b ON b.player_id = o.id
            JOIN ' . safety_t('safety_blocks') . ' x ON x.device = a.device AND x.blocked = b.device WHERE me.id = ?', [$playerId])->fetchColumn();
    } catch (PDOException $e) { // the tables are not there yet
        return false;
    }
}

function safety_silenced_device(string $device): bool
{
    if ($device === '' || !safety_ready()) return false;
    return (bool)safety_q('SELECT 1 FROM ' . safety_t('safety_silenced') . ' WHERE device = ? AND (`until` IS NULL OR `until` > NOW())', [$device])->fetchColumn();
}

function safety_silenced(int $playerId): bool
{
    return safety_ready() && safety_silenced_device(safety_device_of($playerId));
}

// ---------------------------------------------------------------- the actions of the players

/** Answers the actions of this file. False when the action belongs to the game. */
function safety_route(string $action): bool
{
    if (!in_array($action, ['safety_report', 'safety_block', 'safety_unblock', 'safety_list'], true)) return false;
    $say = function (array $a): bool {
        echo json_encode($a, JSON_UNESCAPED_UNICODE);
        return true;
    };
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') return $say(['error' => 'invalid_request']);
    if (!safety_ready()) return $say(['error' => 'unavailable']);

    if ($action === 'safety_list') {
        $rows = safety_q('SELECT id, name, created_at FROM ' . safety_t('safety_blocks') . ' WHERE device = ? ORDER BY id DESC LIMIT ' . SAFETY_BLOCKS, [safety_device()])->fetchAll(PDO::FETCH_ASSOC);
        return $say(['success' => true, 'blocked' => array_map(fn($x) => ['id' => (int)$x['id'], 'name' => $x['name'], 'day' => substr($x['created_at'], 0, 10)], $rows)]);
    }

    $pair = safety_pair($_POST['token'] ?? '');

    if ($action === 'safety_unblock') {
        // From the list (its number), or the player in front
        if (isset($_POST['id'])) {
            safety_q('DELETE FROM ' . safety_t('safety_blocks') . ' WHERE id = ? AND device = ?', [(int)$_POST['id'], safety_device()]);
        } elseif ($pair && $pair['other']) {
            safety_q('DELETE FROM ' . safety_t('safety_blocks') . ' WHERE device = ? AND blocked = ?', [safety_device_of((int)$pair['me']['id']), safety_device_of((int)$pair['other']['id'])]);
        }
        return $say(['success' => true]);
    }

    if (!$pair) return $say(['error' => 'invalid_session']);
    if (!$pair['other']) return $say(['error' => 'invalid_request']);
    $me = safety_device_of((int)$pair['me']['id']);
    $other = safety_device_of((int)$pair['other']['id']);

    if ($action === 'safety_report') {
        $reason = (string)($_POST['reason'] ?? '');
        if (!in_array($reason, SAFETY_REASONS, true)) return $say(['error' => 'invalid_request']);
        $n = safety_q('SELECT COUNT(*) AS day, COALESCE(SUM(room = ?), 0) AS room FROM ' . safety_t('safety_reports') . ' WHERE reporter = ? AND created_at > NOW() - INTERVAL 1 DAY', [$pair['me']['code'], $me])->fetch(PDO::FETCH_ASSOC);
        if ((int)$n['day'] >= SAFETY_REPORTS_DAY || (int)$n['room'] >= SAFETY_REPORTS_ROOM) return $say(['error' => 'too_many_reports']);
        $note = is_string($_POST['note'] ?? null) ? $_POST['note'] : '';
        $note = mb_substr(trim(preg_replace('/[\p{Cc}\p{Cf}\s]+/u', ' ', $note) ?? ''), 0, 300);
        safety_q('INSERT INTO ' . safety_t('safety_reports') . ' (room, reporter, reporter_name, reported, reported_name, reason, note, messages) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [$pair['me']['code'], $me, $pair['me']['name'], $other, $pair['other']['name'], $reason, $note, json_encode(safety_evidence((int)$pair['me']['room_id'], (int)$pair['me']['slot']), JSON_UNESCAPED_UNICODE)]);
        $report = (int)$GLOBALS['safety']['pdo']->lastInsertId();
        safety_clean();
        try {
            safety_tell($report);
        } catch (Throwable $e) { // the report is saved: a problem with the email is not one of the player
            error_log('GameKit safety: ' . $e->getMessage());
        }
    }

    if ($action === 'safety_block' || !empty($_POST['block'])) {
        if ($me === $other) return $say(['error' => 'invalid_request']); // two windows of the same device
        if ((int)safety_q('SELECT COUNT(*) FROM ' . safety_t('safety_blocks') . ' WHERE device = ?', [$me])->fetchColumn() < SAFETY_BLOCKS) {
            safety_q('INSERT IGNORE INTO ' . safety_t('safety_blocks') . ' (device, blocked, name) VALUES (?, ?, ?)', [$me, $other, $pair['other']['name']]);
        }
    }
    return $say(['success' => true, 'blocked' => safety_mutes((int)$pair['me']['id'])]);
}

/** What was written in the room, oldest first: the chat, or the questions of FaceGuess. */
function safety_evidence(int $roomId, int $mySlot): array
{
    $sql = $GLOBALS['safety']['prefix'] === 'fg_'
        ? 'SELECT p.slot, g.question AS body FROM ' . safety_t('guesses') . ' g JOIN ' . safety_t('players') . " p ON p.id = g.player_id WHERE g.room_id = ? AND g.question <> '' ORDER BY g.id DESC LIMIT " . SAFETY_EVIDENCE
        : 'SELECT slot, body FROM ' . safety_t('messages') . ' WHERE room_id = ? ORDER BY id DESC LIMIT ' . SAFETY_EVIDENCE;
    try {
        $rows = safety_q($sql, [$roomId])->fetchAll(PDO::FETCH_ASSOC);
    } catch (PDOException $e) { // no table of the chat: the report still says who and why
        return [];
    }
    return array_map(fn($m) => ['mine' => (int)$m['slot'] === $mySlot, 'text' => $m['body']], array_reverse($rows));
}

function safety_clean(): void
{
    safety_q('DELETE FROM ' . safety_t('safety_reports') . " WHERE status <> 'open' AND created_at < NOW() - INTERVAL " . SAFETY_KEEP_DAYS . ' DAY');
    safety_q('DELETE FROM ' . safety_t('safety_blocks') . ' WHERE created_at < NOW() - INTERVAL ' . SAFETY_KEEP_DAYS . ' DAY');
    safety_q('DELETE FROM ' . safety_t('safety_silenced') . ' WHERE `until` < NOW()');
}

/**
 * Tells the administrators of the game (credentials.php) by email that there is a report to read. Without the accounts or
 * the email it stays in the admin area. What the players wrote is not in the email.
 */
function safety_tell(int $report): void
{
    $dir = dirname((string)($_SERVER['SCRIPT_FILENAME'] ?? ''), 2);
    if (!is_file($dir . '/kit.json')) return;
    require_once __DIR__ . '/server.php';
    $GLOBALS['gamekit'] = gk_load($dir);
    if (!credentials()) return;
    require_once __DIR__ . '/mail.php';
    require_once __DIR__ . '/admin-api.php';
    $game = (string)gk('name');
    $url = app_url() . 'admin.php#reports';
    $title = "Nuova segnalazione in $game";
    $text = "Un giocatore ha segnalato l’avversario (segnalazione n. $report). Leggila nell’area admin e decidi se togliere la parola a chi è stato segnalato: conviene farlo entro 24 ore.";
    foreach (gk_admin_emails() as $to) {
        queue_mail($to, '', $title, mail_layout('it', $title, ['<p style="margin:0 0 16px">' . e($text) . '</p>', mail_button($url, 'Apri le segnalazioni')]), "$text\n\n$url\n");
    }
}

// ---------------------------------------------------------------- insults

/** The name of a player, or the usual one when it has an insult in it. */
function safety_name(string $name, string $fallback): string
{
    return safety_filter($name) === $name ? $name : $fallback;
}

/**
 * Insults become ***. Only whole words are looked at (or their beginning, for the stems), so that ordinary words with an
 * insult inside stay as they are; capitals, accents, repeated letters and digits in the place of letters make no difference.
 * It cannot catch everything: that is what reports are for.
 */
function safety_filter(string $text): string
{
    static $w = null;
    if ($w === null) {
        $w = require __DIR__ . '/insults.php';
        $w['words'] = array_flip($w['words']);
    }
    // Letters one by one: "f u c k", "f.u.c.k"
    $text = preg_replace_callback('/(?<![\p{L}\p{N}])\p{L}(?:[ .\-_*]{1,2}\p{L}(?![\p{L}\p{N}])){2,}/u', fn($m) => safety_insult(preg_replace('/[^\p{L}]/u', '', $m[0]) ?? '', $w) ? '***' : $m[0], $text) ?? $text;
    $text = preg_replace_callback('/[\p{L}\p{M}\p{N}@$]+/u', fn($m) => safety_insult($m[0], $w) ? '***' : $m[0], $text) ?? $text;
    // Languages without spaces between the words
    return str_replace($w['inside'], '***', $text);
}

function safety_insult(string $word, array $w): bool
{
    if (preg_match('/^\p{N}+$/u', $word)) return false;
    $x = mb_strtolower($word);
    $x = strtr($x, ['à' => 'a', 'á' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e', 'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i',
        'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o', 'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u', 'ç' => 'c', 'ß' => 'ss', 'ё' => 'е',
        '0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '5' => 's', '7' => 't', '@' => 'a', '$' => 's']);
    $x = preg_replace('/\p{M}+/u', '', $x) ?? $x; // the vowel signs of Arabic, accents written apart
    if (mb_strlen($x) > 4 && mb_substr($x, 0, 2) === 'ال') $x = mb_substr($x, 2); // the article
    foreach (array_unique([$x, preg_replace('/(.)\1{2,}/u', '$1', $x), preg_replace('/(.)\1{2,}/u', '$1$1', $x)]) as $y) {
        if (isset($w['words'][$y])) return true;
        foreach ($w['stems'] as $stem) if (strncmp($y, $stem, strlen($stem)) === 0) return true;
    }
    return false;
}
