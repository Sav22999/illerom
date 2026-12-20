<?php
/**
 * The admin area of Illerom (/admin/): one place for every project with accounts. The page only draws: admin.js asks
 * api.php, which answers only to the administrators of admin/credentials.php (a code by email or SavAccount, lib.php).
 * The frame, the styles and the components are those of the portal (assets/style.css, SavComponents in the Tilt style):
 * admin.css adds only what the portal does not have.
 *   Projects   accounts, new and active ones, its administrators, the state of its services; shortcuts to its own panel
 *   People     one search in the accounts of every project; disable, enable, sign out everywhere
 *   Log        what administrators did, here and in the projects that keep a log
 */

declare(strict_types=1);

require __DIR__ . '/lib.php';
require ROOT . '/include/lib.php';
$site = require ROOT . '/data/site.php';
$strings = require ROOT . '/data/strings.php';
$lang = admin_lang();
$it = $lang === 'it';
$t = $strings[$lang];

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: same-origin');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
$v = fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
$tabs = ['projects' => $it ? 'Progetti' : 'Projects', 'people' => $it ? 'Persone' : 'People', 'log' => $it ? 'Registro' : 'Log'];
?><!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto sav-style-tilt">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex, nofollow">
    <title><?= $it ? 'Amministrazione · Illerom' : 'Admin · Illerom' ?></title>
    <meta name="theme-color" content="#f4f1f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#170f1c" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="preload" href="/assets/fonts/stack-sans-notch.ttf" as="font" type="font/ttf" crossorigin>
    <script src="<?= asset('theme.js') ?>"></script>
    <link rel="stylesheet" href="<?= asset('sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= asset('style.css') ?>">
    <link rel="stylesheet" href="<?= asset('brand/credit.css') ?>">
    <link rel="stylesheet" href="<?= $v('admin.css') ?>">
    <script src="<?= asset('sav/sav.js') ?>" defer></script>
    <script src="<?= asset('app.js') ?>" defer></script>
    <script src="<?= $v('admin.js') ?>" defer></script>
</head>
<body class="sav-base page-admin">
<a class="skip" href="#main"><?= e($t['skip']) ?></a>
<header class="top">
    <div class="wrap top-in">
        <a class="brand" href="/<?= $lang ?>/" aria-label="<?= e($t['home_label']) ?>"><?= mark() ?>
            <span>illerom</span><span class="brand-admin">admin</span></a>
        <nav class="nav" id="tabs" hidden aria-label="<?= $it ? 'Sezioni dell’area admin' : 'Sections of the admin area' ?>">
            <?php foreach ($tabs as $k => $label): ?>
                <a href="#<?= $k ?>" data-tab="<?= $k ?>"><span><?= e($label) ?></span></a>
            <?php endforeach; ?>
        </nav>
        <div class="tools">
            <span class="who" id="who" hidden><span id="who-email"></span>
                <button class="out" id="signout" type="button"><?= $it ? 'Esci' : 'Sign out' ?></button></span>
            <a class="lang" href="?lang=<?= $t['other'] ?>" hreflang="<?= $t['other'] ?>" lang="<?= $t['other'] ?>"
               aria-label="<?= e($t['other_name']) ?>" title="<?= e($t['other_name']) ?>"><?= strtoupper($t['other']) ?></a>
            <button class="theme" id="theme" type="button" aria-label="<?= e($t['theme']) ?>"
                    title="<?= e($t['theme']) ?>"><?= icon('sun') . icon('moon') ?></button>
        </div>
    </div>
</header>
<main id="main" tabindex="-1">
    <noscript><section class="wrap sthead"><p class="lede"><?= $it ? 'L’area admin ha bisogno di JavaScript.' : 'The admin area needs JavaScript.' ?></p></section></noscript>
</main>
<footer class="foot">
    <div class="wrap foot-in">
        <p class="foot-who"><?= bars() ?><a class="sm-credit" href="<?= e($site['personal']) ?>"><?= e($t['foot']) ?> Saverio Morelli</a></p>
        <ul class="foot-links">
            <li><a href="/<?= $lang ?>/"><?= e($t['nav_projects']) ?></a></li>
            <li><a href="/<?= $lang ?>/status/"><?= e($t['st_title']) ?></a></li>
            <li><a href="<?= e($site['repo']) ?>"><?= e($t['foot_code']) ?></a></li>
        </ul>
    </div>
</footer>
</body>
</html>
