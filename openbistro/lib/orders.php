<?php
/**
 * OpenBistro — the orders: tables that are taken, what they asked for, and the screens of the kitchen and of the bar.
 *
 * Routes:  floor (rooms, tables, open orders), order, order.open, order.save, order.move, order.cancel,
 *          order.send (dishes to the kitchen), order.course (the next course can leave), order.answer (what a table asked for),
 *          line.save, line.cancel, line.status, kitchen
 *
 * The life of a line:  [asked →] [held →] sent → ready → served, or cancelled. A dish that nobody prepares is served at once.
 */

declare(strict_types=1);

const MAX_LINES = 400;          // of one order
const CANCELLED_SHOWN = 15;     // minutes a cancelled dish stays on the screen of the kitchen

function venue_order(int $id, array $v, bool $lock = true): array
{
    $o = q('SELECT * FROM ' . t('orders') . ' WHERE id = ? AND venue_id = ?' . ($lock ? ' FOR UPDATE' : ''), [$id, $v['id']])->fetch();
    if (!$o) fail('not_found', 404);
    return $o;
}

function open_order(int $id, array $v): array
{
    $o = venue_order($id, $v);
    if ($o['status'] !== 'open') fail('order_closed', 409);
    return $o;
}

function lines_of(int $orderId): array
{
    $lines = q('SELECT * FROM ' . t('order_lines') . ' WHERE order_id = ? ORDER BY course, id', [$orderId])->fetchAll();
    $near = twins($lines);
    usort($lines, fn($a, $b) => [$a['course'], $near[$a['id']], $a['id']] <=> [$b['course'], $near[$b['id']], $b['id']]);
    return $lines;
}

/** The same dish, sent together and then changed in part, stays side by side: for each line, the first one of its kind. */
function twins(array $lines): array
{
    $first = $of = [];
    foreach ($lines as $l) {
        $k = $l['order_id'] . ' ' . $l['batch'] . ' ' . $l['item_id'] . ' ' . $l['name'];
        $first[$k] = min($first[$k] ?? PHP_INT_MAX, (int)$l['id']);
        $of[$l['id']] = $k;
    }
    return array_map(fn($k) => $first[$k], $of);
}

/** What an order comes to, from the price of its dishes. */
function bill_sums(array $o, int $dishes): array
{
    $covers = $service = $fees = 0;
    foreach (charges_of($o, $dishes) as $c) if (!$c['off']) {
        if ($c['key'] === 'cover') $covers = $c['amount'];
        elseif ($c['key'] === 'service') $service = $c['amount'];
        else $fees += $c['amount'];
    }
    $sum = $dishes + $covers + $fees + $service;
    $discount = $o['discount_kind'] === 'percent' ? (int)round($sum * min(100, (int)$o['discount']) / 100) : ($o['discount_kind'] === 'amount' ? min($sum, (int)$o['discount']) : 0);
    return ['dishes' => $dishes, 'covers' => $covers, 'fees' => $fees, 'service' => $service, 'discount' => $discount, 'total' => $sum - $discount];
}

/** What an order comes to. Only what was accepted counts: not what a table has asked for and nobody has answered. */
function order_totals(array $o, array $lines): array
{
    $dishes = 0;
    foreach ($lines as $l) if (!in_array($l['status'], ['asked', 'cancelled'], true)) $dishes += (int)$l['price'] * (int)$l['qty'];
    $sums = bill_sums($o, $dishes);
    $paid = (int)q('SELECT COALESCE(SUM(amount), 0) FROM ' . t('payments') . ' WHERE order_id = ? AND voided_at IS NULL', [$o['id']])->fetchColumn();
    return $sums + ['paid' => $paid, 'rest' => max(0, $sums['total'] - $paid)];
}

function line_out(array $l): array
{
    return ['id' => (int)$l['id'], 'item' => $l['item_id'] === null ? null : (int)$l['item_id'], 'name' => $l['name'], 'price' => (int)$l['price'], 'full' => $l['full_price'] === null ? null : (int)$l['full_price'], 'cut' => $l['cut'], 'cutReason' => $l['cut_reason'], 'options' => json_decode((string)$l['options'], true) ?: [], 'leftOut' => json_decode((string)$l['left_out'], true) ?: [], 'note' => $l['note'], 'qty' => (int)$l['qty'], 'paid' => (int)$l['paid'],
        'person' => (int)$l['person'], 'course' => (int)$l['course'], 'station' => $l['station'], 'status' => $l['status'], 'by' => $l['by_name'], 'reason' => $l['reason'], 'created' => iso($l['created_at']), 'sent' => iso($l['sent_at']), 'ready' => iso($l['ready_at']), 'changed' => iso($l['changed_at'])];
}

function order_head(array $o): array
{
    return ['id' => (int)$o['id'], 'number' => (int)$o['number'], 'code' => order_code($o), 'kind' => $o['kind'], 'table' => $o['table_id'] === null ? null : (int)$o['table_id'], 'tableName' => $o['table_name'], 'seats' => seats_of($o), 'joined' => joined_of($o), 'chairs' => array_map(fn($t, $n) => ['table' => $t, 'n' => $n], array_keys($c = chairs_of($o)), $c), 'name' => $o['name'], 'phone' => $o['phone'], 'due' => iso($o['due_at']), 'people' => (int)$o['people'],
        'note' => $o['note'], 'status' => $o['status'], 'calls' => $o['calls'], 'opened' => iso($o['opened_at']), 'openedBy' => $o['opened_by'], 'closed' => iso($o['closed_at']), 'closedBy' => $o['closed_by']];
}

function order_out(array $o): array
{
    $lines = lines_of((int)$o['id']);
    $totals = order_totals($o, $lines);
    $charges = charges_of($o, $totals['dishes']);
    return order_head($o) + ['lines' => array_map('line_out', $lines), 'cover' => array_sum(array_map(fn($c) => $c['key'] === 'cover' && !$c['off'] ? $c['each'] : 0, $charges)), 'service' => service_rate($o), 'charges' => $charges, 'perPerson' => charged($o, 'person'), 'discountKind' => $o['discount_kind'], 'discount' => (int)$o['discount'], 'discountReason' => $o['discount_reason'],
        'totals' => $totals, 'payments' => payments_of((int)$o['id'])];
}

/** After every change: the order as it is now, for the screen that asked. */
function send_order(int $id, array $v, array $more = []): void
{
    send_json(['ok' => true, 'rev' => (string)venue_row((int)$v['id'])['rev'], 'order' => order_out(venue_order($id, $v, false))] + $more);
}

/** How the numbers of the orders are written: the digits of each group. The venue chooses one; the first is the usual one. */
const NUMBER_SHAPES = ['2-2', '4', '5', '3-3', '2-2-2'];

/** The last number of a shape: 9999 for 99-99. */
function last_of(string $shape): int
{
    return 10 ** array_sum(explode('-', $shape)) - 1;
}

/**
 * The number of a new order: it goes on from one day to the next, and after the last one of its shape it begins again from 1. One that
 * is on an open order is skipped, however that one is written: two orders in the venue never have the same.
 */
function next_number(array $v): int
{
    do {
        q('UPDATE ' . t('venues') . ' SET last_number = LAST_INSERT_ID(IF(last_number >= ?, 1, last_number + 1)) WHERE id = ?', [last_of($v['number_shape']), $v['id']]);
        $n = (int)q('SELECT LAST_INSERT_ID()')->fetchColumn();
    } while (number_in_use((int)$v['id'], $n));
    return $n;
}

function number_in_use(int $venueId, int $n, int $except = 0): bool
{
    return (bool)q('SELECT 1 FROM ' . t('orders') . " WHERE venue_id = ? AND status = 'open' AND number = ? AND id <> ? LIMIT 1", [$venueId, $n, $except])->fetchColumn();
}

/** A number in a shape: 27 is 00-27, 0027, 00027, 000-027 or 00-00-27. */
function number_code(int $n, string $shape): string
{
    $digits = str_pad((string)$n, array_sum(explode('-', $shape)), '0', STR_PAD_LEFT);
    $out = [];
    foreach (explode('-', $shape) as $k) { $out[] = substr($digits, 0, (int)$k); $digits = substr($digits, (int)$k); }
    return implode('-', $out);
}

/** The number of an order as people read it. It is written when the order is opened: changing the shape does not change what customers have in their hands. */
function order_code(array $o): string
{
    return $o['code'] !== '' ? $o['code'] : number_code((int)$o['number'], '2-2');
}

/** The open order of a table, or a new one. */
function take_table(array $v, ?int $tableId, array $in, string $by): int
{
    $table = null;
    if ($tableId !== null) {
        $table = q('SELECT * FROM ' . t('tables') . ' WHERE id = ? AND venue_id = ? FOR UPDATE', [$tableId, $v['id']])->fetch();
        if (!$table) fail('not_found', 404);
        // at a shared table each party has its own order; elsewhere, two people who open it together share the one order
        $open = $table['shared'] ? null : order_at((int)$table['id']);
        if ($open) return (int)$open['id'];
        if (empty($in['force'])) not_booked($v, $table, (int)($in['booking'] ?? 0));
        if ($table['shared']) {
            $seats = take_seats($table, $in['seats'] ?? null, (int)($in['people'] ?? 0));
            $in['people'] = substr_count($seats, ',') + 1;
        }
    }
    $n = next_number($v);
    [$taxName, $taxRate] = tax_for($v);
    $row = ['venue_id' => $v['id'], 'tax_name' => $taxName, 'tax_rate' => $taxRate, 'number' => $n, 'code' => number_code($n, $v['number_shape']), 'kind' => $table ? 'table' : 'takeaway', 'table_id' => $table['id'] ?? null, 'table_name' => $table['name'] ?? '', 'seats' => $seats ?? '', 'name' => $in['name'] ?? '', 'phone' => $in['phone'] ?? '', 'due_at' => $in['due'] ?? null,
        'people' => $table ? ($in['people'] ?? 0) : 0, 'note' => $in['note'] ?? '', 'cover' => $table ? $v['cover'] : 0, 'service' => $table ? $v['service'] : 0, 'fees' => $table ? $v['fees'] : null, 'opened_by' => $by, 'opened_at' => now_utc(), 'ref' => $in['ref'] ?? null];
    q('INSERT INTO ' . t('orders') . ' (`' . implode('`, `', array_keys($row)) . '`) VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')', array_values($row));
    $id = (int)db()->lastInsertId();
    emit((int)$v['id'], 'order.opened', ['order' => $id, 'number' => $n, 'kind' => $row['kind'], 'table' => $row['table_name'] ?: null, 'seats' => seats_of($row), 'people' => $row['people']]);
    return $id;
}

/** When a takeaway is collected: HH:MM of the venue, today or after midnight. */
function due_time(array $v, string $hhmm): ?string
{
    if ($hhmm === '') return null;
    if (!preg_match('/^([01]\d|2[0-3]):([0-5]\d)$/', $hhmm, $m)) fail('time_invalid', 422);
    $now = venue_now($v);
    $at = $now->setTime((int)$m[1], (int)$m[2]);
    if ($at < $now->modify('-1 hour')) $at = $at->modify('+1 day');
    return $at->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}

/**
 * Adds dishes to an order: the names and the prices are the ones of the menu at this moment, and stay so.
 * $rows: [{item, qty, options: [[group, choice], …], leftOut: [ingredient, …], note, course, person}]. Returns the batch.
 * $anytime: also outside the times of a dish, as the staff can.
 */
function add_lines(array $v, array $o, array $rows, string $by, string $status, bool $publicOnly = false, bool $anytime = true): string
{
    if (!$rows) fail('nothing_to_send', 422);
    if ((int)q('SELECT COUNT(*) FROM ' . t('order_lines') . ' WHERE order_id = ?', [$o['id']])->fetchColumn() + count($rows) > MAX_LINES) fail('too_many', 409);
    $batch = bin2hex(random_bytes(6));
    $when = $o['due_at'] === null ? venue_now($v) : (new DateTimeImmutable($o['due_at'], new DateTimeZone('UTC')))->setTimezone(new DateTimeZone($v['timezone'])); // a takeaway is for when it is collected
    foreach ($rows as $x) {
        if (!is_array($x)) fail('bad_request', 422);
        $i = q('SELECT i.*, c.name AS category, c.station, c.course, c.tax_id AS category_tax, c.public AS category_public, c.times AS category_times FROM ' . t('items') . ' i JOIN ' . t('categories') . ' c ON c.id = i.category_id WHERE i.id = ? AND i.venue_id = ?', [(int)($x['item'] ?? 0), $v['id']])->fetch();
        if (!$i || !$i['active'] || ($publicOnly && (!$i['public'] || !$i['category_public']))) fail('item_gone', 409);
        if (sold_out($i)) fail('item_sold_out', 409);
        if (!$anytime && !times_open(times_of($i['times']) ?? times_of($i['category_times']) ?? [], $when)) fail('item_not_now', 409);
        [$price, $chosen] = chosen_options($i, rows($x, 'options', 60));
        $out = left_out($i, rows($x, 'leftOut', 30));
        $qty = between($x, 'qty', 1, 99);
        $course = isset($x['course']) ? between($x, 'course', 1, MAX_COURSES) : (int)$i['course'];
        $st = $status === 'sent' && $i['station'] === 'none' ? 'served' : $status;
        [$taxName, $taxRate] = tax_for($v, $i['tax_id'], $i['category_tax']);
        $row = ['order_id' => $o['id'], 'venue_id' => $v['id'], 'tax_name' => $taxName, 'tax_rate' => $taxRate, 'item_id' => $i['id'], 'name' => $i['name'], 'category' => $i['category'], 'price' => $price, 'options' => $chosen ? json_encode($chosen, JSON_UNESCAPED_UNICODE) : null, 'left_out' => $out ? json_encode($out, JSON_UNESCAPED_UNICODE) : null, 'note' => s($x, 'note', 200),
            'qty' => $qty, 'person' => isset($x['person']) ? between($x, 'person', 0, 99) : 0, 'course' => $course, 'station' => $i['station'], 'status' => $st, 'batch' => $batch, 'by_name' => $by, 'created_at' => now_utc(),
            'sent_at' => in_array($st, ['sent', 'served'], true) ? now_utc() : null, 'served_at' => $st === 'served' ? now_utc() : null];
        q('INSERT INTO ' . t('order_lines') . ' (`' . implode('`, `', array_keys($row)) . '`) VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')', array_values($row));
    }
    return $batch;
}

/** The choices of a dish: [price of one, what was chosen]. Every required group needs its choice. */
function chosen_options(array $i, array $want): array
{
    $price = (int)$i['price'];
    $out = [];
    $left = [];
    foreach ($want as $w) {
        if (!is_array($w) || count($w) !== 2 || !is_string($w[0] ?? null) || !is_string($w[1] ?? null)) fail('bad_request', 422);
        $left[$w[0]][] = $w[1];
    }
    foreach (json_decode((string)$i['options'], true) ?: [] as $g) {
        $mine = array_values(array_unique($left[$g['name']] ?? []));
        unset($left[$g['name']]);
        if (!$mine && $g['required']) fail('option_missing', 422);
        if (!$g['many'] && count($mine) > 1) fail('bad_request', 422);
        foreach ($mine as $m) {
            $c = array_values(array_filter($g['choices'], fn($c) => $c['name'] === $m))[0] ?? null;
            if (!$c) fail('item_gone', 409); // the menu has just changed
            $price += $c['price'];
            $out[] = ['group' => $g['name'], 'name' => $c['name'], 'price' => $c['price']];
        }
    }
    if ($left) fail('item_gone', 409);
    return [$price, $out];
}

/** The ingredients that are not wanted, in the order of the menu: only those that it says can be left out. */
function left_out(array $i, array $want): array
{
    $can = json_decode((string)$i['ingredients'], true) ?: [];
    if (array_filter($want, fn($x) => !in_array($x, $can, true))) fail('item_gone', 409); // the menu has just changed
    return array_values(array_intersect($can, $want));
}

/**
 * The dish of a line as it can be changed now: the price it had when it was ordered, the menu of today, and what the line
 * already had, at the price it had, also when it is no longer on the menu.
 */
function dish_of(array $l): array
{
    $i = $l['item_id'] === null ? null : q('SELECT options, ingredients FROM ' . t('items') . ' WHERE id = ?', [$l['item_id']])->fetch();
    $menu = json_decode((string)($i['options'] ?? ''), true) ?: [];
    $price = (int)($l['full_price'] ?? $l['price']);
    foreach (json_decode((string)$l['options'], true) ?: [] as $had) {
        $price -= $had['price'];
        $g = array_search($had['group'], array_column($menu, 'name'), true);
        if ($g === false) { $menu[] = ['name' => $had['group'], 'many' => true, 'required' => false, 'choices' => []]; $g = array_key_last($menu); }
        $c = array_search($had['name'], array_column($menu[$g]['choices'], 'name'), true);
        $menu[$g]['choices'][$c === false ? count($menu[$g]['choices']) : $c] = ['name' => $had['name'], 'price' => $had['price']];
    }
    $can = array_values(array_unique([...(json_decode((string)($i['ingredients'] ?? ''), true) ?: []), ...(json_decode((string)$l['left_out'], true) ?: [])]));
    return ['price' => $price, 'options' => json_encode($menu, JSON_UNESCAPED_UNICODE), 'ingredients' => json_encode($can, JSON_UNESCAPED_UNICODE)];
}

/** Dishes that wait for their course: only the first course of what is being sent leaves now. A takeaway is collected all together: nothing waits. */
function hold_courses(array $o, string $batch): void
{
    if ($o['table_name'] === '') return;
    $first = (int)q('SELECT MIN(course) FROM ' . t('order_lines') . " WHERE batch = ? AND station <> 'none'", [$batch])->fetchColumn();
    q('UPDATE ' . t('order_lines') . " SET status = 'held', sent_at = NULL WHERE batch = ? AND status = 'sent' AND course > ?", [$batch, $first]);
}

/** What makes a dish different from the one of the menu, for the programs that are told about it. */
function what_changes(array $l): array
{
    return ['options' => array_column(json_decode((string)$l['options'], true) ?: [], 'name'), 'leftOut' => json_decode((string)$l['left_out'], true) ?: [], 'note' => $l['note']];
}

function tell_sent(array $v, array $o, string $batch): void
{
    $l = q('SELECT * FROM ' . t('order_lines') . ' WHERE batch = ? ORDER BY id', [$batch])->fetchAll();
    emit((int)$v['id'], 'order.sent', ['order' => (int)$o['id'], 'number' => (int)$o['number'], 'table' => $o['table_name'] ?: null, 'seats' => seats_of($o), 'lines' => array_map(fn($x) => ['id' => (int)$x['id'], 'name' => $x['name'], 'qty' => (int)$x['qty'], 'price' => (int)$x['price'], 'station' => $x['station'], 'course' => (int)$x['course'], 'status' => $x['status']] + what_changes($x), $l)]);
}

function venue_line(int $id, array $v): array
{
    $l = q('SELECT * FROM ' . t('order_lines') . ' WHERE id = ? AND venue_id = ? FOR UPDATE', [$id, $v['id']])->fetch();
    if (!$l) fail('not_found', 404);
    return $l;
}

/** Is this order still there after something was taken away? One that a table started by itself, and nobody accepted, goes. */
function drop_if_empty(array $o): void
{
    if ($o['opened_by'] !== '') return;
    if (!q('SELECT 1 FROM ' . t('order_lines') . " WHERE order_id = ? AND status <> 'cancelled' LIMIT 1", [$o['id']])->fetchColumn()) q('UPDATE ' . t('orders') . " SET status = 'cancelled', closed_at = ? WHERE id = ?", [now_utc(), $o['id']]);
}

/** What was ordered, name by name: to find a table by what it has eaten. */
function dishes_named(array $lines): array
{
    $out = [];
    foreach ($lines as $l) if ($l['status'] !== 'cancelled') $out[$l['name']] = ($out[$l['name']] ?? 0) + (int)$l['qty'];
    return array_map(fn($name, $n) => ['name' => (string)$name, 'qty' => $n], array_keys($out), $out);
}

/** Every open order in one line: for the plan of the rooms and the list of the till. */
function open_orders(array $v): array
{
    $orders = q('SELECT * FROM ' . t('orders') . " WHERE venue_id = ? AND status = 'open' ORDER BY COALESCE(due_at, opened_at), id", [$v['id']])->fetchAll();
    if (!$orders) return [];
    $lines = [];
    foreach (q('SELECT l.* FROM ' . t('order_lines') . ' l JOIN ' . t('orders') . " o ON o.id = l.order_id WHERE o.venue_id = ? AND o.status = 'open'", [$v['id']]) as $l) $lines[$l['order_id']][] = $l;
    return array_map(function ($o) use ($lines) {
        $mine = $lines[$o['id']] ?? [];
        $n = array_fill_keys(['asked', 'held', 'sent', 'ready', 'served'], 0);
        foreach ($mine as $l) if ($l['status'] !== 'cancelled') $n[$l['status']] += (int)$l['qty'];
        $t = order_totals($o, $mine);
        return order_head($o) + ['total' => $t['total'], 'rest' => $t['rest'], 'paid' => $t['paid'], 'count' => $n, 'dishes' => dishes_named($mine)];
    }, $orders);
}

// ---------- The public screen of the orders (screen/<code>) ----------

/** Short, to be typed on a television, and without the letters that look alike. */
function new_screen_code(): string
{
    $from = 'abcdefghjkmnpqrstuvwxyz23456789';
    do for ($c = '', $i = 0; $i < 8; $i++) $c .= $from[random_int(0, strlen($from) - 1)];
    while (q('SELECT 1 FROM ' . t('venues') . ' WHERE screen_code = ?', [$c])->fetchColumn());
    return $c;
}

function screen_venue(string $code): ?array
{
    if (!preg_match('/^[a-z0-9]{8}$/', $code) || !credentials()) return null;
    return q('SELECT * FROM ' . t('venues') . " WHERE screen_code = ? AND screen_on = 1 AND status = 'active'", [$code])->fetch() ?: null;
}

function screen_url(array $v): ?string
{
    return (int)$v['screen_on'] && $v['screen_code'] !== null ? app_url() . 'screen/' . $v['screen_code'] : null;
}

function screen_out(array $v): array
{
    return ['on' => (bool)$v['screen_on'], 'tables' => (bool)$v['screen_tables'], 'url' => screen_url($v)];
}

/** The numbers to show: being prepared until every dish is ready, then ready until the order is handed over. Those that wait longest come first; of the ready ones, the last called. */
function on_screen(array $v): array
{
    $rows = q('SELECT o.number, o.code, SUM(l.status = \'ready\') AS ready, SUM(l.status IN (\'held\', \'sent\')) AS todo, MIN(COALESCE(l.sent_at, l.created_at)) AS since, MAX(l.ready_at) AS called FROM ' . t('orders') . ' o JOIN ' . t('order_lines') . " l ON l.order_id = o.id
        WHERE o.venue_id = ? AND o.status = 'open' AND l.station <> 'none' AND l.status IN ('held', 'sent', 'ready')" . ((int)$v['screen_tables'] ? '' : " AND o.table_name = ''") . ' GROUP BY o.id, o.number, o.code ORDER BY since, o.id', [$v['id']])->fetchAll();
    $ready = array_values(array_filter($rows, fn($r) => !(int)$r['todo']));
    usort($ready, fn($a, $b) => $b['called'] <=> $a['called']);
    $codes = fn(array $list) => array_map(fn($r) => order_code($r), $list);
    return ['preparing' => $codes(array_values(array_filter($rows, fn($r) => (int)$r['todo']))), 'ready' => $codes($ready)];
}

function orders_route(string $r): void
{
    switch ($r) {
        case 'floor':
            only('GET');
            [$v] = worker(venue_id(), 'orders', false);
            same_revision($v);
            send_json(['ok' => true, 'rev' => (string)$v['rev'], 'now' => iso(now_utc()), 'rooms' => rooms_of($v), 'orders' => open_orders($v), 'screen' => screen_url($v), 'bookings' => floor_bookings($v), 'colors' => colors_of($v), 'look' => look_of($v), 'hold' => (int)$v['book_hold'], 'cover' => (int)$v['cover']]);

        case 'order':
            only('GET');
            [$v] = worker(venue_id(), 'orders', false);
            same_revision($v);
            send_order((int)($_GET['id'] ?? 0), $v);

        case 'order.open': // {venue, table?, seats: [numbers] (a shared table), join, chairs (as in order.arrange), people, name, phone, due: HH:MM, note, booking}: without a table it is a takeaway. force: also when the table is booked for somebody else
            [$v, $m] = worker(venue_id(), 'orders');
            $b = body();
            $id = atomic(function () use ($v, $m, $b): int {
                hold_venue((int)$v['id']); // one order at a time takes its number
                $booking = !empty($b['booking']) ? venue_booking((int)$b['booking'], $v) : null;
                $id = take_table($v, isset($b['table']) ? (int)$b['table'] : null, ['seats' => rows($b, 'seats', MAX_SEATS), 'force' => !empty($b['force']), 'booking' => $booking['id'] ?? 0, 'people' => isset($b['people']) ? between($b, 'people', 0, 500) : 0, 'name' => s($b, 'name', 60), 'phone' => s($b, 'phone', 40), 'due' => due_time($v, s($b, 'due', 5)), 'note' => s($b, 'note', 300)], $m['name']);
                if (($join = rows($b, 'join', MAX_JOINED)) || !empty($b['chairs'])) arrange_tables($v, open_order($id, $v), $join, rows($b, 'chairs', 20), !empty($b['force']));
                if ($booking) q('UPDATE ' . t('bookings') . " SET status = 'arrived', order_id = ? WHERE id = ?", [$id, $booking['id']]);
                touch_venue((int)$v['id']);
                return $id;
            });
            send_order($id, $v);

        case 'order.save': // {venue, id, people, seats, name, phone, note}
            [$v] = worker(venue_id(), 'orders');
            $b = body();
            $o = atomic(function () use ($v, $b): array {
                $o = open_order((int)($b['id'] ?? 0), $v);
                $people = $o['kind'] === 'table' ? between($b, 'people', 0, 500) : 0;
                if ($o['seats'] !== '' && ($want = rows($b, 'seats', MAX_SEATS))) {
                    $table = q('SELECT * FROM ' . t('tables') . ' WHERE id = ? FOR UPDATE', [(int)$o['table_id']])->fetch();
                    if (!$table) fail('not_found', 404);
                    $o['seats'] = take_seats($table, $want, 0, (int)$o['id']);
                    $people = count(seats_of($o));
                }
                q('UPDATE ' . t('orders') . ' SET people = ?, seats = ?, name = ?, phone = ?, note = ? WHERE id = ?', [$people, $o['seats'], s($b, 'name', 60), s($b, 'phone', 40), s($b, 'note', 300), $o['id']]);
                touch_venue((int)$v['id']);
                return $o;
            });
            send_order((int)$o['id'], $v);

        case 'order.answered': // the waiter went to the table that was calling
            [$v, $m] = worker(venue_id(), 'orders');
            $o = open_order((int)(body()['id'] ?? 0), $v);
            q('UPDATE ' . t('orders') . " SET calls = '', opened_by = IF(opened_by = '', ?, opened_by) WHERE id = ?", [$m['name'], $o['id']]);
            touch_venue((int)$v['id']);
            send_order((int)$o['id'], $v);

        case 'order.move': // {venue, id, table, merge, seats, with}: to a free table, or together (merge) with the people already there; at a shared table to some seats, or into the order of a party (with)
            [$v] = worker(venue_id(), 'orders');
            $b = body();
            $id = atomic(function () use ($v, $b): int {
                $o = open_order((int)($b['id'] ?? 0), $v);
                $table = q('SELECT * FROM ' . t('tables') . ' WHERE id = ? AND venue_id = ? FOR UPDATE', [(int)($b['table'] ?? 0), $v['id']])->fetch();
                if (!$table) fail('not_found', 404);
                $with = $table['shared'] ? (int)($b['with'] ?? 0) : 0;
                $there = !$table['shared'] ? order_at((int)$table['id'], (int)$o['id']) : ($with ? q('SELECT * FROM ' . t('orders') . " WHERE table_id = ? AND status = 'open' AND id <> ? AND id = ? FOR UPDATE", [$table['id'], $o['id'], $with])->fetch() : null);
                if ($with && !$there) fail('not_found', 404);
                touch_venue((int)$v['id']);
                if (!$there) {
                    if (empty($b['force'])) not_booked($v, $table);
                    $seats = $table['shared'] ? take_seats($table, rows($b, 'seats', MAX_SEATS), (int)$o['people'], (int)$o['id']) : '';
                    q('UPDATE ' . t('orders') . " SET table_id = ?, table_name = ?, seats = ?, joined = '', chairs = '', people = IF(? > 0, ?, people), kind = 'table' WHERE id = ?", [$table['id'], $table['name'], $seats, $n = count(seats_of(['seats' => $seats])), $n, $o['id']]);
                    return (int)$o['id'];
                }
                if (empty($b['merge']) && !$with) fail('table_busy', 409);
                if ($o['discount_kind'] !== '' && $there['discount_kind'] !== '') fail('merge_discounts', 409);
                $seats = seats_of($there);
                if ($with) { // side by side: the seats of both, or as many free ones as there are
                    $more = (int)$o['table_id'] === (int)$table['id'] ? seats_of($o) : array_slice(array_diff(range(1, (int)$table['places']), array_keys(seats_taken((int)$table['id']))), 0, (int)$o['people']);
                    $seats = [...$seats, ...$more];
                    sort($seats);
                }
                $seats = implode(',', $seats);
                // the two become one: the persons of the first come after those already there
                q('UPDATE ' . t('order_lines') . ' SET order_id = ?, person = IF(person = 0, 0, LEAST(99, person + ?)) WHERE order_id = ?', [$there['id'], $there['people'], $o['id']]);
                q('UPDATE ' . t('payments') . ' SET order_id = ? WHERE order_id = ?', [$there['id'], $o['id']]);
                q('UPDATE ' . t('orders') . ' SET people = people + ?, seats = ?, note = LEFT(TRIM(CONCAT(note, \' \', ?)), 300) WHERE id = ?', [$o['people'], $seats, $o['note'], $there['id']]);
                if ($o['discount_kind'] !== '') q('UPDATE ' . t('orders') . ' SET discount_kind = ?, discount = ?, discount_reason = ? WHERE id = ?', [$o['discount_kind'], $o['discount'], $o['discount_reason'], $there['id']]);
                q('UPDATE ' . t('orders') . " SET status = 'cancelled', people = 0, closed_at = ? WHERE id = ?", [now_utc(), $o['id']]);
                return (int)$there['id'];
            });
            send_order($id, $v);

        case 'order.cancel': // {venue, id, reason}: nobody pays anything
            [$v, $m] = worker(venue_id(), 'orders');
            atomic(function () use ($v, $m): void {
                $o = open_order((int)(body()['id'] ?? 0), $v);
                $lines = array_filter(lines_of((int)$o['id']), fn($l) => $l['status'] !== 'cancelled');
                if ($lines && !can($m['role'], 'bill.edit')) fail('order_not_empty', 409);
                if (order_totals($o, $lines)['paid'] > 0) fail('order_paid', 409);
                q('UPDATE ' . t('order_lines') . " SET status = 'cancelled', cancelled_at = ? WHERE order_id = ? AND status <> 'cancelled'", [now_utc(), $o['id']]);
                q('UPDATE ' . t('orders') . " SET status = 'cancelled', closed_at = ?, closed_by = ?, note = LEFT(TRIM(CONCAT(note, ' ', ?)), 300) WHERE id = ?", [now_utc(), $m['name'], s(body(), 'reason', 120), $o['id']]);
                emit((int)$v['id'], 'order.cancelled', ['order' => (int)$o['id'], 'number' => (int)$o['number'], 'table' => $o['table_name'] ?: null, 'seats' => seats_of($o)]);
                touch_venue((int)$v['id']);
            });
            send_json(['ok' => true]);

        case 'order.send': // {venue, id, lines: […], hold}
            [$v, $m] = worker(venue_id(), 'orders');
            $b = body();
            $o = atomic(function () use ($v, $m, $b): array {
                $o = open_order((int)($b['id'] ?? 0), $v);
                $batch = add_lines($v, $o, rows($b, 'lines', 100), $m['name'], 'sent');
                if (!empty($b['hold'])) hold_courses($o, $batch);
                tell_sent($v, $o, $batch);
                touch_venue((int)$v['id']);
                return $o;
            });
            send_order((int)$o['id'], $v);

        case 'order.course': // {venue, id, course}: the dishes of a course that were waiting can leave
            [$v] = worker(venue_id(), 'orders');
            $o = open_order((int)(body()['id'] ?? 0), $v);
            q('UPDATE ' . t('order_lines') . " SET status = IF(station = 'none', 'served', 'sent'), sent_at = ? WHERE order_id = ? AND status = 'held' AND course = ?", [now_utc(), $o['id'], (int)(body()['course'] ?? 0)]);
            touch_venue((int)$v['id']);
            send_order((int)$o['id'], $v);

        case 'order.answer': // {venue, id, batch or lines, accept}: what a table asked for with its QR code
            [$v, $m] = worker(venue_id(), 'orders');
            $b = body();
            $o = atomic(function () use ($v, $m, $b): array {
                $o = open_order((int)($b['id'] ?? 0), $v);
                if (!empty($b['accept'])) {
                    q('UPDATE ' . t('order_lines') . " SET status = IF(station = 'none', 'served', 'sent'), sent_at = ?, by_name = ? WHERE order_id = ? AND status = 'asked'", [now_utc(), $m['name'], $o['id']]);
                    if ($o['opened_by'] === '') q('UPDATE ' . t('orders') . ' SET opened_by = ? WHERE id = ?', [$m['name'], $o['id']]);
                } else {
                    q('UPDATE ' . t('order_lines') . " SET status = 'cancelled', cancelled_at = ?, reason = ? WHERE order_id = ? AND status = 'asked'", [now_utc(), s($b, 'reason', 120), $o['id']]);
                    drop_if_empty($o);
                }
                touch_venue((int)$v['id']);
                return $o;
            });
            send_order((int)$o['id'], $v);

        case 'line.save': // {venue, id, qty, note, person, course, options?, leftOut?, only?}: only is how many of them change, and they become a line of their own
            [$v, $m] = worker(venue_id(), 'orders');
            $b = body();
            $o = atomic(function () use ($v, $m, $b): array {
                $l = venue_line((int)($b['id'] ?? 0), $v);
                $o = open_order((int)$l['order_id'], $v);
                if ($l['status'] === 'cancelled') fail('order_closed', 409);
                $only = isset($b['only']) ? between($b, 'only', 1, 99) : 0;
                if ($only >= (int)$l['qty']) $only = 0; // all of them
                $qty = $only ?: between($b, 'qty', 1, 99);
                $new = ['note' => s($b, 'note', 200), 'person' => between($b, 'person', 0, 99), 'course' => between($b, 'course', 1, MAX_COURSES)];
                $dish = dish_of($l);
                if (isset($b['options'])) {
                    [$full, $chosen] = chosen_options($dish, rows($b, 'options', 60));
                    $was = (int)($l['full_price'] ?? $l['price']);
                    // a discount stays what it was: the same percent, the same amount off, or still a gift
                    $price = ['' => $full, 'gift' => 0, 'percent' => $was ? (int)round($full * (int)$l['price'] / $was) : $full, 'amount' => max(0, $full - $was + (int)$l['price'])][$l['cut']];
                    $new += ['options' => $chosen ? json_encode($chosen, JSON_UNESCAPED_UNICODE) : null, 'price' => $price, 'full_price' => $l['cut'] === '' ? null : $full];
                }
                if (isset($b['leftOut'])) {
                    $out = left_out($dish, rows($b, 'leftOut', 30));
                    $new['left_out'] = $out ? json_encode($out, JSON_UNESCAPED_UNICODE) : null;
                }
                $differs = fn(string ...$keys) => (bool)array_filter($keys, fn($k) => array_key_exists($k, $new) && (string)$new[$k] !== (string)$l[$k]);
                $made = in_array($l['status'], ['ready', 'served'], true) && $l['station'] !== 'none';
                if ($made && ((!$only && $qty !== (int)$l['qty']) || $differs('options', 'left_out')) && !can($m['role'], 'bill.edit')) fail('line_done', 409);
                if ($only ? $only > (int)$l['qty'] - (int)$l['paid'] : $qty < (int)$l['paid']) fail('line_paid', 409);
                if (!$only && (int)$l['paid'] && $differs('price')) fail('line_paid', 409);
                // the kitchen has already seen it: it has to notice
                if ($l['status'] === 'sent' && $l['station'] !== 'none' && ($differs('options', 'left_out', 'note') || (!$only && $qty !== (int)$l['qty']))) $new['changed_at'] = now_utc();
                $id = $only ? split_line($l, $only, $new) : (int)$l['id'];
                if (!$only) q('UPDATE ' . t('order_lines') . ' SET qty = ?, ' . implode(', ', array_map(fn($k) => "`$k` = ?", array_keys($new))) . ' WHERE id = ?', [$qty, ...array_values($new), $l['id']]);
                if (isset($new['changed_at'])) {
                    $x = venue_line($id, $v);
                    emit((int)$v['id'], 'line.changed', ['order' => (int)$o['id'], 'number' => (int)$o['number'], 'table' => $o['table_name'] ?: null, 'seats' => seats_of($o), 'line' => $id, 'was' => (int)$l['id'], 'name' => $x['name'], 'qty' => (int)$x['qty']] + what_changes($x));
                }
                if ($differs('price')) {
                    $t = order_totals($o, lines_of((int)$o['id']));
                    if ($t['paid'] > $t['total']) fail('less_than_paid', 409);
                }
                touch_venue((int)$v['id']);
                return $o;
            });
            send_order((int)$o['id'], $v);

        case 'line.cancel': // {venue, id, reason}
            [$v, $m] = worker(venue_id(), 'orders');
            $b = body();
            $o = atomic(function () use ($v, $m, $b): array {
                $l = venue_line((int)($b['id'] ?? 0), $v);
                $o = open_order((int)$l['order_id'], $v);
                if ($l['status'] === 'cancelled') return $o;
                if (in_array($l['status'], ['ready', 'served'], true) && $l['station'] !== 'none' && !can($m['role'], 'bill.edit')) fail('line_done', 409); // it has been cooked: who runs the till decides
                if ((int)$l['paid'] > 0) fail('line_paid', 409);
                q('UPDATE ' . t('order_lines') . " SET status = 'cancelled', cancelled_at = ?, reason = ? WHERE id = ?", [now_utc(), s($b, 'reason', 120), $l['id']]);
                drop_if_empty($o);
                touch_venue((int)$v['id']);
                return $o;
            });
            send_order((int)$o['id'], $v);

        case 'line.status': // {venue, ids: […], status: sent | ready | served}: the kitchen says ready, the dining room says served; one step back is allowed
            [$v] = worker(venue_id(), 'kitchen');
            $to = s(body(), 'status', 10);
            $from = ['sent' => ['ready'], 'ready' => ['sent', 'served'], 'served' => ['ready', 'sent']][$to] ?? fail('bad_request', 422);
            $ids = array_filter(rows(body(), 'ids', 200), 'is_int');
            if (!$ids) fail('bad_request', 422);
            atomic(function () use ($v, $to, $from, $ids): void {
                $in = implode(',', $ids);
                $lines = q('SELECT l.*, o.table_name, o.seats, o.number FROM ' . t('order_lines') . ' l JOIN ' . t('orders') . " o ON o.id = l.order_id WHERE l.venue_id = ? AND l.id IN ($in) AND o.status = 'open' FOR UPDATE", [$v['id']])->fetchAll();
                foreach ($lines as $l) {
                    if (!in_array($l['status'], $from, true)) continue;
                    q('UPDATE ' . t('order_lines') . ' SET status = ?, changed_at = NULL, ready_at = ' . ($to === 'sent' ? 'NULL' : 'COALESCE(ready_at, ?)') . ', served_at = ' . ($to === 'served' ? '?' : 'NULL') . ' WHERE id = ?', [$to, ...($to === 'sent' ? [] : [now_utc()]), ...($to === 'served' ? [now_utc()] : []), $l['id']]);
                    if ($to === 'ready' && $l['status'] === 'sent') emit((int)$v['id'], 'line.ready', ['order' => (int)$l['order_id'], 'number' => (int)$l['number'], 'table' => $l['table_name'] ?: null, 'seats' => seats_of($l), 'line' => (int)$l['id'], 'name' => $l['name'], 'qty' => (int)$l['qty']]);
                }
                touch_venue((int)$v['id']);
            });
            send_json(['ok' => true]);

        case 'kitchen': // the dishes to prepare, those ready to go, those just cancelled
            only('GET');
            [$v] = worker(venue_id(), 'kitchen', false);
            same_revision($v);
            $lines = q('SELECT l.*, o.number, o.code, o.kind, o.table_name, o.seats, o.name AS customer, o.due_at, o.people, o.note AS order_note, i.allergens, i.allergens_ok FROM ' . t('order_lines') . ' l JOIN ' . t('orders') . ' o ON o.id = l.order_id LEFT JOIN ' . t('items') . " i ON i.id = l.item_id
                WHERE l.venue_id = ? AND o.status <> 'cancelled' AND l.station <> 'none' AND ((l.status IN ('held', 'sent', 'ready') AND o.status = 'open') OR (l.status = 'cancelled' AND l.sent_at IS NOT NULL AND l.ready_at IS NULL AND l.cancelled_at > ?)) ORDER BY COALESCE(l.sent_at, l.created_at), l.id",
                [$v['id'], gmdate('Y-m-d H:i:s', time() - CANCELLED_SHOWN * 60)])->fetchAll();
            $out = [];
            $near = twins($lines);
            foreach ($lines as $l) {
                $k = $l['order_id'];
                $out[$k] ??= ['order' => (int)$l['order_id'], 'number' => (int)$l['number'], 'code' => order_code($l), 'kind' => $l['kind'], 'tableName' => $l['table_name'], 'seats' => seats_of($l), 'name' => $l['customer'], 'due' => iso($l['due_at']), 'people' => (int)$l['people'], 'note' => $l['order_note'], 'lines' => []];
                $out[$k]['lines'][] = line_out($l) + ['allergens' => words((string)$l['allergens'])];
            }
            foreach ($out as &$x) usort($x['lines'], fn($a, $b) => [$a['course'], $near[$a['id']], $a['id']] <=> [$b['course'], $near[$b['id']], $b['id']]);
            send_json(['ok' => true, 'rev' => (string)$v['rev'], 'now' => iso(now_utc()), 'numbers' => (bool)$v['screen_on'] && (bool)$v['screen_tables'], 'orders' => array_values($out)]);

        case 'screen.settings': // {venue, on, tables}: the public screen of the orders. Its address is made the first time, and stays the same
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'venue.edit');
            $b = body();
            if (!empty($b['on']) && $v['screen_code'] === null) q('UPDATE ' . t('venues') . ' SET screen_code = ? WHERE id = ? AND screen_code IS NULL', [new_screen_code(), $v['id']]);
            q('UPDATE ' . t('venues') . ' SET screen_on = ?, screen_tables = ? WHERE id = ?', [(int)!empty($b['on']), (int)!empty($b['tables']), $v['id']]);
            touch_venue((int)$v['id']);
            send_json(['ok' => true, 'screen' => screen_out(venue_row((int)$v['id']))]);

        case 'screen': // ?code=: public. Only numbers: nothing about who ordered, or what
            only('GET');
            $v = screen_venue((string)($_GET['code'] ?? '')) ?? fail('not_found', 404);
            same_revision($v);
            send_json(['ok' => true, 'rev' => (string)$v['rev']] + on_screen($v));
    }
}
