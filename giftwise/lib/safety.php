<?php
/**
 * Giftwise — reporting and blocking people, and insults in the chat.
 *
 * Block: the two no longer find each other, no longer follow each other and, on the lists of a friend they share, no
 * longer read each other. A gift taken by the other one still shows as taken (nobody must buy it twice), without a name.
 * The person blocked is never told.
 *
 * Report: about a person, or about one of their messages. The message is copied in the report, so that it is still there
 * when it is deleted; it is the only text the administrators ever read. They answer from the portal (admin.reports).
 *
 * Insults: the filter and the words are the ones of the games (../../gamekit/).
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/gamekit/safety.php'; // only safety_filter() is used here

const REPORT_REASONS = ['abuse', 'threat', 'name', 'spam', 'other'];
const REPORT_STATES = ['dismissed', 'removed', 'disabled'];
const REPORTS_DAY = 20; // reports one person can send in 24 hours
const REPORTS_KEEP_DAYS = 365; // closed reports older than this are deleted
const MAX_BLOCKS = 500;

// ---------------------------------------------------------------- blocks

/** Whether one of the two has blocked the other, whichever of them. */
function kept_apart(int $a, int $b): bool
{
    $st = db()->prepare('SELECT 1 FROM ' . t('blocks') . ' WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1');
    $st->execute([$a, $b, $b, $a]);
    return (bool)$st->fetchColumn();
}

/** The piece of SQL that leaves out who is kept apart from $me; $col is the column with the other person. */
function apart_sql(int $me, string $col): string
{
    return ' AND NOT EXISTS (SELECT 1 FROM ' . t('blocks') . " bk WHERE (bk.blocker_id = $me AND bk.blocked_id = $col) OR (bk.blocker_id = $col AND bk.blocked_id = $me))";
}

/** The people $me has blocked, the last one first. */
function blocked_people(int $me): array
{
    $st = db()->prepare('SELECT u.id, u.name, u.username, b.created_at FROM ' . t('blocks') . ' b JOIN ' . t('users') . ' u ON u.id = b.blocked_id WHERE b.blocker_id = ? ORDER BY b.created_at DESC, u.name');
    $st->execute([$me]);
    return array_map(fn($r) => ['id' => (int)$r['id'], 'name' => $r['name'], 'username' => $r['username'], 'since' => $r['created_at']], $st->fetchAll());
}

function block_person(int $me, int $other): void
{
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('blocks') . ' WHERE blocker_id = ?');
    $st->execute([$me]);
    if ((int)$st->fetchColumn() >= MAX_BLOCKS) fail('You have blocked too many people: unblock someone first.', 422, 'limit');
    db()->prepare('INSERT IGNORE INTO ' . t('blocks') . ' (blocker_id, blocked_id, created_at) VALUES (?,?,?)')->execute([$me, $other, now_utc()]);
    drop_follow($me, $other);
    drop_follow($other, $me);
}

function unblock_person(int $me, int $other): void
{
    db()->prepare('DELETE FROM ' . t('blocks') . ' WHERE blocker_id = ? AND blocked_id = ?')->execute([$me, $other]);
}

// ---------------------------------------------------------------- reports

/** Saves a report about $about; $comment is the row of one of their messages, already checked to be visible to $me. */
function report_person(int $me, array $about, ?array $comment, string $reason, string $note): void
{
    $cid = $comment ? (int)$comment['id'] : null;
    // The same thing reported twice while it waits is one report
    $st = db()->prepare('SELECT 1 FROM ' . t('reports') . " WHERE reporter_id = ? AND reported_id = ? AND comment_id <=> ? AND status = 'open'");
    $st->execute([$me, $about['id'], $cid]);
    if ($st->fetchColumn()) return;
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('reports') . ' WHERE reporter_id = ? AND created_at > (UTC_TIMESTAMP() - INTERVAL 1 DAY)');
    $st->execute([$me]);
    if ((int)$st->fetchColumn() >= REPORTS_DAY) fail('You have sent many reports: try again tomorrow.', 429, 'rate_limited');
    db()->prepare('INSERT INTO ' . t('reports') . ' (reporter_id, reported_id, reported_name, reported_username, comment_id, comment_body, reason, note, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
        ->execute([$me, $about['id'], $about['name'], (string)$about['username'], $cid, $comment ? $comment['body'] : null, $reason, $note, now_utc()]);
    $id = (int)db()->lastInsertId();
    clean_reports();
    mail_new_report($id);
}

function clean_reports(): void
{
    db()->exec('DELETE FROM ' . t('reports') . " WHERE status <> 'open' AND closed_at < (UTC_TIMESTAMP() - INTERVAL " . REPORTS_KEEP_DAYS . ' DAY)');
}

/** The reports for the portal: the ones to read first, then the last ones closed. */
function reports_out(array $me): array
{
    $rows = db()->query('SELECT r.*, w.name AS by_name, w.username AS by_username, u.name AS now_name, u.username AS now_username, u.status AS now_status, u.role AS now_role,
        (SELECT COUNT(*) FROM ' . t('reports') . ' o WHERE o.reported_id = r.reported_id AND o.id <> r.id) AS others,
        EXISTS (SELECT 1 FROM ' . t('comments') . ' c WHERE c.id = r.comment_id) AS comment_there
        FROM ' . t('reports') . ' r LEFT JOIN ' . t('users') . ' w ON w.id = r.reporter_id LEFT JOIN ' . t('users') . " u ON u.id = r.reported_id
        ORDER BY (r.status = 'open') DESC, r.id DESC LIMIT 200")->fetchAll();
    return array_map(fn($r) => [
        'id' => (int)$r['id'], 'reason' => $r['reason'], 'note' => $r['note'], 'status' => $r['status'], 'createdAt' => $r['created_at'], 'closedAt' => $r['closed_at'],
        'by' => $r['reporter_id'] !== null ? ['name' => $r['by_name'], 'username' => $r['by_username']] : null,
        // the name they had when they were reported: they may have changed it since
        'about' => ['name' => $r['reported_name'], 'username' => $r['reported_username'], 'gone' => $r['reported_id'] === null, 'disabled' => $r['now_status'] === 'disabled',
            'nameNow' => $r['now_name'] !== null && $r['now_name'] !== $r['reported_name'] ? $r['now_name'] : null],
        'comment' => $r['comment_body'], 'commentThere' => (bool)$r['comment_there'], 'others' => (int)$r['others'],
        'canDisable' => $r['reported_id'] !== null && $r['now_status'] === 'active' && can_manage($me, ['id' => $r['reported_id'], 'role' => $r['now_role']]),
    ], $rows);
}

function open_reports(): int
{
    return (int)db()->query('SELECT COUNT(*) FROM ' . t('reports') . " WHERE status = 'open'")->fetchColumn();
}

/** Closes a report: nothing to do, the message deleted, or the account disabled (its message goes too). */
function close_report(array $me, int $id, string $status): void
{
    if (!in_array($status, REPORT_STATES, true)) fail('Unknown action.', 422, 'validation');
    $st = db()->prepare('SELECT * FROM ' . t('reports') . ' WHERE id = ?');
    $st->execute([$id]);
    $r = $st->fetch();
    if (!$r) fail('Report not found.', 404, 'not_found');
    if ($status === 'disabled') {
        $target = $r['reported_id'] !== null ? user_row((int)$r['reported_id']) : null;
        if (!$target) fail('User not found.', 404, 'not_found');
        if (!can_manage($me, $target)) fail('You cannot edit this account.', 403, 'forbidden');
        db()->prepare('UPDATE ' . t('users') . " SET status = 'disabled' WHERE id = ?")->execute([$target['id']]);
        db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$target['id']]);
    }
    if ($status !== 'dismissed' && $r['comment_id'] !== null) db()->prepare('DELETE FROM ' . t('comments') . ' WHERE id = ?')->execute([$r['comment_id']]);
    db()->prepare('UPDATE ' . t('reports') . ' SET status = ?, closed_at = ? WHERE id = ?')->execute([$status, now_utc(), $id]);
}

/** Tells the administrators that there is a report to read. What was written is not in the email. */
function mail_new_report(int $id): void
{
    if (!mail_settings()) return;
    foreach (db()->query('SELECT name, email, lang FROM ' . t('users') . ' WHERE role >= ' . ROLE_ADMIN . " AND status = 'active'")->fetchAll() as $to) {
        $lang = (string)$to['lang'];
        $T = mail_t($lang);
        $url = app_url() . 'admin.html#/reports';
        $body = str_replace('{n}', (string)$id, $T['report']);
        $html = mail_layout($lang, $T['subject_report'], ['<p style="margin:0 0 18px">' . e($body) . '</p>', mail_button($url, $T['see_reports'])]);
        queue_mail((string)$to['email'], (string)$to['name'], $T['subject_report'], $html, $body . "\n\n" . $url . "\n");
    }
}
