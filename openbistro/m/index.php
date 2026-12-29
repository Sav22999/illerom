<?php
/** OpenBistro — the public menu of a venue: m/<address>. Drawn here in full, so that it is read also without JavaScript and by search engines. */

declare(strict_types=1);

require dirname(__DIR__) . '/lib/public.php';

$path = page_path('m');
if (preg_match('~^([^/]+)/book$~', $path, $m)) {
    $slug = $m[1];
    require __DIR__ . '/book.php';
    exit;
}
$up = str_repeat('../', 1 + substr_count($path, '/'));
$v = public_venue($path);
if (!$v) page_missing($up);

$lang = page_lang($v);
$ui = $lang === 'it' ? 'it' : 'en';
$x = PUBLIC_TEXTS[$ui];
$second = $lang === $v['lang2'];
$dishLang = $second ? $v['lang2'] : $v['lang'];
$menu = public_menu($v, $second);
$url = public_url($v);
$here = $url . ($lang === $v['lang'] ? '' : "?lang=$lang");
$title = $x['menu'] . ' · ' . $v['name'] . ($v['city'] !== '' ? ', ' . $v['city'] : '');
$text = $v['about'] !== '' ? $v['about'] : strtr($x['desc'], ['{v}' => $v['name']]);
$photos = array_filter(array_merge(...array_map(fn($c) => array_column($c['items'], 'image'), $menu ?: [['items' => []]])));
$image = $photos ? app_url() . reset($photos) : app_url() . 'og-image.png';

$types = ['restaurant' => 'Restaurant', 'pizzeria' => 'Restaurant', 'bar' => 'BarOrPub', 'cafe' => 'CafeOrCoffeeShop', 'pub' => 'BarOrPub', 'streetfood' => 'FastFoodRestaurant'];
$d = CURRENCY_DIGITS[$v['currency']] ?? 2;
$week = [];
foreach (hours_of($v) as $n => $spans) foreach ($spans as [$a, $b]) $week[] = ['@type' => 'OpeningHoursSpecification', 'dayOfWeek' => 'https://schema.org/' . PUBLIC_TEXTS['en']['days'][$n], 'opens' => $a, 'closes' => $b];
// the special days of the next two months; closed is written as opening and closing at midnight
$soon = array_values(array_filter(specials_of($v), fn($s) => $s['from'] <= venue_now($v)->modify('+60 days')->format('Y-m-d') && $s['to'] >= venue_now($v)->format('Y-m-d')));
$special = [];
foreach ($soon as $s) foreach ($s['hours'] ?: [['00:00', '00:00']] as [$a, $b]) $special[] = ['@type' => 'OpeningHoursSpecification', 'validFrom' => $s['from'], 'validThrough' => $s['to'], 'opens' => $a, 'closes' => $b];
$data = array_filter(['@context' => 'https://schema.org', '@type' => $types[$v['kind']] ?? 'FoodEstablishment', 'name' => $v['name'], 'description' => $v['about'], 'url' => $url, 'telephone' => $v['phone'], 'sameAs' => $v['website'], 'currenciesAccepted' => $v['currency'],
    'address' => $v['address'] !== '' || $v['city'] !== '' ? array_filter(['@type' => 'PostalAddress', 'streetAddress' => $v['address'], 'addressLocality' => $v['city']]) : null, 'openingHoursSpecification' => $week, 'specialOpeningHoursSpecification' => $special,
    'hasMenu' => ['@type' => 'Menu', 'url' => $here, 'inLanguage' => $dishLang, 'hasMenuSection' => array_map(fn($c) => ['@type' => 'MenuSection', 'name' => $c['name'], 'hasMenuItem' => array_map(fn($i) => array_filter(['@type' => 'MenuItem', 'name' => $i['name'], 'description' => $i['description'],
        'image' => $i['image'] ? app_url() . $i['image'] : null, 'suitableForDiet' => in_array('vegan', $i['tags'], true) ? 'https://schema.org/VeganDiet' : (in_array('vegetarian', $i['tags'], true) ? 'https://schema.org/VegetarianDiet' : null),
        'offers' => ['@type' => 'Offer', 'price' => number_format($i['price'] / 10 ** $d, $d, '.', ''), 'priceCurrency' => $v['currency'], 'availability' => 'https://schema.org/' . ($i['soldOut'] ? 'OutOfStock' : 'InStock')]]), $c['items'])], $menu)]]);

$extra = '<link rel="canonical" href="' . e($here) . '"><meta property="og:type" content="website"><meta property="og:url" content="' . e($here) . '"><meta property="og:title" content="' . e($title) . '"><meta property="og:description" content="' . e($text) . '"><meta property="og:image" content="' . e($image) . '"><meta name="twitter:card" content="summary_large_image">';
if ($v['lang2'] !== '') foreach ([$v['lang'], $v['lang2']] as $l) $extra .= '<link rel="alternate" hreflang="' . $l . '" href="' . e($url . ($l === $v['lang'] ? '' : "?lang=$l")) . '">';
$extra .= '<script type="application/ld+json">' . json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>';
page_top($lang, $x, ['title' => $title, 'description' => $text, 'index' => (bool)$v['menu_index'], 'up' => $up, 'extra' => $extra]);
?>
<a class="skip" href="#menu"><?= $x['skip'] ?></a>
<header class="venue"><div class="page">
    <nav class="langs" aria-label="<?= $x['lang'] ?>"><?php foreach (page_langs($v) as $l): ?><a href="?lang=<?= $l ?>" hreflang="<?= $l ?>" lang="<?= $l ?>"<?= $l === $lang ? ' aria-current="true"' : '' ?>><?= language_name($l) ?></a><?php endforeach; ?></nav>
    <?= venue_head($v, $lang, $x, $dishLang) ?>
<?php if (takes_bookings($v)): ?>    <p><a class="button book" href="<?= e($v['slug']) ?>/book?lang=<?= $ui ?>"><?= icon_svg('calendar-days') . $x['book'] ?></a></p>
<?php endif; ?>
</div></header>
<?php if (count($menu) > 1): ?><nav class="cats" aria-label="<?= $x['categories'] ?>"><div class="page"><?php foreach ($menu as $c): ?><a href="#c<?= $c['id'] ?>"<?= $dishLang === $lang ? '' : " lang=\"$dishLang\"" ?>><?= e($c['name']) ?></a><?php endforeach; ?></div></nav>
<?php endif; ?><main id="menu" class="page">
<?php if ($menu): ?>
    <details class="filters" hidden><summary><?= icon_svg('sliders') . $x['filter'] ?><span class="n"></span></summary>
        <p><b><?= $x['without'] ?></b></p><div data-filter="al" data-label="<?= $x['without'] ?>"><?php foreach (ALLERGENS as $a): ?><span data-value="<?= $a ?>"><?= ucfirst($x['al'][$a]) ?></span><?php endforeach; ?></div>
        <p><b><?= $x['only'] ?></b></p><div data-filter="tags" data-label="<?= $x['only'] ?>"><?php foreach (['vegetarian', 'vegan'] as $a): ?><span data-value="<?= $a ?>"><?= $x['tag'][$a] ?></span><?php endforeach; ?></div>
        <p class="muted small"><?= $x['filter_note'] ?></p></details>
    <?= menu_html($menu, $v, $lang, $x, $up, $dishLang) ?>

    <p class="nothing" hidden role="status"><?= $x['nothing'] ?></p>
    <p class="note"><?= $x['allergy_note'] ?></p>
<?php else: ?>
    <p class="note"><?= $x['empty'] ?></p>
<?php endif;
if ($week): $today = (int)venue_now($v)->format('N') - 1; ?>
    <section class="cat"><h2><?= $x['hours'] ?></h2><dl class="week"><?php foreach (hours_of($v) as $n => $spans): ?><div<?= $n === $today ? ' class="today"' : '' ?>><dt><?= $x['days'][$n] ?></dt><dd><?= $spans ? implode(', ', array_map(fn($s) => $s[0] . '–' . $s[1], $spans)) : $x['closed'] ?></dd></div><?php endforeach; ?></dl></section>
<?php endif;
if ($soon): ?>
    <section class="cat"><h2><?= $x['special'] ?></h2><dl class="week special"><?php foreach ($soon as $s): ?><div><dt><?= special_days($s, $x) . ($s['note'] !== '' ? '<small>' . e($s['note']) . '</small>' : '') ?></dt><dd><?= $s['hours'] ? implode(', ', array_map(fn($p) => $p[0] . '–' . $p[1], $s['hours'])) : $x['closed'] ?></dd></div><?php endforeach; ?></dl></section>
<?php endif; ?>
</main>
<?php
page_end($lang, $x, $up);
