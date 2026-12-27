<?php
/**
 * OpenBistro — the presentation: what it does, what it costs, the questions. The app is in app/.
 * The language is the one of the browser, English when it is not Italian; ?lang=en and ?lang=it choose it. Texts: lib/site.php.
 */

declare(strict_types=1);

require __DIR__ . '/lib/site.php';
require __DIR__ . '/lib/version.php';

$chosen = $_GET['lang'] ?? '';
$lang = is_string($chosen) && isset(SITE[$chosen]) ? $chosen : (stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0 ? 'it' : 'en');
$t = site_texts($lang);
$url = SITE_URL . ($lang === 'it' ? '?lang=it' : '');
$other = $lang === 'it' ? 'en' : 'it';
$cta = PREPARING ? SOURCE_URL : 'app/';
$end = PREPARING ? 'https://www.saveriomorelli.com/contact-me/' : 'app/';
$legal = $lang === 'en' ? '#en' : '';

header('Vary: Accept-Language');
header('Content-Language: ' . $lang);
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");

$e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES);
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
// The icons are drawn here, from the file of the app: the page needs no script to show them
preg_match_all("/^  '([a-z-]+)': '(.+)',$/m", (string)file_get_contents(__DIR__ . '/assets/icons.js'), $m);
$icons = array_combine($m[1], $m[2]);
$icon = static fn(string $n): string => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $icons[$n] . '</svg>';
$tile = static fn(array $x, string $c = ''): string => '<span class="tile c' . $x[1] . $c . '" aria-hidden="true">' . $icon($x[0]) . '</span>';
?><!doctype html>
<html lang="<?= $lang ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $e($t['title']) ?></title>
    <meta name="description" content="<?= $e($t['description']) ?>">
    <meta name="theme-color" content="#fbf7f0" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#12201f" media="(prefers-color-scheme: dark)">
    <link rel="canonical" href="<?= $url ?>">
    <link rel="alternate" hreflang="en" href="<?= SITE_URL ?>">
    <link rel="alternate" hreflang="it" href="<?= SITE_URL ?>?lang=it">
    <link rel="alternate" hreflang="x-default" href="<?= SITE_URL ?>">
    <link rel="alternate" type="text/markdown" href="llms.txt" title="OpenBistro for language models">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="OpenBistro">
    <meta property="og:url" content="<?= $url ?>">
    <meta property="og:title" content="<?= $e($t['title']) ?>">
    <meta property="og:description" content="<?= $e($t['description']) ?>">
    <meta property="og:image" content="<?= SITE_URL . ($lang === 'it' ? 'og-image-it.png' : 'og-image.png') ?>">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="OpenBistro: <?= $e($t['h1']) ?>">
    <meta property="og:locale" content="<?= $lang === 'it' ? 'it_IT' : 'en_GB' ?>">
    <meta property="og:locale:alternate" content="<?= $lang === 'it' ? 'en_GB' : 'it_IT' ?>">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="favicon.ico" sizes="48x48">
    <link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<?php if (!PREPARING): ?>    <link rel="manifest" href="manifest.webmanifest">
<?php endif; ?>    <script src="<?= $v('assets/theme.js') ?>"></script>
    <link rel="preload" href="assets/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="<?= $v('../assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/base.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/site.css') ?>">
    <script type="application/ld+json"><?= json_encode(site_data($lang, $t), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
</head>
<body>
<a class="skip" href="#main"><?= $t['skip'] ?></a>
<header class="head">
    <div class="in">
        <a class="brand" href="./<?= $chosen ? "?lang=$lang" : '' ?>" aria-label="OpenBistro"><img src="icons/icon.svg" width="40" height="40" alt=""><span class="wordmark"><i>Open</i><b>Bistro</b></span></a>
        <nav class="nav" aria-label="<?= $t['nav'] ?>"><a href="#features"><?= $t['nav_features'] ?></a><a href="#price"><?= $t['nav_price'] ?></a><a href="#faq"><?= $t['nav_faq'] ?></a></nav>
        <div class="tools"><nav class="langs" aria-label="<?= $t['language'] ?>"><a href="?lang=en" hreflang="en" lang="en"<?= $lang === 'en' ? ' aria-current="true"' : '' ?>>English</a><a href="?lang=it" hreflang="it" lang="it"<?= $lang === 'it' ? ' aria-current="true"' : '' ?>>Italiano</a></nav><span data-theme="<?= $t['theme'] ?>"></span><?php if (!PREPARING): ?><a class="button small" href="app/"><?= $t['open'] ?></a><?php endif; ?></div>
    </div>
</header>
<main id="main">
    <section class="hero in">
        <div class="hero-t">
            <sav-badge variant="warning" appearance="soft" pill><?= $t['alpha'] ?></sav-badge>
            <h1><?= $t['h1'] ?></h1>
            <p class="lead"><?= $t['lead'] ?></p>
            <p class="acts"><a class="button" href="<?= $cta ?>"><?= $t['cta'] ?></a><a class="button plain" href="#features"><?= $t['cta2'] ?></a></p>
            <p class="muted small"><?= $t['hero_note'] ?></p>
        </div>
        <div class="shots">
            <img class="tablet" src="assets/img/lock-<?= $lang ?>.webp" width="1600" height="1125" alt="<?= $e($t['shot_lock']) ?>" fetchpriority="high">
            <img class="phone" src="assets/img/staff-<?= $lang ?>.webp" width="780" height="1600" alt="<?= $e($t['shot_staff']) ?>">
        </div>
    </section>

    <section class="kinds" aria-labelledby="k"><div class="in">
        <h2 id="k"><?= $t['kinds_title'] ?></h2>
        <ul><?php foreach (SITE_KINDS as $k => $ic): ?><li><?= $icon($ic) . $t['kinds'][$k] ?></li><?php endforeach; ?></ul>
    </div></section>

    <section class="in" id="features">
        <h2><?= $t['now_title'] ?></h2>
        <p class="sub"><?= $t['now_text'] ?></p>
        <div class="cards four"><?php foreach (FEATURES_NOW as $k => $x): ?>

            <article class="card"><?= $tile($x) ?><h3><?= $t['f'][$k][0] ?></h3><p><?= $t['f'][$k][1] ?></p></article><?php endforeach; ?>

        </div>
        <h2 id="next"><?= $t['next_title'] ?></h2>
        <p class="sub"><?= $t['next_text'] ?></p>
        <ol class="road"><?php foreach (FEATURES_NEXT as $k => $x): ?>

            <li><?= $tile($x) ?><div><h3><?= $t['f'][$k][0] ?></h3><p><?= $t['f'][$k][1] ?></p></div></li><?php endforeach; ?>

        </ol>
    </section>

    <section class="band"><div class="in">
        <h2><?= $t['roles_title'] ?></h2>
        <p class="sub"><?= $t['roles_text'] ?></p>
        <ul class="roles"><?php foreach (SITE_ROLES as $k => $x): ?><li><?= $tile($x) ?><strong><?= $t['roles'][$k][0] ?></strong><span><?= $t['roles'][$k][1] ?></span></li><?php endforeach; ?></ul>
    </div></section>

    <section class="in" id="how">
        <h2><?= $t['how_title'] ?></h2>
        <ol class="steps"><?php foreach ($t['how'] as [$a, $b]): ?><li><h3><?= $a ?></h3><p><?= $b ?></p></li><?php endforeach; ?></ol>
    </section>

    <section class="in" id="price">
        <h2><?= $t['price_title'] ?></h2>
        <div class="price">
            <div class="amount"><strong><?= $t['price'] ?></strong><span><?= $t['price_sub'] ?></span><a class="button" href="<?= $cta ?>"><?= $t['cta'] ?></a></div>
            <div><ul><?php foreach ($t['price_list'] as $x): ?><li><?= $icon('check') . $x ?></li><?php endforeach; ?></ul>
                <p><?= $t['price_note'] ?></p><p><?= $t['price_not'] ?></p></div>
        </div>
    </section>

    <section class="in open">
        <div><h2><?= $t['open_title'] ?></h2><p class="sub"><?= $t['open_text'] ?></p></div>
        <a class="button plain" href="<?= SOURCE_URL ?>"><?= $icon('code') . $t['source'] ?></a>
    </section>

    <section class="in" id="faq">
        <h2><?= $t['faq_title'] ?></h2>
        <sav-accordion><?php foreach ($t['faq'] as [$q, $a]): ?>

            <sav-details><h3 slot="summary"><?= $q ?></h3><p><?= $a ?></p></sav-details><?php endforeach; ?>

        </sav-accordion>
    </section>

    <section class="end"><div class="in"><h2><?= $t['end_title'] ?></h2><p><?= $t['end_text'] ?></p><a class="button yellow" href="<?= $end ?>"><?= $t['end_cta'] ?></a></div></section>
</main>
<footer class="foot" aria-label="<?= $t['foot'] ?>"><div class="in">
    <a class="credit" href="https://www.saveriomorelli.com/" title="saveriomorelli.com"><img class="on-light" src="../assets/brand/saveriomorelli-credit-<?= $lang ?>.svg" width="152" height="37" alt="<?= $t['by'] ?>" loading="lazy"><img class="on-dark" src="../assets/brand/saveriomorelli-credit-<?= $lang ?>-dark.svg" width="152" height="37" alt="<?= $t['by'] ?>" loading="lazy"></a>
    <nav class="foot-links"><a href="changelog.php<?= $lang === 'it' ? '?lang=it' : '' ?>">v<?= app_version() ?></a><a href="privacy.html<?= $legal ?>"><?= $t['privacy'] ?></a><a href="terms.html<?= $legal ?>"><?= $t['terms'] ?></a><a href="<?= SOURCE_URL ?>">GitHub</a><a href="brand/openbistro-logos.zip"><?= $t['logos'] ?></a><a href="https://www.illerom.eu/<?= $lang ?>/">Illerom</a></nav>
    <a class="with" href="https://www.savcomponents.com/"><?= $t['with'] ?> <img class="on-light" src="../assets/brand/savcomponents-lockup.svg" width="135" height="22" alt="SavComponents" loading="lazy"><img class="on-dark" src="../assets/brand/savcomponents-lockup-dark.svg" width="135" height="22" alt="SavComponents" loading="lazy"></a>
</div></footer>
<script defer src="<?= $v('../assets/sav/sav.js') ?>" data-flag-base="../assets/sav/flags/1.0.0/"></script>
<script type="module" src="<?= $v('assets/site.js') ?>"></script>
</body>
</html>
