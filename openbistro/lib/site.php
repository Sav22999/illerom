<?php
/** The texts of the presentation (index.php), in English and Italian: the page, its data for search engines and llms.txt say the same things. */

declare(strict_types=1);

const SITE_URL = 'https://www.illerom.eu/openbistro/';
const SOURCE_URL = 'https://github.com/Sav22999/illerom/tree/main/openbistro';

/**
 * true while the project is in preparation: the page says so and does not send anybody to the app. Set it to false when
 * credentials.php is on the server, together with 'level' => 2 in ../data/projects.php; then run tools/build-seo.php.
 */
const PREPARING = true;

/** What works today, and what comes next in the order it is planned: [icon, colour of the tile]. */
const FEATURES_NOW = ['venues' => ['store', 1], 'staff' => ['users', 2], 'tablets' => ['tablet', 3], 'everywhere' => ['smartphone', 4]];
const FEATURES_NEXT = ['menu' => ['square-menu', 1], 'rooms' => ['armchair', 2], 'kitchen' => ['chef-hat', 4], 'bill' => ['receipt', 1], 'api' => ['webhook', 3], 'bookings' => ['calendar-days', 2], 'stats' => ['chart-column', 3]];
const SITE_KINDS = ['restaurant' => 'utensils', 'pizzeria' => 'pizza', 'bar' => 'martini', 'cafe' => 'coffee', 'pub' => 'beer', 'streetfood' => 'truck'];
const SITE_ROLES = ['owner' => ['crown', 2], 'manager' => ['briefcase', 3], 'waiter' => ['concierge-bell', 1], 'kitchen' => ['chef-hat', 4], 'cashier' => ['banknote', 2]];

const SITE = [
    'en' => [
        'title' => 'OpenBistro: free, open-source restaurant management app',
        'description' => 'Free, open-source web app for restaurants, bars, cafés and pubs: staff, roles and shared tablets today; menu, tables, orders and bill on the way.',
        'skip' => 'Skip to content', 'nav' => 'Main', 'theme' => 'Theme', 'nav_features' => 'Features', 'nav_price' => 'Price', 'nav_faq' => 'Questions', 'open' => 'Open the app', 'language' => 'Language', 'developers' => 'Developers',
        'alpha' => 'Alpha', 'h1' => 'Run your restaurant: tables, orders, menu and bills.',
        'lead' => 'One web app for the dining room, the kitchen and the till. It is free, open source, and made for the tablet you already have.',
        'cta' => 'Open your venue', 'cta2' => 'What it does',
        'hero_note' => 'OpenBistro is in its first phase: venues, staff and shared tablets work today, the rest arrives one step at a time.',
        'shot_lock' => 'The lock screen of a shared tablet: each person taps their own name', 'shot_staff' => 'The staff page on a phone, with the role of each person',
        'kinds_title' => 'For places where people eat and drink', 'kinds' => ['restaurant' => 'Restaurants', 'pizzeria' => 'Pizzerias', 'bar' => 'Bars', 'cafe' => 'Cafés', 'pub' => 'Pubs', 'streetfood' => 'Street food'],
        'now_title' => 'What works today', 'now_text' => 'You can use all of this now.',
        'next_title' => 'What comes next', 'next_text' => 'In the order we are building it. There are no dates: each part goes online when it is ready.',
        'f' => [
            'venues' => ['Your venues', 'One account for all of them. Each venue has its own details, staff, currency and time zone.'],
            'staff' => ['Staff with a role', 'Owner, manager, waiter, kitchen, cashier: everyone sees what they need. Invite people by email, or just give them a PIN.'],
            'tablets' => ['Shared tablets', 'Connect a tablet with a code. Whoever picks it up taps their name and types their PIN; left alone, it locks by itself.'],
            'everywhere' => ['Computer, tablet, phone', 'It runs in the browser and can be installed like an app. Large keys, light and dark theme, English and Italian.'],
            'menu' => ['Digital menu', 'Dishes, photos, allergens and variants, with a public page to open from a QR code. You choose what is public. A dish that runs out can be hidden, or stay in grey with “Sold out today”.'],
            'rooms' => ['Rooms, tables and orders', 'Draw your rooms and tables: size, shape, places and chairs. Take orders at the table, with changes to each dish. The price stays as it was when the order was taken.'],
            'kitchen' => ['Kitchen and bar', 'Orders appear on the screen of whoever prepares them, and the dining room knows when they are ready.'],
            'bill' => ['The bill', 'Cover charge, discounts, and a bill to split equally or dish by dish.'],
            'api' => ['API keys and webhooks', 'Connect OpenBistro to your website, your till or your own tools.'],
            'bookings' => ['Bookings and orders from the table', 'Customers book from the web, and order from a QR code if you allow it.'],
            'stats' => ['Statistics', 'What sells, when, and how long tables stay busy.'],
        ],
        'badge_now' => 'Works today', 'badge_next' => 'Coming',
        'roles_title' => 'A role for everyone', 'roles_text' => 'Each venue has its own staff, and one person can have different roles in different venues.',
        'roles' => ['owner' => ['Owner', 'Everything, including the other owners.'], 'manager' => ['Manager', 'Details, staff and devices.'], 'waiter' => ['Waiter', 'Tables and orders.'], 'kitchen' => ['Kitchen', 'The dishes to prepare.'], 'cashier' => ['Cashier', 'Bills and payments.']],
        'how_title' => 'How to start', 'how' => [['Sign in with your email', 'You get a code: there are no passwords to remember.'], ['Tell us about your venue', 'During the Alpha we open a few venues at a time. We answer by email.'], ['Add your staff and tablets', 'Give each person a role and a PIN, connect the tablets, and you are ready.']],
        'price_title' => 'Price', 'price' => 'Free', 'price_sub' => 'for every venue, with everything included', 'price_list' => ['No paid plans', 'No adverts', 'No commission on orders', 'No card to register', 'Open source, under the MIT licence'],
        'price_note' => 'During the Alpha you need to ask to open a venue. Whoever joins the staff of a venue only needs the invitation. You can also run OpenBistro on your own server.',
        'price_not' => 'OpenBistro does not issue fiscal receipts: for those, your cash register stays where it is.',
        'open_title' => 'Open, in every sense', 'open_text' => 'The code is on GitHub: you can read it, suggest a change or run your own copy. The data of your account can be downloaded or deleted at any time, by you.', 'source' => 'See the code',
        'faq_title' => 'Questions', 'faq' => [
            ['Is it really free?', 'Yes. There are no paid plans, adverts or commissions, and we never ask for a card. OpenBistro is an open-source project by Saverio Morelli, part of Illerom.'],
            ['What does Alpha mean?', 'That it is the first phase. Accounts, venues, staff and shared tablets work; the menu, the tables, the orders and the bill are still to come. Things may change, so do not make it the only tool of a busy evening yet.'],
            ['Do I have to install anything?', 'No. It opens in the browser of a computer, a tablet or a phone. If you like, you can add it to the home screen and use it like an app.'],
            ['Does it replace the cash register?', 'No. The bill of OpenBistro will be a summary for the customer, not a fiscal receipt. Receipts and invoices stay with your cash register.'],
            ['Do my staff need an email address?', 'No. To use a shared tablet, a name and a PIN are enough. An email is only needed to get in from their own phone too.'],
            ['Who looks after the allergens on the menu?', 'The venue. OpenBistro will give you the place to write them and show them clearly, but only the kitchen knows what is in a dish.'],
            ['Where is the data kept?', 'On a server in Italy, in the European Union. It is never sold or used for advertising. The privacy policy explains everything.'],
            ['Which languages does it speak?', 'English and Italian today. Others will follow.'],
        ],
        'end_title' => 'Shall we set the table?', 'end_text' => 'Tell us about your venue: it takes a minute.',
        'privacy' => 'Privacy', 'terms' => 'Terms', 'logos' => 'Logos', 'foot' => 'Footer', 'by' => 'Developed by Saverio Morelli', 'with' => 'Made with', 'other' => 'Italiano',
    ],
    'it' => [
        'title' => 'OpenBistro: gestionale gratuito e open source per ristoranti',
        'description' => 'Web app gratuita e open source per ristoranti, bar, caffetterie e pub: oggi staff, ruoli e tablet condivisi; in arrivo menu, tavoli, comande e conto.',
        'skip' => 'Vai al contenuto', 'nav' => 'Principale', 'theme' => 'Tema', 'nav_features' => 'Funzioni', 'nav_price' => 'Prezzo', 'nav_faq' => 'Domande', 'open' => 'Apri l’app', 'language' => 'Lingua', 'developers' => 'Sviluppatori',
        'alpha' => 'Alpha', 'h1' => 'Gestisci il tuo ristorante: tavoli, ordini, menu e conti.',
        'lead' => 'Una sola web app per la sala, la cucina e la cassa. È gratuita, open source e pensata per il tablet che hai già.',
        'cta' => 'Apri il tuo locale', 'cta2' => 'Cosa fa',
        'hero_note' => 'OpenBistro è nella sua prima fase: locali, staff e tablet condivisi funzionano già, il resto arriva un passo alla volta.',
        'shot_lock' => 'La schermata di blocco di un tablet condiviso: ognuno tocca il proprio nome', 'shot_staff' => 'La pagina dello staff su un telefono, con il ruolo di ogni persona',
        'kinds_title' => 'Per i posti dove si mangia e si beve', 'kinds' => ['restaurant' => 'Ristoranti', 'pizzeria' => 'Pizzerie', 'bar' => 'Bar', 'cafe' => 'Caffetterie', 'pub' => 'Pub', 'streetfood' => 'Street food'],
        'now_title' => 'Cosa funziona già', 'now_text' => 'Tutto questo puoi usarlo adesso.',
        'next_title' => 'Cosa arriva dopo', 'next_text' => 'Nell’ordine in cui lo stiamo costruendo. Non ci sono date: ogni parte va online quando è pronta.',
        'f' => [
            'venues' => ['I tuoi locali', 'Un solo account per tutti. Ogni locale ha i suoi dati, il suo staff, la sua valuta e il suo fuso orario.'],
            'staff' => ['Lo staff, con i ruoli', 'Titolare, responsabile, sala, cucina, cassa: ognuno vede quello che gli serve. Invita le persone via email, oppure dai loro solo un PIN.'],
            'tablets' => ['Tablet condivisi', 'Colleghi un tablet con un codice. Chi lo prende in mano tocca il suo nome e scrive il PIN; se resta fermo, si blocca da solo.'],
            'everywhere' => ['Computer, tablet, telefono', 'Funziona nel browser e si può installare come un’app. Tasti grandi, tema chiaro e scuro, italiano e inglese.'],
            'menu' => ['Menu digitale', 'Piatti, foto, allergeni e varianti, con una pagina pubblica da aprire con un QR code. Scegli tu cosa è pubblico. Un piatto finito si può nascondere, oppure resta in grigio con «Esaurito per oggi».'],
            'rooms' => ['Sale, tavoli e comande', 'Disegni le tue sale e i tavoli: dimensione, forma, posti e sedie. Prendi le comande al tavolo, con le modifiche a ogni piatto. Il prezzo resta quello di quando hai preso la comanda.'],
            'kitchen' => ['Cucina e bar', 'Le comande compaiono sullo schermo di chi le prepara, e la sala sa quando sono pronte.'],
            'bill' => ['Il conto', 'Coperto, sconti e un conto da dividere in parti uguali o piatto per piatto.'],
            'api' => ['Chiavi API e webhook', 'Colleghi OpenBistro al tuo sito, alla cassa o ai tuoi strumenti.'],
            'bookings' => ['Prenotazioni e ordini dal tavolo', 'I clienti prenotano dal web e, se vuoi, ordinano con un QR code.'],
            'stats' => ['Statistiche', 'Cosa si vende, quando, e quanto restano occupati i tavoli.'],
        ],
        'badge_now' => 'Funziona già', 'badge_next' => 'In arrivo',
        'roles_title' => 'Un ruolo per ognuno', 'roles_text' => 'Ogni locale ha il suo staff, e una persona può avere ruoli diversi in locali diversi.',
        'roles' => ['owner' => ['Titolare', 'Può fare tutto, anche scegliere altri titolari.'], 'manager' => ['Responsabile', 'Dati, staff e dispositivi.'], 'waiter' => ['Sala', 'Tavoli e comande.'], 'kitchen' => ['Cucina', 'I piatti da preparare.'], 'cashier' => ['Cassa', 'Conti e pagamenti.']],
        'how_title' => 'Come si comincia', 'how' => [['Accedi con la tua email', 'Ti arriva un codice: niente password da ricordare.'], ['Raccontaci del tuo locale', 'Durante l’Alpha apriamo pochi locali alla volta. Ti rispondiamo via email.'], ['Aggiungi staff e tablet', 'Dai a ogni persona un ruolo e un PIN, colleghi i tablet e sei a posto.']],
        'price_title' => 'Prezzo', 'price' => 'Gratis', 'price_sub' => 'per ogni locale, con tutto incluso', 'price_list' => ['Nessun piano a pagamento', 'Nessuna pubblicità', 'Nessuna commissione sugli ordini', 'Nessuna carta da registrare', 'Open source, con licenza MIT'],
        'price_note' => 'Durante l’Alpha, per aprire un locale bisogna farne richiesta. A chi entra nello staff di un locale basta l’invito. Puoi anche installare OpenBistro su un tuo server.',
        'price_not' => 'OpenBistro non emette scontrini fiscali: per quelli, la tua cassa resta dov’è.',
        'open_title' => 'Aperto, in tutti i sensi', 'open_text' => 'Il codice è su GitHub: puoi leggerlo, proporre una modifica o usarne una tua copia. I dati del tuo account li scarichi o li elimini tu, quando vuoi.', 'source' => 'Guarda il codice',
        'faq_title' => 'Domande', 'faq' => [
            ['È davvero gratis?', 'Sì. Non ci sono piani a pagamento, pubblicità o commissioni, e non chiediamo mai una carta. OpenBistro è un progetto open source di Saverio Morelli e fa parte di Illerom.'],
            ['Cosa vuol dire Alpha?', 'Che è la prima fase. Account, locali, staff e tablet condivisi funzionano; menu, tavoli, comande e conto devono ancora arrivare. Qualcosa può cambiare, quindi per ora non farne l’unico strumento di una serata piena.'],
            ['Devo installare qualcosa?', 'No. Si apre nel browser di un computer, di un tablet o di un telefono. Se vuoi, puoi aggiungerlo alla schermata Home e usarlo come un’app.'],
            ['Sostituisce la cassa?', 'No. Il conto di OpenBistro sarà un riepilogo per il cliente, non uno scontrino fiscale. Scontrini e fatture restano compito della tua cassa.'],
            ['Lo staff deve avere un’email?', 'No. Per usare un tablet condiviso bastano un nome e un PIN. L’email serve solo per entrare anche dal proprio telefono.'],
            ['Chi si occupa degli allergeni nel menu?', 'Il locale. OpenBistro ti darà il posto dove scriverli e li mostrerà in modo chiaro, ma solo la cucina sa cosa c’è in un piatto.'],
            ['Dove stanno i dati?', 'Su un server in Italia, nell’Unione europea. Non vengono venduti né usati per la pubblicità. L’informativa sulla privacy spiega tutto.'],
            ['Quali lingue parla?', 'Oggi italiano e inglese. Ne arriveranno altre.'],
        ],
        'end_title' => 'Apparecchiamo?', 'end_text' => 'Raccontaci del tuo locale: ci vuole un minuto.',
        'privacy' => 'Privacy', 'terms' => 'Termini', 'logos' => 'Loghi', 'foot' => 'Fondo pagina', 'by' => 'Sviluppato da Saverio Morelli', 'with' => 'Fatto con', 'other' => 'English',
    ],
];

/** What changes in those texts while the project is in preparation. */
const SITE_PREPARING = [
    'en' => [
        'alpha' => 'In preparation', 'cta' => 'See the code', 'hero_note' => 'OpenBistro is in preparation: we are building it in the open, one part at a time. It is not open to venues yet.',
        'now_title' => 'What is ready', 'now_text' => 'Built and tested. It opens to the first venues when the preparation is over.',
        'how_title' => 'How it will start', 'price_note' => 'It is free. When it opens, the first venues will be opened on request; whoever joins their staff will only need the invitation. You can also run OpenBistro on your own server.',
        'end_title' => 'Do you run a venue?', 'end_text' => 'Tell us what you need, or what is missing in the tool you use now.', 'end_cta' => 'Write to us',
        'faq0' => ['Can I use it already?', 'Not yet: OpenBistro is in preparation. The code is public, so you can follow the work or run your own copy. This page says what is ready and what is still to come.'],
    ],
    'it' => [
        'alpha' => 'In preparazione', 'cta' => 'Guarda il codice', 'hero_note' => 'OpenBistro è in preparazione: lo costruiamo alla luce del sole, una parte alla volta. Non è ancora aperto ai locali.',
        'now_title' => 'Cosa è pronto', 'now_text' => 'Costruito e provato. Si apre ai primi locali quando finisce la preparazione.',
        'how_title' => 'Come si comincerà', 'price_note' => 'È gratuito. Quando aprirà, i primi locali si apriranno su richiesta; a chi entra nel loro staff basterà l’invito. Puoi anche installare OpenBistro su un tuo server.',
        'end_title' => 'Hai un locale?', 'end_text' => 'Raccontaci cosa ti serve, o cosa manca allo strumento che usi adesso.', 'end_cta' => 'Scrivici',
        'faq0' => ['Posso già usarlo?', 'Non ancora: OpenBistro è in preparazione. Il codice è pubblico, quindi puoi seguire i lavori o installarne una copia. Questa pagina dice cosa è pronto e cosa deve ancora arrivare.'],
    ],
];

/** The texts of the page in a language, as things stand now. */
function site_texts(string $lang): array
{
    $t = SITE[$lang];
    if (!PREPARING) return $t + ['end_cta' => $t['cta']];
    $p = SITE_PREPARING[$lang];
    $t['faq'][1] = $p['faq0']; // in place of what Alpha means
    unset($p['faq0']);
    return array_replace($t, $p);
}

/** What search engines are told, in the words of the page. */
function site_data(string $lang, array $t): array
{
    $url = SITE_URL . ($lang === 'it' ? '?lang=it' : '');
    $all = array_map(fn($k) => $t['f'][$k][0], array_keys(FEATURES_NOW));
    return ['@context' => 'https://schema.org', '@graph' => [
        ['@type' => ['SoftwareApplication', 'WebApplication'], '@id' => SITE_URL . '#app', 'name' => 'OpenBistro', 'url' => $url, 'description' => $t['description'], 'image' => SITE_URL . ($lang === 'it' ? 'og-image-it.png' : 'og-image.png'),
            'applicationCategory' => 'BusinessApplication', 'operatingSystem' => 'Web', 'browserRequirements' => 'JavaScript', 'inLanguage' => ['en', 'it'], 'releaseNotes' => $t['alpha'], 'featureList' => $all, 'screenshot' => SITE_URL . "assets/img/lock-$lang.webp",
            'isAccessibleForFree' => true, 'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'EUR'], 'license' => 'https://opensource.org/license/mit',
            'author' => ['@type' => 'Person', 'name' => 'Saverio Morelli', 'url' => 'https://www.saveriomorelli.com/'], 'isPartOf' => ['@type' => 'WebSite', 'name' => 'Illerom', 'url' => 'https://www.illerom.eu/'], 'sameAs' => [SOURCE_URL]],
        ['@type' => 'FAQPage', '@id' => $url . '#faq', 'inLanguage' => $lang, 'mainEntity' => array_map(fn($q) => ['@type' => 'Question', 'name' => $q[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $q[1]]], $t['faq'])],
    ]];
}
