<?php
/**
 * The error pages (400, 403, 404, 500, 503…) of the portal and of every project. Apache sends its errors to index.php
 * (ErrorDocument in .htaccess, with the status in REDIRECT_STATUS), and so does the rewrite of the portal for a file that
 * does not exist in the folder of a project. Needs $path, $site, $projects.
 *
 * - an address of a programming interface (…/api/…) or a request that asks for JSON: a short JSON answer
 * - inside the folder of a project: a page of its own, with its icon, its colour, its name and its languages
 * - anywhere else: nothing here; index.php shows the page of the portal, in its layout ($err_code, $err)
 */
$err_code = (int)($_SERVER['REDIRECT_STATUS'] ?? 0);
if ($err_code < 400 || $err_code > 599) $err_code = 404; // reached through the rewrite: a file that is not there
$errors = require ROOT . '/data/errors.php';

/** [title, text] of a status, in a language of data/errors.php. */
function err_text(array $l, int $code): array
{
    return $l['codes'][$code] ?? $l['codes'][$code >= 500 ? 'x5' : 'x4'];
}

/** The first language of the browser among $langs (?lang= wins), else English. */
function err_lang(array $langs): string
{
    // after an ErrorDocument the query of the address asked for is in REDIRECT_QUERY_STRING, not in $_GET
    parse_str((string)($_SERVER['REDIRECT_QUERY_STRING'] ?? ''), $orig);
    $q = strtolower((string)($_GET['lang'] ?? $orig['lang'] ?? ''));
    if (in_array($q, $langs, true)) return $q;
    foreach (explode(',', strtolower($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')) as $l) {
        $l = substr(trim($l), 0, 2);
        if (in_array($l, $langs, true)) return $l;
    }
    return in_array('en', $langs, true) ? 'en' : $langs[0];
}

$err_slug = preg_match('#^/([a-z0-9-]+)/#', $path, $m) && isset($projects[$m[1]]) ? $m[1] : '';
$accept = strtolower($_SERVER['HTTP_ACCEPT'] ?? '');
$wants_json = preg_match('#^/[a-z0-9-]+/api/|^/api/#', $path)
    || (str_contains($accept, 'application/json') && !str_contains($accept, 'text/html'));

http_response_code($err_code);
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
if ($err_code === 503 || $err_code === 429) header('Retry-After: 120');

if ($wants_json) {
    $l = $errors[err_lang($err_slug ? $projects[$err_slug]['langs'] : ['en', 'it'])];
    [$h, $p] = err_text($l, $err_code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'status' => $err_code, 'error' => $h, 'message' => $p], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
if ($err_slug === '') return; // the page of the portal

$p = $projects[$err_slug];
$lang = err_lang($p['langs']);
$l = $errors[$lang];
[$h, $msg] = err_text($l, $err_code);
$name = $p['name'];
$home = $p['url'] !== '' ? $p['url'] : "/$lang/projects/$err_slug/";
$plang = in_array($lang, ['it', 'en'], true) ? $lang : 'en'; // the portal speaks only these two
$accent = preg_match('/^#[0-9a-f]{6}$/i', $p['accent'] ?? '') ? $p['accent'] : '#8a2762';
$ico = is_file(ROOT . "/$err_slug/favicon.ico") ? "/$err_slug/favicon.ico" : '/favicon.ico';
$server = $err_code >= 500 || in_array($err_code, [408, 429], true);
$sub = fn(string $s): string => e(str_replace('{name}', $name, $s));

header('Content-Type: text/html; charset=utf-8');
?><!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto sav-style-tilt">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $err_code ?> · <?= e($h) ?> · <?= e($name) ?></title>
    <meta name="description" content="<?= e($msg) ?>">
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="<?= $accent ?>">
    <link rel="icon" href="<?= $ico ?>" sizes="48x48">
    <link rel="icon" href="/assets/projects/<?= $err_slug ?>.png" sizes="192x192" type="image/png">
    <link rel="stylesheet" href="<?= asset('sav/sav.css') ?>">
    <link rel="stylesheet" href="<?= asset('error.css') ?>">
    <style>:root { --accent: <?= $accent ?>; }</style>
    <script src="<?= asset('sav/sav.js') ?>" defer></script>
</head>
<body class="sav-base err-page">
<main class="err" id="main">
    <a class="err-app" href="<?= e($home) ?>">
        <img src="/assets/projects/<?= $err_slug ?>.png" width="88" height="88" alt="">
        <span><?= pname($name) ?></span>
    </a>
    <p class="err-code"><span class="err-label"><?= e($l['error']) ?></span> <b><?= $err_code ?></b></p>
    <h1><?= e($h) ?></h1>
    <p class="err-text"><?= e($msg) ?></p>
    <div class="err-actions">
        <?php if ($server): ?>
            <sav-button href="<?= e($_SERVER['REQUEST_URI'] ?? $path) ?>" variant="primary"><?= e($l['retry']) ?></sav-button>
            <sav-button href="<?= e($home) ?>" appearance="outline"><?= $sub($l['open']) ?></sav-button>
        <?php else: ?>
            <sav-button href="<?= e($home) ?>" variant="primary"><?= $sub($l['open']) ?></sav-button>
            <sav-button href="/<?= $plang ?>/" appearance="outline"><?= e($l['all']) ?></sav-button>
        <?php endif; ?>
    </div>
    <?php if ($err_code >= 500): ?>
        <p class="err-more"><a href="/<?= $plang ?>/status/"><?= e($l['status']) ?></a> · <a href="<?= e($site['contact']) ?>"><?= e($l['contact']) ?></a></p>
    <?php endif; ?>
</main>
<footer class="err-foot">
    <a href="/<?= $plang ?>/projects/<?= $err_slug ?>/"><?= mark() ?><span><?= $sub($l['part']) ?></span></a>
</footer>
</body>
</html>
<?php exit;
