<?php
/** OpenBistro — the daily work: who is doing it (an account or a shared device), and how the screens know that something changed. */

declare(strict_types=1);

/**
 * Who works in a venue: [venue, member, device or null]. An unlocked shared device comes first, because on it nobody is
 * signed in; it opens only the daily work (DAILY). A POST needs the CSRF token of whichever of the two it is.
 */
function worker(int $venueId, string $need, bool $write = true): array
{
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    if ($write && !$post) fail('bad_request', 405);
    $d = current_device();
    if ($d) {
        if (!$d['member']) fail('device_locked', 401);
        if ($post) require_device_csrf($d);
        if ((int)$d['venue_id'] !== $venueId) fail('not_found', 404);
        if ($d['venue']['status'] !== 'active') fail('venue_suspended', 403);
        if (!in_array($need, DAILY[$d['member']['role']], true)) fail('forbidden', 403);
        if ($post) q('UPDATE ' . t('devices') . ' SET used_at = ? WHERE id = ?', [now_utc(), $d['id']]); // somebody is working on it
        if (!$post) retry_webhooks();
        return [$d['venue'], $d['member'], $d];
    }
    if (!$post) retry_webhooks();
    $u = require_user();
    if ($post) require_csrf($u);
    return [...my_venue($venueId, $u, $need, $write), null];
}

/** The screens ask every few seconds: now and then one of them also sends what a webhook has not taken yet. */
function retry_webhooks(): void
{
    if (function_exists('fastcgi_finish_request') && random_int(1, 60) === 1 && webhooks_waiting()) flush_webhooks_later();
}

/** The venue of the request: in the body of a POST, in the address otherwise. */
function venue_id(): int
{
    return (int)($_SERVER['REQUEST_METHOD'] === 'POST' ? (body()['venue'] ?? 0) : ($_GET['venue'] ?? 0));
}

/** Something of the daily work has changed: every open screen reads again. */
function touch_venue(int $id): void
{
    q('UPDATE ' . t('venues') . ' SET rev = rev + 1 WHERE id = ?', [$id]);
}

/** The screens ask every few seconds with the last revision they know: when nothing changed the answer is one line. */
function same_revision(array $v): void
{
    if (isset($_GET['rev']) && (string)$v['rev'] === (string)$_GET['rev']) send_json(['ok' => true, 'same' => true]);
}

/** Something happened that other programs may want to know (EVENTS in lib/open-api.php). */
function emit(int $venueId, string $event, array $data): void
{
    if (isset($data['number'])) $data['code'] = order_code(q('SELECT number, code FROM ' . t('orders') . ' WHERE id = ?', [$data['order']])->fetch());
    queue_webhooks($venueId, $event, $data);
}

/** The venue, held until the end of the transaction. */
function hold_venue(int $id): array
{
    return q('SELECT * FROM ' . t('venues') . ' WHERE id = ? FOR UPDATE', [$id])->fetch() ?: [];
}

/** An amount in the smallest unit of the currency: a whole number, never negative. */
function amount($x, int $max = 99999999): int
{
    if (!is_int($x) && !(is_string($x) && ctype_digit($x)) && !(is_float($x) && floor($x) === $x)) fail('price_invalid', 422);
    $x = (int)$x;
    if ($x < 0 || $x > $max) fail('price_invalid', 422);
    return $x;
}

/** The local time of a venue. The day of work ends at five in the morning, not at midnight. */
function venue_now(array $v): DateTimeImmutable
{
    return new DateTimeImmutable('now', new DateTimeZone($v['timezone']));
}
const DAY_ENDS = 5; // hour

/** The moment (UTC) when today's day of work ends. */
function end_of_day(array $v): string
{
    $n = venue_now($v);
    $end = $n->setTime(DAY_ENDS, 0);
    if ($end <= $n) $end = $end->modify('+1 day');
    return $end->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}

/** When it began (UTC). */
function start_of_day(array $v): string
{
    return (new DateTimeImmutable(end_of_day($v), new DateTimeZone('UTC')))->setTimezone(new DateTimeZone($v['timezone']))->modify('-1 day')->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}

/** The moment (UTC) of an hour of a local day. */
function local_moment(array $v, string $day, int $hour, int $minute = 0): string
{
    return (new DateTimeImmutable($day, new DateTimeZone($v['timezone'])))->setTime($hour, $minute)->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}

/** The days that are not like the others, in order: [{from, to, hours, note}]. With no hours the venue is closed. Those that are over are left out. */
function specials_of(array $v): array
{
    $all = json_decode((string)$v['special'], true);
    $since = venue_now($v)->modify('-1 day')->format('Y-m-d'); // an evening may end after midnight
    return is_array($all) ? array_values(array_filter($all, fn($s) => $s['to'] >= $since)) : [];
}

/** The special opening or closing of a day (YYYY-MM-DD), if there is one. */
function special_on(array $v, string $day): ?array
{
    foreach (specials_of($v) as $s) if ($s['from'] <= $day && $day <= $s['to']) return $s;
    return null;
}

/** The opening hours of a day: the special ones, else those of the week. */
function hours_on(array $v, string $day): array
{
    return special_on($v, $day)['hours'] ?? hours_of($v)[(int)date('N', strtotime($day)) - 1];
}

/** The stretches of opening of a local day, as moments: a time to that comes before the time from is of the next day. */
function openings(array $v, DateTimeImmutable $day): array
{
    $out = [];
    foreach (hours_on($v, $day->format('Y-m-d')) as [$from, $to]) {
        $a = $day->setTime((int)substr($from, 0, 2), (int)substr($from, 3));
        $b = $day->setTime((int)substr($to, 0, 2), (int)substr($to, 3));
        $out[] = [$a, $b <= $a ? $b->modify('+1 day') : $b];
    }
    return $out;
}
