<?php
/**
 * SavOffice — the data of the suite, in one place: read by the page of the suite (index.php, app.php) and by the first
 * page of every app for whoever is not signed in (landing.php, drawn by ../assets/savoffice/savoffice.js).
 * Needs $lang ('it' | 'en') and ../data/projects.php (which loads savdrive/lib/space.php, for the space of SavDrive). The words of each app (name, what it is, features) are in ../data/projects.php.
 */
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); return; } // data only, not a page

/** The colour of an app as the background of white text: the same hue, darkened just enough to reach 4.5:1 (WCAG AA). */
if (!function_exists('savoffice_solid')) {
    function savoffice_solid(string $hex): string
    {
        $rgb = array_map('hexdec', str_split(ltrim($hex, '#'), 2));
        $lum = function (array $c): float {
            $l = array_map(fn($v) => ($v /= 255) <= .04045 ? $v / 12.92 : (($v + .055) / 1.055) ** 2.4, $c);
            return .2126 * $l[0] + .7152 * $l[1] + .0722 * $l[2];
        };
        for ($k = 1.0; $k > .3 && 1.05 / ($lum(array_map(fn($v) => $v * $k, $rgb)) + .05) < 4.5; $k -= .01);
        return $k === 1.0 ? $hex : vsprintf('#%02x%02x%02x', array_map(fn($v) => (int)round($v * $k), $rgb));
    }
}
// slug => [colour, screenshot of a computer, of a phone, what sets it apart (it, en)]
$apps = [
    'savdrive' => ['#0a6fb0', 'd1.jpg', '1.jpg', 'Ogni account ha ' . savspace_size(savspace_default(), 'it') . ', e i documenti, i fogli di calcolo e le presentazioni di SavOffice nascono qui e si aprono nella loro app con un tocco. E per i file grandi, un link temporaneo che scade da solo, anche con password.', 'Every account has ' . savspace_size(savspace_default(), 'en') . ', and the documents, spreadsheets and presentations of SavOffice are born here and open in their app with one press. And for big files, a temporary link that expires by itself, with a password too.'],
    'savdocuments' => ['#0f6e56', 'd2.jpg', '2.jpg', 'Si scrive anche senza connessione: le modifiche partono appena torna la rete. E apre e salva i file Word.', 'You can write with no connection: changes go out as soon as the network is back. And it opens and saves Word files.'],
    'savspreadsheets' => ['#4d7c0f', 'd2.jpg', '2.jpg', 'Le formule si scrivono come in ogni foglio di calcolo, e i file di Excel e LibreOffice si aprono con le loro formule e il loro aspetto. Chi lavora con te vede su quale cella sei.', 'Formulas are written as in every spreadsheet, and Excel and LibreOffice files open with their formulas and their look. Whoever works with you sees which cell you are on.'],
    'savbooks' => ['#8a2346', 'd1.jpg', '2.jpg', 'Parte da un documento di SavDocuments o da un file .savdoc e lo trasforma in libro; la copertina si disegna da sola, e l’EPUB è pronto per i negozi.', 'Starts from a SavDocuments document or a .savdoc file and turns it into a book; the cover draws itself, and the EPUB is ready for the shops.'],
    'savpresentations' => ['#6d3bef', 'd1.jpg', '2.jpg', 'Più persone sulla stessa slide nello stesso momento, link usa e getta per chi deve solo guardare, e funziona anche offline.', 'Several people on the same slide at once, single-use links for those who only need to look, and it works offline too.'],
    'savschedules' => ['#1f56d1', 'd2.jpg', '2.jpg', 'Chi risponde non deve registrarsi; i posti presi non li può prendere nessun altro, e la data scelta finisce nel tuo calendario.', 'Whoever answers needs no account; a slot once taken cannot be taken by anyone else, and the chosen date lands in your calendar.'],
    'savcalendar' => ['#c93a2f', 'd2.jpg', '1.jpg', 'Un link privato lo mostra in Google, Outlook e Apple; e ci trovi da soli sondaggi, posti prenotati, scadenze e newsletter.', 'A private link shows it in Google, Outlook and Apple; and polls, booked slots, due days and newsletters show up in it by themselves.'],
    'savtasks' => ['#0b7a87', 'd2.jpg', '2.jpg', 'Scrivi «domani 15:00 !alta #lavoro» e capisce da solo scadenza, priorità ed etichetta. Ogni lista diventa una bacheca, e con il timer tracci il tempo e le ore da fatturare.', 'Type “tomorrow 3pm !high #work” and it understands the due time, priority and label. Any list becomes a board, and the timer tracks your time and billable hours.'],
    'savforms' => ['#86329e', 'd3.jpg', '2.jpg', 'Quattordici tipi di domande, un grafico per ognuna, e il modulo si chiude da solo alla scadenza, segnata in SavCalendar.', 'Fourteen kinds of questions, a chart for each, and the form closes by itself at its deadline, marked in SavCalendar.'],
    'savwhiteboard' => ['#c45a0c', 'd2.jpg', '2.jpg', 'La penna sente la pressione e, con il pennino, il palmo non disegna: come scrivere su una lavagna vera, ma senza bordi.', 'The pen feels the pressure and, with a stylus, the palm does not draw: like writing on a real board, but without edges.'],
    'savdiagrams' => ['#4352d6', 'd1.jpg', '1.jpg', 'I connettori restano attaccati quando sposti le forme, e organigrammi e mappe mentali si dispongono da soli; uno schizzo di SavWhiteboard diventa un diagramma pulito.', 'Connectors stay attached when you move the shapes, and org charts and mind maps lay themselves out; a sketch in SavWhiteboard becomes a clean diagram.'],
    'savnotes' => ['#7b5434', 'd1.jpg', '2.jpg', 'Fogli veri, di formato fisso: sullo stesso foglio scrivi a mano e digiti, e il testo continua sul foglio successivo.', 'Real sheets of a fixed size: on the same sheet you write by hand and type, and the text carries on to the next sheet.'],
    'savmail' => ['#2563eb', 'd1.jpg', '1.jpg', 'Gmail, Outlook, Aruba o qualsiasi casella IMAP nella stessa posta in arrivo, e le password delle caselle restano cifrate sui tuoi dispositivi.', 'Gmail, Outlook, Aruba or any IMAP mailbox in the same inbox, and the passwords of the mailboxes stay encrypted on your devices.'],
    'savphotos' => ['#b7791f', 'd1.jpg', '1.jpg', 'Il backup salta le foto che hai già e tiene la data di scatto; una cartella intera diventa un album con il suo nome.', 'The backup skips the photos you already have and keeps the date they were taken; a whole folder becomes an album with its name.'],
    'savpodcasts' => ['#3b4b63', 'd1.jpg', '1.jpg', 'I podcast arrivano dai loro feed e dai cataloghi aperti, mai dalle grandi piattaforme; il punto di ascolto ti segue su ogni dispositivo.', 'Podcasts come from their own feeds and open catalogues, never from the big platforms; where you stopped follows you on every device.'],
    'savreads' => ['#3d40a0', 'd1.jpg', '1.jpg', 'Salvi un articolo e lo leggi pulito, senza pubblicità né tracker, con le tue evidenziazioni; la lista di Pocket entra con i suoi tag, e accanto ci sono i tuoi feed.', 'Save an article and read it clean, without ads or trackers, with your highlights; your Pocket list comes in with its tags, and your feeds sit next to it.'],
    'savsplits' => ['#1a7f37', 'd1.jpg', '1.jpg', 'Chi ha il link entra senza account; i saldi si pareggiano con il minor numero di pagamenti, anche per i millesimi di un condominio. E in «Le mie spese» la tua quota di ogni gruppo, con le spese personali e l’estratto conto della banca.', 'Whoever has the link joins without an account; balances are settled with the fewest payments, even by the thousandths of a condominium. And in “My spending”, your share of every group, with your personal expenses and your bank statement.'],
    'savcontacts' => ['#4338ca', 'd1.jpg', '1.jpg', 'Lo stesso contatto scritto due volte viene trovato e unito; vCard e CSV di Google e Outlook entrano ed escono senza perdere niente.', 'The same contact written twice is found and merged; vCard and CSV of Google and Outlook come in and go out without losing anything.'],
    'savnewsletters' => ['#c2307a', 'd3.jpg', '3.jpg', 'Ogni gruppo ha i suoi ruoli: qualcuno scrive, qualcun altro approva, e niente parte per sbaglio a centinaia di persone.', 'Each group has its roles: someone writes, someone else approves, and nothing goes out by mistake to hundreds of people.'],
];
ksort($apps); // alphabetical: the same order as the SavOffice button in the apps
$n = count($apps);
$words = ['it' => [9 => 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove', 'venti'], 'en' => [9 => 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']];
$nw = fn(string $l): string => $words[$l][$n] ?? (string)$n; // the number of the apps in words
// what each app is, for the small screens where the whole names do not fit (the same words as the SavOffice button)
$short = ['savdrive' => ['File e cartelle', 'Files and folders'], 'savdocuments' => ['Documenti', 'Documents'], 'savspreadsheets' => ['Fogli di calcolo', 'Spreadsheets'], 'savbooks' => ['Libri', 'Books'], 'savpresentations' => ['Presentazioni', 'Presentations'], 'savschedules' => ['Sondaggi e posti', 'Polls and slots'],
    'savcalendar' => ['Calendario', 'Calendar'], 'savtasks' => ['Attività', 'Tasks'], 'savforms' => ['Moduli', 'Forms'], 'savwhiteboard' => ['Lavagna', 'Whiteboard'], 'savdiagrams' => ['Diagrammi', 'Diagrams'],
    'savnotes' => ['Quaderni', 'Notebooks'], 'savnewsletters' => ['Newsletter', 'Newsletters'], 'savmail' => ['Posta', 'Email'], 'savphotos' => ['Foto e video', 'Photos and videos'],
    'savpodcasts' => ['Podcast', 'Podcasts'], 'savsplits' => ['Spese condivise', 'Shared expenses'], 'savcontacts' => ['Contatti', 'Contacts'], 'savreads' => ['Da leggere', 'Read later']];
// what each app reads and writes
$files = ['savdrive' => ['Ogni file', '.savdoc', '.savspr', '.savpre', '.savwhi', '.savnot', '.savdia', '.savrea'], 'savdocuments' => ['.savdoc', '.docx', 'PDF', 'EPUB', 'Markdown', 'HTML'], 'savspreadsheets' => ['.savspr', '.xlsx', '.xls', '.ods', 'CSV', 'PDF'], 'savbooks' => ['.savboo', '.savdoc', 'EPUB', 'PDF', '.docx', 'FB2'], 'savpresentations' => ['.pptx', '.odp', 'PDF'], 'savschedules' => ['.savsch', '.ics', 'CSV'],
    'savcalendar' => ['.savcal', '.ics', 'CSV'], 'savtasks' => ['.savtas', 'CSV', 'Markdown'], 'savforms' => ['.savfor', 'CSV'], 'savwhiteboard' => ['.savwhi', 'PNG', 'SVG', 'PDF'], 'savdiagrams' => ['.savdia', '.drawio', 'PNG', 'SVG', 'PDF'],
    'savnotes' => ['.savnot', 'PDF', 'PNG'], 'savnewsletters' => ['.savnew'], 'savmail' => ['EML', 'Allegati'], 'savphotos' => ['JPEG', 'PNG', 'HEIC', 'MP4', 'ZIP'],
    'savpodcasts' => ['RSS', 'OPML'], 'savsplits' => ['.savspl', 'CSV'], 'savcontacts' => ['.savcon', 'vCard', 'CSV'], 'savreads' => ['.savrea', 'RSS', 'OPML', 'Pocket', 'Instapaper']];
// what each app does with the others: [other app, it, en]
$works = [
    'savdrive' => [['savdocuments', 'Nuovi documenti creati nel drive, aperti in SavDocuments con un tocco.', 'New documents created in the drive, opened in SavDocuments with one press.'], ['savspreadsheets', 'Fogli di calcolo nuovi accanto ai file che contano.', 'New spreadsheets next to the files that matter.'], ['savpresentations', 'Le presentazioni nella stessa cartella delle immagini che usano.', 'Presentations in the same folder as the pictures they use.']],
    'savdocuments' => [['savbooks', 'Dal menu ⋮ il documento diventa un e-book, con le sue immagini.', 'From the ⋮ menu the document becomes an e-book, with its pictures.'], ['savdiagrams', 'Inserisci → Diagramma mette nel testo un diagramma di SavDiagrams.', 'Insert → Diagram puts a SavDiagrams diagram into the text.'], ['savpresentations', 'Lo stesso modo di lavorare in più persone, con commenti e versioni.', 'The same way of working together, with comments and versions.'], ['savnotes', 'Gli appunti a mano in SavNotes, il testo da consegnare qui.', 'Handwritten notes in SavNotes, the text to hand in here.']],
    'savspreadsheets' => [['savdocuments', 'I numeri qui, la relazione che li racconta in SavDocuments: lo stesso modo di condividere, commentare e tornare alle versioni.', 'The figures here, the report that tells them in SavDocuments: the same way of sharing, commenting and going back to versions.'], ['savpresentations', 'I grafici dei tuoi dati, poi le slide che li presentano.', 'The charts of your data, then the slides that present them.']],
    'savbooks' => [['savdocuments', 'Scrivi in SavDocuments, poi apri il documento qui: titoli, immagini e note diventano capitoli.', 'Write in SavDocuments, then open the document here: headings, pictures and notes become chapters.'], ['savnotes', 'Gli appunti e la scaletta a mano, prima di scrivere il libro.', 'Handwritten notes and the outline, before writing the book.']],
    'savpresentations' => [['savdocuments', 'Il documento da cui nasce la presentazione, con gli stessi grafici e tabelle.', 'The document the presentation comes from, with the same charts and tables.'], ['savwhiteboard', 'L’idea abbozzata alla lavagna, poi messa in ordine nelle slide.', 'The idea sketched on the board, then put in order on the slides.'], ['savdiagrams', 'Un diagramma di SavDiagrams sulla slide, dal pannello delle immagini.', 'A SavDiagrams diagram on the slide, from the pictures panel.']],
    'savschedules' => [['savcalendar', 'La data scelta e i posti prenotati entrano nel calendario; dal calendario nasce un sondaggio.', 'The chosen date and booked slots go into the calendar; a poll can start from the calendar.'], ['savtasks', 'I sondaggi ancora da decidere compaiono tra le cose da fare.', 'Polls still to decide show among the things to do.']],
    'savcalendar' => [['savschedules', 'Date scelte e posti prenotati compaiono da soli.', 'Chosen dates and booked slots show up by themselves.'], ['savtasks', 'Le attività con scadenza sono nel giorno giusto.', 'Tasks with a due day sit on the right day.'], ['savforms', 'Le scadenze dei moduli, che si chiudono da soli.', 'The deadlines of forms, which close by themselves.'], ['savnewsletters', 'Le newsletter programmate, nel giorno in cui partiranno.', 'Planned newsletters, on the day they will go out.']],
    'savtasks' => [['savcalendar', 'Le attività con scadenza compaiono nel calendario.', 'Tasks with a due day show in the calendar.'], ['savschedules', 'Un’attività può diventare un sondaggio; i sondaggi da decidere arrivano qui.', 'A task can become a poll; polls to decide arrive here.'], ['savspreadsheets', 'Il tempo tracciato, con ore e importi, si apre come foglio di calcolo.', 'The time tracked, with hours and amounts, opens as a spreadsheet.']],
    'savforms' => [['savcalendar', 'La scadenza del modulo è nel calendario, e a quell’ora il modulo si chiude.', 'The deadline of the form is in the calendar, and at that time the form closes.'], ['savschedules', 'Per scegliere una data meglio un sondaggio di SavSchedules: stesso account.', 'To pick a date, a SavSchedules poll is better: same account.']],
    'savwhiteboard' => [['savnotes', 'Stessi strumenti di scrittura a mano, ma su fogli di quaderno.', 'The same handwriting tools, but on notebook sheets.'], ['savpresentations', 'Dallo schizzo alla slide.', 'From the sketch to the slide.'], ['savdiagrams', 'Dallo schizzo al diagramma: il menu ⋮ trasforma la lavagna in un diagramma pulito.', 'From the sketch to the diagram: the ⋮ menu turns the board into a clean diagram.']],
    'savdiagrams' => [['savwhiteboard', 'Lo schizzo fatto alla lavagna diventa un diagramma, con le sue forme, i testi e le frecce.', 'The sketch made on the board becomes a diagram, with its shapes, texts and arrows.'], ['savdocuments', 'Inserisci un diagramma in un documento, come immagine nitida.', 'Insert a diagram into a document, as a sharp picture.'], ['savpresentations', 'Lo schema giusto sulla slide giusta.', 'The right scheme on the right slide.']],
    'savnotes' => [['savwhiteboard', 'Quando un foglio non basta, una lavagna senza bordi.', 'When a sheet is not enough, a board without edges.'], ['savdocuments', 'Il testo che diventa un documento vero.', 'The text that becomes a real document.']],
    'savnewsletters' => [['savcalendar', 'Gli invii programmati compaiono nel calendario.', 'Planned sendings show in the calendar.'], ['savforms', 'Un modulo per raccogliere iscrizioni o opinioni dai lettori.', 'A form to gather sign-ups or opinions from readers.']],
    'savmail' => [['savcalendar', 'Lo stesso account di calendario, attività e sondaggi: un accesso per tutti.', 'The same account as the calendar, tasks and polls: one sign-in for all.'], ['savdrive', 'Gli allegati da conservare trovano posto nel drive.', 'The attachments worth keeping find a place in the drive.']],
    'savphotos' => [['savdrive', 'Le foto sono file del drive, nella cartella SavPhotos: stesso account, stesso spazio.', 'The photos are files of the drive, in the SavPhotos folder: same account, same space.'], ['savpresentations', 'Le foto migliori finiscono nelle slide.', 'The best photos end up in the slides.']],
    'savpodcasts' => [['savnotes', 'Gli appunti di un episodio, scritti a mano su un quaderno.', 'Notes on an episode, handwritten in a notebook.'], ['savtasks', 'Un episodio da ascoltare dopo diventa un’attività.', 'An episode to listen to later becomes a task.'], ['savreads', 'La stessa idea per gli articoli: i feed dei siti e quello che salvi da leggere dopo.', 'The same idea for articles: the feeds of sites and what you save to read later.']],
    'savcontacts' => [['savmail', 'Mentre scrivi a qualcuno, SavMail ti suggerisce i destinatari dalla rubrica.', 'As you write to someone, SavMail suggests the recipients from the address book.'], ['savcalendar', 'I compleanni dei contatti compaiono nel calendario, con gli anni che compiono.', 'The birthdays of the contacts show in the calendar, with the age they turn.'], ['savschedules', 'Gli invitati di un sondaggio si scelgono dalla rubrica.', 'The invitees of a poll are chosen from the address book.'], ['savsplits', 'Le persone di un gruppo di spese arrivano dai contatti.', 'The people of a group of expenses come from the contacts.'], ['savnewsletters', 'Un gruppo di contatti diventa una lista di iscritti.', 'A group of contacts becomes a list of subscribers.']],
    'savreads' => [['savpodcasts', 'La stessa idea, testo invece di audio: i feed, il punto in cui eri rimasto, lo stesso account.', 'The same idea, text instead of audio: the feeds, where you stopped, the same account.'], ['savnotes', 'Gli appunti su un articolo, con le sue evidenziazioni, in un quaderno.', 'Notes on an article, with its highlights, in a notebook.'], ['savtasks', 'Un articolo da leggere diventa un’attività.', 'An article to read becomes a task.']],
    'savsplits' => [['savcalendar', 'Lo stesso account del calendario: il viaggio è lì, le sue spese qui.', 'The same account as the calendar: the trip is there, its expenses here.'], ['savforms', 'Un modulo per raccogliere le quote di un evento.', 'A form to collect the shares of an event.']],
];

// what makes each app its own, shown by name in "What you can do": [nome it, testo it, name en, text en]
$signature = [
    'savdrive' => [
        ['File temporanei', 'Un link che scade da solo — un’ora, una settimana, fino a un anno — con password, limite di download e un’email a ogni scaricamento.', 'Temporary files', 'A link that expires by itself — an hour, a week, up to a year — with a password, a download limit and an email at every download.'],
        ['Rilascio programmato', 'Un link condiviso che si apre solo all’ora che scegli: fino ad allora mostra soltanto il nome e il messaggio che decidi tu.', 'Scheduled release', 'A share link that opens only at the time you choose: until then it shows just the name and the message you set.'],
        ['Vault', 'Una cassaforte dove file e nomi sono cifrati nel tuo browser: si apre con un PIN, e nemmeno il server può leggerla.', 'Vault', 'A vault where files and names are encrypted in your browser: it opens with a PIN, and not even the server can read it.'],
        ['Foto e video, come SavPhotos', 'Le tue foto per giorno, in album, con un backup che salta quelle che hai già: SavPhotos vive dentro il drive.', 'Photos and videos, like SavPhotos', 'Your photos by day, in albums, with a backup that skips the ones you already have: SavPhotos lives inside the drive.'],
        ['I file di SavOffice nascono qui', 'Crei documenti, fogli, presentazioni e altro nel drive e li apri nella loro app con un tocco; il tasto a forma di nuvola li risalva qui.', 'SavOffice files are born here', 'Create documents, sheets, presentations and more in the drive and open them in their app with one press; the cloud button saves them back here.'],
        ['Guarda dentro gli archivi', 'Vedi cosa c’è in uno ZIP, TAR o RAR senza estrarlo: si legge solo l’indice.', 'Look inside archives', 'See what is in a ZIP, TAR or RAR without extracting it: only the index is read.'],
    ],
];

// every feature, grouped, for the accordion at the foot of the page: [gruppo it, group en, [[voce it, item en], …]]
$everything = [
    'savdrive' => [
        ['File e cartelle', 'Files and folders', [
            ['Carichi file di qualsiasi dimensione, a pezzi, e intere cartelle trascinandole dentro', 'Upload files of any size, in pieces, and whole folders by dragging them in'],
            ['Due upload in parallelo, ripresi da soli se la rete cade', 'Two uploads at once, resumed by themselves if the network drops'],
            ['Sposti, rinomini, copi il link, metti negli Speciali', 'Move, rename, copy the link, add to Starred'],
            ['Cartelle, Speciali, Recenti e ricerca', 'Folders, Starred, Recent and search'],
            ['Cestino di 30 giorni, con ripristino', 'A 30-day trash, with restore'],
            ['Se un file con quel nome c’è già: sostituisci, tieni entrambi o salta', 'If a file with that name is already there: replace, keep both or skip'],
        ]],
        ['Anteprime e dettagli', 'Previews and details', [
            ['Anteprime di immagini, PDF, video, musica e testo, senza scaricare', 'Previews of pictures, PDF, video, music and text, without downloading'],
            ['Tutti i media come SavPhotos: .mov, .m4v, HEIC e altro', 'Every medium like SavPhotos: .mov, .m4v, HEIC and more'],
            ['Miniature fatte sul server e tenute nella cache del browser', 'Thumbnails made on the server and kept in the browser cache'],
            ['Dettagli del file: data EXIF, fotocamera e GPS delle foto, peso delle cartelle', 'File details: EXIF date, camera and GPS of photos, the size of folders'],
            ['Scegli in Impostazioni quali tipi di file mostrano l’anteprima', 'Choose in Settings which kinds of file show a preview'],
        ]],
        ['Condivisione', 'Sharing', [
            ['Un link pubblico: chi apre non ha bisogno di un account', 'A public link: whoever opens it needs no account'],
            ['Livelli per persona: vedere, leggere, commentare, scrivere, spostare, eliminare', 'Levels per person: view, read, comment, write, move, delete'],
            ['Un livello su una cartella vale per tutto ciò che contiene, con eccezioni', 'A level on a folder holds for everything inside it, with exceptions'],
            ['Commenti dal livello «commenta» in su', 'Comments from the “comment” level up'],
            ['«Condivisi con me» raccoglie ciò che gli altri ti danno', '“Shared with me” gathers what others give you'],
        ]],
        ['File temporanei', 'Temporary files', [
            ['Un link che scade: un’ora, un giorno, 7 o 30 giorni, o una data (un anno al massimo)', 'A link that expires: an hour, a day, 7 or 30 days, or a date (a year at most)'],
            ['Password facoltativa, limite di download e un messaggio', 'An optional password, a download limit and a message'],
            ['Un’email al proprietario a ogni download', 'An email to the owner at every download'],
            ['Carichi file solo per il link, o condividi file già nel drive', 'Upload files just for the link, or share files already in the drive'],
            ['La pagina Temporanei: tempo che resta, estendi o revoca', 'The Temporary place: time left, extend or revoke'],
        ]],
        ['Rilascio programmato («embargo»)', 'Scheduled release (“embargo”)', [
            ['Il link si apre solo all’ora impostata, decisa dall’orologio del server', 'The link opens only at the set time, decided by the server clock'],
            ['Oppure lo rilasci tu a mano, quando vuoi', 'Or you release it by hand, whenever you want'],
            ['Prima del rilascio mostra solo il nome e il messaggio che scegli', 'Before release it shows only the name and the message you choose'],
        ]],
        ['Vault', 'Vault', [
            ['File e nomi cifrati nel browser con Web Crypto, mai in chiaro sul server', 'Files and names encrypted in the browser with Web Crypto, never in clear on the server'],
            ['Si apre con un PIN numerico di 6 o 8 cifre', 'Opens with a numeric PIN of 6 or 8 digits'],
            ['Una password di recupero creata una volta, da copiare o salvare', 'A recovery password made once, to copy or save'],
            ['«Ricorda per 30 minuti», solo nella memoria della pagina', '“Remember for 30 minutes”, only in the page’s memory'],
            ['Niente cestino, miniature, ricerca o link: una stanza a sé', 'No trash, thumbnails, search or links: a room of its own'],
        ]],
        ['Foto e video (SavPhotos)', 'Photos and videos (SavPhotos)', [
            ['Le foto del drive per giorno, con un backup che salta i doppioni', 'The drive’s photos by day, with a backup that skips duplicates'],
            ['Album, anche da un’intera cartella', 'Albums, even from a whole folder'],
            ['Tiene la data di scatto di ogni foto', 'Keeps the date each photo was taken'],
        ]],
        ['I file di SavOffice', 'The SavOffice files', [
            ['Nuovi .savdoc, .savspr, .savpre, .savboo, .savwhi, .savnot e .savdia, aperti nella loro app', 'New .savdoc, .savspr, .savpre, .savboo, .savwhi, .savnot and .savdia, opened in their app'],
            ['Il tasto a forma di nuvola risalva nel drive, sullo stesso file o come nuovo', 'The cloud button saves back to the drive, over the same file or as a new one'],
        ]],
        ['Spazio e account', 'Space and accounts', [
            ['500 MB per account, scelti dagli amministratori', '500 MB per account, chosen by the administrators'],
            ['Un solo spazio per tutte le app di SavOffice', 'One space for all the apps of SavOffice'],
            ['Gli amministratori attivano i nuovi account e assegnano spazi su misura', 'Administrators activate new accounts and grant custom space'],
            ['Account unico della suite: un accesso per ogni app', 'One suite account: one sign-in for every app'],
        ]],
    ],
];

// what you can do with each connected app, shown when its row opens in "Works with": [voce it, item en] per feature
$workfeat = [
    'savdrive' => [
        'savdocuments' => [
            ['Crei un nuovo documento dal drive e si apre in SavDocuments', 'Create a new document from the drive and it opens in SavDocuments'],
            ['Il tasto a forma di nuvola lo risalva qui, sullo stesso file', 'The cloud button saves it back here, over the same file'],
            ['I file .savdoc hanno l’anteprima, disegnata dal codice di SavDocuments', '.savdoc files show a preview, drawn by SavDocuments’ own code'],
        ],
        'savspreadsheets' => [
            ['Nuovi fogli di calcolo accanto ai file che contano', 'New spreadsheets next to the files that matter'],
            ['.savspr e .xlsx con l’anteprima del foglio', '.savspr and .xlsx with a preview of the sheet'],
            ['Si risalvano nel drive con un tocco', 'Saved back to the drive with one press'],
        ],
        'savpresentations' => [
            ['Presentazioni create nel drive, nella cartella delle immagini che usano', 'Presentations created in the drive, in the folder of the pictures they use'],
            ['.savpre e .pptx con l’anteprima della slide', '.savpre and .pptx with a preview of the slide'],
            ['Aperte in SavPresentations e risalvate qui', 'Opened in SavPresentations and saved back here'],
        ],
    ],
];
