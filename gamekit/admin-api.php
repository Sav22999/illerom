<?php
/**
 * GameKit — the admin area of a game (its page: <game>/admin.php, drawn by admin.js). Required by server.php for the
 * routes admin.*; every one needs an administrator, and every change needs the CSRF token too.
 *
 * Who is an administrator: an account whose email is in $admin_emails of the game's credentials.php AND has been
 * confirmed (by the link of the email, or by signing in with Google or SavAccount, which confirm it). Without the
 * confirmation anybody could register that address and be an administrator.
 *
 *   GET  admin.overview                    numbers of the game (accounts and guests), the daily challenge of today
 *   GET  admin.players  ?q=&page=&sort=&via=   the accounts (search by username, name or email; via: app or web)
 *   GET  admin.player   ?id=               one account: progress, last games, badges, friends, what the admins did
 *   POST admin.player.update  {id, status?, coins?, xp?, note}   disable/enable, add or take coins and experience
 *   POST admin.player.sessions {id}        signs the account out everywhere
 *   POST admin.player.reset {id}           sends the link to choose a new password (when email works)
 *   POST admin.player.delete {id}          deletes the account and everything it has
 *   POST admin.result.void {id, uid}       a game that is not believable: it stays, but worth nothing (taken back)
 *   GET  admin.log                         the last actions of the administrators
 *   POST admin.testers {email, username, password}   one account for testing, the same in every game (see below)
 *   GET  admin.reports                     the players reported in the rooms (safety.php), open ones first, and who is silenced
 *   POST admin.report.close {id, days}     closes a report: days 0 changes nothing for who was reported, 1-365 silences them
 *                                          for that long, -1 for good (no messages, no random opponents)
 *   POST admin.silence.lift {id}           gives the word back to the player of a report
 */

declare(strict_types=1);

/** The administrators' addresses of this game (lower case). */
function gk_admin_emails(): array
{
    $list = config_value('admin_emails', []);
    return array_values(array_filter(array_map(fn($e) => mb_strtolower(trim((string)$e)), (array)$list)));
}

function gk_is_admin(array $u): bool
{
    return !empty($u['email_verified_at']) && ($u['status'] ?? '') === 'active' && in_array(mb_strtolower((string)$u['email']), gk_admin_emails(), true);
}

function gk_admin(bool $write): array
{
    $u = $write ? writer() : require_user();
    if (!gk_is_admin($u)) fail('forbidden', 403);
    return $u;
}

function gk_admin_log(int $admin, ?int $user, string $action, array $detail = []): void
{
    q('INSERT INTO ' . t('admin_log') . ' (admin_id, user_id, action, detail, created_at) VALUES (?,?,?,?,?)',
        [$admin, $user, $action, mb_substr(json_encode($detail, JSON_UNESCAPED_UNICODE), 0, 500), now_utc()]);
}

function gk_admin_target(array $b): array
{
    $row = user_row((int)($b['id'] ?? 0));
    if (!$row) fail('not_found', 404);
    return $row;
}

/** The database of the rooms (api/db.php), for the reports. False in the games where nobody writes to anyone (kit.json: chat). */
function gk_rooms(): bool
{
    static $ok = null;
    if ($ok !== null) return $ok;
    $file = gk('dir') . '/api/db.php';
    if (!gk('chat') || !is_file($file)) return $ok = false;
    $pdo = null;
    require $file;
    if (!$pdo instanceof PDO) return $ok = false;
    require_once __DIR__ . '/safety.php';
    safety_start($pdo, (string)gk('rooms'), 'admin');
    return $ok = safety_ready();
}

/** One account as the admin area lists it. */
function gk_admin_row(array $x): array
{
    return [
        'id' => (int)$x['id'], 'username' => $x['username'], 'name' => $x['name'], 'email' => $x['email'], 'avatar' => $x['avatar'],
        'status' => $x['status'], 'verified' => !empty($x['email_verified_at']), 'admin' => gk_is_admin($x),
        'google' => !empty($x['google_sub']), 'sav' => !empty($x['sav_sub']), 'password' => ($x['password_hash'] ?? '') !== '', 'info' => ident_info($x),
        'xp' => (int)$x['xp'], 'rank' => gk_rank((int)$x['xp']), 'coins' => max(0, (int)$x['coins_in'] - (int)$x['coins_out']),
        'level' => (int)$x['max_level'], 'survival' => (int)$x['survival_best'], 'games' => (int)$x['games'], 'wins' => (int)$x['wins'],
        'streak' => (int)$x['daily_streak'], 'created' => $x['created_at'], 'lastLogin' => $x['last_login_at'],
    ];
}

/** The games that use GameKit: their folders, next to gamekit/. */
const GK_GAMES = ['chess', 'sudoku', 'prism-mine', 'letterhop', 'sea-battle', 'connect-four', 'faceguess', 'jigsaw'];

/**
 * Where a game keeps its accounts: [host, database, prefix] read from its credentials (the file named by its environment
 * variable, or its credentials.php) and its kit.json. Null when the game has no accounts set up.
 */
function gk_game_target(string $slug): ?array
{
    $dir = dirname(__DIR__) . '/' . $slug;
    $kit = json_decode((string)@file_get_contents($dir . '/kit.json'), true);
    if (!is_array($kit) || empty($kit['prefix'])) return null;
    $env = !empty($kit['env']) ? getenv((string)$kit['env']) : '';
    $file = $env ?: $dir . '/credentials.php';
    if (!is_file($file)) return null;
    $read = static function (string $file): array {
        $localhost_db = $database_name = null;
        $table_prefix = '';
        require $file;
        return [(string)$localhost_db, (string)$database_name, (string)$table_prefix];
    };
    [$host, $name, $prefix] = $read($file);
    $prefix = $prefix ?: (string)$kit['prefix'];
    if ($host === '' || $name === '' || !preg_match('/^[A-Za-z0-9_]{1,20}$/', $prefix)) return null;
    return ['host' => $host, 'name' => $name, 'prefix' => $prefix, 'game' => (string)($kit['name'] ?? $slug)];
}

/**
 * One account for testing, the same in every game: created, or brought back to these email, username and password, with
 * its address already confirmed and enabled. Only the games whose accounts are in this same database are touched (on
 * illerom.eu all of them); the account is an ordinary player, never an administrator unless its email is in the list.
 */
function gk_admin_testers(array $me, array $b): array
{
    $email = mb_strtolower(s($b, 'email', 190));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('email_invalid', 422);
    $username = trim((string)($b['username'] ?? ''));
    if (!preg_match('/^[A-Za-z0-9_]{3,20}$/', $username)) fail('username_invalid', 422);
    $pw = (string)($b['password'] ?? '');
    validate_password($pw);
    $hash = password_hash($pw, PASSWORD_DEFAULT);
    $name = s($b, 'name', 80) ?: 'Tester';
    $here = credentials();
    $out = [];
    foreach (GK_GAMES as $slug) {
        $tg = gk_game_target($slug);
        if (!$tg) {
            $out[] = ['game' => $slug, 'result' => 'no_accounts'];
            continue;
        }
        if (strtolower($tg['host']) !== strtolower($here['host']) || $tg['name'] !== $here['name']) {
            $out[] = ['game' => $tg['game'], 'result' => 'other_database'];
            continue;
        }
        $p = $tg['prefix'];
        gk_schema(db(), $p);
        $row = q("SELECT id, username FROM `{$p}users` WHERE email = ?", [$email])->fetch();
        $taken = (int)q("SELECT id FROM `{$p}users` WHERE username = ? AND email <> ?", [$username, $email])->fetchColumn();
        $uname = $taken ? null : $username; // someone else has it in this game: the account keeps (or gets no) username
        if ($row) {
            q("UPDATE `{$p}users` SET password_hash = ?, name = ?, username = COALESCE(?, username), status = 'active', email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?",
                [$hash, $name, $uname, now_utc(), $row['id']]);
            q("DELETE FROM `{$p}auth_tokens` WHERE user_id = ?", [$row['id']]); // the new password: every old session is closed
            $out[] = ['game' => $tg['game'], 'result' => 'updated', 'username' => $uname ?? $row['username']];
        } else {
            q("INSERT INTO `{$p}users` (name, username, email, email_verified_at, password_hash, coins_in, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,NULL)",
                [$name, $uname, $email, now_utc(), $hash, GK_WELCOME_COINS, now_utc()]);
            $out[] = ['game' => $tg['game'], 'result' => 'created', 'username' => $uname];
        }
    }
    gk_admin_log((int)$me['id'], null, 'testers', ['email' => $email, 'username' => $username, 'games' => array_map(fn($x) => $x['game'] . ':' . $x['result'], $out)]);
    return $out;
}

function gk_admin_route(string $r): void
{
    switch ($r) {
        case 'admin.overview':
            gk_admin(false);
            $n = fn(string $sql, array $a = []) => (int)q($sql, $a)->fetchColumn();
            // Days are UTC days, as everywhere in the games: today, and the 7 and 14 days that end today
            $today = gmdate('Y-m-d');
            $week = gmdate('Y-m-d', time() - 6 * 86400);
            $from = gmdate('Y-m-d', time() - 13 * 86400);
            $levels = q('SELECT max_level FROM ' . t('users') . " WHERE status = 'active' AND max_level > 0")->fetchAll(PDO::FETCH_COLUMN);
            $by = array_fill(0, 7, 0);
            foreach ($levels as $l) $by[gk_level_tier((int)$l)]++;

            // With an account: from the games kept for each one. Those played before signing in are among the guests' (guest = 1)
            $mine = fn(string $what, string $since) => $n("SELECT $what FROM " . t('results') . ' WHERE guest = 0 AND played_at >= ?', [$since]);
            // Guests: from the totals by day. A device is counted once in a period: on the first of its days in it, the one
            // whose distance from the day before goes back beyond the start (or that has no day before)
            $devices = fn(string $since, string $and = '') => $n('SELECT COALESCE(SUM(devices), 0) FROM ' . t('guest_devices') . " WHERE day >= ? AND (gap = 0 OR gap > DATEDIFF(day, ?)) $and", [$since, $since]);
            $guests = fn(string $what, string $since, string $and = '') => $n("SELECT COALESCE(SUM($what), 0) FROM " . t('guest_games') . " WHERE day >= ? $and", [$since]);

            $days = [];
            for ($i = 13; $i >= 0; $i--) $days[gmdate('Y-m-d', time() - $i * 86400)] = ['games' => 0, 'players' => 0, 'guestGames' => 0, 'guests' => 0];
            foreach (q('SELECT DATE(played_at) AS d, COUNT(*) AS n, COUNT(DISTINCT user_id) AS p FROM ' . t('results') . ' WHERE guest = 0 AND played_at >= ? GROUP BY DATE(played_at)', [$from]) as $x) {
                if (isset($days[$x['d']])) $days[$x['d']] = ['games' => (int)$x['n'], 'players' => (int)$x['p']] + $days[$x['d']];
            }
            foreach (q('SELECT day, SUM(games) AS n FROM ' . t('guest_games') . ' WHERE day >= ? GROUP BY day', [$from]) as $x) if (isset($days[$x['day']])) $days[$x['day']]['guestGames'] = (int)$x['n'];
            foreach (q('SELECT day, SUM(devices) AS n FROM ' . t('guest_devices') . ' WHERE day >= ? GROUP BY day', [$from]) as $x) if (isset($days[$x['day']])) $days[$x['day']]['guests'] = (int)$x['n'];

            $modes = [];
            foreach (q('SELECT mode, COUNT(*) AS n FROM ' . t('results') . ' WHERE guest = 0 AND played_at >= ? GROUP BY mode', [$week]) as $x) $modes[$x['mode']] = [(int)$x['n'], 0];
            foreach (q('SELECT mode, SUM(games) AS n FROM ' . t('guest_games') . ' WHERE day >= ? GROUP BY mode', [$week]) as $x) $modes[$x['mode']] = [$modes[$x['mode']][0] ?? 0, (int)$x['n']];

            // The app or the site, in the 7 days. The games kept before this was written down have neither
            $via = [];
            foreach (['app', 'web'] as $v) {
                $u = q('SELECT COUNT(*) AS n, COUNT(DISTINCT user_id) AS p FROM ' . t('results') . ' WHERE guest = 0 AND played_at >= ? AND via = ?', [$week, $v])->fetch();
                $via[$v] = ['players' => (int)$u['p'], 'games' => (int)$u['n'], 'guests' => $devices($week, "AND via = '$v'"), 'guestGames' => $guests('games', $week, "AND via = '$v'")];
            }

            send_json(['ok' => true, 'game' => (string)gk('name'), 'stats' => [
                'players' => $n('SELECT COUNT(*) FROM ' . t('users')),
                'disabled' => $n('SELECT COUNT(*) FROM ' . t('users') . " WHERE status = 'disabled'"),
                'unverified' => $n('SELECT COUNT(*) FROM ' . t('users') . ' WHERE email_verified_at IS NULL'),
                'new7' => $n('SELECT COUNT(*) FROM ' . t('users') . ' WHERE created_at >= ?', [$week]),
                'active1' => [$mine('COUNT(DISTINCT user_id)', $today), $devices($today)],
                'active7' => [$mine('COUNT(DISTINCT user_id)', $week), $devices($week)],
                'games1' => [$mine('COUNT(*)', $today), $guests('games', $today)],
                'games7' => [$mine('COUNT(*)', $week), $guests('games', $week)],
                'guestsNew7' => $n('SELECT COALESCE(SUM(devices), 0) FROM ' . t('guest_devices') . ' WHERE day >= ? AND gap = 0', [$week]),
                'guestsSince' => q('SELECT MIN(day) FROM ' . t('guest_games'))->fetchColumn() ?: null,
                'daily' => gk('daily') ? [$n('SELECT COUNT(*) FROM ' . t('results') . " WHERE mode = 'daily' AND day = ? AND outcome = 'win' AND guest = 0", [$today]), $guests('wins', $today, "AND mode = 'daily'")] : null,
                'coins' => $n('SELECT COALESCE(SUM(coins_in - coins_out), 0) FROM ' . t('users')),
                'friendships' => $n('SELECT COUNT(*) FROM ' . t('friends')),
            ], 'modes' => (object)$modes, 'via' => $via, 'tiers' => $by, 'days' => array_map(fn($d, $x) => ['day' => $d] + $x, array_keys($days), $days),
                'board' => gk('daily') ? array_map(fn($x) => ['id' => (int)$x['id'], 'uid' => $x['uid'], 'username' => $x['username'], 'stars' => (int)$x['stars'], 'seconds' => (int)$x['seconds'], 'hints' => (int)$x['hints'], 'mistakes' => (int)$x['mistakes']],
                    q('SELECT u.id, u.username, r.uid, r.stars, r.seconds, r.hints, r.mistakes FROM ' . t('results') . ' r JOIN ' . t('users') . " u ON u.id = r.user_id
                        WHERE r.mode = 'daily' AND r.day = ? AND r.outcome = 'win' AND r.xp > 0 ORDER BY r.stars DESC, r.seconds LIMIT 20", [$today])->fetchAll()) : []]);

        case 'admin.players':
            gk_admin(false);
            $term = trim(s($_GET, 'q', 80));
            $page = max(0, (int)($_GET['page'] ?? 0));
            $sorts = ['new' => 'created_at DESC', 'xp' => 'xp DESC', 'level' => 'max_level DESC', 'login' => 'last_login_at DESC', 'games' => 'games DESC'];
            $order = $sorts[(string)($_GET['sort'] ?? 'new')] ?? $sorts['new'];
            $where = '1';
            $args = [];
            if ($term !== '') {
                $like = '%' . addcslashes($term, '%_\\') . '%';
                $where = '(username LIKE ? OR name LIKE ? OR email LIKE ?)';
                $args = [$like, $like, $like];
                if (ctype_digit($term)) {
                    $where = '(' . $where . ' OR id = ?)';
                    $args[] = (int)$term;
                }
            }
            $via = (string)($_GET['via'] ?? '');
            if ($via === 'app' || $via === 'web') $where .= " AND {$via}_at IS NOT NULL";
            $total = (int)q('SELECT COUNT(*) FROM ' . t('users') . " WHERE $where", $args)->fetchColumn();
            $rows = q('SELECT * FROM ' . t('users') . " WHERE $where ORDER BY $order, id DESC LIMIT 50 OFFSET " . ($page * 50), $args)->fetchAll();
            send_json(['ok' => true, 'total' => $total, 'page' => $page, 'players' => array_map('gk_admin_row', $rows)]);

        case 'admin.player':
            gk_admin(false);
            $row = gk_admin_target($_GET);
            $uid = (int)$row['id'];
            $games = q('SELECT r.uid, r.mode, r.level, r.tier, r.outcome, r.stars, r.score, r.seconds, r.hints, r.mistakes, r.xp, r.coins, r.day, r.played_at, r.via, r.guest, o.username AS opp FROM ' . t('results') . ' r
                LEFT JOIN ' . t('users') . ' o ON o.id = r.opp_id WHERE r.user_id = ? ORDER BY r.played_at DESC LIMIT 100', [$uid])->fetchAll();
            send_json(['ok' => true, 'player' => gk_admin_row($row), 'profile' => gk_profile($row),
                'games' => array_map(fn($g) => ['uid' => $g['uid'], 'mode' => $g['mode'], 'level' => (int)$g['level'], 'tier' => (int)$g['tier'], 'outcome' => $g['outcome'], 'stars' => (int)$g['stars'],
                    'score' => (int)$g['score'], 'seconds' => (int)$g['seconds'], 'hints' => (int)$g['hints'], 'mistakes' => (int)$g['mistakes'], 'xp' => (int)$g['xp'], 'coins' => (int)$g['coins'],
                    'day' => $g['day'], 'at' => $g['played_at'], 'via' => $g['via'], 'guest' => (bool)$g['guest'], 'opp' => $g['opp']], $games),
                'spends' => q('SELECT kind, ref, coins, created_at FROM ' . t('spends') . ' WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', [$uid])->fetchAll(),
                'friends' => array_column(q('SELECT u.username FROM ' . t('friends') . ' f JOIN ' . t('users') . ' u ON u.id = f.friend_id WHERE f.user_id = ? ORDER BY u.username', [$uid])->fetchAll(), 'username'),
                'followers' => (int)q('SELECT COUNT(*) FROM ' . t('friends') . ' WHERE friend_id = ?', [$uid])->fetchColumn(),
                'sessions' => (int)q('SELECT COUNT(*) FROM ' . t('auth_tokens') . ' WHERE user_id = ? AND expires_at > UTC_TIMESTAMP()', [$uid])->fetchColumn(),
                'log' => q('SELECT l.action, l.detail, l.created_at, a.username AS admin FROM ' . t('admin_log') . ' l LEFT JOIN ' . t('users') . ' a ON a.id = l.admin_id WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 30', [$uid])->fetchAll()]);

        case 'admin.player.update':
            $me = gk_admin(true);
            $b = body();
            $row = gk_admin_target($b);
            $uid = (int)$row['id'];
            $note = s($b, 'note', 200);
            $detail = ['note' => $note];
            if (isset($b['status'])) {
                $status = (string)$b['status'] === 'disabled' ? 'disabled' : 'active';
                if ($uid === (int)$me['id'] && $status === 'disabled') fail('self', 422);
                q('UPDATE ' . t('users') . ' SET status = ? WHERE id = ?', [$status, $uid]);
                if ($status === 'disabled') q('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?', [$uid]);
                $detail['status'] = $status;
            }
            $coins = max(-1000000, min(1000000, (int)($b['coins'] ?? 0)));
            $xp = max(-1000000, min(1000000, (int)($b['xp'] ?? 0)));
            if ($coins || $xp) {
                // Coins given go in, coins taken go out (never more than the balance); experience never below zero
                if ($coins > 0) q('UPDATE ' . t('users') . ' SET coins_in = coins_in + ? WHERE id = ?', [$coins, $uid]);
                if ($coins < 0) q('UPDATE ' . t('users') . ' SET coins_out = coins_out + LEAST(?, GREATEST(0, CAST(coins_in AS SIGNED) - CAST(coins_out AS SIGNED))) WHERE id = ?', [-$coins, $uid]);
                if ($xp) q('UPDATE ' . t('users') . ' SET xp = GREATEST(0, CAST(xp AS SIGNED) + ?) WHERE id = ?', [$xp, $uid]);
                $detail += ['coins' => $coins, 'xp' => $xp];
                gk_award_badges($uid);
            }
            gk_admin_log((int)$me['id'], $uid, 'update', $detail);
            send_json(['ok' => true, 'player' => gk_admin_row(user_row($uid))]);

        case 'admin.player.sessions':
            $me = gk_admin(true);
            $row = gk_admin_target(body());
            q('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?', [$row['id']]);
            gk_admin_log((int)$me['id'], (int)$row['id'], 'sessions');
            send_json(['ok' => true]);

        case 'admin.player.reset':
            $me = gk_admin(true);
            $row = gk_admin_target(body());
            if (!mail_settings()) fail('mail_off', 422);
            send_reset($row, mail_lang(body()));
            gk_admin_log((int)$me['id'], (int)$row['id'], 'reset_link');
            send_json(['ok' => true]);

        case 'admin.player.delete':
            $me = gk_admin(true);
            $row = gk_admin_target(body());
            if ((int)$row['id'] === (int)$me['id']) fail('self', 422);
            if (s(body(), 'confirm', 20) !== (string)($row['username'] ?: $row['id'])) fail('confirm', 422);
            gk_admin_log((int)$me['id'], null, 'delete', ['id' => (int)$row['id'], 'username' => $row['username'], 'email' => $row['email']]);
            q('DELETE FROM ' . t('users') . ' WHERE id = ?', [$row['id']]); // everything of the account follows (ON DELETE CASCADE)
            send_json(['ok' => true]);

        case 'admin.result.void':
            $me = gk_admin(true);
            $b = body();
            $row = gk_admin_target($b);
            $uid = (int)$row['id'];
            $pdo = db();
            $pdo->beginTransaction();
            try {
                $g = q('SELECT * FROM ' . t('results') . ' WHERE user_id = ? AND uid = ? FOR UPDATE', [$uid, (string)($b['uid'] ?? '')])->fetch();
                if (!$g) {
                    $pdo->rollBack();
                    fail('not_found', 404);
                }
                // What the game gave is taken back (the balance never below zero); the row stays, worth nothing, out of the ranking
                q('UPDATE ' . t('results') . ' SET xp = 0, coins = 0 WHERE user_id = ? AND uid = ?', [$uid, $g['uid']]);
                q('UPDATE ' . t('users') . ' SET coins_out = coins_out + LEAST(?, GREATEST(0, CAST(coins_in AS SIGNED) - CAST(coins_out AS SIGNED))), xp = GREATEST(0, CAST(xp AS SIGNED) - ?) WHERE id = ?', [(int)$g['coins'], (int)$g['xp'], $uid]);
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
            gk_admin_log((int)$me['id'], $uid, 'void', ['uid' => $g['uid'], 'mode' => $g['mode'], 'xp' => (int)$g['xp'], 'coins' => (int)$g['coins'], 'note' => s($b, 'note', 200)]);
            send_json(['ok' => true]);

        case 'admin.reports':
            gk_admin(false);
            if (!gk_rooms()) send_json(['ok' => true, 'chat' => false, 'reports' => []]);
            $rows = safety_q('SELECT r.*, UNIX_TIMESTAMP(r.created_at) AS ts, s.device IS NOT NULL AND (s.`until` IS NULL OR s.`until` > NOW()) AS silent, s.`until`,
                    (SELECT COUNT(DISTINCT x.reporter) FROM ' . safety_t('safety_reports') . ' x WHERE x.reported = r.reported) AS people
                FROM ' . safety_t('safety_reports') . ' r LEFT JOIN ' . safety_t('safety_silenced') . " s ON s.device = r.reported ORDER BY r.status = 'open' DESC, r.id DESC LIMIT 100")->fetchAll(PDO::FETCH_ASSOC);
            send_json(['ok' => true, 'chat' => true, 'open' => (int)safety_q('SELECT COUNT(*) FROM ' . safety_t('safety_reports') . " WHERE status = 'open'")->fetchColumn(),
                'reports' => array_map(fn($x) => ['id' => (int)$x['id'], 'room' => $x['room'], 'from' => $x['reporter_name'], 'about' => $x['reported_name'], 'reason' => $x['reason'], 'note' => $x['note'],
                    'messages' => json_decode($x['messages'], true) ?: [], 'status' => $x['status'], 'at' => gmdate('Y-m-d H:i:s', (int)$x['ts']), 'people' => (int)$x['people'],
                    'silent' => (bool)$x['silent'], 'until' => $x['silent'] ? ($x['until'] ? substr($x['until'], 0, 10) : null) : null], $rows)]);

        case 'admin.report.close':
        case 'admin.silence.lift':
            $me = gk_admin(true);
            $b = body();
            $row = gk_rooms() ? safety_q('SELECT id, reported, reported_name FROM ' . safety_t('safety_reports') . ' WHERE id = ?', [(int)($b['id'] ?? 0)])->fetch(PDO::FETCH_ASSOC) : false;
            if (!$row) fail('not_found', 404);
            if ($r === 'admin.silence.lift') {
                safety_q('DELETE FROM ' . safety_t('safety_silenced') . ' WHERE device = ?', [$row['reported']]);
                gk_admin_log((int)$me['id'], null, 'silence_lift', ['report' => (int)$row['id'], 'name' => $row['reported_name']]);
                send_json(['ok' => true]);
            }
            $days = (int)($b['days'] ?? 0);
            if ($days < -1 || $days > 365) fail('bad_request', 422);
            if ($days !== 0) {
                safety_q('REPLACE INTO ' . safety_t('safety_silenced') . ' (device, `until`) VALUES (?, ' . ($days > 0 ? "NOW() + INTERVAL $days DAY" : 'NULL') . ')', [$row['reported']]);
            }
            // The other open reports about the same player are answered by the same decision
            safety_q('UPDATE ' . safety_t('safety_reports') . " SET status = ?, closed_at = NOW() WHERE id = ? OR (? = 1 AND reported = ? AND status = 'open')",
                [$days === 0 ? 'dismissed' : 'silenced', (int)$row['id'], $days === 0 ? 0 : 1, $row['reported']]);
            gk_admin_log((int)$me['id'], null, $days === 0 ? 'report_dismiss' : 'report_silence', ['report' => (int)$row['id'], 'name' => $row['reported_name'], 'days' => $days]);
            send_json(['ok' => true]);

        case 'admin.testers':
            $me = gk_admin(true);
            send_json(['ok' => true, 'games' => gk_admin_testers($me, body())]);

        case 'admin.log':
            gk_admin(false);
            $rows = q('SELECT l.action, l.detail, l.created_at, a.username AS admin, u.username AS player, l.user_id FROM ' . t('admin_log') . ' l
                LEFT JOIN ' . t('users') . ' a ON a.id = l.admin_id LEFT JOIN ' . t('users') . ' u ON u.id = l.user_id ORDER BY l.id DESC LIMIT 100')->fetchAll();
            send_json(['ok' => true, 'log' => $rows]);
    }
    fail('not_found', 404);
}
