<?php
/**
 * Forkville — the widget: the way to the next level, the garden, what the friends have brought and whether the restaurant
 * still works without the player (../../widgets/widget.php). It only reads: what was earned while away is counted when the
 * game opens (apply_offline), never here.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/widgets/widget.php';

const WIDGET_CROPS = [ // the names of i18n.js: English, Italian
    'tomato' => ['Tomato', 'Pomodoro'], 'basil' => ['Basil', 'Basilico'], 'potato' => ['Potato', 'Patata'], 'onion' => ['Onion', 'Cipolla'], 'carrot' => ['Carrot', 'Carota'],
    'garlic' => ['Garlic', 'Aglio'], 'lemon' => ['Lemon', 'Limone'], 'strawberry' => ['Strawberry', 'Fragola'], 'pepper' => ['Pepper', 'Peperone'], 'mushroom' => ['Mushroom', 'Fungo'],
    'lettuce' => ['Lettuce', 'Lattuga'], 'corn' => ['Corn', 'Mais'], 'eggplant' => ['Aubergine', 'Melanzana'], 'pumpkin' => ['Pumpkin', 'Zucca'],
];

/** What widget.php calls the language of the request. */
function lang(): string
{
    return identity_lang();
}

/** "Tomato ×2, Basil" */
function crop_list(array $plots, bool $en): string
{
    $out = [];
    foreach (array_count_values(array_column($plots, 'crop')) as $k => $n) $out[] = (WIDGET_CROPS[$k][$en ? 0 : 1] ?? ucfirst((string)$k)) . ($n > 1 ? " ×$n" : '');
    return implode(', ', $out);
}

function send_widget(array $u): void
{
    $en = lang() !== 'it';
    $zone = widget_zone();
    $uid = $u['id'];
    $coins = fn(int $n): string => number_format($n, 0, '', $en ? ',' : '.') . ($en ? ' coins' : ' monete');
    $r = load_restaurant($uid);
    if (!$r) widget_send(fn() => ['title' => APP_NAME, 'note' => $coins(rule('start_coins')), 'items' => [
        ['title' => $en ? 'Open your restaurant' : 'Apri il tuo ristorante', 'sub' => $en ? 'A chef and a waiter are waiting for you' : 'Un cuoco e un cameriere ti aspettano', 'label' => $en ? 'To start' : 'Per iniziare', 'tone' => 'ok'],
        ['title' => $en ? 'Plant the garden' : 'Pianta l’orto', 'sub' => $en ? 'The ingredients for new dishes' : 'Gli ingredienti per nuovi piatti', 'label' => $en ? 'Then' : 'Poi'],
        ['title' => $en ? 'Visit your friends' : 'Visita gli amici', 'sub' => $en ? 'Coins for you and for them' : 'Monete per te e per loro', 'label' => $en ? 'Finally' : 'Infine'],
    ]], $zone);

    $level = $r['level'];
    $from = xp_for_level($level);
    $way = $level < MAX_LEVEL ? min(0.99, ($r['xp'] - $from) / (xp_for_level($level + 1) - $from)) : 1;
    $garden = garden_rows($uid);
    $beds = garden_plots($level);
    $gifts = array_count_values(array_column(inbox_out($uid), 'from'));
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('friends') . ' WHERE friend_id = ? AND accepted = 0');
    $st->execute([$uid]);
    $asked = (int)$st->fetchColumn();
    // the first visit of the day to each friend pays both (visit() in social.php)
    $st = db()->prepare('SELECT r.level, v.user_id IS NOT NULL AS seen FROM ' . t('friends') . ' f JOIN ' . t('restaurants') . ' r ON r.user_id = f.friend_id
        LEFT JOIN ' . t('visits') . ' v ON v.user_id = f.user_id AND v.host_id = f.friend_id AND v.day = ? WHERE f.user_id = ? AND f.accepted = 1');
    $st->execute([today_utc(), $uid]);
    $friends = $st->fetchAll();
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('visits') . ' WHERE host_id = ? AND day = ?');
    $st->execute([$uid, today_utc()]);
    $came = (int)$st->fetchColumn();
    $board = $friends ? board_out($uid, 'friends', 'week') : [];
    $me = array_search($u['username'], array_column($board, 'username'), true);
    // for how long the restaurant goes on alone: its managers, then the staff (apply_offline)
    $alone = can_serve($r) && $r['status'] === 'open' ? strtotime($r['last_seen_at'] . ' UTC') + manager_hours($r) * 3600 + (int)(rule('offline_hours') * 3600) : 0;

    // the days of the game (visits, ranking) begin at midnight UTC
    $moments = [$alone, ...array_column($garden, 'readyAt')];
    for ($i = 1; $i <= WIDGET_DAYS; $i++) $moments[] = strtotime(today_utc() . " +$i days UTC");
    $day = today_utc();
    $week = week_key();

    widget_send(function (DateTimeImmutable $at) use ($r, $en, $zone, $coins, $level, $way, $garden, $beds, $gifts, $asked, $friends, $came, $board, $me, $alone, $day, $week): array {
        $now = $at->getTimestamp();
        $same = gmdate('Y-m-d', $now) === $day;
        $time = fn(int $t): string => (new DateTimeImmutable('@' . $t))->setTimezone($zone)->format('H:i');
        $do = $info = []; // what is waiting for the player, then how things are going

        $ripe = array_filter($garden, fn($g) => $g['readyAt'] <= $now);
        $n = count($ripe);
        if ($n) $do[] = ['title' => $en ? 'Garden' : 'Orto', 'sub' => crop_list($ripe, $en), 'label' => $en ? "$n ripe" : ($n === 1 ? '1 maturo' : "$n maturi"), 'tone' => 'ok'];
        elseif ($garden) $info[] = ['title' => $en ? 'Garden' : 'Orto', 'sub' => crop_list($garden, $en), 'label' => ($en ? 'At ' : 'Alle ') . $time(min(array_column($garden, 'readyAt')))];
        $n = array_sum($gifts);
        if ($n) $do[] = ['title' => $en ? 'Gifts from friends' : 'Regali degli amici', 'sub' => ($en ? 'From ' : 'Da ') . implode(', ', array_keys($gifts)), 'label' => $en ? "$n to take" : "$n da prendere", 'tone' => 'ok'];
        if ($asked) $do[] = ['title' => $en ? 'Friend requests' : 'Richieste di amicizia', 'sub' => $en ? 'To accept or decline' : 'Da accettare o rifiutare', 'label' => $en ? "$asked new" : ($asked === 1 ? '1 nuova' : "$asked nuove"), 'tone' => 'warn'];

        if ($r['status'] !== 'open') $info[] = $r['status'] === 'closed'
            ? ['title' => $en ? 'The restaurant' : 'Il ristorante', 'sub' => $en ? 'The staff have gone home' : 'Il personale è andato a casa', 'label' => $en ? 'Closed' : 'Chiuso']
            : ['title' => $en ? 'The restaurant' : 'Il ristorante', 'sub' => $en ? 'No new guests' : 'Niente nuovi clienti', 'label' => $en ? 'Paused' : 'In pausa'];
        elseif (!$alone) $do[] = ['title' => $en ? 'The restaurant' : 'Il ristorante', 'sub' => $en ? 'Something is missing to serve the guests' : 'Manca qualcosa per servire i clienti', 'label' => $en ? 'To fix' : 'Da sistemare', 'tone' => 'warn'];
        elseif ($now >= $alone) $do[] = ['title' => $en ? 'The restaurant' : 'Il ristorante', 'sub' => $en ? 'It stands still until you come back' : 'Resta fermo finché non torni', 'label' => $en ? 'Needs you' : 'Ti aspetta', 'tone' => 'warn'];
        else {
            $last = (new DateTimeImmutable('@' . $alone))->setTimezone($zone)->format('Y-m-d');
            $when = $last === $at->format('Y-m-d') ? '' : mb_strtolower(widget_when($last, $at->format('Y-m-d'))) . ($en ? ' at ' : ' alle ');
            $info[] = ['title' => $en ? 'The restaurant' : 'Il ristorante', 'sub' => $en ? 'It goes on without you until ' . $when . $time($alone) : 'Va avanti senza di te fino ' . ($when ? "a $when" : 'alle ') . $time($alone), 'label' => $en ? 'Open' : 'Aperto', 'tone' => 'ok'];
        }

        $free = $beds - count($garden);
        if ($free > 0) $do[] = ['title' => $en ? 'Empty garden beds' : 'Aiuole vuote', 'sub' => $en ? 'Grow the ingredients for your dishes' : 'Coltiva gli ingredienti dei tuoi piatti', 'label' => $en ? "$free to plant" : "$free da piantare"];
        $visit = array_filter($friends, fn($f) => !$same || !$f['seen']);
        $n = count($visit);
        if ($n) $do[] = ['title' => $en ? ($n === 1 ? '1 friend to visit' : "$n friends to visit") : ($n === 1 ? '1 amico da visitare' : "$n amici da visitare"), 'sub' => $en ? 'Coins at the first visit of the day' : 'Monete alla prima visita del giorno',
            'label' => '+' . ($n * rule('visit_base') + 5 * array_sum(array_column($visit, 'level')))];
        if ($me !== false && count($board) > 1 && week_key($now) === $week) $info[] = ['title' => $en ? 'This week’s ranking' : 'Classifica della settimana', 'sub' => $coins($board[$me]['value']),
            'label' => $en ? '#' . ($me + 1) . ' of ' . count($board) : ($me + 1) . 'º su ' . count($board)];
        if ($came && $same) $info[] = ['title' => $en ? 'Friends who came today' : 'Amici passati oggi', 'sub' => $en ? 'Each one brings you coins' : 'Ognuno ti porta monete', 'label' => $en ? ($came === 1 ? '1 visit' : "$came visits") : ($came === 1 ? '1 visita' : "$came visite")];

        return [
            'title' => mb_strimwidth($r['name'], 0, 24, '…'), 'note' => $coins($r['coins']), 'items' => [...$do, ...$info],
            'big' => ['value' => floor($way * 100) . '%', 'text' => $level < MAX_LEVEL ? ($en ? 'to level ' : 'verso il livello ') . ($level + 1) : ($en ? "level $level, the highest" : "livello $level, il massimo"), 'tone' => 'ok'],
            'progress' => floor($way * 100) / 100,
        ];
    }, $zone, $moments);
}
