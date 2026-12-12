<?php
/**
 * SavOffice — the guide in the admin portal (/savoffice/admin/help/): every article of the guide (savoffice/help/), its
 * changes and its history, new articles, the pictures the articles ask for, and what readers wrote under the stars.
 * For the administrators of the guide (the master_emails of SavSchedules, help/lib.php help_user()); the page only draws,
 * help.js asks /savoffice/help/api/, which answers only to them. It passes the maintenance gate, like its API.
 */
declare(strict_types=1);

$lang = in_array($_GET['lang'] ?? '', ['it', 'en'], true) ? $_GET['lang'] : '';
if ($lang === '') foreach (explode(',', strtolower((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''))) as $l) {
    $l = substr(trim($l), 0, 2);
    if ($l === 'it' || $l === 'en') { $lang = $l; break; }
}
if ($lang === '') $lang = 'en';
$it = $lang === 'it';

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: same-origin');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://savcomponents.com https://www.savcomponents.com blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");

$root = dirname(__DIR__, 3);
$v = fn(string $path): string => $path . '?v=' . @filemtime($root . $path);
?><!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $it ? 'Guida · Amministrazione di SavOffice' : 'Help · SavOffice admin' ?></title>
    <meta name="robots" content="noindex, nofollow">
    <meta name="theme-color" content="#f4f1f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#170f1c" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/savoffice/icons/favicon.svg" type="image/svg+xml">
    <script src="<?= $v('/assets/theme.js') ?>"></script>
    <link rel="stylesheet" href="<?= $v('/assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('/savoffice/admin/admin.css') ?>">
    <link rel="stylesheet" href="<?= $v('/savoffice/help/help.css') ?>">
    <link rel="stylesheet" href="<?= $v('/savoffice/admin/help/help.css') ?>">
    <script src="<?= $v('/assets/sav/sav.js') ?>" defer></script>
    <script type="module" src="<?= $v('/savoffice/admin/help/help.js') ?>"></script>
</head>
<body class="sav-base">
<sav-header class="atop" sticky label="<?= $it ? 'Amministrazione' : 'Admin' ?>">
    <a slot="logo" class="brand" href="/savoffice/<?= $it ? '?lang=it' : '' ?>"><img src="/savoffice/icons/favicon.svg" alt="" width="28" height="28"><span class="bname"><span class="sav">Sav</span><b>Office</b></span><span class="crumb"><?= $it ? 'Amministrazione' : 'Admin' ?></span></a>
    <a href="/savoffice/admin/<?= $it ? '?lang=it' : '' ?>"><?= $it ? 'Backup' : 'Backups' ?></a>
    <a href="/savoffice/admin/help/<?= $it ? '?lang=it' : '' ?>" aria-current="page"><?= $it ? 'Guida' : 'Help' ?></a>
    <nav slot="actions" class="alang" aria-label="<?= $it ? 'Lingua' : 'Language' ?>"><a href="?lang=it" hreflang="it"<?= $it ? ' aria-current="true"' : '' ?>>IT</a><a href="?lang=en" hreflang="en"<?= $it ? '' : ' aria-current="true"' ?>>EN</a></nav>
    <span slot="actions" id="who" class="who"></span>
</sav-header>
<main id="main" class="awrap hadm" data-api="/savoffice/help/api/">
    <script type="application/json" id="help-registry"><?php require_once $root . '/savoffice/help/lib.php'; echo json_encode(help_registry(), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG); ?></script>
    <div id="app" aria-live="polite"><sav-spinner></sav-spinner></div>
</main>
<sav-toast-stack></sav-toast-stack>
</body>
</html>
