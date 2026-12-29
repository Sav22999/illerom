<?php
/** OpenBistro — the page of a table, from its QR code: t/<code>. The menu, and where the venue allows it the order, the waiter and the bill. */

declare(strict_types=1);

require dirname(__DIR__) . '/lib/public.php';

const TABLE_TEXTS = [
    'en' => ['at' => 'Table {n}', 'seat' => 'seat {n}', 'shared' => 'Scan the code of your seat to order.', 'add' => 'Add', 'add_one' => 'Add {d}', 'your' => 'Your order', 'send' => 'Send the order', 'send_n' => 'Order', 'total' => 'Total', 'note' => 'Note for the kitchen', 'note_ph' => 'e.g. without onion', 'how_many' => 'How many?', 'choose' => 'choose one', 'any' => 'as many as you like', 'close' => 'Close', 'cancel' => 'Cancel', 'remove' => 'Remove', 'done' => 'Done', 'change' => 'Change', 'leave_out' => 'Leave something out', 'without' => 'No {x}', 'which' => 'How many change?', 'all_n' => 'All {n}', 'only_one' => 'Only one', 'only_some' => 'Only some',
        'sent' => 'Order sent', 'sent_t' => 'A waiter is about to confirm it.', 'sent_t2' => 'The kitchen has received it.', 'number' => 'Your number on the screen:', 'dishes' => 'Dishes', 'cover' => 'Cover charge', 'service' => 'Service', 'subtotal' => 'Subtotal', 'discount' => 'Discount', 'discount_pc' => '{n}% discount', 'each' => '{a} per person', 'to_count' => 'to be added when the staff has counted you', 'not_now' => 'Not now', 'so_far' => 'At your table', 'so_far_t' => 'What this table has ordered so far.', 'not_yet' => 'What is still to confirm is not in the total.', 'waiter' => 'Call the waiter', 'bill' => 'Ask for the bill', 'called_waiter' => 'A waiter is coming.', 'called_bill' => 'The bill is on its way.', 'staff' => 'If you have an allergy, always tell the staff before ordering.',
        's' => ['asked' => 'To confirm', 'held' => 'Later', 'sent' => 'Being prepared', 'ready' => 'Coming', 'served' => 'Served', 'cancelled' => 'Not available'],
        'e' => ['item_gone' => 'The menu has just changed: look at your order again.', 'item_sold_out' => 'One of these dishes has just run out.', 'item_not_now' => 'One of these dishes cannot be ordered at this time: remove it, or call the waiter.', 'option_missing' => 'Something is still to be chosen.', 'too_many' => 'Too many dishes in one go: call the waiter.', 'slow_down' => 'Too many requests: wait a little, or call the waiter.', 'guest_off' => 'For now orders are taken by the staff.', 'not_found' => 'This code is no longer valid: call the waiter.', 'order_closed' => 'The bill of this table is closed. Thank you!', 'network' => 'No connection: check the network and try again.', 'server' => 'Something went wrong: try again, or call the waiter.']],
    'it' => ['at' => 'Tavolo {n}', 'seat' => 'posto {n}', 'shared' => 'Per ordinare inquadra il codice del tuo posto.', 'add' => 'Aggiungi', 'add_one' => 'Aggiungi {d}', 'your' => 'Il tuo ordine', 'send' => 'Manda l’ordine', 'send_n' => 'Ordina', 'total' => 'Totale', 'note' => 'Nota per la cucina', 'note_ph' => 'Es. senza cipolla', 'how_many' => 'Quanti?', 'choose' => 'a scelta', 'any' => 'quanti ne vuoi', 'close' => 'Chiudi', 'cancel' => 'Annulla', 'remove' => 'Togli', 'done' => 'Fatto', 'change' => 'Modifica', 'leave_out' => 'Togli un ingrediente', 'without' => 'Senza {x}', 'which' => 'Quanti ne cambi?', 'all_n' => 'Tutti e {n}', 'only_one' => 'Solo uno', 'only_some' => 'Solo alcuni',
        'sent' => 'Ordine mandato', 'sent_t' => 'Un cameriere sta per confermarlo.', 'sent_t2' => 'La cucina l’ha ricevuto.', 'number' => 'Il tuo numero sullo schermo:', 'dishes' => 'Piatti', 'cover' => 'Coperto', 'service' => 'Servizio', 'subtotal' => 'Subtotale', 'discount' => 'Sconto', 'discount_pc' => 'sconto {n}%', 'each' => '{a} a persona', 'to_count' => 'si aggiunge quando lo staff conta quanti siete', 'not_now' => 'Non ora', 'so_far' => 'Al tuo tavolo', 'so_far_t' => 'Cosa ha ordinato questo tavolo finora.', 'not_yet' => 'Quello che è da confermare non è ancora nel totale.', 'waiter' => 'Chiama il cameriere', 'bill' => 'Chiedi il conto', 'called_waiter' => 'Un cameriere sta arrivando.', 'called_bill' => 'Il conto sta arrivando.', 'staff' => 'Se hai un’allergia, dillo sempre allo staff prima di ordinare.',
        's' => ['asked' => 'Da confermare', 'held' => 'Più tardi', 'sent' => 'In preparazione', 'ready' => 'In arrivo', 'served' => 'Servito', 'cancelled' => 'Non disponibile'],
        'e' => ['item_gone' => 'Il menu è appena cambiato: ricontrolla l’ordine.', 'item_sold_out' => 'Uno di questi piatti è appena finito.', 'item_not_now' => 'Uno di questi piatti non si può ordinare a quest’ora: toglilo, o chiama il cameriere.', 'option_missing' => 'Manca ancora una scelta.', 'too_many' => 'Troppi piatti in una volta: chiama il cameriere.', 'slow_down' => 'Troppe richieste: aspetta un po’, o chiama il cameriere.', 'guest_off' => 'Per ora le ordinazioni le prende lo staff.', 'not_found' => 'Questo codice non vale più: chiama il cameriere.', 'order_closed' => 'Il conto di questo tavolo è chiuso. Grazie!', 'network' => 'Manca la connessione: controlla la rete e riprova.', 'server' => 'Qualcosa non ha funzionato: riprova, o chiama il cameriere.']],
];

$code = page_path('t');
$up = str_repeat('../', 1 + substr_count($code, '/'));
$found = credentials() ? find_guest_table($code) : null;
if (!$found) page_missing($up);
[$v, $table, $o, $seat] = $found;
$orders = (int)$v['table_orders'] > 0;
if (!$orders && !$v['menu_public']) page_missing($up);

$lang = page_lang($v);
$ui = $lang === 'it' ? 'it' : 'en';
$x = PUBLIC_TEXTS[$ui];
$tx = TABLE_TEXTS[$ui];
$second = $lang === $v['lang2'];
$dishLang = $second ? $v['lang2'] : $v['lang'];
$menu = public_menu($v, $second);
$name = strtr($tx['at'], ['{n}' => $table['name']]) . ($seat ? ', ' . strtr($tx['seat'], ['{n}' => (string)$seat]) : '');
$title = $name . ' · ' . $v['name'];
// the choices keep the names of the menu in its first language: with those the order is written
$items = [];
foreach ($menu as $c) foreach ($c['items'] as $i) if (!$i['soldOut']) $items[$i['id']] = ['name' => $i['name'], 'price' => $i['price'], 'options' => $i['options'], 'ingredients' => $i['ingredients'], 'times' => $i['times']];
page_top($lang, $x, ['title' => $title, 'description' => strtr($x['desc'], ['{v}' => $v['name']]), 'up' => $up]);
?>
<a class="skip" href="#menu"><?= $x['skip'] ?></a>
<header class="venue"><div class="page">
    <nav class="langs" aria-label="<?= $x['lang'] ?>"><?php foreach (page_langs($v) as $l): ?><a href="?lang=<?= $l ?>" hreflang="<?= $l ?>" lang="<?= $l ?>"<?= $l === $lang ? ' aria-current="true"' : '' ?>><?= language_name($l) ?></a><?php endforeach; ?></nav>
    <p class="at"><?= icon_svg('armchair') . e($name) ?></p>
    <h1><?= e($v['name']) ?></h1>
<?php if ($orders): ?>    <p class="calls sav-theme-dark" hidden></p>
<?php elseif ($table['shared'] && !$seat): ?>    <p class="about"><?= $tx['shared'] ?></p>
<?php endif; ?>
</div></header>
<?php if (count($menu) > 1): ?><nav class="cats" aria-label="<?= $x['categories'] ?>"><div class="page"><?php foreach ($menu as $c): ?><a href="#c<?= $c['id'] ?>"<?= $dishLang === $lang ? '' : " lang=\"$dishLang\"" ?>><?= e($c['name']) ?></a><?php endforeach; ?></div></nav>
<?php endif; ?><main id="menu" class="page"<?php if ($orders): ?> data-table="<?= e(json_encode(['token' => $code, 'api' => $up . 'api/index.php', 'lang' => $ui, 'locale' => $ui === 'it' ? 'it-IT' : 'en-GB', 'currency' => $v['currency'], 'digits' => CURRENCY_DIGITS[$v['currency']] ?? 2, 'timezone' => $v['timezone'], 'second' => $second, 'straight' => (int)$v['table_orders'] === 2 && !$seat, 'items' => (object)$items, 't' => $tx], JSON_UNESCAPED_UNICODE)) ?>"<?php endif; ?>>
<?php if ($orders): ?>    <section class="so-far" hidden></section>
<?php endif; if ($menu): ?>
    <details class="filters" hidden><summary><?= icon_svg('sliders') . $x['filter'] ?><span class="n"></span></summary>
        <p><b><?= $x['without'] ?></b></p><div data-filter="al" data-label="<?= $x['without'] ?>"><?php foreach (ALLERGENS as $a): ?><span data-value="<?= $a ?>"><?= ucfirst($x['al'][$a]) ?></span><?php endforeach; ?></div>
        <p><b><?= $x['only'] ?></b></p><div data-filter="tags" data-label="<?= $x['only'] ?>"><?php foreach (['vegetarian', 'vegan'] as $a): ?><span data-value="<?= $a ?>"><?= $x['tag'][$a] ?></span><?php endforeach; ?></div>
        <p class="muted small"><?= $x['filter_note'] ?></p></details>
    <?= menu_html($menu, $v, $lang, $x, $up, $dishLang, $orders) ?>

    <p class="nothing" hidden role="status"><?= $x['nothing'] ?></p>
    <p class="note"><?= $x['allergy_note'] ?></p>
<?php else: ?>
    <p class="note"><?= $x['empty'] ?></p>
<?php endif; ?>
</main>
<?php
page_end($lang, $x, $up, $orders ? ['assets/table.js'] : []);
