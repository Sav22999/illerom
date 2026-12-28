<?php
/**
 * OpenBistro — the rooms and their tables, as they are on the floor.
 *
 * Routes:  room.save, room.delete, room.sort, room.layout (every table of a room at once)
 * Reading them is part of the orders: route floor (lib/orders.php).
 */

declare(strict_types=1);

const SHAPES = ['square', 'round', 'rect', 'oval', 'counter'];
const MAX_ROOMS = 20;
const MAX_TABLES = 300;
const MAX_SEATS = 60; // of a shared table: every seat has its number

function table_out(array $x): array
{
    return ['id' => (int)$x['id'], 'room' => (int)$x['room_id'], 'name' => $x['name'], 'places' => (int)$x['places'], 'chairs' => (int)$x['chairs'], 'shape' => $x['shape'], 'shared' => (bool)$x['shared'],
        'x' => (int)$x['x'], 'y' => (int)$x['y'], 'w' => (int)$x['w'], 'h' => (int)$x['h'], 'angle' => (int)$x['angle']];
}

function rooms_of(array $v): array
{
    $tables = array_map('table_out', q('SELECT * FROM ' . t('tables') . ' WHERE venue_id = ? ORDER BY LENGTH(name), name, id', [$v['id']])->fetchAll());
    return array_map(fn($r) => ['id' => (int)$r['id'], 'name' => $r['name'], 'w' => (int)$r['w'], 'h' => (int)$r['h'], 'tables' => array_values(array_filter($tables, fn($x) => $x['room'] === (int)$r['id']))],
        q('SELECT * FROM ' . t('rooms') . ' WHERE venue_id = ? ORDER BY sort, id', [$v['id']])->fetchAll());
}

function venue_room(int $id, array $v): array
{
    $r = q('SELECT * FROM ' . t('rooms') . ' WHERE id = ? AND venue_id = ?', [$id, $v['id']])->fetch();
    if (!$r) fail('not_found', 404);
    return $r;
}

/** A whole number between two others. */
function between(array $src, string $key, int $min, int $max): int
{
    $x = $src[$key] ?? null;
    if (!is_int($x) || $x < $min || $x > $max) fail('bad_request', 422);
    return $x;
}

function seats_of(array $o): array
{
    return $o['seats'] === '' ? [] : array_map('intval', explode(',', $o['seats']));
}

/** The seats of a shared table that somebody has: [seat => order]. */
function seats_taken(int $tableId, int $except = 0): array
{
    $out = [];
    foreach (q('SELECT id, seats FROM ' . t('orders') . " WHERE table_id = ? AND status = 'open' AND id <> ? FOR UPDATE", [$tableId, $except])->fetchAll() as $o) foreach (seats_of($o) as $n) $out[$n] = (int)$o['id'];
    return $out;
}

/**
 * The seats for a party at a shared table: those asked for, or $n free ones, next to each other if there are.
 * As they are written in the order ("3,4,5").
 */
function take_seats(array $table, ?array $want, int $n, int $except = 0): string
{
    $taken = seats_taken((int)$table['id'], $except);
    if ($want) {
        $want = array_values(array_unique($want));
        foreach ($want as $s) if (!is_int($s) || $s < 1 || $s > (int)$table['places']) fail('bad_request', 422);
        if (array_intersect_key(array_flip($want), $taken)) fail('seat_taken', 409);
        sort($want);
        return implode(',', $want);
    }
    $n = max(1, $n);
    $free = array_values(array_diff(range(1, (int)$table['places']), array_keys($taken)));
    if (count($free) < $n) fail('no_seats', 409);
    for ($i = 0; $i + $n <= count($free); $i++) if ($free[$i + $n - 1] - $free[$i] === $n - 1) return implode(',', array_slice($free, $i, $n));
    return implode(',', array_slice($free, 0, $n));
}

/** A table where people are sitting is not taken away. */
function tables_free(array $ids): void
{
    foreach ($ids as $id) if (order_at((int)$id)) fail('table_busy', 409);
}

/** While people sit there, a table does not become shared (or stop being it), and the seats they have do not go away. */
function seats_stay(int $id, bool $shared, int $places): void
{
    foreach (q('SELECT o.seats, t.shared FROM ' . t('orders') . ' o JOIN ' . t('tables') . " t ON t.id = o.table_id WHERE o.table_id = ? AND o.status = 'open'", [$id])->fetchAll() as $o) if ((bool)$o['shared'] !== $shared || max([0, ...seats_of($o)]) > $places) fail('table_busy', 409);
    if ($shared && order_at($id) && !seats_taken($id)) fail('table_busy', 409); // it is part of a larger table now
}

const TABLE_STATES = ['free', 'taken', 'ready', 'asks', 'booked'];

/** The colours that the venue has changed: {state: "#rrggbb"}, or null. */
function colors_of(array $v): ?array
{
    return json_decode((string)$v['colors'], true) ?: null;
}

/** How chairs and tables can be drawn: the first of each is the usual one, and is not kept. */
const LOOKS = ['chairs' => ['full', 'round', 'arc', 'line', 'none'], 'tops' => ['thin', 'thick', 'double', 'flat'], 'corners' => ['soft', 'sharp', 'round']];

function look_of(array $v): ?array
{
    return json_decode((string)$v['look'], true) ?: null;
}

function rooms_route(string $r): void
{
    switch ($r) {
        case 'floor.look': // {venue, colors: {free?, taken?, ready?, asks?, booked?} | null, look: {chairs?, tops?, corners?} | null}: what is left out is as in the original
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'venue.edit');
            $in = body()['colors'] ?? null;
            if ($in !== null && !is_array($in)) fail('bad_request', 422);
            $out = [];
            foreach ($in ?? [] as $k => $c) {
                if (!in_array($k, TABLE_STATES, true) || !is_string($c) || !preg_match('/^#[0-9a-f]{6}$/i', $c)) fail('color_invalid', 422);
                $out[$k] = strtolower($c);
            }
            $look = [];
            foreach ((array)(body()['look'] ?? []) as $k => $x) {
                if (!isset(LOOKS[$k]) || !in_array($x, LOOKS[$k], true)) fail('bad_request', 422);
                if ($x !== LOOKS[$k][0]) $look[$k] = $x;
            }
            q('UPDATE ' . t('venues') . ' SET colors = ?, look = ? WHERE id = ?', [$out ? json_encode($out) : '', $look ? json_encode($look) : '', $v['id']]);
            touch_venue((int)$v['id']);
            send_json(['ok' => true]);

        case 'room.save': // {venue, id?, name, w, h}
            $u = writer();
            $id = atomic(function () use ($u): int {
                [$v] = lock_venue(venue_id(), $u, 'rooms.edit');
                $b = body();
                $in = [s($b, 'name', 60), between($b, 'w', 8, 60), between($b, 'h', 6, 60)];
                if ($in[0] === '') fail('room_name_required', 422);
                $id = (int)($b['id'] ?? 0);
                if ($id) {
                    venue_room($id, $v);
                    q('UPDATE ' . t('rooms') . ' SET name = ?, w = ?, h = ? WHERE id = ?', [...$in, $id]);
                    // a smaller room keeps its tables inside
                    q('UPDATE ' . t('tables') . ' SET w = LEAST(w, ?), h = LEAST(h, ?) WHERE room_id = ?', [$in[1], $in[2], $id]);
                    q('UPDATE ' . t('tables') . ' SET x = LEAST(x, ? - w), y = LEAST(y, ? - h) WHERE room_id = ?', [$in[1], $in[2], $id]);
                } else {
                    if ((int)q('SELECT COUNT(*) FROM ' . t('rooms') . ' WHERE venue_id = ?', [$v['id']])->fetchColumn() >= MAX_ROOMS) fail('too_many', 409);
                    q('INSERT INTO ' . t('rooms') . ' (name, w, h, venue_id, sort) VALUES (?,?,?,?,?)', [...$in, $v['id'], next_sort('rooms', $v)]);
                    $id = (int)db()->lastInsertId();
                }
                touch_venue((int)$v['id']);
                return $id;
            });
            send_json(['ok' => true, 'id' => $id]);

        case 'room.delete':
            $u = writer();
            atomic(function () use ($u): void {
                [$v] = lock_venue(venue_id(), $u, 'rooms.edit');
                $room = venue_room((int)(body()['id'] ?? 0), $v);
                tables_free(q('SELECT id FROM ' . t('tables') . ' WHERE room_id = ?', [$room['id']])->fetchAll(PDO::FETCH_COLUMN));
                q('DELETE FROM ' . t('rooms') . ' WHERE id = ?', [$room['id']]);
                touch_venue((int)$v['id']);
            });
            send_json(['ok' => true]);

        case 'room.sort': // {venue, rooms: [ids]}
            $u = writer();
            atomic(function () use ($u): void {
                [$v] = lock_venue(venue_id(), $u, 'rooms.edit');
                sort_rows('rooms', $v, array_filter(rows(body(), 'rooms', MAX_ROOMS), 'is_int'));
                touch_venue((int)$v['id']);
            });
            send_json(['ok' => true]);

        case 'room.layout': // {venue, id, tables: [{id?, name, places, chairs, shape, shared, x, y, w, h, angle}]}: the ones left out go away
            $u = writer();
            $out = atomic(function () use ($u): array {
                [$v] = lock_venue(venue_id(), $u, 'rooms.edit');
                $room = venue_room((int)(body()['id'] ?? 0), $v);
                $have = array_map('intval', q('SELECT id FROM ' . t('tables') . ' WHERE room_id = ?', [$room['id']])->fetchAll(PDO::FETCH_COLUMN));
                $elsewhere = q('SELECT name FROM ' . t('tables') . ' WHERE venue_id = ? AND room_id <> ?', [$v['id'], $room['id']])->fetchAll(PDO::FETCH_COLUMN);
                $names = array_map('mb_strtolower', $elsewhere);
                $keep = [];
                $rows = [];
                foreach (rows(body(), 'tables', MAX_TABLES) as $x) {
                    if (!is_array($x)) fail('bad_request', 422);
                    $name = s($x, 'name', 20);
                    if ($name === '') fail('table_name_required', 422);
                    if (in_array(mb_strtolower($name), $names, true)) fail('table_name_twice', 422); // the name is what the kitchen reads
                    $names[] = mb_strtolower($name);
                    if (!in_array($x['shape'] ?? '', SHAPES, true)) fail('bad_request', 422);
                    $w = between($x, 'w', 2, min(40, (int)$room['w']));
                    $h = between($x, 'h', 2, min(40, (int)$room['h']));
                    $shared = !empty($x['shared']);
                    $places = between($x, 'places', 1, $shared ? MAX_SEATS : 99);
                    if (!empty($x['id'])) seats_stay((int)$x['id'], $shared, $places);
                    $rows[] = [(int)($x['id'] ?? 0), [$name, $places, $shared ? $places : between($x, 'chairs', 0, 60), $x['shape'], (int)$shared, between($x, 'x', 0, (int)$room['w'] - $w), between($x, 'y', 0, (int)$room['h'] - $h), $w, $h, between($x, 'angle', 0, 359)]];
                    if (!empty($x['id'])) $keep[] = (int)$x['id'];
                }
                if (array_diff($keep, $have)) fail('not_found', 404);
                if (count($elsewhere) + count($rows) > MAX_TABLES) fail('too_many', 409);
                if ($gone = array_diff($have, $keep)) {
                    tables_free($gone);
                    q('DELETE FROM ' . t('tables') . ' WHERE id IN (' . implode(',', $gone) . ')');
                }
                foreach ($rows as [$id, $in]) {
                    if ($id) q('UPDATE ' . t('tables') . ' SET name = ?, places = ?, chairs = ?, shape = ?, shared = ?, x = ?, y = ?, w = ?, h = ?, angle = ? WHERE id = ?', [...$in, $id]);
                    else q('INSERT INTO ' . t('tables') . ' (name, places, chairs, shape, shared, x, y, w, h, angle, venue_id, room_id, token) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [...$in, $v['id'], $room['id'], bin2hex(random_bytes(10))]);
                }
                // the open orders are called as their tables are
                foreach (array_filter(array_column($rows, 0)) as $id) foreach (q('SELECT id, table_id, joined FROM ' . t('orders') . " WHERE status = 'open' AND (table_id = ? OR FIND_IN_SET(?, joined))", [$id, $id])->fetchAll() as $o) if ($o['table_id'] !== null) q('UPDATE ' . t('orders') . ' SET table_name = ? WHERE id = ?', [tables_name((int)$o['table_id'], joined_of($o)), $o['id']]);
                touch_venue((int)$v['id']);
                return rooms_of($v);
            });
            send_json(['ok' => true, 'rooms' => $out]);
    }
}
