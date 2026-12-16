<?php
/**
 * The pictures of a shared link (1200 × 630), one per language: php tools/og.php <it|en> > page.html
 * tools/og.sh renders them with Chrome into assets/brand/og-<lang>.png.
 * The numbers come from data/projects.php, so a new project changes the picture the next time it is drawn.
 */
declare(strict_types=1);

define('ROOT', dirname(__DIR__));
require ROOT . '/include/lib.php';
$projects = require ROOT . '/data/projects.php';
$strings = require ROOT . '/data/strings.php';

$lang = $argv[1] ?? 'it';
$it = $lang === 'it';
$t = $strings[$lang];
$f = fn(string $p): string => 'file://' . ROOT . '/' . $p;

$games = count(array_filter($projects, fn($p) => $p['cat'] === 'games'));
$android = count(array_filter($projects, fn($p) => $p['play'] !== ''));

$fonts = '@font-face{font-family:Notch;src:url(' . $f('assets/fonts/stack-sans-notch.ttf') . ');font-weight:200 700}'
    . '@font-face{font-family:Inter;src:url(' . $f('assets/fonts/inter-latin-wght-normal.woff2') . ');font-weight:100 900}'
    . '@font-face{font-family:Inter;src:url(' . $f('assets/fonts/inter-latin-ext-wght-normal.woff2') . ');font-weight:100 900;unicode-range:U+0100-024F}';
?><!doctype html>
<html lang="<?= $lang ?>">
<meta charset="utf-8">
<style>
    <?= $fonts ?>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 1200px; height: 630px; overflow: hidden; position: relative; font-family: Inter, sans-serif; -webkit-font-smoothing: antialiased; }
    ul { list-style: none; }
    body { background: #f4f1f7; color: #2a1430; }
    /* only the name on its notes, as in the opening of the site, and the numbers on four little notes */
    .plate { position: absolute; left: 120px; top: 58px; width: 960px; height: 318px; isolation: isolate; }
    .plate::before, .plate::after { content: ""; position: absolute; inset: 0; z-index: -1; }
    .plate::before { background: #ffd94f; rotate: -2.2deg; box-shadow: 0 22px 44px -24px rgb(42 20 48 / .5); }
    .plate::after { background: #84d3ea; rotate: 2.2deg; z-index: -2; }
    .plate svg { position: absolute; left: 100px; top: 72px; width: 760px; }
    .bar { fill: #7d2359; }
    .stats { position: absolute; left: 120px; right: 120px; top: 432px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; }
    .stats li { position: relative; isolation: isolate; display: flex; align-items: baseline; gap: 12px; padding: 20px 22px; }
    .stats li::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--c); rotate: var(--r); box-shadow: 0 14px 26px -18px rgb(42 20 48 / .55); }
    .stats b { font: 700 52px/1 Notch, sans-serif; }
    .stats span { font-size: 19px; font-weight: 650; line-height: 1.2; }
    .url { position: absolute; right: 122px; bottom: 30px; display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 650; }
    .url i { width: 12px; height: 12px; background: #7d2359; rotate: -9deg; }
</style>
<body>
<div class="plate"><?= wordmark() ?></div>
<?php $colors = [['#ffd94f', '-1.6deg'], ['#84d3ea', '1.3deg'], ['#b4dd86', '-1.1deg'], ['#f0a9d0', '1.7deg']]; ?>
<ul class="stats">
    <?php foreach ([[count($projects), $t['stat_projects']], [$games, $t['stat_games']], [$android, $t['stat_android']], [0, $t['stat_ads']]] as $i => [$n, $label]): ?>
        <li style="--c:<?= $colors[$i][0] ?>;--r:<?= $colors[$i][1] ?>"><b><?= $n ?></b><span><?= e($label) ?></span></li>
    <?php endforeach; ?>
</ul>
<p class="url"><i></i>illerom.eu</p>
</body>
</html>
