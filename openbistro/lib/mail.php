<?php
/**
 * OpenBistro — outgoing email. Sender: $mail_config in credentials.php; when it is null, the settings of the site
 * (/.mail-config.php). While the password of $mail_config is empty no email leaves, rather than from another address.
 *
 * Every email goes through the outbox table: written with the change it tells about (same transaction), sent after the
 * answer to the browser, and tried again later when the server says "not now": an invitation or a sign-in code must not be lost. Without SMTP and with $debug on, the text goes to the PHP error log.
 */

declare(strict_types=1);

function mail_settings(): ?array
{
    static $cfg = false;
    if ($cfg !== false) return $cfg;
    $cfg = null;
    $c = config_value('mail', null);
    if ($c === false) return $cfg;
    if (!is_array($c)) {
        $site = dirname(__DIR__, 2) . '/.mail-config.php';
        $c = is_file($site) ? (require $site) : null;
    } elseif (!empty($c['smtp_user']) && (string)($c['smtp_password'] ?? '') === '') return $cfg;
    if (is_array($c) && !empty($c['smtp_host']) && !empty($c['from_email'])) {
        $c['from_name'] = $c['from_name'] ?? APP_NAME;
        $cfg = $c;
    }
    return $cfg;
}

/** $more: from_name (instead of the usual one), reply_to, file (the bytes of a PDF) and file_name. */
function queue_mail(string $to, string $name, string $subject, string $html, string $text, int $minutes = 2880, array $more = []): void
{
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return;
    if (!mail_settings()) {
        if (config_value('debug', false)) error_log("OpenBistro mail (not sent, no SMTP) to $to: $subject\n$text");
        return;
    }
    q('INSERT INTO ' . t('outbox') . ' (to_email, to_name, subject, html, text, next_at, expires_at, from_name, reply_to, file_name, file) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        [$to, mb_substr($name, 0, 80), mb_substr($subject, 0, 250), $html, $text, now_utc(), gmdate('Y-m-d H:i:s', time() + $minutes * 60), mb_substr($more['from_name'] ?? '', 0, 110), $more['reply_to'] ?? '', $more['file_name'] ?? '', $more['file'] ?? null]);
    flush_outbox_later();
}

/** After the answer has been sent. Also called at every start of the app, for what was left behind. */
function flush_outbox_later(): void
{
    static $asked = false;
    if ($asked) return;
    $asked = true;
    register_shutdown_function(function (): void {
        try {
            flush_outbox();
        } catch (Throwable $e) {
            error_log('OpenBistro outbox: ' . $e->getMessage());
        }
    });
}

function outbox_waiting(): bool
{
    return mail_settings() && (bool)q('SELECT 1 FROM ' . t('outbox') . ' WHERE next_at <= ? LIMIT 1', [now_utc()])->fetchColumn();
}

function flush_outbox(): void
{
    if (!mail_settings() || db()->inTransaction()) return;
    if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request();
    ignore_user_abort(true);
    @set_time_limit(120);
    $lock = (string)config_value('prefix') . 'outbox_' . substr(md5((string)config_value('name')), 0, 8);
    if (!q('SELECT GET_LOCK(?, 15)', [$lock])->fetchColumn()) return; // another request is sending
    $until = time() + 90;
    try {
        q('DELETE FROM ' . t('outbox') . ' WHERE expires_at < ?', [now_utc()]);
        while (time() < $until) {
            // what expires first goes first: a sign-in code does not wait for the other emails
            $rows = q('SELECT * FROM ' . t('outbox') . ' WHERE next_at <= ? ORDER BY expires_at, id LIMIT 10', [now_utc()])->fetchAll();
            if (!$rows) break;
            $messages = array_map(fn($r) => ['to' => $r['to_email'], 'name' => $r['to_name'], 'subject' => $r['subject'], 'html' => $r['html'], 'text' => $r['text'], 'from_name' => $r['from_name'], 'reply_to' => $r['reply_to'], 'file_name' => $r['file_name'], 'file' => $r['file']], $rows);
            $stop = false;
            smtp_send_all(mail_settings(), $messages, function (int $i, array $r) use ($rows, &$stop): void {
                $row = $rows[$i];
                if (!$r['ok']) error_log('OpenBistro mail #' . $row['id'] . ' not sent: ' . $r['error']);
                if ($r['ok'] || !$r['temp']) {
                    q('DELETE FROM ' . t('outbox') . ' WHERE id = ?', [$row['id']]);
                    return;
                }
                $stop = true;
                q('UPDATE ' . t('outbox') . ' SET tries = LEAST(tries + 1, 100), next_at = ? WHERE id = ?', [gmdate('Y-m-d H:i:s', time() + 120 * 2 ** min(5, (int)$row['tries'])), $row['id']]);
            });
            if ($stop) break;
        }
    } finally {
        q('SELECT RELEASE_LOCK(?)', [$lock]);
    }
}

const MAIL_TEXT = [
    'it' => [
        'footer' => 'Email automatica inviata da OpenBistro. Non rispondere a questo messaggio.', 'hello' => 'Ciao {name},',
        'code_subject' => '{code} è il tuo codice per OpenBistro', 'code_title' => 'Il tuo codice', 'code_body' => 'Scrivi questo codice in OpenBistro per accedere. Vale 15 minuti.',
        'code_ignore' => 'Se non l’hai chiesto tu, ignora questa email: senza il codice nessuno può accedere.',
        'invite_subject' => 'Entra nello staff di {venue}', 'invite_title' => 'Un invito per te', 'invite_body' => '{by} ti ha aggiunto allo staff di «{venue}» su OpenBistro, con il ruolo {role}.',
        'invite_until' => 'Il link vale 7 giorni e si può usare una volta sola.', 'invite_ignore' => 'Se non conosci questo locale, ignora questa email: non succede nulla.', 'invite_button' => 'Accetta l’invito',
        'request_subject' => 'Nuova richiesta: {venue}', 'request_title' => 'Qualcuno vuole aprire un locale', 'request_body' => '{name} ({email}) chiede di aprire «{venue}» su OpenBistro.', 'request_message' => 'Messaggio: {message}', 'request_button' => 'Vedi le richieste',
        'approved_subject' => 'Puoi aprire il tuo locale su OpenBistro', 'approved_title' => 'Richiesta accettata', 'approved_body' => 'Il tuo account è attivo: ora puoi creare il tuo locale e aggiungere lo staff.', 'approved_button' => 'Crea il locale',
        'rejected_subject' => 'La tua richiesta per OpenBistro', 'rejected_title' => 'Richiesta non accettata', 'rejected_body' => 'Per ora non possiamo attivare il tuo account per aprire un locale. OpenBistro è in prova e facciamo entrare pochi locali alla volta.',
        'disabled_subject' => 'Il tuo account OpenBistro è stato bloccato', 'disabled_title' => 'Account bloccato', 'disabled_body' => 'Un amministratore ha bloccato il tuo account: non puoi più accedere.',
        'enabled_subject' => 'Il tuo account OpenBistro è di nuovo attivo', 'enabled_title' => 'Account riattivato', 'enabled_body' => 'Un amministratore ha riattivato il tuo account: puoi accedere di nuovo.',
        'deleted_subject' => 'Il tuo account OpenBistro è stato eliminato', 'deleted_title' => 'Account eliminato', 'deleted_body' => 'Un amministratore ha eliminato il tuo account e i suoi dati.',
        'book_asked_subject' => 'Richiesta di prenotazione da {venue}', 'book_asked_title' => 'Richiesta ricevuta', 'book_asked_body' => '{venue} ha ricevuto la tua richiesta: {when}, {people}. Ti scrivono appena la confermano.',
        'book_confirmed_subject' => 'Prenotazione confermata da {venue}', 'book_confirmed_title' => 'Ti aspettiamo', 'book_confirmed_body' => 'La tua prenotazione da {venue} è confermata: {when}, {people}.',
        'book_cancelled_subject' => 'Prenotazione annullata da {venue}', 'book_cancelled_title' => 'Prenotazione annullata', 'book_cancelled_body' => '{venue} non può accogliere la tua prenotazione: {when}, {people}.',
        'book_call' => 'Per qualsiasi cosa: {phone}', 'book_button' => 'Vedi o annulla', 'book_link' => 'Se cambi programma, annullala da qui: libererai il tavolo per altri.',
        'book_new_subject' => 'Nuova prenotazione: {name}, {when}', 'book_new_title' => 'Nuova prenotazione', 'book_gone_subject' => 'Prenotazione annullata: {name}, {when}', 'book_gone_title' => 'Un cliente ha annullato', 'book_new_body' => '{name}, {people}, {when}. Telefono: {phone}.', 'book_new_note' => 'Nota: {note}', 'book_new_ask' => 'Aspetta la tua conferma.', 'book_new_button' => 'Apri le prenotazioni', 'person' => '1 persona', 'people' => '{n} persone',
        'slip_subject' => 'Il tuo conto da {venue}', 'slip_title' => 'Grazie della visita', 'slip_body' => 'Ecco il tuo conto da {venue}, {when}. Lo trovi completo in allegato, in PDF.', 'slip_total' => 'Totale', 'slip_number' => 'N. {number}', 'slip_file' => 'Il documento allegato non è fiscale.',
        'slip_foot' => 'Email mandata da {venue} con OpenBistro, all’indirizzo che è stato dato al locale. Serve solo per questo invio: non lo conserviamo.', 'slip_answer' => 'Se rispondi, scrivi a {email}.', 'slip_no_answer' => 'Non rispondere a questo messaggio.',
        'reason' => 'Motivo: {reason}', 'appeal' => 'Per chiedere spiegazioni o contestare la decisione scrivi da https://www.saveriomorelli.com/contact-me/',
        'roles' => ['owner' => 'Titolare', 'manager' => 'Responsabile', 'waiter' => 'Sala', 'kitchen' => 'Cucina', 'bar' => 'Bar', 'cashier' => 'Cassa'],
    ],
    'en' => [
        'footer' => 'Automatic email sent by OpenBistro. Please do not reply to this message.', 'hello' => 'Hi {name},',
        'code_subject' => '{code} is your OpenBistro code', 'code_title' => 'Your code', 'code_body' => 'Enter this code in OpenBistro to sign in. It works for 15 minutes.',
        'code_ignore' => 'If you didn’t ask for it, ignore this email: nobody can sign in without the code.',
        'invite_subject' => 'Join the staff of {venue}', 'invite_title' => 'An invitation for you', 'invite_body' => '{by} added you to the staff of “{venue}” on OpenBistro, with the role {role}.',
        'invite_until' => 'The link works for 7 days and only once.', 'invite_ignore' => 'If you don’t know this venue, ignore this email: nothing happens.', 'invite_button' => 'Accept the invitation',
        'request_subject' => 'New request: {venue}', 'request_title' => 'Someone wants to open a venue', 'request_body' => '{name} ({email}) asks to open “{venue}” on OpenBistro.', 'request_message' => 'Message: {message}', 'request_button' => 'See the requests',
        'approved_subject' => 'You can open your venue on OpenBistro', 'approved_title' => 'Request accepted', 'approved_body' => 'Your account is ready: you can now create your venue and add your staff.', 'approved_button' => 'Create the venue',
        'rejected_subject' => 'Your request for OpenBistro', 'rejected_title' => 'Request not accepted', 'rejected_body' => 'For now we cannot turn on your account to open a venue. OpenBistro is in testing and we let in a few venues at a time.',
        'disabled_subject' => 'Your OpenBistro account has been blocked', 'disabled_title' => 'Account blocked', 'disabled_body' => 'An administrator blocked your account: you can no longer sign in.',
        'enabled_subject' => 'Your OpenBistro account is active again', 'enabled_title' => 'Account active again', 'enabled_body' => 'An administrator reactivated your account: you can sign in again.',
        'deleted_subject' => 'Your OpenBistro account has been deleted', 'deleted_title' => 'Account deleted', 'deleted_body' => 'An administrator deleted your account and its data.',
        'book_asked_subject' => 'Booking request at {venue}', 'book_asked_title' => 'Request received', 'book_asked_body' => '{venue} has received your request: {when}, {people}. They will write to you as soon as they confirm it.',
        'book_confirmed_subject' => 'Booking confirmed at {venue}', 'book_confirmed_title' => 'See you there', 'book_confirmed_body' => 'Your booking at {venue} is confirmed: {when}, {people}.',
        'book_cancelled_subject' => 'Booking cancelled by {venue}', 'book_cancelled_title' => 'Booking cancelled', 'book_cancelled_body' => '{venue} cannot take your booking: {when}, {people}.',
        'book_call' => 'For anything else: {phone}', 'book_button' => 'See it or cancel it', 'book_link' => 'If your plans change, cancel it from here: the table will be free for others.',
        'book_new_subject' => 'New booking: {name}, {when}', 'book_new_title' => 'New booking', 'book_gone_subject' => 'Booking cancelled: {name}, {when}', 'book_gone_title' => 'A customer has cancelled', 'book_new_body' => '{name}, {people}, {when}. Phone: {phone}.', 'book_new_note' => 'Note: {note}', 'book_new_ask' => 'It is waiting for your answer.', 'book_new_button' => 'Open the bookings', 'person' => '1 person', 'people' => '{n} people',
        'slip_subject' => 'Your bill from {venue}', 'slip_title' => 'Thank you for your visit', 'slip_body' => 'Here is your bill from {venue}, {when}. You find it in full in the attached PDF.', 'slip_total' => 'Total', 'slip_number' => 'No. {number}', 'slip_file' => 'The attached document is not a fiscal one.',
        'slip_foot' => 'Email sent by {venue} with OpenBistro, to the address given to the venue. It is only used to send this: we do not keep it.', 'slip_answer' => 'If you reply, you write to {email}.', 'slip_no_answer' => 'Please do not reply to this message.',
        'reason' => 'Reason: {reason}', 'appeal' => 'To ask for an explanation or challenge the decision, write from https://www.saveriomorelli.com/contact-me/',
        'roles' => ['owner' => 'Owner', 'manager' => 'Manager', 'waiter' => 'Floor staff', 'kitchen' => 'Kitchen', 'bar' => 'Bar', 'cashier' => 'Till'],
    ],
];
function mail_t(string $lang): array
{
    return MAIL_TEXT[$lang] ?? MAIL_TEXT['en'];
}

function fill(string $s, array $vars): string
{
    $map = [];
    foreach ($vars as $k => $v) $map['{' . $k . '}'] = (string)$v;
    return strtr($s, $map); // in one pass: a name like "{code}" is never filled in again
}

/** Also used by ../identity/identity.php. An email that speaks for a venue has its name ($venue) in place of ours, and its own words at the end. */
function mail_layout(string $lang, string $title, array $blocks, string $venue = '', string $foot = ''): string
{
    return '<!DOCTYPE html><html lang="' . e($lang) . '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' . e($title) . '</title></head>'
        . '<body style="margin:0;padding:0;background:#FBF6EC;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#1B2B30">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF6EC"><tr><td align="center" style="padding:32px 16px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">'
        . ($venue !== '' ? '<tr><td style="padding:0 4px 18px;font-size:21px;font-weight:800;line-height:1.25;letter-spacing:-.02em">' . e($venue) . '</td></tr>' : '<tr><td style="padding:0 4px 18px"><img src="' . e(app_url()) . 'icons/icon-192.png" width="44" height="44" alt="" style="vertical-align:middle"> '
        . '<span style="font-size:20px;font-weight:800;vertical-align:middle;letter-spacing:-.02em">OpenBistro</span></td></tr>')
        . '<tr><td style="background:#ffffff;padding:28px 28px 26px;border:1px solid #EADFCB;border-radius:14px;font-size:15px;line-height:1.55">'
        . '<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;letter-spacing:-.02em">' . e($title) . '</h1>'
        . implode('', $blocks)
        . '</td></tr><tr><td style="padding:16px 4px 0;font-size:12px;color:#5D6B6F">' . e($foot !== '' ? $foot : mail_t($lang)['footer']) . '</td></tr>'
        . '</table></td></tr></table></body></html>';
}

/** $u: a row of users. $big: a code, shown large after the first paragraph. */
function send_notice(array $u, string $subject, string $title, array $paragraphs, ?string $url = null, string $button = '', string $big = '', int $minutes = 2880): void
{
    $lang = (string)$u['ui_lang'];
    $paragraphs = array_values(array_filter($paragraphs, fn($p) => $p !== ''));
    $blocks = [];
    foreach ($paragraphs as $i => $p) {
        $blocks[] = '<p style="margin:0 0 14px">' . e($p) . '</p>';
        if ($i === 0 && $big !== '') $blocks[] = '<p style="margin:0 0 16px;font-size:32px;font-weight:800;letter-spacing:.2em">' . e($big) . '</p>';
    }
    if ($url) $blocks[] = '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:6px"><tr><td style="background:#1f4b57;border-radius:10px">'
        . '<a href="' . e($url) . '" style="display:inline-block;padding:12px 26px;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px">' . e($button) . '</a></td></tr></table>';
    $text = implode("\n\n", $big === '' ? $paragraphs : array_merge([$paragraphs[0], $big], array_slice($paragraphs, 1))) . ($url ? "\n\n$url" : '');
    queue_mail((string)$u['email'], (string)$u['name'], $subject, mail_layout($lang, $title, $blocks), $text, $minutes);
}

function send_code(string $email, string $code, string $lang): void
{
    $T = mail_t($lang);
    send_notice(['email' => $email, 'name' => '', 'ui_lang' => $lang], fill($T['code_subject'], ['code' => $code]), $T['code_title'], [$T['code_body'], $T['code_ignore']], null, '', $code, CODE_MINUTES);
}

/** The invitation of a person to the staff of a venue: $token goes in the link, never in the database. */
function send_invite_mail(string $email, array $venue, array $member, string $by, string $token, string $lang): void
{
    $T = mail_t($lang);
    $vars = ['venue' => $venue['name'], 'by' => $by, 'role' => figure_of($member)['name'] ?? $T['roles'][$member['role']]];
    send_notice(['email' => $email, 'name' => $member['name'], 'ui_lang' => $lang], fill($T['invite_subject'], $vars), $T['invite_title'],
        [fill($T['hello'], ['name' => $member['name']]), fill($T['invite_body'], $vars), $T['invite_until'], $T['invite_ignore']], app_url() . 'app/?invite=' . $token, $T['invite_button']);
}

/** To every master administrator: somebody asks to open a venue. */
function send_request_mail(array $u, string $venue, string $message): void
{
    foreach (q('SELECT * FROM ' . t('users') . " WHERE role >= ? AND status = 'active'", [ROLE_MASTER])->fetchAll() as $m) {
        $T = mail_t((string)$m['ui_lang']);
        $vars = ['venue' => $venue, 'name' => (string)$u['name'], 'email' => (string)$u['email'], 'message' => $message];
        send_notice($m, fill($T['request_subject'], $vars), $T['request_title'], [fill($T['request_body'], $vars), $message !== '' ? fill($T['request_message'], $vars) : ''], app_url() . 'app/#/admin/requests', $T['request_button']);
    }
}

/** The answer to a request: $kind is approved or rejected. */
function send_answer_mail(array $u, string $kind, string $note): void
{
    $T = mail_t((string)$u['ui_lang']);
    send_notice($u, $T[$kind . '_subject'], $T[$kind . '_title'], [fill($T['hello'], ['name' => (string)$u['name']]), $T[$kind . '_body'], $note],
        $kind === 'approved' ? app_url() . 'app/#/new' : null, $T['approved_button']);
}

/** What an administrator did to an account: $kind is disabled, enabled or deleted. */
function send_account_mail(array $u, string $kind, string $reason): void
{
    $T = mail_t((string)$u['ui_lang']);
    send_notice($u, $T[$kind . '_subject'], $T[$kind . '_title'], [fill($T['hello'], ['name' => (string)$u['name']]), $T[$kind . '_body'],
        $reason !== '' ? fill($T['reason'], ['reason' => $reason]) : '', $kind !== 'enabled' ? $T['appeal'] : '']);
}

/** A moment as people say it: "sabato 9 gennaio, 20:30". */
function when_text(array $v, string $utc, string $lang): string
{
    $at = (new DateTimeImmutable($utc, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone($v['timezone']));
    $days = ['it' => ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'], 'en' => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']][$lang];
    $months = ['it' => ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], 'en' => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']][$lang];
    return $days[(int)$at->format('N') - 1] . ' ' . $at->format('j') . ' ' . $months[(int)$at->format('n') - 1] . ', ' . $at->format('H:i');
}

function booking_words(array $v, array $b, string $lang): array
{
    $T = mail_t($lang);
    return ['venue' => $v['name'], 'name' => $b['name'], 'when' => when_text($v, $b['at'], $lang), 'people' => (int)$b['people'] === 1 ? $T['person'] : fill($T['people'], ['n' => $b['people']]), 'phone' => $b['phone'], 'note' => $b['note']];
}

/** To the customer, when they left an email: $kind is asked, confirmed or cancelled. The link is only in the first email: the database does not know it. */
function send_booking_mail(array $v, array $b, string $kind, string $token = ''): void
{
    if ($b['email'] === '') return;
    $lang = $b['lang'];
    $T = mail_t($lang);
    $vars = booking_words($v, $b, $lang);
    $address = implode(', ', array_filter([$v['address'], $v['city']]));
    send_notice(['email' => $b['email'], 'name' => $b['name'], 'ui_lang' => $lang], fill($T["book_{$kind}_subject"], $vars), $T["book_{$kind}_title"],
        [fill($T['hello'], $vars), fill($T["book_{$kind}_body"], $vars), $kind !== 'cancelled' ? $address : '', $v['phone'] !== '' ? fill($T['book_call'], ['phone' => $v['phone']]) : '', $token !== '' ? $T['book_link'] : ''],
        $token !== '' ? app_url() . 'm/' . $v['slug'] . '/book?b=' . $token . '&lang=' . $lang : null, $T['book_button']);
}

/** To the email of the venue: a new booking from the public page, or one that the customer cancelled. */
function send_booking_notice(array $v, array $b): void
{
    if ($v['email'] === '') return;
    $lang = in_array($v['lang'], LANGS, true) ? $v['lang'] : 'en';
    $T = mail_t($lang);
    $vars = booking_words($v, $b, $lang);
    $gone = $b['status'] === 'cancelled';
    send_notice(['email' => $v['email'], 'name' => $v['name'], 'ui_lang' => $lang], fill($T[$gone ? 'book_gone_subject' : 'book_new_subject'], $vars), $T[$gone ? 'book_gone_title' : 'book_new_title'],
        [fill($T['book_new_body'], $vars), $b['note'] !== '' ? fill($T['book_new_note'], $vars) : '', $b['status'] === 'asked' ? $T['book_new_ask'] : ''], app_url() . 'app/#/v/' . $v['id'] . '/bookings', $T['book_new_button']);
}

/**
 * Sends the messages over one SMTP connection. Each message: to, name, subject, html, text and optionally headers
 * (extra header lines), from_name, reply_to, file and file_name (a PDF). Returns one ['ok' => bool, 'temp' => bool, 'error' => string] per message, in the same order.
 *
 * temp = the server said "not now" (a 4xx reply: too many messages, greylisting, mailbox busy) or the connection
 * failed: the message should be tried again later. A temporary error stops the batch at once (the server is throttling
 * us: insisting would only get the address blocked). A permanent error (5xx: unknown address…) fails that message only.
 * $after($i, $result) runs after each message; $pauseMs waits between messages (gentler on the provider's limits).
 */
function smtp_send_all(?array $cfg, array $messages, ?callable $after = null, int $pauseMs = 0): array
{
    if (!$cfg) return array_map(fn() => ['ok' => false, 'temp' => true, 'error' => 'mail not configured'], $messages);
    $out = [];
    $stop = false;
    try {
        $c = new ObSmtp($cfg);
        $first = true;
        foreach ($messages as $i => $m) {
            if (!$first && $pauseMs > 0) usleep($pauseMs * 1000);
            $first = false;
            try {
                $c->send($m['to'], $m['name'] ?? '', $m['subject'], $m['html'], $m['text'], $m['headers'] ?? [], $m);
                $out[$i] = ['ok' => true, 'temp' => false, 'error' => ''];
            } catch (Throwable $e) {
                $temp = smtp_error_is_temporary($e->getMessage());
                $out[$i] = ['ok' => false, 'temp' => $temp, 'error' => $e->getMessage()];
                if ($temp) $stop = true;
                else $c->reset();
            }
            if ($after) $after($i, $out[$i]);
            if ($stop) break;
        }
        $c->close();
    } catch (Throwable $e) {
        // could not connect or log in: nothing was refused, everything is tried again later
        foreach ($messages as $i => $m) {
            if (isset($out[$i])) continue;
            $out[$i] = ['ok' => false, 'temp' => true, 'error' => $e->getMessage()];
            if ($after) $after($i, $out[$i]);
        }
    }
    // messages after a temporary stop were not attempted
    foreach ($messages as $i => $m) if (!isset($out[$i])) $out[$i] = ['ok' => false, 'temp' => true, 'error' => 'not attempted'];
    ksort($out);
    return $out;
}

/** 4xx replies and lost connections are temporary; 5xx replies are permanent. */
function smtp_error_is_temporary(string $error): bool
{
    if (preg_match('/\((\d{3})\)/', $error, $m)) return $m[1][0] === '4' || $m[1] === '000';
    return true; // connection lost, timeout…
}

final class ObSmtp
{
    private $fp;
    private array $c;

    public function __construct(array $cfg)
    {
        $this->c = $cfg;
        $enc = strtolower((string)($cfg['smtp_encryption'] ?? 'ssl'));
        $port = (int)($cfg['smtp_port'] ?? ($enc === 'ssl' ? 465 : 587));
        $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $cfg['smtp_host']]]);
        $scheme = $enc === 'ssl' ? 'ssl://' : 'tcp://';
        $fp = @stream_socket_client($scheme . $cfg['smtp_host'] . ':' . $port, $no, $str, 15, STREAM_CLIENT_CONNECT, $ctx);
        if (!$fp) throw new RuntimeException('SMTP connection failed (' . $no . ')');
        stream_set_timeout($fp, 20);
        $this->fp = $fp;
        $this->expect(220);
        $host = preg_replace('/[^a-z0-9.-]/i', '', (string)($_SERVER['SERVER_NAME'] ?? '')) ?: 'localhost';
        $this->cmd('EHLO ' . $host, 250);
        if ($enc === 'tls') {
            $this->cmd('STARTTLS', 220);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) throw new RuntimeException('STARTTLS failed');
            $this->cmd('EHLO ' . $host, 250);
        }
        if (!empty($cfg['smtp_user'])) {
            $this->cmd('AUTH LOGIN', 334);
            $this->cmd(base64_encode((string)$cfg['smtp_user']), 334);
            $this->cmd(base64_encode((string)($cfg['smtp_password'] ?? '')), 235, 'SMTP authentication failed'); // never logged
        }
    }

    private function expect($ok, string $what = ''): void
    {
        $reply = '';
        while (($l = fgets($this->fp, 1024)) !== false) {
            $reply .= $l;
            if (strlen($l) < 4 || $l[3] !== '-') break;
        }
        $code = (int)substr($reply, 0, 3);
        if (!in_array($code, (array)$ok, true)) throw new RuntimeException(($what ?: 'unexpected SMTP reply') . ' (' . $code . ')');
    }

    private function cmd(string $line, $ok, string $what = ''): void
    {
        if (@fwrite($this->fp, $line . "\r\n") === false) throw new RuntimeException('SMTP connection lost');
        $this->expect($ok, $what);
    }

    public function send(string $to, string $name, string $subject, string $html, string $text, array $extra = [], array $more = []): void
    {
        $from = (string)$this->c['from_email'];
        $this->cmd('MAIL FROM:<' . $from . '>', 250);
        $this->cmd('RCPT TO:<' . str_replace(["\r", "\n", '<', '>'], '', $to) . '>', [250, 251], 'recipient refused');
        $this->cmd('DATA', 354);
        $b = 'ob-' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($from, '@') ?: '@localhost', 1);
        $h = [
            'Date: ' . date('r'),
            'From: ' . self::addr($from, (string)(($more['from_name'] ?? '') ?: ($this->c['from_name'] ?? APP_NAME))),
            'To: ' . self::addr($to, $name),
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(16)) . '@' . $domain . '>',
            'MIME-Version: 1.0',
        ];
        $answer = (string)(($more['reply_to'] ?? '') ?: ($this->c['reply_to'] ?? ''));
        if (filter_var($answer, FILTER_VALIDATE_EMAIL)) $h[] = 'Reply-To: ' . self::addr($answer);
        foreach ($extra as $line) $h[] = str_replace(["\r", "\n"], '', (string)$line);
        $file = (string)($more['file'] ?? '');
        $h[] = $file === '' ? 'Content-Type: multipart/alternative; boundary="' . $b . '"' : 'Content-Type: multipart/mixed; boundary="' . $b . '-m"';
        $part = fn(string $type, string $body) => '--' . $b . "\r\nContent-Type: " . $type . "; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . rtrim(chunk_split(base64_encode($body), 76, "\r\n")) . "\r\n";
        // Base64 lines never start with a dot: no dot-stuffing needed
        $body = $part('text/plain', $text) . $part('text/html', $html) . '--' . $b . "--\r\n";
        if ($file !== '') {
            $name = preg_replace('/[^A-Za-z0-9._-]+/', '-', (string)($more['file_name'] ?? '')) ?: 'file.pdf';
            $body = '--' . $b . "-m\r\nContent-Type: multipart/alternative; boundary=\"" . $b . "\"\r\n\r\n" . $body . '--' . $b . "-m\r\nContent-Type: application/pdf; name=\"" . $name . "\"\r\nContent-Disposition: attachment; filename=\"" . $name . "\"\r\nContent-Transfer-Encoding: base64\r\n\r\n"
                . chunk_split(base64_encode($file), 76, "\r\n") . '--' . $b . "-m--\r\n";
        }
        $this->cmd(implode("\r\n", $h) . "\r\n\r\n" . $body . '.', 250, 'message refused');
    }

    private static function addr(string $email, string $name = ''): string
    {
        $email = str_replace(["\r", "\n", '<', '>'], '', $email);
        $name = trim(str_replace(["\r", "\n", '"'], '', $name));
        return $name === '' ? $email : '=?UTF-8?B?' . base64_encode($name) . '?= <' . $email . '>';
    }

    public function reset(): void
    {
        try {
            $this->cmd('RSET', 250);
        } catch (Throwable $e) { /* connection lost */
        }
    }

    public function close(): void
    {
        if ($this->fp) {
            @fwrite($this->fp, "QUIT\r\n");
            @fclose($this->fp);
            $this->fp = null;
        }
    }
}
