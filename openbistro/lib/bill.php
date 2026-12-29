<?php
/**
 * OpenBistro — the bill: cover charge, service, discounts, and paying it whole, in equal parts, person by person, dish by dish.
 * It is not a fiscal document: the receipt is still made with the till of the venue.
 *
 * Routes:  bills (open now and closed in a day), bill.settings, bill.discount, line.discount (one dish, or a gift), bill.pay, bill.void, bill.close, bill.reopen
 *
 * Every amount is worked out here, never taken from the screen: the parts always add up to the total, to the cent.
 */

declare(strict_types=1);

const METHODS = ['cash', 'card', 'voucher', 'other'];

function payments_of(int $orderId): array
{
    return array_map(fn($p) => ['id' => (int)$p['id'], 'amount' => (int)$p['amount'], 'tip' => (int)$p['tip'], 'method' => $p['method'], 'kind' => $p['kind'], 'detail' => json_decode((string)$p['detail'], true) ?: (object)[], 'by' => $p['by_name'], 'date' => iso($p['created_at']), 'voided' => $p['voided_at'] !== null, 'voidedBy' => $p['voided_by']],
        q('SELECT * FROM ' . t('payments') . ' WHERE order_id = ? ORDER BY id', [$orderId])->fetchAll());
}

/** Splits an amount in proportion to the weights: whole cents, that add up exactly. */
function split(int $amount, array $weights): array
{
    $sum = array_sum($weights);
    if ($sum <= 0) $weights = array_fill_keys(array_keys($weights), 1);
    $sum = array_sum($weights);
    $out = $rest = [];
    foreach ($weights as $k => $w) {
        $x = $amount * $w / $sum;
        $out[$k] = (int)floor($x);
        $rest[$k] = $x - $out[$k];
    }
    arsort($rest);
    $left = $amount - array_sum($out);
    foreach (array_keys($rest) as $k) if ($left-- > 0) $out[$k]++; else break;
    return $out;
}

/** What each person owes: their dishes, an equal part of those for everybody, their cover and the other charges for each person, and their share of service and discount. */
function by_person(array $o, array $lines, array $t): array
{
    $n = max(1, (int)$o['people']);
    foreach ($lines as $l) if ($l['status'] !== 'cancelled' && $l['status'] !== 'asked') $n = max($n, (int)$l['person']);
    $w = [];
    for ($k = 1; $k <= $n; $k++) $w[$k] = $k <= (int)$o['people'] ? charged($o, 'person') * $n : 0;
    foreach (array_keys($w) as $p) $w[$p] += charged($o, 'bill'); // what is once for the bill is shared by everybody
    $k = 1 + service_rate($o) / 100; // the service is on the dishes only
    foreach ($lines as $l) {
        if (in_array($l['status'], ['asked', 'cancelled'], true)) continue;
        $x = (int)$l['price'] * (int)$l['qty'] * $k;
        if ((int)$l['person'] > 0) $w[(int)$l['person']] += $x * $n;
        else foreach (array_keys($w) as $p) $w[$p] += $x;
    }
    return split($t['total'], $w);
}

function paid_persons(int $orderId): array
{
    $out = [];
    foreach (q('SELECT detail FROM ' . t('payments') . " WHERE order_id = ? AND kind = 'person' AND voided_at IS NULL", [$orderId])->fetchAll(PDO::FETCH_COLUMN) as $d) $out = [...$out, ...(json_decode((string)$d, true)['persons'] ?? [])];
    return $out;
}

/** What a payment comes to, and what it says about itself. */
function payment_amount(array $o, array $lines, array $t, string $kind, array $b): array
{
    $rest = $t['rest'];
    switch ($kind) {
        case 'full':
            return [$rest, []];
        case 'share': // one part of what is left, divided by the people who still have to pay
            $of = between($b, 'of', 1, 99);
            return [intdiv($rest + $of - 1, $of), ['of' => $of]];
        case 'person':
            $each = by_person($o, $lines, $t);
            $done = paid_persons((int)$o['id']);
            $who = array_values(array_unique(array_filter(rows($b, 'persons', 99), 'is_int')));
            if (!$who || array_diff($who, array_keys($each))) fail('bad_request', 422);
            if (array_intersect($who, $done)) fail('person_paid', 409);
            $last = !array_diff(array_keys($each), $done, $who); // the last ones pay what is left, whatever happened before
            return [$last ? $rest : min($rest, array_sum(array_intersect_key($each, array_flip($who)))), ['persons' => $who]];
        case 'dishes':
            $byId = array_column($lines, null, 'id');
            $sum = $all = 0;
            foreach ($lines as $l) if (!in_array($l['status'], ['asked', 'cancelled'], true)) $all += (int)$l['price'] * (int)$l['qty'];
            $what = [];
            $left = 0;
            foreach (rows($b, 'lines', MAX_LINES) as $x) {
                if (!is_array($x)) fail('bad_request', 422);
                $l = $byId[(int)($x['id'] ?? 0)] ?? null;
                if (!$l || in_array($l['status'], ['asked', 'cancelled'], true) || isset($what[(int)$l['id']])) fail('not_found', 404);
                $n = between($x, 'qty', 1, 999);
                if ($n > (int)$l['qty'] - (int)$l['paid']) fail('line_paid', 409);
                $sum += $n * (int)$l['price'];
                $what[(int)$l['id']] = $n;
            }
            $covers = isset($b['covers']) ? between($b, 'covers', 0, 500) : 0;
            $coversPaid = 0;
            foreach (payments_of((int)$o['id']) as $p) if (!$p['voided']) $coversPaid += (int)(((array)$p['detail'])['covers'] ?? 0);
            if ($covers > (int)$o['people'] - $coversPaid) fail('line_paid', 409);
            $k = 1 + service_rate($o) / 100;
            $each = charged($o, 'person'); // a cover here is everything that is for each person
            $sum = $sum * $k + $covers * $each;
            $all = $all * $k + $each * (int)$o['people'];
            if (!$what && !$covers) fail('nothing_to_pay', 422);
            foreach ($lines as $l) if (!in_array($l['status'], ['asked', 'cancelled'], true)) $left += (int)$l['qty'] - (int)$l['paid'] - ($what[(int)$l['id']] ?? 0);
            $everything = !$left && ($covers + $coversPaid >= (int)$o['people'] || !$each);
            // the service, the discount and what is once for the bill are shared in proportion
            return [$everything ? $rest : min($rest, $all > 0 ? (int)floor($sum * $t['total'] / $all + 0.5) : 0), ['lines' => $what, 'covers' => $covers]];
        case 'amount':
            $a = amount($b['amount'] ?? null);
            if ($a < 1) fail('nothing_to_pay', 422);
            if ($a > $rest) fail('amount_too_big', 422);
            return [$a, []];
    }
    fail('bad_request', 422);
}

function close_order(array $v, array $o, string $by, int $total): void
{
    q('UPDATE ' . t('orders') . " SET status = 'closed', closed_at = ?, closed_by = ?, total = ?, calls = '' WHERE id = ?", [now_utc(), $by, $total, $o['id']]);
    q('UPDATE ' . t('order_lines') . " SET status = 'served', served_at = ? WHERE order_id = ? AND status IN ('held', 'sent', 'ready')", [now_utc(), $o['id']]);
    q('UPDATE ' . t('order_lines') . " SET status = 'cancelled', cancelled_at = ? WHERE order_id = ? AND status = 'asked'", [now_utc(), $o['id']]);
    emit((int)$v['id'], 'order.closed', ['order' => (int)$o['id'], 'number' => (int)$o['number'], 'table' => $o['table_name'] ?: null, 'seats' => seats_of($o), 'people' => (int)$o['people'], 'total' => $total, 'tips' => (int)q('SELECT COALESCE(SUM(tip), 0) FROM ' . t('payments') . ' WHERE order_id = ? AND voided_at IS NULL', [$o['id']])->fetchColumn()]);
}

function bill_route(string $r): void
{
    switch ($r) {
        case 'bills': // ?day=YYYY-MM-DD, a day of work of the venue; without it, today
            only('GET');
            [$v] = worker(venue_id(), 'bill', false);
            $day = (string)($_GET['day'] ?? '');
            if ($day !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $day)) fail('bad_request', 422);
            if ($day === '') same_revision($v);
            $today = (new DateTimeImmutable(start_of_day($v), new DateTimeZone('UTC')))->setTimezone(new DateTimeZone($v['timezone']))->format('Y-m-d');
            $from = $day === '' ? start_of_day($v) : local_moment($v, $day, DAY_ENDS);
            $to = $day === '' ? end_of_day($v) : local_moment($v, date('Y-m-d', strtotime("$day +1 day")), DAY_ENDS);
            $closed = q('SELECT * FROM ' . t('orders') . " WHERE venue_id = ? AND status = 'closed' AND closed_at >= ? AND closed_at < ? ORDER BY closed_at DESC", [$v['id'], $from, $to])->fetchAll();
            $eaten = [];
            foreach (array_chunk(array_column($closed, 'id'), 500) as $ids) foreach (q('SELECT order_id, name, qty, status FROM ' . t('order_lines') . ' WHERE order_id IN (' . implode(',', array_map('intval', $ids)) . ')')->fetchAll() as $l) $eaten[$l['order_id']][] = $l;
            $pay = q('SELECT p.method, SUM(p.amount) AS amount, SUM(p.tip) AS tips, COUNT(*) AS n FROM ' . t('payments') . ' p JOIN ' . t('orders') . " o ON o.id = p.order_id WHERE p.venue_id = ? AND p.voided_at IS NULL AND o.status <> 'cancelled' AND p.created_at >= ? AND p.created_at < ? GROUP BY p.method", [$v['id'], $from, $to])->fetchAll();
            send_json(['ok' => true, 'rev' => (string)$v['rev'], 'today' => $today, 'day' => $day ?: $today, 'open' => $day === '' || $day === $today ? open_orders($v) : [], 'closed' => array_map(fn($o) => order_head($o) + ['total' => (int)$o['total'], 'dishes' => dishes_named($eaten[$o['id']] ?? [])], $closed),
                'takings' => array_map(fn($p) => ['method' => $p['method'], 'amount' => (int)$p['amount'], 'tips' => (int)$p['tips'], 'count' => (int)$p['n']], $pay)]);

        case 'bill': // the same as order, for who only looks after the till; also a closed one
            only('GET');
            [$v, $m] = worker(venue_id(), 'bill', false);
            same_revision($v);
            $o = venue_order((int)($_GET['id'] ?? 0), $v, false);
            $lines = lines_of((int)$o['id']);
            $t = order_totals($o, $lines);
            send_json(['ok' => true, 'rev' => (string)$v['rev'], 'order' => order_out($o), 'taxes' => can($m['role'], 'bill.edit') ? order_taxes($o, $lines) : [], 'email' => can($m['role'], 'bookings') ? (string)q('SELECT email FROM ' . t('bookings') . " WHERE order_id = ? AND email <> '' LIMIT 1", [$o['id']])->fetchColumn() : '', 'venue' => ['name' => $v['name'], 'address' => $v['address'], 'city' => $v['city'], 'phone' => $v['phone'], 'email' => $v['email'], 'website' => $v['website'], 'slip' => slip_of($v), 'currency' => $v['currency'], 'lang' => $v['lang'], 'tips' => (bool)$v['tips']],
                'persons' => array_map(fn($n, $a) => ['person' => $n, 'amount' => $a, 'paid' => in_array($n, paid_persons((int)$o['id']), true)], array_keys($p = by_person($o, $lines, $t)), $p)]);

        case 'bill.settings': // {venue, cover, service, fees: [{id?, name, name2, kind: person | bill, amount}], tips}: for the orders opened from now on
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'venue.edit');
            $service = body()['service'] ?? 0;
            if (!is_int($service) && !is_float($service) || $service < 0 || $service > 50) fail('service_invalid', 422);
            $fees = array_key_exists('fees', body()) ? fees_input(body(), $v) : $v['fees'];
            q('UPDATE ' . t('venues') . ' SET cover = ?, service = ?, fees = ?, tips = ? WHERE id = ?', [amount(body()['cover'] ?? 0, 10000000), round((float)$service, 1), $fees, (int)!empty(body()['tips']), $v['id']]);
            send_json(['ok' => true]);

        case 'bill.discount': // {venue, id, kind: '' | percent | amount, value, reason}
            [$v] = worker(venue_id(), 'bill.edit');
            $b = body();
            $o = atomic(function () use ($v, $b): array {
                $o = open_order((int)($b['id'] ?? 0), $v);
                $kind = s($b, 'kind', 10);
                if (!in_array($kind, ['', 'percent', 'amount'], true)) fail('bad_request', 422);
                $value = $kind === '' ? 0 : amount($b['value'] ?? null);
                if ($kind === 'percent' && $value > 100) fail('discount_invalid', 422);
                q('UPDATE ' . t('orders') . ' SET discount_kind = ?, discount = ?, discount_reason = ? WHERE id = ?', [$value ? $kind : '', $value, $value ? s($b, 'reason', 120) : '', $o['id']]);
                $t = order_totals(venue_order((int)$o['id'], $v), lines_of((int)$o['id']));
                if ($t['paid'] > $t['total']) fail('discount_paid', 409);
                touch_venue((int)$v['id']);
                return $o;
            });
            send_order((int)$o['id'], $v);

        case 'line.discount': // {venue, id, kind: '' | percent | amount (off each one) | gift, value, qty, reason}: only some of them, and the line becomes two
            [$v] = worker(venue_id(), 'bill.edit');
            $b = body();
            $o = atomic(function () use ($v, $b): array {
                $l = venue_line((int)($b['id'] ?? 0), $v);
                $o = open_order((int)$l['order_id'], $v);
                if (in_array($l['status'], ['asked', 'cancelled'], true)) fail('order_closed', 409);
                $kind = s($b, 'kind', 10);
                if (!in_array($kind, ['', 'percent', 'amount', 'gift'], true)) fail('bad_request', 422);
                $full = (int)($l['full_price'] ?? $l['price']);
                $value = in_array($kind, ['percent', 'amount'], true) ? amount($b['value'] ?? null) : 0;
                if ($kind === 'percent' && $value > 100) fail('discount_invalid', 422);
                if (!$value && $kind !== 'gift') $kind = '';
                $price = ['' => $full, 'gift' => 0, 'percent' => (int)round($full * (100 - $value) / 100), 'amount' => max(0, $full - $value)][$kind];
                $left = (int)$l['qty'] - (int)$l['paid'];
                $n = isset($b['qty']) ? between($b, 'qty', 1, 999) : $left;
                if ($n < 1 || $n > $left) fail('line_paid', 409);
                $id = $n === (int)$l['qty'] ? (int)$l['id'] : split_line($l, $n);
                q('UPDATE ' . t('order_lines') . ' SET price = ?, full_price = ?, cut = ?, cut_reason = ? WHERE id = ?', [$price, $kind === '' ? null : $full, $kind, $kind === '' ? '' : s($b, 'reason', 120), $id]);
                $t = order_totals($o, lines_of((int)$o['id']));
                if ($t['paid'] > $t['total']) fail('discount_paid', 409);
                touch_venue((int)$v['id']);
                return $o;
            });
            send_order((int)$o['id'], $v);

        case 'bill.pay': // {venue, id, kind, method, of | persons | lines, covers | amount, tip, expect: the amount on the screen}
            [$v, $m] = worker(venue_id(), 'bill');
            $b = body();
            $id = (int)($b['id'] ?? 0);
            $amount = atomic(function () use ($v, $m, $b, $id): int {
                $o = open_order($id, $v);
                $lines = lines_of($id);
                if (array_filter($lines, fn($l) => $l['status'] === 'asked')) fail('order_asked', 409);
                $t = order_totals($o, $lines);
                if ($t['rest'] === 0) fail('nothing_to_pay', 409);
                $method = s($b, 'method', 10);
                $kind = s($b, 'kind', 10);
                if (!in_array($method, METHODS, true)) fail('bad_request', 422);
                [$a, $detail] = payment_amount($o, $lines, $t, $kind, $b);
                if (isset($b['expect']) && $b['expect'] !== $a) fail('bill_changed', 409); // somebody has just added a dish: look again before taking the money
                if ($a < 1) fail('nothing_to_pay', 422);
                $tip = amount($b['tip'] ?? 0);
                if ($tip && !(int)$v['tips']) fail('tips_off', 422);
                q('INSERT INTO ' . t('payments') . ' (order_id, venue_id, amount, tip, method, kind, detail, by_name, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [$id, $v['id'], $a, $tip, $method, $kind, $detail ? json_encode($detail) : null, $m['name'], now_utc()]);
                foreach ($detail['lines'] ?? [] as $line => $n) q('UPDATE ' . t('order_lines') . ' SET paid = paid + ? WHERE id = ?', [$n, $line]);
                touch_venue((int)$v['id']);
                return $a;
            });
            send_order($id, $v, ['amount' => $amount]);

        case 'bill.void': // {venue, id: a payment}: it was a mistake
            [$v, $m] = worker(venue_id(), 'bill.edit');
            $o = atomic(function () use ($v, $m): array {
                $p = q('SELECT * FROM ' . t('payments') . ' WHERE id = ? AND venue_id = ? FOR UPDATE', [(int)(body()['id'] ?? 0), $v['id']])->fetch();
                if (!$p) fail('not_found', 404);
                $o = open_order((int)$p['order_id'], $v);
                if ($p['voided_at'] !== null) return $o;
                q('UPDATE ' . t('payments') . ' SET voided_at = ?, voided_by = ? WHERE id = ?', [now_utc(), $m['name'], $p['id']]);
                foreach (json_decode((string)$p['detail'], true)['lines'] ?? [] as $line => $n) q('UPDATE ' . t('order_lines') . ' SET paid = GREATEST(0, CAST(paid AS SIGNED) - ?) WHERE id = ?', [$n, $line]);
                touch_venue((int)$v['id']);
                return $o;
            });
            send_order((int)$o['id'], $v);

        case 'bill.close': // {venue, id, unpaid}: unpaid is needed to close without all the money
            [$v, $m] = worker(venue_id(), 'bill');
            $id = (int)(body()['id'] ?? 0);
            atomic(function () use ($v, $m, $id): void {
                $o = open_order($id, $v);
                $t = order_totals($o, lines_of($id));
                if ($t['rest'] > 0) {
                    if (empty(body()['unpaid'])) fail('not_paid', 409);
                    if (!can($m['role'], 'bill.edit')) fail('forbidden', 403);
                }
                close_order($v, $o, $m['name'], $t['total']);
                touch_venue((int)$v['id']);
            });
            send_json(['ok' => true]);

        case 'bill.reopen': // {venue, id}
            [$v] = worker(venue_id(), 'bill.edit');
            $id = (int)(body()['id'] ?? 0);
            atomic(function () use ($v, $id): void {
                $o = venue_order($id, $v);
                if ($o['status'] !== 'closed') fail('order_closed', 409);
                if ($o['closed_at'] < gmdate('Y-m-d H:i:s', time() - 2 * 86400)) fail('too_old', 409);
                $shared = $o['table_id'] !== null && q('SELECT shared FROM ' . t('tables') . ' WHERE id = ?', [$o['table_id']])->fetchColumn();
                $busy = $o['table_id'] !== null && ($o['seats'] !== '' ? !$shared || array_intersect(seats_of($o), array_keys(seats_taken((int)$o['table_id']))) : $shared || order_at((int)$o['table_id']));
                q('UPDATE ' . t('orders') . " SET status = 'open', closed_at = NULL, closed_by = '', total = NULL, table_id = IF(?, NULL, table_id), chairs = '' WHERE id = ?", [(int)$busy, $id]); // others sit there now: it stays open without a table
                if (number_in_use((int)$v['id'], (int)$o['number'], $id)) { // its number is on another order by now
                    $n = next_number($v);
                    q('UPDATE ' . t('orders') . ' SET number = ?, code = ? WHERE id = ?', [$n, number_code($n, $v['number_shape']), $id]);
                }
                if ($busy) q('UPDATE ' . t('orders') . " SET joined = '' WHERE id = ?", [$id]);
                elseif (($o = venue_order($id, $v))['joined'] !== '' && array_filter(joined_of($o), fn($x) => order_at($x, $id) || !q('SELECT 1 FROM ' . t('tables') . ' WHERE id = ?', [$x])->fetchColumn())) q('UPDATE ' . t('orders') . " SET joined = '', table_name = ? WHERE id = ?", [tables_name((int)$o['table_id'], []), $id]);
                touch_venue((int)$v['id']);
            });
            send_order($id, $v);
    }
}
