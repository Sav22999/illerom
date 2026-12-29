<?php
/**
 * The only entry point: /it/, /en/, /a/<slug> (to Google Play), /<lang>/projects/<slug>/, /<lang>/about/, /<lang>/privacy/, /<lang>/typeface/, /<lang>/logos/, /sitemap.xml, /llms.txt, /llms-full.txt
 * Locally: php -S localhost:8100 index.php
 */
define('ROOT', __DIR__);
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

if (PHP_SAPI === 'cli-server') {
    // the folders of the projects and of the API, as Apache serves them
    if (preg_match('#^/([a-z0-9-]+)/#', $path, $m) && !in_array($m[1], ['assets', 'data', 'include', 'pages', 'tools', 'it', 'en'], true) && is_dir(ROOT . '/' . $m[1])) return false;
    if (preg_match('#^/assets/|^/(robots|llms)\.txt$|^/(favicon\.svg|favicon\.ico|site\.webmanifest)$#', $path) && is_file(ROOT . $path)) return false;
}

require ROOT . '/include/lib.php';
require ROOT . '/include/services.php';
$site = require ROOT . '/data/site.php';
$projects = require ROOT . '/data/projects.php';
$strings = require ROOT . '/data/strings.php';
// projects that changed name: their old addresses still work (the QR codes already printed, too)
$renamed = ['connect-four' => 'dischop'];

// errors: Apache sends each one here (ErrorDocument in .htaccess), and the rewrite sends here a file that is not there in
// the folder of a project. A project or an API is answered there; for the rest $err_code says what the portal shows
$err_code = 0;
if ((int)($_SERVER['REDIRECT_STATUS'] ?? 0) >= 400 || str_starts_with($path, '/api/')
    || (preg_match('#^/([a-z0-9-]+)/#', $path, $m) && isset($projects[$m[1]]))) {
    require ROOT . '/include/error.php';
}

if (!$err_code && $path === '/sitemap.xml') {
    require ROOT . '/pages/sitemap.php';
    return;
}
// for language models and AI assistants (llmstxt.org): the portal and every project in Markdown
if (!$err_code && ($path === '/llms.txt' || $path === '/llms-full.txt')) {
    $full = $path === '/llms-full.txt';
    require ROOT . '/pages/llms.php';
    return;
}

// short addresses for the QR codes: /a/<slug> goes to the Android app on Google Play. The codes carry them in capitals,
// which take less room in a QR code (tools/getapp-qr.py)
$a = preg_match('#^/a/([a-z0-9-]+)/?$#i', $path, $m) ? strtolower($m[1]) : '';
$a = $renamed[$a] ?? $a;
if (!$err_code && !empty($projects[$a]['play'])) {
    header('Cache-Control: no-cache');
    header('Location: https://play.google.com/store/apps/details?id=' . $projects[$a]['play']
        . '&referrer=' . rawurlencode('utm_source=illerom&utm_medium=web_qr'), true, 302);
    return;
}

/** Italian only for browsers that prefer it to English; English for everyone else. */
function preferred_lang(): string
{
    foreach (explode(',', strtolower($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')) as $l) {
        $l = substr(trim($l), 0, 2);
        if ($l === 'it' || $l === 'en') return $l;
    }
    return 'en';
}

// without the language: the same page, in the language of the browser
if (!$err_code && preg_match('#^/((?:projects/[a-z0-9-]+|about|privacy|terms|status|typeface|logos)/?)?$#', $path, $m)) {
    $rest = isset($m[1]) ? rtrim($m[1], '/') . '/' : '';
    header('Vary: Accept-Language');
    header('Cache-Control: no-cache');
    header('Location: /' . preferred_lang() . '/' . ltrim($rest, '/'), true, 302);
    return;
}
// without the final slash, or the list of projects (which is the home page)
if (!$err_code && preg_match('#^/(it|en)((?:/projects/[a-z0-9-]+|/about|/privacy|/terms|/status|/typeface|/logos)?)$#', $path, $m)) {
    header('Location: /' . $m[1] . $m[2] . '/', true, 301);
    return;
}
if (!$err_code && preg_match('#^/(it|en)/projects/([a-z0-9-]+)/$#', $path, $m) && isset($renamed[$m[2]])) {
    header('Location: /' . $m[1] . '/projects/' . $renamed[$m[2]] . '/', true, 301);
    return;
}
// SavOffice and its apps have a site of their own
if (!$err_code && preg_match('#^/(it|en)/projects/([a-z0-9-]+)/$#', $path, $m) && ($m[2] === 'savoffice' || in_array($m[2], $site['savoffice_apps'], true))) {
    header('Location: ' . $site['savoffice'] . ($m[2] === 'savoffice' ? '' : "apps/$m[2]/") . '?lang=' . $m[1], true, 301);
    return;
}
if (!$err_code && preg_match('#^/(it|en)/projects/?$#', $path, $m)) {
    header('Location: /' . $m[1] . '/', true, 301);
    return;
}

$page = 'not-found';
$lang = preg_match('#^/(it|en)/#', $path, $m) ? $m[1] : preferred_lang();
$rest = '';
$slug = '';
if (!$err_code && preg_match('#^/(it|en)/(?:(about|privacy|terms|status|typeface|logos)/|projects/([a-z0-9-]+)/)?$#', $path, $m)) {
    $slug = $m[3] ?? '';
    if ($slug !== '') {
        if (isset($projects[$slug])) {
            $page = 'project';
            $rest = "projects/$slug/";
        }
    } elseif (($m[2] ?? '') !== '') {
        $page = $m[2];
        $rest = $m[2] . '/';
    } else $page = 'home';
}

$t = $strings[$lang];
$base = "/$lang/";
// what the page of an error says: the texts of the portal for a page that is not there, data/errors.php for the rest
$nf = $err_code && $err_code !== 404 ? err_text($errors[$lang], $err_code) : [$t['nf_h1'], $t['nf_p']];
if ($page === 'not-found') http_response_code($err_code ?: 404);

[$title, $description] = match ($page) {
    'home' => [$t['home_title'], $t['home_desc']],
    'about' => [$t['about_title'] . ' · Illerom', $t['about_desc']],
    'status' => [$t['st_title'] . ' · Illerom', $t['st_desc']],
    'privacy' => [$t['privacy_title'] . ' · Illerom', $t['privacy_desc']],
    'terms' => [$t['terms_title'] . ' · Illerom', $t['terms_desc']],
    'typeface' => [$t['tf_title'] . ' · Illerom', $t['tf_desc']],
    'logos' => [$t['lg_title'] . ' · Illerom', $t['lg_desc']],
    'project' => [$projects[$slug]['name'] . ' · Illerom', $projects[$slug][$lang][0] . ' ' . $projects[$slug][$lang][1]],
    default => [($err_code && $err_code !== 404 ? "$err_code · $nf[0]" : $t['nf_title']) . ' · Illerom', $nf[1]],
};

header('Content-Type: text/html; charset=utf-8');
require ROOT . '/include/head.php';
require ROOT . '/pages/' . $page . '.php';
require ROOT . '/include/foot.php';
