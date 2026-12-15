<?php
/**
 * GameKit — outgoing email: the link that confirms the address of an account, the link to choose a new password and the
 * messages of identity.php.
 *
 * SMTP settings, in order: $mail_config in the credentials.php of the game, otherwise the contact-form settings of the
 * site (/.mail-config.php in the site root). Without settings nothing can be sent, and then the email check is not
 * required. Messages leave after the JSON response (fastcgi_finish_request), so signing up is never slowed down.
 * The SMTP client is the same as ThinkHop, Giftwise and FoodTrack.
 */

declare(strict_types=1);

/** SMTP settings, or null when sending email is not configured. */
function mail_settings(): ?array
{
    static $cfg = false;
    if ($cfg !== false) return $cfg;
    $cfg = null;
    $c = config_value('mail', null);
    if ($c === false) return $cfg; // $mail_config = false in credentials.php: no email at all (a local copy must never write to anyone)
    if (!is_array($c) || empty($c['smtp_host'])) {
        $site = dirname(__DIR__) . '/.mail-config.php';
        $c = is_file($site) ? (require $site) : null;
    }
    if (is_array($c) && !empty($c['smtp_host']) && !empty($c['from_email'])) $cfg = $c;
    return $cfg;
}

/** Adds a message to the queue sent at the end of the request. */
function queue_mail(string $to, string $name, string $subject, string $html, string $text): void
{
    static $queue = null;
    if (!mail_settings() || !filter_var($to, FILTER_VALIDATE_EMAIL)) return;
    if ($queue === null) {
        $queue = new ArrayObject();
        register_shutdown_function(function () use ($queue) {
            if (!count($queue)) return;
            if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request();
            ignore_user_abort(true);
            @set_time_limit(60);
            foreach (gk_send_mails($queue->getArrayCopy()) as $i => $r) {
                if (!$r['ok']) error_log('GameKit ' . gk('slug') . ': message #' . $i . ' not sent: ' . $r['error']);
            }
        });
    }
    $queue->append(compact('to', 'name', 'subject', 'html', 'text'));
}

const GK_MAIL = [
    'en' => ['v_subject' => 'Confirm your email for {app}', 'v_title' => 'One last step', 'v_body' => 'Confirm that this address is yours to start using your {app} account.', 'v_button' => 'Confirm my email', 'v_expires' => 'The link works for 48 hours. If you didn’t create an account, you can ignore this email.',
        'r_subject' => 'Choose a new password for {app}', 'r_title' => 'New password', 'r_body' => 'Someone asked to choose a new password for your {app} account. If it was you, open the link.', 'r_button' => 'Choose a new password', 'r_expires' => 'The link works for one hour. If it wasn’t you, ignore this email: nothing changes.',
        'hello' => 'Hi {name},', 'footer' => 'Automatic email sent by {app}. Please do not reply to this message.'],
    'it' => ['v_subject' => 'Conferma la tua email per {app}', 'v_title' => 'Ultimo passo', 'v_body' => 'Conferma che questo indirizzo è tuo per iniziare a usare il tuo account {app}.', 'v_button' => 'Conferma la mia email', 'v_expires' => 'Il link vale 48 ore. Se non hai creato un account, puoi ignorare questa email.',
        'r_subject' => 'Scegli una nuova password per {app}', 'r_title' => 'Nuova password', 'r_body' => 'Qualcuno ha chiesto di scegliere una nuova password per il tuo account {app}. Se sei stato tu, apri il link.', 'r_button' => 'Scegli una nuova password', 'r_expires' => 'Il link vale un’ora. Se non sei stato tu, ignora questa email: non cambia nulla.',
        'hello' => 'Ciao {name},', 'footer' => 'Email automatica inviata da {app}. Non rispondere a questo messaggio.'],
    'es' => ['v_subject' => 'Confirma tu correo para {app}', 'v_title' => 'Un último paso', 'v_body' => 'Confirma que esta dirección es tuya para empezar a usar tu cuenta de {app}.', 'v_button' => 'Confirmar mi correo', 'v_expires' => 'El enlace vale 48 horas. Si no has creado una cuenta, puedes ignorar este correo.',
        'r_subject' => 'Elige una nueva contraseña para {app}', 'r_title' => 'Nueva contraseña', 'r_body' => 'Alguien ha pedido elegir una nueva contraseña para tu cuenta de {app}. Si has sido tú, abre el enlace.', 'r_button' => 'Elegir una nueva contraseña', 'r_expires' => 'El enlace vale una hora. Si no has sido tú, ignora este correo: no cambia nada.',
        'hello' => 'Hola, {name}:', 'footer' => 'Correo automático enviado por {app}. No respondas a este mensaje.'],
    'fr' => ['v_subject' => 'Confirme ton e-mail pour {app}', 'v_title' => 'Une dernière étape', 'v_body' => 'Confirme que cette adresse est bien la tienne pour commencer à utiliser ton compte {app}.', 'v_button' => 'Confirmer mon e-mail', 'v_expires' => 'Le lien est valable 48 heures. Si tu n’as pas créé de compte, ignore cet e-mail.',
        'r_subject' => 'Choisis un nouveau mot de passe pour {app}', 'r_title' => 'Nouveau mot de passe', 'r_body' => 'Quelqu’un a demandé à choisir un nouveau mot de passe pour ton compte {app}. Si c’est toi, ouvre le lien.', 'r_button' => 'Choisir un nouveau mot de passe', 'r_expires' => 'Le lien est valable une heure. Si ce n’est pas toi, ignore cet e-mail : rien ne change.',
        'hello' => 'Bonjour {name},', 'footer' => 'E-mail automatique envoyé par {app}. Merci de ne pas y répondre.'],
    'de' => ['v_subject' => 'Bestätige deine E-Mail für {app}', 'v_title' => 'Ein letzter Schritt', 'v_body' => 'Bestätige, dass diese Adresse dir gehört, um dein {app}-Konto zu nutzen.', 'v_button' => 'E-Mail bestätigen', 'v_expires' => 'Der Link gilt 48 Stunden. Wenn du kein Konto erstellt hast, ignoriere diese E-Mail.',
        'r_subject' => 'Wähle ein neues Passwort für {app}', 'r_title' => 'Neues Passwort', 'r_body' => 'Jemand möchte ein neues Passwort für dein {app}-Konto wählen. Wenn du das warst, öffne den Link.', 'r_button' => 'Neues Passwort wählen', 'r_expires' => 'Der Link gilt eine Stunde. Wenn du das nicht warst, ignoriere diese E-Mail: Es ändert sich nichts.',
        'hello' => 'Hallo {name},', 'footer' => 'Automatische E-Mail von {app}. Bitte antworte nicht auf diese Nachricht.'],
    'pt' => ['v_subject' => 'Confirme seu e-mail para {app}', 'v_title' => 'Só mais um passo', 'v_body' => 'Confirme que este endereço é seu para começar a usar sua conta {app}.', 'v_button' => 'Confirmar meu e-mail', 'v_expires' => 'O link vale por 48 horas. Se você não criou uma conta, pode ignorar este e-mail.',
        'r_subject' => 'Escolha uma nova senha para {app}', 'r_title' => 'Nova senha', 'r_body' => 'Alguém pediu para escolher uma nova senha para sua conta {app}. Se foi você, abra o link.', 'r_button' => 'Escolher uma nova senha', 'r_expires' => 'O link vale por uma hora. Se não foi você, ignore este e-mail: nada muda.',
        'hello' => 'Olá, {name}!', 'footer' => 'E-mail automático enviado por {app}. Por favor, não responda a esta mensagem.'],
    'zh' => ['v_subject' => '验证你在 {app} 的邮箱', 'v_title' => '最后一步', 'v_body' => '请确认这个地址属于你，即可开始使用你的 {app} 账号。', 'v_button' => '验证我的邮箱', 'v_expires' => '链接 48 小时内有效。如果你没有创建账号，请忽略这封邮件。',
        'r_subject' => '为 {app} 设置新密码', 'r_title' => '新密码', 'r_body' => '有人请求为你的 {app} 账号设置新密码。如果是你本人，请打开链接。', 'r_button' => '设置新密码', 'r_expires' => '链接一小时内有效。如果不是你本人，请忽略这封邮件：不会有任何变化。',
        'hello' => '{name}，你好：', 'footer' => '此邮件由 {app} 自动发送，请勿回复。'],
    'ru' => ['v_subject' => 'Подтверди почту для {app}', 'v_title' => 'Последний шаг', 'v_body' => 'Подтверди, что это твой адрес, чтобы начать пользоваться аккаунтом {app}.', 'v_button' => 'Подтвердить почту', 'v_expires' => 'Ссылка действует 48 часов. Если ты не создавал(а) аккаунт, просто не обращай внимания на это письмо.',
        'r_subject' => 'Выбери новый пароль для {app}', 'r_title' => 'Новый пароль', 'r_body' => 'Кто-то попросил сменить пароль для твоего аккаунта {app}. Если это был(а) ты, открой ссылку.', 'r_button' => 'Выбрать новый пароль', 'r_expires' => 'Ссылка действует один час. Если это был(а) не ты, не обращай внимания на это письмо: ничего не изменится.',
        'hello' => 'Привет, {name}!', 'footer' => 'Это автоматическое письмо от {app}. Пожалуйста, не отвечай на него.'],
    'ar' => ['v_subject' => 'أكّد بريدك الإلكتروني في {app}', 'v_title' => 'خطوة أخيرة', 'v_body' => 'أكّد أن هذا العنوان لك لتبدأ باستخدام حسابك في {app}.', 'v_button' => 'تأكيد بريدي الإلكتروني', 'v_expires' => 'الرابط صالح لمدة 48 ساعة. إذا لم تنشئ حسابًا، يمكنك تجاهل هذه الرسالة.',
        'r_subject' => 'اختر كلمة مرور جديدة لحسابك في {app}', 'r_title' => 'كلمة مرور جديدة', 'r_body' => 'طلب أحدهم اختيار كلمة مرور جديدة لحسابك في {app}. إذا كنت أنت، فافتح الرابط.', 'r_button' => 'اختر كلمة مرور جديدة', 'r_expires' => 'الرابط صالح لمدة ساعة واحدة. إذا لم تكن أنت، فتجاهل هذه الرسالة: لن يتغير شيء.',
        'hello' => 'مرحبًا {name}،', 'footer' => 'رسالة تلقائية أرسلها {app}. يُرجى عدم الرد على هذه الرسالة.'],
];

function gk_mail_text(string $lang, string $key, string $name = ''): string
{
    $T = GK_MAIL[$lang] ?? GK_MAIL['en'];
    return str_replace(['{app}', '{name}'], [(string)gk('name'), $name], $T[$key]);
}

/** A new single-use link of one kind for this account (the older ones of that kind stop working); returns its token. */
/**
 * A new single-use link of one kind for this account; returns its token. A new password link ends the older ones; the
 * links that confirm the address stay valid side by side, each with the name and password of its own registration.
 */
function gk_email_token(int $uid, string $kind, int $seconds, ?string $name = null, ?string $hash = null, ?string $username = null): string
{
    $token = bin2hex(random_bytes(32));
    if ($kind !== 'verify') q('DELETE FROM ' . t('email_tokens') . ' WHERE user_id = ? AND kind = ?', [$uid, $kind]);
    q('DELETE FROM ' . t('email_tokens') . ' WHERE expires_at < ?', [now_utc()]);
    q('INSERT INTO ' . t('email_tokens') . ' (token_hash, user_id, kind, name, username, password_hash, created_at, expires_at) VALUES (?,?,?,?,?,?,?,?)', [hash('sha256', $token), $uid, $kind, $name, $username, $hash, now_utc(), gmdate('Y-m-d H:i:s', time() + $seconds)]);
    return $token;
}

function gk_link_mail(array $user, string $lang, string $k, string $url): void
{
    $hello = gk_mail_text($lang, 'hello', (string)$user['name']);
    $html = mail_layout($lang, gk_mail_text($lang, $k . '_title'), [
        '<p style="margin:0 0 12px">' . e($hello) . '</p>',
        '<p style="margin:0 0 20px">' . e(gk_mail_text($lang, $k . '_body')) . '</p>',
        mail_button($url, gk_mail_text($lang, $k . '_button')),
        '<p style="margin:20px 0 0;font-size:13px;color:#5B6478">' . e(gk_mail_text($lang, $k . '_expires')) . '</p>',
    ]);
    queue_mail((string)$user['email'], (string)$user['name'], gk_mail_text($lang, $k . '_subject'), $html, $hello . "\n\n" . gk_mail_text($lang, $k . '_body') . "\n\n$url\n\n" . gk_mail_text($lang, $k . '_expires'));
}

/** $name, $hash, $username: the registration the link belongs to (null when the account itself asks for the link again). */
function send_verification(array $user, string $lang, ?string $name = null, ?string $hash = null, ?string $username = null): void
{
    if (!mail_settings()) return;
    gk_link_mail($name !== null ? ['name' => $name] + $user : $user, $lang, 'v', app_url() . '?verify=' . gk_email_token((int)$user['id'], 'verify', GK_VERIFY_HOURS * 3600, $name, $hash, $username));
}

function send_reset(array $user, string $lang): void
{
    if (!mail_settings()) return;
    gk_link_mail($user, $lang, 'r', app_url() . '?reset=' . gk_email_token((int)$user['id'], 'reset', GK_RESET_MINUTES * 60));
}

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
}

function mail_button(string $url, string $label): string
{
    return '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:12px;background:#0F172A">'
        . '<a href="' . e($url) . '" style="display:inline-block;padding:12px 24px;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px">' . e($label) . '</a></td></tr></table>';
}

/** Email layout: icon and name of the game, title, content card, footer (inline styles for email clients). */
function mail_layout(string $lang, string $title, array $blocks): string
{
    $logo = app_url() . 'icons/icon-192.png';
    return '<!DOCTYPE html><html lang="' . e($lang) . '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' . e($title) . '</title></head>'
        . '<body style="margin:0;padding:0;background:#F4F7FC;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#0F172A">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F7FC"><tr><td align="center" style="padding:32px 16px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">'
        . '<tr><td style="padding:0 4px 18px"><img src="' . e($logo) . '" width="40" height="40" alt="" style="vertical-align:middle;border-radius:10px"> '
        . '<span style="font-size:20px;font-weight:800;vertical-align:middle;letter-spacing:-.02em">' . e((string)gk('name')) . '</span></td></tr>'
        . '<tr><td style="background:#ffffff;border-radius:16px;padding:28px 28px 26px;border:1px solid #CBD5E4;font-size:15px;line-height:1.55">'
        . '<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;letter-spacing:-.02em">' . e($title) . '</h1>'
        . implode('', $blocks)
        . '</td></tr><tr><td style="padding:16px 4px 0;font-size:12px;color:#5B6478">' . e(gk_mail_text($lang, 'footer')) . '</td></tr>'
        . '</table></td></tr></table></body></html>';
}

// ---------------------------------------------------------------- minimal SMTP client (no libraries)

/** Sends the messages over one SMTP connection. Returns one ['ok' => bool, 'error' => string] per message. */
function gk_send_mails(array $messages): array
{
    $cfg = mail_settings();
    if (!$cfg) return array_fill(0, count($messages), ['ok' => false, 'error' => 'mail not configured']);
    $out = [];
    try {
        $c = new GkSmtp($cfg);
        foreach ($messages as $m) {
            try {
                $c->send($m['to'], $m['name'], $m['subject'], $m['html'], $m['text']);
                $out[] = ['ok' => true, 'error' => ''];
            } catch (Throwable $e) {
                $out[] = ['ok' => false, 'error' => $e->getMessage()];
                $c->reset();
            }
        }
        $c->close();
    } catch (Throwable $e) {
        while (count($out) < count($messages)) $out[] = ['ok' => false, 'error' => $e->getMessage()];
    }
    return $out;
}

final class GkSmtp
{
    private $fp;
    private array $c;

    public function __construct(array $cfg)
    {
        $this->c = $cfg;
        $enc = strtolower((string)($cfg['smtp_encryption'] ?? 'ssl'));
        $port = (int)($cfg['smtp_port'] ?? ($enc === 'ssl' ? 465 : 587));
        $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $cfg['smtp_host']]]);
        $fp = @stream_socket_client(($enc === 'ssl' ? 'ssl://' : 'tcp://') . $cfg['smtp_host'] . ':' . $port, $no, $str, 15, STREAM_CLIENT_CONNECT, $ctx);
        if (!$fp) throw new RuntimeException('SMTP connection failed (' . $no . ')');
        stream_set_timeout($fp, 15);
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

    public function send(string $to, string $name, string $subject, string $html, string $text): void
    {
        $from = (string)$this->c['from_email'];
        $this->cmd('MAIL FROM:<' . $from . '>', 250);
        $this->cmd('RCPT TO:<' . str_replace(["\r", "\n", '<', '>'], '', $to) . '>', [250, 251], 'recipient refused');
        $this->cmd('DATA', 354);
        $b = 'gk-' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($from, '@') ?: '@localhost', 1);
        $h = [
            'Date: ' . date('r'),
            'From: ' . self::addr($from, (string)($this->c['from_name'] ?? gk('name'))),
            'To: ' . self::addr($to, $name),
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(16)) . '@' . $domain . '>',
            'MIME-Version: 1.0',
            'Auto-Submitted: auto-generated',
            'Content-Type: multipart/alternative; boundary="' . $b . '"',
        ];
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
