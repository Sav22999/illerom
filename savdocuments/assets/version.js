/** The version of SavDocuments (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.2.11';

export const CHANGES = [
  {
    v: '1.2.11', date: '2026-12-11', items: [
      ['Insert media has a SavPhotos tab: your photos, favourites and albums, with a search by file name; one press inserts a photo (or choose several where the app takes more), and HEIC and TIFF photos arrive as JPEG', 'Inserisci media ha una scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome del file; un tocco inserisce una foto (o se ne scelgono più d’una dove l’app ne accetta di più), e le foto HEIC e TIFF arrivano come JPEG'],
    ],
  },
  {
    v: '1.2.10', date: '2026-12-10', items: [
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
    ],
  },
  {
    v: '1.2.9', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.2.8', date: '2026-12-09', items: [
      ['New colour: SavDocuments is now blue-violet — the icon, the buttons, the links and the light and dark themes — as part of the new colours of SavOffice, whose logo now has the colours of SavDocuments, SavSpreadsheets and SavPresentations', 'Nuovo colore: SavDocuments ora è blu-viola — l’icona, i pulsanti, i link e i temi chiaro e scuro — nei nuovi colori di SavOffice, il cui logo ora ha i colori di SavDocuments, SavSpreadsheets e SavPresentations'],
    ],
  },
  {
    v: '1.2.7', date: '2026-12-09', items: [
      ['Undo on the list of documents: moving to the trash, restoring, renaming, moving to a folder, starring, making a copy, using as a template, creating, renaming or deleting a folder can be taken back with «Undo» in the message or with ⌘/Ctrl+Z. «Recent actions» (the clock at the top of the list) shows what was done in this visit, each with its own «Undo»; what is deleted forever is listed too, but cannot be undone', 'Annulla nell’elenco dei documenti: spostare nel cestino, ripristinare, rinominare, spostare in una cartella, mettere tra i preferiti, creare una copia, usare come modello, creare, rinominare o eliminare una cartella si possono annullare con «Annulla» nel messaggio o con ⌘/Ctrl+Z. «Azioni recenti» (l’orologio in cima all’elenco) mostra cosa hai fatto in questa visita, ognuna con il suo «Annulla»; anche ciò che è eliminato per sempre è elencato, ma non si può annullare'],
      ['Sharing: removing a person or a single-use link asks first; a person removed can be put back with «Undo», with the same permission and without a new email. A document already shared says «Manage sharing» in its menu and in the title of the window', 'Condivisione: togliere una persona o un link monouso chiede prima conferma; una persona tolta si può rimettere con «Annulla», con lo stesso permesso e senza una nuova email. Un documento già condiviso dice «Gestisci la condivisione» nel suo menu e nel titolo della finestra'],
    ],
  },
  {
    v: '1.2.6', date: '2026-12-02', items: [
      ['Bars: the classic view is shorter, the grouped one (File, Edit, Insert…) has more buttons; when they do not fit, «…» at the end shows the others. «Customise the bars» has the two views, each with its own buttons', 'Barre: la vista classica è più breve, quella raggruppata (File, Modifica, Inserisci…) ha più pulsanti; quando non entrano, «…» in fondo mostra gli altri. «Personalizza le barre» ha le due viste, ognuna con i suoi pulsanti'],
      ['A PDF converted with «Convert to SavDocuments» in SavPdfs opens here as a new document, with its titles and paragraphs', 'Un PDF convertito con «Converti in SavDocuments» di SavPdfs si apre qui come nuovo documento, con titoli e paragrafi'],
      ['«More typefaces…» opens the window shared by every app of SavOffice: the same included typefaces, Bunny Fonts and typefaces from file, looking and working the same everywhere', '«Altri caratteri…» apre la finestra comune a tutte le app di SavOffice: gli stessi caratteri inclusi, Bunny Fonts e caratteri da file, con lo stesso aspetto e funzionamento ovunque'],
      ['After «Save as PDF» a message offers «Open in SavPdfs»: the PDF opens there, to read it, sign it or edit its pages', 'Dopo «Salva come PDF» un messaggio propone «Apri in SavPdfs»: il PDF si apre lì, per leggerlo, firmarlo o modificarne le pagine'],
      ['Three or more - , _ or = alone on a line, then Enter: a separator (thin, thick or double; *** dotted and ~~~ dashed too), as in Word', 'Tre o più - , _ o = da soli su una riga, poi Invio: un separatore (sottile, spesso o doppio; anche *** a puntini e ~~~ tratteggiato), come in Word'],
      ['The schemes of the document (process, cycle, pyramid…) have an icon of their own, not that of SavDiagrams any more; their menu in the bar ends with «Diagram (SavDiagrams)», which puts a diagram of SavDiagrams as a linked object', 'Gli schemi del documento (processo, ciclo, piramide…) hanno un’icona loro, non più quella di SavDiagrams; il loro menu nella barra finisce con «Diagramma (SavDiagrams)», che inserisce un diagramma di SavDiagrams come oggetto collegato'],
      ['A linked object shows that it is one: a chip with its app on it (SavDiagrams, SavWhiteboard, SavSpreadsheets), and the Format panel says «Diagram of SavDiagrams» instead of «Picture». «Open in SavDiagrams» (also a double click) opens the original, to change it there. Fixed: in that panel the buttons overlapped', 'Un oggetto collegato si riconosce: un’etichetta con la sua app (SavDiagrams, SavWhiteboard, SavSpreadsheets), e il pannello Formato dice «Diagramma di SavDiagrams» invece di «Immagine». «Apri in SavDiagrams» (anche con un doppio clic) apre l’originale, per modificarlo lì. Corretto: in quel pannello i pulsanti si sovrapponevano'],
      ['What comes from another app of SavOffice is an object linked to it, not something to change here: a table of SavSpreadsheets is chosen whole and its cells are not written in, a chart taken from it does not show its data to change, a diagram or a board cannot be cropped. «Detach from the original» (bar of the object, right click, Format panel) makes it an ordinary table, chart or picture of the document', 'Ciò che arriva da un’altra app di SavOffice è un oggetto collegato, non qualcosa da modificare qui: una tabella di SavSpreadsheets si seleziona tutta e nelle sue celle non si scrive, un grafico preso da lì non mostra i dati da modificare, un diagramma o una lavagna non si ritagliano. «Scollega dall’originale» (barra dell’oggetto, clic destro, pannello Formato) lo trasforma in una tabella, un grafico o un’immagine normali del documento'],
      ['«Refresh object» on a diagram, a board or a chart inserted from another app of SavOffice: it is drawn again from the original now (it also refreshes itself when the original changes). The button is there only while the original can be reached: if it was deleted or is not shared with you any more, the picture stays as it is', '«Aggiorna oggetto» su un diagramma, una lavagna o un grafico inseriti da un’altra app di SavOffice: viene ridisegnato adesso dall’originale (si aggiorna anche da solo quando l’originale cambia). Il pulsante c’è solo finché l’originale è raggiungibile: se è stato eliminato o non è più condiviso con te, l’immagine resta com’è'],
      ['«Insert media»: the spreadsheets of the SavSpreadsheets tab are shown with a preview of their first sheet, and diagrams and boards that had no small picture yet get one', '«Inserisci media»: i fogli di calcolo della scheda SavSpreadsheets si vedono con l’anteprima del primo foglio, e diagrammi e lavagne ancora senza miniatura ne hanno una'],
      ['Fixed, in Firefox: «Paste» of the right-click menu with only the cursor in the text (nothing selected) pasted the words without their format', 'Corretto, in Firefox: «Incolla» del menu del clic destro con il solo cursore nel testo (nulla selezionato) incollava le parole senza il loro formato'],
      ['Fixed, in Firefox: «Paste» of the right-click menu went over the text selected before (often the one just copied), not where you clicked, because Firefox does not move the cursor at a right click. Now a right click outside the selection puts the cursor there (on a Mac it takes the word, as Chrome and Safari do)', 'Corretto, in Firefox: «Incolla» del menu del clic destro finiva sopra il testo selezionato prima (spesso quello appena copiato), non dove avevi cliccato, perché Firefox non sposta il cursore con il clic destro. Ora un clic destro fuori dalla selezione porta lì il cursore (su Mac prende la parola, come fanno Chrome e Safari)'],
      ['Fixed: pasting lost the overline, the small capitals and the letter spacing; a text copied in SavDocuments or SavBooks keeps its font and size too', 'Corretto: incollando si perdevano sopralineato, maiuscoletto e spaziatura delle lettere; un testo copiato in SavDocuments o SavBooks mantiene anche carattere e dimensione'],
      ['«Paste» of the right-click menu no longer asks the browser to read the clipboard when the last copy was made in the page and its window has not been left since: it pastes that copy, with its format, in every browser (no permission, no «Paste» bubble)', '«Incolla» del menu del clic destro non chiede più al browser di leggere gli appunti quando l’ultima copia è stata fatta nella pagina e la sua finestra non è stata lasciata da allora: incolla quella copia, con il suo formato, in ogni browser (nessun permesso, nessun fumetto «Incolla»)'],
      ['Diagrams of SavDiagrams, boards of SavWhiteboard and charts of SavSpreadsheets stay linked to their source: when it changes there, they are drawn again here when the page opens or its window comes back. If the source cannot be reached (deleted, not shared, offline, a file opened elsewhere) the last picture stays. Print and PDF are static; the file of the app keeps both the link and the picture', 'Diagrammi di SavDiagrams, lavagne di SavWhiteboard e grafici di SavSpreadsheets restano collegati alla loro fonte: quando cambiano lì, vengono ridisegnati qui all’apertura della pagina o al ritorno sulla sua finestra. Se la fonte non è raggiungibile (eliminata, non più condivisa, offline, un file aperto altrove) resta l’ultima immagine. Stampa e PDF sono statici; il file dell’app conserva sia il collegamento sia l’immagine'],
      ['Tables and charts taken from SavSpreadsheets are refreshed on their own too (the «Refresh» button stays)', 'Anche tabelle e grafici presi da SavSpreadsheets si aggiornano da soli (il pulsante «Aggiorna» resta)'],
      ['«Insert media»: a SavWhiteboard tab, to put a board in a document, a slide or a sheet', '«Inserisci media»: una scheda SavWhiteboard, per mettere una lavagna in un documento, una diapositiva o un foglio'],
      ['Fixed: «Paste» of the right-click menu pasted without format: the browser gives the clipboard back rebuilt («sanitized»), and the format of the copy was lost. Now the HTML is read as it was written, and what was copied in SavOffice is pasted exactly as the keys would', 'Corretto: «Incolla» del menu del clic destro incollava senza formato: il browser restituisce gli appunti ricostruiti («sanificati») e il formato della copia andava perso. Ora l’HTML viene letto com’era stato scritto, e ciò che è stato copiato in SavOffice viene incollato esattamente come con i tasti'],
      ['Fixed: «Copy» lost the format of a text taken inside a formatted part (a word in bold, in a colour, in a link): the words were copied, their look was not. It happened with the keys too', 'Corretto: «Copia» perdeva il formato di un testo preso dentro una parte formattata (una parola in grassetto, colorata, in un link): venivano copiate le parole ma non il loro aspetto. Succedeva anche con i tasti'],
      ['«Paste» of the right-click menu works wherever «Paste without formatting» does: when the browser refuses the clipboard with its formats, the words are pasted (with the look kept by the page, when they were copied in SavOffice)', '«Incolla» del menu del clic destro funziona ovunque funzioni «Incolla senza formattazione»: quando il browser rifiuta gli appunti con il loro formato, vengono incollate le parole (con l’aspetto ricordato dalla pagina, se erano state copiate in SavOffice)'],
      ['Fixed: «Paste» from the right-click menu did nothing when the browser did not let the page read the clipboard (a permission refused once, or a browser that asks every time): it only said to use the keys. Now it pastes what was last copied or cut in SavOffice in that tab', 'Corretto: «Incolla» dal menu del clic destro non faceva nulla quando il browser non lasciava leggere gli appunti alla pagina (un permesso negato una volta, o un browser che lo chiede ogni volta): diceva solo di usare i tasti. Ora incolla ciò che è stato copiato o tagliato per ultimo in SavOffice in quella scheda'],
      ['«Insert media»: one window, the same in every app of SavOffice, for pictures and videos, with an area where files are dropped and the tabs SavDrive, SavDiagrams and SavSpreadsheets; it opens on the tab of the command that was used', '«Inserisci media»: una sola finestra, uguale in tutte le app di SavOffice, per immagini e video, con un’area dove trascinare i file e le schede SavDrive, SavDiagrams e SavSpreadsheets; si apre sulla scheda del comando usato'],
      ['Insert → «Spreadsheet (SavSpreadsheets)»: cells of one of your spreadsheets as a table, or one of its charts; «Refresh from the spreadsheet» brings in the values of now', 'Inserisci → «Foglio di calcolo (SavSpreadsheets)»: celle di un tuo foglio di calcolo come tabella, oppure un suo grafico; «Aggiorna dal foglio di calcolo» porta dentro i valori di adesso'],
      ['New charts: funnel and world map (the labels name the countries)', 'Nuovi grafici: imbuto e mappa del mondo (le etichette indicano i paesi)'],
      ['A second way of seeing the bars, in the ⋮ menu: grouped under File · Edit · Insert · Format · View · More (the classic view stays the usual one)', 'Un secondo modo di vedere le barre, nel menu ⋮: raggruppate in File · Modifica · Inserisci · Formato · Visualizza · Altro (la vista classica resta quella di sempre)'],
      ['Fixed: «No pictures yet» in «My pictures» was laid out in three columns', 'Corretto: «Ancora nessuna immagine» in «Le mie immagini» era disposto su tre colonne'],
      ['Insert key: overwrite mode, where what you type replaces the text after the cursor (INS / OVR in the status bar; a click there does the same on keyboards without the key)', 'Tasto Ins: modalità sovrascrittura, in cui ciò che scrivi sostituisce il testo dopo il cursore (INS / SSC nella barra di stato; un clic lì fa lo stesso sulle tastiere senza il tasto)'],
      ['Right click: «Copy without formatting», «Paste» and «Paste without formatting»', 'Clic destro: «Copia senza formattazione», «Incolla» e «Incolla senza formattazione»'],
      ['Fixed: cut, copy and paste from the right-click menu did nothing when the text had lost its selection (always on tablets and phones); only the keys worked', 'Corretto: taglia, copia e incolla dal menu del clic destro non facevano nulla quando il testo aveva perso la selezione (sempre su tablet e telefoni); funzionavano solo i tasti'],
      ['New table: choose whether it has a header and a footer, and how many rows each (the tinted rows); «Footer row» in the Format panel too', 'Nuova tabella: scegli se ha intestazione e piè di tabella, e di quante righe (le righe colorate); «Riga di fondo» anche nel pannello Formato'],
      ['Overlined text, in «More formatting»', 'Testo sopralineato, in «Altra formattazione»'],
      ['Fixed: the line under the name of a signature was cut off; long names end with an ellipsis instead of running out', 'Corretto: la riga sotto il nome di una firma veniva tagliata; i nomi lunghi finiscono con i puntini invece di uscire dal riquadro'],
      ['The cloud button is there only for a document opened from SavDrive (it is linked and saves itself there); for any other document «Save a copy in SavDrive» is in the ⋮ menu', 'Il pulsante con la nuvola c’è solo per un documento aperto da SavDrive (è collegato e si salva lì da solo); per gli altri «Salva una copia in SavDrive» è nel menu ⋮'],
    ],
  },
  {
    v: '1.2.5', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '1.2.4', date: '2026-11-28', items: [
      ['Phones: undo, redo and the copy in SavDrive are in ⋮ (the title bar has no room for them); the bar of the panels at the bottom shares its width among its buttons', 'Telefoni: annulla, ripeti e la copia in SavDrive sono in ⋮ (la barra del titolo non ha spazio per loro); la barra dei pannelli in basso divide la sua larghezza tra i pulsanti'],
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '1.2.3', date: '2026-11-28', items: [
      ['On phones and tablets the bar of the panels at the bottom no longer scrolls: it shows four, and “More” opens an action sheet with the others', 'Su telefoni e tablet la barra dei pannelli in basso non scorre più: ne mostra quattro, e «Altro» apre un foglio di azioni con gli altri'],
    ],
  },
  {
    v: '1.2.2', date: '2026-11-28', items: [
      ['On phones and tablets the places are in the bar at the bottom, as in every app of SavOffice; when they do not all fit, “More” opens an action sheet with the others', 'Su telefoni e tablet le sezioni sono nella barra in basso, come in ogni app di SavOffice; quando non ci stanno tutte, «Altro» apre un foglio di azioni con le altre'],
    ],
  },
  {
    v: '1.2.1', date: '2026-11-28', items: [
      ['Customise the bars: the preview scrolls when the bar is long and shows “Title” instead of the name of the file; on phones and tablets the list scrolls with a finger (the handle moves the rows)', 'Personalizza le barre: l’anteprima scorre quando la barra è lunga e mostra «Titolo» invece del nome del file; su telefoni e tablet l’elenco scorre con il dito (la maniglia sposta le righe)'],
    ],
  },
  {
    v: '1.2.0', date: '2026-11-28', items: [
      ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
      ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu. On phones and tablets a long press opens it; it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser. Su telefoni e tablet si apre con una pressione prolungata; non toglie mai il cursore dal testo che stai scrivendo'],
      ['Bars of your own (⋮ → Customise the bars): the title bar, the Insert bar, the toolbar and the status bar, with the buttons you choose, in your order and with the spaces you want, seeing a preview; it follows your account', 'Barre tutte tue (⋮ → Personalizza le barre): barra del titolo, barra Inserisci, barra degli strumenti e barra di stato con i pulsanti che scegli, nell’ordine e con gli spazi che vuoi, vedendone l’anteprima; segue il tuo account'],
    ],
  },
  {
    v: '1.1.0', date: '2026-11-26', items: [
      ['Real footnotes: each note at the bottom of the page of its reference, on screen, in print and in PDF', 'Vere note a piè di pagina: ogni nota in fondo alla pagina del suo richiamo, a schermo, in stampa e in PDF'],
      ['Save as PDF writes the file at once, without the print window: same pages, selectable text, links and bookmarks', 'Salva come PDF crea subito il file, senza la finestra di stampa: stesse pagine, testo selezionabile, link e segnalibri'],
      ['Header and footer: a double click on the top or bottom margin of a page writes them; they are also among the things to insert', 'Intestazione e piè di pagina: un doppio clic sul margine alto o basso della pagina li scrive; sono anche tra gli inserimenti'],
      ['Page break: the caret goes to the new page at once, and the empty space after it is no longer a place to write', 'Interruzione di pagina: il cursore va subito alla pagina nuova, e lo spazio vuoto che lascia non è più un posto dove scrivere'],
      ['The picture button opens a window to search free pictures, use your pictures again or choose one from the device', 'Il pulsante Immagine apre una finestra per cercare immagini libere, riusare le tue immagini o sceglierne una dal dispositivo'],
      ['The Format panel opens by itself when a picture, chart or table is chosen', 'Il pannello Formato si apre da solo quando scegli un’immagine, un grafico o una tabella'],
      ['Downloads in one window of cards, as in SavPresentations', 'Download in un’unica finestra a schede, come in SavPresentations'],
      ['Settings in sections, the name of the page in the browser tab, the same icons as the other Sav apps', 'Impostazioni a sezioni, il nome della pagina nella scheda del browser, le stesse icone delle altre app Sav'],
      ['First page on phones: no animations on touch, a tidier top bar and list of features', 'Prima pagina sui telefoni: niente animazioni al tocco, barra in alto ed elenco delle funzioni più ordinati'],
    ],
  },
  {
    v: '1.0.0', date: '2026-11-25', items: [
      ['First version: real pages, rulers and margins, 43 templates, tables, charts, diagrams, shapes, formulas and QR codes', 'Prima versione: pagine vere, righelli e margini, 43 modelli, tabelle, grafici, schemi, forme, formule e codici QR'],
      ['Writing together, comments, personal notes, versions and sharing with roles and single-use links', 'Scrittura insieme, commenti, note personali, versioni e condivisione con ruoli e link usa e getta'],
      ['Word, .savdoc, HTML, EPUB, Markdown and text files; recent documents also offline', 'File Word, .savdoc, HTML, EPUB, Markdown e testo; i documenti recenti anche offline'],
    ],
  },
];
