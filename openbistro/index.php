<?php
/**
 * OpenBistro — the presentation: what it does, what it costs, the questions. The app is in app/.
 * The language is the one of the browser, English when it is not Italian; ?lang=en and ?lang=it choose it. Texts: lib/site.php.
 */

declare(strict_types=1);

require __DIR__ . '/lib/site.php';
require __DIR__ . '/lib/version.php';
require __DIR__ . '/lib/icons.php';
require __DIR__ . '/lib/help.php';

$chosen = $_GET['lang'] ?? '';
$lang = is_string($chosen) && isset(SITE[$chosen]) ? $chosen : (stripos((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), 'it') === 0 ? 'it' : 'en');
$open = app_open();
$t = site_texts($lang, $open, site_rule());
$url = SITE_URL . ($lang === 'it' ? '?lang=it' : '');
$other = $lang === 'it' ? 'en' : 'it';
$cta = $open ? 'app/' : 'https://www.saveriomorelli.com/contact-me/';
$legal = $lang === 'en' ? '#en' : '';
$q = $lang === 'it' ? '?lang=it' : '';

header('Vary: Accept-Language');
header('Content-Language: ' . $lang);
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");

$e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES);
$v = static fn(string $f): string => $f . '?v=' . (@filemtime(__DIR__ . '/' . $f) ?: 1);
$tile = static fn(array $x, string $c = ''): string => '<span class="tile c' . $x[1] . $c . '" aria-hidden="true">' . icon_svg($x[0]) . '</span>';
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
<?php if ($open): ?>    <link rel="manifest" href="manifest.webmanifest">
<?php endif; ?>    <script src="<?= $v('assets/theme.js') ?>"></script>
    <link rel="preload" href="assets/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="<?= $v('../assets/sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/base.css') ?>">
    <link rel="stylesheet" href="<?= $v('assets/site.css') ?>">
    <script type="application/ld+json"><?= json_encode(array_merge_recursive(site_data($lang, $t), ['@graph' => [demo_data($lang)]]), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
</head>
<body>
<a class="skip" href="#main"><?= $t['skip'] ?></a>
<header class="head">
    <div class="in">
        <a class="brand" href="./<?= $chosen ? "?lang=$lang" : '' ?>" aria-label="OpenBistro"><img src="icons/icon.svg" width="40" height="40" alt=""><span class="wordmark"><i>Open</i><b>Bistro</b></span></a>
        <nav class="nav" aria-label="<?= $t['nav'] ?>"><a href="#features"><?= $t['nav_features'] ?></a><a href="#price"><?= $t['nav_price'] ?></a><a href="#faq"><?= $t['nav_faq'] ?></a><a href="help.php<?= $q ?>"><?= $t['help'] ?></a></nav>
        <div class="tools"><nav class="langs" aria-label="<?= $t['language'] ?>"><a href="?lang=en" hreflang="en" lang="en"<?= $lang === 'en' ? ' aria-current="true"' : '' ?>>English</a><a href="?lang=it" hreflang="it" lang="it"<?= $lang === 'it' ? ' aria-current="true"' : '' ?>>Italiano</a></nav><span data-theme="<?= $t['theme'] ?>"></span><?php if ($open): ?><a class="button small" href="app/"><?= $t['open'] ?></a><?php endif; ?></div>
    </div>
</header>
<main id="main">
    <section class="hero in">
        <div class="hero-t">
            <sav-badge variant="warning" appearance="soft" pill><?= $t['stage'] ?></sav-badge>
            <h1><?= $t['h1'] ?></h1>
            <p class="lead"><?= $t['lead'] ?></p>
            <p class="acts"><a class="button" href="<?= $cta ?>"><?= $t['cta'] ?></a><a class="button plain" href="#features"><?= $t['cta2'] ?></a></p>
            <p class="muted small"><?= $t['hero_note'] ?></p>
        </div>
        <div class="shots">
            <img class="tablet" src="assets/img/tables-<?= $lang ?>.webp" width="1600" height="1125" alt="<?= $e($t['shot_tablet']) ?>" fetchpriority="high">
            <img class="phone" src="assets/img/order-<?= $lang ?>.webp" width="780" height="1600" alt="<?= $e($t['shot_phone']) ?>">
        </div>
    </section>

    <section class="kinds" aria-labelledby="k"><div class="in">
        <h2 id="k"><?= $t['kinds_title'] ?></h2>
        <ul><?php foreach (SITE_KINDS as $k => $ic): ?><li><?= icon_svg($ic) . $t['kinds'][$k] ?></li><?php endforeach; ?></ul>
    </div></section>

    <section class="in" id="demo">
        <h2><?= HELP_TEXTS[$lang]['demo'] ?></h2>
        <?= demo_film($lang) ?>

    </section>

    <section class="in" id="features">
        <h2><?= $t['now_title'] ?></h2>
        <p class="sub"><?= $t['now_text'] ?></p>
<?php foreach (FEATURES as $group => $list): ?>
        <h3 class="group"><?= $t['groups'][$group] ?></h3>
        <div class="cards"><?php foreach ($list as $k => $x): ?>

            <article class="card"><?= $tile($x) ?><h4><?= $t['f'][$k][0] ?></h4><p><?= $t['f'][$k][1] ?></p></article><?php endforeach; ?>

        </div>
<?php endforeach; ?>
        <p class="acts more"><a class="button plain" href="help.php<?= $q ?>"><?= $t['guides'] ?></a></p>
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
            <div><ul><?php foreach ($t['price_list'] as $x): ?><li><?= icon_svg('check') . $x ?></li><?php endforeach; ?></ul>
                <p><?= $t['price_note'] ?></p><p><?= $t['price_not'] ?></p></div>
        </div>
    </section>

    <section class="in open">
        <div><h2><?= $t['open_title'] ?></h2><p class="sub"><?= $t['open_text'] ?></p></div>
        <a class="button plain" href="<?= SOURCE_URL ?>"><?= icon_svg('code') . $t['source'] ?></a>
    </section>

    <section class="in" id="faq">
        <h2><?= $t['faq_title'] ?></h2>
        <sav-accordion><?php foreach ($t['faq'] as [$ask, $answer]): ?>

            <sav-details><h3 slot="summary"><?= $ask ?></h3><p><?= $answer ?></p></sav-details><?php endforeach; ?>

        </sav-accordion>
    </section>

    <section class="end"><div class="in"><h2><?= $t['end_title'] ?></h2><p><?= $t['end_text'] ?></p><a class="button yellow" href="<?= $cta ?>"><?= $t['cta'] ?></a></div></section>
</main>
<footer class="foot" aria-label="<?= $t['foot'] ?>"><div class="in">
    <a class="credit" href="https://www.saveriomorelli.com/" title="saveriomorelli.com"><img class="on-light" src="../assets/brand/saveriomorelli-credit-<?= $lang ?>.svg" width="152" height="37" alt="<?= $t['by'] ?>" loading="lazy"><img class="on-dark" src="../assets/brand/saveriomorelli-credit-<?= $lang ?>-dark.svg" width="152" height="37" alt="<?= $t['by'] ?>" loading="lazy"></a>
    <nav class="foot-links"><a href="help.php<?= $q ?>"><?= $t['help'] ?></a><a href="changelog.php<?= $q ?>">v<?= app_version() ?></a><a href="developers.php"><?= $t['developers'] ?></a><a href="privacy.html<?= $legal ?>"><?= $t['privacy'] ?></a><a href="terms.html<?= $legal ?>"><?= $t['terms'] ?></a><a href="<?= SOURCE_URL ?>">GitHub</a><a href="logos.php<?= $q ?>"><?= $t['logos'] ?></a><a href="https://www.illerom.eu/<?= $lang ?>/">Illerom</a></nav>
    <a class="with" href="https://www.savcomponents.com/"><?= $t['with'] ?> <img class="on-light" src="../assets/brand/savcomponents-lockup.svg" width="135" height="22" alt="SavComponents" loading="lazy"><img class="on-dark" src="../assets/brand/savcomponents-lockup-dark.svg" width="135" height="22" alt="SavComponents" loading="lazy"></a>
</div></footer>
<script defer src="<?= $v('../assets/sav/sav.js') ?>" data-flag-base="../assets/sav/flags/1.0.0/"></script>
<script type="module" src="<?= $v('assets/site.js') ?>"></script>
</body>
</html>
