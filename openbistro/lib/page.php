<?php
/** OpenBistro — the frame of the pages of text beside the presentation: help.php, changelog.php, developers.php, logos.php. */

declare(strict_types=1);

require_once __DIR__ . '/site.php';
require_once __DIR__ . '/version.php';
require_once __DIR__ . '/icons.php';

function page_language(): string
{
    $l = $_GET['lang'] ?? '';
    return is_string($l) && isset(SITE[$l]) ? $l : (stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0 ? 'it' : 'en');
}

/** $langs: the languages the page exists in. $file: its name, with its question mark if it has one. $data: what search engines are told. */
function page_open(string $lang, string $file, string $title, string $description, array $langs = ['en', 'it'], array $data = []): void
{
    $t = site_texts($lang);
    $e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES);
    $v = static fn(string $f): string => $f . '?v=' . (@filemtime(dirname(__DIR__) . '/' . $f) ?: 1);
    $q = $lang === 'it' ? '?lang=it' : '';
    $in = (str_contains($file, '?') ? '&amp;' : '?') . 'lang='; // the same page in a language
    $own = strstr($file, '?') !== false ? strstr($file, '?') . '&amp;' : '?';
    $name = ['help' => $t['help'], 'changelog' => $lang === 'it' ? 'Novità' : 'What’s new', 'developers' => $t['developers'], 'logos' => $t['logos']][strtok($file, '.')] ?? 'OpenBistro'; // in the bar of the installed app
    $url = SITE_URL . $file . ($lang === 'it' ? $in . 'it' : '');
    header('Vary: Accept-Language', false);
    header('Content-Language: ' . $lang);
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('X-Frame-Options: SAMEORIGIN');
    header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
    ?><!doctype html>
<html lang="<?= $lang ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $e($title) ?></title>
    <meta name="description" content="<?= $e($description) ?>">
    <meta name="theme-color" content="#fbf7f0" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#12201f" media="(prefers-color-scheme: dark)">
    <link rel="canonical" href="<?= $url ?>">
<?php if (count($langs) > 1): ?>    <link rel="alternate" hreflang="en" href="<?= SITE_URL . $file ?>">
    <link rel="alternate" hreflang="it" href="<?= SITE_URL . $file . $in ?>it">
    <link rel="alternate" hreflang="x-default" href="<?= SITE_URL . $file ?>">
<?php endif; ?>
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="OpenBistro">
    <meta property="og:url" content="<?= $url ?>">
    <meta property="og:title" content="<?= $e($title) ?>">
    <meta property="og:description" content="<?= $e($description) ?>">
    <meta property="og:image" content="<?= SITE_URL . ($lang === 'it' ? 'og-image-it.png' : 'og-image.png') ?>">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="favicon.ico" sizes="48x48">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
    <script src="<?= $v('../assets/installed.js') ?>"></script>
    <script src="<?= $v('assets/theme.js') ?>"></script>
    <link rel="stylesheet" href="<?= $v('../assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/base.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/site.css') ?>">
<?php if ($data): ?>    <script type="application/ld+json"><?= json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
<?php endif; ?></head>
<body>
<script src="<?= $v('assets/inapp.js') ?>" data-<?= $lang ?>="<?= $e($name) ?>"></script>
<a class="skip" href="#main"><?= $t['skip'] ?></a>
<header class="head">
    <div class="in">
        <a class="brand" href="./<?= $q ?>" aria-label="OpenBistro"><img src="icons/icon.svg" width="40" height="40" alt=""><span class="wordmark"><i>Open</i><b>Bistro</b></span></a>
        <div class="tools"><?php if (count($langs) > 1): ?><nav class="langs" aria-label="<?= $t['language'] ?>"><a href="<?= $own ?>lang=en" hreflang="en" lang="en"<?= $lang === 'en' ? ' aria-current="true"' : '' ?>>English</a><a href="<?= $own ?>lang=it" hreflang="it" lang="it"<?= $lang === 'it' ? ' aria-current="true"' : '' ?>>Italiano</a></nav><?php endif; ?><span data-theme="<?= $t['theme'] ?>"></span></div>
    </div>
</header>
<main id="main" class="text">
<?php
}

function page_close(string $lang): void
{
    $t = site_texts($lang);
    $legal = $lang === 'en' ? '#en' : '';
    $q = $lang === 'it' ? '?lang=it' : '';
    $v = static fn(string $f): string => $f . '?v=' . (@filemtime(dirname(__DIR__) . '/' . $f) ?: 1);
    ?>
</main>
<footer class="foot" aria-label="<?= $t['foot'] ?>"><div class="in">
    <a class="credit" href="https://www.saveriomorelli.com/" title="saveriomorelli.com"><img class="on-light" src="../assets/brand/saveriomorelli-credit-<?= $lang ?>.svg" width="152" height="37" alt="<?= $t['by'] ?>" loading="lazy"><img class="on-dark" src="../assets/brand/saveriomorelli-credit-<?= $lang ?>-dark.svg" width="152" height="37" alt="<?= $t['by'] ?>" loading="lazy"></a>
    <nav class="foot-links"><a href="./<?= $q ?>">OpenBistro</a><a href="help.php<?= $q ?>"><?= $t['help'] ?></a><a href="changelog.php<?= $q ?>">v<?= app_version() ?></a><a href="developers.php"><?= $t['developers'] ?></a><a href="privacy.html<?= $legal ?>"><?= $t['privacy'] ?></a><a href="terms.html<?= $legal ?>"><?= $t['terms'] ?></a><a href="logos.php<?= $q ?>"><?= $t['logos'] ?></a><a href="<?= SOURCE_URL ?>">GitHub</a></nav>
</div></footer>
<script defer src="<?= $v('../assets/sav/sav.js') ?>" data-flag-base="../assets/sav/flags/1.0.0/"></script>
<script type="module" src="<?= $v('assets/site.js') ?>"></script>
</body>
</html>
<?php
}
