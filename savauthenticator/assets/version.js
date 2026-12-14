/** The version of SavAuthenticator (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '0.1.0';

export const CHANGES = [
  {
    v: '0.1.0', date: '2026-12-14', items: [
      ['First version, an experiment for the admins of SavOffice: the codes of two-step verification of any site, in your account and on every device', 'Prima versione, sperimentale per gli amministratori di SavOffice: i codici della verifica in due passaggi di qualsiasi sito, nel tuo account e su ogni dispositivo'],
      ['Encrypted end to end with the Vault of SavDrive (the same PIN and recovery password): the server keeps only what it cannot read, and every change needs the key of the Vault', 'Cifrati end to end con il Vault di SavDrive (lo stesso PIN e la stessa password di recupero): il server conserva solo ciò che non può leggere, e ogni modifica ha bisogno della chiave del Vault'],
      ['Codes by time (TOTP) and by counter (HOTP), at 6, 7 or 8 digits, SHA-1, SHA-256 or SHA-512, and the codes of Steam Guard; a press copies a code, a ring shows how long it lasts', 'Codici a tempo (TOTP) e a contatore (HOTP), a 6, 7 o 8 cifre, SHA-1, SHA-256 o SHA-512, e i codici di Steam Guard; un tocco copia un codice, un anello mostra quanto dura'],
      ['New codes from the camera, from a picture or a screenshot, or with the key typed by hand', 'Nuovi codici dalla fotocamera, da un’immagine o uno screenshot, o con la chiave scritta a mano'],
      ['Import from Google Authenticator (the QR codes of «Transfer accounts»), Aegis, 2FAS, Bitwarden, andOTP, lists of links otpauth:// and PDF reports (as the one of Step Two) or printouts with QR codes; codes already there are not added twice', 'Importa da Google Authenticator (i codici QR di «Trasferisci account»), Aegis, 2FAS, Bitwarden, andOTP, elenchi di link otpauth:// e resoconti in PDF (come quello di Step Two) o stampe con codici QR; i codici già presenti non vengono aggiunti due volte'],
      ['Backup in a file encrypted with a password of yours, or export in clear for another app; the QR code of one code to move it elsewhere', 'Backup in un file cifrato con una tua password, o esportazione in chiaro per un’altra app; il codice QR di un codice per spostarlo altrove'],
      ['Without a connection the codes keep working; the clock of the device is corrected with the one of the server', 'Senza connessione i codici continuano a funzionare; l’orologio del dispositivo viene corretto con quello del server'],
      ['Favourites, a search, the order by hand (drag the codes) or by name A–Z and Z–A, newest or oldest first, most used, codes hidden until pressed, the next code in the last seconds, a trash kept 30 days, the Vault that locks by itself', 'Preferiti, una ricerca, l’ordine a mano (trascina i codici) o per nome A–Z e Z–A, più o meno recenti prima, più usati, codici nascosti finché non li premi, il codice successivo negli ultimi secondi, un cestino conservato 30 giorni, il Vault che si blocca da solo'],
    ],
  },
];
