<?php
/**
 * Giftwise — the widget: the next occasions of the people I follow (../../widgets/widget.php). It never says what has been
 * taken: a home screen is seen by others too, also by who receives the gift.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/widgets/widget.php';

const WIDGET_NEAR = 7; // days

function send_widget(array $u): void
{
    $zone = widget_zone();
    $me = (int)$u['id'];
    // the same lists as state_payload(), only those with a day still to come
    $st = db()->prepare('SELECT l.id, l.title, l.occasion, l.event_date, u.name FROM ' . t('lists') . ' l JOIN ' . t('users') . " u ON u.id = l.owner_id AND u.status = 'active'
        JOIN " . t('follows') . " f ON f.follower_id = ? AND f.followee_id = l.owner_id AND f.status = 'accepted'
        WHERE l.archived = 0 AND l.event_date >= ? AND (l.visibility = 'friends' OR EXISTS (SELECT 1 FROM " . t('list_viewers') . ' v WHERE v.list_id = l.id AND v.user_id = ?)) ORDER BY l.event_date, l.title LIMIT 60');
    $st->execute([$me, (new DateTimeImmutable('now', $zone))->format('Y-m-d'), $me]);
    $rows = $st->fetchAll();
    widget_send(function (DateTimeImmutable $at) use ($rows): array {
        $today = $at->format('Y-m-d');
        $rows = array_values(array_filter($rows, fn($r) => $r['event_date'] >= $today));
        $left = $rows ? widget_days($today, $rows[0]['event_date']) : 0;
        return [
            // the countdown to the first one
            'big' => !$rows ? null : ['value' => $left ? (string)$left : '🎉', 'text' => tr(match ($left) { 0 => 'today', 1 => 'day', default => 'days' }), 'tone' => $left <= WIDGET_NEAR ? 'warn' : ''],
            'title' => tr('Coming up'), 'go' => '#/gifts', 'empty' => tr('No occasions coming up.'),
            'items' => array_map(fn($r) => [
                'title' => $r['title'], 'sub' => $r['name'], 'label' => widget_when($r['event_date'], $today),
                'tone' => widget_days($today, $r['event_date']) <= WIDGET_NEAR ? 'warn' : '', 'go' => '#/gift/' . (int)$r['id'],
            ], $rows),
        ];
    }, $zone);
}
