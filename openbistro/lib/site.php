<?php
/** The texts of the presentation (index.php), in English and Italian: the page, its data for search engines and llms.txt say the same things. */

declare(strict_types=1);

const SITE_URL = 'https://www.illerom.eu/openbistro/';
const SOURCE_URL = 'https://github.com/Sav22999/illerom/tree/main/openbistro';

/** The app answers only when credentials.php is on the server: until then the page gives an address to write to, and opens the door by itself afterwards. */
function app_open(): bool
{
    return is_file(getenv('OPENBISTRO_CREDENTIALS') ?: dirname(__DIR__) . '/credentials.php');
}

/** What it does, in groups as in a day of work: [icon, colour of the tile]. */
const FEATURES = [
    'service' => ['rooms' => ['armchair', 1], 'orders' => ['concierge-bell', 2], 'kitchen' => ['chef-hat', 4], 'bill' => ['receipt', 3], 'moves' => ['move', 1], 'live' => ['tablet', 2]],
    'guests' => ['menu' => ['square-menu', 1], 'bookings' => ['calendar-days', 2], 'qr' => ['qr-code', 3], 'screen' => ['monitor', 4]],
    'office' => ['staff' => ['users', 2], 'shifts' => ['calendar-clock', 4], 'stats' => ['chart-column', 3], 'taxes' => ['percent', 1], 'venues' => ['store', 2], 'api' => ['webhook', 3]],
];
const SITE_KINDS = ['restaurant' => 'utensils', 'pizzeria' => 'pizza', 'bar' => 'martini', 'cafe' => 'coffee', 'pub' => 'beer', 'streetfood' => 'truck'];
const SITE_ROLES = ['owner' => ['crown', 2], 'manager' => ['briefcase', 3], 'waiter' => ['concierge-bell', 1], 'kitchen' => ['chef-hat', 4], 'bar' => ['wine', 1], 'cashier' => ['banknote', 2]];

const SITE = [
    'en' => [
        'title' => 'OpenBistro: free, open-source restaurant management app',
        'description' => 'Free, open-source web app for restaurants, bars, cafés and pubs: tables, orders, kitchen, bill, digital menu, bookings, QR code orders, shifts and statistics.',
        'skip' => 'Skip to content', 'nav' => 'Main', 'theme' => 'Theme', 'nav_features' => 'Features', 'nav_price' => 'Price', 'nav_faq' => 'Questions', 'open' => 'Open the app', 'language' => 'Language', 'developers' => 'Developers', 'help' => 'Help',
        'stage' => 'In testing', 'h1' => 'Run your restaurant: tables, orders, menu and bills.',
        'lead' => 'One web app for the dining room, the kitchen and the till. It is free, open source, and made for the tablet you already have.',
        'cta' => '{cta}', 'cta2' => 'What it does',
        'hero_note' => 'OpenBistro is in testing: everything you see works, and something may still change. {open}',
        'shot_tablet' => 'The map of the dining room on a tablet: free, taken and booked tables, and those that need somebody', 'shot_phone' => 'The order of a table on a phone, one course after the other',
        'kinds_title' => 'For places where people eat and drink', 'kinds' => ['restaurant' => 'Restaurants', 'pizzeria' => 'Pizzerias', 'bar' => 'Bars', 'cafe' => 'Cafés', 'pub' => 'Pubs', 'streetfood' => 'Street food'],
        'now_title' => 'What it does', 'now_text' => 'From the table to the accountant, on every screen of the venue.',
        'groups' => ['service' => 'In the dining room and in the kitchen', 'guests' => 'With your customers', 'office' => 'Behind the scenes'], 'guides' => 'See how it works, step by step',
        'f' => [
            'rooms' => ['Rooms and tables', 'Draw your rooms as they are: shapes, places, chairs, counters and long tables shared by strangers. Colours and chairs are yours to choose.'],
            'orders' => ['Orders at the table', 'Variants, notes for the kitchen, courses that leave when you say so. The price stays as it was when the order was taken.'],
            'kitchen' => ['Kitchen and bar', 'Each one sees its own dishes, the oldest first. When a dish is ready, the dining room knows.'],
            'bill' => ['The bill', 'Split it equally, by person, by dish or by amount. Cover charge, service and other fixed charges, discounts, dishes on the house and tips. A copy for the customer, on paper or by email as a PDF.'],
            'moves' => ['Move, join, add chairs', 'Move a party or only some of them, join tables for one evening, borrow a chair from the next table.'],
            'live' => ['Always up to date', 'What one person does appears on every screen by itself: computer, tablet and phone. On shared tablets everybody gets in with a touch on their name, with a PIN if they want one.'],
            'menu' => ['Digital menu', 'Photos, prices, the 14 allergens and two languages, on a public page. A dish that runs out is hidden, or stays in grey with “Sold out for today”; another can be for lunch only.'],
            'bookings' => ['Bookings', 'From the web, inside your opening hours, or by phone. In the half hour before, the table keeps itself free; you can open it anyway, or move the booking.'],
            'qr' => ['Orders from the table', 'A QR code on each table: customers read the menu, order and call the waiter. You decide whether the staff confirms first.'],
            'screen' => ['Takeaway and its screen', 'Every order has an easy number, like 00-27. On a television customers see which ones are being prepared and which are ready to collect.'],
            'staff' => ['Staff and roles', 'Owner, manager, waiter, kitchen, bar, cashier: everyone sees what they need. An email for each person, or just their name.'],
            'shifts' => ['Shifts', 'The week and the month of everybody, to copy, publish and print.'],
            'stats' => ['Statistics', 'Takings, best sellers, busiest hours and time at the table, with files for the accountant. No figures on single people.'],
            'taxes' => ['VAT and other taxes', 'A rate for each dish: type the price with the tax or without, the other is worked out.'],
            'venues' => ['One or more venues', 'One account for all of them, each with its own staff, currency, time zone and menu.'],
            'api' => ['API keys and webhooks', 'Connect OpenBistro to your website, your till or your own tools.'],
        ],
        'roles_title' => 'A role for everyone', 'roles_text' => 'Each venue has its own staff, and one person can have different roles in different venues. Is a sommelier or a rider missing? Make the role yourself, with its icon and its colour.',
        'roles' => ['owner' => ['Owner', 'Everything, including the other owners.'], 'manager' => ['Manager', 'Everything but the other owners.'], 'waiter' => ['Waiter', 'Tables and orders.'], 'kitchen' => ['Kitchen', 'The dishes to prepare.'], 'bar' => ['Bar', 'The drinks to prepare.'], 'cashier' => ['Cashier', 'Bills and payments.']],
        'how_title' => 'How to start', 'how' => [['Sign in with your email', 'You get a code: there are no passwords to remember.'], ['{step}', '{step_t}'], ['Add your staff and tablets', 'Give each person a role, and a PIN if you want, connect the tablets, and you are ready.']],
        'price_title' => 'Price', 'price' => 'Free', 'price_sub' => 'for every venue, with everything included', 'price_list' => ['No paid plans', 'No adverts', 'No commission on orders', 'No card to register', 'Open source, under the MIT licence'],
        'price_note' => '{open} Whoever joins the staff of a venue only needs the invitation. You can also run OpenBistro on your own server.',
        'price_not' => 'OpenBistro does not issue fiscal receipts: for those, your cash register stays where it is.',
        'open_title' => 'Open, in every sense', 'open_text' => 'The code is on GitHub: you can read it, suggest a change or run your own copy. The data of your account can be downloaded or deleted at any time, by you.', 'source' => 'See the code',
        'faq_title' => 'Questions', 'faq' => [
            ['Is it really free?', 'Yes. There are no paid plans, adverts or commissions, and we never ask for a card. OpenBistro is an open-source project by Saverio Morelli, part of Illerom.'],
            ['Can I use it already?', 'Yes, OpenBistro is in testing. {open} Everything you read here works, but it is new: something may change, so do not make it the only tool of a busy evening yet.'],
            ['Do I have to install anything?', 'No. It opens in the browser of a computer, a tablet or a phone. If you like, you can add it to the home screen and use it like an app.'],
            ['Does it replace the cash register?', 'No. The bill of OpenBistro is a summary for the customer, not a fiscal receipt, and OpenBistro takes no money: it writes down how each one paid. Receipts and invoices stay with your cash register.'],
            ['Do my staff need an email address?', 'No. To use a shared tablet a name is enough, with a PIN if they want one. An email is only needed to get in from their own phone too.'],
            ['Who looks after the allergens on the menu?', 'The venue. OpenBistro gives you the place to write them and shows them clearly, but only the kitchen knows what is in a dish.'],
            ['Where is the data kept?', 'On a server in Italy, in the European Union. It is never sold or used for advertising. The privacy policy explains everything.'],
            ['Which languages does it speak?', 'English and Italian today. Others will follow.'],
        ],
        'end_title' => 'Shall we set the table?', 'end_text' => '{end}',
        'privacy' => 'Privacy', 'terms' => 'Terms', 'logos' => 'Logos', 'foot' => 'Footer', 'by' => 'Developed by Saverio Morelli', 'with' => 'Made with', 'other' => 'Italiano',
    ],
    'it' => [
        'title' => 'OpenBistro: gestionale gratuito e open source per ristoranti',
        'description' => 'Web app gratuita e open source per ristoranti, bar, caffetterie e pub: tavoli, comande, cucina, conto, menu digitale, prenotazioni, ordini con QR code, turni e statistiche.',
        'skip' => 'Vai al contenuto', 'nav' => 'Principale', 'theme' => 'Tema', 'nav_features' => 'Funzioni', 'nav_price' => 'Prezzo', 'nav_faq' => 'Domande', 'open' => 'Apri l’app', 'language' => 'Lingua', 'developers' => 'Sviluppatori', 'help' => 'Aiuto',
        'stage' => 'In prova', 'h1' => 'Gestisci il tuo ristorante: tavoli, ordini, menu e conti.',
        'lead' => 'Una sola web app per la sala, la cucina e la cassa. È gratuita, open source e pensata per il tablet che hai già.',
        'cta' => '{cta}', 'cta2' => 'Cosa fa',
        'hero_note' => 'OpenBistro è in prova: quello che vedi funziona, e qualcosa può ancora cambiare. {open}',
        'shot_tablet' => 'La mappa della sala su un tablet: tavoli liberi, occupati e prenotati, e quelli che cercano qualcuno', 'shot_phone' => 'La comanda di un tavolo su un telefono, una portata dopo l’altra',
        'kinds_title' => 'Per i posti dove si mangia e si beve', 'kinds' => ['restaurant' => 'Ristoranti', 'pizzeria' => 'Pizzerie', 'bar' => 'Bar', 'cafe' => 'Caffetterie', 'pub' => 'Pub', 'streetfood' => 'Street food'],
        'now_title' => 'Cosa fa', 'now_text' => 'Dal tavolo al commercialista, su ogni schermo del locale.',
        'groups' => ['service' => 'In sala e in cucina', 'guests' => 'Con i tuoi clienti', 'office' => 'Dietro le quinte'], 'guides' => 'Guarda come funziona, passo per passo',
        'f' => [
            'rooms' => ['Sale e tavoli', 'Disegna le sale come sono: forme, posti, sedie, banconi e tavolate condivise. Colori e sedie li scegli tu.'],
            'orders' => ['Comande al tavolo', 'Varianti, note per la cucina, portate che partono quando lo dici tu. Il prezzo resta quello di quando hai preso la comanda.'],
            'kitchen' => ['Cucina e bar', 'Ognuno vede i suoi piatti, dal più vecchio. Quando un piatto è pronto, la sala lo sa.'],
            'bill' => ['Il conto', 'Dividilo in parti uguali, per persona, per piatto o per importo. Coperto, servizio e altre quote fisse, sconti, piatti offerti e mance. Una copia per il cliente, su carta o per email in PDF.'],
            'moves' => ['Sposta, unisci, aggiungi sedie', 'Sposta un gruppo o solo alcune persone, unisci i tavoli per una sera, prendi una sedia dal tavolo accanto.'],
            'live' => ['Sempre aggiornato', 'Quello che fa una persona compare da solo su ogni schermo: computer, tablet e telefono. Sui tablet condivisi ognuno entra toccando il suo nome, con un PIN se lo vuole.'],
            'menu' => ['Menu digitale', 'Foto, prezzi, i 14 allergeni e due lingue, su una pagina pubblica. Un piatto finito si nasconde, oppure resta in grigio con «Esaurito per oggi»; un altro può valere solo a pranzo.'],
            'bookings' => ['Prenotazioni', 'Dal web, dentro i tuoi orari di apertura, o al telefono. Nella mezz’ora prima il tavolo si tiene libero da solo; puoi aprirlo lo stesso, o spostare la prenotazione.'],
            'qr' => ['Ordini dal tavolo', 'Un QR code su ogni tavolo: i clienti leggono il menu, ordinano e chiamano il cameriere. Decidi tu se lo staff conferma prima.'],
            'screen' => ['Asporto, con il suo schermo', 'Ogni ordine ha un numero facile, come 00-27. Su un televisore i clienti vedono quali sono in preparazione e quali sono pronti da ritirare.'],
            'staff' => ['Staff e ruoli', 'Titolare, responsabile, sala, cucina, bar, cassa: ognuno vede quello che gli serve. Un’email per ogni persona, oppure solo il nome.'],
            'shifts' => ['Turni', 'La settimana e il mese di tutti, da copiare, pubblicare e stampare.'],
            'stats' => ['Statistiche', 'Incassi, piatti più venduti, ore più piene e tempo al tavolo, con i file per il commercialista. Nessun numero sulle singole persone.'],
            'taxes' => ['IVA e altre tasse', 'Un’aliquota per ogni piatto: scrivi il prezzo con la tassa o senza, l’altro si calcola da solo.'],
            'venues' => ['Uno o più locali', 'Un solo account per tutti, ognuno con il suo staff, la sua valuta, il suo fuso orario e il suo menu.'],
            'api' => ['Chiavi API e webhook', 'Colleghi OpenBistro al tuo sito, alla cassa o ai tuoi strumenti.'],
        ],
        'roles_title' => 'Un ruolo per ognuno', 'roles_text' => 'Ogni locale ha il suo staff, e una persona può avere ruoli diversi in locali diversi. Manca un sommelier o un rider? Crei tu la figura, con la sua icona e il suo colore.',
        'roles' => ['owner' => ['Titolare', 'Può fare tutto, anche scegliere altri titolari.'], 'manager' => ['Responsabile', 'Tutto, tranne gli altri titolari.'], 'waiter' => ['Sala', 'Tavoli e comande.'], 'kitchen' => ['Cucina', 'I piatti da preparare.'], 'bar' => ['Bar', 'Le bevande da preparare.'], 'cashier' => ['Cassa', 'Conti e pagamenti.']],
        'how_title' => 'Come si comincia', 'how' => [['Accedi con la tua email', 'Ti arriva un codice: niente password da ricordare.'], ['{step}', '{step_t}'], ['Aggiungi staff e tablet', 'Dai a ogni persona un ruolo, e un PIN se vuoi, colleghi i tablet e sei a posto.']],
        'price_title' => 'Prezzo', 'price' => 'Gratis', 'price_sub' => 'per ogni locale, con tutto incluso', 'price_list' => ['Nessun piano a pagamento', 'Nessuna pubblicità', 'Nessuna commissione sugli ordini', 'Nessuna carta da registrare', 'Open source, con licenza MIT'],
        'price_note' => '{open} A chi entra nello staff di un locale basta l’invito. Puoi anche installare OpenBistro su un tuo server.',
        'price_not' => 'OpenBistro non emette scontrini fiscali: per quelli, la tua cassa resta dov’è.',
        'open_title' => 'Aperto, in tutti i sensi', 'open_text' => 'Il codice è su GitHub: puoi leggerlo, proporre una modifica o usarne una tua copia. I dati del tuo account li scarichi o li elimini tu, quando vuoi.', 'source' => 'Guarda il codice',
        'faq_title' => 'Domande', 'faq' => [
            ['È davvero gratis?', 'Sì. Non ci sono piani a pagamento, pubblicità o commissioni, e non chiediamo mai una carta. OpenBistro è un progetto open source di Saverio Morelli e fa parte di Illerom.'],
            ['Posso già usarlo?', 'Sì, OpenBistro è in prova. {open} Tutto quello che leggi qui funziona, ma è nuovo: qualcosa può cambiare, quindi per ora non farne l’unico strumento di una serata piena.'],
            ['Devo installare qualcosa?', 'No. Si apre nel browser di un computer, di un tablet o di un telefono. Se vuoi, puoi aggiungerlo alla schermata Home e usarlo come un’app.'],
            ['Sostituisce la cassa?', 'No. Il conto di OpenBistro è un riepilogo per il cliente, non uno scontrino fiscale, e OpenBistro non incassa: segna come ha pagato ognuno. Scontrini e fatture restano compito della tua cassa.'],
            ['Lo staff deve avere un’email?', 'No. Per usare un tablet condiviso basta il nome, con un PIN se lo si vuole. L’email serve solo per entrare anche dal proprio telefono.'],
            ['Chi si occupa degli allergeni nel menu?', 'Il locale. OpenBistro ti dà il posto dove scriverli e li mostra in modo chiaro, ma solo la cucina sa cosa c’è in un piatto.'],
            ['Dove stanno i dati?', 'Su un server in Italia, nell’Unione europea. Non vengono venduti né usati per la pubblicità. L’informativa sulla privacy spiega tutto.'],
            ['Quali lingue parla?', 'Oggi italiano e inglese. Ne arriveranno altre.'],
        ],
        'end_title' => 'Apparecchiamo?', 'end_text' => '{end}',
        'privacy' => 'Privacy', 'terms' => 'Termini', 'logos' => 'Loghi', 'foot' => 'Fondo pagina', 'by' => 'Sviluppato da Saverio Morelli', 'with' => 'Fatto con', 'other' => 'English',
    ],
];

/** What those texts say about opening a venue, by the rule the administrators have chosen (open_rule in lib/bootstrap.php). */
const SITE_OPEN = [
    'en' => [
        'all' => ['cta' => 'Open your venue', 'open' => 'Anybody can open a venue.', 'step' => 'Open your venue', 'step_t' => 'Its name, kind and city are enough to begin. You can change everything later.', 'end' => 'Open your venue: it takes a minute.'],
        'ask' => ['cta' => 'Open your venue', 'open' => 'Venues open on request, a few at a time.', 'step' => 'Tell us about your venue', 'step_t' => 'While OpenBistro is in testing we open a few venues at a time. We answer by email.', 'end' => 'Tell us about your venue: it takes a minute.'],
        'picked' => ['cta' => 'Open the app', 'open' => 'For now only the accounts we choose can open a venue.', 'step' => 'Open your venue', 'step_t' => 'For now only the accounts we choose can open one.', 'end' => 'Do you work in a venue that uses it? Sign in and begin.'],
        'none' => ['cta' => 'Open the app', 'open' => 'For now no new venues can be opened: those already open go on as usual.', 'step' => 'Open your venue', 'step_t' => 'For now no new venues can be opened: come back soon.', 'end' => 'Do you work in a venue that uses it? Sign in and begin.'],
        // for the files that do not know the rule of the moment (llms.txt)
        'any' => ['cta' => 'Open your venue', 'open' => 'The administrators decide who can open a venue: everybody, whoever asks for it, or only some accounts.', 'step' => 'Open your venue', 'step_t' => 'If venues open on request, the app shows a short form and the answer comes by email.', 'end' => ''],
    ],
    'it' => [
        'all' => ['cta' => 'Apri il tuo locale', 'open' => 'Chiunque può aprire un locale.', 'step' => 'Apri il tuo locale', 'step_t' => 'Per cominciare bastano nome, tipo e città. Potrai cambiare tutto anche dopo.', 'end' => 'Apri il tuo locale: ci vuole un minuto.'],
        'ask' => ['cta' => 'Apri il tuo locale', 'open' => 'I locali si aprono su richiesta, pochi alla volta.', 'step' => 'Raccontaci del tuo locale', 'step_t' => 'Finché OpenBistro è in prova apriamo pochi locali alla volta. Ti rispondiamo via email.', 'end' => 'Raccontaci del tuo locale: ci vuole un minuto.'],
        'picked' => ['cta' => 'Apri l’app', 'open' => 'Per ora può aprire un locale solo chi viene scelto da noi.', 'step' => 'Apri il tuo locale', 'step_t' => 'Per ora può aprirne uno solo chi viene scelto da noi.', 'end' => 'Lavori in un locale che lo usa? Accedi e comincia.'],
        'none' => ['cta' => 'Apri l’app', 'open' => 'Per ora non si possono aprire nuovi locali: quelli già aperti continuano come sempre.', 'step' => 'Apri il tuo locale', 'step_t' => 'Per ora non si possono aprire nuovi locali: torna tra un po’.', 'end' => 'Lavori in un locale che lo usa? Accedi e comincia.'],
    ],
];

/** The rule of now, for the pages that say it. On request when the database does not answer: the page is shown all the same. */
function site_rule(): string
{
    if (!app_open()) return 'ask';
    try {
        require_once __DIR__ . '/bootstrap.php';
        return open_rule();
    } catch (Throwable $e) {
        error_log('site_rule: ' . $e->getMessage());
        return 'ask';
    }
}

/** What changes in those texts as long as the app does not answer: whoever has a venue writes to us. */
const SITE_WRITE = [
    'en' => ['cta' => 'Write to us', 'how0' => ['Tell us about your venue', 'While OpenBistro is in testing we open a few venues at a time: write to us, and we answer by email.'], 'how1' => ['Sign in with your email', 'You get a code: there are no passwords to remember.'],
        'end_title' => 'Do you run a venue?', 'end_text' => 'Tell us about it, and what is missing in the tool you use now.'],
    'it' => ['cta' => 'Scrivici', 'how0' => ['Raccontaci del tuo locale', 'Finché OpenBistro è in prova apriamo pochi locali alla volta: scrivici, ti rispondiamo via email.'], 'how1' => ['Accedi con la tua email', 'Ti arriva un codice: niente password da ricordare.'],
        'end_title' => 'Hai un locale?', 'end_text' => 'Raccontaci com’è, e cosa manca allo strumento che usi adesso.'],
];

/** The texts of the presentation in a language: with the door of the app, or with an address to write to. The other pages take the common ones from here. */
function site_texts(string $lang, bool $open = true, string $rule = 'ask'): array
{
    $says = [];
    foreach (SITE_OPEN[$lang][$rule] as $k => $x) $says['{' . $k . '}'] = $x;
    $t = SITE[$lang];
    array_walk_recursive($t, function (&$x) use ($says): void {
        if (is_string($x)) $x = strtr($x, $says);
    });
    if ($open) return $t;
    $w = SITE_WRITE[$lang];
    [$t['how'][0], $t['how'][1]] = [$w['how0'], $w['how1']];
    unset($w['how0'], $w['how1']);
    return array_replace($t, $w);
}

/** What search engines are told, in the words of the page. */
function site_data(string $lang, array $t): array
{
    $url = SITE_URL . ($lang === 'it' ? '?lang=it' : '');
    $all = array_map(fn($k) => $t['f'][$k][0], array_merge(...array_values(array_map('array_keys', FEATURES))));
    return ['@context' => 'https://schema.org', '@graph' => [
        ['@type' => ['SoftwareApplication', 'WebApplication'], '@id' => SITE_URL . '#app', 'name' => 'OpenBistro', 'url' => $url, 'description' => $t['description'], 'image' => SITE_URL . ($lang === 'it' ? 'og-image-it.png' : 'og-image.png'),
            'applicationCategory' => 'BusinessApplication', 'operatingSystem' => 'Web', 'browserRequirements' => 'JavaScript', 'inLanguage' => ['en', 'it'], 'releaseNotes' => $t['stage'], 'featureList' => $all, 'screenshot' => SITE_URL . "assets/img/tables-$lang.webp",
            'isAccessibleForFree' => true, 'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'EUR'], 'license' => 'https://opensource.org/license/mit',
            'author' => ['@type' => 'Person', 'name' => 'Saverio Morelli', 'url' => 'https://www.saveriomorelli.com/'], 'isPartOf' => ['@type' => 'WebSite', 'name' => 'Illerom', 'url' => 'https://www.illerom.eu/'], 'sameAs' => [SOURCE_URL]],
        ['@type' => 'FAQPage', '@id' => $url . '#faq', 'inLanguage' => $lang, 'mainEntity' => array_map(fn($q) => ['@type' => 'Question', 'name' => $q[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $q[1]]], $t['faq'])],
    ]];
}
