<?php
/** Shhanta — entry point: the app, all in assets/app.js. API: api/. An invitation is this page with ?j=<code>. */

declare(strict_types=1);

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
// Nothing is loaded from other sites, except the SavAccount sign-in button and profile picture
header("Content-Security-Policy: default-src 'self'; script-src 'self' https://www.savaccount.eu; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://www.savaccount.eu; font-src 'self'; connect-src 'self' https://www.savaccount.eu; object-src 'none'; base-uri 'self'; form-action 'self' https://www.savaccount.eu; frame-ancestors 'self'");
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
$it = stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? 'it'), 'it') === 0;
$invited = isset($_GET['j']);
$title = !$invited ? 'Shhanta · Secret Santa' : ($it ? 'Ti hanno invitato a un Secret Santa 🎁' : 'You are invited to a Secret Santa 🎁');
$text = $it ? 'Secret Santa tra amici: crea un gruppo, manda il link, estrai i nomi. Ognuno vede solo a chi deve fare il regalo.'
    : 'Secret Santa between friends: create a group, send the link, draw the names. Everyone sees only who they are giving to.';
if ($invited) header('X-Robots-Tag: noindex');
?><!doctype html>
<html lang="<?= $it ? 'it' : 'en' ?>" class="sav-style-tilt">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $title ?></title>
    <meta name="description" content="<?= $text ?>">
    <meta name="theme-color" content="#0f7a50">
    <meta property="og:title" content="<?= $title ?>">
    <meta property="og:description" content="<?= $text ?>">
    <meta property="og:image" content="https://www.illerom.eu/shhanta/og-image.png">
    <link rel="icon" href="favicon.ico" sizes="48x48">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
    <link rel="manifest" href="manifest.webmanifest">
    <link rel="alternate" type="text/markdown" href="llms.txt" title="Shhanta for language models">
    <script src="../assets/installed.js?v=1"></script>
    <link rel="stylesheet" href="<?= $v('../assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('../identity/identity.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/app.css') ?>">
    <?php if (!$invited): ?><link rel="canonical" href="https://www.illerom.eu/shhanta/"><?php endif; ?>
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Illerom">
    <?php if (!$invited): ?><meta property="og:url" content="https://www.illerom.eu/shhanta/"><?php endif; ?>
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Shhanta">
    <meta property="og:locale" content="<?= $it ? 'it_IT' : 'en_US' ?>">
    <meta name="twitter:card" content="summary_large_image">
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebApplication","name":"Shhanta","url":"https://www.illerom.eu/shhanta/","description":"Secret Santa, without the slips of paper. Create a group, send the link to your friends and draw the names. Everyone finds out only who they are giving to, and not even the organiser knows the rest.","image":"https://www.illerom.eu/shhanta/og-image.png","applicationCategory":"LifestyleApplication","operatingSystem":"Web","inLanguage":["en","it"],"isAccessibleForFree":true,"offers":{"@type":"Offer","price":"0","priceCurrency":"EUR"},"author":{"@type":"Person","name":"Saverio Morelli","url":"https://www.saveriomorelli.com/"},"isPartOf":{"@type":"WebSite","name":"Illerom","url":"https://www.illerom.eu/"},"sameAs":["https://github.com/Sav22999/illerom/tree/main/shhanta"]}</script>
</head>
<body>
<a class="skip" href="#main"><?= $it ? 'Vai al contenuto' : 'Skip to content' ?></a>
<div id="app">
    <noscript>Shhanta <?= $it ? 'ha bisogno di JavaScript' : 'needs JavaScript' ?>. <a href="privacy.html">Privacy</a> · <a href="terms.html"><?= $it ? 'Termini' : 'Terms' ?></a></noscript>
</div>
<script defer src="<?= $v('../assets/sav/sav.js') ?>" data-flag-base="../assets/sav/flags/1.0.0/"></script>
<script defer src="<?= $v('../identity/identity.js') ?>"></script>
<script type="module" src="<?= $v('assets/main.js') ?>"></script>
</body>
</html>
