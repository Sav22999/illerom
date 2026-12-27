<?php
/**
 * Tests of the API, against a real server and a real database that is emptied every time:
 *
 *   OPENBISTRO_CREDENTIALS=/path/to/test-credentials.php php tools/test-api.php
 *
 * The file is a credentials.php with $debug = true, $mail_config = false, a database whose name ends in "_test" and
 * $master_emails = ['boss@example.com']. The sign-in codes and the links are read from the emails in the log of the server.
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
$server = proc_open(['php', '-d', 'error_log=' . $log, '-d', 'log_errors=1', '-S', "127.0.0.1:$port", '-t', dirname(__DIR__, 2)], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes, null, ['PHP_CLI_SERVER_WORKERS' => '6'] + getenv());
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
ok('it lists who has a PIN', array_column($d['device']['staff'], 'name') === ['Carlo', 'Luca', 'Marta'], $d);
ok('and says no more of them', array_keys($d['device']['staff'][0]) === ['id', 'name', 'role', 'job']);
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

$web = ['slug' => 'Da Anna!', 'public' => true, 'index' => true, 'about' => 'Cucina di casa', 'lang' => 'it', 'lang2' => 'en', 'soldOutHide' => false, 'hours' => array_fill(0, 7, [['12:00', '15:00'], ['19:00', '01:00']])] + $on;
ok('no public page before', $page('m/da-anna')[0] === 404);
err('overlapping hours', $anna->call('menu.settings', ['hours' => array_fill(0, 7, [['12:00', '15:00'], ['14:00', '23:00']])] + $web), 'hours_invalid');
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
ok('what the boss did is in the log', (int)$pdo->query("SELECT COUNT(*) FROM ob_admin_log WHERE action IN ('venue.save', 'user.save', 'request.decide')")->fetchColumn() === 5);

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
ok('no PHP errors', !preg_match('/PHP (Warning|Notice|Fatal|Deprecated)|OpenBistro API:/', mails(), $m), $m);

echo $bad ? "$bad of $n failed\n" : "All $n checks passed\n";
exit($bad ? 1 : 0);
