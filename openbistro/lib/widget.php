<?php
/**
 * OpenBistro — the widgets (../../widgets/widget.php): the bookings still to come today, and with ?kind= the tables, the
 * dishes to make, the takeaways, the takings of today, the own shifts, the shortcuts. Each asks the permission of the page it
 * opens. For an account, of the venue the app was left on; on a shared tablet, of its venue, and nothing while it is locked.
 * No phone, email or note: a home screen is seen by whoever passes by.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/widgets/widget.php';
require_once __DIR__ . '/public.php'; // money()

const WIDGETS = ['' => 'bookings', 'tables' => 'orders', 'kitchen' => 'kitchen', 'takeaway' => 'orders', 'today' => 'stats', 'shifts' => 'shifts', 'actions' => '']; // kind => permission
const WIDGET_LIVE = 90;       // minutes: older than this, how the room or the kitchen is doing says nothing
const WIDGET_LATE = [10, 20]; // minutes: yellow, then red, as LATE of assets/kitchen.js

function say(string $en, string $it): string
{
    return lang() === 'it' ? $it : $en;
}

function some(int $n, string $one, string $many): string
{
    return "$n " . ($n === 1 ? $one : $many);
}

function send_widget(): void
{
    only('GET');
    $kind = (string)($_GET['kind'] ?? '');
    $need = WIDGETS[$kind] ?? fail('bad_request');
    $d = current_device();
    if ($d) {
        if (!$d['member']) fail('device_locked', 401);
        $all = $d['venue']['status'] === 'active' ? [['id' => $d['venue_id'], 'role' => $d['member']['role'], 'member' => $d['member']['id']]] : [];
        $may = fn($m) => $need === '' || in_array($need, DAILY[$m['role']], true);
    } else {
        $all = q('SELECT v.id, m.role, m.id AS member FROM ' . t('members') . ' m JOIN ' . t('venues') . " v ON v.id = m.venue_id WHERE m.user_id = ? AND m.active = 1 AND v.status = 'active' ORDER BY v.name, v.id", [require_user()['id']])->fetchAll();
        $may = fn($m) => $need === '' || can($m['role'], $need);
    }
    $all = array_column(array_filter($all, $may), null, 'id');
    $left = preg_match('~^#/v/(\d+)~', (string)($_GET['hash'] ?? ''), $x) ? (int)$x[1] : 0;
    $m = $all[$left] ?? reset($all);
    $draw = 'widget_' . ($kind ?: 'bookings');
    if (!$m) widget_send(fn() => ['title' => 'OpenBistro', 'empty' => say('There is no venue where you can open this part.', 'Non c’è un locale in cui puoi aprire questa parte.')], widget_zone());
    $v = venue_row((int)$m['id']);
    $draw($v, '#/v/' . $v['id'], $m, count($all) > 1);
}

/** The hour of a moment, in the venue. */
function widget_hour(array $v, int $at): string
{
    return (new DateTimeImmutable('@' . $at))->setTimezone(new DateTimeZone($v['timezone']))->format('H:i');
}

/** What changes all the time: with the hour it was read at, and only for a while. */
function widget_live(callable $draw, array $v, bool $many, array $moments = [], int $items = WIDGET_ITEMS): void
{
    $read = widget_hour($v, time());
    widget_send(function (DateTimeImmutable $at) use ($draw, $read, $v, $many): array {
        $f = $draw($at->getTimestamp());
        return ['note' => implode(' · ', array_filter([$f['note'] ?? '', $read, $many ? $v['name'] : '']))] + $f;
    }, new DateTimeZone($v['timezone']), $moments, every: 15, until: time() + WIDGET_LIVE * 60, items: $items);
}

/** "Table 5", as orderName in assets/tables.js. */
function widget_order(array $o): string
{
    return $o['kind'] === 'table' || $o['table_name'] !== '' ? say('Table ', 'Tavolo ') . $o['table_name'] : ($o['name'] !== '' ? $o['name'] : say('Takeaway ', 'Asporto ') . order_code($o));
}

function widget_bookings(array $v, string $base, array $m, bool $many): void
{
    $zone = new DateTimeZone($v['timezone']);
    $rows = q('SELECT b.at, b.name, b.people, b.status, x.name AS place FROM ' . t('bookings') . ' b LEFT JOIN ' . t('tables') . " x ON x.id = b.table_id
        WHERE b.venue_id = ? AND b.name <> '' AND b.status IN ('asked', 'confirmed') AND b.at > ? AND b.at < ? ORDER BY b.at, b.id LIMIT 500",
        [$v['id'], gmdate('Y-m-d H:i:s', time() - BOOK_LATE * 60), gmdate('Y-m-d H:i:s', time() + 3 * 86400)])->fetchAll();
    foreach ($rows as &$b) $b['at'] = strtotime($b['at'] . ' UTC');
    unset($b);
    $moments = array_map(fn($b) => $b['at'] + BOOK_LATE * 60, $rows); // when a booking is no longer waited for
    $now = new DateTimeImmutable('now', $zone);
    for ($i = 0; $i < 3; $i++) $moments[] = $now->modify("+$i days")->setTime(DAY_ENDS, 0)->getTimestamp(); // the evening goes on after midnight
    $guests = fn(int $n) => some($n, say('guest', 'persona'), say('guests', 'persone'));
    widget_send(function (DateTimeImmutable $at) use ($rows, $v, $base, $many, $guests): array {
        $day = $at->modify('-' . DAY_ENDS . ' hours')->format('Y-m-d');
        $to = strtotime(local_moment($v, date('Y-m-d', strtotime("$day +1 day")), DAY_ENDS) . ' UTC');
        $come = array_filter($rows, fn($b) => $b['at'] + BOOK_LATE * 60 > $at->getTimestamp() && $b['at'] < $to);
        $n = array_sum(array_column($come, 'people'));
        return [
            'title' => say('Bookings', 'Prenotazioni'), 'go' => "$base/bookings", 'empty' => say('No more bookings today.', 'Nessun’altra prenotazione oggi.'),
            'note' => implode(' · ', array_filter([$n ? $guests((int)$n) : '', $many ? $v['name'] : ''])),
            'items' => array_map(fn($b) => [
                'title' => $b['name'],
                'sub' => implode(' · ', array_filter([$guests((int)$b['people']), $b['status'] === 'asked' ? say('To confirm', 'Da confermare') : ($b['place'] !== null ? say('Table ', 'Tavolo ') . $b['place'] : '')])),
                'label' => widget_hour($v, $b['at']), 'tone' => $b['status'] === 'asked' ? 'warn' : '',
            ], $come),
        ];
    }, $zone, $moments, 3, 20);
}

/** Every table with what it needs, the most urgent first: need() of assets/tables.js. */
function widget_tables(array $v, string $base, array $m, bool $many): void
{
    $orders = open_orders($v);
    $booked = array_filter(floor_bookings($v), fn($b) => strtotime($b['date']) - time() < max((int)$v['book_hold'], 60) * 60);
    $rows = []; // by how urgent they are; within each, in the order of the rooms
    $free = 0;
    foreach (rooms_of($v) as $r) foreach ($r['tables'] as $x) {
        $mine = array_values(array_filter($orders, fn($o) => $o['table'] === $x['id'] || in_array($x['id'], $o['joined'], true)));
        $states = array_map(fn($o) => match (true) {
            $o['count']['asked'] > 0 => [0, say('Order', 'Ordina'), 'danger'],
            $o['calls'] === 'bill' => [0, say('Bill', 'Conto'), 'danger'],
            $o['calls'] === 'waiter' => [0, say('Calling', 'Chiama'), 'danger'],
            $o['count']['ready'] > 0 => [1, say('Ready', 'Pronto'), 'ok'],
            default => [3, say('Taken', 'In uso'), 'accent'],
        } + [3 => $o['id']], $mine);
        sort($states);
        $taken = $x['shared'] ? array_sum(array_map(fn($o) => count($o['seats']), $mine)) : 0;
        $first = $states[0] ?? null;
        if (!$first || ($first[0] === 3 && $x['shared'] && $taken < $x['places'])) {
            $b = array_values(array_filter($booked, fn($b) => $b['table'] === $x['id']))[0] ?? null;
            if (!$b) $free++;
            $first = $b && !$x['shared'] ? [2, widget_hour($v, strtotime($b['date'])), 'warn'] : [4, $taken ? ($x['places'] - $taken) . ' ' . say('free', 'liberi') : say('Free', 'Libero'), ''];
        }
        $rows[$first[0]][] = ['title' => $x['name'], 'sub' => $first[1], 'tone' => $first[2], 'go' => "$base/tables" . (isset($first[3]) && !$x['shared'] ? "/$first[3]" : '')];
    }
    ksort($rows);
    $rows = array_merge(...$rows);
    widget_live(fn() => ['title' => say('Tables', 'Tavoli'), 'go' => "$base/tables", 'empty' => say('Draw the room in the app: its tables will be here.', 'Disegna la sala nell’app: i suoi tavoli saranno qui.'),
        'big' => $rows ? ['value' => (string)$free, 'text' => $free === 1 ? say('free', 'libero') : say('free', 'liberi'), 'tone' => ''] : null, 'note' => $rows ? some($free, say('free', 'libero'), say('free', 'liberi')) : '', 'items' => $rows], $v, $many, [], 24);
}

/** The orders with something to make, who has been waiting longest first: the tickets of assets/kitchen.js. */
function widget_kitchen(array $v, string $base, array $m, bool $many): void
{
    $lines = q('SELECT l.order_id, l.name AS dish, l.qty, l.sent_at, o.number, o.code, o.kind, o.table_name, o.name FROM ' . t('order_lines') . ' l JOIN ' . t('orders') . " o ON o.id = l.order_id
        WHERE l.venue_id = ? AND o.status = 'open' AND l.status = 'sent' AND l.station " . (in_array($m['role'], ['kitchen', 'bar'], true) ? '=' : '<>') . ' ? ORDER BY l.sent_at, l.id', [$v['id'], in_array($m['role'], ['kitchen', 'bar'], true) ? $m['role'] : 'none'])->fetchAll();
    $orders = [];
    foreach ($lines as $l) {
        $orders[$l['order_id']] ??= $l + ['since' => strtotime($l['sent_at'] . ' UTC'), 'dishes' => []];
        $orders[$l['order_id']]['dishes'][$l['dish']] = ($orders[$l['order_id']]['dishes'][$l['dish']] ?? 0) + (int)$l['qty'];
    }
    $n = array_sum(array_column($lines, 'qty'));
    $moments = array_merge(...array_map(fn($k) => array_map(fn($o) => $o['since'] + $k * 60, array_values($orders)), WIDGET_LATE));
    widget_live(fn(int $at) => ['title' => $m['role'] === 'bar' ? say('Bar', 'Bar') : say('Kitchen', 'Cucina'), 'go' => "$base/kitchen", 'empty' => say('Nothing to make.', 'Niente da preparare.'),
        'big' => $n ? ['value' => (string)$n, 'text' => say('to make', 'da preparare'), 'tone' => ''] : null, 'note' => $n ? say("$n to make", "$n da preparare") : '',
        'items' => array_map(fn($o) => ['title' => widget_order($o), 'sub' => implode(', ', array_map(fn($name, $q) => "{$q}× $name", array_keys($o['dishes']), $o['dishes'])), 'label' => widget_hour($v, $o['since']),
            'tone' => $at - $o['since'] >= WIDGET_LATE[1] * 60 ? 'danger' : ($at - $o['since'] >= WIDGET_LATE[0] * 60 ? 'warn' : '')], $orders)], $v, $many, $moments);
}

function widget_takeaway(array $v, string $base, array $m, bool $many): void
{
    $orders = array_values(array_filter(open_orders($v), fn($o) => $o['kind'] === 'takeaway'));
    $due = fn($o) => $o['due'] ? strtotime($o['due']) : 0;
    $moments = array_merge(...array_map(fn($o) => [$due($o) - WIDGET_LATE[0] * 60, $due($o)], $orders));
    widget_live(fn(int $at) => ['title' => say('Takeaway', 'Asporto'), 'go' => "$base/tables", 'empty' => say('No takeaway to hand over.', 'Nessun asporto da consegnare.'),
        'note' => $orders ? some(count($orders), say('order', 'ordine'), say('orders', 'ordini')) : '',
        'items' => array_map(function ($o) use ($v, $base, $due, $at) {
            $c = $o['count'];
            $to = $c['asked'] + $c['held'] + $c['sent'];
            $done = !$to && $c['ready'] + $c['served'] > 0;
            return ['title' => $o['name'] !== '' ? $o['name'] : $o['code'], 'go' => "$base/tables/" . $o['id'],
                'sub' => implode(' · ', array_filter([$o['name'] !== '' ? $o['code'] : '', $c['asked'] ? say('To confirm', 'Da confermare') : ($done ? say('Ready', 'Pronto') : ($to ? some($to, say('dish to make', 'piatto da fare'), say('dishes to make', 'piatti da fare')) : say('No dishes yet', 'Ancora senza piatti')))])),
                'label' => widget_hour($v, $due($o) ?: strtotime($o['opened'])), 'tone' => $done ? 'ok' : ($due($o) && $at >= $due($o) ? 'danger' : ($c['asked'] || ($due($o) && $at >= $due($o) - WIDGET_LATE[0] * 60) ? 'warn' : ''))];
        }, $orders)], $v, $many, $moments);
}

/** The takings until now, beside those of the same day of last week at the same hour. */
function widget_today(array $v, string $base, array $m, bool $many): void
{
    $day = venue_now($v)->modify('-' . DAY_ENDS . ' hours');
    $sum = fn(array $orders) => array_sum(array_column($orders, 'total'));
    $now = closed_orders($v, $day->format('Y-m-d'), $day->format('Y-m-d'));
    $week = $day->modify('-7 days');
    $then = array_filter(closed_orders($v, $week->format('Y-m-d'), $week->format('Y-m-d')), fn($o) => strtotime($o['closed_at'] . ' UTC') <= $week->modify('+' . DAY_ENDS . ' hours')->getTimestamp());
    $open = open_orders($v);
    $money = fn(int $n) => money($n, $v['currency'], lang());
    $covers = array_sum(array_map(fn($o) => $o['kind'] === 'table' ? (int)$o['people'] : 0, $now));
    $names = lang() === 'it' ? ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    $last = $names[(int)$week->format('w')];
    widget_send(fn() => ['title' => say('Today', 'Oggi'), 'go' => "$base/stats", 'note' => widget_hour($v, time()) . ($many ? ' · ' . $v['name'] : ''), 'big' => ['value' => $money((int)$sum($now)), 'text' => say('taken today', 'incassati oggi'), 'tone' => ''], 'items' => array_filter([
        ['title' => say('Covers', 'Coperti'), 'label' => (string)$covers],
        ['title' => say('Bills closed', 'Conti chiusi'), 'label' => (string)count($now)],
        ['title' => say('Still open', 'Ancora aperti'), 'label' => count($open) . ($open ? ' · ' . $money((int)array_sum(array_column($open, 'rest'))) : ''), 'go' => "$base/bill"],
        $sum($then) ? ['title' => say("Last $last, by now", "$last scors" . ($week->format('w') === '0' ? 'a' : 'o') . ' a quest’ora'), 'label' => $money((int)$sum($then)), 'tone' => $sum($now) >= $sum($then) ? 'ok' : 'warn'] : null,
    ])], new DateTimeZone($v['timezone']), every: 30, until: strtotime(end_of_day($v) . ' UTC'));
}

/** The own ones, and only what has been published. */
function widget_shifts(array $v, string $base, array $m, bool $many): void
{
    $zone = new DateTimeZone($v['timezone']);
    $now = venue_now($v);
    $days = lang() === 'it' ? ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    $rows = q('SELECT * FROM ' . t('shifts') . ' WHERE venue_id = ? AND member_id = ? AND published = 1 AND day >= ? ORDER BY day, starts LIMIT 40', [$v['id'], $m['member'], $now->modify('-1 day')->format('Y-m-d')])->fetchAll();
    foreach ($rows as &$x) $x['end'] = (new DateTimeImmutable($x['day'], $zone))->modify('+' . shift_span($x)[1] . ' minutes')->getTimestamp();
    unset($x);
    widget_send(function (DateTimeImmutable $at) use ($rows, $base, $days, $v, $many): array {
        $today = $at->format('Y-m-d');
        return ['title' => say('My shifts', 'I miei turni'), 'note' => $many ? $v['name'] : '', 'go' => "$base/shifts", 'empty' => say('No shift published for you yet.', 'Ancora nessun turno pubblicato per te.'),
            'items' => array_map(fn($x) => ['title' => $x['kind'] === 'work' ? substr($x['starts'], 0, 5) . ' – ' . substr($x['ends'], 0, 5) : say('Day off', 'Riposo'),
                'sub' => $days[(int)date('w', strtotime($x['day']))] . ' ' . (int)substr($x['day'], 8), 'label' => widget_when($x['day'], $today), 'tone' => $x['kind'] === 'work' && $x['day'] <= $today ? 'ok' : ''],
                array_filter($rows, fn($x) => $x['end'] > $at->getTimestamp()))];
    }, $zone, array_column($rows, 'end'));
}

/** The pages this person can open: SECTIONS of assets/app.js. The smallest widget has room for the first only. */
function widget_actions(array $v, string $base, array $m, bool $many): void
{
    $bar = $m['role'] === 'bar';
    $all = [['orders', 'tables', 'armchair', say('Tables', 'Tavoli')], ['kitchen', 'kitchen', $bar ? 'wine' : 'chef-hat', $bar ? 'Bar' : say('Kitchen', 'Cucina')], ['bill', 'bill', 'receipt', say('Bill', 'Conto')],
        ['bookings', 'bookings', 'calendar-days', say('Bookings', 'Prenotazioni')], ['menu.stock', 'menu', 'utensils', 'Menu'], ['shifts', 'shifts', 'calendar-clock', say('Shifts', 'Turni')], ['stats', 'stats', 'chart-column', say('Statistics', 'Statistiche')]];
    if ($m['role'] === 'kitchen' || $bar) usort($all, fn($a, $b) => ($b[1] === 'kitchen') <=> ($a[1] === 'kitchen')); // their work first
    $rows = array_values(array_filter($all, fn($a) => current_device() ? in_array($a[0], DAILY[$m['role']], true) : can($m['role'], $a[0])));
    widget_send(fn() => ['title' => $many ? $v['name'] : 'OpenBistro', 'go' => "$base/" . $rows[0][1], 'items' => array_map(fn($a) => ['title' => $a[3], 'icon' => $a[2], 'go' => "$base/$a[1]"], $rows)], new DateTimeZone($v['timezone']), [], 365, 12 * 60);
}

send_widget();
