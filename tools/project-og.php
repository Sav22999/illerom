<?php
/**
 * The picture of a shared link (1200 × 630) of a project that has none of its own: its icon on two leaning tiles in its
 * colour, its name and its address. No words to translate, so one picture serves every language of the app.
 *   php tools/project-og.php <slug> > page.html     (tools/project-og.sh renders it into <slug>/og-image.png)
 */
declare(strict_types=1);

define('ROOT', dirname(__DIR__));
require ROOT . '/include/lib.php';
$projects = require ROOT . '/data/projects.php';

$s = $argv[1] ?? '';
$p = $projects[$s] ?? exit("unknown project: $s\n");
$f = fn(string $path): string => 'file://' . ROOT . '/' . $path;
$accent = $p['accent'] ?? '#8a2762';
$icon = '';
foreach (["$s/icons/icon-512.png", "$s/assets/icons/icon-512.png", "assets/projects/$s.png"] as $c) {
    if (is_file(ROOT . "/$c")) {
        $icon = $c;
        break;
    }
}
?><!doctype html>
<html lang="en">
<meta charset="utf-8">
<style>
    @font-face { font-family: Notch; src: url(<?= $f('assets/fonts/stack-sans-notch.ttf') ?>); font-weight: 200 700; }
    @font-face { font-family: Inter; src: url(<?= $f('assets/fonts/inter-latin-wght-normal.woff2') ?>); font-weight: 100 900; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 1200px; height: 630px; overflow: hidden; position: relative; font-family: Inter, sans-serif; -webkit-font-smoothing: antialiased;
        --a: <?= $accent ?>; background: radial-gradient(ellipse 70% 90% at 22% 50%, color-mix(in oklab, var(--a) 22%, transparent), transparent 70%), color-mix(in oklab, var(--a) 7%, #fbfaf8);
        color: color-mix(in oklab, var(--a) 30%, #1d1420); }
    .tiles { position: absolute; left: 120px; top: 135px; width: 360px; height: 360px; }
    .tiles::before { content: ""; position: absolute; inset: -6px; border-radius: 72px; background: color-mix(in oklab, var(--a) 45%, #fff); rotate: 9deg; }
    .tiles img { position: absolute; inset: 0; width: 360px; height: 360px; rotate: -5deg; filter: drop-shadow(0 28px 30px rgb(0 0 0 / .28)); }
    .name { position: absolute; left: 560px; right: 80px; top: 200px; font: 700 112px/1 Notch, sans-serif; letter-spacing: -.01em; }
    .name .sav { font-weight: 300; }
    .url { position: absolute; left: 564px; top: 350px; display: flex; align-items: center; gap: 14px; font-size: 34px; font-weight: 600; opacity: .8; }
    .url i { width: 16px; height: 16px; background: var(--a); rotate: -9deg; }
    .by { position: absolute; right: 80px; bottom: 50px; display: flex; align-items: center; gap: 12px; font-size: 22px; font-weight: 650; opacity: .75; }
    .by svg { width: 44px; height: 44px; }
    .mk-back { fill: #84d3ea; } .mk-tile { fill: #ffd94f; } .mk-bars { fill: #7d2359; } .mk-back, .mk-tile { transform-origin: 32px 32px; }
</style>
<body>
<div class="tiles"><img src="<?= $f($icon) ?>" alt=""></div>
<p class="name"><?= pname($p['name']) ?></p>
<p class="url"><i></i>illerom.eu/<?= e($s) ?></p>
<p class="by"><?= mark() ?>Illerom</p>
</body>
</html>
