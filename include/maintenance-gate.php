<?php
/**
 * Maintenance: while the file /.maintenance exists, every PHP request of the site answers "maintenance in progress"
 * (503): a page for the browsers, JSON for the APIs and the apps, for every project and app of the site.
 *
 * Who has the key sees the site as usual: open any page with ?maintenance=<maintenance_key of cron/credentials.php>
 * once, a cookie remembers it (7 days, or until ?maintenance=off), and a small badge on the pages says that the site
 * is under maintenance for everyone else.
 *
 * It runs before every PHP script (auto_prepend_file, written in /.user.ini by cron/maintenance.php?action=install),
 * so it is self-contained: no function, constant or global of its own. Without /.maintenance it costs one file check.
 * cron/maintenance.php (on, off, status) and cron/backup.php always pass: they check their own key. The command line
 * (the cron jobs run by PHP) always passes.
 *
 * /.maintenance may be empty, or JSON: {"until": "2026-12-13 10:00", "note": {"it": "…", "en": "…"}} (time of Rome); see
 * /.maintenance-sample. Every 503 carries X-Maintenance: on, so the apps of SavOffice (assets/savoffice/savoffice.js) can
 * tell it from any other error and cover their page with a notice, also when they open from the cache as installed apps.
 */

(static function (): void {
    if (PHP_SAPI === 'cli') return;
    $root = dirname(__DIR__);
    if (!is_file($root . '/.maintenance')) return;

    $path = (string)(parse_url((string)($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/');
    if (preg_match('#^/cron/(maintenance|backup)\.php$#', $path)) return;
    // the built-in server of PHP (locally) passes the static files through PHP too; Apache serves them without it
    if (PHP_SAPI === 'cli-server' && substr($path, -4) !== '.php' && is_file($root . $path)) return;

    $info = json_decode((string)@file_get_contents($root . '/.maintenance'), true);
    if (!is_array($info)) $info = [];
    $cron = is_file($root . '/cron/credentials.php') ? (static function (string $f) { return require $f; })($root . '/cron/credentials.php') : [];
    $key = is_array($cron) ? (string)($cron['maintenance_key'] ?? '') : '';
    $https = (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') || strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
    $cookie = 'illerom_maintenance';
    $pass = strlen($key) >= 16 ? hash_hmac('sha256', 'illerom maintenance bypass', $key) : '';

    // ?maintenance=<key> lets this browser in, ?maintenance=off lets it out; then the same address without it
    if (isset($_GET['maintenance']) && is_string($_GET['maintenance'])) {
        $given = $_GET['maintenance'];
        $in = $pass !== '' && hash_equals($key, $given);
        if ($in || $given === 'off') {
            setcookie($cookie, $in ? $pass : '', ['expires' => $in ? time() + 7 * 86400 : time() - 3600, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
            $q = $_GET;
            unset($q['maintenance']);
            header('Cache-Control: no-store');
            header('Location: /' . ltrim($path, '/') . ($q ? '?' . http_build_query($q) : ''), true, 302); // always on this site
            exit;
        }
    }

    // the language of the address (/it/…, ?lang=it), otherwise the one the browser prefers
    $lang = preg_match('#^/(it|en)/#', $path, $m) ? $m[1] : (in_array($_GET['lang'] ?? '', ['it', 'en'], true) ? $_GET['lang'] : '');
    if ($lang === '') foreach (explode(',', strtolower((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''))) as $l) {
        $l = substr(trim($l), 0, 2);
        if ($l === 'it' || $l === 'en') {
            $lang = $l;
            break;
        }
    }
    if ($lang === '') $lang = 'en';
    $accept =strtolower((string)($_SERVER['HTTP_ACCEPT'] ?? ''));
    $page = in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true) && strpos($accept, 'text/html') !== false
        && !preg_match('#/(api|dav)(/|$)#', $path);

    if ($pass !== '' && hash_equals($pass, (string)($_COOKIE[$cookie] ?? ''))) {
        header('X-Maintenance: bypass');
        // a badge on the pages (only the pages: never JSON, files or streams)
        if ($page) ob_start(static function (string $html) use ($lang): string {
            foreach (headers_list() as $h) if (stripos($h, 'content-type:') === 0 && stripos($h, 'text/html') === false) return $html;
            $at = strripos($html, '</body>');
            if ($at === false) return $html;
            if (preg_match('/<html[^>]*\slang="(it|en)/i', $html, $m)) $lang = strtolower($m[1]); // the language of the page
            $text = $lang === 'it' ? 'Manutenzione in corso · tu vedi il sito' : 'Maintenance on · you can see the site';
            $badge = '<a href="?maintenance=off" title="' . ($lang === 'it' ? 'Tocca per uscire dalla manutenzione' : 'Tap to leave maintenance') . '" style="position:fixed;z-index:2147483647;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);'
                . 'max-width:calc(100vw - 24px);box-sizing:border-box;padding:7px 14px;border-radius:999px;background:#b45309;color:#fff;font:600 13px/1.3 system-ui,sans-serif;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 16px rgba(0,0,0,.25)">'
                . htmlspecialchars($text, ENT_QUOTES) . '</a>';
            return substr($html, 0, $at) . $badge . substr($html, $at);
        });
        return;
    }

    // everyone else: maintenance in progress
    $until = null;
    if (!empty($info['until']) && is_string($info['until'])) {
        try {
            $until = new DateTime($info['until'], new DateTimeZone('Europe/Rome'));
            if ($until->getTimestamp() <= time()) $until = null;
        } catch (Exception $e) {
            $until = null;
        }
    }
    $note = is_array($info['note'] ?? null) ? (string)($info['note'][$lang] ?? $info['note']['en'] ?? '') : (string)($info['note'] ?? '');
    $t = $lang === 'it'
        ? ['title' => 'Manutenzione in corso', 'lede' => 'Stiamo facendo dei lavori sul sito. Torna tra poco: i tuoi dati sono al sicuro.', 'until' => 'Dovrebbe finire entro le %s.', 'retry' => 'Riprova']
        : ['title' => 'Maintenance in progress', 'lede' => 'We are working on the site. Please come back shortly: your data is safe.', 'until' => 'It should be over by %s.', 'retry' => 'Try again'];
    $when = '';
    if ($until) {
        $months = $lang === 'it' ? ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        $day = $until->format('Y-m-d') === date_create('now', new DateTimeZone('Europe/Rome'))->format('Y-m-d') ? '' : ($lang === 'it' ? ' del ' . $until->format('j') . ' ' . $months[(int)$until->format('n') - 1] : ' on ' . $months[(int)$until->format('n') - 1] . ' ' . $until->format('j'));
        $when = sprintf($t['until'], $until->format('H:i') . $day . ' (' . ($lang === 'it' ? 'ora italiana' : 'Italian time') . ')');
    }

    http_response_code(503);
    header('Retry-After: ' . ($until ? max(60, $until->getTimestamp() - time()) : 900));
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    header('X-Maintenance: on');
    if (!$page) {
        header('Content-Type: application/json; charset=utf-8');
        // note: as written in /.maintenance (a text, or {"it", "en"}), for the apps that show it in their own language
        // (assets/savoffice/savoffice.js covers every app of SavOffice with a notice)
        echo json_encode(['error' => 'maintenance', 'message' => trim($t['title'] . '. ' . $when . ' ' . $note), 'until' => $until ? $until->format(DATE_ATOM) : null,
            'note' => is_array($info['note'] ?? null) || is_string($info['note'] ?? null) ? $info['note'] : null], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
    header('Content-Type: text/html; charset=utf-8');
    $e = static function (string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); };
    ?>
<!doctype html>
<html lang="<?= $lang ?>" class="sav-theme-auto sav-style-tilt">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title><?= $e($t['title']) ?> · Illerom</title>
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#f4f1f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#170f1c" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <script src="/assets/theme.js"></script>
    <link rel="stylesheet" href="/assets/sav/sav.css">
    <link rel="stylesheet" href="/assets/style.css">
    <style>
        .mt { min-height: 100vh; min-height: 100dvh; display: flex; align-items: center; }
        .mt .prose { padding-block: 3rem; }
        .mt-mark { width: 3rem; height: 3rem; display: block; }
        .mt h1 { margin: 1.2rem 0 .8rem; }
        .mt .more { cursor: pointer; background: none; border: 0; padding: 0; font: inherit; color: inherit; }
    </style>
</head>
<body class="sav-base">
<main class="mt">
    <section class="wrap prose">
        <img class="mt-mark" src="/favicon.svg" alt="Illerom">
        <h1><?= $e($t['title']) ?></h1>
        <p class="lede"><?= $e($t['lede']) ?></p>
        <?php if ($when !== ''): ?><p><?= $e($when) ?></p><?php endif; ?>
        <?php if ($note !== ''): ?><p><?= $e($note) ?></p><?php endif; ?>
        <p><button class="more" type="button" onclick="location.reload()"><?= $e($t['retry']) ?> →</button></p>
    </section>
</main>
</body>
</html>
<?php
    exit;
})();
