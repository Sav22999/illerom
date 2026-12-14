/** The version of SavCompresser (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.0.0';

export const CHANGES = [
  {
    v: '1.0.0', date: '2026-12-14', items: [
      ['SavCompresser is one of the apps of SavOffice, open to everyone: on the page of SavOffice, in the apps grid, in the Help, in SavOffice for computers and on Android; with an account or without one', 'SavCompresser è una delle app di SavOffice, aperta a tutti: nella pagina di SavOffice, nella griglia delle app, nella Guida, in SavOffice per computer e su Android; con un account o senza'],
      ['Without an account, as in the other apps of SavOffice: «Use it without an account» opens the compressor at once; the results are downloaded, nothing is kept and nothing goes to SavDrive', 'Senza account, come nelle altre app di SavOffice: «Usalo senza account» apre subito il compressore; i risultati si scaricano, niente viene conservato e niente va in SavDrive'],
      ['«Compress with SavCompresser…» in SavDrive (a file, several chosen files, the preview) and in SavPhotos (the viewer and the chosen photos): the files open here, ready to compress; up to 100 at a time', '«Comprimi con SavCompresser…» in SavDrive (un file, più file scelti, l’anteprima) e in SavPhotos (il visualizzatore e le foto scelte): i file si aprono qui, pronti da comprimere; fino a 100 alla volta'],
      ['While a file is compressed, what is happening is written once, above its bar', 'Mentre un file viene compresso, ciò che sta succedendo è scritto una volta sola, sopra la sua barra'],
      ['A file sent from SavDrive shows while it arrives: a card at the top with its name and a bar with how much has been loaded', 'Un file mandato da SavDrive si vede mentre arriva: una scheda in alto con il suo nome e una barra con quanto è stato caricato'],
    ],
  },
  {
    v: '0.1.0', date: '2026-12-14', items: [
      ['First version, an experiment for the admins of SavOffice: make PDFs, pictures, videos, audio and Office documents smaller in the browser, one file or many at once', 'Prima versione, sperimentale per gli amministratori di SavOffice: riduci PDF, immagini, video, audio e documenti Office nel browser, un file o molti insieme'],
      ['Four levels, the same for every kind of file: original quality (nothing lost, only what nobody sees goes), high, medium and low quality (the smallest file)', 'Quattro livelli, gli stessi per ogni tipo di file: qualità originale (non si perde nulla, va via solo ciò che nessuno vede), alta, media e bassa qualità (il file più piccolo)'],
      ['PDFs: the pictures inside written again, the parts nothing uses and the thumbnails removed; the text, the links and the forms stay', 'PDF: le immagini all’interno riscritte, le parti inutilizzate e le miniature rimosse; il testo, i link e i moduli restano'],
      ['Pictures in their own format: JPEG, WebP and AVIF at a lower quality, PNG with a palette, without metadata at the original quality; HEIC, BMP and TIFF too', 'Immagini nel loro formato: JPEG, WebP e AVIF a una qualità più bassa, PNG con una tavolozza, senza metadati alla qualità originale; anche HEIC, BMP e TIFF'],
      ['Videos, audio and GIFs with ffmpeg.wasm, the engine of SavConverter, kept once for both apps', 'Video, audio e GIF con ffmpeg.wasm, il motore di SavConverter, conservato una volta per entrambe le app'],
      ['Word, Excel, PowerPoint, OpenDocument and EPUB with their pictures made smaller', 'Word, Excel, PowerPoint, OpenDocument ed EPUB con le loro immagini ridotte'],
      ['For each file the size before and after and how much smaller it is; when the result is not smaller the original is kept, and the app says so', 'Per ogni file la dimensione prima e dopo e quanto è più piccolo; se il risultato non è più piccolo resta l’originale, e l’app lo dice'],
      ['The results downloaded, saved in SavDrive (folder SavCompresser) or both; a history of the compressions in the account', 'I risultati scaricati, salvati in SavDrive (cartella SavCompresser) o entrambi; una cronologia delle compressioni nell’account'],
      ['At the top of the history, the total you have compressed so far: how much your files took before and after, and the space saved', 'In cima alla cronologia, il totale compresso finora: quanto occupavano i tuoi file prima e dopo, e lo spazio risparmiato'],
    ],
  },
];
