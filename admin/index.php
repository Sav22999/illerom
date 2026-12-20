<?php
/**
 * The admin area of Illerom (/admin/): one place for every project with accounts. The page only draws: admin.js asks
 * api.php, which answers only to the administrators of admin/credentials.php (a code by email, see lib.php).
 *   Projects   accounts, new and active ones, its administrators, the state of its services; shortcuts to its own panel
 *   People     one search in the accounts of every project; disable, enable, sign out everywhere
 *   Log        what administrators did, here and in the projects that keep a log
 */

declare(strict_types=1);

require __DIR__ . '/lib.php';
require ROOT . '/include/lib.php';
$lang = admin_lang();
$it = $lang === 'it';

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: same-origin');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
$v = fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
?><!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto sav-style-tilt">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex, nofollow">
    <title><?= $it ? 'Amministrazione · Illerom' : 'Admin · Illerom' ?></title>
    <meta name="theme-color" content="#f4f1f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#170f1c" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/favicon.ico" sizes="48x48">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="<?= asset('sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('admin.css') ?>">
    <script src="<?= asset('sav/sav.js') ?>" defer></script>
    <script src="<?= $v('admin.js') ?>" defer></script>
</head>
<body class="sav-base">
<header class="top">
    <a class="brand" href="/<?= $lang ?>/"><?= mark() ?><span>illerom</span><b><?= $it ? 'admin' : 'admin' ?></b></a>
    <nav class="tabs" id="tabs" hidden aria-label="<?= $it ? 'Sezioni' : 'Sections' ?>">
        <a href="#projects" data-tab="projects"><?= $it ? 'Progetti' : 'Projects' ?></a>
        <a href="#people" data-tab="people"><?= $it ? 'Persone' : 'People' ?></a>
        <a href="#log" data-tab="log"><?= $it ? 'Registro' : 'Log' ?></a>
    </nav>
    <div class="who" id="who" hidden>
        <span id="who-email"></span>
        <sav-button id="signout" size="sm" appearance="outline"><?= $it ? 'Esci' : 'Sign out' ?></sav-button>
    </div>
    <a class="lang" href="?lang=<?= $it ? 'en' : 'it' ?>" hreflang="<?= $it ? 'en' : 'it' ?>"><?= $it ? 'EN' : 'IT' ?></a>
</header>
<main id="main" tabindex="-1">
    <noscript><p class="empty"><?= $it ? 'L’area admin ha bisogno di JavaScript.' : 'The admin area needs JavaScript.' ?></p></noscript>
</main>
</body>
</html>
