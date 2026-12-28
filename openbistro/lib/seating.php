<?php
/**
 * OpenBistro — moving people about: tables put together for an evening, chairs lent by another table, a few people who
 * change table with their dishes. It all belongs to the open order: when it closes, the plan of the room is as it was.
 *
 * Routes:  order.arrange, order.split
 */

declare(strict_types=1);

const MAX_JOINED = 12; // tables put together with one

/** The other tables put together with the one of the order. */
function joined_of(array $o): array
{
    return $o['joined'] === '' ? [] : array_map('intval', explode(',', $o['joined']));
}

/** The chairs an order has from other tables: [table => how many]. */
function chairs_of(array $o): array
{
    $out = [];
    foreach ($o['chairs'] === '' ? [] : explode(',', $o['chairs']) as $x) {
        [$t, $n] = array_map('intval', explode(':', $x));
        $out[$t] = $n;
    }
    return $out;
}

/** The open order at a table, also when the table is only part of a larger one. Shared tables have many: see seats_taken(). */
function order_at(int $tableId, int $except = 0): ?array
{
    return q('SELECT * FROM ' . t('orders') . " WHERE status = 'open' AND id <> ? AND (table_id = ? OR FIND_IN_SET(?, joined)) ORDER BY table_id = ? DESC LIMIT 1 FOR UPDATE", [$except, $tableId, $tableId, $tableId])->fetch() ?: null;
}

/** "2 + 3": the tables of an order, as the kitchen and the bill call them. */
function tables_name(int $tableId, array $joined): string
{
    $names = [];
    foreach (q('SELECT id, name FROM ' . t('tables') . ' WHERE id IN (' . implode(',', [$tableId, ...$joined]) . ')')->fetchAll() as $x) $names[(int)$x['id']] = $x['name'];
    return mb_substr(implode(' + ', array_filter(array_map(fn($id) => $names[$id] ?? '', [$tableId, ...$joined]), fn($n) => $n !== '')), 0, 80);
}

/** The chairs of a table that nobody needs: not lent already, not under the people who sit there. */
function chairs_free(array $table, array $venueOrders, int $except): int
{
    $lent = 0;
    $here = null;
    foreach ($venueOrders as $o) {
        if ((int)$o['id'] === $except) continue;
        $lent += chairs_of($o)[(int)$table['id']] ?? 0;
        if ((int)$o['table_id'] === (int)$table['id'] || in_array((int)$table['id'], joined_of($o), true)) $here = $o;
    }
    // with several tables put together, the people are counted on the first ones
    $sitting = $here ? max(0, (int)$here['people'] - array_sum(chairs_of($here))) : 0;
    if ($here && joined_of($here)) {
        foreach (q('SELECT id, chairs FROM ' . t('tables') . ' WHERE id IN (' . implode(',', [(int)$here['table_id'], ...joined_of($here)]) . ')')->fetchAll() as $x) if ((int)$x['id'] !== (int)$table['id']) $sitting = max(0, $sitting - (int)$x['chairs']);
    }
    return max(0, (int)$table['chairs'] - $lent - $sitting);
}

/** Puts together with the table of an order the tables $join, and takes chairs from others: $chairs is [[table, n], …]. Both lists replace the ones of before. */
function arrange_tables(array $v, array $o, array $join, array $chairs, bool $force = false): void
{
    if ($o['table_id'] === null || $o['seats'] !== '') fail('arrange_not_here', 409);
    $main = q('SELECT * FROM ' . t('tables') . ' WHERE id = ? FOR UPDATE', [$o['table_id']])->fetch();
    $join = array_values(array_unique($join));
    if (count($join) > MAX_JOINED || array_filter($join, fn($x) => !is_int($x))) fail('bad_request', 422);
    foreach ($join as $id) {
        $x = q('SELECT * FROM ' . t('tables') . ' WHERE id = ? AND venue_id = ? FOR UPDATE', [$id, $v['id']])->fetch();
        if (!$x) fail('not_found', 404);
        if ($id === (int)$main['id'] || (int)$x['shared'] || $x['room_id'] !== $main['room_id']) fail('arrange_not_here', 409);
        if (order_at($id, (int)$o['id'])) fail('table_busy', 409);
        if (!$force && !in_array($id, joined_of($o), true)) not_booked($v, $x);
    }
    $orders = q('SELECT * FROM ' . t('orders') . " WHERE venue_id = ? AND status = 'open' FOR UPDATE", [$v['id']])->fetchAll();
    $lent = [];
    foreach ($chairs as $c) {
        if (!is_array($c)) fail('bad_request', 422);
        $id = (int)($c['table'] ?? 0);
        $n = between($c, 'n', 0, 60);
        if (!$n) continue;
        $x = q('SELECT * FROM ' . t('tables') . ' WHERE id = ? AND venue_id = ? FOR UPDATE', [$id, $v['id']])->fetch();
        if (!$x) fail('not_found', 404);
        if (isset($lent[$id]) || (int)$x['shared'] || $id === (int)$main['id'] || in_array($id, $join, true)) fail('arrange_not_here', 409);
        if ($n > chairs_free($x, $orders, (int)$o['id'])) fail('no_chairs', 409);
        $lent[$id] = "$id:$n";
    }
    if (count($lent) > 20) fail('bad_request', 422);
    q('UPDATE ' . t('orders') . ' SET joined = ?, chairs = ?, table_name = ? WHERE id = ?', [implode(',', $join), implode(',', $lent), tables_name((int)$main['id'], $join), $o['id']]);
}

/** Part of a line on its own: $n of its dishes become another line, a copy with $change. Returns the new line. */
function split_line(array $l, int $n, array $change = []): int
{
    $row = array_diff_key($l, ['id' => 1]);
    $row = [...$row, 'qty' => $n, 'paid' => 0, ...$change];
    q('INSERT INTO ' . t('order_lines') . ' (`' . implode('`, `', array_keys($row)) . '`) VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')', array_values($row));
    $id = (int)db()->lastInsertId();
    q('UPDATE ' . t('order_lines') . ' SET qty = qty - ? WHERE id = ?', [$n, $l['id']]);
    return $id;
}

/** Some people of an order go to another table, with some of its dishes. Returns the order they have now. */
function split_order(array $v, array $b, string $by): int
{
    $o = open_order((int)($b['id'] ?? 0), $v);
    if ($o['kind'] !== 'table') fail('arrange_not_here', 409);
    $persons = array_values(array_unique(rows($b, 'persons', 99)));
    foreach ($persons as $p) if (!is_int($p) || $p < 1 || $p > max(99, (int)$o['people'])) fail('bad_request', 422);
    sort($persons);
    $n = $persons ? count($persons) : between($b, 'people', 1, 500);
    if ($n >= max(2, (int)$o['people'])) fail('split_all', 422); // the whole table: that is order.move

    $table = q('SELECT * FROM ' . t('tables') . ' WHERE id = ? AND venue_id = ? FOR UPDATE', [(int)($b['table'] ?? 0), $v['id']])->fetch();
    if (!$table) fail('not_found', 404);
    $with = (int)$table['shared'] ? (int)($b['with'] ?? 0) : 0;
    $there = (int)$table['shared'] ? ($with ? open_order($with, $v) : null) : order_at((int)$table['id']);
    if ($there && ((int)$there['id'] === (int)$o['id'] || ($with && (int)$there['table_id'] !== (int)$table['id']))) fail('bad_request', 422);
    if ($there && !$with && empty($b['merge'])) fail('table_busy', 409);

    // the seats they leave at a shared table are free before the new ones are chosen
    $left = seats_of($o);
    if ($left) $left = array_slice($left, 0, max(1, count($left) - $n));
    $keep = max((int)$o['people'] ? 1 : 0, (int)$o['people'] - $n);
    q('UPDATE ' . t('orders') . ' SET people = ?, seats = ? WHERE id = ?', [$keep, implode(',', $left), $o['id']]);

    $before = $there ? (int)$there['people'] : 0;
    if ($there) {
        $seats = seats_of($there);
        if ($with) {
            $free = array_values(array_diff(range(1, (int)$table['places']), array_keys(seats_taken((int)$table['id']))));
            if (count($free) < $n) fail('no_seats', 409);
            $seats = [...$seats, ...array_slice($free, 0, $n)];
            sort($seats);
        }
        q('UPDATE ' . t('orders') . ' SET people = people + ?, seats = ? WHERE id = ?', [$n, implode(',', $seats), $there['id']]);
        $to = (int)$there['id'];
    } else {
        $to = take_table($v, (int)$table['id'], ['people' => $n, 'seats' => rows($b, 'seats', MAX_SEATS) ?: null, 'force' => !empty($b['force'])], $by);
        q('UPDATE ' . t('orders') . ' SET cover = ?, service = ?, fees = ?, waived = ?, tax_name = ?, tax_rate = ? WHERE id = ?', [$o['cover'], $o['service'], $o['fees'], $o['waived'], $o['tax_name'], $o['tax_rate'], $to]); // as they were when these people sat down
        if ((int)$table['shared'] && (int)q('SELECT people FROM ' . t('orders') . ' WHERE id = ?', [$to])->fetchColumn() !== $n) fail('bad_request', 422);
    }

    $lines = array_column(lines_of((int)$o['id']), null, 'id');
    foreach (rows($b, 'lines', MAX_LINES) as $x) {
        $l = is_array($x) ? $lines[(int)($x['id'] ?? 0)] ?? null : null;
        if (!$l || $l['status'] === 'cancelled') fail('not_found', 404);
        unset($lines[$l['id']]);
        $qty = between($x, 'qty', 1, 999);
        if ($qty > (int)$l['qty'] - (int)$l['paid']) fail('line_paid', 409);
        $k = array_search((int)$l['person'], $persons, true);
        $change = ['order_id' => $to, 'person' => $k === false ? 0 : min(99, $before + $k + 1)];
        if ($qty === (int)$l['qty']) q('UPDATE ' . t('order_lines') . ' SET order_id = ?, person = ? WHERE id = ?', [...array_values($change), $l['id']]);
        else split_line($l, $qty, $change);
    }
    // who stays is counted from 1 again; the dishes of who has left without them are for everybody
    foreach (lines_of((int)$o['id']) as $l) {
        $p = (int)$l['person'];
        if (!$p) continue;
        $now = in_array($p, $persons, true) ? 0 : $p - count(array_filter($persons, fn($x) => $x < $p));
        if ($now > $keep) $now = 0;
        if ($now !== $p) q('UPDATE ' . t('order_lines') . ' SET person = ? WHERE id = ?', [$now, $l['id']]);
    }
    $t = order_totals(venue_order((int)$o['id'], $v), lines_of((int)$o['id']));
    if ($t['paid'] > $t['total']) fail('split_paid', 409);
    return $to;
}

function seating_route(string $r): void
{
    if (!in_array($r, ['order.arrange', 'order.split'], true)) return;
    [$v, $m] = worker(venue_id(), 'orders');
    $b = body();
    switch ($r) {
        case 'order.arrange': // {venue, id, join: [tables], chairs: [{table, n}]}
            atomic(function () use ($v, $b): void {
                hold_venue((int)$v['id']);
                arrange_tables($v, open_order((int)($b['id'] ?? 0), $v), rows($b, 'join', MAX_JOINED), rows($b, 'chairs', 20), !empty($b['force']));
                touch_venue((int)$v['id']);
            });
            send_order((int)$b['id'], $v);

        case 'order.split': // {venue, id, people or persons: [numbers], lines: [{id, qty}], table, merge | seats | with}
            $to = atomic(function () use ($v, $m, $b): int {
                hold_venue((int)$v['id']);
                $to = split_order($v, $b, $m['name']);
                touch_venue((int)$v['id']);
                return $to;
            });
            send_order((int)$b['id'], $v, ['to' => $to]);
    }
}
