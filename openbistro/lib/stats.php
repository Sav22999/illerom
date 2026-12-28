<?php
/**
 * OpenBistro — the numbers of a venue: takings, covers, what sells, when. They are about the venue, on purpose never about
 * a single person of the staff.
 *
 * Routes:  stats (?from=&to=, with the stretch before to compare), stats.csv (?what=days | dishes | bills | taxes)
 */

declare(strict_types=1);

const STATS_DAYS = 366;

/** The local day of work and hour of a moment. */
function work_moment(string $utc, DateTimeZone $zone): array
{
    $at = (new DateTimeImmutable($utc, new DateTimeZone('UTC')))->setTimezone($zone);
    return [$at->modify('-' . DAY_ENDS . ' hours')->format('Y-m-d'), (int)$at->format('G')];
}

/** [venue, from, to (days), the two moments (UTC)] of the request. */
function stats_span(): array
{
    only('GET');
    $u = reader();
    [$v] = my_venue(venue_id(), $u, 'stats', false);
    $from = a_day((string)($_GET['from'] ?? ''));
    $to = a_day((string)($_GET['to'] ?? ''));
    if ($to < $from || (strtotime($to) - strtotime($from)) / 86400 >= STATS_DAYS) fail('date_invalid', 422);
    return [$v, $from, $to];
}

function closed_orders(array $v, string $from, string $to): array
{
    return q('SELECT * FROM ' . t('orders') . " WHERE venue_id = ? AND status = 'closed' AND closed_at >= ? AND closed_at < ? ORDER BY closed_at", [$v['id'], local_moment($v, $from, DAY_ENDS), local_moment($v, date('Y-m-d', strtotime("$to +1 day")), DAY_ENDS)])->fetchAll();
}

/** Given on top of these bills. As a sum only: whose they are is not written anywhere. */
function tips_of(array $orders): int
{
    if (!$orders) return 0;
    return (int)q('SELECT COALESCE(SUM(tip), 0) FROM ' . t('payments') . ' WHERE voided_at IS NULL AND order_id IN (' . implode(',', array_map('intval', array_column($orders, 'id'))) . ')')->fetchColumn();
}

function totals_of(array $orders): array
{
    $sum = array_sum(array_column($orders, 'total'));
    $tables = array_filter($orders, fn($o) => $o['kind'] === 'table');
    $people = array_sum(array_column($tables, 'people'));
    $minutes = array_map(fn($o) => (strtotime($o['closed_at']) - strtotime($o['opened_at'])) / 60, $tables);
    return ['revenue' => (int)$sum, 'orders' => count($orders), 'tips' => tips_of($orders), 'people' => (int)$people, 'perPerson' => $people ? (int)round(array_sum(array_column($tables, 'total')) / $people) : null, 'perOrder' => $orders ? (int)round($sum / count($orders)) : null,
        'takeaway' => (int)array_sum(array_column(array_filter($orders, fn($o) => $o['kind'] === 'takeaway'), 'total')), 'minutes' => $minutes ? (int)round(array_sum($minutes) / count($minutes)) : null];
}

/** What sold: [name, category, how many, how much (the price of the menu, before discounts)]. */
function dishes_of(array $v, string $from, string $to): array
{
    return array_map(fn($x) => ['name' => $x['name'], 'category' => $x['category'], 'qty' => (int)$x['qty'], 'amount' => (int)$x['amount']], q('SELECT l.name, l.category, SUM(l.qty) AS qty, SUM(l.qty * l.price) AS amount FROM ' . t('order_lines') . ' l JOIN ' . t('orders') . " o ON o.id = l.order_id
        WHERE o.venue_id = ? AND o.status = 'closed' AND o.closed_at >= ? AND o.closed_at < ? AND l.status NOT IN ('asked', 'cancelled') GROUP BY l.name, l.category ORDER BY qty DESC, amount DESC, l.name", [$v['id'], local_moment($v, $from, DAY_ENDS), local_moment($v, date('Y-m-d', strtotime("$to +1 day")), DAY_ENDS)])->fetchAll());
}

/** The takings of these bills, rate by rate. */
function taxes_between(array $v, array $orders): array
{
    $dishes = $all = [];
    foreach (array_chunk(array_column($orders, 'id'), 1000) as $ids) foreach (q('SELECT order_id, tax_name, tax_rate, SUM(qty * price) AS amount FROM ' . t('order_lines') . ' WHERE order_id IN (' . implode(',', array_map('intval', $ids)) . ") AND status NOT IN ('asked', 'cancelled') GROUP BY order_id, tax_name, tax_rate") as $x) $dishes[$x['order_id']][tax_key($x['tax_name'], $x['tax_rate'])] = (int)$x['amount'];
    foreach ($orders as $o) foreach (tax_parts($o, $dishes[$o['id']] ?? []) as $k => $n) $all[$k] = ($all[$k] ?? 0) + $n;
    return tax_rows($all);
}

/** @param resource $out */
function csv_row($out, array $row): void
{
    // a name that a spreadsheet would read as a formula stays a name
    fputcsv($out, array_map(fn($x) => is_string($x) && preg_match('/^[=+\-@\t\r]/', $x) && !is_numeric($x) ? "'" . $x : $x, $row), ';', '"', '');
}

function stats_route(string $r): void
{
    switch ($r) {
        case 'stats':
            [$v, $from, $to] = stats_span();
            same_revision($v);
            $zone = new DateTimeZone($v['timezone']);
            $orders = closed_orders($v, $from, $to);
            $n = (int)round((strtotime($to) - strtotime($from)) / 86400) + 1;
            $before = [date('Y-m-d', strtotime("$from -$n days")), date('Y-m-d', strtotime("$from -1 day"))];
            $days = $hours = $week = [];
            for ($d = $from; $d <= $to; $d = date('Y-m-d', strtotime("$d +1 day"))) $days[$d] = ['day' => $d, 'revenue' => 0, 'orders' => 0, 'people' => 0];
            foreach ($orders as $o) {
                [$d] = work_moment($o['closed_at'], $zone);
                [, $h] = work_moment($o['opened_at'], $zone);
                if (isset($days[$d])) {
                    $days[$d]['revenue'] += (int)$o['total'];
                    $days[$d]['orders']++;
                    $days[$d]['people'] += $o['kind'] === 'table' ? (int)$o['people'] : 0;
                }
                $hours[$h] ??= ['hour' => $h, 'revenue' => 0, 'orders' => 0, 'people' => 0];
                $hours[$h]['revenue'] += (int)$o['total'];
                $hours[$h]['orders']++;
                $hours[$h]['people'] += (int)$o['people'];
            }
            usort($hours, fn($a, $b) => ($a['hour'] + 24 - DAY_ENDS) % 24 <=> ($b['hour'] + 24 - DAY_ENDS) % 24);
            $dishes = dishes_of($v, $from, $to);
            $cats = [];
            foreach ($dishes as $x) {
                $cats[$x['category']] ??= ['name' => $x['category'], 'qty' => 0, 'amount' => 0];
                $cats[$x['category']]['qty'] += $x['qty'];
                $cats[$x['category']]['amount'] += $x['amount'];
            }
            usort($cats, fn($a, $b) => $b['amount'] <=> $a['amount']);
            $pay = q('SELECT p.method, SUM(p.amount) AS amount, SUM(p.tip) AS tips, COUNT(*) AS n FROM ' . t('payments') . ' p JOIN ' . t('orders') . " o ON o.id = p.order_id WHERE o.venue_id = ? AND o.status = 'closed' AND p.voided_at IS NULL AND o.closed_at >= ? AND o.closed_at < ? GROUP BY p.method ORDER BY amount DESC", [$v['id'], local_moment($v, $from, DAY_ENDS), local_moment($v, date('Y-m-d', strtotime("$to +1 day")), DAY_ENDS)])->fetchAll();
            send_json(['ok' => true, 'rev' => (string)$v['rev'], 'from' => $from, 'to' => $to, 'before' => $before, 'taxes' => taxes_between($v, $orders), 'totals' => totals_of($orders), 'totalsBefore' => totals_of(closed_orders($v, ...$before)), 'days' => array_values($days), 'hours' => $hours, 'dishes' => array_slice($dishes, 0, 200), 'categories' => $cats,
                'payments' => array_map(fn($p) => ['method' => $p['method'], 'amount' => (int)$p['amount'], 'tips' => (int)$p['tips'], 'count' => (int)$p['n']], $pay)]);

        case 'stats.csv': // for a spreadsheet, or for the accountant
            [$v, $from, $to] = stats_span();
            $what = (string)($_GET['what'] ?? 'days');
            if (!in_array($what, ['days', 'dishes', 'bills', 'taxes'], true)) fail('bad_request', 422);
            $it = lang() === 'it' || ($_GET['lang'] ?? '') === 'it';
            $d = CURRENCY_DIGITS[$v['currency']] ?? 2;
            $num = fn($n) => number_format((int)$n / 10 ** $d, $d, $it ? ',' : '.', '');
            header('Content-Type: text/csv; charset=utf-8');
            header('Cache-Control: no-store');
            header('X-Content-Type-Options: nosniff');
            header("Content-Disposition: attachment; filename=\"openbistro-$what-$from-$to.csv\"");
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");
            $zone = new DateTimeZone($v['timezone']);
            if ($what === 'dishes') {
                csv_row($out, $it ? ['Piatto', 'Categoria', 'Quantità', 'Importo'] : ['Dish', 'Category', 'Quantity', 'Amount']);
                foreach (dishes_of($v, $from, $to) as $x) csv_row($out, [$x['name'], $x['category'], $x['qty'], $num($x['amount'])]);
            } elseif ($what === 'taxes') {
                csv_row($out, $it ? ['Tassa', 'Aliquota %', 'Totale', 'Imponibile', 'Tassa inclusa'] : ['Tax', 'Rate %', 'Total', 'Without tax', 'Tax included']);
                foreach (taxes_between($v, closed_orders($v, $from, $to)) as $x) csv_row($out, [$x['name'] ?: ($it ? 'Senza aliquota' : 'No rate'), $x['rate'] === null ? '' : str_replace('.', $it ? ',' : '.', (string)$x['rate']), $num($x['gross']), $x['net'] === null ? '' : $num($x['net']), $x['tax'] === null ? '' : $num($x['tax'])]);
            } elseif ($what === 'bills') {
                csv_row($out, $it ? ['Giorno', 'Numero', 'Tavolo', 'Persone', 'Aperto', 'Chiuso', 'Sconto', 'Totale', 'Mancia'] : ['Day', 'Number', 'Table', 'People', 'Opened', 'Closed', 'Discount', 'Total', 'Tip']);
                $at = fn(string $utc) => (new DateTimeImmutable($utc, new DateTimeZone('UTC')))->setTimezone($zone)->format('H:i');
                foreach (closed_orders($v, $from, $to) as $o) csv_row($out, [work_moment($o['closed_at'], $zone)[0], (int)$o['number'], $o['table_name'] ?: ($it ? 'Asporto' : 'Takeaway'), (int)$o['people'], $at($o['opened_at']), $at($o['closed_at']), $o['discount_kind'] === 'percent' ? $o['discount'] . '%' : ($o['discount'] ? $num($o['discount']) : ''), $num($o['total']), $num(tips_of([$o]))]);
            } else {
                csv_row($out, $it ? ['Giorno', 'Conti', 'Coperti', 'Incasso'] : ['Day', 'Bills', 'Covers', 'Revenue']);
                $days = [];
                foreach (closed_orders($v, $from, $to) as $o) {
                    $k = work_moment($o['closed_at'], $zone)[0];
                    $days[$k] ??= [0, 0, 0];
                    $days[$k][0]++;
                    $days[$k][1] += $o['kind'] === 'table' ? (int)$o['people'] : 0;
                    $days[$k][2] += (int)$o['total'];
                }
                foreach ($days as $k => $x) csv_row($out, [$k, $x[0], $x[1], $num($x[2])]);
            }
            exit;
    }
}
