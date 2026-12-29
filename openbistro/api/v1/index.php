<?php
/**
 * OpenBistro — the API for other programs: a till, a site, a delivery service. One key opens one venue.
 *
 *   curl -H "Authorization: Bearer obk_…" https://www.illerom.eu/openbistro/api/v1/menu
 *
 * What there is, and what each call answers, is written once in lib/open-api-spec.php: from there come openapi.json and
 * the page for developers (developers.php).
 */

declare(strict_types=1);

require dirname(__DIR__, 2) . '/lib/bootstrap.php';

header('X-Robots-Tag: noindex');
set_exception_handler(function (Throwable $e) {
    if ($e->getMessage() === 'not_installed') fail('not_installed', 503);
    error_log('OpenBistro API v1: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    fail('server', 500);
});

$path = (string)parse_url((string)($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
$at = strpos($path, '/api/v1');
$path = trim((string)preg_replace('#^/index\.php#', '', substr($path, (int)$at + 7)), '/');
$method = $_SERVER['REQUEST_METHOD'];

if ($path === 'openapi.json') {
    require dirname(__DIR__, 2) . '/lib/open-api-spec.php';
    send_json(openapi_document());
}
if ($method === 'POST' && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) fail('bad_request', 415);

/** What the call is: "GET orders/12" → ['GET orders/{id}', 12]. */
$id = 0;
$route = $method . ' ' . preg_replace_callback('#/(\d{1,18})(?=/|$)#', function ($m) use (&$id) { $id = (int)$m[1]; return '/{id}'; }, $path);

$ref = function (array $b): ?string {
    $x = s($b, 'reference', 64);
    if ($x !== '' && !preg_match('/^[\x21-\x7e]+$/', $x)) fail('bad_request', 422);
    return $x === '' ? null : $x;
};
$full = fn(int $order, array $v) => ['reference' => ($o = venue_order($order, $v, false))['ref'], 'taxes' => order_taxes($o, lines_of($order))] + order_out($o);
$day = fn(string $k, string $or) => a_day((string)($_GET[$k] ?? '') ?: $or);

switch ($route) {
    case 'GET venue':
        [, $v] = api_key('');
        send_json(['ok' => true, 'venue' => ['id' => (int)$v['id'], 'name' => $v['name'], 'kind' => $v['kind'], 'address' => $v['address'], 'city' => $v['city'], 'phone' => $v['phone'], 'website' => $v['website'], 'currency' => $v['currency'], 'timezone' => $v['timezone'], 'language' => $v['lang'],
            'cover' => (int)$v['cover'], 'service' => (float)$v['service'], 'fees' => fees_of($v), 'hours' => hours_of($v), 'special' => specials_of($v), 'menuUrl' => (int)$v['menu_public'] ? public_url($v) : null]]);

    case 'GET menu':
        [, $v] = api_key('menu.read');
        send_json(['ok' => true, 'currency' => $v['currency'], 'taxes' => taxes_of($v)] + menu_of($v));

    case 'POST items/{id}/stock': // {soldOut: null | "today" | "off", hide}
        [, $v] = api_key('menu.write');
        set_stock($v, venue_item($id, $v), body()['soldOut'] ?? null, !empty(body()['hide']));
        send_json(['ok' => true, 'item' => item_out(venue_item($id, $v))]);

    case 'GET tables':
        [, $v] = api_key('orders.read');
        $taken = [];
        foreach (open_orders($v) as $o) if ($o['table'] !== null) $taken[$o['table']][] = $o['id'];
        send_json(['ok' => true, 'rooms' => array_map(fn($r) => ['tables' => array_map(fn($x) => $x + ['orders' => $taken[$x['id']] ?? []], $r['tables'])] + $r, rooms_of($v))]);

    case 'GET orders': // ?status=open (now) or closed&day=YYYY-MM-DD
        [, $v] = api_key('orders.read');
        if (($_GET['status'] ?? 'open') === 'open') send_json(['ok' => true, 'orders' => open_orders($v)]);
        $d = $day('day', venue_now($v)->format('Y-m-d'));
        send_json(['ok' => true, 'orders' => array_map(fn($o) => order_head($o) + ['total' => (int)$o['total']], q('SELECT * FROM ' . t('orders') . " WHERE venue_id = ? AND status = 'closed' AND closed_at >= ? AND closed_at < ? ORDER BY closed_at", [$v['id'], local_moment($v, $d, DAY_ENDS), local_moment($v, date('Y-m-d', strtotime("$d +1 day")), DAY_ENDS)])->fetchAll())]);

    case 'GET orders/{id}':
        [, $v] = api_key('orders.read');
        send_json(['ok' => true, 'order' => $full($id, $v)]);

    case 'POST orders': // {table?, seats?, people, name, phone, due, note, reference, lines, hold, confirm, force}
        [$k, $v] = api_key('orders.write');
        $b = body();
        $made = atomic(function () use ($v, $k, $b, $ref): array {
            hold_venue((int)$v['id']);
            $r = $ref($b);
            // the same reference is the same order: a program that did not hear the answer can ask again
            if ($r !== null && ($old = q('SELECT id FROM ' . t('orders') . ' WHERE venue_id = ? AND ref = ?', [$v['id'], $r])->fetchColumn())) return [(int)$old, false];
            $id = take_table($v, isset($b['table']) ? (int)$b['table'] : null, ['seats' => rows($b, 'seats', MAX_SEATS), 'people' => isset($b['people']) ? between($b, 'people', 0, 500) : 0, 'name' => s($b, 'name', 60), 'phone' => s($b, 'phone', 40), 'due' => due_time($v, s($b, 'due', 5)), 'note' => s($b, 'note', 300), 'ref' => $r], $k['name']);
            if (rows($b, 'lines', 100)) {
                $o = venue_order($id, $v);
                $ask = !empty($b['confirm']);
                $batch = add_lines($v, $o, rows($b, 'lines', 100), $k['name'], $ask ? 'asked' : 'sent', false, !empty($b['force']));
                if (!$ask && !empty($b['hold'])) hold_courses($o, $batch);
                if (!$ask) tell_sent($v, $o, $batch);
            }
            touch_venue((int)$v['id']);
            return [$id, true];
        });
        send_json(['ok' => true, 'order' => $full($made[0], $v)], $made[1] ? 201 : 200);

    case 'POST orders/{id}/lines': // {lines, hold, confirm, force}
        [$k, $v] = api_key('orders.write');
        $b = body();
        atomic(function () use ($v, $k, $b, $id): void {
            $o = open_order($id, $v);
            $ask = !empty($b['confirm']);
            $batch = add_lines($v, $o, rows($b, 'lines', 100), $k['name'], $ask ? 'asked' : 'sent', false, !empty($b['force']));
            if (!$ask && !empty($b['hold'])) hold_courses($o, $batch);
            if (!$ask) tell_sent($v, $o, $batch);
            touch_venue((int)$v['id']);
        });
        send_json(['ok' => true, 'order' => $full($id, $v)], 201);

    case 'GET bookings': // ?from=YYYY-MM-DD&to=YYYY-MM-DD, 31 days at most
        [, $v] = api_key('bookings.read');
        $from = $day('from', venue_now($v)->format('Y-m-d'));
        $to = $day('to', $from);
        if ($to < $from || strtotime($to) - strtotime($from) > 31 * 86400) fail('date_invalid', 422);
        send_json(['ok' => true, 'bookings' => array_map('booking_out', q('SELECT * FROM ' . t('bookings') . " WHERE venue_id = ? AND name <> '' AND at >= ? AND at < ? ORDER BY at", [$v['id'], local_moment($v, $from, DAY_ENDS), local_moment($v, date('Y-m-d', strtotime("$to +1 day")), DAY_ENDS)])->fetchAll())]);

    case 'POST bookings': // {name, phone, email, people, day, time, minutes, table, note}
        [$k, $v] = api_key('bookings.write');
        $new = atomic(fn() => save_booking($v, body(), null, $k['name'], 'api'));
        send_json(['ok' => true, 'booking' => booking_out(venue_booking($new, $v))], 201);

    case 'POST bookings/{id}': // {status}
        [, $v] = api_key('bookings.write');
        atomic(fn() => set_booking_status($v, venue_booking($id, $v), s(body(), 'status', 10)));
        send_json(['ok' => true, 'booking' => booking_out(venue_booking($id, $v))]);
}
api_key('');
fail('not_found', 404);
