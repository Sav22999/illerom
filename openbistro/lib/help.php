<?php
/**
 * The guides and the questions of help.php, in English and Italian. A step is [title, text, picture]; the pictures are
 * assets/help/<guide>-<picture>-<language>.webp, real screens of the app. What is in <b>…</b> is written on a button or
 * a field of the app: tools/check-texts.mjs looks for it among the texts of the app, so a guide cannot fall behind;
 * {amount} is written there as in the app, and is not shown.
 */

declare(strict_types=1);

/** The groups, and the guides in each: [icon, colour of the tile]. */
const HELP = [
    'start' => ['staff' => ['users', 2], 'menu' => ['utensils', 1], 'rooms' => ['armchair', 3]],
    'service' => ['order' => ['concierge-bell', 1], 'kitchen' => ['chef-hat', 4], 'bill' => ['receipt', 2], 'move' => ['move', 3]],
    'guests' => ['bookings' => ['calendar-days', 2], 'qr' => ['qr-code', 1]],
    'office' => ['shifts' => ['calendar-clock', 4], 'stats' => ['chart-column', 3], 'settings' => ['settings', 2]],
];

const HELP_TEXTS = [
    'en' => [
        'title' => 'OpenBistro help: guides with pictures and questions', 'description' => 'How to use OpenBistro, step by step and with pictures: staff and tablets, menu, tables, orders, kitchen, bill, bookings, QR codes, shifts and statistics.',
        'h1' => 'Help', 'sub' => 'Short guides with pictures of the app. Each one takes a couple of minutes.',
        'groups' => ['start' => 'Get ready', 'service' => 'During service', 'guests' => 'Your customers', 'office' => 'Behind the scenes'],
        'steps' => '{n} steps', 'all' => 'All the guides', 'next' => 'Next guide', 'tips' => 'Good to know', 'faq_title' => 'Questions', 'other_q' => 'Looking for price, data or languages? See the <a href="{home}#faq">questions about the project</a>.',
        'missing' => 'Did not find it?', 'missing_text' => 'Write to us: the answer may become a guide.', 'write' => 'Write to us', 'demo' => 'OpenBistro in ten seconds', 'again' => 'Watch again', 'demo_text' => 'A table opens, the order goes to the kitchen, the bill is split.',
        'guides' => [
            'staff' => ['Add your staff and a tablet', 'Each person gets a role, which decides what they see, and a PIN to use the shared tablets.', [
                ['Add a person', 'Open <b>Staff</b> and tap <b>Add a person</b>. Write their name and choose the role. The job, like head waiter or runner, only helps you recognise who does what.', 'person'],
                ['Give a PIN, an email, or both', 'With the PIN they use the shared tablets. With the email they receive a personal link and get in from their own phone too.', null],
                ['Connect a tablet', 'Open <b>Devices</b>, tap <b>Add a device</b> and give it a name. You get a code of 8 characters: on the tablet open the app, choose <b>Connect a shared device</b> and type it.', 'device'],
                ['Tap your name, type your PIN', 'From now on the tablet shows the names of the staff. Whoever picks it up taps their own and types the PIN; left alone, it locks by itself.', 'lock'],
            ], ['To take a tablet away from a person who leaves, open them in <b>Staff</b> and use <b>Remove from the staff</b>: their PIN stops working at once.', 'After how many minutes a tablet locks is in <b>Settings</b>, under <b>Lock shared devices after</b>.']],
            'menu' => ['Write the menu', 'Categories, dishes, photos, allergens and variants. You decide what the public sees.', [
                ['Add a dish', 'Open <b>Menu</b> and tap <b>Add a dish</b>. The name, the price and the category are enough; the rest can come later.', 'dish'],
                ['Allergens and variants', 'Touch the allergens the dish contains, or turn on <b>Checked: it contains none</b>. With <b>Add a group</b> you write the choices, like size or cooking, each with its extra price. Under <b>What can be left out</b> you list the ingredients that somebody may not want.', 'options'],
                ['When a dish runs out', 'Touch the symbol beside the price and choose <b>Sold out for today</b>: tomorrow morning it comes back by itself. On the public menu it stays in grey, or disappears if you prefer.', 'stock'],
                ['Publish it', 'In <b>Public page</b> turn on <b>Publish the menu</b>. There you find the address, the QR code to print and the opening hours.', 'page'],
                ['What customers see', 'Dishes, photos, prices and allergens, in the language they choose. No app and no account.', 'guest'],
            ], ['A price you change today does not touch the orders already taken.', 'Whether a category goes to the kitchen, to the bar or to nobody is decided in the category, with the pencil beside its name.']],
            'rooms' => ['Draw rooms and tables', 'The map of the app looks like your dining room, so anybody finds a table at a glance.', [
                ['Open the editor', 'In <b>Tables</b> touch the pencil at the top. Every room has its own map: add one with <b>Add a room</b>.', 'editor'],
                ['Add and drag', 'Choose a shape under the map and drag the table where it really is. With <b>Rotate</b> you turn it, with <b>Duplicate</b> you make another one like it.', null],
                ['Places and chairs', 'Touch a table to give it a name or number, its places and its chairs. A counter has the chairs on one side only.', 'table'],
                ['Long tables shared by strangers', 'Turn on <b>Shared table</b>: each party then takes only its own seats and has its own bill.', 'shared'],
                ['Colours and chairs', 'In <b>Settings</b>, under <b>Look of the tables</b>, you choose the colour of each state and how chairs and table tops are drawn.', 'look'],
            ], ['Do not forget <b>Save</b>: nothing changes for the others until then.']],
            'order' => ['Open a table and send the order', 'From the customers who sit down to the ticket in the kitchen.', [
                ['Tap a free table', 'In <b>Tables</b> white means free. The legend under the map explains the other colours.', 'map'],
                ['How many are they?', 'Set the people and tap <b>Open the table</b>. A note, like an allergy, stays in sight on the order.', 'open'],
                ['Choose the dishes', 'Under <b>Add dishes</b> one tap adds a dish. If it has variants, or you want to write a note for the kitchen, a window asks for them.', 'dishes'],
                ['Two the same, but one different', 'Tap the dish in the list, choose <b>Only one</b> and touch what is not wanted under <b>Leave something out</b>. A choice or a note can be for one only too. The same goes for a dish already sent, until it is ready.', 'one'],
                ['Send', 'Check the list and tap <b>Send</b>. Kitchen and bar see it at once, each with its own dishes.', 'send'],
                ['One course at a time', 'The courses after the first can wait: they reach the kitchen when you tap <b>Start it now</b>.', 'course'],
            ], ['For somebody who takes the food away use <b>Takeaway</b>: a name is enough, and an hour if you like.', 'Do you remember the dish and not the table? The search above the map finds tables by what they ordered.']],
            'kitchen' => ['Kitchen and bar', 'The tickets arrive by themselves on the screen of whoever prepares them.', [
                ['Read the tickets', 'The oldest is first. Notes and what to leave out are in red, <b>Changed</b> marks a dish that is no longer as it was sent, and the clock says how long the table has been waiting.', 'tickets'],
                ['Say it is ready', 'Touch a dish when it is ready, or <b>All ready</b> for the whole ticket.', null],
                ['The dining room knows', 'The table turns yellow on the map of the waiters, who touch the dish once it has been served.', 'serve'],
            ], ['With <b>Kitchen</b> and <b>Bar</b> at the top each screen shows only its own dishes, and the bell turns the sound on.', 'Touched by mistake? Touch it again and the dish goes back.']],
            'bill' => ['Split and close the bill', 'In equal parts, by person, by dish or by amount: the app does the sums.', [
                ['Open the bill', 'From the table tap <b>Bill</b>. You find the dishes, the cover charge and the total, ready to print too.', 'open'],
                ['A discount, or a dish on the house', 'Beside each dish the percent sign takes something off or offers it. <b>Add a discount</b> works on the whole bill.', 'discount'],
                ['Choose how to split it', '<b>All</b>, <b>Equal parts</b>, <b>By person</b>, <b>By dish</b> or <b>An amount</b>. In equal parts the last one is exactly what is left, to the cent.', 'split'],
                ['Take the payment', 'Choose cash, card or voucher, add a tip if there is one, and tap <b>Take {amount}</b>. Repeat for each person.', 'pay'],
                ['Close', 'When everything has been paid, <b>Close the bill</b> frees the table.', 'close'],
            ], ['OpenBistro does not take money and does not print fiscal receipts: it writes down how each one paid.', 'Closed by mistake? Open the bill from the list and use <b>Open again</b>.']],
            'move' => ['Move people, join tables, add chairs', 'When more friends arrive, or somebody prefers the garden.', [
                ['Change table', 'On the order touch the three dots, then <b>Change table</b>. Order and bill follow the people.', 'menu'],
                ['Move only some of them', 'With <b>Move some of the people</b> you choose how many go and which dishes they take with them.', 'some'],
                ['Join tables and add chairs', 'With <b>Join tables, add chairs</b> two tables become one for this evening, and a table can borrow the chairs of another. You can do it while opening the table too.', 'join'],
                ['See it on the map', 'Joined tables are linked, and the borrowed chairs leave their table. When the bill is closed everything goes back as before.', 'joined'],
            ], []],
            'bookings' => ['Bookings', 'By phone or from the web, with a table kept free when the time comes.', [
                ['Write a booking', 'In <b>Bookings</b> tap <b>New booking</b>: name, people, day and time. You can choose the table now, or leave it for later.', 'new'],
                ['The table keeps itself free', 'In the half hour before, the table is striped on the map and is <b>Not available</b>. The minutes can be changed in the settings of the bookings.', 'held'],
                ['Do you need it anyway?', 'Touch the table, choose <b>Other people</b> and then <b>Open it anyway</b>. Or use <b>Move the booking</b> and give them another table.', 'force'],
                ['When they arrive', 'Touch the table or the booking and choose <b>They are here</b>: the table opens with their name.', 'here'],
                ['Let customers book by themselves', 'In the settings of the bookings turn on <b>Take bookings from the web</b>. Share the page, or print its QR code.', 'web'],
            ], ['The hours customers can choose come from your opening hours.', 'Name and contacts are deleted about thirty days after the booking.']],
            'qr' => ['Menu and orders from the table', 'A code on each table: customers read the menu and, if you want, order from it.', [
                ['Choose what customers can do', 'In <b>Tables</b>, touch the pencil and open <b>QR codes of the tables</b>. To begin, <b>Order, and the staff confirms</b> is the calmest choice.', 'mode'],
                ['Print the codes', '<b>Print them all</b> prepares the sheet to cut out. Each code belongs to its table, and at a shared table to its seat.', null],
                ['The customer orders', 'They frame the code, choose the dishes and send. They need no app, name or account.', 'guest'],
                ['You confirm', 'The table asks for you on the map. Open it, read what they ask for and choose <b>Accept</b>, which sends it to the kitchen, or <b>Decline</b>.', 'confirm'],
            ], ['If the customers open the table, remember to write how many they are: the cover charge depends on it.', 'Has a code ended up in the wrong hands? Open the table in that list and use <b>Change the code</b>.']],
            'shifts' => ['Shifts of the staff', 'The week of everybody, seen by the staff only when it is ready.', [
                ['Add a shift', 'In <b>Shifts</b> tap <b>New shift</b>: person, days and hours. The hours used most are one tap away.', 'new'],
                ['See the whole week', 'On a wide screen you have a row for each person, on a phone a list for each day. <b>Month</b> shows the whole month.', 'week'],
                ['Copy, publish, print', '<b>Copy the week</b> repeats it on the next ones. The staff sees the shifts only after <b>Publish</b>.', 'copy'],
            ], ['For a free day there is <b>Day off</b>, with no reason: personal and health matters do not belong here.']],
            'stats' => ['Statistics', 'They come from the bills you close: there is nothing to fill in.', [
                ['Choose the days', 'Today, the last 7 days, a month or the days you want. The arrows compare them with the same number of days before.', 'days'],
                ['What sells, and when', 'Best and worst sellers, takings by day, the busiest hours and how long tables stay taken.', 'dishes'],
                ['For your accountant', '<b>Download</b> prepares a file for a spreadsheet: bills, days, dishes, or taxes by rate.', 'files'],
            ], ['There are no figures on single members of the staff, on purpose.']],
            'settings' => ['Cover charge, taxes and tips', 'What you set once, and then find on every bill.', [
                ['Cover charge and service', 'In <b>Settings</b> write the cover charge for each person and, if you have one, the service as a percentage.', 'cover'],
                ['Taxes', 'Write your rates and choose the main one. Each category or dish can have another, and you can type the price with the tax or without.', 'taxes'],
                ['Tips', 'Turn on <b>Write down the tips</b> if you want to note them when somebody pays. They stay out of the takings.', null],
            ], ['The right rates depend on your country and on what you sell: ask your accountant.']],
        ],
        'faq' => [
            ['Do I have to refresh the page to see new orders?', 'No. Tables, tickets, bills, bookings and shifts update by themselves on every screen, in a couple of seconds.'],
            ['What happens if the connection drops?', 'What you have already sent is safe. The dishes you were choosing stay on your screen, and you can send them when the connection is back. Without a connection the app cannot receive or send orders.'],
            ['Can two people work on the same table?', 'Yes. Each one sees what the other sends.'],
            ['I sent a wrong dish. What now?', 'Touch it on the order and choose <b>Cancel the dish</b>: it leaves the bill and the kitchen is told.'],
            ['A waiter forgot the PIN', 'An owner or a manager opens the person in <b>Staff</b> and writes a new one.'],
            ['Can I use it on my phone and on the tablet of the venue?', 'Yes. On your phone you get in with your email, on the shared tablet with your PIN.'],
            ['How do I install it like an app?', 'Open it in the browser and choose “Add to home screen” or “Install app” from the browser’s menu.'],
            ['Where do I change theme and language?', 'On a computer at the top and at the bottom of the page; on a phone in the window of your profile, touching your initials.'],
            ['Can I connect my website or my till?', 'Yes, with the API keys and the webhooks, once you have been enabled. The <a href="developers.php">page for developers</a> explains how.'],
        ],
    ],
    'it' => [
        'title' => 'Aiuto di OpenBistro: guide con immagini e domande', 'description' => 'Come usare OpenBistro, passo per passo e con le immagini: staff e tablet, menu, tavoli, comande, cucina, conto, prenotazioni, QR code, turni e statistiche.',
        'h1' => 'Aiuto', 'sub' => 'Guide brevi con le immagini dell’app. Per ognuna bastano un paio di minuti.',
        'groups' => ['start' => 'Per cominciare', 'service' => 'Durante il servizio', 'guests' => 'I tuoi clienti', 'office' => 'Dietro le quinte'],
        'steps' => '{n} passi', 'all' => 'Tutte le guide', 'next' => 'Guida successiva', 'tips' => 'Buono a sapersi', 'faq_title' => 'Domande', 'other_q' => 'Cerchi prezzo, dati o lingue? Guarda le <a href="{home}#faq">domande sul progetto</a>.',
        'missing' => 'Non l’hai trovato?', 'missing_text' => 'Scrivici: la risposta può diventare una guida.', 'write' => 'Scrivici', 'demo' => 'OpenBistro in dieci secondi', 'again' => 'Riguarda', 'demo_text' => 'Un tavolo si apre, la comanda va in cucina, il conto si divide.',
        'guides' => [
            'staff' => ['Aggiungi lo staff e un tablet', 'Ogni persona ha un ruolo, che decide cosa vede, e un PIN per usare i tablet condivisi.', [
                ['Aggiungi una persona', 'Apri <b>Staff</b> e tocca <b>Aggiungi una persona</b>. Scrivi il nome e scegli il ruolo. La mansione, come capo sala o runner, serve solo a riconoscere chi fa cosa.', 'person'],
                ['Dai un PIN, un’email o entrambi', 'Con il PIN usa i tablet condivisi. Con l’email riceve un link personale ed entra anche dal suo telefono.', null],
                ['Collega un tablet', 'Apri <b>Dispositivi</b>, tocca <b>Aggiungi un dispositivo</b> e dagli un nome. Ricevi un codice di 8 caratteri: sul tablet apri l’app, scegli <b>Collega un dispositivo condiviso</b> e scrivilo.', 'device'],
                ['Tocca il tuo nome, scrivi il PIN', 'Da ora il tablet mostra i nomi dello staff. Chi lo prende in mano tocca il suo e scrive il PIN; se resta fermo, si blocca da solo.', 'lock'],
            ], ['Se una persona va via, aprila in <b>Staff</b> e usa <b>Togli dallo staff</b>: il suo PIN smette subito di funzionare.', 'Dopo quanti minuti si blocca un tablet lo scegli in <b>Impostazioni</b>, alla voce <b>Blocca i dispositivi condivisi dopo</b>.']],
            'menu' => ['Scrivi il menu', 'Categorie, piatti, foto, allergeni e varianti. Decidi tu cosa vede il pubblico.', [
                ['Aggiungi un piatto', 'Apri <b>Menu</b> e tocca <b>Aggiungi un piatto</b>. Bastano il nome, il prezzo e la categoria; il resto può arrivare dopo.', 'dish'],
                ['Allergeni e varianti', 'Tocca gli allergeni che il piatto contiene, oppure accendi <b>Controllato: non ne contiene</b>. Con <b>Aggiungi un gruppo</b> scrivi le scelte, come formato o cottura, ognuna con il suo supplemento. In <b>Cosa si può togliere</b> elenchi gli ingredienti che qualcuno può non volere.', 'options'],
                ['Quando un piatto finisce', 'Tocca il simbolo accanto al prezzo e scegli <b>Esaurito per oggi</b>: domani mattina torna da solo. Nel menu pubblico resta in grigio, oppure sparisce se preferisci.', 'stock'],
                ['Pubblicalo', 'In <b>Pagina pubblica</b> accendi <b>Pubblica il menu</b>. Lì trovi l’indirizzo, il QR code da stampare e gli orari di apertura.', 'page'],
                ['Cosa vedono i clienti', 'Piatti, foto, prezzi e allergeni, nella lingua che scelgono. Senza app e senza account.', 'guest'],
            ], ['Un prezzo cambiato oggi non tocca le comande già prese.', 'Se una categoria va in cucina, al bar o a nessuno lo decidi nella categoria, con la matita accanto al suo nome.']],
            'rooms' => ['Disegna sale e tavoli', 'La mappa dell’app somiglia alla tua sala, così chiunque trova un tavolo a colpo d’occhio.', [
                ['Apri l’editor', 'In <b>Tavoli</b> tocca la matita in alto. Ogni sala ha la sua mappa: ne aggiungi una con <b>Aggiungi una sala</b>.', 'editor'],
                ['Aggiungi e trascina', 'Scegli una forma sotto la mappa e trascina il tavolo dov’è davvero. Con <b>Ruota</b> lo giri, con <b>Duplica</b> ne fai un altro uguale.', null],
                ['Posti e sedie', 'Tocca un tavolo per dargli un nome o un numero, i posti e le sedie. Un bancone ha le sedie da un lato solo.', 'table'],
                ['Tavolate condivise', 'Accendi <b>Tavolata condivisa</b>: ogni gruppo occupa solo i suoi posti e ha il suo conto.', 'shared'],
                ['Colori e sedie', 'In <b>Impostazioni</b>, alla voce <b>Aspetto dei tavoli</b>, scegli il colore di ogni stato e come sono disegnati sedie e piani.', 'look'],
            ], ['Non dimenticare <b>Salva</b>: fino a quel momento per gli altri non cambia nulla.']],
            'order' => ['Apri un tavolo e manda la comanda', 'Dai clienti che si siedono al foglio in cucina.', [
                ['Tocca un tavolo libero', 'In <b>Tavoli</b> il bianco vuol dire libero. La legenda sotto la mappa spiega gli altri colori.', 'map'],
                ['Quanti sono?', 'Imposta le persone e tocca <b>Apri il tavolo</b>. Una nota, come un’allergia, resta in vista sulla comanda.', 'open'],
                ['Scegli i piatti', 'In <b>Aggiungi piatti</b> un tocco aggiunge un piatto. Se ha delle varianti, o vuoi scrivere una nota per la cucina, te le chiede una finestra.', 'dishes'],
                ['Due uguali, ma uno diverso', 'Tocca il piatto nell’elenco, scegli <b>Solo uno</b> e tocca quello che non va messo in <b>Togli un ingrediente</b>. Anche una scelta o una nota può valere per uno solo. Vale pure per un piatto già mandato, finché non è pronto.', 'one'],
                ['Manda', 'Controlla l’elenco e tocca <b>Manda</b>. Cucina e bar lo vedono subito, ognuno con i suoi piatti.', 'send'],
                ['Una portata alla volta', 'Le portate dopo la prima possono aspettare: arrivano in cucina quando tocchi <b>Fai partire</b>.', 'course'],
            ], ['Per chi porta via usa <b>Asporto</b>: basta un nome e, se vuoi, un orario.', 'Ricordi il piatto e non il tavolo? La ricerca sopra la mappa trova i tavoli da quello che hanno ordinato.']],
            'kitchen' => ['Cucina e bar', 'Le comande arrivano da sole sullo schermo di chi le prepara.', [
                ['Leggi le comande', 'La più vecchia è la prima. Le note e gli ingredienti da togliere sono in rosso, <b>Modificato</b> segna un piatto che non è più come era stato mandato, e l’orologio dice da quanto aspetta il tavolo.', 'tickets'],
                ['Segna che è pronto', 'Tocca un piatto quando è pronto, oppure <b>Tutto pronto</b> per tutta la comanda.', null],
                ['La sala lo sa', 'Il tavolo diventa giallo sulla mappa di chi serve, che tocca il piatto quando l’ha portato.', 'serve'],
            ], ['Con <b>Cucina</b> e <b>Bar</b> in alto ogni schermo mostra solo i suoi piatti, e la campanella accende il suono.', 'Toccato per sbaglio? Toccalo di nuovo e il piatto torna indietro.']],
            'bill' => ['Dividi e chiudi il conto', 'In parti uguali, per persona, per piatto o per importo: i calcoli li fa l’app.', [
                ['Apri il conto', 'Dal tavolo tocca <b>Conto</b>. Trovi i piatti, il coperto e il totale, anche da stampare.', 'open'],
                ['Uno sconto, o un piatto offerto', 'Accanto a ogni piatto il segno di percentuale toglie qualcosa o lo offre. <b>Aggiungi uno sconto</b> vale per tutto il conto.', 'discount'],
                ['Scegli come dividerlo', '<b>Tutto</b>, <b>Parti uguali</b>, <b>Per persona</b>, <b>Per piatto</b> o <b>Un importo</b>. In parti uguali l’ultima è esattamente ciò che resta, al centesimo.', 'split'],
                ['Incassa', 'Scegli contanti, carta o buono pasto, aggiungi la mancia se c’è e tocca <b>Incassa {amount}</b>. Ripeti per ogni persona.', 'pay'],
                ['Chiudi', 'Quando è tutto pagato, <b>Chiudi il conto</b> libera il tavolo.', 'close'],
            ], ['OpenBistro non incassa e non emette scontrini fiscali: segna come ha pagato ognuno.', 'Chiuso per sbaglio? Apri il conto dall’elenco e usa <b>Riapri</b>.']],
            'move' => ['Sposta persone, unisci tavoli, aggiungi sedie', 'Quando arrivano altri amici, o qualcuno preferisce il giardino.', [
                ['Cambia tavolo', 'Nella comanda tocca i tre puntini, poi <b>Cambia tavolo</b>. Comanda e conto seguono le persone.', 'menu'],
                ['Sposta solo alcuni', 'Con <b>Sposta alcune persone</b> scegli quanti vanno via e quali piatti portano con sé.', 'some'],
                ['Unisci tavoli e aggiungi sedie', 'Con <b>Unisci tavoli, aggiungi sedie</b> due tavoli diventano uno per questa sera, e un tavolo può prendere le sedie di un altro. Puoi farlo anche mentre apri il tavolo.', 'join'],
                ['Guardalo sulla mappa', 'I tavoli uniti sono collegati, e le sedie prestate lasciano il loro tavolo. Quando il conto si chiude, tutto torna come prima.', 'joined'],
            ], []],
            'bookings' => ['Prenotazioni', 'Al telefono o dal web, con un tavolo tenuto libero quando si avvicina l’ora.', [
                ['Segna una prenotazione', 'In <b>Prenotazioni</b> tocca <b>Nuova prenotazione</b>: nome, persone, giorno e ora. Il tavolo lo scegli subito, oppure più tardi.', 'new'],
                ['Il tavolo si tiene libero da solo', 'Nella mezz’ora prima il tavolo è a strisce sulla mappa e risulta <b>Non disponibile</b>. I minuti si cambiano nelle impostazioni delle prenotazioni.', 'held'],
                ['Ti serve lo stesso?', 'Tocca il tavolo, scegli <b>Altre persone</b> e poi <b>Aprilo lo stesso</b>. Oppure usa <b>Sposta la prenotazione</b> e dai loro un altro tavolo.', 'force'],
                ['Quando arrivano', 'Tocca il tavolo o la prenotazione e scegli <b>Sono arrivati</b>: il tavolo si apre con il loro nome.', 'here'],
                ['Fai prenotare i clienti da soli', 'Nelle impostazioni delle prenotazioni accendi <b>Accetta prenotazioni dal web</b>. Condividi la pagina, o stampa il suo QR code.', 'web'],
            ], ['Gli orari che i clienti possono scegliere vengono dai tuoi orari di apertura.', 'Nome e contatti vengono cancellati circa trenta giorni dopo la prenotazione.']],
            'qr' => ['Menu e ordini dal tavolo', 'Un codice su ogni tavolo: i clienti leggono il menu e, se vuoi, ordinano da lì.', [
                ['Scegli cosa possono fare i clienti', 'In <b>Tavoli</b> tocca la matita e apri <b>QR code dei tavoli</b>. Per cominciare, <b>Ordinare, con la conferma dello staff</b> è la scelta più tranquilla.', 'mode'],
                ['Stampa i codici', '<b>Stampali tutti</b> prepara il foglio da ritagliare. Ogni codice è del suo tavolo e, in una tavolata condivisa, del suo posto.', null],
                ['Il cliente ordina', 'Inquadra il codice, sceglie i piatti e manda. Non servono app, nome o account.', 'guest'],
                ['Tu confermi', 'Il tavolo ti cerca sulla mappa. Aprilo, leggi cosa chiedono e scegli <b>Accetta</b>, che manda tutto in cucina, oppure <b>Rifiuta</b>.', 'confirm'],
            ], ['Se il tavolo l’hanno aperto i clienti, ricordati di scrivere quanti sono: da lì dipende il coperto.', 'Un codice è finito nelle mani sbagliate? Apri il tavolo in quell’elenco e usa <b>Cambia il codice</b>.']],
            'shifts' => ['Turni dello staff', 'La settimana di tutti, che lo staff vede solo quando è pronta.', [
                ['Aggiungi un turno', 'In <b>Turni</b> tocca <b>Nuovo turno</b>: persona, giorni e orari. Gli orari più usati sono a un tocco.', 'new'],
                ['Guarda tutta la settimana', 'Su uno schermo largo hai una riga per persona, su un telefono un elenco per giorno. <b>Mese</b> mostra il mese intero.', 'week'],
                ['Copia, pubblica, stampa', '<b>Copia la settimana</b> la ripete su quelle dopo. Lo staff vede i turni solo dopo <b>Pubblica</b>.', 'copy'],
            ], ['Per un giorno libero c’è <b>Riposo</b>, senza un motivo: le questioni personali e di salute non vanno scritte qui.']],
            'stats' => ['Statistiche', 'Arrivano dai conti che chiudi: non c’è niente da compilare.', [
                ['Scegli i giorni', 'Oggi, gli ultimi 7 giorni, un mese o i giorni che vuoi. Le frecce li confrontano con altrettanti giorni prima.', 'days'],
                ['Cosa si vende, e quando', 'I piatti più e meno venduti, gli incassi per giorno, le ore più piene e quanto restano occupati i tavoli.', 'dishes'],
                ['Per il commercialista', '<b>Scarica</b> prepara un file per un foglio di calcolo: conti, giorni, piatti, oppure tasse per aliquota.', 'files'],
            ], ['Non ci sono numeri sulle singole persone dello staff, per scelta.']],
            'settings' => ['Coperto, tasse e mance', 'Quello che imposti una volta, e poi trovi su ogni conto.', [
                ['Coperto e servizio', 'In <b>Impostazioni</b> scrivi il coperto a persona e, se lo applichi, il servizio in percentuale.', 'cover'],
                ['Tasse', 'Scrivi le tue aliquote e scegli la principale. Ogni categoria o piatto può averne un’altra, e puoi scrivere il prezzo con la tassa o senza.', 'taxes'],
                ['Mance', 'Accendi <b>Segna le mance</b> se vuoi annotarle quando qualcuno paga. Restano fuori dall’incasso.', null],
            ], ['Le aliquote giuste dipendono dal paese e da cosa vendi: chiedi al commercialista.']],
        ],
        'faq' => [
            ['Devo ricaricare la pagina per vedere le nuove comande?', 'No. Tavoli, comande, conti, prenotazioni e turni si aggiornano da soli su ogni schermo, in un paio di secondi.'],
            ['Cosa succede se cade la connessione?', 'Quello che hai già mandato è al sicuro. I piatti che stavi scegliendo restano sul tuo schermo e li puoi mandare quando la connessione torna. Senza connessione l’app non può ricevere o mandare comande.'],
            ['Due persone possono lavorare sullo stesso tavolo?', 'Sì. Ognuna vede quello che manda l’altra.'],
            ['Ho mandato un piatto sbagliato. E adesso?', 'Toccalo nella comanda e scegli <b>Annulla il piatto</b>: esce dal conto e la cucina viene avvisata.'],
            ['Un cameriere ha dimenticato il PIN', 'Un titolare o un responsabile apre la persona in <b>Staff</b> e ne scrive uno nuovo.'],
            ['Posso usarlo sul mio telefono e sul tablet del locale?', 'Sì. Sul tuo telefono entri con l’email, sul tablet condiviso con il PIN.'],
            ['Come lo installo come un’app?', 'Aprilo nel browser e scegli «Aggiungi alla schermata Home» o «Installa app» dal menu del browser.'],
            ['Dove cambio tema e lingua?', 'Su un computer in alto e in fondo alla pagina; su un telefono nella finestra del tuo profilo, toccando le tue iniziali.'],
            ['Posso collegare il mio sito o la mia cassa?', 'Sì, con le chiavi API e i webhook, una volta che sei stato abilitato. Lo spiega la <a href="developers.php">pagina per sviluppatori</a>.'],
        ],
    ],
];

/** The short film of the app: a table opens, the order reaches the kitchen, the bill is split. It has no sound: the words are on the picture and under it. */
function demo_film(string $lang): string
{
    $t = HELP_TEXTS[$lang];
    $v = static fn(string $f): string => $f . '?v=' . (@filemtime(dirname(__DIR__) . '/' . $f) ?: 1);
    return '<figure class="film"><video src="' . $v("assets/video/demo-$lang.mp4") . '" poster="' . $v("assets/video/demo-$lang.webp") . '" width="1920" height="1080" controls muted playsinline preload="none" aria-label="' . $t['demo'] . '" data-again="' . $t['again'] . '"></video><figcaption>' . $t['demo_text'] . '</figcaption></figure>';
}

/** The same, for search engines. */
function demo_data(string $lang): array
{
    return ['@type' => 'VideoObject', 'name' => HELP_TEXTS[$lang]['demo'], 'description' => HELP_TEXTS[$lang]['demo_text'], 'inLanguage' => $lang, 'thumbnailUrl' => SITE_URL . "assets/video/demo-$lang.webp", 'contentUrl' => SITE_URL . "assets/video/demo-$lang.mp4", 'uploadDate' => '2026-12-28T12:00:00+01:00', 'duration' => 'PT11S'];
}

function help_url(string $guide, string $lang): string
{
    $q = http_build_query(array_filter(['guide' => $guide, 'lang' => $lang === 'it' ? 'it' : '']), '', '&amp;');
    return 'help.php' . ($q ? "?$q" : '');
}

/** What search engines are told: the questions, or the steps of a guide. */
function help_data(string $guide, string $lang): array
{
    $t = HELP_TEXTS[$lang];
    $plain = static fn(string $s): string => strip_tags(str_replace(' {amount}', '', $s));
    if ($guide === '') return ['@context' => 'https://schema.org', '@type' => 'FAQPage', 'inLanguage' => $lang, 'mainEntity' => array_map(fn($q) => ['@type' => 'Question', 'name' => $q[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $plain($q[1])]], $t['faq'])];
    [$title, $about, $steps] = $t['guides'][$guide];
    $url = SITE_URL . html_entity_decode(help_url($guide, $lang));
    return ['@context' => 'https://schema.org', '@type' => 'HowTo', 'name' => $title, 'description' => $about, 'inLanguage' => $lang, 'step' => array_map(fn($i) => ['@type' => 'HowToStep', 'position' => $i + 1, 'name' => $steps[$i][0], 'text' => $plain($steps[$i][1]), 'url' => "$url#step-" . ($i + 1)]
        + ($steps[$i][2] ? ['image' => SITE_URL . "assets/help/$guide-{$steps[$i][2]}-$lang.webp"] : []), array_keys($steps))];
}
