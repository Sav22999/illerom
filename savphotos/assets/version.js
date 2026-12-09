/** The version of SavPhotos (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.2.0';
export const CHANGES = [
  {
    v: '1.2.0', date: '2026-12-10', items: [
      ['Duplicates: after an upload SavPhotos looks for copies of the same photo (the same file, or the same picture smaller or more compressed). In Duplicates you choose which one to keep — the largest file (best quality) unless you pick another rule or press the one to keep — and the others go to the trash, with their albums and favourite moved to the one kept. It can be turned off in the settings', 'Duplicati: dopo un caricamento SavPhotos cerca le copie della stessa foto (lo stesso file, o la stessa immagine più piccola o più compressa). In Duplicati scegli quale tenere — il file più grande (qualità migliore), a meno che tu scelga un’altra regola o prema quella da tenere — e le altre vanno nel cestino, con album e preferiti passati a quella tenuta. Si può disattivare nelle impostazioni'],
      ['People: faces are found in your browser (nothing is sent to other services) and grouped by person. Give each a name — chosen among your contacts of SavContacts, or added there as a new contact — and search your photos by person. Mark yourself with “This is me”, and “me” in the search finds your photos. Turning face recognition off in the settings deletes every face found', 'Persone: i volti vengono trovati nel tuo browser (nulla viene inviato ad altri servizi) e raggruppati per persona. Dai a ciascuna un nome — scelto tra i tuoi contatti di SavContacts, o aggiunto lì come nuovo contatto — e cerca le foto per persona. Segna te stesso con «Sono io», e «io» nella ricerca trova le tue foto. Disattivando il riconoscimento facciale nelle impostazioni, ogni volto trovato viene eliminato'],
      ['Places: a map of your photos (drawn by SavOffice itself, without services on the internet), grouped by where they were taken, and the countries and towns; the details of a photo show the name of the place and a small map. Search also finds places, cameras, lenses, people and years. In the settings you can turn on more detailed maps with OpenStreetMap (off unless you choose it)', 'Luoghi: una mappa delle tue foto (disegnata da SavOffice stesso, senza servizi su internet), raggruppate dove sono state scattate, e i paesi e le città; i dettagli di una foto mostrano il nome del luogo e una piccola mappa. La ricerca trova anche luoghi, fotocamere, obiettivi, persone e anni. Nelle impostazioni puoi attivare mappe più precise con OpenStreetMap (disattivate salvo tua scelta)'],
      ['Every detail in the file is kept and shown: date and time zone, camera, lens, exposure, flash, position and altitude, author, caption, keywords — and “All the details” lists every field. The date a file had on your device is kept too', 'Ogni dettaglio del file viene conservato e mostrato: data e fuso orario, fotocamera, obiettivo, esposizione, flash, posizione e altitudine, autore, didascalia, parole chiave — e «Tutti i dettagli» elenca ogni campo. Viene conservata anche la data che il file aveva sul tuo dispositivo'],
      ['The kind of file at the top of each photo — JPEG, PNG, GIF, HEIC, RAW, JPEG+RAW, MP4… — for the kinds you choose in the settings, and a filter by kind. RAW files of cameras are shown (by the JPEG inside them), and a JPEG with its RAW of the same name is one photo', 'Il tipo di file in alto su ogni foto — JPEG, PNG, GIF, HEIC, RAW, JPEG+RAW, MP4… — per i tipi che scegli nelle impostazioni, e un filtro per tipo. I file RAW delle fotocamere vengono mostrati (dal JPEG al loro interno) e un JPEG con il suo RAW dallo stesso nome è una sola foto'],
      ['Details, as in SavDrive: choose one or more photos or videos and press Details (or right click › Details) for the panel on the right; on phones it opens in a window. The right click on a photo or a video has its own menu: open it, open it in a new tab, details, favourite, album, download, show in SavDrive, trash', 'Dettagli, come in SavDrive: scegli una o più foto o video e premi Dettagli (o tasto destro › Dettagli) per il pannello a destra; sui telefoni si apre in una finestra. Il tasto destro su una foto o un video ha il suo menu: aprila, aprila in una nuova scheda, dettagli, preferito, album, scarica, mostra in SavDrive, cestino'],
      ['By default SavPhotos now shows only the folder SavPhotos of your drive; “Which photos” in the settings brings back every folder', 'Per impostazione predefinita SavPhotos ora mostra solo la cartella SavPhotos del tuo drive; «Quali foto» nelle impostazioni riporta tutte le cartelle'],
    ],
  },
  {
    v: '1.1.7', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.1.6', date: '2026-12-09', items: [
      ['New colour: SavPhotos is now gold — the icon, the buttons, the links and the light and dark themes — as part of the new colours of SavOffice, whose logo now has the colours of SavDocuments, SavSpreadsheets and SavPresentations', 'Nuovo colore: SavPhotos ora è oro — l’icona, i pulsanti, i link e i temi chiaro e scuro — nei nuovi colori di SavOffice, il cui logo ora ha i colori di SavDocuments, SavSpreadsheets e SavPresentations'],
    ],
  },
  {
    v: '1.1.5', date: '2026-12-09', items: [
      ['Undo: what you just did (photos moved to the trash, added to an album or taken out of it, favourites, an album made or renamed, its cover or its link) can be taken back with «Undo» in the message or with ⌘/Ctrl+Z; «Recent actions», in the head of the page, lists the last ones, each to undo on its own', 'Annulla: quello che hai appena fatto (foto spostate nel cestino, aggiunte a un album o tolte, preferiti, un album creato o rinominato, la sua copertina o il suo link) si può annullare con «Annulla» nel messaggio o con ⌘/Ctrl+Z; «Azioni recenti», nella testata della pagina, elenca le ultime, ognuna da annullare da sola'],
      ['While you scroll, the head of the page (and the selection bar) gets a light shadow, to show that the list passes under it; at the top, none', 'Mentre scorri, la testata della pagina (e la barra della selezione) ha una leggera ombra, per far vedere che l’elenco ci passa sotto; in cima, nessuna'],
      ['The head of the page (title, sort, view) stays at the top while you scroll, as the selection bar already did', 'La testata della pagina (titolo, ordinamento, vista) resta in alto mentre scorri, come già faceva la barra della selezione'],
    ],
  },
  {
    v: '1.1.4', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '1.1.3', date: '2026-11-28', items: [
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '1.1.2', date: '2026-11-28', items: [
      ['On phones and tablets the places are in the bar at the bottom, as in every app of SavOffice; when they do not all fit, “More” opens an action sheet with the others', 'Su telefoni e tablet le sezioni sono nella barra in basso, come in ogni app di SavOffice; quando non ci stanno tutte, «Altro» apre un foglio di azioni con le altre'],
    ],
  },
  {
    v: '1.1.1', date: '2026-11-28', items: [
      ['Keyboard shortcuts: a letter is never a shortcut by itself any more, only with ⌥⇧ (Alt+Shift), so typing or a key pressed by mistake does nothing; the arrows, / and ? work as before', 'Scorciatoie da tastiera: una lettera da sola non è più mai una scorciatoia, solo con ⌥⇧ (Alt+Shift), così scrivere o premere un tasto per sbaglio non fa nulla; frecce, / e ? funzionano come prima'],
    ],
  },
  {
    v: '1.1.0', date: '2026-11-28', items: [
      ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
      ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu. On phones and tablets a long press opens it; it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser. Su telefoni e tablet si apre con una pressione prolungata; non toglie mai il cursore dal testo che stai scrivendo'],
      ['Sort the photos (newest or oldest first, by name, the largest first) and filter them (photos only, videos only, favourites only): the choice stays', 'Ordina le foto (dalla più recente o meno recente, per nome, dalla più grande) e filtrale (solo foto, solo video, solo preferiti): la scelta resta'],
    ],
  },
  {
    v: '1.0.0', date: '2026-11-27',
    items: [
      ['The photos and videos of SavDrive, day by day, with the jump to a month, the search by name and three sizes of the grid, in the same layout of SavDrive', 'Le foto e i video di SavDrive, giorno per giorno, con il salto a un mese, la ricerca per nome e tre dimensioni della griglia, con la stessa disposizione di SavDrive'],
      ['Backup from the phone or the computer into SavDrive (SavPhotos › year): what is already there is not sent again; the date taken comes from the photo itself', 'Backup dal telefono o dal computer in SavDrive (SavPhotos › anno): quello che c’è già non viene rimandato; la data di scatto viene dalla foto stessa'],
      ['The preview of SavDrive made for photos: swipes, zoom, details (date, camera, place, the folder in SavDrive), favourites, download, trash', 'L’anteprima di SavDrive pensata per le foto: swipe, zoom, dettagli (data, fotocamera, luogo, la cartella in SavDrive), preferiti, download, cestino'],
      ['Albums, with a link to share one with anyone; a folder uploaded (or dropped) becomes an album with its name, and the files that are not photos or videos are skipped and listed', 'Album, con un link per condividerne uno con chiunque; una cartella caricata (o trascinata) diventa un album con il suo nome, e i file che non sono foto o video vengono saltati ed elencati'],
      ['Choosing many as in SavDrive (press and drag draws a rectangle); albums managed from the menu and the right click of their cards (rename, share, delete), and chosen many at a time like the photos', 'Selezione multipla come in SavDrive (premi e trascina per disegnare un rettangolo); album gestiti dal menu e dal clic destro delle schede (rinomina, condividi, elimina), e selezionabili a più alla volta come le foto'],
      ['Never too many requests to the server: a steady pace, one request for each photo of a backup, the small pictures 40 at a time and kept in the browser; the shape of each photo (a skeleton) while it arrives; the preview always shows the whole photo', 'Mai troppe richieste al server: un ritmo costante, una richiesta per ogni foto del backup, le miniature 40 alla volta e conservate nel browser; la sagoma di ogni foto (skeleton) mentre arriva; l’anteprima mostra sempre la foto intera'],
      ['The admins choose who can use SavPhotos', 'Gli amministratori scelgono chi può usare SavPhotos'],
    ],
  },
];
