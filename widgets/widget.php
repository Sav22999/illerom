<?php
/**
 * What the widgets of the apps show (iPhone, iPad, Mac and Android), prepared here so that the apps only draw it: a change
 * reaches them without a new version. Every app answers GET api/index.php?r=widget, with the session of the app:
 *
 *   {ok, every, frames: [{from, title, note, tone, big, week, progress, items, empty, go}]}     each field is in README.md
 *
 * A frame is shown from its moment until the one of the next: "tomorrow" becomes "today" at midnight also without a
 * connection. "every": after how many minutes it is worth asking again.
 * The app sends: kind (which of its widgets, nothing for the first one), tz (the time zone of the device), hash (where the app was left), and what the page adds (window.IlleromWidget).
 */

declare(strict_types=1);

const WIDGET_DAYS = 7;  // without a connection it is right for this long, then it asks to open the app
const WIDGET_ITEMS = 8; // the biggest widget has no room for more

/** The words that are the same in every app. {n}: a number. */
function widget_word(string $k, int $n = 0): string
{
    $words = [
        'en' => ['today' => 'Today', 'tomorrow' => 'Tomorrow', 'yesterday' => 'Yesterday', 'in' => 'In {n} days', 'ago' => '{n} days ago', 'old' => 'Open the app to update.'],
        'it' => ['today' => 'Oggi', 'tomorrow' => 'Domani', 'yesterday' => 'Ieri', 'in' => 'Tra {n} giorni', 'ago' => '{n} giorni fa', 'old' => 'Apri l’app per aggiornare.'],
    ];
    return str_replace('{n}', (string)$n, $words[lang()][$k]);
}

function widget_zone(): DateTimeZone
{
    $z = (string)($_GET['tz'] ?? '');
    return new DateTimeZone(in_array($z, DateTimeZone::listIdentifiers(DateTimeZone::ALL_WITH_BC), true) ? $z : 'Europe/Rome');
}

/** From one day to another, both YYYY-MM-DD: 0 the same, 1 the day after. */
function widget_days(string $from, string $to): int
{
    return (int)round((strtotime($to . ' UTC') - strtotime($from . ' UTC')) / 86400);
}

/** "Today", "Tomorrow", "In 3 days"… */
function widget_when(string $day, string $today): string
{
    $n = widget_days($today, $day);
    return match (true) {
        $n === 0 => widget_word('today'), $n === 1 => widget_word('tomorrow'), $n === -1 => widget_word('yesterday'),
        default => widget_word($n > 0 ? 'in' : 'ago', abs($n)),
    };
}

/**
 * Sends the frames: $draw(DateTimeImmutable) gives the one of a moment, for now, for the coming midnights of $zone and for
 * the other $moments (Unix times) when something changes. After $until (or $days) it is too old to be shown. At most $items.
 */
function widget_send(callable $draw, DateTimeZone $zone, array $moments = [], int $days = WIDGET_DAYS, int $every = 120, ?int $until = null, int $items = WIDGET_ITEMS): void
{
    $now = new DateTimeImmutable('now', $zone);
    $midnight = $now->setTime(0, 0);
    $end = $until ?? $midnight->modify("+$days days")->getTimestamp();
    $at = array_filter($moments, fn($m) => $m > $now->getTimestamp() && $m < $end);
    for ($i = 1; $i < $days && $until === null; $i++) $at[] = $midnight->modify("+$i days")->getTimestamp();
    $at = array_unique($at);
    sort($at);
    $frames = [];
    $last = null;
    foreach ([$now->getTimestamp(), ...$at] as $m) {
        $f = $draw($now->setTimestamp($m)) + ['note' => '', 'tone' => '', 'big' => null, 'week' => null, 'progress' => null, 'items' => [], 'empty' => '', 'go' => ''];
        $f['items'] = array_map(fn($i) => $i + ['sub' => '', 'label' => '', 'tone' => '', 'icon' => '', 'go' => $f['go']], array_slice(array_values($f['items']), 0, $items));
        if ($f === $last) continue;
        $last = $f;
        $frames[] = ['from' => gmdate('Y-m-d\TH:i:s\Z', $m)] + $f;
    }
    $frames[] = ['from' => gmdate('Y-m-d\TH:i:s\Z', $end), 'title' => $last['title'], 'note' => '', 'tone' => '', 'big' => null, 'week' => null, 'progress' => null, 'items' => [], 'empty' => widget_word('old'), 'go' => $last['go']];
    header('Cache-Control: no-store');
    send_json(['ok' => true, 'every' => $every, 'frames' => $frames]);
}
