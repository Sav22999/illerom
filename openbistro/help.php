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

$device = help_device();
$q = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES);

/** A picture of the app on the device of the page; assets/site.js finds those of the others in data-shots. */
$picture = static function (string $name, string $title) use ($lang, $device): string {
    $shots = help_shots($name, $lang);
    if (!$shots) return '';
    [$src, $w, $h] = $shots[$device];
    return "<img src=\"$src\" width=\"$w\" height=\"$h\" alt=\"" . htmlspecialchars($title, ENT_QUOTES) . '" loading="lazy" data-shots="' . htmlspecialchars(json_encode($shots, JSON_UNESCAPED_SLASHES), ENT_QUOTES) . '">';
};

if ($one !== '') {
    [$title, $about, $steps, $tips] = $t['guides'][$one];
    $films = help_film($one, $lang);
    $next = $order[array_search($one, $order, true) + 1] ?? '';
    header('Vary: User-Agent', false); // the device the pictures start from
    page_open($lang, 'help.php?guide=' . $one, "$title — OpenBistro", $about, data: help_data($one, $lang));
    ?>
<section class="in how">
    <p><a class="back" href="<?= $link() ?>"><?= icon_svg('chevron-left') . $t['all'] ?></a></p>
    <h1><?= $title ?></h1>
    <p class="sub"><?= $about ?></p>
    <nav class="device" aria-label="<?= $t['device'] ?>"><span><?= $t['device'] ?></span><?php foreach (HELP_DEVICES as $d => [$icon]): ?><a href="<?= $link($one) ?>&amp;device=<?= $d ?>" data-value="<?= $d ?>" rel="nofollow"<?= $d === $device ? ' aria-current="true"' : '' ?>><?= icon_svg($icon) . $t['devices'][$d] ?></a><?php endforeach; ?></nav>
<?php if ($films): [$src, $poster, $w, $h] = $films[$device]; ?>    <figure class="film" id="film" data-shape="<?= $w > $h ? 'wide' : 'tall' ?>"><video src="<?= $src ?>" poster="<?= $poster ?>" width="<?= $w ?>" height="<?= $h ?>" controls muted playsinline preload="none" aria-label="<?= $q(str_replace('{title}', $title, $t['film_of'])) ?>" data-again="<?= $t['again'] ?>" data-films="<?= $q(json_encode(array_map(fn($f) => ['src' => $f[0], 'poster' => $f[1], 'ratio' => $f[2] > $f[3] ? '16:9' : '9:16', 'at' => $f[5]], $films), JSON_UNESCAPED_SLASHES)) ?>"></video><figcaption><?= $t['film_text'] ?></figcaption></figure>
<?php endif; ?>    <ol class="walk" data-device="<?= $device ?>"><?php foreach ($steps as $i => [$name, $text, $pic]): $img = $pic ? $picture("$one-$pic", $name) : ''; ?>

        <li id="step-<?= $i + 1 ?>"<?= $img === '' ? ' class="plain"' : '' ?>><div><h2><?= $name ?></h2><p><?= str_replace(' {amount}', '', $text) ?></p><?php if (isset($films[$device][5][$i + 1])): ?><a class="watch" href="#film" data-step="<?= $i + 1 ?>"><?= icon_svg('play') . $t['in_film'] ?></a><?php endif; ?></div><?= $img ?></li><?php endforeach; ?>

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
    <h1 class="twice"><?= $t['h1'] ?></h1>
    <p class="sub"><?= $t['sub'] ?></p>
    <?= demo_film($lang) ?>

    <h2 id="news"><?= $t['news_title'] ?></h2>
    <ul class="news"><?php foreach ($t['news'] as [$version, $g, $step, $title]): ?>

        <li><a href="<?= $link($g) . ($step ? "#step-$step" : '') ?>"><strong><?= $title ?></strong><small><?= $version ?></small></a></li><?php endforeach; ?>

    </ul>
    <p class="news-all"><a href="changelog.php<?= $lang === 'it' ? '?lang=it' : '' ?>"><?= $t['news_all'] ?></a></p>
<?php foreach (HELP as $group => $guides): ?>
    <h2 id="<?= $group ?>"><?= $t['groups'][$group] ?></h2>
    <ul class="guides"><?php foreach ($guides as $g => $_): [$title, $about, $steps] = $t['guides'][$g]; ?>

        <li><a href="<?= $link($g) ?>"><?= $tile($g) ?><span><strong><?= $title ?></strong><span><?= $about ?></span><small><?= str_replace('{n}', (string)count($steps), $t[help_film($g, $lang) ? 'with_film' : 'steps']) ?></small></span></a></li><?php endforeach; ?>

    </ul>
<?php endforeach; ?>
    <div id="faq">
        <h2><?= $t['faq_title'] ?></h2>
        <sav-accordion><?php foreach ($t['faq'] as [$ask, $answer]): ?>

            <sav-details><h3 slot="summary"><?= $ask ?></h3><p><?= $answer ?></p></sav-details><?php endforeach; ?>

        </sav-accordion>
        <p class="sub to-site"><?= str_replace('{home}', $home, $t['other_q']) ?></p>
    </div>
    <div class="ask"><div><h2><?= $t['missing'] ?></h2><p><?= $t['missing_text'] ?></p></div><a class="button plain" href="https://www.saveriomorelli.com/contact-me/"><?= $t['write'] ?></a></div>
</section>
<?php page_close($lang);
