<?php
/**
 * OpenBistro — the doors for other programs: keys for the API (api/v1/) and webhooks, that tell another program what happens.
 *
 * Routes:  open-api (keys and webhooks of a venue), key.create, key.delete, hook.save, hook.delete, hook.test, hook.secret
 *
 * Only an owner of the venue, whose account an administrator has enabled. When the account loses the permission, or is no
 * longer an owner, its keys and its webhooks stop by themselves.
 */

declare(strict_types=1);

const SCOPES = ['menu.read', 'menu.write', 'orders.read', 'orders.write', 'bookings.read', 'bookings.write'];
const EVENTS = ['order.opened', 'order.sent', 'line.changed', 'line.ready', 'order.closed', 'order.cancelled', 'booking.created', 'booking.changed'];
const MAX_KEYS = 10;
const MAX_HOOKS = 10;
const API_PER_MINUTE = 120;                     // calls of one key
const HOOK_RETRY = [60, 300, 1800, 7200, 43200]; // seconds: after that a delivery is given up
const HOOK_FAILS = 50;                          // in a row: the webhook is switched off

/** What makes a key, or a webhook (x), still good: its owner. */
function still_owner(): string
{
    return 'JOIN ' . t('users') . " u ON u.id = x.user_id AND u.status = 'active' AND (u.can_api = 1 OR u.role >= " . ROLE_MASTER . ') JOIN ' . t('members') . " m ON m.user_id = x.user_id AND m.venue_id = x.venue_id AND m.active = 1 AND m.role = 'owner'
        JOIN " . t('venues') . " v ON v.id = x.venue_id AND v.status = 'active'";
}

// ---------- Webhooks ----------

/** Where a webhook goes: [host, port, address]. Only public servers over HTTPS: OpenBistro must not become a way into a private network. */
function hook_target(string $url): ?array
{
    $p = parse_url($url);
    $local = (bool)config_value('debug', false); // the local tests answer to themselves
    if (!$p || empty($p['host']) || isset($p['user']) || !in_array($p['scheme'] ?? '', $local ? ['https', 'http'] : ['https'], true)) return null;
    $port = $p['port'] ?? ($p['scheme'] === 'https' ? 443 : 80);
    if ($port !== 443 && !$local) return null;
    $host = trim($p['host'], '[]');
    $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (gethostbynamel($host) ?: []);
    if (!$ips) return null;
    if (!$local) foreach ($ips as $ip) {
        if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return null;
        $n = ip2long($ip);
        if (($n & 0xFFC00000) === ip2long('100.64.0.0') || ($n & 0xF0000000) === ip2long('224.0.0.0')) return null; // networks of the operators, multicast
    }
    return [$host, $port, $ips[0]];
}

/** Written with the change it tells about, sent after the answer. */
function queue_webhooks(int $venueId, string $event, array $data): void
{
    foreach (q('SELECT x.id, x.events FROM ' . t('webhooks') . ' x ' . still_owner() . ' WHERE x.venue_id = ? AND x.active = 1', [$venueId])->fetchAll() as $h) {
        if (!in_array($event, explode(',', $h['events']), true)) continue;
        $body = json_encode(['event' => $event, 'venue' => $venueId, 'created' => gmdate('c'), 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        q('INSERT INTO ' . t('webhook_queue') . ' (webhook_id, event, body, next_at, created_at) VALUES (?,?,?,?,?)', [$h['id'], $event, $body, now_utc(), now_utc()]);
        flush_webhooks_later();
    }
}

function flush_webhooks_later(): void
{
    static $asked = false;
    if ($asked) return;
    $asked = true;
    register_shutdown_function(function (): void {
        try {
            flush_webhooks();
        } catch (Throwable $e) {
            error_log('OpenBistro webhooks: ' . $e->getMessage());
        }
    });
}

function webhooks_waiting(): bool
{
    return (bool)q('SELECT 1 FROM ' . t('webhook_queue') . ' WHERE next_at <= ? LIMIT 1', [now_utc()])->fetchColumn();
}

/** One delivery: the status of the answer, 0 when there is none. The answer itself is not read. */
function deliver(array $x): int
{
    $to = hook_target($x['url']);
    if (!$to || !function_exists('curl_init')) return 0;
    $time = time();
    $c = curl_init($x['url']);
    curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $x['body'], CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 8,
        CURLOPT_RESOLVE => ["$to[0]:$to[1]:$to[2]"], // the address that was checked, not another one a moment later
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS | (config_value('debug', false) ? CURLPROTO_HTTP : 0),
        CURLOPT_WRITEFUNCTION => fn($c, $data) => strlen($data),
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'User-Agent: OpenBistro-Webhooks/1', 'OpenBistro-Event: ' . $x['event'], 'OpenBistro-Delivery: ' . $x['id'], "OpenBistro-Signature: t=$time,v1=" . hash_hmac('sha256', "$time.{$x['body']}", $x['secret'])]]);
    curl_exec($c);
    return (int)curl_getinfo($c, CURLINFO_RESPONSE_CODE);
}

function flush_webhooks(): void
{
    if (db()->inTransaction()) return;
    if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request();
    ignore_user_abort(true);
    @set_time_limit(90);
    $lock = (string)config_value('prefix') . 'hooks_' . substr(md5((string)config_value('name')), 0, 8);
    if (!q('SELECT GET_LOCK(?, 0)', [$lock])->fetchColumn()) return; // another request is sending: it will find these too
    $until = time() + 45;
    $tired = [0]; // a server that does not answer waits: it must not hold up the others
    try {
        while (time() < $until) {
            $x = q('SELECT w.*, x.url, x.secret FROM ' . t('webhook_queue') . ' w JOIN ' . t('webhooks') . ' x ON x.id = w.webhook_id ' . still_owner() . ' WHERE x.active = 1 AND w.next_at <= ? AND w.webhook_id NOT IN (' . implode(',', $tired) . ') ORDER BY w.id LIMIT 1', [now_utc()])->fetch();
            if (!$x) break;
            $status = deliver($x);
            $good = $status >= 200 && $status < 300;
            q('UPDATE ' . t('webhooks') . ' SET last_status = ?, last_at = ?, fails = IF(?, 0, fails + 1), active = IF(fails >= ' . HOOK_FAILS . ', 0, active) WHERE id = ?', [$status, now_utc(), (int)$good, $x['webhook_id']]);
            if (!$good) $tired[] = (int)$x['webhook_id'];
            if ($good || !isset(HOOK_RETRY[(int)$x['tries']])) q('DELETE FROM ' . t('webhook_queue') . ' WHERE id = ?', [$x['id']]);
            else q('UPDATE ' . t('webhook_queue') . ' SET tries = tries + 1, next_at = ? WHERE id = ?', [gmdate('Y-m-d H:i:s', time() + HOOK_RETRY[(int)$x['tries']]), $x['id']]);
        }
        q('DELETE FROM ' . t('webhook_queue') . ' WHERE created_at < ?', [gmdate('Y-m-d H:i:s', time() - 2 * 86400)]); // of a webhook that is off, or without its owner
    } finally {
        q('SELECT RELEASE_LOCK(?)', [$lock]);
    }
}

// ---------- Keys ----------

/** The key of the request: [key, venue]. Every key has its limit of calls. */
function api_key(string $scope): array
{
    $sent = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    $key = preg_match('/^Bearer\s+(obk_[A-Za-z0-9]{40})$/', $sent, $m) ? $m[1] : (string)($_SERVER['HTTP_X_API_KEY'] ?? '');
    if ($key === '') {
        header('WWW-Authenticate: Bearer');
        fail('key_missing', 401);
    }
    if (too_many_attempts('api', 30, 10)) fail('slow_down', 429); // wrong keys
    $x = q('SELECT x.* FROM ' . t('api_keys') . ' x ' . still_owner() . ' WHERE x.key_hash = ?', [hash('sha256', $key)])->fetch();
    if (!$x) {
        record_attempt('api');
        fail('key_invalid', 401);
    }
    $minute = gmdate('Y-m-d H:i:00');
    $n = $x['minute_at'] === $minute ? (int)$x['minute_n'] + 1 : 1;
    header('RateLimit-Limit: ' . API_PER_MINUTE);
    header('RateLimit-Remaining: ' . max(0, API_PER_MINUTE - $n));
    header('RateLimit-Reset: ' . (60 - (int)gmdate('s')));
    if ($n > API_PER_MINUTE) {
        header('Retry-After: ' . (60 - (int)gmdate('s')));
        fail('slow_down', 429);
    }
    q('UPDATE ' . t('api_keys') . ' SET minute_n = IF(minute_at = ?, minute_n + 1, 1), minute_at = ?, last_used_at = ? WHERE id = ?', [$minute, $minute, now_utc(), $x['id']]);
    if ($scope !== '' && !in_array($scope, explode(',', $x['scopes']), true)) fail('scope_missing', 403);
    return [$x, venue_row((int)$x['venue_id'])];
}

function my_open_api(bool $write = true): array
{
    $u = $write ? writer() : reader();
    [$v] = my_venue(venue_id(), $u, 'api', $write);
    if ($write && empty($u['can_api']) && (int)$u['role'] < ROLE_MASTER) fail('api_not_enabled', 403);
    return [$v, $u];
}

function chosen_of(array $b, string $key, array $known): string
{
    $x = array_values(array_intersect($known, rows($b, $key, 30)));
    if (!$x) fail('choose_one', 422);
    return implode(',', $x);
}

function venue_hook(int $id, array $v): array
{
    $h = q('SELECT * FROM ' . t('webhooks') . ' WHERE id = ? AND venue_id = ?', [$id, $v['id']])->fetch();
    if (!$h) fail('not_found', 404);
    return $h;
}

function hook_out(array $h): array
{
    return ['id' => (int)$h['id'], 'url' => $h['url'], 'events' => explode(',', $h['events']), 'active' => (bool)$h['active'], 'fails' => (int)$h['fails'], 'lastStatus' => $h['last_status'] === null ? null : (int)$h['last_status'], 'last' => iso($h['last_at']), 'created' => iso($h['created_at'])];
}

function open_api_route(string $r): void
{
    switch ($r) {
        case 'open-api':
            only('GET');
            [$v, $u] = my_open_api(false);
            send_json(['ok' => true, 'enabled' => !empty($u['can_api']) || (int)$u['role'] >= ROLE_MASTER, 'base' => app_url() . 'api/v1', 'docs' => app_url() . 'developers.php', 'venue' => (int)$v['id'], 'scopes' => SCOPES, 'events' => EVENTS,
                'keys' => array_map(fn($k) => ['id' => (int)$k['id'], 'name' => $k['name'], 'hint' => $k['hint'], 'scopes' => explode(',', $k['scopes']), 'created' => iso($k['created_at']), 'lastUsed' => iso($k['last_used_at']), 'by' => $k['owner']],
                    q('SELECT k.*, u.name AS owner FROM ' . t('api_keys') . ' k JOIN ' . t('users') . ' u ON u.id = k.user_id WHERE k.venue_id = ? ORDER BY k.id', [$v['id']])->fetchAll()),
                'webhooks' => array_map('hook_out', q('SELECT * FROM ' . t('webhooks') . ' WHERE venue_id = ? ORDER BY id', [$v['id']])->fetchAll())]);

        case 'key.create': // {venue, name, scopes}: the key is shown now, and never again
            [$v, $u] = my_open_api();
            $name = s(body(), 'name', 60);
            if ($name === '') fail('key_name_required', 422);
            $scopes = chosen_of(body(), 'scopes', SCOPES);
            if ((int)q('SELECT COUNT(*) FROM ' . t('api_keys') . ' WHERE venue_id = ?', [$v['id']])->fetchColumn() >= MAX_KEYS) fail('too_many', 409);
            $abc = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
            $key = 'obk_' . implode('', array_map(fn() => $abc[random_int(0, 61)], range(1, 40)));
            q('INSERT INTO ' . t('api_keys') . ' (venue_id, user_id, name, hint, key_hash, scopes, created_at) VALUES (?,?,?,?,?,?,?)', [$v['id'], $u['id'], $name, substr($key, 4, 6), hash('sha256', $key), $scopes, now_utc()]);
            send_json(['ok' => true, 'key' => $key]);

        case 'key.delete':
            $u = writer(); // also without the permission: closing a door is always possible
            [$v] = my_venue(venue_id(), $u, 'api');
            q('DELETE FROM ' . t('api_keys') . ' WHERE id = ? AND venue_id = ?', [(int)(body()['id'] ?? 0), $v['id']]);
            send_json(['ok' => true]);

        case 'hook.save': // {venue, id?, url, events, active}
            [$v, $u] = my_open_api();
            $b = body();
            $url = s($b, 'url', 400);
            if (!hook_target($url)) fail('hook_url', 422);
            $events = chosen_of($b, 'events', EVENTS);
            if (!empty($b['id'])) {
                $h = venue_hook((int)$b['id'], $v);
                q('UPDATE ' . t('webhooks') . ' SET url = ?, events = ?, active = ?, fails = 0, user_id = ? WHERE id = ?', [$url, $events, (int)!empty($b['active']), $u['id'], $h['id']]);
                send_json(['ok' => true, 'id' => (int)$h['id']]);
            }
            if ((int)q('SELECT COUNT(*) FROM ' . t('webhooks') . ' WHERE venue_id = ?', [$v['id']])->fetchColumn() >= MAX_HOOKS) fail('too_many', 409);
            $secret = bin2hex(random_bytes(20));
            q('INSERT INTO ' . t('webhooks') . ' (venue_id, user_id, url, events, secret, created_at) VALUES (?,?,?,?,?,?)', [$v['id'], $u['id'], $url, $events, $secret, now_utc()]);
            send_json(['ok' => true, 'id' => (int)db()->lastInsertId(), 'secret' => $secret]);

        case 'hook.secret': // a new one: the old one stops at once
            [$v] = my_open_api();
            $h = venue_hook((int)(body()['id'] ?? 0), $v);
            $secret = bin2hex(random_bytes(20));
            q('UPDATE ' . t('webhooks') . ' SET secret = ? WHERE id = ?', [$secret, $h['id']]);
            send_json(['ok' => true, 'secret' => $secret]);

        case 'hook.delete':
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'api');
            q('DELETE FROM ' . t('webhooks') . ' WHERE id = ? AND venue_id = ?', [(int)(body()['id'] ?? 0), $v['id']]);
            send_json(['ok' => true]);

        case 'hook.test': // sends a ping now, and says how it went
            [$v] = my_open_api();
            $h = venue_hook((int)(body()['id'] ?? 0), $v);
            if (too_many_attempts('hook', 20, 10, 'v' . $v['id'])) fail('slow_down', 429);
            record_attempt('hook', 'v' . $v['id']);
            $status = deliver(['id' => 0, 'url' => $h['url'], 'secret' => $h['secret'], 'event' => 'ping', 'body' => json_encode(['event' => 'ping', 'venue' => (int)$v['id'], 'created' => gmdate('c'), 'data' => (object)[]])]);
            q('UPDATE ' . t('webhooks') . ' SET last_status = ?, last_at = ? WHERE id = ?', [$status, now_utc(), $h['id']]);
            send_json(['ok' => true, 'status' => $status]);
    }
}
