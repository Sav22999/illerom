<?php
/** OpenBistro — the guidelines of the logo: its versions and when to use each, colours, space, sizes, what to avoid; with the files to download (brand/, drawn by tools/build-logos.py). */

declare(strict_types=1);

require __DIR__ . '/lib/page.php';

$lang = page_language();
$it = $lang === 'it';
$w = fn(string $en, string $itText): string => $it ? $itText : $en;
$zip = round(filesize(__DIR__ . '/brand/openbistro-logos.zip') / 1024);

/** [name of the files, name, when it is used, ratio, versions: light, dark, one colour] */
$versions = [
    ['lockup', $w('Icon and name', 'Icona e nome'), $w('The usual choice: the top of a page, a document, a poster, a slide.', 'La scelta di sempre: in cima a una pagina, su un documento, una locandina, una slide.'), '733 / 160', ['', '-dark', '-mono', '-mono-dark']],
    ["lockup-payoff-$lang", $w('With the payoff', 'Con il payoff'), $w('Where OpenBistro is seen for the first time and there is room to read what it does. Not under 280 px of width.', 'Dove OpenBistro si vede per la prima volta e c’è spazio per leggere cosa fa. Non sotto i 280 px di larghezza.'), $it ? '987 / 160' : '977 / 160', ['', '-dark']],
    ['icon', $w('Icon', 'Icona'), $w('In small or square spaces: the icon of an app, a profile picture, a favicon. Only where it is already clear that it is OpenBistro.', 'Negli spazi piccoli o quadrati: icona di un’app, immagine del profilo, favicon. Solo dove è già chiaro che si tratta di OpenBistro.'), '1 / 1', ['', '-mono', '-mono-dark']],
    ['name', $w('Name', 'Nome'), $w('When the icon is already there beside it, or a line of logos has room only for words.', 'Quando l’icona è già lì accanto, o in una fila di loghi c’è posto solo per le parole.'), '671 / 136', ['', '-dark', '-mono', '-mono-dark']],
];
$kind = ['' => $w('For light backgrounds', 'Per fondi chiari'), '-dark' => $w('For dark backgrounds', 'Per fondi scuri'), '-mono' => $w('One colour, black', 'Un colore, nero'), '-mono-dark' => $w('One colour, white', 'Un colore, bianco')];
$colours = [
    [$w('Coral', 'Corallo'), '#FF6B52', '255, 107, 82', $w('The first tile, and “Open” on dark backgrounds.', 'La prima tessera, e «Open» sui fondi scuri.')],
    [$w('Yellow', 'Giallo'), '#FFC94D', '255, 201, 77', $w('The tile of the glass, and what asks for attention.', 'La tessera del calice, e ciò che chiede attenzione.')],
    [$w('Teal', 'Verde petrolio'), '#1F4B57', '31, 75, 87', $w('The tile of the B, and “Bistro” on light backgrounds.', 'La tessera della B, e «Bistro» sui fondi chiari.')],
    [$w('Cream', 'Crema'), '#FFF0DA', '255, 240, 218', $w('The tile of the dish, and “Bistro” on dark backgrounds.', 'La tessera della portata, e «Bistro» sui fondi scuri.')],
    [$w('Dark coral', 'Corallo scuro'), '#C8402A', '200, 64, 42', $w('Only for “Open” on light backgrounds: the coral would be hard to read.', 'Solo per «Open» sui fondi chiari: il corallo si leggerebbe male.')],
];
$wrong = [
    ['stretch', $w('Do not stretch or squeeze it.', 'Non allargarlo e non schiacciarlo.')], ['turn', $w('Do not turn it.', 'Non ruotarlo.')], ['tint', $w('Do not change its colours.', 'Non cambiarne i colori.')],
    ['shadow', $w('No shadows, outlines or glows.', 'Niente ombre, contorni o bagliori.')], ['faint', $w('Not on a background where it is hard to read.', 'Non su un fondo dove si legge male.')], ['order', $w('Do not put its parts in another order.', 'Non mettere le sue parti in un altro ordine.')],
];

page_open($lang, 'logos.php', $w('OpenBistro logo: guidelines and files', 'Logo di OpenBistro: linee guida e file'), $w('How to use the OpenBistro logo: versions, colours, clear space, minimum sizes and what to avoid. SVG and PNG files to download.', 'Come usare il logo di OpenBistro: versioni, colori, spazio di rispetto, dimensioni minime e cosa evitare. File SVG e PNG da scaricare.'));
?>
<section class="in guide">
    <nav class="toc" aria-label="<?= $w('On this page', 'In questa pagina') ?>"><?php foreach (['versions' => $w('Versions', 'Versioni'), 'backgrounds' => $w('Backgrounds', 'Fondi'), 'space' => $w('Space and size', 'Spazio e misure'), 'colours' => $w('Colours', 'Colori'), 'avoid' => $w('What to avoid', 'Cosa evitare'), 'name' => $w('The name', 'Il nome'), 'use' => $w('Who can use it', 'Chi può usarlo')] as $k => $x): ?><a href="#<?= $k ?>"><?= $x ?></a><?php endforeach; ?></nav>
    <div class="body">
        <h1><?= $w('The logo', 'Il logo') ?></h1>
        <p class="sub"><?= $w('Four tiles of a mosaic: the O and the B of the name, a glass and a dish being served. Here is how to use it, and the files.', 'Quattro tessere di un mosaico: la O e la B del nome, un calice e una portata servita. Qui trovi come usarlo, e i file.') ?></p>
        <p class="acts"><a class="button" href="brand/openbistro-logos.zip" download><?= $w('Download all the files', 'Scarica tutti i file') ?> (<?= $zip ?> kB)</a></p>

        <section id="versions">
            <h2><?= $w('Versions', 'Versioni') ?></h2>
            <p><?= $w('Use the SVG file whenever you can: it is sharp at every size. The PNG has a transparent background.', 'Usa il file SVG ogni volta che puoi: è nitido a ogni misura. Il PNG ha lo sfondo trasparente.') ?></p>
<?php foreach ($versions as [$f, $name, $when, $ratio, $all]): ?>
            <article>
                <h3><?= $name ?></h3>
                <p><?= $when ?></p>
                <ul class="files<?= $f === 'icon' ? ' three' : '' ?>"><?php foreach ($all as $k): $file = "brand/openbistro-$f$k"; ?>

                    <li><span class="on <?= str_contains($k, 'dark') ? 'dark' : 'light' ?>"><img src="<?= $file ?>.svg" alt="<?= "$name, " . mb_strtolower($kind[$k]) ?>" style="aspect-ratio:<?= $ratio ?>" loading="lazy"></span><span class="get"><b><?= $f === 'icon' && $k === '' ? $w('For every background', 'Per ogni fondo') : $kind[$k] ?></b><span><a href="<?= $file ?>.svg" download>SVG<span class="sr"> <?= "$name, {$kind[$k]}" ?></span></a><a href="<?= $file ?>.png" download>PNG<span class="sr"> <?= "$name, {$kind[$k]}" ?></span></a></span></span></li><?php endforeach; ?>

                </ul>
            </article>
<?php endforeach; ?>
        </section>

        <section id="backgrounds">
            <h2><?= $w('On which background', 'Su quale fondo') ?></h2>
            <ul>
                <li><?= $w('White, cream and other light colours: the version for light backgrounds.', 'Bianco, crema e altri colori chiari: la versione per fondi chiari.') ?></li>
                <li><?= $w('Teal, black and other dark colours: the version for dark backgrounds.', 'Verde petrolio, nero e altri colori scuri: la versione per fondi scuri.') ?></li>
                <li><?= $w('Photos, bright colours and prints in one ink: the version in one colour, white or black, whichever is read better.', 'Foto, colori accesi e stampe a un solo inchiostro: la versione a un colore, bianca o nera, quella che si legge meglio.') ?></li>
            </ul>
        </section>

        <section id="space">
            <h2><?= $w('Space and size', 'Spazio e misure') ?></h2>
            <p><?= $w('Around the logo leave at least half a tile free, a quarter of the height of the icon: no text, edges or other logos in there.', 'Intorno al logo lascia libera almeno mezza tessera, un quarto dell’altezza dell’icona: lì dentro niente testi, bordi o altri loghi.') ?></p>
            <figure class="room"><span class="on light"><span class="clear"><img src="brand/openbistro-lockup.svg" width="733" height="160" alt="<?= $w('The logo with the free space around it', 'Il logo con lo spazio libero intorno') ?>" loading="lazy"></span></span></figure>
            <div class="scroll"><table>
                <thead><tr><th><?= $w('Version', 'Versione') ?></th><th><?= $w('On screen, not under', 'Su schermo, non sotto') ?></th><th><?= $w('In print, not under', 'In stampa, non sotto') ?></th></tr></thead>
                <tbody>
                    <tr><td><?= $w('Icon', 'Icona') ?></td><td>16 px</td><td>5 mm</td></tr>
                    <tr><td><?= $w('Icon and name', 'Icona e nome') ?></td><td><?= $w('110 px wide', '110 px di larghezza') ?></td><td>25 mm</td></tr>
                    <tr><td><?= $w('With the payoff', 'Con il payoff') ?></td><td><?= $w('280 px wide', '280 px di larghezza') ?></td><td>60 mm</td></tr>
                    <tr><td><?= $w('Name', 'Nome') ?></td><td><?= $w('70 px wide', '70 px di larghezza') ?></td><td>16 mm</td></tr>
                </tbody>
            </table></div>
        </section>

        <section id="colours">
            <h2><?= $w('Colours', 'Colori') ?></h2>
            <ul class="swatches"><?php foreach ($colours as [$n, $hex, $rgb, $use]): ?>

                <li><i style="background:<?= $hex ?>" aria-hidden="true"></i><div><h3><?= $n ?></h3><p><?= $use ?></p><p class="codes"><code><?= $hex ?></code><sav-copy-button value="<?= $hex ?>" label="<?= $w('Copy', 'Copia') . ' ' . $hex ?>"></sav-copy-button><code>rgb(<?= $rgb ?>)</code></p></div></li><?php endforeach; ?>

            </ul>
        </section>

        <section id="avoid">
            <h2><?= $w('What to avoid', 'Cosa evitare') ?></h2>
            <ul class="wrong"><?php foreach ($wrong as [$k, $x]): ?>

                <li><span class="on light w-<?= $k ?>" aria-hidden="true"><?php if ($k === 'order'): ?><img src="brand/openbistro-name.svg" alt="" loading="lazy"><img src="brand/openbistro-icon.svg" alt="" loading="lazy"><?php else: ?><img src="brand/openbistro-lockup.svg" alt="" loading="lazy"><?php endif; ?></span><p><?= $x ?></p></li><?php endforeach; ?>

            </ul>
        </section>

        <section id="name">
            <h2><?= $w('The name', 'Il nome') ?></h2>
            <p><?= $w('In a text it is written <strong>OpenBistro</strong>: one word, with a capital O and a capital B, in the font and colour of the text around it. Not “Open Bistro”, “Openbistro” or “OPENBISTRO”.', 'In un testo si scrive <strong>OpenBistro</strong>: una parola sola, con la O e la B maiuscole, nel carattere e nel colore del testo intorno. Non «Open Bistro», «Openbistro» o «OPENBISTRO».') ?></p>
            <p><?= $w('The letters of the logo are drawn with Inter, a free font. Do not write the name again to make a logo of it: use the files.', 'Le lettere del logo sono disegnate con Inter, un carattere libero. Non riscrivere il nome per farne un logo: usa i file.') ?></p>
        </section>

        <section id="use">
            <h2><?= $w('Who can use it', 'Chi può usarlo') ?></h2>
            <p><?= $w('Everyone, to talk about OpenBistro: an article, a review, a list of tools, a venue that says which app it uses.', 'Chiunque, per parlare di OpenBistro: un articolo, una recensione, un elenco di strumenti, un locale che dice quale app usa.') ?></p>
            <p><?= $w('The code is free, under the MIT licence; the name and the logo identify this project. Do not use them as the logo of your own product or of a changed version, nor to suggest that OpenBistro supports or guarantees you. The <a href="terms.html#en">terms of use</a> say so too.', 'Il codice è libero, con licenza MIT; il nome e il logo identificano questo progetto. Non usarli come logo di un tuo prodotto o di una versione modificata, né per far credere che OpenBistro ti sostenga o garantisca per te. Lo dicono anche i <a href="terms.html">termini d’uso</a>.') ?></p>
        </section>
    </div>
</section>
<?php page_close($lang);
