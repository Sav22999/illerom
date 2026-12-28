<?php
/** Small helpers: no database, no sessions, no cookies. */

function e(?string $s): string
{
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

/** A project name, escaped: the "Sav" of the Sav apps never bold (SavDocuments → Sav + Documents), as in the apps. */
function pname(string $name): string
{
    return preg_match('/^Sav(?=\p{Lu})/u', $name) ? '<span class="sav">Sav</span>' . e(substr($name, 3)) : e($name);
}

/** An asset with its version, so browsers can keep it for a long time. */
function asset(string $path): string
{
    $f = ROOT . '/assets/' . $path;
    return '/assets/' . $path . (is_file($f) ? '?v=' . filemtime($f) : '');
}

/** Where a project opens ('' = not yet). */
function app_url(string $slug, array $p): string
{
    return $p['url'];
}

/**
 * The apps of a project for computers, to download from GitHub: ['mac' => …, 'windows' => …, 'deb' => …, 'rpm' => …], only
 * those that exist. The versions are those of native/apps.json, which the workflows release; so are the names of the files.
 */
function computer_apps(string $slug, array $p): array
{
    $a = native_config()['apps'][$slug] ?? [];
    $to = fn(string $kind, string $file) => 'https://github.com/Sav22999/illerom/releases/download/' . $kind . "-$slug-v" . $a[$kind === 'mac' ? 'apple' : 'desktop']['version'] . '/' . $file;
    $name = str_replace(' ', '', $p['name']);
    return (isset($a['apple']) ? ['mac' => $to('mac', "$name.dmg")] : [])
        + (isset($a['desktop']) ? ['windows' => $to('desktop', "$name-Setup-x64.exe"), 'deb' => $to('desktop', "$name-x64.deb"), 'rpm' => $to('desktop', "$name-x64.rpm")] : []);
}

/** The systems a project runs on: Web, Android, Mac, Windows, Linux. */
function systems(string $slug, array $p, string $web = 'Web'): array
{
    $c = computer_apps($slug, $p);
    return array_keys(array_filter([$web => true, 'Android' => $p['play'] !== '', 'Mac' => isset($c['mac']), 'Windows' => isset($c['windows']), 'Linux' => isset($c['deb'])]));
}

function native_config(): array
{
    static $c = null;
    return $c ??= json_decode((string)@file_get_contents(ROOT . '/native/apps.json'), true) ?: [];
}

function source_url(array $p, array $site): string
{
    if ($p['source'] === '') return '';
    return preg_match('#^https://#', $p['source']) ? $p['source'] : $site['source'] . $p['source'];
}

function is_external(string $url): bool
{
    return (bool)preg_match('#^https?://#', $url);
}

/** Line icons drawn in the page: nothing to download. */
function icon(string $name): string
{
    $d = [
        'search' => '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
        'x' => '<path d="M6 6l12 12M18 6L6 18"/>',
        'arrow' => '<path d="M5 12h14M13 6l6 6-6 6"/>',
        'back' => '<path d="M19 12H5M11 6l-6 6 6 6"/>',
        'chev' => '<path d="M9 6l6 6-6 6"/>',
        'out' => '<path d="M7 17L17 7M8 7h9v9"/>',
        'code' => '<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5"/>',
        'phone' => '<rect x="7" y="2.5" width="10" height="19"/><path d="M11 18.5h2"/>',
        'lock' => '<rect x="5" y="10.5" width="14" height="10"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
        'nouser' => '<circle cx="11" cy="8" r="3.7"/><path d="M4 20c.6-4 3.4-6 7-6 1.3 0 2.5.3 3.5.8M16 17l5 5M21 17l-5 5"/>',
        'offline' => '<path d="M3 3l18 18M8.5 16.400a5 5 0 0 1 7 0M5 12.900a10 10 0 0 1 5.2-2.700M19 12.900a10 10 0 0 0-2-1.500M2 8.800a15 15 0 0 1 4.2-2.600M22 8.800A15 15 0 0 0 10.7 5M12 20h.01"/>',
        'sun' => '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.5 12h2M19.5 12h2M5.3 5.300l1.4 1.400M17.3 17.300l1.4 1.400M5.3 18.700l1.4-1.400M17.3 6.700l1.4-1.4"/>',
        'moon' => '<path d="M20 14.500A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.500z"/>',
        'flip' => '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
        'check' => '<path d="M5 12.500l4.5 4.500L19 7.5"/>',
    ][$name] ?? '';
    return '<svg class="ic ' . ($name === 'chev' ? 'chev' : '') . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' . $d . '</svg>';
}

/** The three bars of the mark; $on of them filled (the level of a project). */
function bars(int $on = 3): string
{
    $s = '<svg class="bars" viewBox="0 0 34 20" aria-hidden="true">';
    for ($i = 0; $i < 3; $i++) {
        $x = 1 + $i * 8;
        $s .= '<path class="' . ($i < $on ? 'on' : 'off') . '" d="M' . $x . ' 0h5l10 20h-5z"/>';
    }
    return $s . '</svg>';
}

/** The mark: a leaning tile with the three bars of the m. */
function mark(): string
{
    return '<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><rect class="mk-back" x="8" y="8" width="48" height="48" transform="rotate(7 32 32)"/><rect class="mk-tile" x="8" y="8" width="48" height="48" transform="rotate(-7 32 32)"/><path class="mk-bars" d="M11.5 18.0h6.2l14.0 28h-6.2zM21.9 18.0h6.2l14.0 28h-6.2zM32.3 18.0h6.2l14.0 28h-6.2z"/></svg>';
}

/** The letters of the name as bars, on an upright grid (the group is then slanted). */
function wordmark(): string
{
    $g = [
        ['i', [[0, 0, 15, 100]]],
        ['l', [[31, 0, 15, 100]]],
        ['l', [[62, 0, 15, 100]]],
        ['e', [[104, 0, 48, 15], [104, 42.5, 48, 15], [104, 85, 48, 15]]],
        ['r', [[179, 0, 15, 100], [210, 50, 15, 50]]],
        ['o', [[252, 0, 48, 15], [252, 85, 48, 15]]],
        ['m', [[327, 0, 15, 100], [358, 0, 15, 100], [389, 0, 15, 100]]],
    ];
    $w = 404 + 50;
    $b = '';
    $n = 0;
    foreach ($g as [, $rects]) {
        foreach ($rects as [$x, $y, $rw, $rh]) {
            $b .= sprintf('<rect class="bar' . ($rw > $rh ? ' flat' : '') . '" style="--n:%d" x="%s" y="%s" width="%s" height="%s"/>', $n++, $x, $y, $rw, $rh);
        }
    }
    return '<svg class="wordmark" viewBox="0 0 ' . $w . ' 100" aria-hidden="true"><g class="wm-bars"><g class="wm-lean" transform="matrix(1 0 .5 1 0 0)">' . $b . '</g></g></svg>';
}

/** Illerom Bars: the letters as bars (data/typeface.json, the same data that builds the font). */
function typeface(): array
{
    static $tf = null;
    return $tf ??= json_decode(file_get_contents(ROOT . '/data/typeface.json'), true);
}

/** One letter drawn from its bars, leaned like the wordmark (used where the font cannot be: the first sketch). */
function glyph_svg(array $rects): string
{
    $w = max(array_map(fn($r) => $r[0] + $r[2], $rects)) + 50;
    $b = '';
    foreach ($rects as [$x, $y, $rw, $rh]) $b .= sprintf('<rect x="%s" y="%s" width="%s" height="%s"/>', $x, $y, $rw, $rh);
    return '<svg class="glyph" viewBox="-4 -4 ' . ($w + 8) . ' 108" aria-hidden="true"><g transform="matrix(1 0 .5 1 0 0)">' . $b . '</g></svg>';
}

/**
 * The facts of a project for language models (llms.txt), in English: status, account, languages, where to open it…
 * $t is the English part of data/strings.php. Empty facts are left out.
 */
function project_facts(string $slug, array $p, array $t, array $site): array
{
    $open = $p['url'] === '' ? '' : (is_external($p['url']) ? $p['url'] : $site['url'] . $p['url']);
    $own = $open !== '' && !is_external($p['url']) ? ROOT . $p['url'] : '';
    return array_filter([
        'Status' => $t['levels'][$p['level']] . ' (' . $t['level_text'][$p['level']] . ')',
        'Account' => $t['account'][$p['account']],
        'Works offline' => $p['offline'] ? 'yes' : 'no',
        'Languages' => implode(', ', array_map(fn($l) => $t['lang_names'][$l] ?? $l, $p['langs'])),
        'Android' => $p['play'] ? 'https://play.google.com/store/apps/details?id=' . $p['play'] : 'no',
        'For computers' => implode(', ', array_map(fn($k, $u) => ['mac' => 'Mac', 'windows' => 'Windows', 'deb' => 'Debian and Ubuntu', 'rpm' => 'Fedora'][$k] . ' ' . $u, array_keys($c = $p['url'] ? computer_apps($slug, $p) : []), $c)),
        'Price' => 'free, no adverts',
        'Open it' => $open ?: 'not yet',
        'Page' => $site['url'] . "/en/projects/$slug/",
        'Source code' => source_url($p, $site) ?: 'not published yet',
        'Privacy' => $open && $p['privacy'] ? $open . $p['privacy'] : '',
        'Terms' => $own && is_file($own . 'terms.html') ? $open . 'terms.html' : '',
        'For language models' => $own && is_file($own . 'llms.txt') ? $open . 'llms.txt' : '',
    ]);
}
