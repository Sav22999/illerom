<?php
/** OpenBistro — booking a table by oneself: m/<address>/book, included by index.php. With ?b=<token> (the link in the email) it shows that booking. */

declare(strict_types=1);

if (!isset($path)) exit;
const BOOK_TEXTS = [
    'en' => ['title' => 'Book a table', 'desc' => 'Book a table at {v}: choose the day, the time and how many you are.', 'people' => 'How many are you?', 'more' => 'More than {n}? Call {p}.', 'more0' => 'At most {n} people from here.', 'day' => 'Day', 'time' => 'Time', 'name' => 'Name', 'phone' => 'Phone', 'phone_t' => 'Only if the venue needs to reach you.', 'email' => 'Email (optional)', 'email_t' => 'To receive the booking, and to cancel it with a tap.', 'note' => 'Something to say? (optional)', 'note_ph' => 'e.g. a high chair, an allergy',
        'send' => 'Book', 'no_times' => 'No times left on this day: it is closed, or already full. Try another one.', 'shut' => 'The venue is closed on this day. Try another one.', 'shut_note' => 'The venue is closed on this day: {n}. Try another one.', 'full' => 'full', 'loading' => 'Loading the times…', 'privacy' => 'Only the venue uses this information, for your booking; it is deleted 30 days after that day. <a href="{u}">Privacy</a>', 'js' => 'To book from here your browser needs JavaScript. Otherwise, call the venue.',
        'asked' => ['Request sent', 'The venue has to confirm it: until then the table is not yours yet.'], 'confirmed' => ['See you soon!', 'Your table is booked.'], 'cancelled' => ['Booking cancelled', 'This booking is no longer valid.'], 'arrived' => ['Enjoy your meal', 'The venue has already welcomed you.'], 'noshow' => ['Booking closed', 'This booking is over.'], 'past' => ['Booking closed', 'This booking is over.'],
        'when' => 'When', 'who' => 'Name', 'n' => 'People', 'keep' => 'Keep the address of this page: from here you can cancel.', 'mailed' => 'You will find it in your email too.', 'cancel' => 'Cancel the booking', 'cancel_q' => 'Cancel the booking?', 'cancel_t' => 'Your table goes back to others.', 'no' => 'No, keep it', 'see_menu' => 'See the menu', 'off' => ['You cannot book from here right now', '{v} is not taking bookings from the web at the moment.'], 'call' => 'Call {p}', 'another' => 'Book again',
        'e' => ['slot_taken' => 'Somebody has just taken the last seats at this time: choose another one.', 'book_too_many' => 'Too many people for one booking from here: call the venue.', 'phone_required' => 'Write your phone number.', 'name_required' => 'Write your name.', 'email_invalid' => 'This email address is not valid.', 'date_invalid' => 'This day cannot be booked.', 'time_required' => 'Choose a time.', 'slow_down' => 'Too many attempts: wait a little, or call the venue.', 'booking_over' => 'This booking can no longer be changed: call the venue.', 'not_found' => 'This venue does not take bookings from here any more.', 'network' => 'No connection: check the network and try again.', 'server' => 'Something went wrong. Try again, or call the venue.']],
    'it' => ['title' => 'Prenota un tavolo', 'desc' => 'Prenota un tavolo da {v}: scegli il giorno, l’ora e quanti siete.', 'people' => 'Quanti siete?', 'more' => 'Più di {n}? Chiama il {p}.', 'more0' => 'Al massimo {n} persone da qui.', 'day' => 'Giorno', 'time' => 'Ora', 'name' => 'Nome', 'phone' => 'Telefono', 'phone_t' => 'Solo se il locale ha bisogno di avvisarti.', 'email' => 'Email (facoltativa)', 'email_t' => 'Per ricevere la prenotazione, e annullarla con un tocco.', 'note' => 'Qualcosa da dire? (facoltativo)', 'note_ph' => 'Es. un seggiolone, un’allergia',
        'send' => 'Prenota', 'no_times' => 'Nessun orario libero in questo giorno: è chiuso, o già pieno. Prova un altro giorno.', 'shut' => 'In questo giorno il locale è chiuso. Prova un altro giorno.', 'shut_note' => 'In questo giorno il locale è chiuso: {n}. Prova un altro giorno.', 'full' => 'pieno', 'loading' => 'Cerco gli orari…', 'privacy' => 'Questi dati li usa solo il locale, per la tua prenotazione; si cancellano 30 giorni dopo quel giorno. <a href="{u}">Privacy</a>', 'js' => 'Per prenotare da qui il browser deve avere JavaScript attivo. Altrimenti chiama il locale.',
        'asked' => ['Richiesta inviata', 'Il locale deve confermarla: fino ad allora il tavolo non è ancora tuo.'], 'confirmed' => ['A presto!', 'Il tuo tavolo è prenotato.'], 'cancelled' => ['Prenotazione annullata', 'Questa prenotazione non vale più.'], 'arrived' => ['Buon appetito', 'Il locale ti ha già accolto.'], 'noshow' => ['Prenotazione chiusa', 'Questa prenotazione è passata.'], 'past' => ['Prenotazione chiusa', 'Questa prenotazione è passata.'],
        'when' => 'Quando', 'who' => 'Nome', 'n' => 'Persone', 'keep' => 'Tieni l’indirizzo di questa pagina: da qui puoi annullare.', 'mailed' => 'La trovi anche nella tua email.', 'cancel' => 'Annulla la prenotazione', 'cancel_q' => 'Annullare la prenotazione?', 'cancel_t' => 'Il tavolo torna disponibile per altri.', 'no' => 'No, tienila', 'see_menu' => 'Vedi il menu', 'off' => ['Per ora da qui non si prenota', '{v} al momento non prende prenotazioni dal web.'], 'call' => 'Chiama il {p}', 'another' => 'Prenota ancora',
        'e' => ['slot_taken' => 'Qualcuno ha appena preso gli ultimi posti a quest’ora: scegline un’altra.', 'book_too_many' => 'Troppe persone per una prenotazione da qui: chiama il locale.', 'phone_required' => 'Scrivi il tuo numero di telefono.', 'name_required' => 'Scrivi il tuo nome.', 'email_invalid' => 'Questo indirizzo email non è valido.', 'date_invalid' => 'Questo giorno non si può prenotare.', 'time_required' => 'Scegli un orario.', 'slow_down' => 'Troppi tentativi: aspetta un po’, o chiama il locale.', 'booking_over' => 'Questa prenotazione non si può più cambiare: chiama il locale.', 'not_found' => 'Questo locale non prende più prenotazioni da qui.', 'network' => 'Manca la connessione: controlla la rete e riprova.', 'server' => 'Qualcosa non ha funzionato. Riprova, o chiama il locale.']],
];

$up = '../../';
$v = credentials() && preg_match('/^[a-z0-9-]{3,60}$/', $slug) ? q('SELECT * FROM ' . t('venues') . " WHERE slug = ? AND status = 'active'", [$slug])->fetch() : null;
$token = is_string($_GET['b'] ?? null) && preg_match('/^[a-f0-9]{40}$/', $_GET['b']) ? $_GET['b'] : '';
$mine = $v && $token !== '' ? q('SELECT * FROM ' . t('bookings') . " WHERE venue_id = ? AND token_hash = ? AND name <> ''", [$v['id'], hash('sha256', $token)])->fetch() : null;
$off = $v && !$mine && !takes_bookings($v); // the page says so, with the name of the venue: "this menu is not here" would be about something else
if (!$v || ($off && !$v['menu_public'])) page_missing($up);
if ($off) http_response_code(404);

$lang = page_lang(['lang2' => ''] + $v);
$lang = $lang === 'it' ? 'it' : 'en';
$x = PUBLIC_TEXTS[$lang];
$b = BOOK_TEXTS[$lang];
$url = public_url($v) . '/book';
$text = strtr($b['desc'], ['{v}' => $v['name']]);
$title = $b['title'] . ' · ' . $v['name'];
$now = venue_now($v);
$last = $now->modify('+' . book_ahead($v) . ' days');
$first = $now; // the first day with a time to choose, so that the form does not open on a closed one
while (!$mine && !$off && $first < $last && !array_filter(book_slots($v, $first->format('Y-m-d'), 1), fn($x) => $x[1])) $first = $first->modify('+1 day');
if ($first >= $last) $first = $now;
$extra = '<link rel="canonical" href="' . e($url . ($lang === 'it' ? '?lang=it' : '')) . '"><link rel="alternate" hreflang="en" href="' . e($url) . '?lang=en"><link rel="alternate" hreflang="it" href="' . e($url) . '?lang=it"><meta property="og:type" content="website"><meta property="og:url" content="' . e($url) . '"><meta property="og:title" content="' . e($title) . '"><meta property="og:description" content="' . e($text) . '"><meta property="og:image" content="' . e(app_url()) . 'og-image' . ($lang === 'it' ? '-it' : '') . '.png">';
page_top($lang, $x, ['title' => $title, 'description' => $text, 'index' => !$mine && !$off && $v['menu_index'] && $v['menu_public'], 'up' => $up, 'extra' => $extra]);
$menu = $v['menu_public'] ? '<a class="button plain" href="../' . e($slug) . '?lang=' . $lang . '">' . $b['see_menu'] . '</a>' : '';
?>
<a class="skip" href="#book"><?= $b['title'] ?></a>
<header class="venue"><div class="page">
    <nav class="langs" aria-label="<?= $x['lang'] ?>"><?php foreach (LANGS as $l): ?><a href="?<?= ($token !== '' ? "b=$token&amp;" : '') . "lang=$l" ?>" hreflang="<?= $l ?>" lang="<?= $l ?>"<?= $l === $lang ? ' aria-current="true"' : '' ?>><?= language_name($l) ?></a><?php endforeach; ?></nav>
    <?= venue_head(['about' => ''] + $v, $lang, $x, $lang) ?>

</div></header>
<main id="book" class="page booking" data-book="<?= e(json_encode(['venue' => $slug, 'api' => $up . 'api/index.php', 'lang' => $lang, 'people' => (int)$v['book_people'], 'today' => $now->format('Y-m-d'), 'first' => $first->format('Y-m-d'), 'last' => $last->format('Y-m-d'), 'token' => $token,
    't' => array_diff_key($b, array_flip(['desc', 'privacy', 'js', 'off', 'call']))], JSON_UNESCAPED_UNICODE)) ?>">
<?php if ($mine):
    $at = (new DateTimeImmutable($mine['at'], new DateTimeZone('UTC')))->setTimezone(new DateTimeZone($v['timezone']));
    $state = in_array($mine['status'], ['asked', 'confirmed'], true) && $mine['at'] < now_utc() ? 'past' : $mine['status'];
    $words = booking_words($v, $mine, $lang); ?>
    <section class="ticket-card <?= $state ?>">
        <h2><?= $b[$state][0] ?></h2>
        <p><?= $b[$state][1] ?></p>
        <dl><div><dt><?= $b['when'] ?></dt><dd><?= e($words['when'] ?? $at->format('Y-m-d H:i')) ?></dd></div><div><dt><?= $b['n'] ?></dt><dd><?= (int)$mine['people'] ?></dd></div><div><dt><?= $b['who'] ?></dt><dd><?= e($mine['name']) ?></dd></div></dl>
<?php if (in_array($state, ['asked', 'confirmed'], true)): ?>        <p class="muted small"><?= $b['keep'] . ($mine['email'] !== '' ? ' ' . $b['mailed'] : '') ?></p>
<?php endif; ?>        <p class="actions"><?= in_array($state, ['asked', 'confirmed'], true) ? '<span data-cancel></span>' : (takes_bookings($v) ? '<a class="button" href="book?lang=' . $lang . '">' . $b['another'] . '</a>' : '') ?><?= $menu ?></p>
    </section>
<?php elseif ($off): ?>
    <section class="ticket-card past">
        <h2><?= $b['off'][0] ?></h2>
        <p><?= e(strtr($b['off'][1], ['{v}' => $v['name']])) ?></p>
        <p class="actions"><?= $v['phone'] !== '' ? '<a class="button" href="tel:' . e(preg_replace('/[^\d+]/', '', $v['phone'])) . '">' . e(strtr($b['call'], ['{p}' => $v['phone']])) . '</a>' : '' ?><?= $menu ?></p>
    </section>
<?php else: ?>
    <h2><?= $b['title'] ?></h2>
    <noscript><p class="note"><?= $b['js'] ?></p></noscript>
    <form class="book-form" novalidate data-more="<?= e(strtr($v['phone'] !== '' ? $b['more'] : $b['more0'], ['{n}' => (string)$v['book_people'], '{p}' => $v['phone']])) ?>"></form>
    <p class="muted small"><?= strtr($b['privacy'], ['{u}' => $up . 'privacy.html' . ($lang === 'it' ? '' : '#en')]) ?></p>
<?php endif; ?>
</main>
<?php
page_end($lang, $x, $up, ['assets/book.js']);
