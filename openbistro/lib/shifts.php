<?php
/**
 * OpenBistro — the shifts of the staff, by week and by month. Who plans them sees everything; the others see only what
 * has been published. A day off is only that: why somebody is away is nobody's business here, and must not be written.
 *
 * Routes:  shifts (?from=&to=), shift.save, shift.delete, shift.copy (a week onto another), shift.publish
 */

declare(strict_types=1);

const SHIFT_SPAN = 45; // days that can be read at once

function shift_out(array $x): array
{
    return ['id' => (int)$x['id'], 'member' => (int)$x['member_id'], 'day' => $x['day'], 'kind' => $x['kind'], 'starts' => $x['starts'], 'ends' => $x['ends'], 'pause' => (int)$x['pause'], 'role' => $x['role'], 'note' => $x['note'], 'published' => (bool)$x['published'], 'minutes' => shift_minutes($x)];
}

/** How long it is, without the break. */
function shift_minutes(array $x): int
{
    if ($x['kind'] !== 'work') return 0;
    [$a, $b] = shift_span($x);
    return max(0, $b - $a - (int)$x['pause']);
}

/** From when to when, in minutes since the beginning of its day: an end that comes before the start is of the next day. */
function shift_span(array $x): array
{
    $m = fn(string $t) => (int)substr($t, 0, 2) * 60 + (int)substr($t, 3);
    if ($x['kind'] !== 'work') return [0, 1440];
    $a = $m($x['starts']);
    $b = $m($x['ends']);
    return [$a, $b <= $a ? $b + 1440 : $b];
}

/** Nobody is in two places at once: the shifts of a person never overlap, also across midnight. */
function shift_free(array $x, int $except = 0): bool
{
    [$a, $b] = shift_span($x);
    foreach (q('SELECT *, DATEDIFF(day, ?) AS d FROM ' . t('shifts') . ' WHERE member_id = ? AND id <> ? AND day BETWEEN ? AND ?', [$x['day'], $x['member_id'], $except, date('Y-m-d', strtotime($x['day'] . ' -1 day')), date('Y-m-d', strtotime($x['day'] . ' +1 day'))])->fetchAll() as $o) {
        [$c, $d] = shift_span($o);
        $c += 1440 * (int)$o['d'];
        $d += 1440 * (int)$o['d'];
        // a day off closes its day, not the end of the night before
        if ($o['kind'] === 'off' || $x['kind'] === 'off') {
            if ((int)$o['d'] === 0) return false;
            continue;
        }
        if ($a < $d && $c < $b) return false;
    }
    return true;
}

function venue_shift(int $id, array $v): array
{
    $x = q('SELECT * FROM ' . t('shifts') . ' WHERE id = ? AND venue_id = ?', [$id, $v['id']])->fetch();
    if (!$x) fail('not_found', 404);
    return $x;
}

function add_shift(array $x): void
{
    q('INSERT INTO ' . t('shifts') . ' (venue_id, member_id, day, kind, starts, ends, pause, role, note, published) VALUES (?,?,?,?,?,?,?,?,?,0)', [$x['venue_id'], $x['member_id'], $x['day'], $x['kind'], $x['starts'], $x['ends'], $x['pause'], $x['role'], $x['note']]);
}

function shifts_route(string $r): void
{
    switch ($r) {
        case 'shifts':
            only('GET');
            [$v, $m] = worker(venue_id(), 'shifts', false);
            same_revision($v);
            $from = a_day((string)($_GET['from'] ?? ''));
            $to = a_day((string)($_GET['to'] ?? ''));
            if ($to < $from || (strtotime($to) - strtotime($from)) / 86400 > SHIFT_SPAN) fail('date_invalid', 422);
            $edit = can($m['role'], 'shifts.edit');
            $rows = q('SELECT * FROM ' . t('shifts') . ' WHERE venue_id = ? AND day BETWEEN ? AND ?' . ($edit ? '' : ' AND published = 1') . ' ORDER BY day, starts, id', [$v['id'], $from, $to])->fetchAll();
            $staff = q('SELECT * FROM ' . t('members') . " WHERE venue_id = ? ORDER BY FIELD(role, 'owner', 'manager', 'waiter', 'kitchen', 'bar', 'cashier'), name", [$v['id']])->fetchAll();
            $with = array_flip(array_column($rows, 'member_id'));
            send_json(['ok' => true, 'rev' => (string)$v['rev'], 'from' => $from, 'to' => $to, 'today' => venue_now($v)->format('Y-m-d'), 'me' => (int)$m['id'], 'shifts' => array_map('shift_out', $rows),
                'staff' => array_map(fn($x) => ['id' => (int)$x['id'], 'name' => $x['name'], 'role' => $x['role'], 'job' => $x['job'], 'figure' => figure_of($x), 'active' => (bool)$x['active']], array_values(array_filter($staff, fn($x) => isset($with[$x['id']]) || $x['active'])))]);

        case 'shift.save': // {venue, id?, member, days: [YYYY-MM-DD] (several when it is new), kind, starts, ends, pause, role, note}
            $u = writer();
            atomic(function () use ($u): void {
                [$v] = lock_venue(venue_id(), $u, 'shifts.edit');
                $b = body();
                $m = member_row((int)($b['member'] ?? 0));
                if (!$m || (int)$m['venue_id'] !== (int)$v['id']) fail('not_found', 404);
                $kind = s($b, 'kind', 5);
                if (!in_array($kind, ['work', 'off'], true)) fail('bad_request', 422);
                $x = ['venue_id' => $v['id'], 'member_id' => $m['id'], 'kind' => $kind, 'starts' => '', 'ends' => '', 'pause' => 0, 'role' => $m['role'], 'note' => s($b, 'note', 120)];
                if ($kind === 'work') {
                    $x = ['starts' => s($b, 'starts', 5), 'ends' => s($b, 'ends', 5), 'pause' => isset($b['pause']) ? between($b, 'pause', 0, 480) : 0, 'role' => in_array($b['role'] ?? '', ROLES, true) ? $b['role'] : $m['role']] + $x;
                    foreach ([$x['starts'], $x['ends']] as $h) if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $h)) fail('time_invalid', 422);
                    if ($x['starts'] === $x['ends'] || shift_minutes($x) <= 0) fail('shift_length', 422);
                }
                $days = rows($b, 'days', SHIFT_SPAN);
                if (!$days) fail('date_invalid', 422);
                $old = !empty($b['id']) ? venue_shift((int)$b['id'], $v) : null;
                if ($old && count($days) !== 1) fail('bad_request', 422);
                foreach (array_unique(array_filter($days, 'is_string')) as $day) {
                    $x['day'] = a_day($day);
                    if (!shift_free($x, (int)($old['id'] ?? 0))) fail('shift_overlap', 409);
                    if (!$old) add_shift($x);
                    // changed after it was published: the staff sees it again when it is published again
                    else q('UPDATE ' . t('shifts') . ' SET member_id = ?, day = ?, kind = ?, starts = ?, ends = ?, pause = ?, role = ?, note = ?, published = 0 WHERE id = ?', [$x['member_id'], $x['day'], $x['kind'], $x['starts'], $x['ends'], $x['pause'], $x['role'], $x['note'], $old['id']]);
                }
                touch_venue((int)$v['id']);
            });
            send_json(['ok' => true]);

        case 'shift.delete':
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'shifts.edit');
            q('DELETE FROM ' . t('shifts') . ' WHERE id = ?', [venue_shift((int)(body()['id'] ?? 0), $v)['id']]);
            touch_venue((int)$v['id']);
            send_json(['ok' => true]);

        case 'shift.copy': // {venue, from, to, days}: the days from $from onto those from $to; what is already there stays
            $u = writer();
            $n = atomic(function () use ($u): int {
                [$v] = lock_venue(venue_id(), $u, 'shifts.edit');
                $b = body();
                $from = a_day(s($b, 'from', 10));
                $move = (int)round((strtotime(a_day(s($b, 'to', 10))) - strtotime($from)) / 86400);
                $days = between($b, 'days', 1, 31);
                if ($move < $days && $move > -$days) fail('date_invalid', 422);
                $n = 0;
                foreach (q('SELECT s.* FROM ' . t('shifts') . ' s JOIN ' . t('members') . ' m ON m.id = s.member_id AND m.active = 1 WHERE s.venue_id = ? AND s.day BETWEEN ? AND ? ORDER BY s.day, s.starts', [$v['id'], $from, date('Y-m-d', strtotime("$from +" . ($days - 1) . ' days'))])->fetchAll() as $x) {
                    $x['day'] = date('Y-m-d', strtotime("{$x['day']} $move days"));
                    if (!shift_free($x)) continue;
                    add_shift($x);
                    $n++;
                }
                if ($n) touch_venue((int)$v['id']);
                return $n;
            });
            send_json(['ok' => true, 'copied' => $n]);

        case 'shift.publish': // {venue, from, to}
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'shifts.edit');
            $n = q('UPDATE ' . t('shifts') . ' SET published = 1 WHERE venue_id = ? AND day BETWEEN ? AND ? AND published = 0', [$v['id'], a_day(s(body(), 'from', 10)), a_day(s(body(), 'to', 10))])->rowCount();
            if ($n) touch_venue((int)$v['id']);
            send_json(['ok' => true, 'published' => $n]);
    }
}
