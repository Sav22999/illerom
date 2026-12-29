<?php
/**
 * Tests of the API, against a real server and a real database that is emptied every time:
 *
 *   OPENBISTRO_CREDENTIALS=/path/to/test-credentials.php php tools/test-api.php
 *
 * The file is a credentials.php with $debug = true, $mail_config = false, a database whose name ends in "_test" and
 * $master_emails = ['boss@example.com'] and $google_client_id = 'test-client'. The sign-in codes and the links are read from the emails in the log of the server.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') exit;

$file = getenv('OPENBISTRO_CREDENTIALS') ?: '';
if (!is_file($file)) exit("OPENBISTRO_CREDENTIALS is missing\n");
require $file;
if (!str_ends_with((string)$database_name, '_test')) exit("Refused: the database must end in _test\n");
[$h, $p] = array_pad(explode(':', $localhost_db), 2, 3306);
$pdo = new PDO("mysql:host=$h;port=$p;dbname=$database_name;charset=utf8mb4", $username_db, $password_db, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
foreach ($pdo->query("SHOW TABLES LIKE 'ob\\_%'")->fetchAll(PDO::FETCH_COLUMN) as $x) $pdo->exec("DROP TABLE `$x`");
$pdo->exec('SET FOREIGN_KEY_CHECKS = 1');

do $port = 18000 + random_int(0, 999); while ($busy = @fsockopen('127.0.0.1', $port)); // never the server of somebody else
$log = tempnam(sys_get_temp_dir(), 'ob');
$server = proc_open(['php', '-d', 'error_log=' . $log, '-d', 'log_errors=1', '-S', "127.0.0.1:$port", '-t', dirname(__DIR__, 2)], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes, null, ['PHP_CLI_SERVER_WORKERS' => '6', 'GOOGLE_TOKENINFO' => "http://127.0.0.1:$port/openbistro/tools/test-tokeninfo.php"] + getenv());
register_shutdown_function(function () use ($server, $log) {
    exec('pkill -P ' . (int)proc_get_status($server)['pid']); // its workers do not end with it
    proc_terminate($server);
    @unlink($log);
});
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $port); $i++) usleep(100000);

/** A browser: its cookies, its CSRF token and its language. */
final class Browser
{
    public array $cookies = [];
    public string $csrf = '';
    public int $status = 0;

    public function __construct(private int $port, public string $lang = 'en')
    {
    }

    public function call(string $r, ?array $body = null, array $query = [], array $headers = []): array
    {
        $c = curl_init("http://127.0.0.1:{$this->port}/openbistro/api/index.php?" . http_build_query(['r' => $r] + $query));
        $h = ['X-Lang: ' . $this->lang, 'X-CSRF-Token: ' . $this->csrf, ...$headers];
        if ($this->cookies) $h[] = 'Cookie: ' . implode('; ', array_map(fn($k, $v) => "$k=$v", array_keys($this->cookies), $this->cookies));
        if ($body !== null) $h[] = 'Content-Type: application/json';
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $h, CURLOPT_HEADERFUNCTION => function ($c, $line) {
            if (preg_match('/^Set-Cookie: ([^=]+)=([^;]*)/i', $line, $m)) {
                if ($m[2] === '' || $m[2] === 'deleted') unset($this->cookies[$m[1]]); else $this->cookies[$m[1]] = $m[2];
            }
            return strlen($line);
        }] + ($body !== null ? [CURLOPT_POSTFIELDS => json_encode((object)$body)] : []));
        $d = json_decode((string)curl_exec($c), true) ?? ['error' => 'not_json'];
        $this->status = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
        if (!empty($d['csrf'])) $this->csrf = $d['csrf'];
        if (!empty($d['device']['csrf'])) $this->csrf = $d['device']['csrf'];
        return $d;
    }
}

$n = $bad = 0;
function ok(string $what, bool $yes, $seen = null): void
{
    global $n, $bad;
    $n++;
    if ($yes) return;
    $bad++;
    echo "FAILED  $what", $seen !== null ? '  ' . json_encode($seen, JSON_UNESCAPED_UNICODE) : '', "\n";
}

function err(string $what, array $d, string $code): void
{
    ok($what, ($d['error'] ?? '') === $code, $d);
}

function mails(): string
{
    global $log;
    return (string)file_get_contents($log);
}

function sign_in(string $email, string $name, string $lang = 'en'): Browser
{
    global $port;
    $b = new Browser($port, $lang);
    $b->call('auth.code', ['email' => $email]);
    preg_match_all('/to ' . preg_quote($email, '/') . ': (\d{6}) /', mails(), $m);
    $d = $b->call('auth.verify', ['code' => end($m[1]) ?: '']);
    ok("$email signs in", !empty($d['ok']), $d);
    if (empty($d['user']['name'])) {
        err("$email without a name", $b->call('request.send', ['venue' => 'X']), 'name_required');
        err("$email must accept the terms", $b->call('auth.name', ['name' => $name]), 'terms_required');
        $d = $b->call('auth.name', ['name' => $name, 'acceptTerms' => true]);
        ok("$email has a name", ($d['user']['name'] ?? '') === $name, $d);
    }
    return $b;
}

// ---------------------------------------------------------------- accounts

$anon = new Browser($port);
ok('the tables are created at the first request', ($anon->call('auth.config')['installed'] ?? false) === true);
ok('nobody is signed in', $anon->call('auth.me')['user'] === null);
err('an email that is not one', $anon->call('auth.code', ['email' => 'nope']), 'email_invalid');
$anon->call('auth.code', ['email' => 'guess@example.com']);
for ($i = 0; $i < 4; $i++) err('a wrong code', $anon->call('auth.verify', ['code' => '000']), 'bad_code');
err('the fifth wrong code ends it', $anon->call('auth.verify', ['code' => '000']), 'code_expired');
err('and the code no longer works', $anon->call('auth.verify', ['code' => '000']), 'code_expired');
err('two codes in a row', $anon->call('auth.code', ['email' => 'guess@example.com']), 'code_wait');

$boss = sign_in('boss@example.com', 'Boss');
ok('the boss is master', $boss->call('auth.me')['user']['master'] === true);
$anna = sign_in('anna@example.com', 'Anna Rossi', 'it');
ok('the email of the code is in Italian', str_contains(mails(), 'è il tuo codice per OpenBistro'));
$csrf = $anna->csrf;
$anna->csrf = 'x';
err('a POST without its token', $anna->call('auth.lang', []), 'csrf');
$anna->csrf = $csrf;
err('a form of another site', $anna->call('auth.lang', null, [], ['Content-Type: text/plain']), 'bad_request');

// ---------------------------------------------------------------- by invitation

$trattoria = ['name' => 'Trattoria da Anna', 'kind' => 'restaurant', 'city' => 'Modena', 'website' => 'annarossi.example', 'phone' => '+39 059 123456', 'currency' => 'EUR', 'timezone' => 'Europe/Rome', 'lockMinutes' => 5];
err('a venue without permission', $anna->call('venue.create', $trattoria), 'create_off');
err('a request without a kind', $anna->call('request.send', ['venue' => 'Trattoria da Anna']), 'kind_required');
$d = $anna->call('request.send', ['venue' => 'Trattoria da Anna', 'kind' => 'restaurant', 'city' => 'Modena', 'message' => 'Venti coperti']);
ok('the request is waiting', ($d['request']['status'] ?? '') === 'pending', $d);
ok('the boss is told', str_contains(mails(), 'to boss@example.com: New request: Trattoria da Anna'));
err('only the boss sees the requests', $anna->call('admin.requests'), 'forbidden');
$x = $boss->call('admin.requests')['requests'][0];
ok('the request says who', $x['email'] === 'anna@example.com' && $x['message'] === 'Venti coperti', $x);
ok('accepted', $boss->call('admin.request.decide', ['id' => $x['id'], 'status' => 'approved'])['ok']);
err('not twice', $boss->call('admin.request.decide', ['id' => $x['id'], 'status' => 'rejected']), 'already_decided');
ok('Anna is told in Italian', str_contains(mails(), 'to anna@example.com: Puoi aprire il tuo locale'));
ok('Anna may open a venue', $anna->call('auth.me')['user']['canCreate'] === true);

$bruno = sign_in('bruno@example.com', 'Bruno');
$bruno->call('request.send', ['venue' => 'Pub', 'kind' => 'pub']);
$boss->call('admin.request.decide', ['id' => $boss->call('admin.requests')['requests'][0]['id'], 'status' => 'rejected', 'note' => 'Next month']);
err('a refused request waits a month', $bruno->call('request.send', ['venue' => 'Pub', 'kind' => 'pub']), 'request_wait');

// who may open a venue: the rule for everybody, and the exceptions for one account
$rule = fn(string $r) => $boss->call('admin.rule.save', ['rule' => $r]);
$opens = fn(Browser $who, string $o) => $boss->call('admin.user.save', ['id' => $who->call('auth.me')['user']['id'], 'opens' => $o]);
$may = function (Browser $b): string { $u = $b->call('auth.me')['user']; return ($u['canCreate'] ? 'opens' : 'no') . ($u['canAsk'] ? ' asks' : ''); };
$home = fn() => (string)file_get_contents("http://127.0.0.1:$port/openbistro/?lang=it");
ok('on approval, as long as nobody chooses', $boss->call('admin.overview')['rule'] === 'ask' && $may($anna) === 'opens' && $may($bruno) === 'no asks');
ok('the presentation says so', str_contains($home(), 'I locali si aprono su richiesta'));
err('only the boss chooses', $anna->call('admin.rule.save', ['rule' => 'all']), 'forbidden');
err('a rule that is not there', $rule('friends'), 'bad_request');
$dora = sign_in('dora@example.com', 'Dora');
$dora->call('request.send', ['venue' => 'Da Dora', 'kind' => 'bar']);
$waits = $boss->call('admin.requests')['requests'][0]['id'];
ok('everybody', $rule('all')['ok'] && $may($bruno) === 'opens' && $may($dora) === 'opens');
ok('and the presentation too', str_contains($home(), 'Chiunque può aprire un locale') && !str_contains($home(), 'su richiesta'));
ok('all but the boss are counted', $boss->call('admin.overview')['enabled'] === 3, $boss->call('admin.overview'));
$opens($bruno, 'no');
ok('but not who has been left out', $may($bruno) === 'no' && $boss->call('admin.user', null, ['id' => $bruno->call('auth.me')['user']['id']])['user']['opens'] === 'no');
err('who cannot open one', $bruno->call('venue.create', $trattoria), 'create_off');
err('nor ask for it', $bruno->call('request.send', ['venue' => 'Pub', 'kind' => 'pub']), 'requests_off');
$bar = $dora->call('venue.create', ['name' => 'Da Dora', 'kind' => 'bar'] + $trattoria)['id'];
ok('who had asked opens it and no longer waits', $bar > 0 && $dora->call('auth.me')['request']['status'] === 'approved' && $boss->call('admin.overview')['waiting'] === 0);
$rule('picked');
ok('only the accounts turned on', $may($anna) === 'opens' && $may($dora) === 'no' && $may($bruno) === 'no');
err('no requests either', $dora->call('request.send', ['venue' => 'Due', 'kind' => 'bar']), 'requests_off');
ok('one is turned on', $opens($dora, 'yes')['ok'] && $may($dora) === 'opens');
err('an exception that is not there', $opens($dora, 'maybe'), 'bad_request');
$rule('ask');
$opens($dora, 'rule');
$dora->call('request.send', ['venue' => 'Due', 'kind' => 'bar']);
$waits = $boss->call('admin.requests')['requests'][0]['id'];
$rule('none');
ok('nobody, only the boss', $may($anna) === 'no' && $may($dora) === 'no' && $may($boss) === 'opens' && $boss->call('admin.overview')['enabled'] === 0);
err('not even who was turned on', $anna->call('venue.create', $trattoria), 'create_off');
err('no request is accepted meanwhile', $boss->call('admin.request.decide', ['id' => $waits, 'status' => 'approved']), 'nobody_opens');
ok('but it can be declined', $boss->call('admin.request.decide', ['id' => $waits, 'status' => 'rejected'])['ok'] ?? false);
ok('the venues already open stay', $dora->call('venue', null, ['id' => $bar])['venue']['status'] === 'active');
ok('the presentation says it is closed', str_contains($home(), 'non si possono aprire nuovi locali'));
$rule('all');
$most = fn($n) => $boss->call('admin.rule.save', ['maxVenues' => $n]);
ok('twenty venues each, as long as nobody chooses', $boss->call('admin.overview')['maxVenues'] === 20 && $dora->call('auth.me')['user']['maxVenues'] === 20);
err('only the boss chooses how many', $anna->call('admin.rule.save', ['maxVenues' => 50]), 'forbidden');
foreach ([-1, 1001, '5', 2.5] as $wrong) err('a number of venues that cannot be: ' . json_encode($wrong), $most($wrong), 'bad_request');
err('nothing to change', $boss->call('admin.rule.save', []), 'bad_request');
$most(1);
ok('the rule stays when the number changes', $boss->call('admin.overview')['rule'] === 'all' && $dora->call('auth.me')['user']['maxVenues'] === 1);
err('one venue each: no second one', $dora->call('venue.create', ['name' => 'Due'] + $trattoria), 'too_many_venues');
ok('the boss has no limit', $boss->call('auth.me')['user']['maxVenues'] === 0);
$most(2);
$due = $dora->call('venue.create', ['name' => 'Due'] + $trattoria)['id'];
err('two each: no third one', $dora->call('venue.create', ['name' => 'Tre'] + $trattoria), 'too_many_venues');
$most(1);
ok('whoever has more keeps them', count($dora->call('auth.me')['venues']) === 2);
$most(0);
$tre = $dora->call('venue.create', ['name' => 'Tre'] + $trattoria)['id'];
ok('no limit', $due > 0 && $tre > 0 && $dora->call('auth.me')['user']['maxVenues'] === 0);
foreach ([$due => 'Due', $tre => 'Tre'] as $id => $name) $dora->call('venue.delete', ['id' => $id, 'name' => $name]);
$own = fn(Browser $who, $n) => $boss->call('admin.user.save', ['id' => $who->call('auth.me')['user']['id'], 'maxVenues' => $n]);
$page = fn(Browser $who) => $boss->call('admin.user', null, ['id' => $who->call('auth.me')['user']['id']]);
$most(1);
ok('an account follows everybody', $page($dora)['user']['ownLimit'] === null && $page($dora)['limit'] === 1);
ok('a limit of its own', $own($dora, 2)['ok'] && $dora->call('auth.me')['user']['maxVenues'] === 2 && $page($dora)['user']['ownLimit'] === 2 && $bruno->call('auth.me')['user']['maxVenues'] === 1);
$due = $dora->call('venue.create', ['name' => 'Due'] + $trattoria)['id'];
err('and it counts', $dora->call('venue.create', ['name' => 'Tre'] + $trattoria), 'too_many_venues');
foreach ([-1, 1001, '3', true] as $wrong) err('a limit that cannot be: ' . json_encode($wrong), $own($dora, $wrong), 'bad_request');
err('only the boss gives it', $anna->call('admin.user.save', ['id' => $dora->call('auth.me')['user']['id'], 'maxVenues' => 9]), 'forbidden');
$opens($dora, 'yes');
ok('it stays when something else is saved', $page($dora)['user']['ownLimit'] === 2);
$opens($dora, 'rule');
ok('no limit for one account only', $own($dora, 0)['ok'] && $dora->call('auth.me')['user']['maxVenues'] === 0 && ($tre = $dora->call('venue.create', ['name' => 'Tre'] + $trattoria)['id'] ?? 0) > 0);
ok('as everybody again', $own($dora, null)['ok'] && $dora->call('auth.me')['user']['maxVenues'] === 1 && $page($dora)['user']['ownLimit'] === null);
foreach ([$due => 'Due', $tre => 'Tre'] as $id => $name) $dora->call('venue.delete', ['id' => $id, 'name' => $name]);
$most(20);
$rule('ask');
$opens($bruno, 'rule');
ok('as before', $may($anna) === 'opens' && $may($bruno) === 'no asks');
ok('the rule is in the log', (int)$pdo->query("SELECT COUNT(*) FROM ob_admin_log WHERE action = 'rule.save' AND detail LIKE '%picked%'")->fetchColumn() === 1);
$dora->call('venue.delete', ['id' => $bar, 'name' => 'Da Dora']);
$pdo->exec("DELETE FROM ob_users WHERE email = 'dora@example.com'"); // the numbers further on are of the others
$pdo->exec("DELETE FROM ob_admin_log WHERE action = 'rule.save' OR action = 'user.save' OR detail LIKE '%\"id\":\"$waits\"%'");

// ---------------------------------------------------------------- venues

foreach ([['name' => ''], ['kind' => 'spaceship'], ['phone' => 'abc'], ['website' => 'not a site'], ['email' => 'x'], ['currency' => 'XXX'], ['timezone' => 'Mars/Base'], ['lockMinutes' => 3]] as $wrong) {
    $d = $anna->call('venue.create', $wrong + $trattoria);
    ok('refused: ' . json_encode($wrong), empty($d['ok']) && $anna->status === 422, $d);
}
$vid = $anna->call('venue.create', $trattoria)['id'];
$v = $anna->call('venue', null, ['id' => $vid])['venue'];
ok('the venue is there, Anna owns it', $v['name'] === 'Trattoria da Anna' && $v['role'] === 'owner' && $v['website'] === 'https://annarossi.example' && count($v['staff']) === 1, $v);
err('a venue does not exist for the others', $bruno->call('venue', null, ['id' => $vid]), 'not_found');
err('not even for the boss, from here', $boss->call('venue', null, ['id' => $vid]), 'not_found');
err('and cannot be changed', $bruno->call('venue.save', ['id' => $vid] + $trattoria), 'not_found');
ok('changed', $anna->call('venue.save', ['id' => $vid, 'name' => 'Da Anna'] + $trattoria)['venues'][0]['name'] === 'Da Anna');

// ---------------------------------------------------------------- staff

$member = fn(Browser $b, array $m) => $b->call('member.save', $m + ['venue' => $vid]);
err('a PIN too easy', $member($anna, ['name' => 'Marta', 'role' => 'waiter', 'pin' => '1234']), 'pin_easy');
err('all the same', $member($anna, ['name' => 'Marta', 'role' => 'waiter', 'pin' => '7777']), 'pin_easy');
err('too short', $member($anna, ['name' => 'Marta', 'role' => 'waiter', 'pin' => '12']), 'pin_invalid');
$marta = $member($anna, ['name' => 'Marta', 'role' => 'waiter', 'pin' => '2580'])['id'];
$luca = $member($anna, ['name' => 'Luca', 'role' => 'manager'])['id'];
err('an owner needs an account', $member($anna, ['name' => 'Zed', 'role' => 'owner']), 'owner_account');
err('nobody else adds people', $member($bruno, ['name' => 'Zed', 'role' => 'waiter']), 'not_found');
$json = json_encode($anna->call('venue', null, ['id' => $vid]));
ok('the PIN never leaves the server', !str_contains($json, '2580') && !str_contains($json, '$2y$') && !str_contains($json, 'hash'));

$link = $anna->call('member.invite', ['venue' => $vid, 'id' => $luca, 'email' => 'luca@example.com'])['link'];
ok('the invitation is sent', str_contains(mails(), 'to luca@example.com: Entra nello staff di Da Anna') && str_contains(mails(), $link));
$token = substr($link, -40);
$d = $anon->call('invite', null, ['token' => $token]);
ok('the link says what it is for', ($d['venue'] ?? '') === 'Da Anna' && $d['role'] === 'manager' && !isset($d['email']), $d);
$lucab = sign_in('luca@example.com', 'Luca Bianchi');
$d = $lucab->call('invite.accept', ['token' => $token]);
ok('Luca is in', ($d['venues'][0]['role'] ?? '') === 'manager', $d);
err('the link works once', $bruno->call('invite.accept', ['token' => $token]), 'invite_invalid');
err('a made-up link', $anon->call('invite', null, ['token' => str_repeat('a', 40)]), 'invite_invalid');
$old = substr($anna->call('member.invite', ['venue' => $vid, 'id' => $marta, 'email' => 'marta@example.com'])['link'], -40);
$anna->call('member.uninvite', ['venue' => $vid, 'id' => $marta]);
err('an invitation taken back', $anon->call('invite', null, ['token' => $old]), 'invite_invalid');

$carlo = $member($lucab, ['name' => 'Carlo', 'role' => 'kitchen', 'pin' => '4826'])['id'];
ok('a manager adds the kitchen', $carlo > 0);
err('but no other manager', $member($lucab, ['name' => 'Zed', 'role' => 'manager']), 'forbidden');
$aid = $v['me'];
err('nor touches the owner', $member($lucab, ['id' => $aid, 'name' => 'Anna', 'role' => 'waiter', 'active' => true]), 'forbidden');
err('nor deletes the venue', $lucab->call('venue.delete', ['id' => $vid, 'name' => 'Da Anna']), 'forbidden');
ok('Luca sets his own PIN', $lucab->call('member.me', ['venue' => $vid, 'name' => 'Luca', 'pin' => '9031'])['ok']);
err('the last owner stays an owner', $member($anna, ['id' => $aid, 'name' => 'Anna', 'role' => 'waiter', 'active' => true]), 'last_owner');
ok('and nothing has changed', $anna->call('auth.me')['venues'][0]['role'] === 'owner');
err('nor leaves', $anna->call('venue.leave', ['id' => $vid]), 'last_owner');
err('nor deletes the account', $anna->call('auth.delete', []), 'last_owner');
ok('and is told why', $anna->call('auth.blockers')['venues'] === ['Da Anna']);

// ---------------------------------------------------------------- shared devices

$d = $anna->call('device.create', ['venue' => $vid, 'name' => 'Till tablet']);
$did = $d['id'];
$code = $d['code'];
$tab = sign_in('temp@example.com', 'Temp');
err('a wrong code', $tab->call('device.pair', ['code' => 'AAAA2222']), 'pair_invalid');
ok('connected, also written with a dash', $tab->call('device.pair', ['code' => strtolower(substr($code, 0, 4)) . '-' . substr($code, 4)])['ok']);
$d = $tab->call('auth.me');
ok('it is a device now, the account is out', $d['user'] === null && $d['device']['venue']['name'] === 'Da Anna' && !isset($tab->cookies['openbistro_auth']), $d);
ok('it lists the staff, and who has a PIN', array_column($d['device']['staff'], 'hasPin', 'name') === ['Anna Rossi' => false, 'Carlo' => true, 'Luca' => true, 'Marta' => true], $d);
ok('and says no more of them', array_keys($d['device']['staff'][0]) === ['id', 'name', 'role', 'job', 'figure', 'hasPin', 'pinNeeded']);
$second = new Browser($port);
err('the code works once', $second->call('device.pair', ['code' => $code]), 'pair_invalid');
err('locked: nothing can be done', $tab->call('device.ping', []), 'csrf');
err('a wrong PIN', $tab->call('device.unlock', ['member' => $marta, 'pin' => '1111']), 'bad_pin');
$d = $tab->call('device.unlock', ['member' => $marta, 'pin' => '2580']);
ok('Marta unlocks it', $d['device']['member']['name'] === 'Marta' && $d['device']['staff'] === [], $d);
ok('still hers', $tab->call('auth.me')['device']['member']['name'] === 'Marta' && $tab->call('device.ping', [])['ok']);
err('a waiter does not disconnect it', $tab->call('device.leave', []), 'forbidden');
err('a device is no account', $tab->call('venue', null, ['id' => $vid]), 'unauthenticated');
$pdo->exec("UPDATE ob_devices SET used_at = '2020-01-01 00:00:00'");
ok('left alone, it locks', $tab->call('auth.me')['device']['member'] === null);
for ($i = 0; $i < 5; $i++) err('wrong again', $tab->call('device.unlock', ['member' => $carlo, 'pin' => '0000']), 'bad_pin');
err('five wrong PINs: wait', $tab->call('device.unlock', ['member' => $carlo, 'pin' => '4826']), 'pin_wait');
ok('the others can go on', $tab->call('device.unlock', ['member' => $marta, 'pin' => '2580'])['ok']);
$member($anna, ['id' => $marta, 'name' => 'Marta', 'role' => 'waiter', 'active' => false]);
ok('whoever is switched off is out at once', $tab->call('auth.me')['device']['member'] === null);
err('and cannot come back', $tab->call('device.unlock', ['member' => $marta, 'pin' => '2580']), 'not_found');
$other = $boss->call('venue.create', ['name' => 'Bar Boss', 'kind' => 'bar'] + $trattoria)['id'];
$spy = $boss->call('member.save', ['venue' => $other, 'name' => 'Spy', 'role' => 'manager', 'pin' => '8264'])['id'];
err('nobody of another venue', $tab->call('device.unlock', ['member' => $spy, 'pin' => '8264']), 'not_found');
err('nor its owner here', $boss->call('device.delete', ['venue' => $other, 'id' => $did]), 'not_found');
err('nor its people', $boss->call('member.delete', ['venue' => $other, 'id' => $carlo]), 'not_found');
// a PIN is a choice, unless the venue wants it
$dina = $member($anna, ['name' => 'Dina', 'role' => 'waiter'])['id'];
$mine = array_column($tab->call('auth.me')['device']['staff'], null, 'name');
ok('the owner needs a PIN here, Dina does not', $mine['Anna Rossi']['pinNeeded'] && !$mine['Dina']['pinNeeded']);
err('so the owner does not get in with a touch', $tab->call('device.unlock', ['member' => $mine['Anna Rossi']['id']]), 'pin_needed');
ok('Dina does', $tab->call('device.unlock', ['member' => $dina])['device']['member']['name'] === 'Dina' && $tab->call('device.ping', [])['ok']);
err('a PIN too easy for her', $tab->call('device.pin', ['pin' => '1234']), 'pin_easy');
ok('she sets her own, and goes on', $tab->call('device.pin', ['pin' => '5937'])['device']['member']['hasPin'] && $tab->call('device.ping', [])['ok']);
err('to change it, the one of now is needed', $tab->call('device.pin', ['pin' => '6048']), 'bad_pin');
ok('it is changed', $tab->call('device.pin', ['pin' => '6048', 'current' => '5937'])['ok']);
$tab->call('device.lock', []);
err('from now on her name asks for it', $tab->call('device.unlock', ['member' => $dina]), 'pin_asked');
err('the old one is gone', $tab->call('device.unlock', ['member' => $dina, 'pin' => '5937']), 'bad_pin');
$tab->call('device.unlock', ['member' => $dina, 'pin' => '6048']);
$rule = fn(string $x) => $anna->call('venue.save', ['id' => $vid, 'pinFor' => $x, 'name' => 'Da Anna'] + $trattoria);
ok('the venue wants a PIN from everybody', $rule('everybody')['ok'] && $anna->call('venue', null, ['id' => $vid])['venue']['pinFor'] === 'everybody');
err('she cannot remove hers', $tab->call('device.pin', ['pin' => '', 'current' => '6048']), 'pin_needed');
ok('nobody has to', $rule('nobody')['ok'] && $tab->call('device.pin', ['pin' => '', 'current' => '6048'])['device']['member']['hasPin'] === false);
ok('a rule that comes later locks who has none', $rule('everybody')['ok'] && $tab->call('auth.me')['device']['member'] === null);
err('and keeps them out', $tab->call('device.unlock', ['member' => $dina]), 'pin_needed');
err('not a rule', $rule('somebody'), 'bad_request');
ok('without a word on it, the rule stays', $anna->call('venue.save', ['id' => $vid, 'name' => 'Da Anna'] + $trattoria)['ok'] && $anna->call('venue', null, ['id' => $vid])['venue']['pinFor'] === 'everybody');
$rule('managers');
err('a waiter does not choose it', $tab->call('venue.save', ['id' => $vid, 'pinFor' => 'nobody'] + $trattoria), 'unauthenticated');
$anna->call('member.delete', ['venue' => $vid, 'id' => $dina]);
$tab->call('device.unlock', ['member' => $luca, 'pin' => '9031']);
ok('a manager disconnects it', $tab->call('device.leave', [])['ok'] && $tab->call('auth.me')['user'] === null && !isset($tab->call('auth.me')['device']));
$d = $anna->call('device.create', ['venue' => $vid, 'name' => 'Kitchen']);
$pdo->exec("UPDATE ob_devices SET pair_expires = '2020-01-01 00:00:00'");
err('an old code', $second->call('device.pair', ['code' => $d['code']]), 'pair_invalid');
$code = $anna->call('device.code', ['venue' => $vid, 'id' => $d['id']])['code'];
ok('a new code', $second->call('device.pair', ['code' => $code])['ok']);
$anna->call('device.delete', ['venue' => $vid, 'id' => $d['id']]);
ok('a removed device is nobody', !isset($second->call('auth.me')['device']));

// ---------------------------------------------------------------- the areas and the jobs

ok('a bartender', ($barId = $member($anna, ['name' => 'Bea', 'role' => 'bar', 'job' => 'bartender', 'pin' => '7788'])['id'] ?? 0) > 0);
$jobOf = fn(int $id) => array_values(array_filter($anna->call('venue', null, ['id' => $vid])['venue']['staff'], fn($m) => $m['id'] === $id))[0]['job'];
ok('with the job', $jobOf($barId) === 'bartender');
$member($anna, ['id' => $barId, 'name' => 'Bea', 'role' => 'kitchen', 'job' => 'bartender', 'active' => true]);
ok('a job of another area is dropped', $jobOf($barId) === '');
$member($anna, ['id' => $barId, 'name' => 'Bea', 'role' => 'kitchen', 'job' => 'Grill', 'active' => true]);
ok('a job in their own words', $jobOf($barId) === 'Grill');
$member($anna, ['id' => $barId, 'name' => 'Bea', 'role' => 'kitchen', 'active' => true]);
ok('it stays when it is not said again', $jobOf($barId) === 'Grill');
// ---- the figures of the venue
$fig = ['venue' => $vid, 'name' => 'Sommelier', 'description' => 'Wines and pairings', 'icon' => 'wine', 'color' => '#8E2F4F', 'role' => 'waiter'];
$who = fn(int $id) => array_values(array_filter($anna->call('venue', null, ['id' => $vid])['venue']['staff'], fn($m) => $m['id'] === $id))[0];
ok('a figure of its own', ($figId = $anna->call('figure.save', $fig)['id'] ?? 0) > 0);
ok('it is in the venue', $anna->call('venue', null, ['id' => $vid])['venue']['figures'] === [['id' => $figId, 'name' => 'Sommelier', 'description' => 'Wines and pairings', 'icon' => 'wine', 'color' => '#8e2f4f', 'role' => 'waiter']]);
err('not twice', $anna->call('figure.save', ['name' => 'sommelier'] + $fig), 'figure_twice');
err('it needs a name', $anna->call('figure.save', ['name' => ' '] + $fig), 'figure_name_required');
err('a known icon', $anna->call('figure.save', ['name' => 'Rider', 'icon' => 'skull'] + $fig), 'bad_request');
err('a colour', $anna->call('figure.save', ['name' => 'Rider', 'color' => 'red'] + $fig), 'bad_request');
err('a manager makes no managers', $lucab->call('figure.save', ['name' => 'Director', 'role' => 'manager'] + $fig), 'forbidden');
err('never an owner by another name', $anna->call('figure.save', ['name' => 'Boss', 'role' => 'owner'] + $fig), 'bad_request');
$member($anna, ['id' => $barId, 'name' => 'Bea', 'role' => 'kitchen', 'figure' => $figId, 'job' => 'Grill', 'active' => true]);
$x = $who($barId);
ok('who has it takes its role', $x['role'] === 'waiter' && $x['figure']['name'] === 'Sommelier' && $x['job'] === '');
$member($anna, ['id' => $barId, 'name' => 'Bea B.', 'role' => 'waiter', 'active' => true]);
ok('it stays when it is not said again', $who($barId)['figure']['id'] === $figId);
$anna->call('figure.save', ['id' => $figId, 'role' => 'bar'] + $fig);
ok('the figure moves, and they follow it', $who($barId)['role'] === 'bar');
err('not the figure of another venue', $member($anna, ['id' => $barId, 'name' => 'Bea', 'role' => 'bar', 'figure' => 999999, 'active' => true]), 'not_found');
$anna->call('figure.delete', ['venue' => $vid, 'id' => $figId]);
ok('without the figure they keep the role', $who($barId)['figure'] === null && $who($barId)['role'] === 'bar');
$figId = $anna->call('figure.save', $fig)['id'];
$member($anna, ['id' => $barId, 'name' => 'Bea', 'role' => 'cashier', 'figure' => 0, 'active' => true]);
ok('or go back to a plain role', $who($barId)['figure'] === null && $who($barId)['role'] === 'cashier');
$anna->call('figure.delete', ['venue' => $vid, 'id' => $figId]);
$anna->call('member.delete', ['venue' => $vid, 'id' => $barId]);

// ---------------------------------------------------------------- the menu

$on = ['venue' => $vid];
$page = fn(string $path, string $l = 'en') => (function () use ($path, $l) {
    global $port;
    $c = curl_init("http://127.0.0.1:$port/openbistro/$path");
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ["Accept-Language: $l"]]);
    $html = (string)curl_exec($c);
    return [curl_getinfo($c, CURLINFO_RESPONSE_CODE), $html];
})();
$cat = ['name' => 'Pizze', 'station' => 'kitchen', 'course' => 2, 'public' => true];
err('a category needs a name', $anna->call('category.save', ['name' => ''] + $cat + $on), 'category_name_required');
$pizze = $anna->call('category.save', $cat + $on)['id'];
$drinks = $anna->call('category.save', ['name' => 'Bevande', 'station' => 'bar', 'course' => 1, 'name2' => 'Drinks'] + $cat + $on)['id'];
$dish = ['category' => $pizze, 'name' => 'Margherita', 'description' => 'Pomodoro, mozzarella', 'price' => 750, 'allergens' => ['milk', 'gluten', 'nonsense'], 'tags' => ['vegetarian'], 'public' => true, 'active' => true,
    'options' => [['name' => 'Formato', 'required' => true, 'choices' => [['name' => 'Media', 'price' => 0], ['name' => 'Maxi', 'price' => 300]]], ['name' => 'Aggiunte', 'many' => true, 'choices' => [['name' => 'Bufala', 'price' => 200], ['name' => 'Basilico', 'price' => 0]]]]];
err('a price must be a number', $anna->call('item.save', ['price' => '7,50'] + $dish + $on), 'price_invalid');
err('nor negative', $anna->call('item.save', ['price' => -1] + $dish + $on), 'price_invalid');
err('a dish needs its category', $anna->call('item.save', ['category' => 9999] + $dish + $on), 'category_required');
err('a group without choices', $anna->call('item.save', ['options' => [['name' => 'X', 'choices' => []]]] + $dish + $on), 'option_empty');
$marg = $anna->call('item.save', $dish + $on)['id'];
$cola = $anna->call('item.save', ['category' => $drinks, 'name' => 'Cola <b>', 'price' => 300, 'options' => [], 'allergens' => [], 'allergensOk' => false, 'tags' => []] + $dish + $on)['id'];
$secret = $anna->call('item.save', ['name' => 'Fuori menu', 'public' => false] + $dish + $on)['id'];
$m = $anna->call('menu', null, $on);
ok('the menu', count($m['categories']) === 2 && count($m['items']) === 3 && $m['items'][0]['allergens'] === ['gluten', 'milk'] && $m['items'][0]['options'][0]['required'] === true && $m['items'][0]['options'][1]['many'] === true, $m);
ok('nothing changed since', $anna->call('menu', null, $on + ['rev' => $m['rev']]) === ['ok' => true, 'same' => true]);
err('others cannot read it', $bruno->call('menu', null, $on), 'not_found');
ok('Luca, a manager, edits it', $lucab->call('category.save', ['id' => $drinks, 'name' => 'Da bere', 'station' => 'bar', 'course' => 1, 'name2' => 'Drinks'] + $cat + $on)['ok']);
$anna->call('menu.sort', $on + ['categories' => [$drinks, $pizze]]);
ok('sorted', $anna->call('menu', null, $on)['categories'][0]['id'] === $drinks);

$web = ['slug' => 'Da Anna!', 'public' => true, 'index' => true, 'about' => 'Cucina di casa', 'lang' => 'it', 'lang2' => 'en', 'soldOutHide' => false] + $on;
ok('no public page before', $page('m/da-anna')[0] === 404);
ok('the menu goes online', str_ends_with($anna->call('menu.settings', $web)['page']['url'], '/openbistro/m/da-anna'));
[$code, $html] = $page('m/da-anna', 'it');
ok('anybody can read it', $code === 200 && str_contains($html, 'Margherita') && str_contains($html, "7,50\u{A0}€") && str_contains($html, 'glutine, latte') && str_contains($html, 'chiedi allo staff'), $code);
ok('without what is for the staff only', !str_contains($html, 'Fuori menu'));
ok('names are escaped', str_contains($html, 'Cola &lt;b&gt;') && !str_contains($html, 'Cola <b>'));
ok('in the second language', str_contains($page('m/da-anna?lang=en')[1], '>Drinks<') && str_contains($page('m/da-anna?lang=en')[1], '€7.50'));
ok('data for search engines', preg_match('#<script type="application/ld\+json">(.+?)</script>#', $html, $j) && json_decode($j[1], true)['hasMenu']['hasMenuSection'][1]['hasMenuItem'][0]['offers']['price'] === '7.50');
ok('it is in the sitemap', str_contains($page('m/sitemap.php')[1], '/m/da-anna<'));
ok('sold out for today, in grey', $anna->call('item.stock', $on + ['id' => $marg, 'soldOut' => 'today', 'hide' => false])['item']['soldOut'] === 'today' && str_contains($page('m/da-anna', 'it')[1], 'Esaurito per oggi'));
$anna->call('item.stock', $on + ['id' => $marg, 'soldOut' => 'today', 'hide' => true]);
ok('or hidden', !str_contains($page('m/da-anna', 'it')[1], 'Margherita'));
$pdo->exec("UPDATE ob_items SET soldout_until = '2020-01-01' WHERE id = $marg");
ok('it comes back by itself', str_contains($page('m/da-anna', 'it')[1], 'Margherita'));
$anna->call('item.stock', $on + ['id' => $marg, 'soldOut' => null]);

$im = imagecreatetruecolor(1800, 900);
ob_start();
imagejpeg($im);
$jpg = 'data:image/jpeg;base64,' . base64_encode((string)ob_get_clean());
$shot = $anna->call('item.image', $on + ['id' => $marg, 'image' => $jpg])['image'] ?? '';
$file = dirname(__DIR__) . '/' . $shot;
ok('a photo, made smaller', is_file($file) && getimagesize($file)[0] === 1200, $shot);
err('not a photo', $anna->call('item.image', $on + ['id' => $marg, 'image' => 'data:image/png;base64,' . base64_encode('<?php echo 1;')]), 'image_invalid');
ok('taken away', $anna->call('item.image', $on + ['id' => $marg, 'image' => ''])['image'] === null && !is_file($file));
$off = ['public' => false] + $web;
$anna->call('menu.settings', $off);
ok('offline again', $page('m/da-anna')[0] === 404);
$anna->call('menu.settings', $web);

// ---------------------------------------------------------------- the rooms and the tables

$room = $anna->call('room.save', $on + ['name' => 'Sala', 'w' => 24, 'h' => 16])['id'];
$tb = fn(string $n, int $x, array $more = []) => $more + ['name' => $n, 'places' => 4, 'chairs' => 4, 'shape' => 'square', 'x' => $x, 'y' => 2, 'w' => 4, 'h' => 4, 'angle' => 0];
err('two tables with one name', $anna->call('room.layout', $on + ['id' => $room, 'tables' => [$tb('1', 1), $tb('1', 8)]]), 'table_name_twice');
err('a table outside the room', $anna->call('room.layout', $on + ['id' => $room, 'tables' => [$tb('1', 22)]]), 'bad_request');
$rooms = $anna->call('room.layout', $on + ['id' => $room, 'tables' => [$tb('1', 1), $tb('2', 8, ['shape' => 'round', 'chairs' => 6, 'places' => 5]), $tb('3', 14)]])['rooms'];
ok('three tables', count($rooms[0]['tables']) === 3 && $rooms[0]['tables'][1]['shape'] === 'round' && $rooms[0]['tables'][1]['chairs'] === 6 && $rooms[0]['tables'][1]['places'] === 5, $rooms);
[$t1, $t2, $t3] = array_column($rooms[0]['tables'], 'id');
err('the kitchen does not move tables', $lucab->call('room.save', ['venue' => $other, 'name' => 'X', 'w' => 24, 'h' => 16]), 'not_found');
ok('the cover charge and the service', $anna->call('bill.settings', $on + ['cover' => 200, 'service' => 10])['ok']);
ok('the printed bill begins with address and phone', ($slip = $anna->call('venue', null, ['id' => $on['venue']])['venue']['slip'])['show'] === ['address', 'phone'] && $slip['vat'] === '', $slip);
$slip = $anna->call('slip.save', $on + ['company' => ' Rossi <b> S.r.l. ', 'vat' => '01234567890', 'more' => "C.F. RSSNNA80A01F257X\r\n\n  Tel. 2 \na\nb\nc\nd\ne\nf\ng", 'foot' => 'Grazie!', 'mail' => str_repeat('è', 300), 'show' => ['website', 'phone', 'x', ['y']]])['slip'];
ok('or what the venue writes, eight lines at most', $slip === ['company' => 'Rossi <b> S.r.l.', 'vat' => '01234567890', 'more' => "C.F. RSSNNA80A01F257X\nTel. 2\na\nb\nc\nd\ne\nf", 'foot' => 'Grazie!', 'mail' => str_repeat('è', 300), 'show' => ['phone', 'website']], $slip);
err('strangers do not write it', $bruno->call('slip.save', $on), 'not_found');

// ---------------------------------------------------------------- the orders, from a shared device

$member($anna, ['id' => $marta, 'name' => 'Marta', 'role' => 'waiter', 'active' => true, 'pin' => '2580']);
$sofia = $member($anna, ['name' => 'Sofia', 'role' => 'cashier', 'pin' => '3691'])['id'];
$pdo->exec("DELETE FROM ob_attempts WHERE kind = 'pin'");
$connect = function (int $who, string $pin) use ($anna, $vid, $port): Browser {
    $b = new Browser($port);
    $b->call('device.pair', ['code' => $anna->call('device.create', ['venue' => $vid, 'name' => 'Tablet'])['code']]);
    $b->call('auth.me');
    ok('unlocked', $b->call('device.unlock', ['member' => $who, 'pin' => $pin])['ok'] ?? false);
    return $b;
};
$w = $connect($marta, '2580');
$k = $connect($carlo, '4826');
$c = $connect($sofia, '3691');
ok('what each one may do', $w->call('auth.me')['device']['venue']['can'] === ['menu.stock', 'orders', 'kitchen', 'bill', 'bookings', 'shifts'] && $k->call('auth.me')['device']['venue']['can'] === ['menu.stock', 'kitchen', 'shifts']);
err('the kitchen takes no orders', $k->call('order.open', $on + ['table' => $t1]), 'forbidden');
err('nor edits the menu', $k->call('item.save', $dish + $on), 'unauthenticated');
err('another venue is not here', $w->call('floor', null, ['venue' => $other]), 'not_found');
ok('the kitchen says what has run out', $k->call('item.stock', $on + ['id' => $cola, 'soldOut' => 'today'])['item']['soldOut'] === 'today');
ok('the colours of the tables', $anna->call('floor.look', $on + ['colors' => ['taken' => '#112233', 'free' => '#EEEEEE']])['ok']);
ok('are for everybody', $w->call('floor', null, $on)['colors'] === ['taken' => '#112233', 'free' => '#eeeeee']);
err('only colours', $anna->call('floor.look', $on + ['colors' => ['taken' => 'red']]), 'color_invalid');
err('only of these states', $anna->call('floor.look', $on + ['colors' => ['x' => '#112233']]), 'color_invalid');
err('waiters do not change them', $w->call('floor.look', $on + ['colors' => null]), 'unauthenticated');
$anna->call('floor.look', $on + ['colors' => null]);
ok('chairs and tables drawn in another way', $anna->call('floor.look', $on + ['look' => ['chairs' => 'arc', 'tops' => 'thin']])['ok'] && $w->call('floor', null, $on)['look'] === ['chairs' => 'arc']);
err('only in the ways there are', $anna->call('floor.look', $on + ['look' => ['chairs' => 'x']]), 'bad_request');
$anna->call('floor.look', $on + ['colors' => null, 'look' => null]);
ok('and back to the original', $w->call('floor', null, $on)['colors'] === null);
$rev = $w->call('floor', null, $on)['rev'];
ok('the plan is still the same', $w->call('floor', null, $on + ['rev' => $rev])['same'] ?? false);
$o = $w->call('order.open', $on + ['table' => $t1, 'people' => 3])['order'];
ok('a table is taken', $o['tableName'] === '1' && $o['people'] === 3 && $o['number'] === 1 && $o['code'] === '00-01' && $o['openedBy'] === 'Marta' && $o['totals']['total'] === 600, $o);
ok('the plan has changed', !isset($w->call('floor', null, $on + ['rev' => $rev])['same']));
ok('taken twice, it is the same order', $c->call('order.open', $on + ['table' => $t1, 'people' => 9])['order']['id'] === $o['id']);
$oid = $o['id'];
$send = fn(Browser $b, array $lines, bool $hold = false) => $b->call('order.send', ['venue' => $vid, 'id' => $oid, 'lines' => $lines, 'hold' => $hold]);
err('sold out', $send($w, [['item' => $cola, 'qty' => 1]]), 'item_sold_out');
$k->call('item.stock', $on + ['id' => $cola, 'soldOut' => null]);
err('a size is needed', $send($w, [['item' => $marg, 'qty' => 1]]), 'option_missing');
err('a choice that is not there', $send($w, [['item' => $marg, 'qty' => 1, 'options' => [['Formato', 'Gigante']]]]), 'item_gone');
err('nothing', $send($w, []), 'nothing_to_send');
$o = $send($w, [['item' => $marg, 'qty' => 2, 'options' => [['Formato', 'Maxi'], ['Aggiunte', 'Bufala']], 'note' => 'ben cotta', 'person' => 1, 'price' => 1], ['item' => $cola, 'qty' => 3]], true)['order'];
$pz = array_values(array_filter($o['lines'], fn($l) => $l['name'] === 'Margherita'))[0];
$dr = array_values(array_filter($o['lines'], fn($l) => $l['name'] !== 'Margherita'))[0];
ok('the price is the one of the menu, with what was added', $pz['price'] === 1250 && $pz['note'] === 'ben cotta' && $dr['price'] === 300, $o);
ok('the pizzas wait for their course', $pz['status'] === 'held' && $dr['status'] === 'sent' && $pz['course'] === 2 && $dr['station'] === 'bar');
ok('the total: 25 + 9 + covers 6 + service 3.40', $o['totals'] === ['dishes' => 3400, 'covers' => 600, 'fees' => 0, 'service' => 340, 'discount' => 0, 'total' => 4340, 'paid' => 0, 'rest' => 4340], $o['totals']);
$anna->call('item.save', ['id' => $marg, 'price' => 9900] + $dish + $on);
ok('a new price does not touch what was ordered', $w->call('order', null, $on + ['id' => $oid])['order']['totals']['total'] === 4340);
$anna->call('item.save', ['id' => $marg] + $dish + $on);

$see = $k->call('kitchen', null, $on)['orders'];
ok('the kitchen sees it', count($see) === 1 && $see[0]['tableName'] === '1' && count($see[0]['lines']) === 2 && $see[0]['lines'][0]['station'] === 'bar', $see);
err('the till is not the kitchen', $c->call('line.status', $on + ['ids' => [$dr['id']], 'status' => 'ready']), 'forbidden');
$w->call('order.course', $on + ['id' => $oid, 'course' => 2]);
$k->call('line.status', $on + ['ids' => [$pz['id']], 'status' => 'ready']);
ok('ready', $w->call('floor', null, $on)['orders'][0]['count']['ready'] === 2);
err('what is cooked is not taken off by the waiter', $w->call('line.cancel', $on + ['id' => $pz['id']]), 'line_done');
$w->call('line.status', $on + ['ids' => [$pz['id']], 'status' => 'served']);
ok('served', $w->call('order', null, $on + ['id' => $oid])['order']['lines'][1]['status'] === 'served');
$k->call('line.status', $on + ['ids' => [$pz['id']], 'status' => 'ready']);
ok('one step back', $w->call('order', null, $on + ['id' => $oid])['order']['lines'][1]['status'] === 'ready');
$d = $w->call('line.save', $on + ['id' => $dr['id'], 'qty' => 2, 'note' => 'senza ghiaccio', 'person' => 2, 'course' => 1])['order'];
ok('one less, for the second person', $d['totals']['dishes'] === 3100 && $d['lines'][0]['person'] === 2, $d);
$extra = $send($w, [['item' => $cola, 'qty' => 1]])['order'];
$last = end($extra['lines'])['id'];
foreach ($extra['lines'] as $l) if ($l['name'] !== 'Margherita' && $l['id'] !== $dr['id']) $last = $l['id'];
$w->call('line.cancel', $on + ['id' => $last, 'reason' => 'sbaglio']);
ok('cancelled, the kitchen still sees it for a while', count(array_filter($k->call('kitchen', null, $on)['orders'][0]['lines'], fn($l) => $l['status'] === 'cancelled')) === 1);

// moving and joining tables
$o2 = $w->call('order.open', $on + ['table' => $t2, 'people' => 2])['order']['id'];
err('the other table is taken', $w->call('order.move', $on + ['id' => $o2, 'table' => $t1]), 'table_busy');
ok('to a free one', $w->call('order.move', $on + ['id' => $o2, 'table' => $t3])['order']['tableName'] === '3');
err('a table with people is not removed', $anna->call('room.layout', $on + ['id' => $room, 'tables' => [['id' => $t1] + $tb('1', 1)]]), 'table_busy');
$w->call('order.send', $on + ['id' => $o2, 'lines' => [['item' => $cola, 'qty' => 1, 'person' => 1]]]);
$joined = $w->call('order.move', $on + ['id' => $o2, 'table' => $t1, 'merge' => true])['order'];
ok('or together', $joined['id'] === $oid && $joined['people'] === 5 && array_column(array_filter($joined['lines'], fn($l) => $l['person'] === 4), 'qty') === [1], $joined);
$take = $w->call('order.open', $on + ['name' => 'Rossi', 'phone' => '333', 'due' => '20:30'])['order'];
ok('a takeaway has no cover charge', $take['kind'] === 'takeaway' && $take['totals']['total'] === 0 && $take['due'] !== null && $take['number'] === 3, $take);
ok('an empty one is cancelled', $w->call('order.cancel', $on + ['id' => $take['id']])['ok']);

// the numbers, 00-01 to 99-99 and again, and the public screen that shows them
(function () use ($anna, $w, $k, $c, $on, $vid, $pdo, $port, $marg, $cola, $take): void {
    $away = function (string $name = '') use ($w, $on): array { return $w->call('order.open', $on + ['name' => $name])['order']; };
    $pdo->exec("UPDATE ob_orders SET opened_at = opened_at - INTERVAL 2 DAY WHERE id = {$take['id']}");
    ok('the numbers go on from one day to the next', ($a = $away())['code'] === '00-04', $a);
    $pdo->exec("UPDATE ob_venues SET last_number = 98 WHERE id = $vid");
    ok('00-99, then 01-00, then 01-01', [($b = $away())['code'], ($e = $away())['code'], ($f = $away())['code']] === ['00-99', '01-00', '01-01']);
    foreach ([$a, $b, $e, $f] as $x) $w->call('order.cancel', $on + ['id' => $x['id']]);
    $pdo->exec("UPDATE ob_venues SET last_number = 9998 WHERE id = $vid");
    $last = $away('Verdi');
    $first = $away();
    ok('after 99-99 it begins again, and does not take a number still in use', $last['code'] === '99-99' && $last['number'] === 9999 && $first['code'] === '00-02', [$last['code'], $first['code']]);
    // other shapes: what is open keeps its number as it was written, and nobody gets it again
    $was = $pdo->query("SELECT * FROM ob_venues WHERE id = $vid")->fetch(PDO::FETCH_ASSOC);
    $venue = ['id' => $vid, 'name' => $was['name'], 'kind' => $was['kind'], 'address' => $was['address'], 'city' => $was['city'], 'phone' => $was['phone'], 'email' => $was['email'], 'website' => $was['website'], 'currency' => $was['currency'], 'timezone' => $was['timezone'], 'lockMinutes' => (int)$was['lock_minutes']];
    err('a shape that is not one', $anna->call('venue.save', $venue + ['numberShape' => '9']), 'bad_request');
    $made = [];
    foreach ([['4', 9998, '9999', '0004'], ['5', 9999, '10000', '10001'], ['5', 99998, '99999', '00005'], ['3-3', 99999, '100-000', '100-001'], ['3-3', 999998, '999-999', '000-006'], ['2-2-2', 27, '00-00-28', '00-00-29'], ['2-2', 123456, '00-07', '00-08']] as [$shape, $from, $a, $b]) {
        $anna->call('venue.save', $venue + ['numberShape' => $shape]);
        if ($shape === '4') foreach (['99-99', '00-02'] as $i => $x) ok("the one that is open is still $x", $w->call('order', null, $on + ['id' => [$last, $first][$i]['id']])['order']['code'] === $x);
        $pdo->exec("UPDATE ob_venues SET last_number = $from WHERE id = $vid");
        $two = [$away(), $away()];
        array_push($made, ...$two);
        if ($shape === '4') { ok('9999 is taken: from 9998 it goes on to the first free one', array_column($two, 'number') === [3, 4] && $two[0]['code'] === '0003', array_column($two, 'code')); continue; }
        ok("numbers written $shape", array_column($two, 'code') === [$a, $b], array_column($two, 'code'));
    }
    ok('no number is on two open orders', count(array_unique($n = array_column($w->call('floor', null, $on)['orders'], 'number'))) === count($n), $n);
    // a closed bill that is opened again when its number has gone to somebody else
    $pdo->exec("UPDATE ob_orders SET status = 'closed', closed_at = UTC_TIMESTAMP(), total = 0 WHERE id = {$made[0]['id']}");
    $pdo->exec("UPDATE ob_venues SET last_number = 2 WHERE id = $vid");
    ok('a number that nobody has any more can come back', ($again = $away())['number'] === 3 && $again['code'] === '00-03', $again['code']);
    $back = $c->call('bill.reopen', $on + ['id' => $made[0]['id']])['order'];
    ok('and who had it before gets a new one, if the bill is opened again', $back['number'] === 9 && $back['code'] === '00-09', $back['code']);
    foreach ([...$made, $again] as $x) $w->call('order.cancel', $on + ['id' => $x['id']]);
    $screenCode = 'abcdefgh';
    $screen = function (array $more = []) use ($port, &$screenCode): array { return (new Browser($port))->call('screen', null, ['code' => $screenCode] + $more); };
    err('no screen until it is turned on', $screen(), 'not_found');
    err('a waiter does not turn it on', $w->call('screen.settings', $on + ['on' => true]), 'unauthenticated');
    $s = $anna->call('screen.settings', $on + ['on' => true, 'tables' => false])['screen'];
    $screenCode = basename($s['url']);
    ok('a short address', $s['on'] && !$s['tables'] && preg_match('/^[a-z2-9]{8}$/', $screenCode) === 1, $s);
    ok('the app knows it', $w->call('floor', null, $on)['screen'] === $s['url']);
    ok('nobody is waiting: the orders of the tables are not there', array_slice($screen(), 2) === ['preparing' => [], 'ready' => []], $screen());
    $two = [];
    foreach ([$last, $first] as $x) $two[] = $w->call('order.send', $on + ['id' => $x['id'], 'lines' => [['item' => $marg, 'qty' => 1, 'options' => [['Formato', 'Media']]], ['item' => $cola, 'qty' => 1]], 'hold' => true])['order'];
    ok('a takeaway leaves all together, whatever the courses', array_unique(array_column($two[0]['lines'], 'status')) === ['sent'] && count(array_unique(array_column($two[0]['lines'], 'course'))) === 2, $two[0]);
    $seen = $screen();
    ok('sent, they are being prepared, the first one first', $seen['preparing'] === ['99-99', '00-02'] && $seen['ready'] === [], $seen);
    ok('only numbers', !str_contains(json_encode($seen), 'Verdi') && array_keys($seen) === ['ok', 'rev', 'preparing', 'ready'], $seen);
    ok('nothing new', $screen(['rev' => $seen['rev']])['same'] ?? false);
    $k->call('line.status', $on + ['ids' => [$two[1]['lines'][0]['id']], 'status' => 'ready']);
    ok('not until everything is ready', $screen()['ready'] === []);
    $k->call('line.status', $on + ['ids' => [$two[1]['lines'][1]['id']], 'status' => 'ready']);
    ok('ready', $screen()['ready'] === ['00-02'] && $screen()['preparing'] === ['99-99']);
    $k->call('line.status', $on + ['ids' => array_column($two[1]['lines'], 'id'), 'status' => 'served']);
    ok('handed over', $screen()['ready'] === [] && $screen()['preparing'] === ['99-99']);
    $anna->call('screen.settings', $on + ['on' => true, 'tables' => true]);
    ok('also the tables, when the venue wants them', count(array_merge($screen()['preparing'], $screen()['ready'])) === 2, $screen());
    $page = function (string $path) use ($port): array {
        $c = curl_init("http://127.0.0.1:$port/openbistro/$path");
        curl_setopt($c, CURLOPT_RETURNTRANSFER, true);
        return [(string)curl_exec($c), curl_getinfo($c, CURLINFO_RESPONSE_CODE)];
    };
    [$html, $code] = $page("screen/$screenCode");
    ok('the page arrives with the numbers', $code === 200 && str_contains($html, '<li>99-99</li>') && str_contains($html, 'noindex') && !str_contains($html, 'Verdi'), $code);
    $anna->call('screen.settings', $on + ['on' => false, 'tables' => false]);
    err('turned off', $screen(), 'not_found');
    ok('its page too', $page("screen/$screenCode")[1] === 404);
    ok('back on, the address is the same', basename($anna->call('screen.settings', $on + ['on' => true])['screen']['url']) === $screenCode);
    $anna->call('screen.settings', $on + ['on' => false]);
    foreach ($two as $x) { foreach ($x['lines'] as $l) { $c->call('line.cancel', $on + ['id' => $l['id']]); $pdo->exec("UPDATE ob_order_lines SET status = 'cancelled' WHERE id = {$l['id']}"); } $w->call('order.cancel', $on + ['id' => $x['id']]); }
    $pdo->exec('DELETE FROM ob_order_lines WHERE order_id IN (' . implode(',', array_column($two, 'id')) . ')');
    $pdo->exec('DELETE FROM ob_orders WHERE id IN (' . implode(',', array_column($two, 'id')) . ')');
    $pdo->exec("UPDATE ob_venues SET last_number = 3 WHERE id = $vid");
})();
err('not one with dishes', $w->call('order.cancel', $on + ['id' => $oid]), 'order_not_empty');

// ---------------------------------------------------------------- the bill

$bill = fn() => $c->call('bill', null, $on + ['id' => $oid]);
$pay = fn(array $p) => $c->call('bill.pay', $p + ['venue' => $vid, 'id' => $oid, 'method' => 'cash']);
$b0 = $bill();
$total = $b0['order']['totals']['total']; // dishes 34.00 (2 pizzas, 3 colas), 5 covers 10.00, service 3.40
ok('the bill', $total === 4740 && array_sum(array_column($b0['persons'], 'amount')) === $total && count($b0['persons']) === 5, $b0);
ok('the first person pays the pizzas, the service and their cover', $b0['persons'][0]['amount'] === 2950 && $b0['persons'][2]['amount'] === 200, $b0['persons']);
err('a waiter gives no discounts', $w->call('bill.discount', $on + ['id' => $oid, 'kind' => 'percent', 'value' => 10]), 'forbidden');
err('nor more than all', $c->call('bill.discount', $on + ['id' => $oid, 'kind' => 'percent', 'value' => 120]), 'discount_invalid');
ok('ten percent less', $c->call('bill.discount', $on + ['id' => $oid, 'kind' => 'percent', 'value' => 10, 'reason' => 'amici'])['order']['totals']['total'] === 4266);
$p = $bill()['persons'];
ok('the parts still add up', array_sum(array_column($p, 'amount')) === 4266, $p);
err('the bill has changed under your eyes', $pay(['kind' => 'full', 'expect' => 1]), 'bill_changed');
ok('the first person pays', ($d = $pay(['kind' => 'person', 'persons' => [1]]))['amount'] === $p[0]['amount'] && $d['order']['totals']['rest'] === 4266 - $p[0]['amount'], $d);
err('not twice', $pay(['kind' => 'person', 'persons' => [1]]), 'person_paid');
err('a discount below what was paid', $c->call('bill.discount', $on + ['id' => $oid, 'kind' => 'percent', 'value' => 90]), 'discount_paid');
$first = $d['order']['payments'][0]['id'];
err('a waiter takes no payment back', $w->call('bill.void', $on + ['id' => $first]), 'forbidden');
ok('taken back', $c->call('bill.void', $on + ['id' => $first])['order']['totals']['paid'] === 0);
$sum = 0;
foreach ([3, 2, 1] as $of) $sum += $pay(['kind' => 'share', 'of' => $of])['amount'];
ok('in three equal parts, to the cent', $sum === 4266 && $bill()['order']['totals']['rest'] === 0);
err('nothing left', $pay(['kind' => 'full']), 'nothing_to_pay');
foreach ($bill()['order']['payments'] as $x) if (!$x['voided']) $c->call('bill.void', $on + ['id' => $x['id']]);
$lines = array_values(array_filter($bill()['order']['lines'], fn($l) => $l['status'] !== 'cancelled'));
$one = $pay(['kind' => 'dishes', 'lines' => [['id' => $pz['id'], 'qty' => 1]], 'covers' => 1, 'method' => 'card']);
ok('one pizza and one cover: 12.50 + service + 2.00, less 10%', $one['amount'] === 1418, $one['amount'] ?? $one);
err('more pizzas than there are', $pay(['kind' => 'dishes', 'lines' => [['id' => $pz['id'], 'qty' => 2]]]), 'line_paid');
err('a paid dish is not cancelled', $anna->call('line.cancel', $on + ['id' => $pz['id']]), 'line_paid');
$restLines = array_map(fn($l) => ['id' => $l['id'], 'qty' => $l['id'] === $pz['id'] ? 1 : $l['qty']], $lines);
$end = $pay(['kind' => 'dishes', 'lines' => $restLines, 'covers' => 4]);
ok('everything else is exactly the rest', $end['amount'] === 4266 - 1418 && $end['order']['totals']['rest'] === 0, $end['amount'] ?? $end);
ok('closed', $c->call('bill.close', $on + ['id' => $oid])['ok']);
err('nothing more on it', $send($w, [['item' => $cola, 'qty' => 1]]), 'order_closed');
$day = $c->call('bills', null, $on);
ok('the day: one bill, by cash and by card', count($day['closed']) === 1 && $day['closed'][0]['total'] === 4266 && array_sum(array_column($day['takings'], 'amount')) === 4266 && count($day['takings']) === 2 && $day['open'] === [], $day);
ok('the table is free', $w->call('floor', null, $on)['orders'] === []);
ok('opened again', $c->call('bill.reopen', $on + ['id' => $oid])['order']['status'] === 'open');
err('a waiter does not close what is not paid', (function () use ($w, $c, $on, $oid, $cola, $send) { $send($w, [['item' => $cola, 'qty' => 1]]); return $w->call('bill.close', $on + ['id' => $oid, 'unpaid' => true]); })(), 'forbidden');
err('without saying so', $c->call('bill.close', $on + ['id' => $oid]), 'not_paid');
ok('the till can', $c->call('bill.close', $on + ['id' => $oid, 'unpaid' => true])['ok']);
$pdo->exec("UPDATE ob_devices SET used_at = '2020-01-01' WHERE member_id = $carlo");
err('the tablet of the kitchen locks', $k->call('kitchen', null, $on), 'device_locked');
$pdo->exec("DELETE FROM ob_attempts WHERE kind = 'pin'");
$k->call('auth.me');
$k->call('device.unlock', ['member' => $carlo, 'pin' => '4826']);
foreach ($anna->call('venue', null, ['id' => $vid])['venue']['devices'] as $x) $anna->call('device.save', $on + ['id' => $x['id'], 'name' => $x['name'], 'keepOpen' => true]);
$pdo->exec("UPDATE ob_devices SET used_at = '2020-01-01' WHERE member_id = $carlo");
ok('unless it is a screen that stays on', $k->call('kitchen', null, $on)['ok'] ?? false);
ok('a table goes when it is free', count($anna->call('room.layout', $on + ['id' => $room, 'tables' => [['id' => $t1] + $tb('1', 1)]])['rooms'][0]['tables']) === 1);

// ---------------------------------------------------------------- shared tables

$dev = $anna->call('venue', null, ['id' => $vid])['venue']['devices'];
foreach ($dev as $x) $anna->call('device.save', $on + ['id' => $x['id'], 'name' => $x['name'], 'keepOpen' => true]);
$pdo->exec("DELETE FROM ob_attempts");
$w->call('device.unlock', ['member' => $marta, 'pin' => '2580']);
$c->call('device.unlock', ['member' => $sofia, 'pin' => '3691']);
$k->call('device.unlock', ['member' => $carlo, 'pin' => '4826']);
$long = $tb('Lunga', 8, ['shape' => 'rect', 'w' => 12, 'h' => 3, 'places' => 10, 'chairs' => 2, 'shared' => true]);
$tables = $anna->call('room.layout', $on + ['id' => $room, 'tables' => [['id' => $t1] + $tb('1', 1), $long]])['rooms'][0]['tables'];
$tl = array_values(array_filter($tables, fn($x) => $x['shared']))[0];
ok('a shared table has a chair for every place', $tl['chairs'] === 10 && $tl['places'] === 10, $tl);
$p1 = $w->call('order.open', $on + ['table' => $tl['id'], 'seats' => [3, 4, 5]])['order'];
ok('a party takes its seats', $p1['seats'] === [3, 4, 5] && $p1['people'] === 3, $p1);
err('a seat is of one party only', $w->call('order.open', $on + ['table' => $tl['id'], 'seats' => [5, 6]]), 'seat_taken');
err('a seat that is not there', $w->call('order.open', $on + ['table' => $tl['id'], 'seats' => [11]]), 'bad_request');
$p2 = $w->call('order.open', $on + ['table' => $tl['id'], 'people' => 4])['order'];
ok('or the first free ones side by side', $p2['seats'] === [6, 7, 8, 9] && $p2['id'] !== $p1['id'], $p2);
err('no more than there are', $w->call('order.open', $on + ['table' => $tl['id'], 'people' => 4]), 'no_seats');
err('taken tables stay as they are', $anna->call('room.layout', $on + ['id' => $room, 'tables' => [['id' => $t1] + $tb('1', 1), ['id' => $tl['id'], 'shared' => false] + $long]]), 'table_busy');
err('with their seats', $anna->call('room.layout', $on + ['id' => $room, 'tables' => [['id' => $t1] + $tb('1', 1), ['id' => $tl['id'], 'places' => 8] + $long]]), 'table_busy');
$w->call('order.send', $on + ['id' => $p1['id'], 'lines' => [['item' => $cola, 'qty' => 3, 'person' => 2]]]);
$w->call('order.send', $on + ['id' => $p2['id'], 'lines' => [['item' => $cola, 'qty' => 4]]]);
ok('the kitchen and the bar read the seats', in_array([3, 4, 5], array_column($k->call('kitchen', null, $on)['orders'], 'seats'), true));
ok('one more sits down', ($x = $w->call('order.save', $on + ['id' => $p1['id'], 'people' => 3, 'seats' => [2, 3, 4, 5]])['order'])['people'] === 4 && $x['totals']['total'] === 900 + 90 + 800, $x['totals'] ?? $x);
err('not on somebody', $w->call('order.save', $on + ['id' => $p1['id'], 'people' => 3, 'seats' => [5, 6]]), 'seat_taken');
$x = $w->call('order.move', $on + ['id' => $p2['id'], 'table' => $t1])['order'];
ok('a party moves to a table of its own', $x['seats'] === [] && $x['tableName'] === '1' && $x['people'] === 4, $x);
$x = $w->call('order.move', $on + ['id' => $p2['id'], 'table' => $tl['id'], 'seats' => [7, 8, 9, 10]])['order'];
ok('and back', $x['seats'] === [7, 8, 9, 10] && $x['tableName'] === 'Lunga', $x);
$x = $w->call('order.move', $on + ['id' => $p2['id'], 'table' => $tl['id'], 'with' => $p1['id']])['order'];
ok('two parties become one', $x['id'] === $p1['id'] && $x['seats'] === [2, 3, 4, 5, 7, 8, 9, 10] && $x['people'] === 8 && count($x['lines']) === 2, $x);
$x = $w->call('order.move', $on + ['id' => $p1['id'], 'table' => $t1])['order'];
ok('then the shared table is free', $x['table'] === $t1);

// ---------------------------------------------------------------- tables put together, chairs lent, people who move

$patio = $anna->call('room.save', $on + ['name' => 'Veranda', 'w' => 24, 'h' => 16])['id'];
$tt = fn($n, $x, $places) => ['name' => $n, 'shape' => 'square', 'x' => $x, 'y' => 2, 'w' => 3, 'h' => 3, 'places' => $places, 'chairs' => $places, 'angle' => 0];
$rs = $anna->call('room.layout', $on + ['id' => $patio, 'tables' => [$tt('V1', 1, 4), $tt('V2', 6, 4), $tt('V3', 11, 2), $tt('V4', 16, 4)]])['rooms'];
$V = array_column(array_merge(...array_column($rs, 'tables')), 'id', 'name');
$g = $w->call('order.open', $on + ['table' => $V['V1'], 'people' => 7, 'join' => [$V['V2']], 'chairs' => [['table' => $V['V3'], 'n' => 1]]])['order'];
ok('two tables put together, with a chair of a third', $g['tableName'] === 'V1 + V2' && $g['joined'] === [$V['V2']] && $g['chairs'] === [['table' => $V['V3'], 'n' => 1]], $g);
ok('whoever opens the other table finds the same order', $w->call('order.open', $on + ['table' => $V['V2'], 'people' => 2])['order']['id'] === $g['id']);
$h2 = $w->call('order.open', $on + ['table' => $V['V4'], 'people' => 3])['order'];
err('a table with other people is not put together', $w->call('order.arrange', $on + ['id' => $h2['id'], 'join' => [$V['V2']]]), 'table_busy');
err('the chairs under the people are not lent', $w->call('order.arrange', $on + ['id' => $g['id'], 'join' => [$V['V2']], 'chairs' => [['table' => $V['V4'], 'n' => 2]]]), 'no_chairs');
ok('the free one is', $w->call('order.arrange', $on + ['id' => $g['id'], 'join' => [$V['V2']], 'chairs' => [['table' => $V['V4'], 'n' => 1], ['table' => $V['V3'], 'n' => 1]]])['order']['chairs'][0]['n'] === 1);
err('a chair is lent once', $w->call('order.arrange', $on + ['id' => $h2['id'], 'chairs' => [['table' => $V['V3'], 'n' => 2]]]), 'no_chairs');
err('nor a shared table', $w->call('order.arrange', $on + ['id' => $h2['id'], 'join' => [$tl['id']]]), 'arrange_not_here');
err('the plan keeps a table that is part of another', $anna->call('room.layout', $on + ['id' => $patio, 'tables' => [['id' => $V['V1']] + $tt('V1', 1, 4)]]), 'table_busy');
$anna->call('room.layout', $on + ['id' => $patio, 'tables' => [['id' => $V['V1']] + $tt('V1', 1, 4), ['id' => $V['V2']] + $tt('Two', 6, 4), ['id' => $V['V3']] + $tt('V3', 11, 2), ['id' => $V['V4']] + $tt('V4', 16, 4)]]);
ok('a new name reaches the order', $w->call('order', null, $on + ['id' => $g['id']])['order']['tableName'] === 'V1 + Two');

$g = $w->call('order.send', $on + ['id' => $g['id'], 'lines' => [['item' => $cola, 'qty' => 3, 'person' => 2], ['item' => $cola, 'qty' => 2, 'person' => 3], ['item' => $cola, 'qty' => 5]]])['order'];
$L = array_column($g['lines'], 'id', 'qty');
err('everybody moves with order.move', $w->call('order.split', $on + ['id' => $g['id'], 'people' => 7, 'table' => $V['V3']]), 'split_all');
err('a busy table must be wanted', $w->call('order.split', $on + ['id' => $g['id'], 'people' => 1, 'table' => $V['V4']]), 'table_busy');
$x = $w->call('order.split', $on + ['id' => $g['id'], 'persons' => [2, 4], 'lines' => [['id' => $L[3], 'qty' => 3], ['id' => $L[5], 'qty' => 2]], 'table' => $V['V3']]);
$to = $w->call('order', null, $on + ['id' => $x['to']])['order'];
ok('two people go to another table with their dishes', $x['order']['people'] === 5 && $to['people'] === 2 && $to['tableName'] === 'V3' && array_sum(array_column($to['lines'], 'qty')) === 5 && array_sum(array_column($x['order']['lines'], 'qty')) === 5, $x);
ok('each is counted again from one', array_column($to['lines'], 'person') === [1, 0] && array_column($x['order']['lines'], 'person', 'qty')[2] === 2, [$to['lines'], $x['order']['lines']]);
ok('with the prices of before', $to['totals']['dishes'] + $x['order']['totals']['dishes'] === $g['totals']['dishes'], $to['totals']);
$x = $w->call('order.split', $on + ['id' => $g['id'], 'people' => 1, 'lines' => [['id' => $L[5], 'qty' => 1]], 'table' => $V['V4'], 'merge' => true]);
ok('one more joins those of another table', $x['to'] === $h2['id'] && $x['order']['people'] === 4 && $w->call('order', null, $on + ['id' => $h2['id']])['order']['people'] === 4, $x);
$x = $w->call('order.split', $on + ['id' => $g['id'], 'people' => 1, 'table' => $tl['id']]);
ok('or takes a seat at a shared table', $w->call('order', null, $on + ['id' => $x['to']])['order']['seats'] !== [], $x);
$anna->call('order.cancel', $on + ['id' => $x['to']]);
$f = $w->call('floor', null, $on)['orders'];
ok('a table is found by what it ordered', array_column($f, 'dishes', 'id')[$to['id']] === [['name' => $to['lines'][0]['name'], 'qty' => 5]], array_column($f, 'dishes', 'id')[$to['id']]);

// one dish in discount, or offered
$l = $to['lines'][0];
err('who serves does not give discounts', $w->call('line.discount', $on + ['id' => $l['id'], 'kind' => 'gift']), 'forbidden');
$x = $anna->call('line.discount', $on + ['id' => $l['id'], 'kind' => 'gift', 'qty' => 1, 'reason' => 'Birthday'])['order'];
$gift = array_values(array_filter($x['lines'], fn($y) => $y['cut'] === 'gift'));
ok('one of three is offered, and stays on the bill', count($gift) === 1 && $gift[0]['qty'] === 1 && $gift[0]['price'] === 0 && $gift[0]['full'] === $l['price'] && $x['totals']['dishes'] === $to['totals']['dishes'] - $l['price'], $x['lines']);
$x = $anna->call('line.discount', $on + ['id' => $l['id'], 'kind' => 'percent', 'value' => 50])['order'];
ok('the others at half price', $x['totals']['dishes'] === $to['totals']['dishes'] - $l['price'] - $l['price'], $x['totals']);
$x = $anna->call('line.discount', $on + ['id' => $l['id'], 'kind' => 'amount', 'value' => 100])['order'];
ok('or something off each one, from the full price', array_column($x['lines'], 'price', 'id')[$l['id']] === $l['price'] - 100);
$anna->call('line.discount', $on + ['id' => $l['id'], 'kind' => '']);
$x = $anna->call('line.discount', $on + ['id' => $gift[0]['id'], 'kind' => ''])['order'];
ok('and back to the full price', $x['totals']['dishes'] === $to['totals']['dishes'] && !array_filter($x['lines'], fn($y) => $y['full'] !== null), $x['lines']);
$anna->call('bill.pay', $on + ['id' => $to['id'], 'kind' => 'amount', 'amount' => $x['totals']['total'] - 10, 'method' => 'cash']);
err('not below what was paid', $anna->call('line.discount', $on + ['id' => $l['id'], 'kind' => 'gift']), 'discount_paid');
err('nor may dishes that are paid leave', $w->call('order.split', $on + ['id' => $to['id'], 'people' => 1, 'lines' => [['id' => $l['id'], 'qty' => 2]], 'table' => $V['V4'], 'merge' => true]), 'split_paid');
$pay = $w->call('order', null, $on + ['id' => $to['id']])['order']['payments'][0]['id'];
$anna->call('bill.void', $on + ['id' => $pay]);
$x = $w->call('order.move', $on + ['id' => $g['id'], 'table' => $V['V4'], 'merge' => true])['order'];
foreach ([$to['id'], $h2['id']] as $id) $anna->call('order.cancel', $on + ['id' => $id]);
ok('when it is over the plan is as before', $w->call('order.open', $on + ['table' => $V['V2'], 'people' => 2])['order']['tableName'] === 'Two');
$anna->call('order.cancel', $on + ['id' => $w->call('order.open', $on + ['table' => $V['V2']])['order']['id']]);
$x = $anna->call('room.delete', $on + ['id' => $patio]);
ok('the veranda closes', $x['ok'] === true, $x);

// ---------------------------------------------------------------- taxes

err('a rate needs a name', $anna->call('taxes.save', $on + ['taxes' => [['name' => '', 'rate' => 10]]]), 'tax_name_required');
err('and is a percentage', $anna->call('taxes.save', $on + ['taxes' => [['name' => 'IVA', 'rate' => 120]]]), 'tax_rate_invalid');
$rates = $anna->call('taxes.save', $on + ['taxes' => [['name' => 'IVA', 'rate' => 10, 'main' => true], ['name' => 'IVA', 'rate' => 22]]])['taxes'];
ok('two rates, one is the main one', count($rates) === 2 && $rates[0]['main'] && !$rates[1]['main'] && $rates[1]['rate'] === 22, $rates);
$anna->call('category.save', ['id' => $drinks, 'name' => 'Bevande', 'station' => 'bar', 'course' => 1, 'name2' => 'Drinks', 'tax' => $rates[1]['id']] + $cat + $on);
ok('the menu says them to who edits it', count($anna->call('menu', null, $on)['taxes']) === 2 && !isset($w->call('menu', null, $on)['taxes']));
ok('never on the public page', !preg_match('/IVA|22\s?%/', $page('m/da-anna', 'it')[1]));
$x = $w->call('order.open', $on + ['table' => $tl['id'], 'seats' => [1, 2]])['order'];
$w->call('order.send', $on + ['id' => $x['id'], 'lines' => [['item' => $marg, 'qty' => 2, 'options' => [['Formato', 'Media']]], ['item' => $cola, 'qty' => 1]]]);
$b = $c->call('bill', null, $on + ['id' => $x['id']]);
// dishes 1500 at 10%, 300 at 22%; service 180 (150 + 30); covers 400 at 10%
ok('the taxes in a bill', $b['order']['totals']['total'] === 2380 && $b['taxes'] === [['name' => 'IVA', 'rate' => 22, 'gross' => 330, 'net' => 270, 'tax' => 60], ['name' => 'IVA', 'rate' => 10, 'gross' => 2050, 'net' => 1864, 'tax' => 186]], $b['taxes'] ?? $b);
ok('not for the waiters', $w->call('bill', null, $on + ['id' => $x['id']])['taxes'] === []);
$c->call('bill.discount', $on + ['id' => $x['id'], 'kind' => 'percent', 'value' => 10]);
$b = $c->call('bill', null, $on + ['id' => $x['id']]);
ok('with a discount they still add up', array_sum(array_column($b['taxes'], 'gross')) === $b['order']['totals']['total'] && array_sum(array_column($b['taxes'], 'net')) + array_sum(array_column($b['taxes'], 'tax')) === $b['order']['totals']['total'], $b['taxes']);
$anna->call('taxes.save', $on + ['taxes' => [['id' => $rates[0]['id'], 'name' => 'IVA', 'rate' => 11, 'main' => true]]]);
ok('a new rate does not change what was ordered', array_column($c->call('bill', null, $on + ['id' => $x['id']])['taxes'], 'rate') === [22, 10]);
ok('a category without its rate follows the venue', array_values(array_filter($anna->call('menu', null, $on)['categories'], fn($y) => $y['id'] === $drinks))[0]['tax'] === null);

// ---------------------------------------------------------------- tips

err('no tips where they are not wanted', $c->call('bill.pay', $on + ['id' => $x['id'], 'kind' => 'full', 'method' => 'card', 'tip' => 100]), 'tips_off');
$anna->call('bill.settings', $on + ['cover' => 200, 'service' => 10, 'tips' => true]);
$total = $b['order']['totals']['total'];
$d = $c->call('bill.pay', $on + ['id' => $x['id'], 'kind' => 'full', 'method' => 'card', 'expect' => $total, 'tip' => 158]);
$mail = fn(Browser $who, array $more = []) => $who->call('bill.mail', $more + $on + ['id' => $x['id'], 'email' => 'guest@example.com', 'lang' => 'it']);
ok('the bill goes by email', $mail($c)['email'] === 'guest@example.com' && preg_match('/to guest@example\.com: Il tuo conto da /', mails()) === 1);
ok('in English too', $mail($c, ['email' => ' Guest2@Example.com ', 'lang' => 'en'])['ok'] && preg_match('/to guest2@example\.com: Your bill from /i', mails()) === 1);
err('to an address that exists', $mail($c, ['email' => 'nobody']), 'email_invalid');
err('only one', $mail($c, ['email' => "a@example.com, b@example.com"]), 'email_invalid');
err('with no line of its own', $mail($c, ['email' => "a@example.com\r\nBcc: b@example.com"]), 'email_invalid');
err('strangers do not send it', $mail($bruno), 'not_found');
err('nor for a bill of others', $mail($c, ['id' => 99999999]), 'not_found');
for ($i = 0; $i < 4; $i++) $mail($c);
err('not again and again', $mail($c), 'slow_down');
ok('a tip is apart from the bill', $d['amount'] === $total && $d['order']['totals']['paid'] === $total && $d['order']['totals']['rest'] === 0 && $d['order']['payments'][0]['tip'] === 158, $d);
$c->call('bill.close', $on + ['id' => $x['id']]);
$card = array_values(array_filter($c->call('bills', null, $on)['takings'], fn($y) => $y['method'] === 'card'))[0];
ok('and from the takings', $card['tips'] === 158, $card);
$shared = $x['id'];

// ---------------------------------------------------------------- bookings

$tomorrow = (new DateTimeImmutable('tomorrow', new DateTimeZone('Europe/Rome')))->format('Y-m-d');
$book = ['name' => 'Rossi', 'phone' => '333 1234567', 'email' => 'cliente@example.com', 'people' => 4, 'day' => $tomorrow, 'time' => '20:00', 'note' => '', 'table' => $t1];
err('a booking needs a name', $w->call('booking.save', ['name' => ''] + $book + $on), 'booking_name_required');
err('and a real day', $w->call('booking.save', ['day' => '2027-02-30'] + $book + $on), 'date_invalid');
$bk = $w->call('booking.save', $book + $on)['id'];
$d = $w->call('bookings', null, $on + ['day' => $tomorrow]);
ok('it is in its day', count($d['bookings']) === 1 && $d['bookings'][0]['status'] === 'confirmed' && $d['bookings'][0]['people'] === 4 && $d['bookings'][0]['minutes'] === 120, $d);
ok('at eight in the evening of the venue', (new DateTimeImmutable($d['bookings'][0]['date']))->setTimezone(new DateTimeZone('Europe/Rome'))->format('Y-m-d H:i') === "$tomorrow 20:00");
err('the kitchen does not see who books', $k->call('bookings', null, $on), 'forbidden');
$set = $on + ['on' => true, 'confirm' => true, 'people' => 6, 'seats' => 10, 'minutes' => 120, 'days' => 14];
err('waiters do not change the rules', $w->call('booking.settings', $set), 'unauthenticated');
$week = array_fill(0, 7, [['12:00', '15:00'], ['19:00', '01:00']]);
err('no online bookings without opening hours', $anna->call('booking.settings', $set), 'book_hours');
err('overlapping hours', $anna->call('hours.save', $on + ['hours' => array_fill(0, 7, [['12:00', '15:00'], ['14:00', '23:00']])]), 'hours_invalid');
err('a week has seven days', $anna->call('hours.save', $on + ['hours' => [[['12:00', '15:00']]]]), 'bad_request');
err('waiters do not change the hours', $w->call('hours.save', $on + ['hours' => $week]), 'unauthenticated');
err('nor do strangers', $bruno->call('hours.save', $on + ['hours' => $week]), 'not_found');
ok('the opening hours', $anna->call('hours.save', $on + ['hours' => $week])['hours'] === $week && $anna->call('venue', null, ['id' => $on['venue']])['venue']['hours'] === $week);
ok('the page to book says that it is off', ($p = $page('m/da-anna/book', 'it'))[0] === 404 && str_contains($p[1], 'Per ora da qui non si prenota') && !str_contains($p[1], 'Questo menu non c'), $p[0]);
err('nobody books from outside before', $anon->call('book.slots', null, ['venue' => 'da-anna', 'day' => $tomorrow, 'people' => 2]), 'not_found');
ok('online bookings', $anna->call('booking.settings', $set)['ok']);
$slots = $anon->call('book.slots', null, ['venue' => 'da-anna', 'day' => $tomorrow, 'people' => 2])['slots'];
ok('the times come from the opening hours', array_column($slots, 0) === ['12:00', '12:30', '13:00', '13:30', '14:00', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00', '23:30', '00:00'], array_column($slots, 0));
$free = array_column($anon->call('book.slots', null, ['venue' => 'da-anna', 'day' => $tomorrow, 'people' => 6])['slots'], 1, 0);
ok('six more still fit', $free['20:00'] === true);
$guest = new Browser($port, 'it');
$send = ['venue' => 'da-anna', 'day' => $tomorrow, 'time' => '20:30', 'people' => 6, 'name' => 'Verdi', 'phone' => '+39 333 7654321', 'email' => 'verdi@example.com', 'note' => 'Seggiolone'];
err('too many people', $guest->call('book.send', ['people' => 7] + $send), 'book_too_many');
err('a phone is needed', $guest->call('book.send', ['phone' => '12'] + $send), 'phone_required');
err('a time that is not there', $guest->call('book.send', ['time' => '17:00'] + $send), 'slot_taken');
err('too far away', $guest->call('book.send', ['day' => date('Y-m-d', strtotime("$tomorrow +20 days"))] + $send), 'date_invalid');
err('a robot', $guest->call('book.send', ['website' => 'x'] + $send), 'bad_request');
$made = $guest->call('book.send', $send);
ok('a customer books, the venue must confirm', ($made['status'] ?? '') === 'asked' && strlen($made['token']) === 40, $made);
ok('both are told', str_contains(mails(), 'to verdi@example.com: Richiesta di prenotazione da Da Anna') || str_contains(mails(), 'to verdi@example.com: Richiesta di prenotazione'), substr(mails(), -600));
ok('now it is full', array_column($anon->call('book.slots', null, ['venue' => 'da-anna', 'day' => $tomorrow, 'people' => 1])['slots'], 1, 0)['20:30'] === false);
err('so nobody else gets in', $guest->call('book.send', ['people' => 1, 'name' => 'Neri'] + $send), 'slot_taken');
(function () use ($anna, $w, $k, $anon, $on, $set, $tomorrow, $port, $pdo, $vid): void {
    $slots = fn(string $day, int $n = 1) => $anon->call('book.slots', null, ['venue' => 'da-anna', 'day' => $day, 'people' => $n]);
    $day = fn(int $n) => date('Y-m-d', strtotime("$tomorrow +$n days"));
    err('not more than 30 days ahead', $anna->call('booking.settings', ['days' => 31] + $set), 'bad_request');
    ok('30 is fine', $anna->call('booking.settings', ['days' => 30] + $set)['ok']);
    ok('the thirtieth day is there', $slots($day(29))['ok'] ?? false);
    err('the one after is not', $slots($day(30)), 'date_invalid');
    $pdo->exec("UPDATE ob_venues SET book_days = 365 WHERE id = $vid");
    err('not even where a longer time was chosen before', $slots($day(30)), 'date_invalid');
    ok('and the settings say 30', $w->call('bookings', null, $on)['settings']['days'] === 30);
    ok('the staff can write any day', ($far = $w->call('booking.save', $on + ['name' => 'Lontani', 'people' => 2, 'day' => $day(200), 'time' => '20:00'])['id'] ?? 0) > 0);
    $w->call('booking.status', $on + ['id' => $far, 'status' => 'cancelled']);
    $anna->call('booking.settings', $set);

    err('a waiter does not close the venue', $w->call('special.save', $on + ['from' => $day(2), 'closed' => true]), 'unauthenticated');
    $shut = $anna->call('special.save', $on + ['from' => $day(2), 'to' => $day(4), 'closed' => true, 'note' => 'Ferie']);
    ok('a closing', $shut['special'] === [['from' => $day(2), 'to' => $day(4), 'hours' => [], 'note' => 'Ferie']] && $shut['outside'] === [], $shut);
    ok('nobody books in those days', array_map(fn($n) => [$slots($day($n))['closed'], $slots($day($n))['slots'] === [], $slots($day($n))['note']], [1, 2, 4, 5]) === [[false, false, ''], [true, true, 'Ferie'], [true, true, 'Ferie'], [false, false, '']]);
    err('not two for the same day', $anna->call('special.save', $on + ['from' => $day(4), 'closed' => false, 'hours' => [['18:00', '20:00']]]), 'special_overlap');
    err('an opening needs its hours', $anna->call('special.save', $on + ['from' => $day(6), 'closed' => false, 'hours' => []]), 'hours_invalid');
    err('the end before the start', $anna->call('special.save', $on + ['from' => $day(6), 'to' => $day(5), 'closed' => true]), 'special_dates');
    err('a day that is over', $anna->call('special.save', $on + ['from' => $day(-9), 'to' => $day(-8), 'closed' => true]), 'special_dates');
    err('a day that is not one', $anna->call('special.save', $on + ['from' => '2027-02-30', 'closed' => true]), 'date_invalid');
    $open = $anna->call('special.save', $on + ['from' => $day(6), 'closed' => false, 'hours' => [['18:00', '20:00']], 'note' => 'Aperitivo']);
    ok('an opening with its own hours', array_column($slots($day(6))['slots'], 0) === ['18:00', '18:30', '19:00'], $slots($day(6)));
    ok('in order', array_column($open['special'], 'from') === [$day(2), $day(6)]);
    // the evening of tomorrow has the booking of Rossi and the one of Verdi, at 20:00 and 20:30
    $late = $anna->call('special.save', $on + ['from' => $tomorrow, 'closed' => false, 'hours' => [['12:00', '15:00']]]);
    ok('it says who had already booked outside those hours', $late['outside'] === [$tomorrow, $tomorrow], $late);
    ok('the staff sees it on that day', ($d = $w->call('bookings', null, $on + ['day' => $tomorrow]))['special']['hours'] === [['12:00', '15:00']] && $d['shut'] === false && count($anna->call('venue', null, ['id' => $on['venue']])['venue']['special']) === 3, $d);
    ok('and still writes bookings there', ($x = $w->call('booking.save', $on + ['name' => 'Amici', 'people' => 2, 'day' => $day(3), 'time' => '20:00'])['id'] ?? 0) > 0);
    $w->call('booking.status', $on + ['id' => $x, 'status' => 'cancelled']);
    $moved = $anna->call('special.save', $on + ['was' => $day(2), 'from' => $day(3), 'to' => $day(4), 'closed' => true, 'note' => '<b>Ferie</b>']);
    ok('changed', array_column($moved['special'], 'from') === [$tomorrow, $day(3), $day(6)] && $slots($day(2))['closed'] === false, $moved);
    err('one that is not there', $anna->call('special.delete', $on + ['was' => $day(2)]), 'not_found');
    $c = curl_init("http://127.0.0.1:$port/openbistro/m/da-anna?lang=en");
    curl_setopt($c, CURLOPT_RETURNTRANSFER, true);
    $html = (string)curl_exec($c);
    ok('they are on the page of the menu', str_contains($html, 'Special openings and closings') && str_contains($html, '&lt;b&gt;Ferie&lt;/b&gt;') && !str_contains($html, '<b>Ferie</b>') && str_contains($html, '18:00–20:00') && str_contains($html, '"specialOpeningHoursSpecification":[{'), substr($html, -1500));
    foreach ([$tomorrow, $day(3), $day(6)] as $x) $gone = $anna->call('special.delete', $on + ['was' => $x]);
    ok('removed', $gone['special'] === [] && $slots($day(3))['closed'] === false);
})();
$wait = $w->call('bookings', null, $on)['waiting'];
ok('it is waiting for an answer', count($wait) === 1 && $wait[0]['name'] === 'Verdi' && $wait[0]['source'] === 'web', $wait);
$w->call('booking.status', $on + ['id' => $wait[0]['id'], 'status' => 'confirmed']);
ok('the customer hears that it is confirmed', str_contains(mails(), 'to verdi@example.com: Prenotazione confermata'));
ok('and may cancel', $guest->call('book.cancel', ['token' => $made['token']])['ok'] ?? false);
err('once', $guest->call('book.cancel', ['token' => $made['token']]), 'booking_over');
err('not with another link', $guest->call('book.cancel', ['token' => str_repeat('a', 40)]), 'not_found');
$pdo->exec('UPDATE ob_bookings SET at = UTC_TIMESTAMP() + INTERVAL 1 HOUR WHERE id = ' . $bk);
$w->call('order.move', $on + ['id' => $p1['id'], 'table' => $tl['id'], 'seats' => [1, 2, 3, 4, 5, 6, 7, 8]]);
ok('the table on the plan says who is coming', $w->call('floor', null, $on)['bookings'][0]['name'] === 'Rossi');
$pdo->exec('UPDATE ob_bookings SET at = UTC_TIMESTAMP() + INTERVAL 20 MINUTE WHERE id = ' . $bk);
ok('how long before a table is held', $w->call('floor', null, $on)['hold'] === 30);
err('the table of who comes in twenty minutes is not free', $w->call('order.open', $on + ['table' => $t1, 'people' => 2]), 'table_booked');
$forced = $w->call('order.open', $on + ['table' => $t1, 'people' => 2, 'force' => true])['order'];
ok('but it can be forced', $forced['table'] === $t1);
$w->call('order.cancel', $on + ['id' => $forced['id'], 'reason' => 'x']);
$elsewhere = $tl['id'];
$moved = $w->call('booking.move', $on + ['id' => $bk, 'table' => $elsewhere]);
ok('the booking goes to another table', $moved['ok'] && $w->call('floor', null, $on)['bookings'][0]['table'] === $elsewhere, $moved);
$pdo->exec("INSERT INTO ob_bookings (venue_id, table_id, at, minutes, people, name, status, source, created_at) SELECT venue_id, $t1, at, 120, 2, 'Verdi', 'confirmed', 'staff', created_at FROM ob_bookings WHERE id = $bk");
$verdi = (int)$pdo->lastInsertId();
err('not where others have booked', $w->call('booking.move', $on + ['id' => $bk, 'table' => $t1]), 'booking_clash');
ok('unless forced', $w->call('booking.move', $on + ['id' => $bk, 'table' => $t1, 'force' => true])['ok']);
$w->call('booking.status', $on + ['id' => $verdi, 'status' => 'cancelled']);
$seated = $w->call('order.open', $on + ['table' => $t1, 'people' => 4, 'booking' => $bk])['order'];
ok('here they are', $pdo->query("SELECT CONCAT(status, order_id) FROM ob_bookings WHERE id = $bk")->fetchColumn() === 'arrived' . $seated['id']);

// ---------------------------------------------------------------- ordering from the QR code of the table

$codes = $anna->call('table.codes', null, $on)['tables'];
$codeOf = fn(string $url) => basename($url);
$qr = $codeOf(array_values(array_filter($codes, fn($x) => $x['id'] === $t1))[0]['url']);
$seatUrls = array_values(array_filter($codes, fn($x) => $x['id'] === $tl['id']))[0];
ok('a code for every seat of a shared table', count($seatUrls['seats']) === 10 && count(array_unique(array_column($seatUrls['seats'], 'url'))) === 10);
$g = ['token' => $qr, 'lines' => [['item' => $cola, 'qty' => 2]]];
err('not when it is off', $guest->call('guest.order', $g), 'guest_off');
$anna->call('table.settings', $on + ['orders' => 1]);
err('a code of nobody', $guest->call('guest.table', null, ['token' => str_repeat('0', 20)]), 'not_found');
$d = $guest->call('guest.order', $g);
ok('a customer orders, the staff must accept', $d['open'] && $d['lines'][0]['status'] === 'asked' && $d['total'] === 800, $d);
err('what is not public cannot be ordered', $guest->call('guest.order', ['lines' => [['item' => $secret, 'qty' => 1, 'options' => [['Formato', 'Media']]]]] + $g), 'item_gone');
ok('nobody pays before', $c->call('bill.pay', $on + ['id' => $seated['id'], 'kind' => 'full', 'method' => 'card'])['error'] === 'order_asked');
$w->call('order.answer', $on + ['id' => $seated['id'], 'accept' => true]);
ok('accepted', $guest->call('guest.table', null, ['token' => $qr])['lines'][0]['status'] === 'sent');
$anna->call('table.settings', $on + ['orders' => 2]);
ok('straight to the kitchen, where the staff opened the table', end($guest->call('guest.order', $g)['lines'])['status'] === 'sent');
ok('calling the waiter', $guest->call('guest.call', ['token' => $qr, 'what' => 'waiter'])['calls'] === 'waiter' && $w->call('order.answered', $on + ['id' => $seated['id']])['order']['calls'] === '');
$seat9 = $codeOf($seatUrls['seats'][8]['url']);
$d = $guest->call('guest.order', ['token' => $seat9] + $g);
ok('from a seat the staff always accepts', $d['lines'][0]['status'] === 'asked' && count($d['lines']) === 1, $d);
ok('it is the order of that seat', in_array([9], array_column($w->call('floor', null, $on)['orders'], 'seats'), true));
ok('the seats next to it are of others', $guest->call('guest.table', null, ['token' => $codeOf($seatUrls['seats'][0]['url'])])['lines'][0]['qty'] === 3);
err('a code cannot be guessed', $guest->call('guest.table', null, ['token' => preg_replace('/-9-/', '-10-', $seat9)]), 'not_found');
err('the code of the whole shared table only shows the menu', $guest->call('guest.order', ['token' => $codeOf($seatUrls['url'])] + $g), 'guest_off');
$anna->call('table.code.new', $on + ['id' => $tl['id']]);
err('a new code: the old ones stop', $guest->call('guest.table', null, ['token' => $seat9]), 'not_found');

// ---------------------------------------------------------------- one dish out of several equal ones

err('an ingredient is a word', $anna->call('item.save', ['id' => $marg, 'ingredients' => [['x']]] + $dish + $on), 'bad_request');
$anna->call('item.save', ['id' => $marg, 'ingredients' => ['Mozzarella', ' Basilico ', '', 'basilico']] + $dish + $on);
ok('what can be left out, each once', array_values(array_filter($anna->call('menu', null, $on)['items'], fn($i) => $i['id'] === $marg))[0]['ingredients'] === ['Mozzarella', 'Basilico']);
$one = $w->call('order.open', $on + ['name' => 'Verdi'])['order']['id'];
$media = [['Formato', 'Media']];
err('only what the menu says', $w->call('order.send', $on + ['id' => $one, 'lines' => [['item' => $marg, 'qty' => 1, 'options' => $media, 'leftOut' => ['Pomodoro']]]]), 'item_gone');
$l = $w->call('order.send', $on + ['id' => $one, 'lines' => [['item' => $marg, 'qty' => 2, 'options' => $media], ['item' => $cola, 'qty' => 1, 'course' => 2]]])['order']['lines'];
ok('two equal ones are one line', count($l) === 2 && $l[0]['qty'] === 2 && $l[0]['leftOut'] === [] && $l[0]['changed'] === null, $l);
$pair = $l[0];
$set = fn(Browser $b, array $line, array $more) => $b->call('line.save', $more + ['venue' => $vid, 'id' => $line['id'], 'qty' => $line['qty'], 'note' => $line['note'], 'person' => $line['person'], 'course' => $line['course']]);
$d = $set($w, $pair, ['only' => 1, 'options' => [['Formato', 'Media'], ['Aggiunte', 'Bufala']], 'leftOut' => ['Basilico'], 'note' => 'ben cotta'])['order'];
[$plain, $other] = $d['lines'];
ok('one of them changes, and stays beside the other', count($d['lines']) === 3 && $plain['id'] === $pair['id'] && $plain['qty'] === 1 && $plain['leftOut'] === [] && $plain['note'] === '' && $plain['changed'] === null
    && $other['qty'] === 1 && $other['leftOut'] === ['Basilico'] && $other['note'] === 'ben cotta' && array_column($other['options'], 'name') === ['Media', 'Bufala'] && $other['price'] === $plain['price'] + 200 && $other['status'] === $plain['status'], $d['lines']);
$seen = array_values(array_filter($k->call('kitchen', null, $on)['orders'], fn($o) => $o['order'] === $one))[0]['lines'];
ok('the kitchen sees what changed', $seen[1]['id'] === $other['id'] && $seen[1]['leftOut'] === ['Basilico'] && $seen[1]['changed'] !== null && $seen[0]['changed'] === null, $seen);
$anna->call('item.save', ['id' => $marg, 'price' => 9900, 'ingredients' => [], 'options' => [['name' => 'Formato', 'required' => true, 'choices' => [['name' => 'Media', 'price' => 100], ['name' => 'Maxi', 'price' => 400]]]]] + $dish + $on);
$d = $set($w, $other, ['options' => [['Formato', 'Maxi'], ['Aggiunte', 'Bufala']], 'leftOut' => ['Basilico']])['order']['lines'][1];
ok('the menu has changed: what it had stays, at the price it had', $d['price'] === $plain['price'] + 600 && $d['leftOut'] === ['Basilico'], $d);
err('what is not there any more is not added', $set($w, $plain, ['options' => [['Formato', 'Media'], ['Aggiunte', 'Bufala']]]), 'item_gone');
err('a size is still needed', $set($w, $plain, ['options' => []]), 'option_missing');
$anna->call('item.save', ['id' => $marg, 'ingredients' => ['Mozzarella', 'Basilico']] + $dish + $on);
$c->call('line.discount', $on + ['id' => $other['id'], 'kind' => 'percent', 'value' => 50]);
$d = $set($w, $other, ['options' => [['Formato', 'Media']], 'leftOut' => []])['order']['lines'][1];
ok('a discount stays the same percent', $d['full'] === $plain['price'] && $d['price'] === (int)round($plain['price'] / 2) && $d['cut'] === 'percent', $d);
$k->call('line.status', $on + ['ids' => [$plain['id'], $other['id']], 'status' => 'ready']);
$d = $w->call('order', null, $on + ['id' => $one])['order']['lines'];
ok('once ready it is no longer to be noticed', $d[1]['status'] === 'ready' && $d[1]['changed'] === null, $d);
err('what is cooked is not changed by the waiter', $set($w, $plain, ['leftOut' => ['Mozzarella']]), 'line_done');
ok('the till can', $set($c, $plain, ['leftOut' => ['Mozzarella']])['order']['lines'][0]['leftOut'] === ['Mozzarella']);
ok('more than they are: all of them', count($set($w, $plain, ['only' => 5, 'note' => 'x'])['order']['lines']) === 3);
$drink = $d[2];
$d = $set($w, $drink, ['qty' => 3])['order']['lines'][2];
$c->call('bill.pay', $on + ['id' => $one, 'kind' => 'dishes', 'lines' => [['id' => $drink['id'], 'qty' => 2]], 'method' => 'cash']);
$d = $w->call('order', null, $on + ['id' => $one])['order']['lines'][2];
ok('two of three are paid', $d['paid'] === 2 && $d['qty'] === 3, $d);
err('what is paid does not change', $set($w, $d, ['only' => 2, 'note' => 'senza ghiaccio']), 'line_paid');
ok('the one that is not, does', array_column($set($w, $d, ['only' => 1, 'note' => 'senza ghiaccio'])['order']['lines'], 'qty') === [1, 1, 2, 1]);
$d = $guest->call('guest.order', ['token' => $qr, 'lines' => [['item' => $marg, 'qty' => 1, 'options' => $media, 'leftOut' => ['Mozzarella']]]]);
ok('also a customer, from the table', end($d['lines'])['leftOut'] === ['Mozzarella'], $d);

// ---------------------------------------------------------------- Google

$google = fn(array $who = []) => 'x.' . rtrim(strtr(base64_encode(json_encode($who + ['aud' => 'test-client', 'iss' => 'https://accounts.google.com', 'exp' => (string)(time() + 600), 'email_verified' => 'true'])), '+/', '-_'), '=') . '.x'; // read by tools/test-tokeninfo.php
$gina = new Browser($port);
$who = $google(['sub' => 'g-1', 'email' => 'gina@example.com', 'name' => 'Gina G']);
$d = $gina->call('auth.google', ['credential' => $who]);
ok('a new account has to accept the terms first', $d['error'] === 'needs_signup' && $d['name'] === 'Gina G' && $d['email'] === 'gina@example.com', $d);
ok('and does not exist until then', !$pdo->query("SELECT COUNT(*) FROM ob_users WHERE email = 'gina@example.com'")->fetchColumn());
err('a name is needed', $gina->call('auth.google', ['credential' => $who, 'name' => ' ', 'acceptTerms' => true]), 'name_required');
ok('it signs up', $gina->call('auth.google', ['credential' => $who, 'name' => 'Gina', 'acceptTerms' => true])['ok'] === true);
$d = $gina->call('auth.me');
ok('and is in, with its name', $d['user']['name'] === 'Gina' && $d['user']['googleLinked'] === true && $d['user']['savLinked'] === false, $d);
$again = new Browser($port);
ok('the next time it is in at once', ($again->call('auth.google', ['credential' => $who])['ok'] ?? null) === true && $again->call('auth.me')['user']['name'] === 'Gina');
foreach (['of another program' => ['aud' => 'other'], 'of another issuer' => ['iss' => 'https://example.com'], 'expired' => ['exp' => (string)(time() - 5)]] as $what => $wrong)
    err("a token $what", (new Browser($port))->call('auth.google', ['credential' => $google($wrong + ['sub' => 'g-1', 'email' => 'gina@example.com'])]), 'google_token');
err('something that is not a token', (new Browser($port))->call('auth.google', ['credential' => 'hello']), 'google_token');
err('an email that Google has not confirmed', (new Browser($port))->call('auth.google', ['credential' => $google(['sub' => 'g-9', 'email' => 'gina@example.com', 'email_verified' => 'false'])]), 'google_email');
err('another Google account with the same email', (new Browser($port))->call('auth.google', ['credential' => $google(['sub' => 'g-2', 'email' => 'gina@example.com'])]), 'identity_other');
$thief = new Browser($port);
$d = $thief->call('auth.google', ['credential' => $google(['sub' => 'g-3', 'email' => 'anna@example.com', 'name' => 'Anna'])]);
ok('an email that has an account is never joined in silence', $d['error'] === 'link_needed' && $thief->call('auth.me')['user'] === null, $d);
err('nor linked twice', $anna->call('auth.methods.link', ['provider' => 'google', 'credential' => $who]), 'identity_taken');
ok('it is linked from the account', $anna->call('auth.methods.link', ['provider' => 'google', 'credential' => $google(['sub' => 'g-3', 'email' => 'other@example.com'])])['google'] === true);
ok('and signs in, also with another email', ($thief->call('auth.google', ['credential' => $google(['sub' => 'g-3', 'email' => 'other@example.com'])])['ok'] ?? null) === true && $thief->call('auth.me')['user']['email'] === 'anna@example.com');
ok('it is unlinked', $anna->call('auth.methods.unlink', ['provider' => 'google'])['google'] === false);

// ---------------------------------------------------------------- keys and webhooks

err('a key needs an enabled account', $anna->call('key.create', $on + ['name' => 'Sito', 'scopes' => ['menu.read']]), 'api_not_enabled');
$boss->call('admin.user.save', ['id' => $anna->call('auth.me')['user']['id'], 'canApi' => true]);
ok('enabled', $anna->call('auth.me')['user']['canApi'] === true && $anna->call('open-api', null, $on)['enabled'] === true);
err('managers do not make keys', $lucab->call('key.create', $on + ['name' => 'Sito', 'scopes' => ['menu.read']]), 'forbidden');
err('a key without permissions', $anna->call('key.create', $on + ['name' => 'Sito', 'scopes' => ['all']]), 'choose_one');
$key = $anna->call('key.create', $on + ['name' => 'Sito', 'scopes' => ['menu.read', 'orders.read', 'orders.write', 'bookings.write']])['key'];
ok('it is shown once, and kept as a hash', str_starts_with($key, 'obk_') && !str_contains(json_encode($anna->call('open-api', null, $on)), $key) && !$pdo->query('SELECT COUNT(*) FROM ob_api_keys WHERE key_hash = ' . $pdo->quote($key))->fetchColumn());
$v1 = function (string $path, ?array $body = null, ?string $with = null) use ($port, $key): array {
    $c = curl_init("http://127.0.0.1:$port/openbistro/api/v1/index.php/$path");
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => array_filter(['Authorization: Bearer ' . ($with ?? $key), $body !== null ? 'Content-Type: application/json' : ''])] + ($body !== null ? [CURLOPT_POSTFIELDS => json_encode($body)] : []));
    $d = json_decode((string)curl_exec($c), true) ?? ['error' => 'not_json'];
    return $d + ['http' => curl_getinfo($c, CURLINFO_RESPONSE_CODE)];
};
ok('the description of the API', ($d = $v1('openapi.json'))['openapi'] === '3.1.0' && count($d['paths']) === 9 && $d['paths']['/orders']['post']['requestBody']['content']['application/json']['example']['reference'] === 'web-1042', $d);
err('a wrong key', $v1('venue', null, 'obk_' . str_repeat('x', 40)), 'key_invalid');
ok('the venue of the key', $v1('venue')['venue']['name'] === 'Da Anna' || $v1('venue')['venue']['id'] === $vid);
ok('the menu', count($v1('menu')['items']) === 3);
err('only what the key may do', $v1("items/$cola/stock", ['soldOut' => 'today']), 'scope_missing');
$hookLog = tempnam(sys_get_temp_dir(), 'obh');
$hookDir = sys_get_temp_dir() . '/obh' . getmypid();
mkdir($hookDir);
file_put_contents("$hookDir/index.php", '<?php file_put_contents(' . var_export($hookLog, true) . ', json_encode(["event" => $_SERVER["HTTP_OPENBISTRO_EVENT"], "signature" => $_SERVER["HTTP_OPENBISTRO_SIGNATURE"], "body" => file_get_contents("php://input")]) . "\n", FILE_APPEND); http_response_code(str_contains($_SERVER["REQUEST_URI"], "bad") ? 500 : 204);');
do $hookPort = 19000 + random_int(0, 999); while ($busy = @fsockopen('127.0.0.1', $hookPort));
$hookServer = proc_open(['php', '-S', "127.0.0.1:$hookPort", '-t', $hookDir], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes2);
register_shutdown_function(function () use ($hookServer, $hookLog, $hookDir) { proc_terminate($hookServer); @unlink($hookLog); @unlink("$hookDir/index.php"); @rmdir($hookDir); });
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $hookPort); $i++) usleep(100000);
$hook = $anna->call('hook.save', $on + ['url' => "http://127.0.0.1:$hookPort/", 'events' => ['order.opened', 'order.sent', 'booking.created']]);
ok('a webhook, with its secret', strlen($hook['secret'] ?? '') === 40, $hook);
ok('a test', $anna->call('hook.test', $on + ['id' => $hook['id']])['status'] === 204);
$new = ['name' => 'Web', 'phone' => '333', 'reference' => 'web-1', 'lines' => [['item' => $cola, 'qty' => 2, 'price' => 1]]];
$d = $v1('orders', $new);
ok('an order from another program, at the price of the menu', $d['http'] === 201 && $d['order']['totals']['total'] === 600 && $d['order']['kind'] === 'takeaway' && $d['order']['reference'] === 'web-1', $d);
$again = $v1('orders', $new);
ok('the same reference is the same order', $again['http'] === 200 && $again['order']['id'] === $d['order']['id'] && count($again['order']['lines']) === 1, $again);
ok('more dishes', count($v1("orders/{$d['order']['id']}/lines", ['lines' => [['item' => $cola, 'qty' => 1]]])['order']['lines']) === 2);
ok('the open orders', in_array($d['order']['id'], array_column($v1('orders')['orders'], 'id'), true));
ok('a booking', $v1('bookings', ['name' => 'Bianchi', 'people' => 2, 'day' => $tomorrow, 'time' => '21:00'])['booking']['source'] === 'api');
err('an order of nobody', $v1('orders/999999'), 'not_found');
err('a path that is not there', $v1('nothing'), 'not_found');
usleep(400000);
$got = array_map(fn($x) => json_decode($x, true), array_filter(explode("\n", (string)file_get_contents($hookLog))));
ok('the webhook heard everything, in order', array_column($got, 'event') === ['ping', 'order.opened', 'order.sent', 'order.sent', 'booking.created'], array_column($got, 'event'));

// ---------------------------------------------------------------- fixed charges, a charge taken off, dishes at some times only, other currencies

(function () use ($anna, $lucab, $w, $c, $guest, $on, $vid, $v1, $page, $pdo, $dish, $cat, $pizze, $drinks, $marg, $cola, $codeOf): void {
    $before = (function () use ($anna, $vid) { $v = $anna->call('venue', null, ['id' => $vid])['venue']; return ['cover' => $v['cover'], 'service' => $v['service'], 'tips' => $v['tips']]; })();
    $room = $anna->call('room.save', $on + ['name' => 'Dehors', 'w' => 24, 'h' => 16])['id'];
    $rooms = $anna->call('room.layout', $on + ['id' => $room, 'tables' => array_map(fn($n) => ['name' => "D$n", 'places' => 4, 'chairs' => 4, 'shape' => 'square', 'x' => 6 * $n - 5, 'y' => 2, 'w' => 4, 'h' => 4, 'angle' => 0], [1, 2, 3])])['rooms'];
    [$d1, $d2, $d3] = array_column(array_values(array_filter($rooms, fn($r) => $r['id'] === $room))[0]['tables'], 'id');
    $fees = fn(array $list) => $anna->call('bill.settings', $on + ['cover' => 200, 'service' => 10, 'tips' => true, 'fees' => $list]);
    err('a fixed charge has a name', $fees([['name' => ' ', 'kind' => 'person', 'amount' => 100]]), 'fee_name_required');
    err('and an amount', $fees([['name' => 'Pane', 'kind' => 'person', 'amount' => 0]]), 'fee_amount_required');
    err('and is for a person or for the bill', $fees([['name' => 'Pane', 'kind' => 'dish', 'amount' => 100]]), 'bad_request');
    ok('two fixed charges', $fees([['name' => 'Pane', 'name2' => 'Bread', 'kind' => 'person', 'amount' => 100], ['name' => 'Musica <b>', 'kind' => 'bill', 'amount' => 500]])['ok']);
    $have = $anna->call('venue', null, ['id' => $vid])['venue']['fees'];
    ok('each with its number', array_column($have, 'id') === [1, 2] && $have[0]['name2'] === 'Bread', $have);
    $anna->call('bill.settings', $on + ['cover' => 200, 'service' => 10, 'tips' => true]);
    ok('who does not know them leaves them there', count($v1('venue')['venue']['fees']) === 2);
    [, $html] = $page('m/da-anna', 'it');
    ok('they are on the public menu, as the law wants', str_contains($html, "Coperto: 2,00\u{A0}€ a persona.") && str_contains($html, "Pane: 1,00\u{A0}€ a persona.") && str_contains($html, "Musica &lt;b&gt;: 5,00\u{A0}€ per tutto il conto."), substr($html, -1500));
    ok('also in the second language', str_contains($page('m/da-anna?lang=en', 'en')[1], 'Bread: €1.00 per person.'));

    $id = $w->call('order.open', $on + ['table' => $d1, 'people' => 3])['order']['id'];
    $o = $w->call('order.send', $on + ['id' => $id, 'lines' => [['item' => $cola, 'qty' => 4, 'person' => 0], ['item' => $cola, 'qty' => 1, 'person' => 1]]])['order'];
    ok('the total: 15 + covers 6 + bread 3 + music 5 + service 1.50', $o['totals']['total'] === 3050 && $o['totals']['fees'] === 800 && $o['perPerson'] === 300 && array_column($o['charges'], 'amount', 'key') === ['cover' => 600, 'f1' => 300, 'f2' => 500, 'service' => 150], $o['totals']);
    $anna->call('bill.settings', $on + ['cover' => 0, 'service' => 0, 'tips' => true, 'fees' => []]);
    $b = $c->call('bill', null, $on + ['id' => $id]);
    ok('a table keeps the charges of when it sat down', $b['order']['totals']['total'] === 3050 && $anna->call('venue', null, ['id' => $vid])['venue']['fees'] === []);
    ok('the parts of the people add up', array_sum(array_column($b['persons'], 'amount')) === 3050 && array_column($b['persons'], 'amount') === [1237, 907, 906], $b['persons']);
    ok('the taxes too', array_sum(array_column($b['taxes'], 'gross')) === 3050, $b['taxes']);
    $charge = function (Browser $who, string $key, bool $off) use ($on, &$id): array { return $who->call('bill.charge', $on + ['id' => $id, 'key' => $key, 'off' => $off]); };
    err('a waiter does not take the cover off', $charge($w, 'cover', true), 'forbidden');
    err('nor a customer', $charge($guest, 'cover', true), 'unauthenticated');
    err('one that is not there', $charge($c, 'f9', true), 'not_found');
    $o = $charge($c, 'cover', true)['order'];
    ok('the till does', $o['totals']['total'] === 2450 && $o['totals']['covers'] === 0 && $o['cover'] === 0 && $o['perPerson'] === 100 && $o['charges'][0]['off'], $o['totals']);
    $o = $charge($c, 'service', true)['order'];
    ok('and the service', $o['totals']['total'] === 2300 && (float)$o['service'] === 0.0, $o['totals']);
    $b = $c->call('bill', null, $on + ['id' => $id]);
    ok('everything still adds up', array_sum(array_column($b['persons'], 'amount')) === 2300 && array_sum(array_column($b['taxes'], 'gross')) === 2300, $b['persons']);
    ok('put back', $charge($c, 'cover', false)['order']['totals']['total'] === 2900 && $charge($c, 'service', false)['order']['totals']['total'] === 3050);
    $charge($c, 'f2', true);
    $n = $w->call('order.split', $on + ['id' => $id, 'table' => $d2, 'people' => 1, 'persons' => [1], 'lines' => array_values(array_map(fn($l) => ['id' => $l['id'], 'qty' => 1], array_filter($b['order']['lines'], fn($l) => $l['person'] === 1)))]);
    $new = array_values(array_filter($w->call('floor', null, $on)['orders'], fn($x) => $x['table'] === $d2))[0] ?? null;
    ok('who moves to another table keeps the charges, and what was taken off', $new && $new['total'] === 300 + 200 + 100 + 30, $new ?? $n);
    $two = $c->call('bill.pay', $on + ['id' => $id, 'kind' => 'dishes', 'method' => 'cash', 'lines' => [['id' => $b['order']['lines'][0]['id'], 'qty' => 2]], 'covers' => 1]);
    ok('two colas and one cover, with the bread: 6 + 0.60 + 3', $two['amount'] === 960, $two['amount'] ?? $two);
    $c->call('bill.pay', $on + ['id' => $id, 'kind' => 'full', 'method' => 'cash']);
    err('what is paid is not taken off', $charge($c, 'cover', true), 'charge_paid');
    $c->call('bill.close', $on + ['id' => $id]);
    err('nor from a closed bill', $charge($c, 'cover', true), 'order_closed');

    // the customers read what is added to their dishes
    $fees([['name' => 'Pane', 'name2' => 'Bread', 'kind' => 'person', 'amount' => 100], ['name' => 'Musica', 'kind' => 'bill', 'amount' => 500]]);
    $qr = $codeOf(array_values(array_filter($anna->call('table.codes', null, $on)['tables'], fn($x) => $x['id'] === $d3))[0]['url']);
    $id = $w->call('order.open', $on + ['table' => $d3, 'people' => 2])['order']['id'];
    $d = $guest->call('guest.order', ['token' => $qr, 'lines' => [['item' => $cola, 'qty' => 1]]]);
    ok('the page of the table says them one by one', $d['people'] === 2 && $d['dishes'] === 300 && array_column($d['charges'], 'amount', 'key') === ['cover' => 400, 'f1' => 200, 'f2' => 500, 'service' => 30] && $d['total'] === 1430 && !isset($d['charges'][0]['off']), $d);
    $charge($c, 'cover', true);
    $d = $guest->call('guest.table', null, ['token' => $qr]);
    ok('without what was taken off', $d['total'] === 1030 && !in_array('cover', array_column($d['charges'], 'key'), true), $d);

    // a dish at some times only
    $now = new DateTimeImmutable('now', new DateTimeZone('Europe/Rome'));
    $all = range(0, 6);
    $shut = [['days' => $all, 'from' => $now->modify('+2 hours')->format('H:i'), 'to' => $now->modify('+3 hours')->format('H:i')]];
    $open = [['days' => $all, 'from' => $now->modify('-1 hour')->format('H:i'), 'to' => $now->modify('+1 hour')->format('H:i')]];
    $save = fn(?array $times) => $anna->call('item.save', ['id' => $marg, 'times' => $times] + $dish + $on);
    $ofAll = fn(?array $times) => $anna->call('category.save', ['id' => $pizze, 'times' => $times] + $cat + $on);
    err('a time without days', $save([['days' => [], 'from' => '12:00', 'to' => '15:00']]), 'times_days');
    err('a time that is not one', $save([['days' => $all, 'from' => '12:00', 'to' => '25:00']]), 'times_invalid');
    err('nothing between from and to', $save([['days' => $all, 'from' => '12:00', 'to' => '12:00']]), 'times_invalid');
    $ask = fn(array $more = []) => $guest->call('guest.order', ['token' => $qr, 'lines' => [['item' => $marg, 'qty' => 1, 'options' => [['Formato', 'Media']]]]]);
    $ofAll($shut);
    err('not at this time, says its category', $ask(), 'item_not_now');
    ok('the page says when', str_contains($page('m/da-anna', 'it')[1], 'Si ordina ' . $shut[0]['from'] . '–' . $shut[0]['to']));
    ok('the waiter can', isset($w->call('order.send', $on + ['id' => $id, 'lines' => [['item' => $marg, 'qty' => 1, 'options' => [['Formato', 'Media']]]]])['order']));
    $save([]);
    ok('a dish that is always there, in a category that is not', isset($ask()['lines']), $ask());
    ok('and it is written', str_contains($page('m/da-anna', 'it')[1], 'Si ordina a ogni ora'));
    $ofAll(null);
    $save($shut);
    err('a dish with its own times', $ask(), 'item_not_now');
    $save($open);
    ok('at its time', isset($ask()['lines']));
    $menu = $w->call('menu', null, $on);
    ok('the app knows them', array_column($menu['items'], 'times', 'id')[$marg] === $open && array_column($menu['categories'], 'times', 'id')[$pizze] === null && array_column($menu['items'], 'times', 'id')[$cola] === null, $menu['items']);
    $save($shut);
    $line = [['item' => $marg, 'qty' => 1, 'options' => [['Formato', 'Media']]]];
    err('another program neither', $v1('orders', ['name' => 'Web', 'lines' => $line]), 'item_not_now');
    ok('unless it says so', $v1('orders', ['name' => 'Web', 'lines' => $line, 'force' => true])['http'] === 201);
    ok('a takeaway is for when it is collected', $v1('orders', ['name' => 'Web', 'due' => $now->modify('+150 minutes')->format('H:i'), 'lines' => $line])['http'] === 201);
    $save(null);

    // the other currencies
    $venue = $anna->call('venue', null, ['id' => $vid])['venue'];
    $currency = fn(string $x) => $anna->call('venue.save', ['id' => $vid, 'currency' => $x] + $venue);
    foreach (['JPY' => "¥300", 'KWD' => "KWD\u{A0}0.300", 'INR' => '₹3.00', 'EUR' => '€3.00'] as $x => $says) ok("prices in $x", ($currency($x)['ok'] ?? false) && str_contains($page('m/da-anna?lang=en', 'en')[1], $says));
    foreach ($w->call('floor', null, $on)['orders'] as $x) if (in_array($x['table'], [$d1, $d2, $d3], true) || $x['name'] === 'Web') $c->call('bill.close', $on + ['id' => $x['id'], 'unpaid' => true]);
    $anna->call('bill.settings', $on + $before + ['fees' => []]);
})();
preg_match('/^t=(\d+),v1=([0-9a-f]{64})$/', $got[1]['signature'], $m);
ok('and can trust it', hash_equals(hash_hmac('sha256', "$m[1].{$got[1]['body']}", $hook['secret']), $m[2]) && json_decode($got[1]['body'], true)['data']['number'] === $d['order']['number'] && json_decode($got[1]['body'], true)['data']['code'] === $d['order']['code'], $got[1]);
$anna->call('hook.save', $on + ['id' => $hook['id'], 'url' => "http://127.0.0.1:$hookPort/bad", 'events' => ['order.opened'], 'active' => true]);
$v1('orders', ['name' => 'Web 2', 'phone' => '333']);
usleep(200000);
$q = $pdo->query('SELECT tries, next_at > UTC_TIMESTAMP() AS later FROM ob_webhook_queue')->fetchAll(PDO::FETCH_ASSOC);
ok('an answer that is not good is tried again later', count($q) === 1 && (int)$q[0]['tries'] === 1 && (int)$q[0]['later'] === 1, $q);
$boss->call('admin.user.save', ['id' => $anna->call('auth.me')['user']['id'], 'canApi' => false]);
err('without the permission the keys stop', $v1('menu'), 'key_invalid');
$boss->call('admin.user.save', ['id' => $anna->call('auth.me')['user']['id'], 'canApi' => true]);
$pdo->exec("UPDATE ob_api_keys SET minute_at = '" . gmdate('Y-m-d H:i:00') . "', minute_n = 500");
ok('a key has its limit', in_array($v1('menu')['error'] ?? '', ['slow_down', ''], true));
$anna->call('key.delete', $on + ['id' => $anna->call('open-api', null, $on)['keys'][0]['id']]);
err('a deleted key', $v1('menu'), 'key_invalid');
$safe = shell_exec('OPENBISTRO_CREDENTIALS=' . escapeshellarg(dirname(__DIR__) . '/credentials-sample.php') . ' php -r ' . escapeshellarg('require ' . var_export(dirname(__DIR__) . '/lib/bootstrap.php', true) . '; foreach (["http://example.com/", "https://127.0.0.1/", "https://10.0.0.1/", "https://169.254.169.254/", "https://[::1]/", "https://localhost/", "https://user@1.1.1.1/", "https://1.1.1.1:8080/", "https://1.1.1.1/"] as $u) echo hook_target($u) ? "y" : "n";'));
ok('webhooks never reach a private network', $safe === 'nnnnnnnny', $safe);

// ---------------------------------------------------------------- statistics

$today = $c->call('bills', null, $on)['today'];
err('not for the staff', $w->call('stats', null, $on + ['from' => $today, 'to' => $today]), 'unauthenticated');
$s = $anna->call('stats', null, $on + ['from' => $today, 'to' => $today]);
$closed = $c->call('bills', null, $on)['closed'];
ok('the takings of the day', $s['totals']['revenue'] === array_sum(array_column($closed, 'total')) && $s['totals']['orders'] === count($closed) && $s['totals']['tips'] === 158 && $s['days'][0]['revenue'] === $s['totals']['revenue'], $s['totals']);
ok('every rate, that adds up to the takings', array_sum(array_column($s['taxes'], 'gross')) === $s['totals']['revenue'] && array_column($s['taxes'], 'rate') === [22, 11, 10, null], $s['taxes']);
ok('what sells', $s['dishes'][0]['qty'] >= $s['dishes'][1]['qty'] && array_sum(array_column($s['categories'], 'amount')) === array_sum(array_column($s['dishes'], 'amount')), $s['dishes']);
ok('nothing about a single person', !preg_match('/Marta|Sofia/', json_encode($s)));
err('a year at most', $anna->call('stats', null, $on + ['from' => '2020-01-01', 'to' => $today]), 'date_invalid');
foreach (['days', 'dishes', 'bills', 'taxes'] as $what) ok("the file of the $what", (function () use ($anna, $port, $vid, $today, $what) {
    $c = curl_init("http://127.0.0.1:$port/openbistro/api/index.php?r=stats.csv&venue=$vid&from=$today&to=$today&what=$what&lang=it");
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ['Cookie: ' . implode('; ', array_map(fn($k, $v) => "$k=$v", array_keys($anna->cookies), $anna->cookies))]]);
    $csv = (string)curl_exec($c);
    return str_starts_with($csv, "\u{FEFF}") && substr_count($csv, "\n") >= 2 && str_contains($csv, ',');
})());

// ---------------------------------------------------------------- shifts

$staffIds = array_column($anna->call('venue', null, ['id' => $vid])['venue']['staff'], 'id', 'name');
$shift = ['member' => $marta, 'days' => ['2027-01-04', '2027-01-05'], 'kind' => 'work', 'starts' => '18:00', 'ends' => '01:00', 'pause' => 30, 'role' => 'waiter', 'note' => ''];
err('waiters do not plan', $w->call('shift.save', $shift + $on), 'unauthenticated');
ok('two evenings at once', $anna->call('shift.save', $shift + $on)['ok']);
$range = $on + ['from' => '2027-01-04', 'to' => '2027-01-10'];
$d = $anna->call('shifts', null, $range);
ok('they end after midnight, without the break', count($d['shifts']) === 2 && $d['shifts'][0]['minutes'] === 390 && $d['shifts'][0]['published'] === false, $d['shifts']);
ok('the staff does not see them yet', $w->call('shifts', null, $range)['shifts'] === []);
err('nobody is in two places', $anna->call('shift.save', ['days' => ['2027-01-04'], 'starts' => '23:00', 'ends' => '02:00'] + $shift + $on), 'shift_overlap');
err('also after midnight', $anna->call('shift.save', ['days' => ['2027-01-05'], 'starts' => '00:30', 'ends' => '03:00'] + $shift + $on), 'shift_overlap');
err('nor at work on a day off', $anna->call('shift.save', ['days' => ['2027-01-04'], 'kind' => 'off'] + $shift + $on), 'shift_overlap');
ok('a day off', $anna->call('shift.save', ['days' => ['2027-01-06'], 'kind' => 'off'] + $shift + $on)['ok']);
ok('published', $anna->call('shift.publish', $range)['published'] === 3 && count($w->call('shifts', null, $range)['shifts']) === 3);
ok('the week copied onto the next', $anna->call('shift.copy', $on + ['from' => '2027-01-04', 'to' => '2027-01-11', 'days' => 7])['copied'] === 3 && $anna->call('shift.copy', $on + ['from' => '2027-01-04', 'to' => '2027-01-11', 'days' => 7])['copied'] === 0);
$id = $d['shifts'][0]['id'];
$anna->call('shift.save', ['id' => $id, 'days' => ['2027-01-04'], 'starts' => '17:00'] + $shift + $on);
$rev = $w->call('shifts', null, $range)['rev'];
ok('nothing new since', $w->call('shifts', null, $range + ['rev' => $rev])['same'] ?? false);
ok('a changed shift is to publish again', count($w->call('shifts', null, $range)['shifts']) === 2);
ok('deleted', $anna->call('shift.delete', $on + ['id' => $id])['ok'] && count($anna->call('shifts', null, $range)['shifts']) === 2);

// ---------------------------------------------------------------- administrators

ok('the numbers', ($o = $boss->call('admin.overview'))['venues'] === 2 && $o['enabled'] === 1, $o);
ok('searching the venues', count($boss->call('admin.venues', null, ['q' => 'anna'])['venues']) === 1);
$boss->call('admin.venue.save', ['id' => $vid, 'status' => 'suspended']);
err('a suspended venue cannot be changed', $member($anna, ['name' => 'Zed', 'role' => 'waiter']), 'venue_suspended');
ok('but it can be seen', $anna->call('venue', null, ['id' => $vid])['venue']['status'] === 'suspended');
$boss->call('admin.venue.save', ['id' => $vid, 'status' => 'active']);
$annaId = $anna->call('auth.me')['user']['id'];
err('an account with a venue is not deleted', $boss->call('admin.user.delete', ['id' => $annaId]), 'last_owner');
err('the master is safe', $boss->call('admin.user.save', ['id' => $boss->call('auth.me')['user']['id'], 'status' => 'disabled']), 'master_protected');
$brunoId = $bruno->call('auth.me')['user']['id'];
$boss->call('admin.user.save', ['id' => $brunoId, 'status' => 'disabled', 'reason' => 'Spam']);
ok('a blocked account is out', $bruno->call('auth.me')['user'] === null);
ok('and told why', str_contains(mails(), 'Reason: Spam'));
ok('what the boss did is in the log', (int)$pdo->query("SELECT COUNT(*) FROM ob_admin_log WHERE action IN ('venue.save', 'user.save', 'request.decide')")->fetchColumn() === 8);

// ---------------------------------------------------------------- what the privacy notice promises to delete

$anna->call('member.invite', ['venue' => $vid, 'id' => $carlo, 'email' => 'carlo@example.com']);
$pdo->exec("UPDATE ob_members SET invite_expires = '2020-01-01 00:00:00' WHERE id = $carlo");
$pdo->exec("INSERT INTO ob_users (email, created_at) VALUES ('half@example.com', '2020-01-01 00:00:00')");
$pdo->exec("INSERT INTO ob_admin_log (action, created_at) VALUES ('old', '2020-01-01 00:00:00')");
$anon->call('auth.code', ['email' => 'tidy@example.com']);
ok('old invitations, unfinished accounts and the old log go away', (int)$pdo->query("SELECT (SELECT COUNT(*) FROM ob_members WHERE invite_email = 'carlo@example.com') + (SELECT COUNT(*) FROM ob_users WHERE email = 'half@example.com') + (SELECT COUNT(*) FROM ob_admin_log WHERE action = 'old')")->fetchColumn() === 0);

// ---------------------------------------------------------------- the end

ok('Luca becomes an owner', $member($anna, ['id' => $luca, 'name' => 'Luca', 'role' => 'owner', 'active' => true])['ok']);
ok('so Anna can go', $anna->call('auth.export')['venues'][0]['role'] === 'owner' && $anna->call('auth.delete', [])['ok']);
ok('with everything of hers', (int)$pdo->query("SELECT (SELECT COUNT(*) FROM ob_users WHERE email = 'anna@example.com') + (SELECT COUNT(*) FROM ob_requests WHERE city = 'Modena') + (SELECT COUNT(*) FROM ob_members WHERE id = $aid)")->fetchColumn() === 0);
err('deleting asks for the name', $lucab->call('venue.delete', ['id' => $vid, 'name' => 'da anna']), 'name_mismatch');
ok('and then everything goes', $lucab->call('venue.delete', ['id' => $vid, 'name' => 'Da Anna'])['venues'] === [] && (int)$pdo->query("SELECT COUNT(*) FROM ob_members WHERE venue_id = $vid")->fetchColumn() === 0);
err('an unknown action', $anon->call('nothing'), 'not_found');
// ---------------------------------------------------------------- the pages, and where their links go

$seen = $broken = [];
$todo = ['?lang=en', '?lang=it'];
while (($page = array_shift($todo)) !== null) {
    if (isset($seen[$page])) continue;
    $c = curl_init("http://127.0.0.1:$port/openbistro/$page");
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20]);
    $html = (string)curl_exec($c);
    $seen[$page] = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    if ($seen[$page] !== 200) $broken[] = "$seen[$page] $page";
    if (!str_contains((string)curl_getinfo($c, CURLINFO_CONTENT_TYPE), 'text/html') || str_starts_with($page, 'app/')) continue;
    preg_match_all('/(?:href|src|poster)="([^"]*)"/', $html, $m);
    foreach ($m[1] as $to) {
        $to = html_entity_decode($to);
        if (preg_match('~^(https?:|mailto:|data:|#|\.\./)~', $to)) continue; // elsewhere
        if (preg_match('/[\s<>]/', $to)) $broken[] = "$page -> $to";
        else $todo[] = preg_replace('~^\./|#.*$~', '', $to);
    }
}
ok('every page opens, and no link is broken', count($seen) > 60 && !$broken, $broken ?: count($seen));

ok('no PHP errors', !preg_match('/PHP (Warning|Notice|Fatal|Deprecated)|OpenBistro API:/', mails(), $m), $m);

echo $bad ? "$bad of $n failed\n" : "All $n checks passed\n";
exit($bad ? 1 : 0);
