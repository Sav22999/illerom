<?php
/**
 * OpenBistro — the public screen of the orders: screen/<code>. The numbers being prepared and those ready to collect, for a
 * television, a tablet or the phone of who waits. Only numbers: nothing about who ordered, or what.
 * Televisions have old browsers: the page is complete as it arrives, and assets/screen.js is written for them.
 */

declare(strict_types=1);

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/public.php';

const SCREEN_TEXTS = [
    'en' => ['title' => 'Orders', 'desc' => 'The orders being prepared and those ready to collect.', 'preparing' => 'Preparing', 'ready' => 'Now serving', 'ready_t' => 'Collect your order', 'none' => 'Nothing at the moment', 'none_ready' => 'Your number will appear here', 'more' => 'and {n} more', 'lost' => 'No connection: the numbers may be out of date', 'off' => 'The screen is off',
        'sound' => 'Sound when an order is ready', 'theme' => 'Light or dark', 'full' => 'Full screen'],
    'it' => ['title' => 'Ordini', 'desc' => 'Gli ordini in preparazione e quelli pronti da ritirare.', 'preparing' => 'In preparazione', 'ready' => 'Stiamo servendo', 'ready_t' => 'Ritira il tuo ordine', 'none' => 'Niente al momento', 'none_ready' => 'Il tuo numero comparirà qui', 'more' => 'e altri {n}', 'lost' => 'Connessione assente: i numeri potrebbero non essere aggiornati', 'off' => 'Lo schermo è spento',
        'sound' => 'Suono quando un ordine è pronto', 'theme' => 'Chiaro o scuro', 'full' => 'Schermo intero'],
];

$code = page_path('screen');
$up = str_repeat('../', 1 + substr_count($code, '/'));
$v = screen_venue($code);
if (!$v) page_missing($up);

// everybody in the room reads the same screen: it speaks the languages of the menu, not the one of the browser
$want = $_GET['lang'] ?? '';
$langs = is_string($want) && isset(SCREEN_TEXTS[$want]) ? [$want] : (array_values(array_intersect(array_unique([$v['lang'], $v['lang2']]), LANGS)) ?: ['en']);
$lang = $langs[0];
$x = SCREEN_TEXTS[$lang];
$second = isset($langs[1]) ? SCREEN_TEXTS[$langs[1]] : null;
$now = on_screen($v);
$also = fn(string $k) => $second ? ' <small lang="' . $langs[1] . '">' . $second[$k] . '</small>' : '';
$list = fn(array $codes) => implode('', array_map(fn($c) => '<li>' . $c . '</li>', $codes));
page_top($lang, PUBLIC_TEXTS[$lang], ['title' => $x['title'] . ' · ' . $v['name'], 'description' => $x['desc'], 'up' => $up, 'theme' => 'openbistro-screen-theme',
    'extra' => '<link rel="stylesheet" href="' . asset('assets/screen.css', $up) . '"><noscript><meta http-equiv="refresh" content="6"></noscript>']);
?>
<div class="screen" data-screen="<?= e(json_encode(['code' => $code, 'api' => $up . 'api/index.php', 'rev' => (string)$v['rev'], 'zone' => $v['timezone'], 'locale' => $lang === 'it' ? 'it-IT' : 'en-GB', 'more' => $x['more'], 'lost' => $x['lost'], 'off' => $x['off']] + $now, JSON_UNESCAPED_UNICODE)) ?>">
    <header class="s-top">
        <h1><?= e($v['name']) ?></h1>
        <div class="s-tools" hidden>
            <button type="button" data-do="sound" aria-pressed="false" aria-label="<?= $x['sound'] ?>" title="<?= $x['sound'] ?>"><span class="no"><?= icon_svg('volume-off') ?></span><span class="yes"><?= icon_svg('volume-2') ?></span></button>
            <button type="button" data-do="theme" aria-label="<?= $x['theme'] ?>" title="<?= $x['theme'] ?>"><?= icon_svg('sun-moon') ?></button>
            <button type="button" data-do="full" aria-label="<?= $x['full'] ?>" title="<?= $x['full'] ?>"><?= icon_svg('maximize') ?></button>
        </div>
        <time class="s-clock"><?= venue_now($v)->format('H:i') ?></time>
    </header>
    <main class="s-cols">
        <section class="s-col ready" aria-labelledby="s-ready">
            <h2 id="s-ready"><?= $x['ready'] . $also('ready') ?></h2>
            <p class="s-sub"><?= $x['ready_t'] . $also('ready_t') ?></p>
            <div class="s-room"><ul data-list="ready" aria-live="polite"><?= $list($now['ready']) ?></ul><p class="s-none"<?= $now['ready'] ? ' hidden' : '' ?>><?= $x['none_ready'] ?></p></div>
        </section>
        <section class="s-col" aria-labelledby="s-preparing">
            <h2 id="s-preparing"><?= $x['preparing'] . $also('preparing') ?></h2>
            <div class="s-room"><ul data-list="preparing"><?= $list($now['preparing']) ?></ul><p class="s-none"<?= $now['preparing'] ? ' hidden' : '' ?>><?= $x['none'] ?></p></div>
        </section>
    </main>
    <p class="s-lost" role="status" hidden></p>
</div>
<script defer src="<?= asset('assets/screen.js', $up) ?>"></script>
</body></html>
