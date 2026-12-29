<?php
/** OpenBistro — what changed in each version, from changelog.json. The number in the footer of the app leads here. */

declare(strict_types=1);

require __DIR__ . '/lib/page.php';

$lang = page_language();
$it = $lang === 'it';
$months = $it ? ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
page_open($lang, 'changelog.php', $it ? 'Novità di OpenBistro, versione per versione' : 'What’s new in OpenBistro, version by version', $it ? 'Cosa è cambiato in ogni versione di OpenBistro, il gestionale gratuito e open source per ristoranti.' : 'What changed in each version of OpenBistro, the free and open-source restaurant manager.');
?>
<section class="in log">
    <h1 class="twice"><?= $it ? 'Novità' : 'What’s new' ?></h1>
    <p class="sub"><?= $it ? 'Cosa è cambiato in ogni versione. Finché OpenBistro è in prova, il numero comincia con 0.' : 'What changed in each version. While OpenBistro is in testing, the number begins with 0.' ?></p>
<?php foreach (changelog() as $i => $c): [$y, $m, $d] = array_map('intval', explode('-', $c['date'])); ?>
    <article id="v<?= $c['v'] ?>">
        <header><h2><?= $c['v'] ?></h2><?php if (!$i): ?><sav-badge variant="success" appearance="soft" pill><?= $it ? 'Attuale' : 'Current' ?></sav-badge><?php endif; ?><time datetime="<?= $c['date'] ?>"><?= $d . ' ' . $months[$m - 1] . ' ' . $y ?></time></header>
        <ul><?php foreach ($c['items'] as $x): ?><li><?= htmlspecialchars($x[$it ? 1 : 0], ENT_NOQUOTES) ?></li><?php endforeach; ?></ul>
    </article>
<?php endforeach; ?>
</section>
<?php page_close($lang);
