<?php
/** OpenBistro — what the API for other programs offers, written once: openapi.json and the page for developers are made of it. */

declare(strict_types=1);

const API_CALLS = [
    ['GET', '/venue', '', 'The venue of the key', 'Name, address, currency, time zone, opening hours, cover charge, service and the other fixed charges (fees): kind says whether one is for each person or once for the bill. special are the days with other hours than the week, from and to included; with no hours the venue is closed. Amounts are whole numbers in the smallest unit of the currency: 750 is 7.50 euros, but 750 yen.', [], null, '{"ok":true,"venue":{"id":7,"name":"Trattoria da Anna","currency":"EUR","timezone":"Europe/Rome","cover":200,"service":0,"fees":[{"id":1,"name":"Pane","name2":"Bread","kind":"person","amount":100}],"hours":[[],[["12:00","14:30"],["19:00","23:00"]],…],"special":[{"from":"2026-12-24","to":"2026-12-26","hours":[],"note":"Christmas"}]}}'],
    ['GET', '/menu', 'menu.read', 'The menu', 'Every category and dish, also the ones that are not public (public: false). Read allergens only when allergensOk is true: otherwise the venue has not declared them yet. Prices include taxes: tax is the id of the rate of a dish (in taxes); without it, the one of its category, or the main one. ingredients are those that can be left out of a dish. times says when it can be ordered, with days from 0 (Monday) to 6 (Sunday) and the clock of the venue; a time to that is earlier than from is after midnight. In a dish null means as its category, and an empty list at any time.', [], null, '{"ok":true,"currency":"EUR","categories":[{"id":3,"name":"Pizze","station":"kitchen","course":2,"public":true,"times":[{"days":[0,1,2,3,4],"from":"12:00","to":"15:00"}],…}],"items":[{"id":12,"category":3,"name":"Margherita","price":750,"soldOut":null,"allergens":["gluten","milk"],"allergensOk":true,"options":[{"name":"Formato","required":true,"many":false,"choices":[{"name":"Classica","price":0},{"name":"Maxi","price":350}]}],"ingredients":["Mozzarella","Basilico"],"times":null,…}]}'],
    ['POST', '/items/{id}/stock', 'menu.write', 'A dish has run out, or is back', 'soldOut: "today" until the end of the day of work, "off" until somebody changes it, null when it is available again. hide: true takes it off the public menu, false shows it in grey.', [], '{"soldOut": "today", "hide": false}', '{"ok":true,"item":{"id":12,"soldOut":"today",…}}'],
    ['GET', '/tables', 'orders.read', 'Rooms and tables', 'Each table with its places, its shape and the ids of its open orders: one at most, except at a shared table (shared: true), where each party has its own.', [], null, '{"ok":true,"rooms":[{"id":1,"name":"Sala","tables":[{"id":4,"name":"4","places":6,"shape":"round","shared":false,"orders":[181],…}]}]}'],
    ['GET', '/orders', 'orders.read', 'Orders', 'The open ones, or with status=closed those closed in a day of work (which ends at 5 in the morning). number begins again after the last one (9999, or more if the venue has chosen longer numbers): id is the one that never repeats. code is the number as people read it: 00-12, or 0012, 00012, 000-012, 00-00-12.', ['status' => 'open (default) or closed', 'day' => 'YYYY-MM-DD, with status=closed; today when it is missing'], null, '{"ok":true,"orders":[{"id":181,"number":12,"code":"00-12","kind":"table","tableName":"4","people":5,"status":"open","total":12400,"rest":12400,"count":{"asked":0,"held":5,"sent":0,"ready":7,"served":0},…}]}'],
    ['GET', '/orders/{id}', 'orders.read', 'One order', 'With its lines, the totals, the payments, and the taxes included in the total, rate by rate. A tip is written next to its payment, and is never part of the totals. charges are the cover charge, the service and the other fixed charges, one by one; off: true is one that the till has taken off this bill.', [], null, '{"ok":true,"order":{"id":181,"reference":null,"lines":[{"id":900,"item":12,"name":"Margherita","price":1100,"qty":2,"course":2,"person":0,"options":[{"group":"Formato","name":"Maxi","price":350}],"leftOut":["Basilico"],"note":"","status":"sent",…}],"charges":[{"key":"cover","name":"","name2":"","kind":"person","each":200,"amount":1000,"off":false}],"totals":{"dishes":2200,"covers":1000,"fees":0,"service":0,"discount":0,"total":3200,"paid":0,"rest":3200},…}}'],
    ['POST', '/orders', 'orders.write', 'A new order', 'Without table it is a takeaway (name, phone and due, the time it is collected). On a table that is already open, the lines are added to its order. At a shared table a new order always begins: say the seats, or people and the first free ones are taken. Prices are always those of the menu: a price that you send is ignored. reference is the number of the order in your program: sent twice, it answers the order that is already there (200 and not 201). options are the choices, each with its group; leftOut the ingredients to leave out, among those of the dish. confirm: true waits for the staff to accept; hold: true sends only the first course, the others wait for the staff (a takeaway always leaves all together). A dish out of its times is refused with item_not_now, looking at due for a takeaway: force: true orders it all the same.', [], '{"name": "Rossi", "phone": "+39 333 000000", "due": "20:30", "reference": "web-1042", "confirm": true, "lines": [{"item": 12, "qty": 2, "options": [["Formato", "Maxi"]], "leftOut": ["Basilico"], "note": "well done"}]}', '{"ok":true,"order":{"id":182,"reference":"web-1042","kind":"takeaway","number":13,…}}'],
    ['POST', '/orders/{id}/lines', 'orders.write', 'More dishes', 'Adds lines to an open order, as in a new one; confirm, hold and force too.', [], '{"lines": [{"item": 31, "qty": 1}]}', '{"ok":true,"order":{…}}'],
    ['GET', '/bookings', 'bookings.read', 'Bookings', 'Of one or more days, 31 at most.', ['from' => 'YYYY-MM-DD, today when it is missing', 'to' => 'YYYY-MM-DD, the same day when it is missing'], null, '{"ok":true,"bookings":[{"id":55,"date":"2027-01-09T19:30:00Z","minutes":120,"people":4,"name":"Bianchi","phone":"…","status":"confirmed","table":4,…}]}'],
    ['POST', '/bookings', 'bookings.write', 'A new booking', 'day and time are of the clock of the venue. It is confirmed at once, and the limits of the public page do not apply: they are up to your program.', [], '{"name": "Bianchi", "phone": "+39 333 111111", "people": 4, "day": "2027-01-09", "time": "20:30", "note": "", "table": 4}', '{"ok":true,"booking":{"id":56,"status":"confirmed",…}}'],
    ['POST', '/bookings/{id}', 'bookings.write', 'The status of a booking', 'confirmed, arrived, noshow or cancelled. Customers who left an email are told when it is confirmed or cancelled.', [], '{"status": "cancelled"}', '{"ok":true,"booking":{"id":56,"status":"cancelled",…}}'],
];

const API_ERRORS = [
    [401, 'key_missing, key_invalid', 'No key, or a key that does not work: deleted, or its owner no longer has the permission.'],
    [403, 'scope_missing', 'The key may not do this: make another one with the right permission.'],
    [404, 'not_found', 'It does not exist, or it belongs to another venue.'],
    [409, 'item_sold_out, item_not_now, item_gone, order_closed, seat_taken, no_seats, table_busy, too_many', 'It clashes with how things are now: read again, then decide.'],
    [422, 'bad_request, option_missing, date_invalid, time_invalid…', 'Something in the request is wrong or missing.'],
    [429, 'slow_down', 'Too many calls: wait for the seconds in Retry-After. Each key can make 120 calls a minute.'],
];

/** What each event means, and the fields of its data. */
const HOOK_EVENTS = [
    'order.opened' => ['A table is taken, or a takeaway begins.', ['order', 'number', 'code', 'kind', 'table', 'seats', 'people']],
    'order.sent' => ['Dishes go to the kitchen or to the bar: with the lines.', ['order', 'number', 'code', 'table', 'seats', 'lines']],
    'line.changed' => ['A dish already sent to the kitchen or to the bar changes: how many, a choice, an ingredient left out, the note. When only some of several equal ones change, they become a new line (line), taken from the old one (was).', ['order', 'number', 'code', 'table', 'seats', 'line', 'was', 'name', 'qty', 'options', 'leftOut', 'note']],
    'line.ready' => ['A dish is ready to be served.', ['order', 'number', 'code', 'table', 'seats', 'line', 'name', 'qty']],
    'order.closed' => ['The bill is closed: with the total and the tips.', ['order', 'number', 'code', 'table', 'seats', 'people', 'total', 'tips']],
    'order.cancelled' => ['An order is cancelled.', ['order', 'number', 'code', 'table', 'seats']],
    'booking.created' => ['A new booking, from the staff, the public page or the API.', ['the booking, as in the calls']],
    'booking.changed' => ['A booking changes: details or status.', ['the booking, as in the calls']],
];

function openapi_document(): array
{
    $paths = [];
    foreach (API_CALLS as [$method, $path, $scope, $title, $text, $query, $body, $answer]) {
        $params = str_contains($path, '{id}') ? [['name' => 'id', 'in' => 'path', 'required' => true, 'schema' => ['type' => 'integer']]] : [];
        foreach ($query as $k => $d) $params[] = ['name' => $k, 'in' => 'query', 'description' => $d, 'schema' => ['type' => 'string']];
        $paths[$path][strtolower($method)] = array_filter([
            'summary' => $title, 'description' => $text . ($scope !== '' ? " Permission: $scope." : ''), 'operationId' => trim(strtolower($method) . str_replace(['/', '{', '}'], ['_', '', ''], $path), '_'), 'parameters' => $params,
            'requestBody' => $body === null ? null : ['required' => true, 'content' => ['application/json' => ['schema' => ['type' => 'object'], 'example' => json_decode($body, true)]]],
            'responses' => array_filter(['200' => ['description' => 'Done', 'content' => ['application/json' => ['schema' => ['type' => 'object', 'properties' => ['ok' => ['type' => 'boolean']]]]]], '201' => in_array($path, ['/orders', '/orders/{id}/lines', '/bookings'], true) && $method === 'POST' ? ['description' => 'Created'] : null,
                'default' => ['description' => 'An error', 'content' => ['application/json' => ['schema' => ['$ref' => '#/components/schemas/Error']]]]]),
        ]);
    }
    return ['openapi' => '3.1.0', 'info' => ['title' => 'OpenBistro', 'version' => app_version(), 'description' => 'Amounts are whole numbers in the smallest unit of the currency (1250 is 12.50 €). Dates are in UTC, ISO 8601.', 'license' => ['name' => 'MIT', 'identifier' => 'MIT']],
        'servers' => [['url' => app_url() . 'api/v1']], 'security' => [['key' => []]], 'paths' => $paths,
        'components' => ['securitySchemes' => ['key' => ['type' => 'http', 'scheme' => 'bearer']], 'schemas' => ['Error' => ['type' => 'object', 'properties' => ['ok' => ['const' => false], 'error' => ['type' => 'string', 'example' => 'not_found']]]]]];
}
