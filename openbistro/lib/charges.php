<?php
/**
 * OpenBistro — what is added to the dishes of a table: the cover charge, the fixed charges with a name of their own (the
 * bread, the music), the service. Each order keeps those of the moment when it was opened. Who runs the till can take one
 * off a single bill, and put it back; customers only read them.
 *
 * Route:  bill.charge (one of them, on one bill)
 */

declare(strict_types=1);

const MAX_FEES = 8;
const FEE_KINDS = ['person', 'bill']; // for each person, or once for the whole bill

/** The fixed charges of a venue, or of an order: [{id, name, name2 (in the second language of the menu), kind, amount}]. */
function fees_of(array $row): array
{
    return json_decode((string)($row['fees'] ?? ''), true) ?: [];
}

/** The fixed charges as they come from the settings; one that was there keeps its id. */
function fees_input(array $b, array $v): ?string
{
    $have = array_column(fees_of($v), 'id');
    $next = $have ? max($have) + 1 : 1;
    $out = [];
    foreach (rows($b, 'fees', MAX_FEES) as $x) {
        if (!is_array($x)) fail('bad_request', 422);
        $id = (int)($x['id'] ?? 0);
        $f = ['id' => in_array($id, $have, true) && !in_array($id, array_column($out, 'id'), true) ? $id : $next++, 'name' => s($x, 'name', 40), 'name2' => s($x, 'name2', 40), 'kind' => s($x, 'kind', 10), 'amount' => amount($x['amount'] ?? null, 10000000)];
        if ($f['name'] === '') fail('fee_name_required', 422);
        if (!in_array($f['kind'], FEE_KINDS, true)) fail('bad_request', 422);
        if (!$f['amount']) fail('fee_amount_required', 422);
        $out[] = $f;
    }
    return $out ? json_encode($out, JSON_UNESCAPED_UNICODE) : null;
}

/**
 * Everything that is added to the dishes of an order, also what was taken off (off: true, it is not in the total).
 * key: cover, service, or f and the id of a fixed charge. each: for a person, for the bill, or the percentage of the service.
 */
function charges_of(array $o, int $dishes): array
{
    $off = words((string)($o['waived'] ?? ''));
    $people = (int)$o['people'];
    $out = [];
    $add = function (string $key, string $name, string $name2, string $kind, $each, int $amount) use (&$out, $off): void {
        $out[] = ['key' => $key, 'name' => $name, 'name2' => $name2, 'kind' => $kind, 'each' => $each, 'amount' => $amount, 'off' => in_array($key, $off, true)];
    };
    if ((int)$o['cover']) $add('cover', '', '', 'person', (int)$o['cover'], (int)$o['cover'] * $people);
    foreach (fees_of($o) as $f) $add('f' . $f['id'], $f['name'], $f['name2'], $f['kind'], $f['amount'], $f['amount'] * ($f['kind'] === 'person' ? $people : 1));
    if ((float)$o['service']) $add('service', '', '', 'percent', (float)$o['service'], (int)round($dishes * (float)$o['service'] / 100));
    return $out;
}

/** The charges that count, of one kind: how much for each person, or how much for the bill. */
function charged(array $o, string $kind): int
{
    return array_sum(array_map(fn($c) => $c['off'] || $c['kind'] !== $kind ? 0 : $c['each'], charges_of($o, 0)));
}

/** The percentage of the service, unless it was taken off. */
function service_rate(array $o): float
{
    return in_array('service', words((string)($o['waived'] ?? '')), true) ? 0.0 : (float)$o['service'];
}

function charges_route(string $r): void
{
    if ($r !== 'bill.charge') return; // {venue, id, key, off}
    [$v] = worker(venue_id(), 'bill.edit');
    $b = body();
    $o = atomic(function () use ($v, $b): array {
        $o = open_order((int)($b['id'] ?? 0), $v);
        $key = s($b, 'key', 12);
        if (!in_array($key, array_column(charges_of($o, 0), 'key'), true)) fail('not_found', 404);
        $off = array_values(array_diff(words((string)$o['waived']), [$key]));
        if (!empty($b['off'])) $off[] = $key;
        q('UPDATE ' . t('orders') . ' SET waived = ? WHERE id = ?', [implode(',', $off), $o['id']]);
        $t = order_totals(venue_order((int)$o['id'], $v), lines_of((int)$o['id']));
        if ($t['paid'] > $t['total']) fail('charge_paid', 409);
        touch_venue((int)$v['id']);
        return $o;
    });
    send_order((int)$o['id'], $v);
}
