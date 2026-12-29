<?php
/**
 * FoodTrack — the widgets, of the active household (../../widgets/widget.php). The first: what expires, the nearest first, then
 * what has already expired. The others: the spaces of the home, what is to buy, the meals of the week, the shortcuts.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/widgets/widget.php';

const WIDGET_AHEAD = 14; // days
const WIDGET_UNITS = ['pz' => 'pcs', 'conf' => 'pack', 'cucchiai' => 'tbsp', 'cucchiaini' => 'tsp', 'q.b.' => 'to taste']; // UNIT_EN of assets/ui.js

function send_widget(array $u): void
{
    $notice = max(1, min(30, (int)($_GET['notice'] ?? 3))); // the days of the alert, chosen on the device
    $kinds = ['' => 'widget_expiring', 'spaces' => 'widget_spaces', 'shopping' => 'widget_shopping', 'meals' => 'widget_meals', 'actions' => 'widget_actions'];
    ($kinds[(string)($_GET['kind'] ?? '')] ?? fail(tr('Invalid request.')))(active_household($u), $notice, widget_zone());
}

function widget_rows(string $sql, array $with): array
{
    $st = db()->prepare($sql);
    $st->execute($with);
    return $st->fetchAll();
}

/** The name of a food: when nobody renamed it, the one of the catalogue in the language of the app (as itemName in app.js). */
function widget_food(array $r): string
{
    return $r['name'] === $r['base'] ? loc($r, 'name', $r['name']) : $r['name'];
}

/** Each space with how much there is in it, first the ones with something to look at. */
function widget_spaces(int $home, int $notice, DateTimeZone $zone): void
{
    $spaces = widget_rows('SELECT id, name, icon FROM ' . t('spaces') . ' WHERE household_id = ? ORDER BY sort, id', [$home]);
    $items = widget_rows('SELECT space_id, expiry_date FROM ' . t('items') . ' WHERE household_id = ?', [$home]);
    widget_send(function (DateTimeImmutable $at) use ($spaces, $items, $notice): array {
        $today = $at->format('Y-m-d');
        $rows = array_map(function ($s) use ($items, $today, $notice) {
            $mine = array_filter($items, fn($i) => $i['space_id'] === $s['id']);
            $left = array_map(fn($i) => widget_days($today, $i['expiry_date']), array_filter($mine, fn($i) => $i['expiry_date'] !== null));
            $gone = count(array_filter($left, fn($d) => $d < 0));
            $soon = count(array_filter($left, fn($d) => $d >= 0 && $d <= $notice));
            $n = count($mine);
            return ['title' => $s['name'], 'icon' => $s['icon'], 'go' => '#/space/' . $s['id'], 'sub' => $n === 1 ? tr('1 product') : ($n ? tr('{n} products', ['n' => $n]) : tr('Empty')),
                'label' => $gone ? ($gone === 1 ? tr('1 expired') : tr('{n} expired', ['n' => $gone])) : ($soon ? tr('{n} expiring', ['n' => $soon]) : ''), 'tone' => $gone ? 'danger' : ($soon ? 'warn' : '')];
        }, $spaces);
        $rank = ['danger' => 0, 'warn' => 1, '' => 2];
        usort($rows, fn($a, $b) => $rank[$a['tone']] <=> $rank[$b['tone']]);
        return ['title' => tr('Home spaces'), 'go' => '#/spaces', 'empty' => tr('Create the first space in the app: fridge, pantry…'), 'items' => $rows];
    }, $zone);
}

/** What is not in the cart yet, from every list. */
function widget_shopping(int $home, int $notice, DateTimeZone $zone): void
{
    $rows = widget_rows('SELECT i.name, i.quantity, i.unit, i.list_id, l.name AS list, p.name AS base, p.i18n FROM ' . t('list_items') . ' i JOIN ' . t('lists') . ' l ON l.id = i.list_id LEFT JOIN ' . t('products') . ' p ON p.id = i.product_id WHERE l.household_id = ? AND i.in_cart = 0 ORDER BY l.updated_at DESC, l.id, i.id', [$home]);
    $lists = array_unique(array_column($rows, 'list_id'));
    widget_send(fn() => [
        'title' => tr('Shopping'), 'go' => count($lists) === 1 ? '#/list/' . $rows[0]['list_id'] : '#/lists', 'empty' => tr('Nothing to buy.'),
        'big' => $rows ? ['value' => (string)count($rows), 'text' => tr('to buy'), 'tone' => ''] : null, 'note' => $rows ? tr('{n} to buy', ['n' => count($rows)]) : '',
        'items' => array_map(fn($r) => ['title' => widget_food($r), 'sub' => $r['list'], 'go' => '#/list/' . $r['list_id'],
            'label' => $r['quantity'] === null ? '' : rtrim(rtrim(number_format((float)$r['quantity'], 3, lang() === 'it' ? ',' : '.', ''), '0'), ',.') . ' ' . (lang() === 'it' ? $r['unit'] : (WIDGET_UNITS[$r['unit']] ?? $r['unit']))], $rows),
    ], $zone);
}

function widget_meals(int $home, int $notice, DateTimeZone $zone): void
{
    $slots = ['colazione' => 'Breakfast', 'pranzo' => 'Lunch', 'merenda' => 'Snack', 'cena' => 'Dinner'];
    $now = new DateTimeImmutable('now', $zone);
    $rows = widget_rows('SELECT p.plan_date, p.slot, p.title, p.recipe_id, r.name AS recipe, r.i18n FROM ' . t('meal_plan') . ' p LEFT JOIN ' . t('recipes') . ' r ON r.id = p.recipe_id WHERE p.household_id = ? AND p.plan_date BETWEEN ? AND ? ORDER BY p.plan_date, FIELD(p.slot, \'colazione\', \'pranzo\', \'merenda\', \'cena\'), p.id',
        [$home, $now->format('Y-m-d'), $now->modify('+' . 2 * WIDGET_DAYS . ' days')->format('Y-m-d')]);
    widget_send(function (DateTimeImmutable $at) use ($rows, $slots): array {
        $today = $at->format('Y-m-d');
        return [
            'title' => tr('Meals'), 'go' => '#/plan', 'empty' => tr('No meal planned: choose one for tonight.'),
            'items' => array_map(fn($r) => ['title' => $r['recipe'] === null ? $r['title'] : loc($r, 'name', $r['recipe']), 'sub' => tr($slots[$r['slot']]), 'label' => widget_when($r['plan_date'], $today), 'tone' => $r['plan_date'] === $today ? 'ok' : '',
                'go' => $r['recipe_id'] ? '#/recipe/' . $r['recipe_id'] : '#/plan'], array_filter($rows, fn($r) => $r['plan_date'] >= $today)),
        ];
    }, $zone);
}

/** The smallest widget has room for the first only. */
function widget_actions(int $home, int $notice, DateTimeZone $zone): void
{
    widget_send(fn() => ['title' => 'FoodTrack', 'go' => '#/scan', 'items' => [
        ['title' => tr('Scan'), 'icon' => 'scan', 'go' => '#/scan'], ['title' => tr('Add'), 'icon' => 'add', 'go' => '#/add'],
        ['title' => tr('Shopping'), 'icon' => 'list', 'go' => '#/lists'], ['title' => tr('Recipes'), 'icon' => 'restaurant', 'go' => '#/recipes'],
        ['title' => tr('Search'), 'icon' => 'search', 'go' => '#/search'], ['title' => tr('Plan'), 'icon' => 'calendar', 'go' => '#/plan'],
    ]], $zone, [], 365, 24 * 60);
}

function widget_expiring(int $home, int $notice, DateTimeZone $zone): void
{
    $rows = widget_rows('SELECT i.name, i.expiry_date, i.space_id, s.name AS space, p.name AS base, p.i18n FROM ' . t('items') . ' i JOIN ' . t('spaces') . ' s ON s.id = i.space_id LEFT JOIN ' . t('products') . ' p ON p.id = i.product_id WHERE i.household_id = ? AND i.expiry_date IS NOT NULL AND i.expiry_date <= ? ORDER BY i.expiry_date, i.name',
        [$home, (new DateTimeImmutable('now', $zone))->modify('+' . (WIDGET_DAYS + max($notice, WIDGET_AHEAD)) . ' days')->format('Y-m-d')]);
    widget_send(function (DateTimeImmutable $at) use ($rows, $notice): array {
        $today = $at->format('Y-m-d');
        $soon = array_filter($rows, fn($r) => $r['expiry_date'] >= $today && widget_days($today, $r['expiry_date']) <= max($notice, WIDGET_AHEAD));
        $gone = array_reverse(array_filter($rows, fn($r) => $r['expiry_date'] < $today));
        $n = count($gone);
        return [
            'title' => tr('Expiring soon'), 'go' => '#/spaces', 'empty' => tr('Nothing is about to expire.'),
            'note' => $n ? ($n === 1 ? tr('1 expired') : tr('{n} expired', ['n' => $n])) : '', 'tone' => $n ? 'danger' : '',
            'items' => array_map(fn($r) => [
                'title' => widget_food($r), 'sub' => $r['space'], 'go' => '#/space/' . $r['space_id'], 'label' => widget_when($r['expiry_date'], $today),
                'tone' => $r['expiry_date'] < $today ? 'danger' : (widget_days($today, $r['expiry_date']) <= $notice ? 'warn' : ''),
            ], [...$soon, ...$gone]),
        ];
    }, $zone);
}
