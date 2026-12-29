<?php
/**
 * GameKit — the page of the admin area of a game: <game>/admin.php calls gamekit_admin(__DIR__). The page is empty
 * until admin.js has asked the API who is signed in: only an administrator of the game (see admin-api.php) sees
 * anything, and every answer comes from the API, which checks it again.
 */

declare(strict_types=1);

require_once __DIR__ . '/boot.php';

function gamekit_admin(string $dir): void
{
    $kit = gamekit_config($dir);
    $name = htmlspecialchars((string)($kit['name'] ?? 'Game'), ENT_QUOTES, 'UTF-8');
    $accent = preg_match('/^#[0-9a-fA-F]{6}$/', (string)($kit['accent'] ?? '')) ? $kit['accent'] : '#2563EB';
    $it = stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0;
    $v = GK_VERSION . '.' . (@filemtime(__DIR__ . '/admin.js') ?: 1);
    header('X-Robots-Tag: noindex, nofollow');
    header('Cache-Control: no-store');
    header('Referrer-Policy: same-origin');
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: https://www.savaccount.eu; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    ?><!DOCTYPE html>
<html lang="<?= $it ? 'it' : 'en' ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="robots" content="noindex, nofollow">
    <title><?= $it ? 'Area admin' : 'Admin area' ?> · <?= $name ?></title>
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="../gamekit/admin.css?v=<?= $v ?>">
</head>
<body data-game="<?= $name ?>" data-accent="<?= $accent ?>"<?= empty($kit['chat']) ? '' : ' data-chat' ?>>
<div id="admin"><noscript><?= $it ? 'L’area admin ha bisogno di JavaScript.' : 'The admin area needs JavaScript.' ?></noscript></div>
<script src="../gamekit/admin.js?v=<?= $v ?>" defer></script>
</body>
</html>
<?php
}
