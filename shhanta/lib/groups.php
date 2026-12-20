<?php
/**
 * Shhanta — the groups: who may join, the draw, and what happens when somebody goes away.
 *
 * The draw puts everyone in one random circle and each person gives to the next one: nobody gets themselves, nobody is left
 * out, and two people never give to each other. Once it is made (groups.drawn_at) nobody can join, leave or be removed, until
 * the organiser cancels it: then every pair is wiped and the group is open again, for a new draw. Deleting an account touches
 * it too: whoever was giving to that person takes over the person they were giving to, which closes the circle again and
 * changes nothing for the others.
 *
 * members.gives_to leaves the database in two places only: group_out() (to the person themself) and the export of one's data.
 */

declare(strict_types=1);

const CODE_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no i, l, o, 0, 1

function new_invite_code(): string
{
    do {
        $code = '';
        for ($i = 0; $i < 10; $i++) $code .= CODE_CHARS[random_int(0, strlen(CODE_CHARS) - 1)];
    } while (q('SELECT 1 FROM ' . t('groups') . ' WHERE code = ?', [$code])->fetchColumn());
    return $code;
}

function clean_code(string $code): string
{
    return substr((string)preg_replace('/[^a-z0-9]/', '', strtolower($code)), 0, 12);
}

/** The group, locked until the end of the transaction: joining, leaving and drawing never cross. */
function lock_group(int $id): array
{
    $g = q('SELECT * FROM ' . t('groups') . ' WHERE id = ? FOR UPDATE', [$id])->fetch();
    if (!$g) fail('not_found', 404);
    return $g;
}

/** The group locked, only for who created it. */
function own_group(int $id, array $u, bool $open = true): array
{
    $g = lock_group($id);
    if ((int)$g['owner_id'] !== $u['id']) fail('not_found', 404);
    if ($open && $g['drawn_at'] !== null) fail('already_drawn', 409);
    return $g;
}

function is_closed(array $g): bool
{
    return $g['closes_at'] !== null && strtotime($g['closes_at'] . ' UTC') <= time();
}

function member_ids(int $groupId): array
{
    return array_map('intval', q('SELECT user_id FROM ' . t('members') . ' WHERE group_id = ? ORDER BY joined_at, user_id', [$groupId])->fetchAll(PDO::FETCH_COLUMN));
}

/** Inside a transaction, with the group locked. */
function join_group(array $g, int $uid): void
{
    if ($g['drawn_at'] !== null) fail('already_drawn', 409);
    $ids = member_ids((int)$g['id']);
    if (in_array($uid, $ids, true)) return;
    if (is_closed($g)) fail('join_closed', 409);
    if (count($ids) >= MAX_MEMBERS) fail('group_full', 409);
    q('INSERT INTO ' . t('members') . ' (group_id, user_id, joined_at) VALUES (?,?,?)', [$g['id'], $uid, now_utc()]);
}

/** The one and only draw of a group. Inside a transaction, with the group locked. */
function draw_group(array $g): void
{
    if ($g['drawn_at'] !== null) fail('already_drawn', 409);
    $ids = member_ids((int)$g['id']);
    $n = count($ids);
    if ($n < MIN_MEMBERS) fail('too_few', 409);
    for ($i = $n - 1; $i > 0; $i--) { // Fisher–Yates, with a cryptographic generator
        $j = random_int(0, $i);
        [$ids[$i], $ids[$j]] = [$ids[$j], $ids[$i]];
    }
    $st = db()->prepare('UPDATE ' . t('members') . ' SET gives_to = ? WHERE group_id = ? AND user_id = ?');
    foreach ($ids as $i => $uid) $st->execute([$ids[($i + 1) % $n], $g['id'], $uid]);
    q('UPDATE ' . t('groups') . ' SET drawn_at = ? WHERE id = ?', [now_utc(), $g['id']]);
    foreach ($ids as $uid) send_drawn_mail(user_row($uid), $g);
}

/** The email of the draw (without the name drawn); $again when the organiser sends it once more. */
function send_drawn_mail(array $u, array $g, bool $again = false): void
{
    $extra = ['drawn_body'];
    if ($again) $extra[] = 'drawn_again';
    if ($g['budget_cents'] !== null) $extra[] = 'budget';
    $extra[] = 'drawn_secret';
    send_group_mail($u, $g, 'drawn', $extra, true);
}

/** The organiser sends the email of the draw again to one of the participants, who may not have had it. Inside a transaction, with the group locked. */
function remind_member(array $g, array $u, int $who): void
{
    if ($g['drawn_at'] === null) fail('not_drawn', 409);
    if (!in_array($who, member_ids((int)$g['id']), true)) fail('not_found', 404);
    $key = $g['id'] . ':' . $who;
    if (too_many_attempts('remind', 1, REMIND_MINUTES, $key)) fail('remind_wait', 429);
    if (too_many_attempts('remind_owner', 30, 60, (string)$u['id'])) fail('rate_limited', 429);
    record_attempt('remind', $key);
    record_attempt('remind_owner', (string)$u['id']);
    send_drawn_mail(user_row($who), $g, true);
}

/** Cancels the draw: every pair is wiped, the group is open again and its people are told. Inside a transaction, with the group locked. */
function undraw_group(array $g): void
{
    if ($g['drawn_at'] === null) fail('not_drawn', 409);
    q('UPDATE ' . t('members') . ' SET gives_to = NULL WHERE group_id = ?', [$g['id']]);
    q('UPDATE ' . t('groups') . ' SET drawn_at = NULL WHERE id = ?', [$g['id']]);
    foreach (member_ids((int)$g['id']) as $uid) {
        if ($uid !== (int)$g['owner_id']) send_group_mail(user_row($uid), $g, 'undrawn', ['undrawn_body'], true);
    }
}

/** Deletes a group and tells everyone, its creator too. Inside a transaction, with the group locked. */
function delete_group(array $g, ?int $except = null): void
{
    $tell = member_ids((int)$g['id']);
    if ($g['owner_id'] !== null) $tell[] = (int)$g['owner_id'];
    q('DELETE FROM ' . t('groups') . ' WHERE id = ?', [$g['id']]);
    foreach (array_unique($tell) as $uid) {
        if ($uid !== $except) send_group_mail(user_row($uid), $g, 'gone', $g['drawn_at'] !== null ? ['gone_body', 'gone_drawn'] : ['gone_body']);
    }
}

/** Deletes an account: its groups without a draw go with it, in the others the circle is closed again without this person. */
function delete_account(int $uid): void
{
    atomic(function () use ($uid): void {
        $ids = q('SELECT g.id FROM ' . t('groups') . ' g LEFT JOIN ' . t('members') . ' m ON m.group_id = g.id AND m.user_id = ? WHERE g.owner_id = ? OR m.user_id IS NOT NULL ORDER BY g.id', [$uid, $uid])->fetchAll(PDO::FETCH_COLUMN);
        foreach ($ids as $id) {
            $g = lock_group((int)$id);
            if ($g['drawn_at'] === null) {
                if ((int)$g['owner_id'] === $uid) delete_group($g, $uid);
                else q('DELETE FROM ' . t('members') . ' WHERE group_id = ? AND user_id = ?', [$id, $uid]);
                continue;
            }
            $to = (int)q('SELECT gives_to FROM ' . t('members') . ' WHERE group_id = ? AND user_id = ?', [$id, $uid])->fetchColumn();
            $from = (int)q('SELECT user_id FROM ' . t('members') . ' WHERE group_id = ? AND gives_to = ?', [$id, $uid])->fetchColumn();
            q('DELETE FROM ' . t('members') . ' WHERE group_id = ? AND user_id = ?', [$id, $uid]);
            if ($from) {
                $left = $to && $to !== $from;
                q('UPDATE ' . t('members') . ' SET gives_to = ? WHERE group_id = ? AND user_id = ?', [$left ? $to : null, $id, $from]);
                send_group_mail(user_row($from), $g, 'changed', [$left ? 'changed_body' : 'alone_body'], true);
            }
            if (!member_ids((int)$id)) q('DELETE FROM ' . t('groups') . ' WHERE id = ?', [$id]);
        }
        q('DELETE FROM ' . t('users') . ' WHERE id = ?', [$uid]); // its sessions too; the drawn groups it created stay without a creator
    });
}

function username_of(?int $uid): ?string
{
    return $uid === null ? null : (user_row($uid)['name'] ?? null);
}

/** What everyone may know of a group, invited people included. */
function group_summary(array $g): array
{
    return [
        'id' => (int)$g['id'],
        'name' => $g['name'],
        'owner' => username_of($g['owner_id'] === null ? null : (int)$g['owner_id']),
        'count' => count(member_ids((int)$g['id'])),
        'budget' => $g['budget_cents'] === null ? null : (int)$g['budget_cents'] / 100,
        'closesAt' => iso($g['closes_at']),
        'closed' => is_closed($g),
        'drawnAt' => iso($g['drawn_at']),
        'created' => iso($g['created_at']),
    ];
}

/** The people of a group, in the order they joined. Never who gives to whom. */
function group_people(array $g): array
{
    return array_map(fn($m) => ['id' => (int)$m['id'], 'name' => (string)$m['name'], 'owner' => (int)$m['id'] === (int)$g['owner_id']],
        q('SELECT u.id, u.name FROM ' . t('members') . ' m JOIN ' . t('users') . ' u ON u.id = m.user_id WHERE m.group_id = ? ORDER BY m.joined_at, u.id', [$g['id']])->fetchAll());
}

/** A group for one of its people ($full) or for the list of their groups: with the name they drew, and nobody else's. */
function group_out(array $g, array $u, bool $full = true): array
{
    $owner = (int)$g['owner_id'] === $u['id'];
    $me = q('SELECT m.user_id, x.name FROM ' . t('members') . ' m LEFT JOIN ' . t('users') . ' x ON x.id = m.gives_to WHERE m.group_id = ? AND m.user_id = ?', [$g['id'], $u['id']])->fetch();
    $out = group_summary($g) + ['isOwner' => $owner, 'isMember' => (bool)$me];
    if (!$full) return $out;
    return $out + [
        'people' => group_people($g),
        'givesTo' => $me ? $me['name'] : null,
        'code' => $owner && $g['drawn_at'] === null ? $g['code'] : null,
        'min' => MIN_MEMBERS,
    ];
}

/** The group for who takes part in it or created it; not found for anybody else. */
function my_group(int $id, array $u): array
{
    $g = q('SELECT * FROM ' . t('groups') . ' WHERE id = ?', [$id])->fetch();
    if (!$g || ((int)$g['owner_id'] !== $u['id'] && !in_array($u['id'], member_ids($id), true))) fail('not_found', 404);
    return $g;
}

/** name, budget and closing date out of a request. */
function group_input(array $b): array
{
    $name = s($b, 'name', 60);
    if (mb_strlen($name) < 2) fail('group_name', 422);
    $budget = null;
    if (($b['budget'] ?? null) !== null && $b['budget'] !== '') {
        if (!is_numeric($b['budget'])) fail('budget_invalid', 422);
        $budget = (int)round((float)$b['budget'] * 100);
        if ($budget < 1 || $budget > MAX_BUDGET * 100) fail('budget_invalid', 422);
    }
    $closes = null;
    if (($b['closesAt'] ?? null) !== null && $b['closesAt'] !== '') {
        $ts = is_string($b['closesAt']) ? strtotime($b['closesAt']) : false;
        if (!$ts || $ts <= time() || $ts > time() + 2 * 366 * 86400) fail('closes_invalid', 422);
        $closes = gmdate('Y-m-d H:i:s', $ts);
    }
    return [$name, $budget, $closes];
}
