<?php
/**
 * Shhanta — outgoing email. Sender: $mail_config in credentials.php; when it is null, the settings of the site
 * (/.mail-config.php). While the password of $mail_config is empty no email leaves, rather than from another address.
 *
 * Every email goes through the outbox table: written with the change it tells about (same transaction), sent after the
 * answer to the browser, and tried again later when the server says "not now": everyone of a group must be told of its draw
 * or of its end. Without SMTP and with $debug on, the text goes to the PHP error log.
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

function queue_mail(string $to, string $name, string $subject, string $html, string $text, int $minutes = 2880): void
{
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return;
    if (!mail_settings()) {
        if (config_value('debug', false)) error_log("Shhanta mail (not sent, no SMTP) to $to: $subject\n$text");
        return;
    }
    q('INSERT INTO ' . t('outbox') . ' (to_email, to_name, subject, html, text, next_at, expires_at) VALUES (?,?,?,?,?,?,?)',
        [$to, mb_substr($name, 0, 80), mb_substr($subject, 0, 250), $html, $text, now_utc(), gmdate('Y-m-d H:i:s', time() + $minutes * 60)]);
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
            error_log('Shhanta outbox: ' . $e->getMessage());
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
            // what expires first goes first: a sign-in code does not wait for the emails of a whole group
            $rows = q('SELECT * FROM ' . t('outbox') . ' WHERE next_at <= ? ORDER BY expires_at, id LIMIT 10', [now_utc()])->fetchAll();
            if (!$rows) break;
            $messages = array_map(fn($r) => ['to' => $r['to_email'], 'name' => $r['to_name'], 'subject' => $r['subject'], 'html' => $r['html'], 'text' => $r['text']], $rows);
            $stop = false;
            smtp_send_all(mail_settings(), $messages, function (int $i, array $r) use ($rows, &$stop): void {
                $row = $rows[$i];
                if (!$r['ok']) error_log('Shhanta mail #' . $row['id'] . ' not sent: ' . $r['error']);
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
        'footer' => 'Email automatica inviata da Shhanta. Non rispondere a questo messaggio.', 'open' => 'Apri Shhanta', 'hello' => 'Ciao {name},',
        'code_subject' => '{code} è il tuo codice per Shhanta', 'code_title' => 'Il tuo codice', 'code_body' => 'Scrivi questo codice in Shhanta per entrare. Vale 15 minuti.',
        'code_ignore' => 'Se non l’hai chiesto tu, ignora questa email: senza il codice nessuno può entrare.',
        'drawn_subject' => '🎁 Estrazione fatta: {group}', 'drawn_title' => 'I nomi sono stati estratti!', 'drawn_body' => 'Nel gruppo «{group}» ogni partecipante ha ora una persona a cui fare il regalo.',
        'drawn_secret' => 'Il nome non è scritto qui: lo vedi solo tu, aprendo il gruppo. E… shh!', 'drawn_button' => 'Scopri a chi fai il regalo', 'drawn_again' => 'Chi organizza ti rimanda questa email, nel caso la prima non ti fosse arrivata.', 'budget' => 'Budget a persona: {budget}.',
        'gone_subject' => 'Gruppo eliminato: {group}', 'gone_title' => 'Il gruppo non c’è più', 'gone_body' => 'Il gruppo «{group}» è stato eliminato.', 'gone_drawn' => 'L’estrazione era già stata fatta: non vale più.',
        'kicked_subject' => 'Non sei più nel gruppo {group}', 'kicked_title' => 'Non sei più nel gruppo', 'kicked_body' => 'Chi organizza «{group}» ti ha tolto dai partecipanti.',
        'changed_subject' => 'Cambio di persona: {group}', 'changed_title' => 'C’è un cambio', 'changed_body' => 'La persona a cui dovevi fare il regalo nel gruppo «{group}» ha eliminato il suo account: ora ne hai un’altra. Per tutti gli altri non cambia nulla.', 'changed_button' => 'Scopri a chi fai il regalo',
        'undrawn_subject' => 'Estrazione annullata: {group}', 'undrawn_title' => 'L’estrazione è stata annullata', 'undrawn_body' => 'Chi organizza «{group}» ha annullato l’estrazione: la persona che ti era toccata non vale più. Quando i nomi saranno estratti di nuovo riceverai un’altra email.', 'undrawn_button' => 'Apri il gruppo',
        'alone_body' => 'La persona a cui dovevi fare il regalo nel gruppo «{group}» ha eliminato il suo account e non c’è più nessun altro nel gruppo.',
        'disabled_subject' => 'Il tuo account Shhanta è stato bloccato', 'disabled_title' => 'Account bloccato', 'disabled_body' => 'Un amministratore ha bloccato il tuo account: non puoi più accedere e non fai più parte dei gruppi senza estrazione.',
        'enabled_subject' => 'Il tuo account Shhanta è di nuovo attivo', 'enabled_title' => 'Account riattivato', 'enabled_body' => 'Un amministratore ha riattivato il tuo account: puoi accedere di nuovo.',
        'deleted_subject' => 'Il tuo account Shhanta è stato eliminato', 'deleted_title' => 'Account eliminato', 'deleted_body' => 'Un amministratore ha eliminato il tuo account e i suoi dati.',
        'reason' => 'Motivo: {reason}', 'appeal' => 'Per chiedere spiegazioni o contestare la decisione scrivi da https://www.saveriomorelli.com/contact-me/',
    ],
    'en' => [
        'footer' => 'Automatic email sent by Shhanta. Please do not reply to this message.', 'open' => 'Open Shhanta', 'hello' => 'Hi {name},',
        'code_subject' => '{code} is your Shhanta code', 'code_title' => 'Your code', 'code_body' => 'Enter this code in Shhanta to sign in. It works for 15 minutes.',
        'code_ignore' => 'If you didn’t ask for it, ignore this email: nobody can sign in without the code.',
        'drawn_subject' => '🎁 Names drawn: {group}', 'drawn_title' => 'The names have been drawn!', 'drawn_body' => 'In the group “{group}” everyone now has a person to buy a present for.',
        'drawn_secret' => 'The name is not written here: only you can see it, by opening the group. And… shh!', 'drawn_button' => 'See who you are giving to', 'drawn_again' => 'The organiser is sending you this email again, in case the first one did not reach you.', 'budget' => 'Budget per person: {budget}.',
        'gone_subject' => 'Group deleted: {group}', 'gone_title' => 'The group is gone', 'gone_body' => 'The group “{group}” has been deleted.', 'gone_drawn' => 'The names had already been drawn: the draw no longer counts.',
        'kicked_subject' => 'You are no longer in {group}', 'kicked_title' => 'You are no longer in the group', 'kicked_body' => 'The organiser of “{group}” removed you from the participants.',
        'changed_subject' => 'A different person: {group}', 'changed_title' => 'There is a change', 'changed_body' => 'The person you were giving to in the group “{group}” deleted their account: you now have someone else. Nothing changes for the others.', 'changed_button' => 'See who you are giving to',
        'undrawn_subject' => 'Draw cancelled: {group}', 'undrawn_title' => 'The draw has been cancelled', 'undrawn_body' => 'The organiser of “{group}” cancelled the draw: the person you had been given no longer counts. When the names are drawn again you will get another email.', 'undrawn_button' => 'Open the group',
        'alone_body' => 'The person you were giving to in the group “{group}” deleted their account and there is nobody else left in the group.',
        'disabled_subject' => 'Your Shhanta account has been blocked', 'disabled_title' => 'Account blocked', 'disabled_body' => 'An administrator blocked your account: you can no longer sign in, and you have been taken out of the groups whose names are not drawn yet.',
        'enabled_subject' => 'Your Shhanta account is active again', 'enabled_title' => 'Account active again', 'enabled_body' => 'An administrator reactivated your account: you can sign in again.',
        'deleted_subject' => 'Your Shhanta account has been deleted', 'deleted_title' => 'Account deleted', 'deleted_body' => 'An administrator deleted your account and its data.',
        'reason' => 'Reason: {reason}', 'appeal' => 'To ask for an explanation or challenge the decision, write from https://www.saveriomorelli.com/contact-me/',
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

function money(?int $cents, string $lang): string
{
    if ($cents === null) return '';
    $n = $cents % 100 ? number_format($cents / 100, 2, $lang === 'it' ? ',' : '.', '') : (string)intdiv($cents, 100);
    return $lang === 'it' ? "$n €" : "€$n";
}

/** Also used by ../identity/identity.php. */
function mail_layout(string $lang, string $title, array $blocks): string
{
    return '<!DOCTYPE html><html lang="' . e($lang) . '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' . e($title) . '</title></head>'
        . '<body style="margin:0;padding:0;background:#EEF4F0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#14241C">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF4F0"><tr><td align="center" style="padding:32px 16px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">'
        . '<tr><td style="padding:0 4px 18px"><img src="' . e(app_url()) . 'icons/icon-192.png" width="40" height="40" alt="" style="vertical-align:middle"> '
        . '<span style="font-size:20px;font-weight:800;vertical-align:middle;letter-spacing:-.02em">Shhanta</span></td></tr>'
        . '<tr><td style="background:#ffffff;padding:28px 28px 26px;border:1px solid #D3E2D9;font-size:15px;line-height:1.55">'
        . '<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;letter-spacing:-.02em">' . e($title) . '</h1>'
        . implode('', $blocks)
        . '</td></tr><tr><td style="padding:16px 4px 0;font-size:12px;color:#587064">' . e(mail_t($lang)['footer']) . '</td></tr>'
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
    if ($url) $blocks[] = '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:6px"><tr><td style="background:#0f7a50">'
        . '<a href="' . e($url) . '" style="display:inline-block;padding:12px 26px;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px">' . e($button) . '</a></td></tr></table>';
    $text = implode("\n\n", $big === '' ? $paragraphs : array_merge([$paragraphs[0], $big], array_slice($paragraphs, 1))) . ($url ? "\n\n$url" : '');
    queue_mail((string)$u['email'], (string)$u['name'], $subject, mail_layout($lang, $title, $blocks), $text, $minutes);
}

function send_code(string $email, string $code, string $lang): void
{
    $T = mail_t($lang);
    send_notice(['email' => $email, 'name' => '', 'ui_lang' => $lang], fill($T['code_subject'], ['code' => $code]), $T['code_title'], [$T['code_body'], $T['code_ignore']], null, '', $code, CODE_MINUTES);
}

/** An email about a group: $kind is drawn, undrawn, gone, kicked or changed. $extra: more keys of MAIL_TEXT to add as paragraphs. */
function send_group_mail(array $u, array $g, string $kind, array $extra = [], bool $link = false): void
{
    $T = mail_t((string)$u['ui_lang']);
    $vars = ['group' => $g['name'], 'name' => (string)$u['name'], 'budget' => money($g['budget_cents'] === null ? null : (int)$g['budget_cents'], (string)$u['ui_lang'])];
    $p = [fill($T['hello'], $vars)];
    foreach ($extra as $k) $p[] = fill($T[$k], $vars);
    send_notice($u, fill($T[$kind . '_subject'], $vars), $T[$kind . '_title'], $p, $link ? app_url() . '#/g/' . $g['id'] : null, $link ? $T[$kind . '_button'] : '');
}

/** What an administrator did to an account: $kind is disabled, enabled or deleted. */
function send_account_mail(array $u, string $kind, string $reason): void
{
    $T = mail_t((string)$u['ui_lang']);
    send_notice($u, $T[$kind . '_subject'], $T[$kind . '_title'], [fill($T['hello'], ['name' => (string)$u['name']]), $T[$kind . '_body'],
        $reason !== '' ? fill($T['reason'], ['reason' => $reason]) : '', $kind !== 'enabled' ? $T['appeal'] : '']);
}

/**
 * Sends the messages over one SMTP connection. Each message: to, name, subject, html, text and optionally headers
 * (extra header lines). Returns one ['ok' => bool, 'temp' => bool, 'error' => string] per message, in the same order.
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
        $c = new ShSmtp($cfg);
        $first = true;
        foreach ($messages as $i => $m) {
            if (!$first && $pauseMs > 0) usleep($pauseMs * 1000);
            $first = false;
            try {
                $c->send($m['to'], $m['name'] ?? '', $m['subject'], $m['html'], $m['text'], $m['headers'] ?? []);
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

final class ShSmtp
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

    public function send(string $to, string $name, string $subject, string $html, string $text, array $extra = []): void
    {
        $from = (string)$this->c['from_email'];
        $this->cmd('MAIL FROM:<' . $from . '>', 250);
        $this->cmd('RCPT TO:<' . str_replace(["\r", "\n", '<', '>'], '', $to) . '>', [250, 251], 'recipient refused');
        $this->cmd('DATA', 354);
        $b = 'sh-' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($from, '@') ?: '@localhost', 1);
        $h = [
            'Date: ' . date('r'),
            'From: ' . self::addr($from, (string)($this->c['from_name'] ?? APP_NAME)),
            'To: ' . self::addr($to, $name),
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(16)) . '@' . $domain . '>',
            'MIME-Version: 1.0',
        ];
        if (!empty($this->c['reply_to']) && filter_var($this->c['reply_to'], FILTER_VALIDATE_EMAIL)) $h[] = 'Reply-To: ' . self::addr((string)$this->c['reply_to']);
        foreach ($extra as $line) $h[] = str_replace(["\r", "\n"], '', (string)$line);
        $h[] = 'Content-Type: multipart/alternative; boundary="' . $b . '"';
        $part = fn(string $type, string $body) => '--' . $b . "\r\nContent-Type: " . $type . "; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . rtrim(chunk_split(base64_encode($body), 76, "\r\n")) . "\r\n";
        // Base64 lines never start with a dot: no dot-stuffing needed
        $this->cmd(implode("\r\n", $h) . "\r\n\r\n" . $part('text/plain', $text) . $part('text/html', $html) . '--' . $b . "--\r\n.", 250, 'message refused');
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
