<?php
/** OpenBistro — the app, all in ../assets/app.js. API: ../api/. An invitation to the staff is this page with ?invite=<token>. */

declare(strict_types=1);

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header('X-Robots-Tag: noindex'); // what there is to find is the presentation, one folder up
// Nothing is loaded from other sites, except the sign-in buttons of Google and SavAccount and the profile picture of the latter
header("Content-Security-Policy: default-src 'self'; script-src 'self' https://www.savaccount.eu https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; frame-src 'self' https://accounts.google.com/gsi/; img-src 'self' data: https://www.savaccount.eu; font-src 'self'; connect-src 'self' https://www.savaccount.eu https://accounts.google.com/gsi/; object-src 'none'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
require dirname(__DIR__) . '/lib/version.php';
$v = static fn(string $f): string => '../' . $f . '?v=' . (@filemtime(dirname(__DIR__) . '/' . $f) ?: 1);
$it = stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? 'en'), 'it') === 0;
$invited = isset($_GET['invite']);
$title = !$invited ? 'OpenBistro' : ($it ? 'Entra nello staff · OpenBistro' : 'Join the staff · OpenBistro');
$text = $it ? 'Gestisci il tuo ristorante: tavoli, ordini, menu e conti.' : 'Run your restaurant: tables, orders, menu and bills.';
?><!doctype html>
<html lang="<?= $it ? 'it' : 'en' ?>" data-version="<?= app_version() ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $title ?></title>
    <meta name="description" content="<?= $text ?>">
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#fbf7f0" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#12201f" media="(prefers-color-scheme: dark)">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="OpenBistro">
    <meta property="og:title" content="<?= $title ?>">
    <meta property="og:description" content="<?= $text ?>">
    <meta property="og:image" content="https://www.illerom.eu/openbistro/og-image.png">
    <meta property="og:site_name" content="OpenBistro">
    <link rel="icon" href="../favicon.ico" sizes="48x48">
    <link rel="icon" href="../icons/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="../icons/apple-touch-icon.png">
    <link rel="manifest" href="../manifest.webmanifest">
    <script src="../../assets/installed.js?v=1"></script>
    <script src="<?= $v('assets/theme.js') ?>"></script>
    <link rel="stylesheet" href="<?= $v('../assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('../identity/identity.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/base.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/app.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/installed.css') ?>">
</head>
<body>
<a class="skip" href="#main"><?= $it ? 'Vai al contenuto' : 'Skip to content' ?></a>
<div id="app">
    <noscript>OpenBistro <?= $it ? 'ha bisogno di JavaScript' : 'needs JavaScript' ?>. <a href="../"><?= $it ? 'Cos’è OpenBistro' : 'About OpenBistro' ?></a></noscript>
</div>
<script defer src="<?= $v('../assets/sav/sav.js') ?>" data-flag-base="../../assets/sav/flags/1.0.0/"></script>
<script defer src="<?= $v('../identity/identity.js') ?>"></script>
<script type="module" src="<?= $v('assets/main.js') ?>"></script>
</body>
</html>
