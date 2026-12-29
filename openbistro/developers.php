<?php
/** OpenBistro — the guide to the API and to the webhooks, in English only: the calls come from lib/open-api-spec.php, as openapi.json does. */

declare(strict_types=1);

require __DIR__ . '/lib/page.php';
require __DIR__ . '/lib/open-api-spec.php';

$e = static fn(string $s): string => htmlspecialchars($s, ENT_NOQUOTES);
$base = SITE_URL . 'api/v1';
$json = static fn(string $s): string => json_encode(json_decode($s, true), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: $s;
$slug = static fn(string $m, string $p): string => trim(strtolower($m) . preg_replace('/[^a-z]+/', '-', strtolower($p)), '-');
$scopes = ['menu.read' => 'Read the menu', 'menu.write' => 'Say what has run out', 'orders.read' => 'Read tables and orders', 'orders.write' => 'Send orders', 'bookings.read' => 'Read bookings, with the names and phone numbers of the customers', 'bookings.write' => 'Write bookings'];

page_open('en', 'developers.php', 'API and webhooks · OpenBistro for developers', 'Connect your website, your till or your own tools to a restaurant that uses OpenBistro: a JSON API with keys, and signed webhooks. Free and open source.', ['en']);
?>
<section><div class="in guide">
<nav class="toc" aria-label="On this page"><a href="#start">Getting started</a><a href="#calls">Calls</a><?php foreach (API_CALLS as [$m, $p, , $title]): ?><a class="sub" href="#<?= $slug($m, $p) ?>"><?= $e($title) ?></a><?php endforeach; ?><a href="#errors">Errors</a><a href="#webhooks">Webhooks</a></nav>
<div class="body">
    <h1>API and webhooks</h1>
    <p class="sub">Connect your website, your till or your own tools to a venue that uses OpenBistro. The same information is in <a href="api/v1/openapi.json">openapi.json</a>, for the programs that read it.</p>

    <section id="start">
        <h2>Getting started</h2>
        <ol>
            <li>An administrator of OpenBistro enables your account. For now this is done one account at a time: ask through the <a href="https://www.saveriomorelli.com/contact-me/email/">contact form</a>.</li>
            <li>In the app, the owner of the venue opens <b>API and webhooks</b> and creates a key, choosing what it may do. The key is shown once.</li>
            <li>Every call carries the key in the <code>Authorization</code> header.</li>
        </ol>
        <sav-code-block language="bash" no-line-numbers><pre>curl <?= $base ?>/venue \
  -H "Authorization: Bearer obk_…"</pre></sav-code-block>
        <ul>
            <li>A key belongs to one venue. Keep it on your server: never in a web page or in an app.</li>
            <li>Bodies and answers are JSON. An answer always has <code>ok</code>; when it is <code>false</code>, <code>error</code> says why.</li>
            <li>Amounts are whole numbers in the smallest unit of the currency: <code>1250</code> is 12.50&nbsp;€. Prices include taxes.</li>
            <li>Dates are in UTC (<code>2027-01-09T19:30:00Z</code>); <code>day</code> and <code>time</code> follow the clock of the venue. A day of work ends at 5 in the morning.</li>
            <li>A key can make 120 calls a minute: <code>RateLimit-Remaining</code> says how many are left.</li>
            <li>Every answer carries the version of OpenBistro in <code>OpenBistro-Version</code>. New fields can appear at any time: ignore the ones you do not know.</li>
        </ul>
        <h3>What a key may do</h3>
        <div class="scroll"><table><thead><tr><th>Permission</th><th>It allows to</th></tr></thead><tbody><?php foreach ($scopes as $k => $x): ?><tr><td><code><?= $k ?></code></td><td><?= $x ?></td></tr><?php endforeach; ?></tbody></table></div>
    </section>

    <section id="calls">
        <h2>Calls</h2>
        <p>All of them begin with <code><?= $base ?></code>.</p>
<?php foreach (API_CALLS as [$m, $p, $scope, $title, $text, $query, $body, $answer]): ?>
        <article id="<?= $slug($m, $p) ?>">
            <h3><?= $e($title) ?></h3>
            <p class="call"><b class="<?= strtolower($m) ?>"><?= $m ?></b> <code><?= $p ?></code><?= $scope !== '' ? " <span>needs <code>$scope</code></span>" : ' <span>any key</span>' ?></p>
            <p><?= $e($text) ?></p>
<?php if ($query): ?>            <div class="scroll"><table><thead><tr><th>Parameter</th><th></th></tr></thead><tbody><?php foreach ($query as $k => $x): ?><tr><td><code><?= $k ?></code></td><td><?= $e($x) ?></td></tr><?php endforeach; ?></tbody></table></div>
<?php endif; if ($body !== null): ?>            <sav-code-block language="json" label="Body" no-line-numbers wrap><pre><?= $e($json($body)) ?></pre></sav-code-block>
<?php endif; ?>            <sav-code-block language="json" label="Answer" no-line-numbers wrap><pre><?= $e($answer) ?></pre></sav-code-block>
        </article>
<?php endforeach; ?>
    </section>

    <section id="errors">
        <h2>Errors</h2>
        <div class="scroll"><table><thead><tr><th>Status</th><th>error</th><th>What to do</th></tr></thead><tbody><?php foreach (API_ERRORS as [$n, $codes, $x]): ?><tr><td><?= $n ?></td><td><?= implode(' ', array_map(fn($c) => '<code>' . $e($c) . '</code>', explode(', ', $codes))) ?></td><td><?= $e($x) ?></td></tr><?php endforeach; ?></tbody></table></div>
    </section>

    <section id="webhooks">
        <h2>Webhooks</h2>
        <p>Instead of asking again and again, let OpenBistro call you: a <code>POST</code> with JSON to an HTTPS address of yours, moments after something happens.</p>
        <div class="scroll"><table><thead><tr><th>Event</th><th>When, and what is in <code>data</code></th></tr></thead><tbody><?php foreach (HOOK_EVENTS as $k => $x): ?><tr><td><code><?= $k ?></code></td><td><?= $e($x[0]) ?><br><?= implode(' ', array_map(fn($c) => str_contains($c, ' ') ? "$c." : "<code>$c</code>", $x[1])) ?></td></tr><?php endforeach; ?></tbody></table></div>
        <p><code>seats</code> are the places of a shared table, <code>null</code> elsewhere; <code>table</code> is <code>null</code> for a takeaway. <code>number</code> begins again after the last one, which is 9999 or more, as the venue has chosen; <code>code</code> is the same number as customers read it.</p>
        <sav-code-block language="json" label="What arrives" no-line-numbers wrap><pre>{
  "event": "order.closed",
  "venue": 7,
  "created": "2027-01-09T21:40:12+00:00",
  "data": { "order": 181, "number": 12, "code": "00-12", "table": "4", "seats": null, "people": 5, "total": 12400, "tips": 0 }
}</pre></sav-code-block>
        <ul>
            <li>Answer with any 2xx status within 8 seconds, and do the long work afterwards.</li>
            <li>Without a good answer OpenBistro tries again after 1 minute, 5 minutes, half an hour, 2 hours and 12 hours; after 50 failures in a row the webhook is switched off.</li>
            <li>The same call can arrive twice, or in another order: <code>OpenBistro-Delivery</code> is the number of the delivery, always the same when it is tried again.</li>
        </ul>
        <h3>Checking that it comes from OpenBistro</h3>
        <p>The header <code>OpenBistro-Signature</code> looks like <code>t=1799530812,v1=5257a8…</code>: <code>v1</code> is the HMAC-SHA256 of the time, a dot and the body as it arrived, made with the secret of the webhook.</p>
        <sav-code-block language="php" filename="webhook.php" no-line-numbers wrap><pre>&lt;?php
$body = file_get_contents('php://input');
parse_str(str_replace(',', '&amp;', $_SERVER['HTTP_OPENBISTRO_SIGNATURE'] ?? ''), $s);
$good = hash_hmac('sha256', ($s['t'] ?? '') . '.' . $body, $secret);

if (!hash_equals($good, $s['v1'] ?? '') || abs(time() - (int)$s['t']) &gt; 300) {
    http_response_code(401);
    exit;
}
$event = json_decode($body, true);</pre></sav-code-block>
        <sav-code-block language="js" filename="webhook.js" no-line-numbers wrap><pre>import { createHmac, timingSafeEqual } from 'node:crypto';

// body: the text as it arrived, before JSON.parse
function comesFromOpenBistro(body, header, secret) {
  const { t, v1 = '' } = Object.fromEntries(header.split(',').map((x) =&gt; x.split('=')));
  const good = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
  return good.length === v1.length &amp;&amp; timingSafeEqual(Buffer.from(good), Buffer.from(v1)) &amp;&amp; Math.abs(Date.now() / 1000 - t) &lt; 300;
}</pre></sav-code-block>
    </section>
</div>
</div></section>
<?php page_close('en');
