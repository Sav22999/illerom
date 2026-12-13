<?php
/**
 * SavOffice — sharing with people on a schedule, the same in every app that shares with people.
 *
 * A person can get access from a time (starts) and/or until a time (ends). The email that tells them can be sent or not;
 * with a start to come it leaves only when the access starts.
 *
 * Each app keeps, next to its own table of people (its "shares"):
 *   - on that table, `ends_at` DATETIME NULL: once past, the person is taken off (as if the owner removed them);
 *   - a table of plans: the people whose access has not started yet. They are not in the shares at all, so nothing of
 *     the app (opening, lists of what is shared with me, searches) can let them in before their time.
 * share_plans_tick() moves the plans whose time has come into the shares, with the grant of the app (the same as
 * sharing at once, email included), and takes off the people whose end has come. It runs at the start of every request
 * of the API of the app (two reads on an index, the work only when something is due) and every 30 minutes from
 * cron/savoffice-shares.php, so the emails leave also when nobody opens the app.
 *
 *   require_once dirname(__DIR__, 2) . '/identity/share-plans.php';
 *   share_plans_install($pdo, $prefix . 'share_plans', $prefix . 'shares');     in the schema of the app
 *   [$starts, $ends] = share_window($body);                                    {starts, ends} of a request, checked
 *   share_plans_tick(t('share_plans'), t('shares'), fn(array $plan) => …grant…, 'doc_id');
 *
 * The functions use db(), t(), now_utc(), iso() and fail(), which every app of SavOffice has.
 */

declare(strict_types=1);

/** The table of the plans and `ends_at` on the table of the people. Cheap when they are there. */
function share_plans_install(PDO $pdo, string $plans, string $shares, ?string $endsAfter = null): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS `$plans` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `item` VARCHAR(64) NOT NULL,
        `email` VARCHAR(190) NOT NULL,
        `role` VARCHAR(20) NOT NULL,
        `extra` TEXT NULL,
        `notify` TINYINT(1) NOT NULL DEFAULT 1,
        `starts_at` DATETIME NOT NULL,
        `ends_at` DATETIME NULL,
        `created_by` INT UNSIGNED NULL,
        `created_at` DATETIME NOT NULL,
        UNIQUE KEY `uq_item_email` (`item`, `email`),
        KEY `ix_starts` (`starts_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    if (!$pdo->query("SHOW COLUMNS FROM `$shares` LIKE 'ends_at'")->fetch()) {
        $pdo->exec("ALTER TABLE `$shares` ADD COLUMN `ends_at` DATETIME NULL" . ($endsAfter ? " AFTER `$endsAfter`" : '') . ', ADD KEY `ix_ends` (`ends_at`)');
    }
}

/**
 * The window of an access from a request: {starts, ends} as ISO times ('' or missing = now / no end), each on the
 * nearest half hour. A start already past (or within a minute) is now. Returns [starts or null, ends or null] in UTC; fails with bad_window when the end
 * is not after the start (or now) or a time is more than 5 years away.
 */
function share_window(array $b): array
{
    $at = static function ($v): ?int {
        if (!is_string($v) || trim($v) === '') return null;
        $ts = strtotime($v);
        if ($ts === false || $ts > time() + 5 * 366 * 86400) fail('bad_window', 422);
        // on the half hour, as the windows choose them: cron/savoffice-checks.php runs at :00 and :30, so the emails
        // of the people whose access starts leave on time even when nobody opens the app
        return (int)(round($ts / 1800) * 1800);
    };
    $s = $at($b['starts'] ?? null);
    $e = $at($b['ends'] ?? null);
    if ($s !== null && $s <= time() + 60) $s = null;
    if ($e !== null && $e <= max(time(), $s ?? 0) + 60) fail('bad_window', 422);
    return [$s === null ? null : gmdate('Y-m-d H:i:s', $s), $e === null ? null : gmdate('Y-m-d H:i:s', $e)];
}

/** A plan for a person (one per item and address: a new one replaces it). */
function share_plan_put(string $plans, string $item, string $email, string $role, ?array $extra, bool $notify, string $starts, ?string $ends, ?int $by): void
{
    db()->prepare("INSERT INTO $plans (item, email, role, extra, notify, starts_at, ends_at, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE role = VALUES(role), extra = VALUES(extra), notify = VALUES(notify), starts_at = VALUES(starts_at), ends_at = VALUES(ends_at), created_by = VALUES(created_by)")
        ->execute([$item, $email, $role, $extra ? json_encode($extra) : null, $notify ? 1 : 0, $starts, $ends, $by, now_utc()]);
}

/** The plans of an item, for the window of sharing of the owner: [{id, email, role, extra, notify, starts, ends}]. */
function share_plans_of(string $plans, string $item): array
{
    $st = db()->prepare("SELECT * FROM $plans WHERE item = ? ORDER BY starts_at, id");
    $st->execute([$item]);
    return array_map(fn($p) => ['id' => (int)$p['id'], 'email' => (string)$p['email'], 'role' => (string)$p['role'], 'extra' => json_decode((string)$p['extra'], true) ?: [],
        'notify' => (bool)$p['notify'], 'starts' => iso($p['starts_at']), 'ends' => iso($p['ends_at'])], $st->fetchAll());
}

/** One plan of an item, or null. */
function share_plan_get(string $plans, string $item, int $id): ?array
{
    $st = db()->prepare("SELECT * FROM $plans WHERE id = ? AND item = ?");
    $st->execute([$id, $item]);
    return $st->fetch() ?: null;
}

/** Is there a plan for this address on this item? */
function share_plan_for(string $plans, string $item, string $email): ?array
{
    $st = db()->prepare("SELECT * FROM $plans WHERE item = ? AND email = ?");
    $st->execute([$item, $email]);
    return $st->fetch() ?: null;
}

function share_plan_remove(string $plans, string $item, int $id): void
{
    db()->prepare("DELETE FROM $plans WHERE id = ? AND item = ?")->execute([$id, $item]);
}

function share_plan_drop_email(string $plans, string $item, string $email): void
{
    db()->prepare("DELETE FROM $plans WHERE item = ? AND email = ?")->execute([$item, $email]);
}

/** Another permission for a planned person. */
function share_plan_role(string $plans, string $item, int $id, string $role, ?array $extra = null): void
{
    if ($extra === null) db()->prepare("UPDATE $plans SET role = ? WHERE id = ? AND item = ?")->execute([$role, $id, $item]);
    else db()->prepare("UPDATE $plans SET role = ?, extra = ? WHERE id = ? AND item = ?")->execute([$role, $extra ? json_encode($extra) : null, $id, $item]);
}

/**
 * The new window of a planned person. A start that is now (or past) gives the access at once: then the plan is handed to
 * $grant and taken away, and the answer is true.
 */
function share_plan_window(string $plans, string $item, int $id, ?string $starts, ?string $ends, callable $grant): bool
{
    $p = share_plan_get($plans, $item, $id);
    if (!$p) fail('not_found', 404);
    if ($starts === null) {
        $p['ends_at'] = $ends;
        $del = db()->prepare("DELETE FROM $plans WHERE id = ?");
        $del->execute([$id]);
        if ($del->rowCount() === 1) $grant(share_plan_row($p));
        return true;
    }
    db()->prepare("UPDATE $plans SET starts_at = ?, ends_at = ? WHERE id = ?")->execute([$starts, $ends, $id]);
    return false;
}

/** A plan as given to the grant of the app: item, email, role, extra (array), notify (bool), ends (UTC or null), by. */
function share_plan_row(array $p): array
{
    return ['item' => (string)$p['item'], 'email' => (string)$p['email'], 'role' => (string)$p['role'], 'extra' => json_decode((string)($p['extra'] ?? ''), true) ?: [],
        'notify' => !empty($p['notify']), 'ends' => $p['ends_at'] ?: null, 'by' => $p['created_by'] !== null ? (int)$p['created_by'] : null];
}

/**
 * The line of the email of the sharing that says until when the access lasts ('' with no end), in the language of the
 * mail. The time is the one of Rome (the accounts keep no zone of their own), and it says so.
 */
function share_ends_line(?string $endsUtc, string $lang): string
{
    if (!$endsUtc) return '';
    $it = str_starts_with($lang, 'it');
    $d = new DateTime($endsUtc, new DateTimeZone('UTC'));
    $d->setTimezone(new DateTimeZone('Europe/Rome'));
    $w = $it ? ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    $m = $it ? ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
        : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    $when = $w[(int)$d->format('N') - 1] . ' ' . $d->format('j') . ' ' . $m[(int)$d->format('n') - 1] . ' ' . $d->format('Y') . ', ' . $d->format('H:i');
    return $it ? "L’accesso dura fino a $when (ora di Roma): dopo non potrai più aprirlo." : "The access lasts until $when (Rome time): after that you can no longer open it.";
}

/**
 * What has come: the plans whose start has come become people (with $grant, once each even with requests at the same
 * time), the people whose end has come are taken off ($revoke($row, $table), default a delete by `id`). $shares: the
 * table of the people, or several (an app with members and invitations by address).
 * Once per request. Returns [granted, ended]. A grant that throws is logged and dropped, so one bad plan never blocks
 * the others or the request.
 */
function share_plans_tick(string $plans, string|array $shares, callable $grant, ?callable $revoke = null, int $max = 100): array
{
    static $done = [];
    if (isset($done[$plans])) return [0, 0];
    $done[$plans] = true;
    $now = now_utc();
    $granted = $ended = 0;
    try {
        $st = db()->prepare("SELECT * FROM $plans WHERE starts_at <= ? ORDER BY starts_at, id LIMIT $max");
        $st->execute([$now]);
        $due = $st->fetchAll();
        foreach ($due as $p) {
            $del = db()->prepare("DELETE FROM $plans WHERE id = ?");
            $del->execute([$p['id']]);
            if ($del->rowCount() !== 1) continue; // another request took it
            try {
                $grant(share_plan_row($p));
                $granted++;
            } catch (Throwable $e) {
                error_log("SavOffice share plan #{$p['id']} ($plans) not granted: " . $e->getMessage());
            }
        }
        foreach ((array)$shares as $table) {
            $st = db()->prepare("SELECT * FROM $table WHERE ends_at IS NOT NULL AND ends_at <= ? LIMIT $max");
            $st->execute([$now]);
            foreach ($st->fetchAll() as $row) {
                if ($revoke) $revoke($row, $table);
                else db()->prepare("DELETE FROM $table WHERE id = ? AND ends_at IS NOT NULL AND ends_at <= ?")->execute([$row['id'], $now]);
                $ended++;
            }
        }
    } catch (PDOException $e) {
        // tables not made yet (an app before its schema update): nothing is due
        if (!in_array($e->getCode(), ['42S02', '42S22'], true)) throw $e;
    }
    return [$granted, $ended];
}
