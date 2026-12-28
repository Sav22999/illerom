<?php
/** OpenBistro — the help: the list of the guides and the questions; with ?guide=… one guide, step by step. Texts: lib/help.php. */

declare(strict_types=1);

require __DIR__ . '/lib/page.php';
require __DIR__ . '/lib/help.php';

$lang = page_language();
$t = HELP_TEXTS[$lang];
$home = './' . ($lang === 'it' ? '?lang=it' : '');
$order = array_merge(...array_values(array_map('array_keys', HELP)));
$all = array_merge(...array_values(HELP));
$one = $_GET['guide'] ?? '';
$one = is_string($one) && isset($all[$one]) ? $one : '';
$link = static fn(string $g = ''): string => help_url($g, $lang);
$tile = static fn(string $g): string => '<span class="tile c' . $all[$g][1] . '" aria-hidden="true">' . icon_svg($all[$g][0]) . '</span>';

/** A picture of the app: a phone, or a wider screen. */
$picture = static function (string $name, string $title) use ($lang): string {
    $file = "assets/help/$name-$lang.webp";
    [$w, $h] = getimagesize(__DIR__ . '/' . $file) ?: [0, 0];
    return $w ? '<img class="' . ($w > $h ? 'wide' : 'tall') . '" src="' . $file . '?v=' . filemtime(__DIR__ . '/' . $file) . "\" width=\"$w\" height=\"$h\" alt=\"" . htmlspecialchars($title, ENT_QUOTES) . '" loading="lazy">' : '';
};

if ($one !== '') {
    [$title, $about, $steps, $tips] = $t['guides'][$one];
    $next = $order[array_search($one, $order, true) + 1] ?? '';
    page_open($lang, 'help.php?guide=' . $one, "$title — OpenBistro", $about, data: help_data($one, $lang));
    ?>
<section class="in how">
    <p><a class="back" href="<?= $link() ?>"><?= icon_svg('chevron-left') . $t['all'] ?></a></p>
    <h1><?= $title ?></h1>
    <p class="sub"><?= $about ?></p>
    <ol class="walk"><?php foreach ($steps as $i => [$name, $text, $pic]): $img = $pic ? $picture("$one-$pic", $name) : ''; ?>

        <li id="step-<?= $i + 1 ?>"<?= $img === '' ? ' class="plain"' : (str_contains($img, 'class="wide"') ? ' class="wide"' : '') ?>><div><h2><?= $name ?></h2><p><?= str_replace(' {amount}', '', $text) ?></p></div><?= $img ?></li><?php endforeach; ?>

    </ol>
<?php if ($tips): ?>    <aside class="tips"><h2><?= $t['tips'] ?></h2><ul><?php foreach ($tips as $x): ?><li><?= $x ?></li><?php endforeach; ?></ul></aside>
<?php endif; ?>
    <p class="acts"><?php if ($next): ?><a class="button" href="<?= $link($next) ?>"><?= $t['next'] . ': ' . $t['guides'][$next][0] ?></a><?php endif; ?><a class="button plain" href="<?= $link() ?>"><?= $t['all'] ?></a></p>
</section>
<?php
    page_close($lang);
    exit;
}

page_open($lang, 'help.php', $t['title'], $t['description'], data: help_data('', $lang));
?>
<section class="in how">
    <h1><?= $t['h1'] ?></h1>
    <p class="sub"><?= $t['sub'] ?></p>
    <?= demo_film($lang) ?>

<?php foreach (HELP as $group => $guides): ?>
    <h2 id="<?= $group ?>"><?= $t['groups'][$group] ?></h2>
    <ul class="guides"><?php foreach ($guides as $g => $_): [$title, $about, $steps] = $t['guides'][$g]; ?>

        <li><a href="<?= $link($g) ?>"><?= $tile($g) ?><span><strong><?= $title ?></strong><span><?= $about ?></span><small><?= str_replace('{n}', (string)count($steps), $t['steps']) ?></small></span></a></li><?php endforeach; ?>

    </ul>
<?php endforeach; ?>
    <div id="faq">
        <h2><?= $t['faq_title'] ?></h2>
        <sav-accordion><?php foreach ($t['faq'] as [$ask, $answer]): ?>

            <sav-details><h3 slot="summary"><?= $ask ?></h3><p><?= $answer ?></p></sav-details><?php endforeach; ?>

        </sav-accordion>
        <p class="sub"><?= str_replace('{home}', $home, $t['other_q']) ?></p>
    </div>
    <div class="ask"><div><h2><?= $t['missing'] ?></h2><p><?= $t['missing_text'] ?></p></div><a class="button plain" href="https://www.saveriomorelli.com/contact-me/"><?= $t['write'] ?></a></div>
</section>
<?php page_close($lang);
