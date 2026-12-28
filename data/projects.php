<?php
/**
 * The projects of the portal: one entry each, shown in this order.
 *
 *   cat        games | work | home | learn
 *   level      1 = in preparation, 2 = in testing, 3 = stable   (the three bars of the mark)
 *   account    none | optional | required
 *   offline    works without a connection after the first visit
 *   play       id on Google Play (or '')
 *   url        where the app lives: /<slug>/ here, or a full address elsewhere; '' = it cannot be opened yet
 *   source     folder in the repository of $site['source'], or a full address; '' = not published yet
 *   privacy    address of its privacy notice, relative to the app ('' = none)
 *   shots      how many screenshots of a phone in assets/projects/<slug>/ (1.jpg, 2.jpg…)
 *   tablet     optional: how many from a tablet (t1.jpg, t2.jpg…, 1180 × 820)
 *   desk       optional: how many from a computer (d1.jpg, d2.jpg…, 1440 × 900)
 *   accent     the main colour of the app: its error pages (404, 403, 500…) use it
 *   invite     optional: true = for now only for the accounts the administrators turn on (the pages say so, with the
 *              address to ask for it: $site['contact'])
 *   own        optional: the files, among favicon.ico, sitemap.xml and llms.txt, that the project writes by itself
 *              (tools/project-files.php leaves them alone)
 */
$five = ['en', 'it', 'fr', 'de', 'es'];
$two = ['en', 'it'];

return [
    'chess' => [
        'name' => 'Chess', 'accent' => '#1E9E5E', 'cat' => 'games', 'level' => 3, 'account' => 'optional', 'offline' => true, 'play' => 'com.saverio.chess',
        'url' => '/chess/', 'source' => 'chess', 'privacy' => 'privacy.html', 'langs' => $five, 'shots' => 5, 'tablet' => 3, 'desk' => 3,
        'it' => ['Scacchi con un amico, uno sconosciuto o il computer.',
            'Crea una stanza e manda il codice a un amico, cerca un avversario a caso, gioca in due sullo stesso dispositivo o sfida il computer. I suggerimenti spiegano perché una mossa è buona, non solo quale fare.',
            ['300 livelli contro il computer, partita del giorno e Sopravvivenza', 'Dodici lezioni: forchette, inchiodature e primi matti', 'Stanze con codice, amici e badge; account solo se lo vuoi']],
        'en' => ['Chess with a friend, a stranger or the computer.',
            'Create a room and send the code to a friend, look for a random opponent, share one device or play the computer. The tips explain why a move is good, not only which one to play.',
            ['300 levels against the computer, a daily game and Survival', 'Twelve lessons: forks, pins and first mates', 'Rooms with a code, friends and badges; an account only if you want one']],
    ],
    'thinkhop' => [
        'name' => 'ThinkHop', 'accent' => '#5B3FD6', 'cat' => 'games', 'level' => 3, 'account' => 'optional', 'offline' => true, 'play' => 'com.saverio.thinkhop',
        'url' => '/thinkhop/', 'source' => 'thinkhop', 'privacy' => 'privacy.html', 'langs' => $five, 'shots' => 4, 'tablet' => 4, 'desk' => 4,
        'it' => ['Mille livelli di logica, uno più infido dell’altro.',
            'Bugiardi e sinceri, forzieri, mini sudoku, ragionamenti assurdi e trappole per chi risponde di fretta. I livelli sono divisi in mondi e diventano sempre più difficili.',
            ['1.000 livelli', 'Sfida del giorno con classifica', 'Amici e username solo se li vuoi']],
        'en' => ['A thousand logic levels, each sneakier than the last.',
            'Liars and truth-tellers, treasure chests, mini sudoku, absurd reasoning and traps for those who answer too fast. Levels are grouped into worlds and keep getting harder.',
            ['1,000 levels', 'A daily challenge with a ranking', 'Friends and a username only if you want them']],
    ],
    'foodtrack' => [
        'name' => 'FoodTrack', 'accent' => '#3D8B40', 'cat' => 'home', 'level' => 3, 'account' => 'required', 'offline' => false, 'play' => 'com.saverio.foodtrack',
        'url' => '/foodtrack/', 'source' => 'foodtrack', 'privacy' => 'privacy.html', 'langs' => $two, 'shots' => 4, 'tablet' => 4, 'desk' => 4,
        'it' => ['Cosa c’è in frigo, e per quanto ancora.',
            'Segna quello che hai in frigo, freezer e dispensa: FoodTrack ti avvisa prima che scada. Puoi condividere gli spazi con chi vive con te, così la lista della spesa è una sola per tutti.',
            ['Avvisi prima della scadenza', 'Spazi e liste della spesa condivisi', 'Piano dei pasti e ricette con quello che hai già']],
        'en' => ['What is in the fridge, and for how long.',
            'Note what is in your fridge, freezer and pantry, and FoodTrack warns you before it expires. Share the spaces with the people you live with, so there is one shopping list for everybody.',
            ['Alerts before food expires', 'Shared spaces and shopping lists', 'Meal plan and recipes with what you already have']],
    ],
    'sudoku' => [
        'name' => 'Sudoku', 'accent' => '#2563EB', 'cat' => 'games', 'level' => 3, 'account' => 'optional', 'offline' => true, 'play' => 'com.saverio.sudoku',
        'url' => '/sudoku/', 'source' => 'sudoku', 'privacy' => 'privacy.html', 'langs' => $five, 'shots' => 5, 'tablet' => 3, 'desk' => 3,
        'it' => ['Il classico, con suggerimenti che insegnano.',
            'Quattro difficoltà, note a matita che diventano penna con un tocco e suggerimenti che spiegano la logica della prossima mossa. Schemi e soluzioni si generano sul tuo dispositivo.',
            ['300 livelli, griglia del giorno e Sopravvivenza', 'Otto lezioni, dalle regole ai candidati bloccati', 'Note a matita e aiuti spiegati; account solo se lo vuoi']],
        'en' => ['The classic, with tips that teach.',
            'Four difficulty levels, pencil notes that turn into ink with a tap, and tips that explain the logic of the next move. Grids and solutions are generated on your device.',
            ['300 levels, a daily grid and Survival', 'Eight lessons, from the rules to locked candidates', 'Pencil notes and explained tips; an account only if you want one']],
    ],
    'mycurriculum' => [
        'name' => 'MyCurriculum', 'accent' => '#3D52D5', 'cat' => 'work', 'level' => 3, 'account' => 'required', 'offline' => false, 'play' => 'com.saverio.mycurriculum',
        'url' => '/mycurriculum/', 'source' => 'mycurriculum', 'privacy' => 'privacy.html', 'langs' => $two, 'shots' => 4, 'tablet' => 3, 'desk' => 3,
        'it' => ['Un solo CV, in tutte le lingue che ti servono.',
            'Scrivi il curriculum una volta e tieni una versione per ogni lingua. Ognuna si scarica in PDF con testo selezionabile, oppure si pubblica come pagina web che mostra solo quello che hai deciso tu.',
            ['Quattro modelli', 'Importa il CV che hai già dal suo PDF', 'Decidi campo per campo cosa è pubblico']],
        'en' => ['One CV, in every language you need.',
            'Write your CV once and keep a version for each language. Each one downloads as a PDF with selectable text, or goes online as a web page that shows only what you choose.',
            ['Four templates', 'Import the CV you already have from its PDF', 'Choose field by field what is public']],
    ],
    'forkville' => [
        'name' => 'Forkville', 'accent' => '#D9653B', 'cat' => 'games', 'level' => 3, 'account' => 'required', 'offline' => false, 'play' => 'com.saverio.forkville',
        'url' => '/forkville/', 'source' => 'forkville', 'privacy' => 'privacy.html', 'langs' => $two, 'shots' => 4, 'tablet' => 3, 'desk' => 3,
        'it' => ['Il tuo ristorante in 3D, dall’orto al conto.',
            'Parti da un lotto vuoto, costruisci e arreda il locale, assumi cuochi e camerieri, coltiva gli ingredienti e migliora i piatti. Poi vai a vedere come se la cavano i ristoranti degli amici.',
            ['Costruzione e arredamento in 3D', 'Personale, orto e ricette', 'Visite agli amici e classifica settimanale']],
        'en' => ['Your own restaurant in 3D, from garden to bill.',
            'Start with an empty plot, build and furnish the place, hire chefs and waiters, grow ingredients and improve your dishes. Then go and see how your friends’ restaurants are doing.',
            ['Building and furnishing in 3D', 'Staff, garden and recipes', 'Visits to friends and a weekly ranking']],
    ],
    'prism-mine' => [
        'name' => 'Prism Mine', 'accent' => '#F2A93B', 'cat' => 'games', 'level' => 3, 'account' => 'optional', 'offline' => true, 'play' => 'com.saverio.prismmine',
        'url' => '/prism-mine/', 'source' => 'prism-mine', 'privacy' => 'privacy.html', 'langs' => $five, 'shots' => 5, 'tablet' => 3, 'desk' => 3,
        'it' => ['Trova le gemme nascoste leggendo la luce.',
            'Spara raggi in una miniera buia, guarda da dove escono e di che colore, e deduci dove sono le gemme. Da solo, con la miniera del giorno o in duello online.',
            ['300 miniere, miniera del giorno e Sopravvivenza', 'Nove lezioni su rimbalzi, colori e raggi furbi', 'Duelli online, amici e badge; account solo se lo vuoi']],
        'en' => ['Find hidden gems by reading the light.',
            'Send beams into a dark mine, see where they come out and in which colour, and work out where the gems are. Alone, with the daily mine, or in online duels.',
            ['300 mines, a daily mine and Survival', 'Nine lessons on bounces, colours and clever beams', 'Online duels, friends and badges; an account only if you want one']],
    ],
    'savawards' => [
        'name' => 'SavAwards', 'accent' => '#1B3AA8', 'cat' => 'learn', 'level' => 1, 'account' => 'optional', 'offline' => false, 'play' => '',
        'url' => '/savawards/', 'source' => 'savawards', 'privacy' => 'privacy.html', 'langs' => ['en'], 'shots' => 0,
        'it' => ['Recensioni indipendenti del software europeo e libero.',
            'Ogni prodotto è provato a mano su dispositivi dichiarati e valutato da 0 a 10 su criteri pubblici: privacy, sicurezza, apertura, sovranità europea e altro. Ogni anno gli awards ai migliori, con certificati che chiunque può verificare. Chi si registra può recensire, commentare, salvare i preferiti e proporre correzioni.',
            ['Voti per criterio con note, storico pubblico e dispositivi del test', 'Alternative ai servizi più noti e confronto fino a 4 prodotti', 'Awards annuali, premio del pubblico e certificati con codice unico', 'Accesso con email o SavAccount, senza Google']],
        'en' => ['Independent reviews of European and free software.',
            'Every product is tried by hand on stated devices and scored from 0 to 10 on public criteria: privacy, security, openness, European sovereignty and more. Every year, awards for the best, with certificates anyone can verify. Members can review, comment, save favourites and propose corrections.',
            ['Scores by criterion with notes, public history and test devices', 'Alternatives to well-known services and side-by-side comparison of up to 4 products', 'Yearly awards, People’s choice and certificates with a unique code', 'Sign in with email or SavAccount, no Google']],
    ],
    'fucina' => [
        'name' => 'Fucina', 'accent' => '#B4235A', 'cat' => 'learn', 'level' => 3, 'account' => 'required', 'offline' => false, 'play' => 'com.saverio.fucina',
        'url' => '/fucina/', 'source' => 'fucina', 'privacy' => 'privacy.html', 'langs' => $two, 'shots' => 4, 'tablet' => 4, 'desk' => 4,
        'it' => ['Imparare a programmare un livello alla volta.',
            'Da HTML, CSS e JavaScript a Python, Java, SQL, Kotlin, Swift e Rust: livelli sempre più difficili, esercizi veloci e piccoli giochi. Le Scintille che guadagni sbloccano i certificati.',
            ['Corsi su web, linguaggi e database', 'Sfida del giorno con classifica', 'Il codice che scrivi resta nel browser']],
        'en' => ['Learn to code one level at a time.',
            'From HTML, CSS and JavaScript to Python, Java, SQL, Kotlin, Swift and Rust: levels that get harder, quick drills and small games. The Sparks you earn unlock certificates.',
            ['Courses on the web, languages and databases', 'A daily challenge with a ranking', 'The code you write stays in your browser']],
    ],
    'connect-four' => [
        'name' => 'Connect Four', 'accent' => '#D946EF', 'cat' => 'games', 'level' => 3, 'account' => 'optional', 'offline' => true, 'play' => 'com.saverio.connectfour',
        'url' => '/connect-four/', 'source' => 'connect-four', 'privacy' => 'privacy.html', 'langs' => $five, 'shots' => 5, 'tablet' => 3, 'desk' => 3,
        'it' => ['Quattro in fila, con i colori che vuoi.',
            'Il classico Forza Quattro: con un amico tramite codice, con un avversario a caso, sullo stesso dispositivo o contro il computer.',
            ['300 livelli contro il computer, partita del giorno e Sopravvivenza', 'Stanze con codice, avversari a caso e chat', 'Amici, badge e classifiche; account solo se lo vuoi']],
        'en' => ['Four in a row, in the colours you like.',
            'The classic four-in-a-row: with a friend and a code, with a random opponent, on the same device or against the computer.',
            ['300 levels against the computer, a daily game and Survival', 'Rooms with a code, random opponents and chat', 'Friends, badges and rankings; an account only if you want one']],
    ],
    'letterhop' => [
        'name' => 'LetterHop', 'accent' => '#E8590C', 'cat' => 'games', 'level' => 3, 'account' => 'optional', 'offline' => true, 'play' => 'com.saverio.letterhop',
        'url' => '/letterhop/', 'source' => 'letterhop', 'privacy' => 'privacy.html', 'langs' => $five, 'shots' => 5, 'tablet' => 3, 'desk' => 3,
        'it' => ['Da una parola all’altra, una lettera per volta.',
            'Hai una parola di partenza e una di arrivo: cambia una lettera alla volta, e ogni passaggio deve essere una parola vera. Meno parole usi, più punti fai.',
            ['300 livelli, scala del giorno e Sopravvivenza', 'Cinque lingue con i loro dizionari, anche offline', 'Amici, badge e classifiche; account solo se lo vuoi']],
        'en' => ['From word to word, one letter at a time.',
            'You get a start word and a target word: change one letter at a time, and every step must be a real word. The fewer words you use, the more points you get.',
            ['300 levels, a daily ladder and Survival', 'Five languages with their own dictionaries, offline too', 'Friends, badges and rankings; an account only if you want one']],
    ],
    'jigsaw' => [
        'name' => 'Jigsaw', 'accent' => '#059669', 'cat' => 'games', 'level' => 2, 'account' => 'optional', 'offline' => true, 'play' => '',
        'url' => '/jigsaw/', 'source' => 'jigsaw', 'privacy' => 'privacy.html', 'langs' => $five, 'shots' => 0,
        'it' => ['Puzzle a incastro in mondi a tema.',
            'I pezzi sono mischiati sul tavolo e si possono ruotare come vuoi; si accostano giusti o sbagliati, come su un tavolo vero. Con un account, dieci mondi da 30 livelli sempre più difficili.',
            ['Da 12 a 154 pezzi, ruotabili liberamente', 'Dieci mondi a tema con un account', 'Immagini disegnate sul dispositivo']],
        'en' => ['Jigsaw puzzles in themed worlds.',
            'The pieces are mixed on the table and can be turned any way you like; they join right or wrong, as on a real table. With an account, ten worlds of 30 levels that get harder and harder.',
            ['From 12 to 154 pieces you can turn freely', 'Ten themed worlds with an account', 'Pictures drawn on your device']],
    ],
    'giftwise' => [
        'name' => 'Giftwise', 'accent' => '#B4235A', 'cat' => 'home', 'level' => 3, 'account' => 'required', 'offline' => false, 'play' => 'com.saverio.giftwise',
        'url' => '/giftwise/', 'source' => 'giftwise', 'privacy' => 'privacy.html', 'langs' => $two, 'shots' => 4, 'tablet' => 3, 'desk' => 3,
        'it' => ['Liste dei desideri che non rovinano la sorpresa.',
            'Crea una lista per ogni occasione. Chi ti segue si mette d’accordo su chi regala cosa e ne parla in una chat che tu non vedi mai.',
            ['Una lista per ogni occasione', '«Lo prendo io», visibile solo agli altri', 'Chat nascosta a chi riceve il regalo']],
        'en' => ['Wish lists that keep the surprise.',
            'Create a list for every occasion. The people who follow you agree on who gives what and talk about it in a chat you never see.',
            ['A list for every occasion', '“I’m getting it”, seen only by the others', 'A chat hidden from the person receiving the gift']],
    ],
    'openbistro' => [
        'name' => 'OpenBistro', 'accent' => '#1F4B57', 'cat' => 'work', 'level' => 2, 'account' => 'required', 'offline' => false, 'play' => '',
        'url' => '/openbistro/', 'source' => 'openbistro', 'privacy' => 'privacy.html', 'langs' => $two, 'shots' => 3, 'tablet' => 2, 'desk' => 2,
        'own' => ['favicon.ico', 'sitemap.xml', 'llms.txt'],
        'it' => ['Gestisci il tuo ristorante: tavoli, ordini, menu e conti.',
            'Per ristoranti, pizzerie, bar, caffetterie e pub: tavoli, comande, cucina, conto da dividere, menu digitale, prenotazioni, ordini con il QR code, turni e statistiche. I locali si aprono su richiesta, pochi alla volta; le guide spiegano tutto passo per passo.',
            ['La mappa delle sale, con tavoli da unire, spostare e dividere', 'Le comande arrivano da sole in cucina e al bar', 'Conto in parti uguali, per persona, per piatto o per importo', 'Menu pubblico con allergeni, prenotazioni e ordini dal tavolo', 'Turni, statistiche e tablet condivisi con un PIN', 'Gratis e open source, senza commissioni']],
        'en' => ['Run your restaurant: tables, orders, menu and bills.',
            'For restaurants, pizzerias, bars, cafés and pubs: tables, orders, kitchen, a bill to split, a digital menu, bookings, QR code orders, shifts and statistics. Venues open on request, a few at a time; step-by-step guides explain everything.',
            ['The map of the rooms, with tables to join, move and split', 'Orders reach the kitchen and the bar by themselves', 'A bill in equal parts, by person, by dish or by amount', 'A public menu with allergens, bookings and orders from the table', 'Shifts, statistics and shared tablets with a PIN', 'Free and open source, with no commission']],
    ],
    'shhanta' => [
        'name' => 'Shhanta', 'accent' => '#0F7A50', 'cat' => 'home', 'level' => 3, 'account' => 'required', 'offline' => false, 'play' => '',
        'url' => '/shhanta/', 'source' => 'shhanta', 'privacy' => 'privacy.html', 'langs' => $two, 'shots' => 0,
        'it' => ['Il Secret Santa, senza bigliettini.',
            'Crea un gruppo, manda il link agli amici ed estrai i nomi. Ognuno scopre solo a chi deve fare il regalo, e nemmeno chi organizza sa il resto.',
            ['Un link di invito, con scadenza se la vuoi', 'Budget a persona', 'Estrazione unica: un’email avvisa tutti, senza svelare il nome', 'Il nome è sotto un pacchetto da grattare con il dito o il mouse', 'Niente password: un codice via email']],
        'en' => ['Secret Santa, without the slips of paper.',
            'Create a group, send the link to your friends and draw the names. Everyone finds out only who they are giving to, and not even the organiser knows the rest.',
            ['An invitation link, with a deadline if you want one', 'Budget per person', 'One single draw: an email tells everyone, without revealing the name', 'The name is under a parcel you scratch off with a finger or the mouse', 'No passwords: a code by email']],
    ],
    'sea-battle' => [
        'name' => 'Sea Battle', 'accent' => '#0E8C83', 'cat' => 'games', 'level' => 3, 'account' => 'optional', 'offline' => true, 'play' => 'com.saverio.seabattle',
        'url' => '/sea-battle/', 'source' => 'sea-battle', 'privacy' => 'privacy.html', 'langs' => $five, 'shots' => 5, 'tablet' => 3, 'desk' => 3,
        'it' => ['Nascondi la flotta, affonda l’altra.',
            'La battaglia navale di sempre: online con un amico o uno sconosciuto, sullo stesso dispositivo o contro il computer.',
            ['300 battaglie contro il computer, battaglia del giorno e Sopravvivenza', 'Dieci lezioni di tattica: scacchiera, probabilità, direzione', 'Stanze con codice, amici e badge; account solo se lo vuoi']],
        'en' => ['Hide your fleet, sink the other one.',
            'The naval battle everybody knows: online with a friend or a stranger, on the same device or against the computer.',
            ['300 battles against the computer, a daily battle and Survival', 'Ten tactics lessons: parity, probability, direction', 'Rooms with a code, friends and badges; an account only if you want one']],
    ],
    'faceguess' => [
        'name' => 'FaceGuess', 'accent' => '#6C5CE7', 'cat' => 'games', 'level' => 3, 'account' => 'optional', 'offline' => false, 'play' => 'com.saverio.faceguess',
        'url' => '/faceguess/', 'source' => 'faceguess', 'privacy' => 'privacy.html', 'langs' => $five, 'shots' => 5, 'tablet' => 3, 'desk' => 3,
        'it' => ['Chi è? Con facce nuove a ogni partita.',
            'Un gioco di deduzione per due: fai domande da sì o no finché non resta una faccia sola. I personaggi si generano da capo ogni volta.',
            ['Nuovo: contro il computer, 300 livelli e Sopravvivenza', 'Volti sempre nuovi, online o faccia a faccia', 'Amici e badge; account solo se lo vuoi']],
        'en' => ['Who is it? With new faces every match.',
            'A deduction game for two: ask yes-or-no questions until only one face is left. The characters are generated from scratch each time.',
            ['New: against the computer, 300 levels and Survival', 'Always new faces, online or face to face', 'Friends and badges; an account only if you want one']],
    ],
];
