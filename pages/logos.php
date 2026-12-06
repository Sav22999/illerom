<?php /** How the names and logos of Illerom, SavOffice and the projects can be used, and their files (data/strings.php: lg_*). */
// a logo: its name, the 512-pixel PNG and, where there is one, the SVG (paths from the root of the site)
$logo = function (string $name, string $dir): ?array {
    $png = null;
    foreach (["$dir/icons/icon-512.png", "$dir/assets/icons/icon-512.png"] as $f) if (is_file(ROOT . "/$f")) { $png = $f; break; }
    if (!$png) return null;
    $svg = null;
    foreach (["$dir/icons/icon.svg", "$dir/assets/icons/icon.svg", "$dir/icons/favicon.svg", "$dir/assets/icons/favicon.svg"] as $f) if (is_file(ROOT . "/$f")) { $svg = $f; break; }
    return [$name, $png, $svg];
};
$groups = [
    [$t['lg_suite'], array_filter(array_map(fn($s) => $logo($projects[$s]['name'], $s), array_keys(array_filter($projects, fn($p) => ($p['suite'] ?? '') === 'savoffice'))))],
    [$t['lg_projects'], array_filter(array_map(fn($s) => $logo($projects[$s]['name'], $s), array_keys(array_filter($projects, fn($p) => !isset($p['suite'])))))],
];
// each group in alphabetical order
foreach ([0, 1] as $i) usort($groups[$i][1], fn($a, $b) => strcasecmp($a[0], $b[0]));
?>
<section class="wrap prose">
    <h1><?= e($t['lg_h1']) ?></h1>
    <p><?= e($t['lg_lede']) ?></p>
    <?php foreach ($t['lg_rules'] as [$h, $items]): ?>
        <h2><?= e($h) ?></h2>
        <?php if (count($items) === 1): ?>
            <p><?= e($items[0]) ?></p>
        <?php else: ?>
            <ul><?php foreach ($items as $x): ?><li><?= e($x) ?></li><?php endforeach; ?></ul>
        <?php endif; ?>
    <?php endforeach; ?>
    <p><a href="<?= e($site['contact']) ?>"><?= e($t['help_contact']) ?></a> · <a href="<?= $base ?>terms/"><?= e($t['terms_title']) ?></a></p>
    <p class="note"><?= e($t['lg_updated']) ?></p>
    <p><?= e($t['lg_so']) ?> <a href="/savoffice/logos/?lang=<?= $lang ?>"><?= e($t['lg_so_link']) ?></a>.</p>
    <?php readfile(ROOT . "/assets/brand/sheet-$lang.html"); // versions, colours, typeface, space, correct and wrong uses of Illerom and SavOffice (made with the brand files) ?>
</section>

<section class="wrap logos" aria-labelledby="logos-h">
    <h2 id="logos-h"><?= e($t['lg_files_h']) ?></h2>
    <p class="note"><?= e($t['lg_files_p']) ?></p>
    <?php foreach ($groups as [$h, $list]): ?>
        <h3><?= e($h) ?></h3>
        <ul class="logo-grid">
            <?php foreach ($list as [$name, $png, $svg]): ?>
                <li>
                    <img src="/<?= e($png) ?>" alt="<?= e($name) ?>" width="96" height="96" loading="lazy">
                    <strong><?= pname($name) ?></strong>
                    <span class="logo-get">
                        <a href="/<?= e($png) ?>" download="<?= e(strtolower(preg_replace('/\W+/', '-', $name))) ?>.png">PNG</a>
                        <?php if ($svg): ?><a href="/<?= e($svg) ?>" download="<?= e(strtolower(preg_replace('/\W+/', '-', $name))) ?>.svg">SVG</a><?php endif; ?>
                    </span>
                </li>
            <?php endforeach; ?>
        </ul>
    <?php endforeach; ?>
</section>
