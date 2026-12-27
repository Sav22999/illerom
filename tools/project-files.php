<?php
/**
 * Writes, in the folder of every project of data/projects.php that lives here, the files that search engines, AI
 * assistants and browsers look for:
 *   <slug>/favicon.ico    16, 32 and 48 px, from the biggest icon of the app
 *   <slug>/sitemap.xml    its public pages (a page with "noindex" is left out)
 *   <slug>/llms.txt       what it is, in Markdown, for language models (https://llmstxt.org)
 * and the lines "Sitemap:" of the projects in robots.txt (between the two lines of markers).
 *
 * A project that writes some of these files by itself lists them in 'own' (data/projects.php): they are left alone.
 *
 *   php tools/project-files.php            every project
 *   php tools/project-files.php chess      only these
 *
 * Run it again after changing a project in data/projects.php, its pages or its icon. Needs GD.
 */
declare(strict_types=1);

define('ROOT', dirname(__DIR__));
require ROOT . '/include/lib.php';
$site = require ROOT . '/data/site.php';
$projects = require ROOT . '/data/projects.php';
$strings = require ROOT . '/data/strings.php';
$t = $strings['en'];
$u = $site['url'];

$only = array_slice($argv, 1);
$here = array_filter($projects, fn($p, $s) => $p['url'] === "/$s/" && is_dir(ROOT . "/$s"), ARRAY_FILTER_USE_BOTH);

/** The day a file last changed: its last commit, else its time on disk. */
function changed(string $file): string
{
    $d = trim((string)shell_exec('git -C ' . escapeshellarg(ROOT) . ' log -1 --format=%cs -- ' . escapeshellarg($file) . ' 2>/dev/null'));
    return preg_match('/^\d{4}-\d\d-\d\d$/', $d) ? $d : date('Y-m-d', filemtime($file));
}

/** Whether a page asks not to be indexed (a meta tag or an X-Robots-Tag that is always sent). */
function noindex(string $file): bool
{
    $s = (string)file_get_contents($file);
    return (bool)preg_match('/<meta[^>]+noindex|^header\(\s*[\'"]X-Robots-Tag:\s*noindex/mi', $s);
}

/**
 * An ICO with PNG images inside (every browser since 2007 reads it), from a square picture; $small, if given, is drawn
 * for small screens (the favicon-32.png of an app) and makes the 16 and 32 px.
 */
function ico(string $src, string $dst, string $small = ''): void
{
    $big = imagecreatefromstring((string)file_get_contents($src)) ?: throw new RuntimeException("not a picture: $src");
    $tiny = $small ? (imagecreatefromstring((string)file_get_contents($small)) ?: $big) : $big;
    $sizes = [16, 32, 48];
    $dir = pack('vvv', 0, 1, count($sizes));
    $data = '';
    $offset = 6 + 16 * count($sizes);
    foreach ($sizes as $n) {
        $in = $n <= 32 ? $tiny : $big;
        $im = imagecreatetruecolor($n, $n);
        imagealphablending($im, false);
        imagesavealpha($im, true);
        imagefill($im, 0, 0, imagecolorallocatealpha($im, 0, 0, 0, 127));
        imagecopyresampled($im, $in, 0, 0, 0, 0, $n, $n, imagesx($in), imagesy($in));
        ob_start();
        imagepng($im, null, 9);
        $png = (string)ob_get_clean();
        $dir .= pack('CCCCvvVV', $n, $n, 0, 0, 1, 32, strlen($png), $offset);
        $data .= $png;
        $offset += strlen($png);
    }
    file_put_contents($dst, $dir . $data);
}

foreach ($here as $s => $p) {
    if ($only && !in_array($s, $only, true)) continue;
    $dir = ROOT . "/$s/";
    $write = fn(string $f): bool => !in_array($f, $p['own'] ?? [], true);
    $open = $u . $p['url'];
    $index = is_file($dir . 'index.php') ? $dir . 'index.php' : $dir . 'index.html';

    // favicon.ico: the biggest icon of the app, else the one of the portal
    $src = '';
    foreach (["icons/icon-512.png", "assets/icons/icon-512.png", "icons/icon-192.png", "assets/icons/icon-192.png"] as $c) {
        if (is_file($dir . $c)) {
            $src = $dir . $c;
            break;
        }
    }
    $small = '';
    foreach (["icons/favicon-32.png", "assets/icons/favicon-32.png"] as $c) {
        if (is_file($dir . $c)) $small = $dir . $c;
    }
    if ($write('favicon.ico')) ico($src ?: ROOT . "/assets/projects/$s.png", $dir . 'favicon.ico', $small);

    // sitemap.xml: the app and its documents, if they may be indexed
    $pages = [];
    foreach (['' => $index, $p['privacy'] => $dir . $p['privacy'], 'terms.html' => $dir . 'terms.html'] as $rel => $file) {
        if ($file !== $dir && is_file($file) && !noindex($file)) $pages[$rel] = changed($file);
    }
    $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
    foreach ($pages as $rel => $day) $xml .= "  <url><loc>$open$rel</loc><lastmod>$day</lastmod></url>\n";
    if ($write('sitemap.xml')) file_put_contents($dir . 'sitemap.xml', $xml . "</urlset>\n");

    // llms.txt: the same words as the page of the project on the portal
    [$tag, $desc, $features] = $p['en'];
    $md = "# {$p['name']}\n\n> $tag $desc\n\n";
    $md .= "{$p['name']} is one of the open projects of Illerom ($u), by Saverio Morelli: free, without adverts or third-party tracking.\n\n";
    $md .= "## What it does\n\n" . implode('', array_map(fn($f) => "- $f\n", $features)) . "\n";
    $md .= "## Facts\n\n";
    foreach (project_facts($s, $p, $t, $site) as $k => $v) if ($k !== 'For language models') $md .= "- $k: $v\n";
    $md .= "\n## Pages\n\n- [{$p['name']}]($open): the app itself\n";
    $md .= "- [About {$p['name']}]($u/en/projects/$s/): its page on Illerom" . ($p['shots'] ? ', with screenshots' : '') . " (Italian: $u/it/projects/$s/)\n";
    if ($p['privacy'] && is_file($dir . $p['privacy'])) $md .= "- [Privacy]($open{$p['privacy']})\n";
    if (is_file($dir . 'terms.html')) $md .= "- [Terms of use]({$open}terms.html)\n";
    $md .= "\n## Optional\n\n- [Sitemap]({$open}sitemap.xml)\n";
    $md .= "- [Illerom]($u/llms.txt): the portal and every other project\n";
    if ($src = source_url($p, $site)) $md .= "- [Source code]($src)\n";
    $md .= "- [Contact]({$site['contact']})\n";
    if ($write('llms.txt')) file_put_contents($dir . 'llms.txt', $md);

    echo str_pad($s, 14), count($pages), ' pages in the sitemap', $pages ? '' : ' (all noindex)', "\n";
}

// robots.txt: one line "Sitemap:" for each project that has pages to index
$lines = [];
foreach ($here as $s => $p) {
    $f = ROOT . "/$s/sitemap.xml";
    if (is_file($f) && str_contains((string)file_get_contents($f), '<url>')) $lines[] = "Sitemap: $u/$s/sitemap.xml";
}
$robots = (string)file_get_contents(ROOT . '/robots.txt');
$start = '# The sitemaps of the projects (tools/project-files.php writes these lines)';
$end = '# end of the sitemaps of the projects';
$block = $start . "\n" . implode("\n", $lines) . "\n" . $end;
$robots = str_contains($robots, $start)
    ? preg_replace('/' . preg_quote($start, '/') . '.*?' . preg_quote($end, '/') . '/s', $block, $robots)
    : rtrim($robots) . "\n\n" . $block . "\n";
file_put_contents(ROOT . '/robots.txt', $robots);
echo count($lines), " sitemaps listed in robots.txt\n";
