<?php
/**
 * Writes sitemap.xml and llms.txt from the texts of the presentation (lib/site.php), so that search engines, language
 * models and people read the same things. Run it again after changing those texts or the pages:
 *
 *   php openbistro/tools/build-seo.php
 *
 * tools/project-files.php of Illerom leaves these files, and favicon.ico, alone ('own' in data/projects.php).
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') exit;

$dir = dirname(__DIR__);
require $dir . '/lib/site.php';
require $dir . '/lib/help.php';

/** The day some files last changed: their last commit, else today when they are changed or new. */
$day = function (string ...$files) use ($dir): string {
    $list = implode(' ', array_map(fn($f) => escapeshellarg("$dir/$f"), $files));
    $git = 'git -C ' . escapeshellarg($dir);
    $new = trim((string)shell_exec("$git status --porcelain -- $list 2>/dev/null")) !== '';
    $d = $new ? '' : trim((string)shell_exec("$git log -1 --format=%cs -- $list 2>/dev/null"));
    return $d ?: gmdate('Y-m-d');
};

// ---------- sitemap.xml ----------
$xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' . "\n";
/** A page in both languages. */
$both = function (string $page, string $date) use (&$xml): void {
    $in = [$page, $page . (str_contains($page, '?') ? '&amp;' : '?') . 'lang=it'];
    $alt = '';
    foreach (['en' => 0, 'it' => 1, 'x-default' => 0] as $l => $i) $alt .= "\n    <xhtml:link rel=\"alternate\" hreflang=\"$l\" href=\"" . SITE_URL . "$in[$i]\"/>";
    foreach ($in as $x) $xml .= '  <url><loc>' . SITE_URL . "$x</loc><lastmod>$date</lastmod>$alt\n  </url>\n";
};
$guides = array_merge(...array_values(array_map('array_keys', HELP)));
$both('', $day('index.php', 'lib/site.php'));
$both('help.php', $day('help.php', 'lib/help.php'));
foreach ($guides as $g) $both("help.php?guide=$g", $day('help.php', 'lib/help.php'));
$both('changelog.php', $day('changelog.json'));
$both('logos.php', $day('logos.php'));
foreach (['developers.php', 'privacy.html', 'terms.html'] as $f) $xml .= '  <url><loc>' . SITE_URL . "$f</loc><lastmod>{$day($f)}</lastmod></url>\n";
file_put_contents("$dir/sitemap.xml", $xml . "</urlset>\n");

// ---------- llms.txt ----------
$t = site_texts('en');
$list = fn(array $keys) => implode('', array_map(fn($k) => "- **{$t['f'][$k][0]}**: {$t['f'][$k][1]}\n", $keys));
$md = "# OpenBistro\n\n> {$t['h1']} {$t['description']}\n\n"
    . "OpenBistro is an open-source project by Saverio Morelli and one of the projects of Illerom (https://www.illerom.eu). " . (PREPARING ? 'It is in preparation: it cannot be used on this site yet, only read about, or run from its code.' : 'It is in Alpha, its first phase.') . "\n\n"
    . "## {$t['now_title']}\n\n" . implode("\n", array_map(fn($g) => "### {$t['groups'][$g]}\n\n" . $list(array_keys(FEATURES[$g])), array_keys(FEATURES)))
    . "\n## Roles in a venue\n\n" . implode('', array_map(fn($r) => "- **$r[0]**: $r[1]\n", $t['roles']))
    . "\n## Price\n\n{$t['price']}, {$t['price_sub']}.\n\n" . implode('', array_map(fn($x) => "- $x\n", $t['price_list'])) . "\n{$t['price_note']} {$t['price_not']}\n"
    . "\n## {$t['how_title']}\n\n" . implode('', array_map(fn($i) => ($i + 1) . ". {$t['how'][$i][0]}. {$t['how'][$i][1]}\n", array_keys($t['how'])))
    . "\n## Questions\n\n" . implode("\n", array_map(fn($q) => "### $q[0]\n\n$q[1]\n", $t['faq']))
    . "\n## Pages\n\n- [Presentation](" . SITE_URL . "): in English; [in Italian](" . SITE_URL . "?lang=it)\n- [The app](" . SITE_URL . "app/): " . (PREPARING ? 'not open yet' : 'it needs an account') . "\n- [Help](" . SITE_URL . "help.php): the guides and the questions about using it\n- [For developers](" . SITE_URL . "developers.php): the API with its keys, and the webhooks\n- [What is new](" . SITE_URL . "changelog.php): the versions\n"
    . "\n## Guides, step by step and with pictures (add &lang=it for Italian)\n\n" . implode('', array_map(fn($g) => '- [' . HELP_TEXTS['en']['guides'][$g][0] . '](' . SITE_URL . "help.php?guide=$g): " . HELP_TEXTS['en']['guides'][$g][1] . "\n", $guides))
    . "\n## Legal\n\n" . '- [Privacy notice](' . SITE_URL . 'privacy.html): the Italian text is the legally binding one, the English one is a courtesy copy' . "\n"
    . '- [Terms of use](' . SITE_URL . "terms.html): the same\n"
    . "\n## Optional\n\n- [Source code](" . SOURCE_URL . "), MIT licence\n- [Logo guidelines and files](" . SITE_URL . "logos.php)\n- [Sitemap](" . SITE_URL . "sitemap.xml)\n- [Illerom](https://www.illerom.eu/llms.txt): the portal and every other project\n- [Contact](https://www.saveriomorelli.com/contact-me/)\n";
file_put_contents("$dir/llms.txt", $md);
echo "sitemap.xml, llms.txt\n";
