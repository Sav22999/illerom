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

function table_out(array $x): array
{
    return ['id' => (int)$x['id'], 'room' => (int)$x['room_id'], 'name' => $x['name'], 'places' => (int)$x['places'], 'chairs' => (int)$x['chairs'], 'shape' => $x['shape'],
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

/** A table where people are sitting is not taken away. */
function tables_free(array $ids): void
{
    if ($ids && q('SELECT 1 FROM ' . t('orders') . " WHERE status = 'open' AND table_id IN (" . implode(',', array_map('intval', $ids)) . ') LIMIT 1')->fetchColumn()) fail('table_busy', 409);
}

function rooms_route(string $r): void
{
    switch ($r) {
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

        case 'room.layout': // {venue, id, tables: [{id?, name, places, chairs, shape, x, y, w, h, angle}]}: the ones left out go away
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
                    $rows[] = [(int)($x['id'] ?? 0), [$name, between($x, 'places', 1, 99), between($x, 'chairs', 0, 60), $x['shape'], between($x, 'x', 0, (int)$room['w'] - $w), between($x, 'y', 0, (int)$room['h'] - $h), $w, $h, between($x, 'angle', 0, 359)]];
                    if (!empty($x['id'])) $keep[] = (int)$x['id'];
                }
                if (array_diff($keep, $have)) fail('not_found', 404);
                if (count($elsewhere) + count($rows) > MAX_TABLES) fail('too_many', 409);
                if ($gone = array_diff($have, $keep)) {
                    tables_free($gone);
                    q('DELETE FROM ' . t('tables') . ' WHERE id IN (' . implode(',', $gone) . ')');
                }
                foreach ($rows as [$id, $in]) {
                    if ($id) q('UPDATE ' . t('tables') . ' SET name = ?, places = ?, chairs = ?, shape = ?, x = ?, y = ?, w = ?, h = ?, angle = ? WHERE id = ?', [...$in, $id]);
                    else q('INSERT INTO ' . t('tables') . ' (name, places, chairs, shape, x, y, w, h, angle, venue_id, room_id, token) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [...$in, $v['id'], $room['id'], bin2hex(random_bytes(10))]);
                    if ($id) q('UPDATE ' . t('orders') . " SET table_name = ? WHERE table_id = ? AND status = 'open'", [$in[0], $id]);
                }
                touch_venue((int)$v['id']);
                return rooms_of($v);
            });
            send_json(['ok' => true, 'rooms' => $out]);
    }
}
