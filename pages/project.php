<?php
$p = $projects[$slug];
$url = app_url($slug, $p);
$src = source_url($p, $site);
$open = $p['cat'] === 'games' ? $t['play'] : $t['open'];
$hasIcon = is_file(ROOT . "/assets/projects/$slug.png");
$files = $url !== '' ? computer_apps($slug, $p) : [];
$privacy = $p['privacy'] && $url ? $url . $p['privacy'] : '';
// same category first, then the others
$rel = array_filter($projects, fn($x, $k) => $k !== $slug && $x['cat'] === $p['cat'] && $x['url'] !== '', ARRAY_FILTER_USE_BOTH)
        + array_filter($projects, fn($x, $k) => $k !== $slug && $x['cat'] !== $p['cat'] && $x['url'] !== '', ARRAY_FILTER_USE_BOTH);
?>
<article>
    <section class="phero">
        <div class="wrap">
            <a class="back" href="<?= $base ?>"><?= icon('back') . e($t['back']) ?></a>
            <div class="phero-in">
            <span class="picon xl cat-<?= $p['cat'] ?>">
<?php if ($hasIcon): ?>
    <img src="<?= asset("projects/$slug.png") ?>" alt="" width="132" height="132"
         style="view-transition-name:p-<?= $slug ?>">
<?php else: ?>
    <span class="pbars"><?= bars(1) ?></span>
<?php endif; ?>
            </span>
                <div class="phero-text">
                    <span class="plevel"
                          title="<?= e($t['level_text'][$p['level']]) ?>"><?= bars($p['level']) ?><?= e($t['levels'][$p['level']]) ?></span>
                    <h1 style="--w:<?= max(array_map('mb_strlen', explode(' ', $p['name']))) ?>"><?= pname($p['name']) ?></h1>
                    <p class="lede"><?= e($p[$lang][0]) ?></p>
                    <?php if ($url !== ''): ?>
                        <div class="actions">
                            <sav-button size="lg" href="<?= e($url) ?>"><?= e($open) ?></sav-button>
                            <?php if ($p['play']): ?>
                                <sav-button size="lg" appearance="outline"
                                            href="https://play.google.com/store/apps/details?id=<?= e($p['play']) ?>">
                                    <span slot="prefix"><?= icon('phone') ?></span><?= e($t['gplay']) ?></sav-button>
                            <?php endif;
                            if ($src): ?>
                                <sav-button size="lg" appearance="outline" href="<?= e($src) ?>"><span
                                            slot="prefix"><?= icon('code') ?></span><?= e($t['source']) ?></sav-button>
                            <?php endif;
                            if ($files): ?>
                                <sav-button class="to-files" size="lg" appearance="outline" icon="download" href="#computer"><?= e($t['dl_go']) ?></sav-button>
                            <?php endif; ?>
                        </div>
                        <noscript><p><a href="<?= e($url) ?>"><?= e($open) ?></a><?php if ($src): ?> · <a
                                    href="<?= e($src) ?>"><?= e($t['source']) ?></a><?php endif; ?></p></noscript>
                        <?php if (is_external($url)): ?>
                            <p class="note"><?= e($t['elsewhere']) ?></p>
                        <?php endif; endif; ?>
                </div>
            </div>
        </div>
    </section>

    <div class="wrap pbody">
        <div class="ptext">
            <p class="intro"><?= e($p[$lang][1]) ?></p>
            <?php if ($p[$lang][2]): ?>
                <h2><?= e($t['features']) ?></h2>
                <ul class="ticks">
                    <?php foreach ($p[$lang][2] as $f): ?>
                        <li><?= e($f) ?></li>
                    <?php endforeach; ?>
                </ul>
            <?php endif;
            if ($files): ?>
                <h2 id="computer"><?= e($t['dl_title']) ?></h2>
                <div class="actions files">
                    <?php foreach ($files as $k => $file): ?>
                        <sav-button appearance="outline" icon="download" href="<?= e($file) ?>"><?= e($t['dl_os'][$k]) ?></sav-button>
                    <?php endforeach; ?>
                </div>
                <noscript><p><?php foreach ($files as $k => $file): ?><a href="<?= e($file) ?>"><?= e($t['dl_os'][$k]) ?></a> <?php endforeach; ?></p></noscript>
                <p class="note"><?= e(isset($files['windows']) ? $t['dl_need_all'] : $t['dl_need_mac']) ?></p>
                <?php $first = array_intersect_key($t['dl_first_on'], $files);
                if (!empty(native_config()['macNotarized'])) unset($first['mac']);
                if ($first): ?>
                    <p class="note"><?= e($t['dl_first'] . ' ' . implode(' ', $first)) ?></p>
                <?php endif;
            endif; ?>
        </div>
        <aside class="facts" aria-label="<?= e($t['card']) ?>">
            <h2><?= e($t['card']) ?></h2>
            <dl>
                <div>
                    <dt><?= e($t['r_level']) ?></dt>
                    <dd><?= e($t['levels'][$p['level']]) ?><small><?= e($t['level_text'][$p['level']]) ?></small></dd>
                </div>
                <div>
                    <dt><?= e($t['r_type']) ?></dt>
                    <dd><?= e($t['cat_one'][$p['cat']]) ?></dd>
                </div>
                <?php if ($url !== ''): ?>
                    <div>
                        <dt><?= e($t['r_where']) ?></dt>
                        <dd><?= e(implode(', ', systems($slug, $p, $t['web']))) ?></dd>
                    </div>
                    <div>
                        <dt><?= e($t['r_account']) ?></dt>
                        <dd><?= e($t['account'][$p['account']]) ?></dd>
                    </div>
                    <div>
                        <dt><?= e($t['r_offline']) ?></dt>
                        <dd><?= e($p['offline'] ? $t['yes_offline'] : $t['no_offline']) ?></dd>
                    </div>
                    <div>
                        <dt><?= e($t['r_langs']) ?></dt>
                        <dd><?= e(ucfirst(implode(', ', array_map(fn($l) => $t['lang_names'][$l], $p['langs'])))) ?></dd>
                    </div>
                    <div>
                        <dt><?= e($t['r_status']) ?></dt>
                        <dd><a href="<?= $base ?>status/#<?= $slug ?>"><?= e($t['see_status']) ?></a></dd>
                    </div>
                    <div>
                        <dt><?= e($t['r_license']) ?></dt>
                        <dd><?= e($t['open_source']) ?></dd>
                    </div>
                <?php endif; ?>
            </dl>
            <?php if ($privacy): ?>
                <a class="more" href="<?= e($privacy) ?>"><?= icon('lock') . e($t['privacy_of']) ?></a>
            <?php endif; ?>
        </aside>
    </div>

    <?php
    // the screenshots by device: prefix of the files, how many, proportions; only the ones there are
    $devices = array_filter(['mobile' => ['', (int)$p['shots'], '562:1000'], 'tablet' => ['t', (int)($p['tablet'] ?? 0), '1180:820'], 'desktop' => ['d', (int)($p['desk'] ?? 0), '1440:900']], fn($d) => $d[1] > 0);
    $strip = function (string $device, array $d) use ($slug, $p, $t): void { ?>
        <ul class="strip <?= $device ?>" tabindex="0" aria-label="<?= e($t['shots'] . ': ' . $t['devices'][$device]) ?>">
            <?php for ($i = 1; $i <= $d[1]; $i++):
                $file = asset("projects/$slug/{$d[0]}$i.jpg");
                $alt = sprintf($t['shot_alt'], $p['name'], $i) . ' (' . $t['devices'][$device] . ')'; ?>
                <li>
                    <sav-image zoom src="<?= $file ?>" alt="<?= e($alt) ?>" ratio="<?= $d[2] ?>"
                               data-zoom-label="<?= e($t['zoom'] . ': ' . $alt) ?>"></sav-image>
                    <noscript><img src="<?= $file ?>" alt="<?= e($alt) ?>" loading="lazy"></noscript>
                </li>
            <?php endfor; ?>
        </ul>
    <?php };
    if ($devices): ?>
        <section class="shots" aria-labelledby="shots-h">
            <div class="wrap"><h2 id="shots-h"><?= e($t['shots']) ?></h2></div>
            <?php if (count($devices) > 1): ?>
                <sav-tabs appearance="segmented" id="shots">
                    <?php foreach ($devices as $k => $d): ?>
                        <sav-tab name="<?= $k ?>" label="<?= e($t['devices'][$k]) ?>"><?php $strip($k, $d) ?></sav-tab>
                    <?php endforeach; ?>
                </sav-tabs>
            <?php else:
                $strip(key($devices), current($devices));
            endif; ?>
        </section>
    <?php endif;

    // how it was made (data/stories/<slug>.php): the steps of the design, with their pictures, and the documents
    $story = is_file(ROOT . "/data/stories/$slug.php") ? require ROOT . "/data/stories/$slug.php" : null;
    if ($story): $s = $story[$lang]; ?>
        <section class="story" aria-labelledby="story-h">
            <div class="wrap">
                <h2 id="story-h"><?= e($s['title']) ?></h2>
                <p class="story-lede"><?= e($s['lede']) ?></p>
                <sav-timeline label="<?= e($s['title']) ?>">
                    <?php foreach ($s['steps'] as [$heading, $time, $ic, $paras, $pics]): ?>
                        <sav-timeline-item heading="<?= e($heading) ?>" time="<?= e($time) ?>" icon="<?= e($ic) ?>" variant="primary">
                            <?php foreach ($paras as $para): ?><p><?= e($para) ?></p><?php endforeach; ?>
                            <?php if ($pics): ?>
                                <ul class="dstrip" tabindex="0" aria-label="<?= e($heading) ?>">
                                    <?php foreach ($pics as $name => $alt):
                                        [$w, $h] = $story['img'][$name];
                                        $file = asset("projects/$slug/design/$name.jpg"); ?>
                                        <li style="--r:<?= round($w / $h, 3) ?>">
                                            <sav-image zoom fit="contain" src="<?= $file ?>" alt="<?= e($alt) ?>" ratio="<?= "$w:$h" ?>"
                                                       caption="<?= e($alt) ?>" data-zoom-label="<?= e($t['zoom'] . ': ' . $alt) ?>"></sav-image>
                                            <noscript><img src="<?= $file ?>" alt="<?= e($alt) ?>" loading="lazy"></noscript>
                                        </li>
                                    <?php endforeach; ?>
                                </ul>
                            <?php endif; ?>
                        </sav-timeline-item>
                    <?php endforeach; ?>
                </sav-timeline>

                <h2 class="docs-h"><?= e($s['docs_title']) ?></h2>
                <p class="story-lede"><?= e($s['docs_text']) ?></p>
                <ul class="docs">
                    <?php foreach ($story['docs'] as $file => $pages): [$name, $what] = $s['docs'][$file]; ?>
                        <li>
                            <sav-card>
                                <span slot="header" class="doc-h"><?= e($name) ?><small><?= e(sprintf($s['pages'], $pages)) ?></small></span>
                                <p><?= e($what) ?></p>
                                <sav-button slot="footer" appearance="outline" icon="download" href="<?= asset("projects/$slug/docs/$file") ?>"
                                            target="_blank"><?= e($s['download']) ?></sav-button>
                            </sav-card>
                        </li>
                    <?php endforeach; ?>
                </ul>
            </div>
        </section>
    <?php endif; ?>
</article>

<section class="wrap rel">
    <h2><?= e($t['related']) ?></h2>
    <ul class="grid">
        <?php foreach (array_slice($rel, 0, 3, true) as $s => $p) require ROOT . '/include/card.php'; ?>
    </ul>
</section>
