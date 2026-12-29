<?php
/**
 * ThinkHop — JSON API.  api/index.php?r=<action>
 *
 * Public:   auth.config, auth.me, auth.register, auth.login, auth.google, auth.logout, auth.verify, board.daily
 * Before the email is confirmed only auth.resend and auth.delete work (see must_verify in lib/bootstrap.php).
 * Account:  auth.profile, auth.username, auth.ranking, auth.password, auth.delete, avatar.buy, avatar.set, sync,
 *           friends.list, friends.search, friends.add, friends.remove, notify.get, notify.save, notify.pending, push.key, push.subscribe, push.unsubscribe
 *           reports.create, reports.mine, reports.seen; admin.reports, admin.report.close, admin.report.reopen
 * Admin:    admin.player (everything about one player, read only), admin.player.points, admin.overview, admin.settings.save, admin.questions, admin.question.save, admin.question.delete,
 *           admin.games, admin.game.delete, admin.players, admin.player.update, admin.player.delete, admin.avatars, admin.avatar.save
 *
 * The game itself needs no server: without an account (or without credentials.php) it stays on the device.
 * Every POST of a signed-in user needs the X-CSRF-Token header (given at sign-in).
 */

declare(strict_types=1);

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/push.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    error_log('ThinkHop API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    send_json(['ok' => false, 'error' => 'server', 'detail' => config_value('debug', false) ? $e->getMessage() : null], 500);
});

$r = (string)($_GET['r'] ?? '');

// Without credentials the accounts are simply switched off: the app hides them
if ($r === 'auth.config' && !credentials()) send_json(['ok' => true, 'accounts' => false, 'googleClientId' => '', 'game' => null]);
if (!credentials()) fail('not_installed', 503);
if ($_SERVER['REQUEST_METHOD'] === 'POST' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);

function only(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) fail('bad_request', 405);
}

function writer(bool $unverifiedOk = false): array
{
    only('POST');
    $u = require_user($unverifiedOk);
    require_csrf($u);
    return $u;
}

/** The games by difficulty: the keys of DIFFICULTY_MODES in engine.js. */
const DIFFICULTIES = ['beginner', 'intermediate', 'hero', 'impossible'];

/** Why a question can be reported, and how an administrator can close a report: only 'resolved' gives the reward. */
const REPORT_REASONS = ['wrong_answer', 'unclear', 'graphics', 'translation', 'other'];
const REPORT_CLOSINGS = ['resolved', 'not_error', 'duplicate', 'cannot_reproduce', 'wont_fix'];
const REPORT_REWARD = 50;
const REPORTS_PER_DAY = 20;
// The most a right answer can give (points() in engine.js): base 100 + d × 30 with d at most 9.99 (MAX_D), plus up to
// half of it for speed and half for the streak, rounded to 5 → 2 × 399.7 = 799.4 → 800
const MAX_ANSWER_POINTS = 800;
// The points one account can add in a UTC day: 1000 right answers, all at the maximum. No person plays that much in a
// day (a level has 5 questions); it only stops forged games from filling the wallet without end
const POINTS_PER_DAY = 1000 * MAX_ANSWER_POINTS;

/** Fields of a question that are always numbers (engine.js, puzzles.js): the admin panel draws them into its pictures. */
const REPORT_NUMBERS = ['d', 'answer', 'limit', 'result',
    'gearsData.count', 'gearsData.teeth.*', 'gearsData.startIdx', 'gearsData.targetIdx', 'gearsData.turns',
    'lasersData.size', 'lasersData.startX', 'lasersData.startY', 'lasersData.path.*.*',
    'mobilesData.beams.*.x', 'mobilesData.beams.*.y', 'mobilesData.beams.*.dL', 'mobilesData.beams.*.dR',
    'origamiData.size', 'origamiData.punch.*.*', 'origamiData.finalBounds.*', 'origamiData.stepBounds.*.sx', 'origamiData.stepBounds.*.sy',
    'origamiData.stepBounds.*.bBefore.*', 'origamiData.stepBounds.*.bAfter.*', 'pipesData.connections.*.h'];

/** True when some text (or key) of a reported question could open an HTML tag: "<" before a letter, "/", "!" or "?". */
function has_markup($v): bool
{
    if (is_string($v)) return (bool)preg_match('/<[A-Za-z\/!?]/', $v);
    if (!is_array($v)) return false;
    foreach ($v as $k => $x) {
        if (has_markup((string)$k) || has_markup($x)) return true;
    }
    return false;
}

/** True when every field at $path (keys, "*" for every item) is a number, or is not there at all. */
function numbers_at($v, array $path): bool
{
    if (!$path) return is_int($v) || is_float($v);
    if (!is_array($v)) return true;
    $k = array_shift($path);
    foreach ($k === '*' ? array_keys($v) : (array_key_exists($k, $v) ? [$k] : []) as $key) {
        if (!numbers_at($v[$key], $path)) return false;
    }
    return true;
}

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
    $st = db()->prepare('SELECT 1 FROM ' . t('users') . ' WHERE username = ? AND id <> ?');
    $st->execute([$name, $self]);
    if ($st->fetchColumn()) fail('username_taken', 409);
    return $name;
}

function mail_lang(array $b): string
{
    $l = (string)($b['lang'] ?? '');
    return in_array($l, LANGS, true) ? $l : 'en';
}

function valid_email(string $email): void
{
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('email_invalid', 422);
}

function user_row(int $id): array
{
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([$id]);
    return $st->fetch() ?: [];
}

function new_user(string $name, string $username, string $email, string $hash, ?string $googleSub): int
{
    db()->prepare('INSERT INTO ' . t('users') . ' (name, username, email, password_hash, google_sub, created_at, last_login_at) VALUES (?,?,?,?,?,?,?)')
        ->execute([$name, $username, $email, $hash, $googleSub, now_utc(), now_utc()]);
    return (int)db()->lastInsertId();
}

function signed_in(int $uid): void
{
    db()->prepare('UPDATE ' . t('users') . ' SET last_login_at = ? WHERE id = ?')->execute([now_utc(), $uid]);
    $csrf = create_auth_session($uid);
    send_json(['ok' => true, 'user' => public_user(user_row($uid)), 'csrf' => $csrf]);
}

/**
 * The daily challenge can be sent (and its ranking read) only for the challenge of these days. The device names the day
 * in its own time zone (dayText in engine.js), which is yesterday, today or tomorrow in UTC: from UTC−12 to UTC+14.
 * Without tomorrow, players in Italy could not send the challenge they play between midnight and 1 (2 in summer).
 */
function daily_day_ok(string $day): bool
{
    return in_array($day, [gmdate('Y-m-d', time() - 86400), gmdate('Y-m-d'), gmdate('Y-m-d', time() + 86400)], true);
}

/** Checks one game sent by the device; null when it makes no sense. */
function clean_game(array $g): ?array
{
    $uid = (string)($g['uid'] ?? '');
    $mode = (string)($g['mode'] ?? '');
    $day = (string)($g['day'] ?? '');
    if (!preg_match('/^[a-z0-9]{16}$/', $uid)) return null;
    if (!in_array($mode, ['level', 'survival', 'daily', 'difficulty'], true)) return null;
    $diff = $mode === 'difficulty' ? (string)($g['diffKey'] ?? '') : null;
    if ($diff !== null && !in_array($diff, DIFFICULTIES, true)) return null;
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $day) || !checkdate((int)substr($day, 5, 2), (int)substr($day, 8, 2), (int)substr($day, 0, 4))) return null;
    if (strtotime($day . ' UTC') > time() + 2 * 86400) return null;
    $total = (int)($g['total'] ?? 0);
    $correct = (int)($g['correct'] ?? 0);
    if ($total < 1 || $total > 1000 || $correct < 0 || $correct > $total) return null;
    // No question gives more than MAX_ANSWER_POINTS, and only a right answer gives points
    if ((int)($g['score'] ?? 0) > $correct * MAX_ANSWER_POINTS) return null;
    // The daily challenge feeds the public ranking: only the challenge of these days, 10 questions, and at least
    // 2 seconds for each (nobody reads and answers faster)
    if ($mode === 'daily' && (!daily_day_ok($day) || $total !== 10 || (int)($g['seconds'] ?? 0) < $total * 2)) return null;
    $cats = [];
    foreach ((array)($g['cats'] ?? []) as $k => $v) {
        if (!is_string($k) || !preg_match('/^[a-z]{1,12}$/', $k) || !is_array($v) || count($cats) >= 50) continue;
        $cats[$k] = [max(0, min(1000, (int)($v[0] ?? 0))), max(0, min(1000, (int)($v[1] ?? 0)))];
    }
    return [
        'uid' => $uid, 'mode' => $mode, 'diff' => $diff,
        'stage' => $mode === 'level' ? max(1, min(MAX_STAGE, (int)($g['stage'] ?? 1))) : 0,
        'stars' => max(0, min(3, (int)($g['stars'] ?? 0))),
        'score' => max(0, min(1000000, (int)($g['score'] ?? 0))),
        'spent' => max(0, min(1000000, (int)($g['spent'] ?? 0))),
        'correct' => $correct, 'total' => $total,
        'seconds' => max(0, min(86400, (int)($g['seconds'] ?? 0))),
        'cats' => json_encode((object)$cats), 'day' => $day,
    ];
}

/** Every finished game of the user, in the same shape the device keeps them. */
function user_games(int $uid): array
{
    $st = db()->prepare('SELECT uid, mode, diff_key, stage, stars, score, spent, correct, total, seconds, cats, day FROM ' . t('games') . ' WHERE user_id = ? ORDER BY played_at, uid');
    $st->execute([$uid]);
    return array_map(fn($g) => [
        'uid' => $g['uid'], 'mode' => $g['mode'], 'diffKey' => $g['diff_key'], 'stage' => (int)$g['stage'], 'stars' => (int)$g['stars'], 'score' => (int)$g['score'], 'spent' => (int)$g['spent'], 'correct' => (int)$g['correct'],
        'total' => (int)$g['total'], 'seconds' => (int)$g['seconds'], 'cats' => json_decode($g['cats'], true) ?: new stdClass(), 'day' => $g['day'],
    ], $st->fetchAll());
}

// ---------- what the admin panel changes in the game ----------

/** The settings of the game: stored values over the defaults, which are the same as in engine.js. */
function game_settings(): array
{
    $s = ['levelLength' => 5, 'hintCost' => ['novice' => 40, 'easy' => 60, 'medium' => 90, 'hard' => 130, 'expert' => 170, 'master' => 220, 'legend' => 280], 'disabledCats' => [], 'disabledRiddles' => [], 'difficulty' => (object)[], 'catWeights' => (object)[]];
    try {
        foreach (db()->query('SELECT k, v FROM ' . t('settings')) as $row) {
            if (!array_key_exists($row['k'], $s)) continue;
            $v = json_decode((string)$row['v'], true);
            if ($row['k'] === 'hintCost' && is_array($v)) {
                $s['hintCost'] = array_replace($s['hintCost'], $v);
            } elseif ($row['k'] === 'difficulty' || $row['k'] === 'catWeights') {
                $s[$row['k']] = is_array($v) ? (object)$v : (object)[];
            } else {
                $s[$row['k']] = $v;
            }
        }
    } catch (Throwable $e) {
        // Fallback to defaults if table cannot be queried
    }
    return $s;
}

function question_out(array $q): array
{
    return ['id' => 'c' . $q['id'], 'level' => $q['tier'], 'd' => (float)$q['difficulty'], 'custom' => true, 't' => json_decode($q['data'], true)];
}

/** Settings and active questions, public: the game reads them at start and keeps a copy for offline play. */
function game_config(): array
{
    $list = db()->query('SELECT * FROM ' . t('questions') . ' WHERE active = 1 ORDER BY id')->fetchAll();
    return game_settings() + ['questions' => array_map('question_out', $list)];
}

/** Checks the texts of a question: IT and EN are required, the other languages are all or nothing. */
function clean_question_data(array $texts): array
{
    $out = [];
    foreach (LANGS as $l) {
        $x = $texts[$l] ?? null;
        $q = is_array($x) ? s($x, 'q', 400) : '';
        $w = is_array($x) ? s($x, 'why', 400) : '';
        $o = [];
        foreach (array_slice((array)(is_array($x) ? ($x['options'] ?? []) : []), 0, 4) as $v) $o[] = is_string($v) || is_numeric($v) ? mb_substr(trim((string)$v), 0, 80) : '';
        $o = array_pad($o, 4, '');
        $empty = $q === '' && $w === '' && implode('', $o) === '';
        if ($empty && !in_array($l, REQUIRED_LANGS, true)) continue;
        if ($q === '' || $w === '' || in_array('', $o, true)) send_json(['ok' => false, 'error' => 'question_incomplete', 'lang' => $l], 422);
        if (count(array_unique($o)) !== 4) send_json(['ok' => false, 'error' => 'question_repeated', 'lang' => $l], 422);
        $out[$l] = [$q, $w, $o];
    }
    return $out;
}

function admin_writer(): array
{
    only('POST');
    $u = require_admin();
    require_csrf($u);
    return $u;
}

function target_player(array $me, array $b): array
{
    $id = (int)($b['id'] ?? 0);
    if ($id === (int)$me['id']) fail('not_yourself', 422);
    $row = user_row($id);
    if (!$row) fail('bad_request', 404);
    return $row;
}

// ---------- Google and SavAccount: signing in and joining an account that already exists ----------

require dirname(__DIR__, 2) . '/identity/identity.php';

/** The language of the messages of the sign-in: the app sends it with every request. */
function identity_lang(): string
{
    $h = strtolower((string)($_SERVER['HTTP_X_LANG'] ?? ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')));
    return strpos($h, 'it') === 0 ? 'it' : 'en';
}

identity_setup([
    'name' => 'ThinkHop', 'cookie' => 'thinkhop', 'lang' => fn() => identity_lang(),
    'fail' => function (string $code, int $http): void {
        fail($code, $http);
    },
    'accepted' => fn(array $b) => !empty($b['acceptPrivacy']),
    'create' => fn(array $who, array $b) => new_user($who['name'] ?: explode('@', $who['email'])[0], clean_username($b), $who['email'], '', null),
    'writer' => fn() => writer(),
    'langs' => LANGS,
]);
identity_route($r);

switch ($r) {

    case 'auth.config':
        // credentials.php is there but install-db.php has not created the tables yet: the game goes on without accounts
        try {
            $game = game_config();
        } catch (PDOException $e) {
            error_log('ThinkHop API: ' . $e->getMessage());
            send_json(['ok' => true, 'accounts' => false, 'installNeeded' => true, 'googleClientId' => '', 'game' => null]);
        }
        $admins = (int)db()->query('SELECT COUNT(*) FROM ' . t('users') . ' WHERE role >= ' . ROLE_ADMIN)->fetchColumn();
        send_json(['ok' => true, 'accounts' => true, 'needsAdmin' => $admins === 0, 'googleClientId' => (string)config_value('google_client_id', ''), 'savAccount' => sav_enabled(), 'game' => $game]);

    case 'auth.me':
        only('GET');
        $u = current_user();
        if (!$u || $u['status'] !== 'active') send_json(['ok' => true, 'user' => null]);
        send_json(['ok' => true, 'user' => public_user(user_row($u['id'])), 'csrf' => $u['csrf_token']]);

    case 'auth.register':
        only('POST');
        if (too_many_attempts('register', 5, 60)) fail('rate_limited', 429);
        $b = body();
        $name = s($b, 'name', 80);
        $email = mb_strtolower(s($b, 'email', 190));
        $pw = (string)($b['password'] ?? '');
        valid_name($name);
        valid_email($email);
        validate_password($pw);
        $username = clean_username($b);
        if (empty($b['acceptPrivacy'])) fail('privacy_required', 422);
        record_attempt('register');
        // The same answer whether the address is new or already registered, so nobody can find out who has an account:
        // the account is used after opening the link of the email, which also signs in (auth.verify)
        $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE email = ?');
        $st->execute([$email]);
        $row = $st->fetch();
        $hash = password_hash($pw, PASSWORD_DEFAULT);
        // The link carries the name and password of this sign-up: they become the account's only if this link confirms it
        if (!$row) send_verification(user_row(ident_signup_mark(new_user($name, $username, $email, $hash, null), 'email')), mail_lang($b), $name, $hash);
        elseif (empty($row['email_verified_at']) && $row['status'] === 'active' && !too_many_attempts('verify_mail', 3, 60)) {
            // Whoever never confirmed the address gets a link again, with the password typed now (not the first sign-up's);
            // whoever did just signs in
            record_attempt('verify_mail');
            send_verification($row, mail_lang($b), $name, $hash);
        }
        send_json(['ok' => true, 'checkEmail' => true]);

    case 'auth.login':
        only('POST');
        if (too_many_attempts('login', 10, 15)) fail('rate_limited', 429);
        $b = body();
        $email = mb_strtolower(s($b, 'email', 190));
        $pw = (string)($b['password'] ?? '');
        $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE email = ?');
        $st->execute([$email]);
        $row = $st->fetch();
        // One answer for an unknown address, a wrong password and a Google-only account, in about the same time
        $ok = $row && $row['password_hash'] !== '' ? password_verify($pw, $row['password_hash']) : password_hash($pw, PASSWORD_DEFAULT) === '';
        if (!$ok) {
            record_attempt('login');
            fail('bad_credentials', 401);
        }
        if ($row['status'] !== 'active') fail('disabled', 403);
        // The failed attempts are not cleared here: otherwise signing into one's own account between guesses
        // would reset the counter, and the limit above would never stop anyone
        if (password_needs_rehash($row['password_hash'], PASSWORD_DEFAULT)) db()->prepare('UPDATE ' . t('users') . ' SET password_hash = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $row['id']]);
        signed_in((int)$row['id']);

    case 'auth.google':
        // Sign in (or sign up) with Google. A new account needs the privacy consent: the first call answers
        // "needs_signup" and the app asks for it, then calls again.
        only('POST');
        if (too_many_attempts('login', 20, 15)) fail('rate_limited', 429);
        $b = body();
        // Already linked: signs in. An address that has an account: proves it first (identity/identity.php)
        ident_sign_in('google', verify_google_token((string)($b['credential'] ?? '')), $b);

    case 'auth.resend':
        $u = writer(true);
        if (!empty($u['email_verified_at'])) send_json(['ok' => true, 'user' => public_user(user_row((int)$u['id']))]);
        if (too_many_attempts('verify_mail', 3, 60)) fail('rate_limited', 429);
        record_attempt('verify_mail');
        send_verification(user_row((int)$u['id']), mail_lang(body()), null, null); // no new password: the account keeps its own
        send_json(['ok' => true]);

    case 'auth.verify':
        // The link of the email opens the app, which asks for this with a button: mail scanners that open links do nothing
        only('POST');
        if (too_many_attempts('verify', 20, 15)) fail('rate_limited', 429);
        $token = (string)(body()['token'] ?? '');
        $st = db()->prepare('SELECT user_id, name, password_hash FROM ' . t('email_tokens') . ' WHERE token_hash = ? AND expires_at > ?');
        $st->execute([hash('sha256', $token), now_utc()]);
        $tok = $st->fetch();
        $uid = $tok ? (int)$tok['user_id'] : 0;
        if (!$uid) {
            record_attempt('verify');
            fail('token_invalid', 410);
        }
        if (empty(user_row($uid)['email_verified_at']) && !empty($tok['password_hash'])) {
            // The first confirmation: the account takes the name and password of the sign-up this link was sent for.
            // Whoever registered this address earlier without being able to read its email loses the account.
            db()->prepare('UPDATE ' . t('users') . ' SET password_hash = ?, name = COALESCE(?, name) WHERE id = ?')->execute([$tok['password_hash'], $tok['name'], $uid]);
        }
        db()->prepare('UPDATE ' . t('users') . ' SET email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?')->execute([now_utc(), $uid]);
        db()->prepare('DELETE FROM ' . t('email_tokens') . ' WHERE user_id = ?')->execute([$uid]);
        // Every older session is signed out: only the device that opened the link stays signed in
        db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$uid]);
        if (user_row($uid)['status'] !== 'active') fail('disabled', 403);
        signed_in($uid); // a magic link: it also signs in on the device that opened it

    case 'auth.logout':
        only('POST');
        $u = current_user();
        if ($u) require_csrf($u);
        destroy_auth_session();
        send_json(['ok' => true]);

    case 'auth.profile':
        // Only the name: the email is the identity of the account (and of its Google sign-in), so it never changes
        $u = writer();
        $name = s(body(), 'name', 80);
        valid_name($name);
        db()->prepare('UPDATE ' . t('users') . ' SET name = ? WHERE id = ?')->execute([$name, $u['id']]);
        send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

    case 'auth.username':
        $u = writer();
        $username = clean_username(body(), (int)$u['id']);
        db()->prepare('UPDATE ' . t('users') . ' SET username = ? WHERE id = ?')->execute([$username, $u['id']]);
        send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

    case 'auth.ranking':
        $u = writer();
        db()->prepare('UPDATE ' . t('users') . ' SET show_in_ranking = ? WHERE id = ?')->execute([empty(body()['visible']) ? 0 : 1, $u['id']]);
        send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

    case 'avatar.buy':
        // Paid in points; a transaction locks the user row so two taps at once never spend the same points twice
        $u = writer();
        $uid = (int)$u['id'];
        $id = s(body(), 'item', 30);
        $st = db()->prepare('SELECT price FROM ' . t('avatar_items') . ' WHERE id = ? AND enabled = 1');
        $st->execute([$id]);
        $price = $st->fetchColumn();
        if ($price === false) fail('not_found', 404);
        $price = (int)$price;
        $st = db()->prepare('SELECT 1 FROM ' . t('user_items') . ' WHERE user_id = ? AND item_id = ?');
        $st->execute([$uid, $id]);
        if ($st->fetchColumn() || $price === 0) send_json(['ok' => true, 'user' => public_user(user_row($uid))]);
        db()->beginTransaction();
        try {
            $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE id = ? FOR UPDATE');
            $st->execute([$uid]);
            $row = $st->fetch();
            if (!$row || user_balance($row) < $price) {
                db()->rollBack();
                fail('not_enough_points', 422);
            }
            db()->prepare('INSERT IGNORE INTO ' . t('user_items') . ' (user_id, item_id, price, bought_at) VALUES (?,?,?,?)')->execute([$uid, $id, $price, now_utc()]);
            db()->commit();
        } catch (PDOException $e) {
            if (db()->inTransaction()) db()->rollBack();
            throw $e;
        }
        send_json(['ok' => true, 'user' => public_user(user_row($uid))]);

    case 'avatar.set':
        // character:background:accessory:frame; an empty character is the initial. Only what is owned (or free) can be worn.
        $u = writer();
        $uid = (int)$u['id'];
        $b = body();
        $owned = array_column(array_filter(avatar_shop($uid), fn($i) => $i['owned']), 'kind', 'id');
        $character = s($b, 'character', 30);
        $background = s($b, 'background', 30);
        $accessory = s($b, 'accessory', 30);
        $frame = s($b, 'frame', 30);
        if ($character !== '' && ($owned[$character] ?? '') !== 'character') fail('not_owned', 403);
        if ($background !== '' && ($owned[$background] ?? '') !== 'background') fail('not_owned', 403);
        if ($accessory !== '' && ($owned[$accessory] ?? '') !== 'accessory') fail('not_owned', 403);
        if ($frame !== '' && ($owned[$frame] ?? '') !== 'frame') fail('not_owned', 403);
        $code = rtrim("$character:$background:$accessory:$frame", ':');
        db()->prepare('UPDATE ' . t('users') . ' SET avatar = ? WHERE id = ?')->execute([$code === '' ? null : $code, $uid]);
        send_json(['ok' => true, 'user' => public_user(user_row($uid))]);

    case 'board.daily':
        // Only usernames, avatars and results: nothing else about a player leaves the server
        only('POST');
        $b = body();
        $day = (string)($b['day'] ?? '');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $day)) fail('bad_request', 422);
        // Only the challenge of these days: the old rankings are not for browsing (see daily_day_ok)
        if (!daily_day_ok($day)) fail('bad_request', 422);
        $u = current_user();
        $me = $u ? (int)$u['id'] : 0;
        $friendsOnly = ($b['scope'] ?? '') === 'friends';
        if ($friendsOnly && !$u) fail('unauthenticated', 401);
        $sql = 'SELECT u.id, u.username, u.avatar, MAX(g.score) AS score, MAX(g.correct) AS correct, MAX(g.total) AS total, MIN(g.seconds) AS seconds
            FROM ' . t('games') . ' g JOIN ' . t('users') . " u ON u.id = g.user_id
            WHERE g.mode = 'daily' AND g.day = ? AND u.username IS NOT NULL AND u.status = 'active'";
        $args = [$day];
        // Who chose to stay out is seen by nobody else: they still find their own result
        $sql .= ' AND (u.show_in_ranking = 1 OR u.id = ?)';
        $args[] = $me;
        if ($friendsOnly) {
            $sql .= ' AND (u.id = ? OR u.id IN (SELECT friend_id FROM ' . t('friends') . ' WHERE user_id = ?))';
            array_push($args, $me, $me);
        }
        $st = db()->prepare($sql . ' GROUP BY u.id, u.username, u.avatar ORDER BY score DESC, seconds ASC, u.username LIMIT 1000');
        $st->execute($args);
        $rows = [];
        foreach ($st->fetchAll() as $i => $x) {
            if ($i >= 50 && (int)$x['id'] !== $me) continue; // the top of the ranking, plus the player wherever they are
            $rows[] = ['rank' => $i + 1, 'username' => $x['username'], 'avatar' => $x['avatar'] ?? null, 'score' => (int)$x['score'], 'correct' => (int)$x['correct'], 'total' => (int)$x['total'], 'seconds' => (int)$x['seconds'], 'me' => (int)$x['id'] === $me];
        }
        send_json(['ok' => true, 'rows' => $rows]);

    case 'friends.list':
        $u = writer();
        $st = db()->prepare('SELECT u.username, u.avatar FROM ' . t('friends') . ' f JOIN ' . t('users') . " u ON u.id = f.friend_id WHERE f.user_id = ? AND u.status = 'active' AND u.username IS NOT NULL ORDER BY u.username");
        $st->execute([$u['id']]);
        send_json(['ok' => true, 'friends' => array_map(fn($x) => ['username' => $x['username'], 'avatar' => $x['avatar'] ?? null], $st->fetchAll())]);

    case 'friends.search':
        $u = writer();
        $q = trim((string)(body()['q'] ?? ''));
        if (!preg_match('/^[A-Za-z0-9_]{2,20}$/', $q)) send_json(['ok' => true, 'players' => []]);
        $st = db()->prepare('SELECT u.username, u.avatar, f.friend_id IS NOT NULL AS friend FROM ' . t('users') . ' u LEFT JOIN ' . t('friends') . " f ON f.friend_id = u.id AND f.user_id = ?
            WHERE u.username LIKE ? AND u.id <> ? AND u.status = 'active' ORDER BY u.username LIMIT 20");
        $st->execute([$u['id'], str_replace('_', '\\_', $q) . '%', $u['id']]);
        send_json(['ok' => true, 'players' => array_map(fn($x) => ['username' => $x['username'], 'avatar' => $x['avatar'] ?? null, 'friend' => (bool)$x['friend']], $st->fetchAll())]);

    case 'friends.add':
    case 'friends.remove':
        $u = writer();
        $st = db()->prepare('SELECT id FROM ' . t('users') . " WHERE username = ? AND status = 'active'");
        $st->execute([(string)(body()['username'] ?? '')]);
        $id = (int)$st->fetchColumn();
        if (!$id || $id === (int)$u['id']) fail('not_found', 404);
        if ($r === 'friends.remove') {
            db()->prepare('DELETE FROM ' . t('friends') . ' WHERE user_id = ? AND friend_id = ?')->execute([$u['id'], $id]);
            send_json(['ok' => true]);
        }
        $st = db()->prepare('SELECT COUNT(*) FROM ' . t('friends') . ' WHERE user_id = ?');
        $st->execute([$u['id']]);
        if ((int)$st->fetchColumn() >= MAX_FRIENDS) fail('too_many_friends', 422);
        $ins = db()->prepare('INSERT IGNORE INTO ' . t('friends') . ' (user_id, friend_id, created_at) VALUES (?,?,?)');
        $ins->execute([$u['id'], $id, now_utc()]);
        $me = user_row((int)$u['id']);
        if ($ins->rowCount() && !empty($me['username'])) notify_user($id, 'friends', gmdate('Y-m-d'), $me['username'], ['name' => $me['username']]);
        send_json(['ok' => true]);

    case 'notify.get':
        $u = writer();
        $row = user_row((int)$u['id']);
        $now = new DateTimeImmutable('now', new DateTimeZone(SERVER_TIMEZONE));
        send_json([
            'ok' => true,
            'types' => NOTIFY_TYPES,
            'live' => NOTIFY_LIVE,
            'scheduled' => NOTIFY_SCHEDULED,
            'off' => notify_off($row),
            'hours' => notify_hours($row),
            'server_tz' => SERVER_TIMEZONE,
            'server_time' => $now->format('H:i'),
            'server_offset' => $now->getOffset() / 3600,
        ]);

    case 'notify.save':
        $u = writer();
        $b = body();
        $off = array_values(array_intersect(NOTIFY_TYPES, (array)($b['off'] ?? [])));
        $rawHours = (array)($b['hours'] ?? []);
        $hours = DEFAULT_NOTIFY_HOURS;
        foreach (NOTIFY_SCHEDULED as $k) {
            if (isset($rawHours[$k]) && is_numeric($rawHours[$k])) {
                $h = max(0, min(23, (int)$rawHours[$k]));
                $hours[$k] = $h;
            }
        }
        db()->prepare('UPDATE ' . t('users') . ' SET notify_off = ?, notify_hours = ? WHERE id = ?')->execute([json_encode($off), json_encode($hours), $u['id']]);
        db()->prepare('DELETE FROM ' . t('notifications') . " WHERE user_id = ? AND sent_at IS NULL AND FIND_IN_SET(type, ?)")->execute([$u['id'], implode(',', $off)]);
        send_json(['ok' => true, 'off' => $off, 'hours' => $hours]);

    case 'notify.pending':
        // Called by the service worker when a push wakes it: what it reads is told once
        only('GET');
        $u = require_user();
        $row = user_row((int)$u['id']);
        $st = db()->prepare('SELECT id, type, data FROM ' . t('notifications') . ' WHERE user_id = ? AND sent_at IS NULL AND created_at > ? ORDER BY id LIMIT 5');
        $st->execute([$u['id'], gmdate('Y-m-d H:i:s', time() - 86400)]);
        $list = $st->fetchAll();
        $out = array_map(fn($n) => ['type' => $n['type'], 'text' => notify_text((string)($row['notify_lang'] ?: 'en'), $n['type'], json_decode($n['data'], true) ?: [])], $list);
        if ($list) db()->prepare('UPDATE ' . t('notifications') . ' SET sent_at = ? WHERE user_id = ? AND sent_at IS NULL AND id <= ?')->execute([now_utc(), $u['id'], end($list)['id']]);
        send_json(['ok' => true, 'items' => $out]);

    case 'push.key':
        only('GET');
        require_user();
        $keys = vapid_keys();
        if (!$keys) fail('push_unavailable', 503);
        send_json(['ok' => true, 'key' => $keys['public']]);

    case 'push.subscribe':
        $u = writer();
        $b = body();
        $endpoint = (string)($b['endpoint'] ?? '');
        if (strlen($endpoint) > 700 || !push_endpoint_allowed($endpoint)) fail('bad_request', 422);
        $st = db()->prepare('SELECT COUNT(*) FROM ' . t('push_subscriptions') . ' WHERE user_id = ?');
        $st->execute([$u['id']]);
        if ((int)$st->fetchColumn() >= MAX_DEVICES) db()->prepare('DELETE FROM ' . t('push_subscriptions') . ' WHERE user_id = ? ORDER BY created_at LIMIT 1')->execute([$u['id']]);
        db()->prepare('INSERT INTO ' . t('push_subscriptions') . ' (user_id, endpoint, endpoint_hash, created_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)')
            ->execute([$u['id'], $endpoint, hash('sha256', $endpoint), now_utc()]);
        $lang = (string)($b['lang'] ?? '');
        if (in_array($lang, LANGS, true)) db()->prepare('UPDATE ' . t('users') . ' SET notify_lang = ? WHERE id = ?')->execute([$lang, $u['id']]);
        send_json(['ok' => true]);

    case 'push.unsubscribe':
        $u = writer();
        db()->prepare('DELETE FROM ' . t('push_subscriptions') . ' WHERE user_id = ? AND endpoint_hash = ?')->execute([$u['id'], hash('sha256', (string)(body()['endpoint'] ?? ''))]);
        send_json(['ok' => true]);

    case 'auth.password':
        $u = writer();
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '') {
            // A stolen session must not be able to guess the current password at will
            if (too_many_attempts('password', 10, 15)) fail('rate_limited', 429);
            if (!password_verify((string)($b['current'] ?? ''), $row['password_hash'])) {
                record_attempt('password');
                fail('bad_password', 422);
            }
        }
        $pw = (string)($b['password'] ?? '');
        validate_password($pw);
        db()->prepare('UPDATE ' . t('users') . ' SET password_hash = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $u['id']]);
        // A new password signs out every other device: only this session stays
        db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ? AND token_hash <> ?')->execute([$u['id'], hash('sha256', (string)($_COOKIE[AUTH_COOKIE] ?? ''))]);
        send_json(['ok' => true, 'user' => public_user(user_row($u['id']))]);

    case 'auth.delete':
        $u = writer(true);
        $b = body();
        $row = user_row($u['id']);
        if ($row['password_hash'] !== '' && !password_verify((string)($b['password'] ?? ''), $row['password_hash'])) fail('bad_password', 422);
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$u['id']]); // sessions and games follow (ON DELETE CASCADE)
        set_auth_cookie('', time() - 3600);
        send_json(['ok' => true]);

    // ---------- reports: a player flags a question, an administrator closes the report ----------
    case 'reports.create':
        $u = writer();
        $b = body();
        $reason = (string)($b['reason'] ?? '');
        if (!in_array($reason, REPORT_REASONS, true)) fail('bad_request', 422);
        $description = mb_substr(trim((string)($b['description'] ?? '')), 0, 1000);
        if ($reason === 'other' && mb_strlen($description) < 10) fail('report_describe', 422);
        $q = $b['question'] ?? null;
        $json = is_array($q) ? json_encode($q, JSON_UNESCAPED_UNICODE) : '';
        if (!$json || strlen($json) > 60000 || !isset($q['pid'], $q['cat'], $q['options'], $q['answer'])) fail('bad_request', 422);
        // A question is made by the engine: its texts never hold markup and the fields drawn into the pictures are numbers.
        // Anything else was forged to attack the admin panel, which draws the copy. Not every "<" or ">": the scales
        // write "🍒  >  🧀", and with a space after it a "<" can't open a tag anyway.
        if (has_markup($q)) fail('bad_request', 422);
        foreach (REPORT_NUMBERS as $path) {
            if (!numbers_at($q, explode('.', $path))) fail('bad_request', 422);
        }
        $pid = mb_substr((string)$q['pid'], 0, 60);
        $sig = mb_substr((string)($q['sig'] ?? ''), 0, 80) ?: hash('sha256', $json);
        $st = db()->prepare('SELECT COUNT(*) FROM ' . t('reports') . ' WHERE user_id = ? AND created_at > ?');
        $st->execute([$u['id'], gmdate('Y-m-d H:i:s', time() - 86400)]);
        if ((int)$st->fetchColumn() >= REPORTS_PER_DAY) fail('rate_limited', 429);
        $lang = preg_match('/^[a-z]{2}$/', (string)($b['lang'] ?? '')) ? (string)$b['lang'] : 'en';
        $ins = db()->prepare('INSERT IGNORE INTO ' . t('reports') . ' (user_id, pid, cat, sig, lang, reason, description, question, picked, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
        $ins->execute([$u['id'], $pid, mb_substr((string)$q['cat'], 0, 20), $sig, $lang, $reason, $description, $json, max(-1, min(9, (int)($b['picked'] ?? -1))), now_utc()]);
        if (!$ins->rowCount()) fail('already_reported', 409);
        send_json(['ok' => true]);

    case 'reports.mine':
        // The player's own reports; the closed ones not seen yet are told once, then marked as seen
        only('GET');
        $u = require_user();
        $st = db()->prepare('SELECT id, pid, cat, reason, description, status, reward, created_at, closed_at, seen_at FROM ' . t('reports') . ' WHERE user_id = ? ORDER BY id DESC LIMIT 50');
        $st->execute([$u['id']]);
        $rows = array_map(fn($r) => ['id' => (int)$r['id'], 'pid' => $r['pid'], 'cat' => $r['cat'], 'reason' => $r['reason'], 'description' => $r['description'], 'status' => $r['status'],
            'reward' => (int)$r['reward'], 'created' => $r['created_at'], 'closed' => $r['closed_at'], 'news' => $r['status'] !== 'open' && $r['seen_at'] === null], $st->fetchAll());
        send_json(['ok' => true, 'reports' => $rows]);

    case 'reports.seen':
        $u = writer();
        db()->prepare('UPDATE ' . t('reports') . " SET seen_at = ? WHERE user_id = ? AND status <> 'open' AND seen_at IS NULL")->execute([now_utc(), $u['id']]);
        send_json(['ok' => true]);

    case 'sync':
        // The device sends the games the server has not seen yet and gets back all of them
        $u = writer();
        $b = body();
        $ins = db()->prepare('INSERT IGNORE INTO ' . t('games') . ' (user_id, uid, mode, diff_key, stage, stars, score, spent, correct, total, seconds, cats, day, played_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
        $added = [];
        // At most POINTS_PER_DAY a UTC day: past it, the games are still kept, with only the points left for the day.
        // The user row is locked, so two syncs at once can't both use the same room.
        db()->beginTransaction();
        try {
            $lock = db()->prepare('SELECT id FROM ' . t('users') . ' WHERE id = ? FOR UPDATE');
            $lock->execute([$u['id']]);
            $lock->fetchColumn();
            $st = db()->prepare('SELECT COALESCE(SUM(score), 0) FROM ' . t('games') . ' WHERE user_id = ? AND played_at >= ?');
            $st->execute([$u['id'], gmdate('Y-m-d 00:00:00')]);
            $room = max(0, POINTS_PER_DAY - (int)$st->fetchColumn());
            foreach (array_slice((array)($b['games'] ?? []), 0, 500) as $g) {
                $c = is_array($g) ? clean_game($g) : null;
                if (!$c) continue;
                $c['score'] = min($c['score'], $room);
                $ins->execute([$u['id'], $c['uid'], $c['mode'], $c['diff'], $c['stage'], $c['stars'], $c['score'], $c['spent'], $c['correct'], $c['total'], $c['seconds'], $c['cats'], $c['day'], now_utc()]);
                if ($ins->rowCount()) {
                    $room -= $c['score'];
                    $added[] = $c;
                }
            }
            db()->commit();
        } catch (Throwable $e) {
            if (db()->inTransaction()) db()->rollBack();
            throw $e;
        }
        foreach ($added as $c) notify_overtaken(user_row((int)$u['id']), $c);
        send_json(['ok' => true, 'games' => user_games($u['id']), 'user' => public_user(user_row((int)$u['id']))]);

    // ======================================================== admin panel

    case 'admin.overview':
        only('GET');
        require_admin();
        $n = fn(string $sql) => (int)db()->query($sql)->fetchColumn();
        $g = t('games');
        $perCat = [];
        try {
            foreach (db()->query("SELECT cats FROM $g ORDER BY played_at DESC LIMIT 5000") as $row) {
                $parsed = json_decode((string)($row['cats'] ?? ''), true);
                if (!is_array($parsed)) continue;
                foreach ($parsed as $c => $v) {
                    if (!is_array($v)) continue;
                    $perCat[$c][0] = ($perCat[$c][0] ?? 0) + (int)($v[0] ?? 0);
                    $perCat[$c][1] = ($perCat[$c][1] ?? 0) + (int)($v[1] ?? 0);
                }
            }
        } catch (Throwable $e) {
            $perCat = [];
        }
        try {
            $stages = db()->query("SELECT stage, COUNT(*) AS played, SUM(stars > 0) AS passed FROM $g WHERE mode = 'level' GROUP BY stage ORDER BY stage")->fetchAll();
        } catch (Throwable $e) {
            $stages = [];
        }
        send_json(['ok' => true,
            'counts' => [
                'players' => $n('SELECT COUNT(*) FROM ' . t('users')),
                'games' => $n("SELECT COUNT(*) FROM $g"),
                'week' => $n("SELECT COUNT(*) FROM $g WHERE played_at > UTC_TIMESTAMP() - INTERVAL 7 DAY"),
                'questions' => $n('SELECT COUNT(*) FROM ' . t('questions') . ' WHERE active = 1'),
                'right' => $n("SELECT COALESCE(SUM(correct), 0) FROM $g"),
                'answers' => $n("SELECT COALESCE(SUM(total), 0) FROM $g"),
            ],
            'cats' => (object)$perCat,
            'stages' => $stages,
            'settings' => game_settings(),
        ]);

    case 'admin.settings.save':
        admin_writer();
        $b = body();
        $cats = array_values(array_intersect(QUESTION_TYPES, (array)($b['disabledCats'] ?? [])));
        if (count($cats) >= count(QUESTION_TYPES)) fail('no_types_left', 422);
        $riddles = array_values(array_filter((array)($b['disabledRiddles'] ?? []), fn($x) => is_string($x) && preg_match('/^[a-z0-9-]{2,30}$/', $x)));
        $difficulty = [];
        foreach ((array)($b['difficulty'] ?? []) as $k => $v) {
            if (is_string($k) && preg_match('/^[a-z0-9-]{2,30}$/', $k) && is_numeric($v)) $difficulty[$k] = round(max(0, min(MAX_DIFFICULTY, (float)$v)), 2);
        }
        $cost = [];
        foreach (TIERS as $tier) $cost[$tier] = max(0, min(5000, (int)(((array)($b['hintCost'] ?? []))[$tier] ?? 0)));
        $catWeights = [];
        foreach ((array)($b['catWeights'] ?? []) as $k => $v) {
            if (is_string($k) && in_array($k, QUESTION_TYPES, true) && is_numeric($v)) {
                $catWeights[$k] = round(max(0.0, min(1.0, (float)$v)), 2);
            }
        }
        $values = ['levelLength' => max(3, min(10, (int)($b['levelLength'] ?? 5))), 'hintCost' => $cost, 'disabledCats' => $cats, 'disabledRiddles' => $riddles, 'difficulty' => (object)$difficulty, 'catWeights' => (object)$catWeights];
        $st = db()->prepare('INSERT INTO ' . t('settings') . ' (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)');
        foreach ($values as $k => $v) $st->execute([$k, json_encode($v)]);
        send_json(['ok' => true, 'settings' => game_settings()]);

    case 'admin.questions':
        only('GET');
        require_admin();
        $list = db()->query('SELECT * FROM ' . t('questions') . ' ORDER BY id DESC')->fetchAll();
        send_json(['ok' => true, 'questions' => array_map(fn($q) => ['id' => (int)$q['id'], 'tier' => $q['tier'], 'difficulty' => (float)$q['difficulty'], 'active' => (bool)$q['active'], 'data' => json_decode($q['data'], true)], $list), 'settings' => game_settings()]);

    case 'admin.question.save':
        admin_writer();
        $b = body();
        if (!is_numeric($b['difficulty'] ?? null)) fail('bad_request', 422);
        $difficulty = round(max(0, min(MAX_DIFFICULTY, (float)$b['difficulty'])), 2);
        $tier = TIERS[min(6, (int)floor($difficulty / 1.5))];
        $data = json_encode(clean_question_data((array)($b['texts'] ?? [])), JSON_UNESCAPED_UNICODE);
        $active = empty($b['active']) ? 0 : 1;
        $id = (int)($b['id'] ?? 0);
        if ($id) db()->prepare('UPDATE ' . t('questions') . ' SET tier = ?, difficulty = ?, active = ?, data = ?, updated_at = ? WHERE id = ?')->execute([$tier, $difficulty, $active, $data, now_utc(), $id]);
        else db()->prepare('INSERT INTO ' . t('questions') . ' (tier, difficulty, active, data, created_at, updated_at) VALUES (?,?,?,?,?,?)')->execute([$tier, $difficulty, $active, $data, now_utc(), now_utc()]);
        send_json(['ok' => true]);

    case 'admin.question.delete':
        admin_writer();
        db()->prepare('DELETE FROM ' . t('questions') . ' WHERE id = ?')->execute([(int)(body()['id'] ?? 0)]);
        send_json(['ok' => true]);

    case 'admin.games':
        only('GET');
        require_admin();
        try {
            $games = db()->query('SELECT g.user_id, g.uid, g.mode, g.stage, g.stars, g.score, g.spent, g.correct, g.total, g.seconds, g.played_at, COALESCE(u.name, "–") AS name FROM ' . t('games') . ' g LEFT JOIN ' . t('users') . ' u ON u.id = g.user_id ORDER BY g.played_at DESC LIMIT 200')->fetchAll();
        } catch (Throwable $e) {
            $games = [];
        }
        send_json(['ok' => true, 'games' => $games]);

    case 'admin.game.delete':
        admin_writer();
        $b = body();
        db()->prepare('DELETE FROM ' . t('games') . ' WHERE user_id = ? AND uid = ?')->execute([(int)($b['userId'] ?? 0), (string)($b['uid'] ?? '')]);
        send_json(['ok' => true]);

    case 'admin.players':
        only('GET');
        $me = require_admin();
        ident_schema();
        $players = db()->query('SELECT u.id, u.signup_via, u.signup_method, u.web_at, u.app_at, u.seen_langs, u.notify_lang, u.sav_sub IS NOT NULL AS sav_sub, u.google_sub IS NOT NULL AS google_sub, IF(u.password_hash = \'\', \'\', \'1\') AS password_hash, u.name, u.username, u.avatar, u.email, u.role, u.status, u.created_at, u.last_login_at, u.google_sub IS NOT NULL AS google, u.email_verified_at IS NOT NULL AS verified,
            COUNT(g.uid) AS games, GREATEST(0, ' . START_POINTS . ' + COALESCE(SUM(g.score), 0) - COALESCE(SUM(g.spent), 0) - COALESCE((SELECT SUM(price) FROM ' . t('user_items') . ' ui WHERE ui.user_id = u.id), 0) + u.points_adjust) AS points, COALESCE(SUM(g.spent), 0) AS spent, COALESCE(MAX(CASE WHEN g.stars > 0 THEN g.stage END), 0) AS stage
            FROM ' . t('users') . ' u LEFT JOIN ' . t('games') . ' g ON g.user_id = u.id GROUP BY u.id ORDER BY u.created_at DESC LIMIT 1000')->fetchAll();
        foreach ($players as &$p) {
            $p['info'] = ident_info($p);
            unset($p['signup_via'], $p['signup_method'], $p['web_at'], $p['app_at'], $p['seen_langs'], $p['notify_lang'], $p['sav_sub'], $p['google_sub'], $p['password_hash']);
        }
        unset($p);
        send_json(['ok' => true, 'players' => $players, 'me' => $me['id']]);

    case 'admin.player.update':
        $me = admin_writer();
        $b = body();
        $row = target_player($me, $b);
        $status = ($b['status'] ?? $row['status']) === 'disabled' ? 'disabled' : 'active';
        $role = !empty($b['admin']) ? ROLE_ADMIN : 0;
        db()->prepare('UPDATE ' . t('users') . ' SET status = ?, role = ? WHERE id = ?')->execute([$status, $role, $row['id']]);
        if ($status === 'disabled') db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$row['id']]);
        send_json(['ok' => true]);

    case 'admin.player':
        // Read only: what one player did, for the administrators
        $me = admin_writer();
        $id = (int)(body()['id'] ?? 0);
        $row = user_row($id);
        if (!$row) fail('bad_request', 404);
        $g = t('games');
        $one = function (string $sql, array $args) {
            $st = db()->prepare($sql);
            $st->execute($args);
            return $st->fetch() ?: [];
        };
        $all = function (string $sql, array $args) {
            $st = db()->prepare($sql);
            $st->execute($args);
            return $st->fetchAll();
        };
        $sum = $one("SELECT COUNT(*) AS games, COALESCE(SUM(score), 0) AS earned, COALESCE(SUM(spent), 0) AS spent, COALESCE(SUM(correct), 0) AS correct,
            COALESCE(SUM(total), 0) AS total, COALESCE(SUM(seconds), 0) AS seconds, COUNT(DISTINCT CASE WHEN mode = 'level' AND stars > 0 THEN stage END) AS levels,
            COALESCE(MAX(CASE WHEN mode = 'level' AND stars > 0 THEN stage END), 0) AS top_level, COUNT(DISTINCT CASE WHEN mode = 'daily' THEN day END) AS dailies,
            COALESCE(MAX(CASE WHEN mode = 'daily' THEN score END), 0) AS best_daily, COALESCE(MAX(CASE WHEN mode = 'survival' THEN score END), 0) AS best_survival,
            MIN(played_at) AS first_game, MAX(played_at) AS last_game FROM $g WHERE user_id = ?", [$id]);
        $count = fn(string $sql) => (int)($one($sql, [$id])['n'] ?? 0);
        $avSpent = avatar_spent($id);
        send_json(['ok' => true, 'player' => [
            'id' => $id, 'name' => $row['name'], 'username' => $row['username'], 'avatar' => $row['avatar'] ?? null, 'email' => $row['email'], 'status' => $row['status'],
            'admin' => (int)$row['role'] >= ROLE_ADMIN, 'google' => !empty($row['google_sub']), 'savaccount' => !empty($row['sav_sub']), 'password' => $row['password_hash'] !== '', 'info' => ident_info($row),
            'verified' => $row['email_verified_at'], 'ranking' => (int)$row['show_in_ranking'] === 1,
            'createdAt' => $row['created_at'], 'lastLogin' => $row['last_login_at'],
            'devices' => $count('SELECT COUNT(*) AS n FROM ' . t('push_subscriptions') . ' WHERE user_id = ?'),
            'following' => $count('SELECT COUNT(*) AS n FROM ' . t('friends') . ' WHERE user_id = ?'),
            'followers' => $count('SELECT COUNT(*) AS n FROM ' . t('friends') . ' WHERE friend_id = ?'),
            'adjust' => (int)$row['points_adjust'],
            'avatarSpent' => $avSpent,
            'balance' => max(0, START_POINTS + (int)$sum['earned'] - (int)$sum['spent'] - $avSpent + (int)$row['points_adjust']),
        ], 'stats' => $sum,
            'games' => $all("SELECT mode, stage, stars, score, spent, correct, total, seconds, day, played_at FROM $g WHERE user_id = ? ORDER BY played_at DESC, uid LIMIT 100", [$id]),
            'log' => $all('SELECT l.action, l.detail, l.created_at, a.name AS admin FROM ' . t('admin_log') . ' l LEFT JOIN ' . t('users') . ' a ON a.id = l.admin_id WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 30', [$id]),
        ]);

    case 'admin.player.points':
        // The wallet is what the games earned and spent: the change is kept apart, so the games stay as they were played
        $me = admin_writer();
        $b = body();
        $row = target_player($me, $b);
        if (!is_numeric($b['balance'] ?? null)) fail('bad_request', 422);
        $want = max(0, min(10000000, (int)$b['balance']));
        $before = user_balance($row);
        $adjust = $want - $before + (int)$row['points_adjust'];
        db()->prepare('UPDATE ' . t('users') . ' SET points_adjust = ? WHERE id = ?')->execute([$adjust, $row['id']]);
        $note = mb_substr(trim((string)($b['note'] ?? '')), 0, 200);
        db()->prepare('INSERT INTO ' . t('admin_log') . ' (user_id, admin_id, action, detail, created_at) VALUES (?,?,?,?,?)')
            ->execute([$row['id'], $me['id'], 'points', json_encode(['from' => $before, 'to' => $want, 'note' => $note], JSON_UNESCAPED_UNICODE), now_utc()]);
        send_json(['ok' => true, 'balance' => $want]);

    case 'admin.player.delete':
        $me = admin_writer();
        $row = target_player($me, body());
        db()->prepare('DELETE FROM ' . t('users') . ' WHERE id = ?')->execute([$row['id']]);
        send_json(['ok' => true]);

    case 'admin.reports':
        require_admin();
        $status = (string)(body()['status'] ?? 'open');
        $where = $status === 'open' ? "r.status = 'open'" : ($status === 'closed' ? "r.status <> 'open'" : '1=1');
        $rows = db()->query('SELECT r.*, u.name, u.username, u.email, a.name AS admin_name FROM ' . t('reports') . ' r JOIN ' . t('users') . ' u ON u.id = r.user_id LEFT JOIN ' . t('users') . " a ON a.id = r.closed_by WHERE $where ORDER BY r.status = 'open' DESC, r.id DESC LIMIT 200")->fetchAll();
        $open = (int)db()->query('SELECT COUNT(*) FROM ' . t('reports') . " WHERE status = 'open'")->fetchColumn();
        send_json(['ok' => true, 'open' => $open, 'reward' => REPORT_REWARD, 'reports' => array_map(fn($r) => [
            'id' => (int)$r['id'], 'pid' => $r['pid'], 'cat' => $r['cat'], 'lang' => $r['lang'], 'reason' => $r['reason'], 'description' => $r['description'],
            'question' => json_decode($r['question'], true), 'picked' => (int)$r['picked'], 'status' => $r['status'], 'note' => $r['admin_note'], 'reward' => (int)$r['reward'],
            'created' => $r['created_at'], 'closed' => $r['closed_at'], 'admin' => $r['admin_name'],
            'user' => ['id' => (int)$r['user_id'], 'name' => $r['name'], 'username' => $r['username'], 'email' => $r['email']],
        ], $rows)]);

    case 'admin.report.close':
        // Fixed: the player gets the reward on top of their wallet, like any change made by an admin, and is told
        $me = admin_writer();
        $b = body();
        $status = (string)($b['status'] ?? '');
        if (!in_array($status, REPORT_CLOSINGS, true)) fail('bad_request', 422);
        $st = db()->prepare('SELECT r.*, u.notify_lang FROM ' . t('reports') . ' r JOIN ' . t('users') . ' u ON u.id = r.user_id WHERE r.id = ?');
        $st->execute([(int)($b['id'] ?? 0)]);
        $r = $st->fetch();
        if (!$r) fail('not_found', 404);
        if ($r['status'] !== 'open') fail('report_closed', 409);
        $reward = $status === 'resolved' ? REPORT_REWARD : 0;
        $note = mb_substr(trim((string)($b['note'] ?? '')), 0, 500);
        db()->beginTransaction();
        db()->prepare('UPDATE ' . t('reports') . ' SET status = ?, admin_note = ?, reward = ?, closed_at = ?, closed_by = ?, seen_at = NULL WHERE id = ?')
            ->execute([$status, $note, $reward, now_utc(), $me['id'], $r['id']]);
        if ($reward) {
            db()->prepare('UPDATE ' . t('users') . ' SET points_adjust = points_adjust + ? WHERE id = ?')->execute([$reward, $r['user_id']]);
            db()->prepare('INSERT INTO ' . t('admin_log') . ' (user_id, admin_id, action, detail, created_at) VALUES (?,?,?,?,?)')
                ->execute([$r['user_id'], $me['id'], 'report_reward', json_encode(['report' => (int)$r['id'], 'points' => $reward, 'pid' => $r['pid']], JSON_UNESCAPED_UNICODE), now_utc()]);
        }
        db()->commit();
        notify_user((int)$r['user_id'], 'reports', gmdate('Y-m-d'), 'r' . $r['id'], ['msg' => report_text((string)($r['notify_lang'] ?: $r['lang']), $status, $reward)]);
        send_json(['ok' => true]);

    case 'admin.report.reopen':
        // A report closed by mistake opens again; a reward already given is taken back
        $me = admin_writer();
        $st = db()->prepare('SELECT * FROM ' . t('reports') . ' WHERE id = ?');
        $st->execute([(int)(body()['id'] ?? 0)]);
        $r = $st->fetch();
        if (!$r) fail('not_found', 404);
        db()->beginTransaction();
        db()->prepare('UPDATE ' . t('reports') . " SET status = 'open', admin_note = '', reward = 0, closed_at = NULL, closed_by = NULL, seen_at = NULL WHERE id = ?")->execute([$r['id']]);
        if ((int)$r['reward']) {
            db()->prepare('UPDATE ' . t('users') . ' SET points_adjust = points_adjust - ? WHERE id = ?')->execute([(int)$r['reward'], $r['user_id']]);
            db()->prepare('INSERT INTO ' . t('admin_log') . ' (user_id, admin_id, action, detail, created_at) VALUES (?,?,?,?,?)')
                ->execute([$r['user_id'], $me['id'], 'report_reopen', json_encode(['report' => (int)$r['id'], 'points' => -(int)$r['reward']], JSON_UNESCAPED_UNICODE), now_utc()]);
        }
        db()->commit();
        send_json(['ok' => true]);

    case 'admin.avatars':
        only('GET');
        require_admin();
        $rows = db()->query('SELECT i.id, i.kind, i.price, i.enabled, (SELECT COUNT(*) FROM ' . t('user_items') . ' u WHERE u.item_id = i.id) AS sold FROM ' . t('avatar_items') . ' i ORDER BY i.kind DESC, i.sort')->fetchAll();
        send_json(['ok' => true, 'items' => array_map(fn($r) => ['id' => $r['id'], 'kind' => $r['kind'], 'price' => (int)$r['price'], 'enabled' => (int)$r['enabled'], 'sold' => (int)$r['sold']], $rows)]);

    case 'admin.avatar.save':
        admin_writer();
        $b = body();
        $st = db()->prepare('UPDATE ' . t('avatar_items') . ' SET price = ?, enabled = ? WHERE id = ?');
        $st->execute([max(0, min(1000000, (int)($b['price'] ?? 0))), empty($b['enabled']) ? 0 : 1, (string)($b['id'] ?? '')]);
        send_json(['ok' => true]);

    default:
        fail('bad_request', 404);
}
