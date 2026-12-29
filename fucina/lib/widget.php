<?php
/** Fucina — the widget: the days in a row, the daily challenge and the course to go on with (../../widgets/widget.php). */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/widgets/widget.php';

function send_widget(array $u): void
{
    $uid = (int)$u['id'];
    $st = db()->prepare('SELECT streak, last_day FROM ' . t('users') . ' WHERE id = ?');
    $st->execute([$uid]);
    $row = $st->fetch();
    $st = db()->prepare('SELECT correct, total FROM ' . t('daily_results') . ' WHERE user_id = ? AND day = ?');
    $st->execute([$uid, today()]);
    $daily = $st->fetch();
    // the next step, as on the home page (nextStep in assets/app.js): the course played last, or the first one still open
    $open = array_filter(courses_summary($uid), fn($c) => !$c['locked'] && !$c['examScore'] && $c['lessons'] && $c['done'] < $c['lessons']);
    usort($open, fn($a, $b) => strcmp((string)$b['lastAt'], (string)$a['lastAt'])); // stable: those never played stay in their order
    $next = $open[0] ?? null;
    $done = today();
    $st = db()->prepare('SELECT day FROM ' . t('activity') . ' WHERE user_id = ? AND day >= ? AND xp > 0');
    $st->execute([$uid, day_offset($done, -6)]);
    $active = $st->fetchAll(PDO::FETCH_COLUMN);
    widget_send(function (DateTimeImmutable $at) use ($row, $daily, $next, $done, $active): array {
        $today = $at->format('Y-m-d');
        $lit = $row['last_day'] === $today;
        $n = $lit || $row['last_day'] === day_offset($today, -1) ? (int)$row['streak'] : 0;
        $challenge = $today === $done && $daily ? $daily : null;
        $items = [['title' => tr('Daily challenge'), 'sub' => $challenge ? tr('{a} out of {b}', ['a' => $challenge['correct'], 'b' => $challenge['total']]) : tr('Five questions from all the courses'),
            'label' => $challenge ? tr('Done') : tr('To do'), 'tone' => $challenge ? 'ok' : 'warn', 'go' => '#/daily']];
        if ($next) $items[] = ['title' => $next['title'], 'sub' => tr('Level {a} of {b}', ['a' => $next['done'] + 1, 'b' => $next['lessons']]), 'go' => '#/course/' . $next['id']];
        return [
            'title' => 'Fucina', 'go' => '', 'items' => $items,
            'big' => ['value' => (string)$n, 'text' => $n === 1 ? tr('day in a row') : tr('days in a row'), 'tone' => $lit ? 'ok' : ($n ? 'warn' : '')],
            'week' => array_map(fn($i) => (int)in_array(day_offset($today, $i - 6), $active, true), range(0, 6)),
        ];
    }, new DateTimeZone(APP_TIMEZONE)); // where the days of the streak begin
}
