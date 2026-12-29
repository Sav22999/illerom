<?php
/**
 * Shhanta — the widget: my groups, first those where who organises has something to do, and in December the days to Christmas
 * (../../widgets/widget.php). It never says who gives to whom, which is not even read here: a home screen is seen by others
 * too, also by the people of the group.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/widgets/widget.php';

const WIDGET_OVER = 180; // days: a group drawn, closed or created before then is of another Christmas

function send_widget(array $u): void
{
    $en = lang() !== 'it';
    $zone = widget_zone();
    $rows = q('SELECT g.id, g.name, g.owner_id, g.budget_cents, g.closes_at, g.drawn_at, (SELECT COUNT(*) FROM ' . t('members') . ' x WHERE x.group_id = g.id) AS people
        FROM ' . t('groups') . ' g LEFT JOIN ' . t('members') . ' m ON m.group_id = g.id AND m.user_id = ? WHERE (g.owner_id = ? OR m.user_id IS NOT NULL) AND COALESCE(g.drawn_at, g.closes_at, g.created_at) > ? ORDER BY g.created_at DESC, g.id DESC',
        [$u['id'], $u['id'], gmdate('Y-m-d H:i:s', time() - WIDGET_OVER * 86400)])->fetchAll();
    foreach ($rows as &$g) $g['closes'] = $g['closes_at'] === null ? PHP_INT_MAX : strtotime($g['closes_at'] . ' UTC');
    unset($g);
    usort($rows, fn($a, $b) => $a['closes'] <=> $b['closes']); // stable: without a deadline, the newest first

    widget_send(function (DateTimeImmutable $at) use ($rows, $u, $en, $zone): array {
        $today = $at->format('Y-m-d');
        $todo = $open = $drawn = [];
        foreach ($rows as $g) {
            $n = (int)$g['people'];
            $people = $en ? ($n === 1 ? '1 participant' : "$n participants") : ($n === 1 ? '1 partecipante' : "$n partecipanti");
            $mine = (int)$g['owner_id'] === $u['id'];
            $shut = $g['closes'] <= $at->getTimestamp();
            $i = ['title' => $g['name'], 'go' => '#/g/' . $g['id']];
            if ($g['drawn_at'] !== null) {
                $cents = (int)$g['budget_cents'];
                $money = $cents % 100 ? number_format($cents / 100, 2, $en ? '.' : ',', '') : (string)intdiv($cents, 100);
                $drawn[] = $i + ['sub' => $people . ($cents ? ($en ? " · €$money each" : " · $money € a testa") : ''), 'label' => $en ? 'Names drawn' : 'Nomi estratti', 'tone' => 'ok'];
            } elseif ($mine && $n < MIN_MEMBERS) {
                $few = MIN_MEMBERS - $n;
                $todo[] = $i + ['sub' => $people . ' · ' . ($shut ? ($en ? 'joining closed' : 'iscrizioni chiuse') : ($en ? 'send the link' : 'manda il link')),
                    'label' => $en ? "$few more to go" : ($few === 1 ? 'Ne manca 1' : "Ne mancano $few"), 'tone' => 'warn'];
            } elseif ($mine && $shut) {
                $todo[] = $i + ['sub' => $people . ' · ' . ($en ? 'joining closed' : 'iscrizioni chiuse'), 'label' => $en ? 'To draw' : 'Da estrarre', 'tone' => 'warn'];
            } else {
                $last = $shut || $g['closes_at'] === null ? null : (new DateTimeImmutable('@' . $g['closes']))->setTimezone($zone)->format('Y-m-d');
                $open[] = $i + [
                    'sub' => $people . ' · ' . ($last ? ($en ? 'closes ' : 'chiude ') . mb_strtolower(widget_when($last, $today)) : ($mine ? ($en ? 'ready for the draw' : 'si può estrarre') : ($en ? 'waiting for the draw' : 'si aspetta l’estrazione'))),
                    'label' => $shut ? ($en ? 'Closed' : 'Chiuso') : ($en ? 'Open' : 'Aperto'), 'tone' => $mine && $last && widget_days($today, $last) < 2 ? 'warn' : '', // the last chance to send the link
                ];
            }
        }
        $n = count($todo);
        $left = $at->format('n') === '12' ? 25 - (int)$at->format('j') : 0;
        return [
            'title' => $rows ? ($en ? 'My groups' : 'I miei gruppi') : APP_NAME, 'go' => '#/',
            'note' => $n ? ($en ? "$n to do" : "$n da fare") : '', 'tone' => $n ? 'warn' : '',
            'big' => $left > 0 ? ['value' => (string)$left, 'text' => $en ? ($left === 1 ? 'day to Christmas' : 'days to Christmas') : ($left === 1 ? 'giorno a Natale' : 'giorni a Natale'), 'tone' => 'ok'] : null,
            'progress' => $left > 0 ? round((25 - $left) / 25, 2) : null, // as an Advent calendar
            'items' => $rows ? [...$todo, ...$open, ...$drawn] : [ // the three steps of the first page of the app
                ['title' => $en ? 'Create the group' : 'Crea il gruppo', 'sub' => $en ? 'A name and, if you like, a budget' : 'Un nome e, se vuoi, il budget', 'label' => $en ? 'To start' : 'Per iniziare', 'tone' => 'ok'],
                ['title' => $en ? 'Send the link' : 'Manda il link', 'sub' => $en ? 'Whoever opens it joins in a minute' : 'Chi lo apre si unisce in un minuto', 'label' => $en ? 'Then' : 'Poi'],
                ['title' => $en ? 'Draw the names' : 'Estrai i nomi', 'sub' => $en ? 'When everyone is in' : 'Quando ci siete tutti', 'label' => $en ? 'Finally' : 'Infine'],
            ],
        ];
    }, $zone, array_column($rows, 'closes'));
}
