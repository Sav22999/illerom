<?php
/**
 * OpenBistro — the bill for the customer, which is not a fiscal document: what it says about the venue, and its copy sent
 * by email as a PDF. The one that comes out of the printer is drawn by assets/bill.js: the two must say the same things.
 *
 * Routes:  slip.save (what it says about the venue), bill.mail (to the address a customer gives, which is not kept)
 */

declare(strict_types=1);

const SLIP_LONG = 330; // letters in a field of more lines: the same in assets/venues.js
const SLIP_SHOW = ['address', 'phone', 'email', 'website'];

/** What the printed bill says about the venue beside its name: the company, its VAT number, a few lines at the top and at the end, which contacts, and what the venue adds in the email. */
function slip_of(array $v): array
{
    return (json_decode((string)$v['slip'], true) ?: []) + ['company' => '', 'vat' => '', 'more' => '', 'foot' => '', 'mail' => '', 'show' => ['address', 'phone']];
}

function slip_input(array $b): string
{
    $rows = fn(string $k) => implode("\n", array_slice(array_filter(array_map(fn($x) => s(['x' => $x], 'x', SLIP_LONG), explode("\n", is_string($b[$k] ?? null) ? $b[$k] : '')), fn($x) => $x !== ''), 0, 8));
    return json_encode(['company' => s($b, 'company', 120), 'vat' => s($b, 'vat', 40), 'more' => $rows('more'), 'foot' => $rows('foot'), 'mail' => $rows('mail'), 'show' => array_values(array_intersect(SLIP_SHOW, array_filter(rows($b, 'show', count(SLIP_SHOW)), 'is_string')))], JSON_UNESCAPED_UNICODE);
}

// the same words as the app: tools/check-texts.mjs compares them with assets/i18n-work.js
const SLIP_TEXT = [
    'en' => [
        'table_n' => 'Table {name}', 'one_seat' => 'seat {n}', 'the_seats' => 'seats {n}', 'number_n' => 'No. {n}', 'your_number' => 'Your number', 'without_n' => 'No {x}', 'offered' => 'Offered', 'off_each' => '−{amount} each',
        'cover' => 'Cover charge', 'service' => 'Service', 'subtotal' => 'Subtotal', 'discount' => 'Discount', 'discount_pc' => '{n}% discount', 'total' => 'Total', 'to_pay_now' => 'Left to pay', 'vat_n' => 'VAT no. {n}', 'not_fiscal' => 'This is not a fiscal document',
        'slip_cash' => 'Paid in cash', 'slip_card' => 'Paid by card', 'slip_voucher' => 'Paid with a meal voucher', 'slip_other' => 'Paid in another way',
    ],
    'it' => [
        'table_n' => 'Tavolo {name}', 'one_seat' => 'posto {n}', 'the_seats' => 'posti {n}', 'number_n' => 'N. {n}', 'your_number' => 'Il tuo numero', 'without_n' => 'Senza {x}', 'offered' => 'Offerto', 'off_each' => '−{amount} l’uno',
        'cover' => 'Coperto', 'service' => 'Servizio', 'subtotal' => 'Subtotale', 'discount' => 'Sconto', 'discount_pc' => 'sconto {n}%', 'total' => 'Totale', 'to_pay_now' => 'Resta da pagare', 'vat_n' => 'P. IVA {n}', 'not_fiscal' => 'Documento non fiscale',
        'slip_cash' => 'Pagamento in contanti', 'slip_card' => 'Pagamento con carta', 'slip_voucher' => 'Pagamento con buono pasto', 'slip_other' => 'Pagamento con un altro metodo',
    ],
];
const SLIP_MONTHS = ['en' => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], 'it' => ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']];

/** The contacts of the venue that it wants on its bills. */
function slip_contacts(array $v): array
{
    $all = ['address' => implode(', ', array_filter([$v['address'], $v['city']])), 'phone' => $v['phone'], 'email' => $v['email'], 'website' => (string)preg_replace('~^https?://|/$~', '', (string)$v['website'])];
    return array_filter(array_intersect_key($all, array_flip(slip_of($v)['show'])), fn($x) => $x !== '');
}

/** 3–5, 8 */
function seat_list(array $seats): string
{
    $runs = [];
    foreach ($seats as $n) {
        if ($runs && end($runs)[1] === $n - 1) $runs[count($runs) - 1][1] = $n;
        else $runs[] = [$n, $n];
    }
    return implode(', ', array_map(fn($r) => $r[0] === $r[1] ? $r[0] : ($r[1] === $r[0] + 1 ? "$r[0], $r[1]" : "$r[0]–$r[1]"), $runs));
}

/** The bill $o (a row of orders) as a PDF, in English or Italian. */
function slip_pdf(array $v, array $row, string $lang): string
{
    require_once __DIR__ . '/pdf.php';
    require_once __DIR__ . '/public.php';
    $T = SLIP_TEXT[$lang];
    $o = order_out($row);
    $s = slip_of($v);
    $sum = $o['totals'];
    $pdf = new PdfSlip($v['name'] . ' · ' . $o['code'], $lang);
    $cur = isset(SYMBOLS[$v['currency']]) && !$pdf->has(SYMBOLS[$v['currency']]) ? '' : $v['currency'];
    $money = function (int $n) use ($cur, $v, $lang): string {
        if ($cur !== '') return ($n < 0 ? '-' : '') . money(abs($n), $cur, $lang);
        $d = CURRENCY_DIGITS[$v['currency']] ?? 2; // the symbol is not in the font: the code of the currency
        return ($n < 0 ? '-' : '') . ($lang === 'en' ? number_format(abs($n) / 10 ** $d, $d) : number_format(abs($n) / 10 ** $d, $d, ',', '.')) . ' ' . $v['currency'];
    };
    $number = fn(float $n) => str_replace('.', $lang === 'en' ? '.' : ',', (string)$n);

    $pdf->text($v['name'], 'center', 14, 'B');
    foreach (array_filter([$s['company'], ...array_values(slip_contacts($v)), $s['vat'] !== '' ? fill($T['vat_n'], ['n' => $s['vat']]) : '', ...explode("\n", $s['more'])], fn($x) => $x !== '') as $x) $pdf->text($x, 'center');
    $pdf->line();
    if ($o['tableName'] !== '' && $o['tableName'] !== null) {
        $seats = $o['seats'] ? ' · ' . fill($T[count($o['seats']) === 1 ? 'one_seat' : 'the_seats'], ['n' => seat_list($o['seats'])]) : '';
        $pdf->text(fill($T['table_n'], ['name' => $o['tableName']]) . $seats . ' · ' . fill($T['number_n'], ['n' => $o['code']]));
    } else {
        $pdf->text($T['your_number'], 'center');
        $pdf->text($o['code'], 'center', 26, 'B');
        if ($o['name'] !== '') $pdf->text($o['name']);
    }
    $at = (new DateTimeImmutable($row['closed_at'] ?? now_utc(), new DateTimeZone('UTC')))->setTimezone(new DateTimeZone($v['timezone']));
    $pdf->text($at->format('j') . ' ' . SLIP_MONTHS[$lang][(int)$at->format('n') - 1] . $at->format(' Y, H:i'));
    $pdf->line();
    foreach ($o['lines'] as $l) {
        if (in_array($l['status'], ['asked', 'cancelled'], true)) continue;
        $pdf->row($l['qty'] . ' × ' . $l['name'], $money($l['price'] * $l['qty']));
        $out = array_map(fn($x) => fill($T['without_n'], ['x' => preg_match('/^\p{Lu}\P{Lu}*$/u', $x) ? mb_strtolower(mb_substr($x, 0, 1)) . mb_substr($x, 1) : $x]), $l['leftOut']);
        $more = implode(' · ', [...array_map(fn($x) => $x['name'], $l['options']), ...$out]);
        if ($more !== '') $pdf->text($more, 'left', 8.5, 'R', 12);
        if ($l['full'] === null) continue;
        $cut = $l['cut'] === 'gift' ? $T['offered'] : ($l['cut'] === 'percent' ? '−' . (int)round(100 - $l['price'] / ($l['full'] ?: 1) * 100) . '%' : fill($T['off_each'], ['amount' => $money($l['full'] - $l['price'])]));
        $pdf->text($cut . ($l['cutReason'] !== '' ? ' · ' . $l['cutReason'] : '') . ' (' . $money($l['full'] * $l['qty']) . ')', 'left', 8.5, 'R', 12);
    }
    $pdf->line();
    foreach ($o['charges'] as $c) {
        if ($c['off'] || !$c['amount']) continue;
        $name = $c['name'] !== '' ? $c['name'] : $T[$c['key']];
        $pdf->row($c['kind'] === 'person' ? $o['people'] . ' × ' . $name : ($c['kind'] === 'percent' ? $name . ' ' . $number((float)$c['each']) . '%' : $name), $money($c['amount']));
    }
    if ($sum['discount']) {
        $pdf->row($T['subtotal'], $money($sum['total'] + $sum['discount']));
        $pdf->row($T['discount'], $money(-$sum['discount']));
        if ($row['discount_kind'] === 'percent') $pdf->text(fill($T['discount_pc'], ['n' => $row['discount']]), 'left', 8.5, 'R', 12);
    }
    $pdf->space(2);
    $pdf->row($T['total'], $money($sum['total']), 14, 'B');
    foreach ($o['payments'] as $p) if (!$p['voided']) $pdf->row($T['slip_' . $p['method']] ?? $T['slip_other'], $money($p['amount']));
    if ($o['status'] === 'open' && $sum['paid'] && $sum['rest']) $pdf->row($T['to_pay_now'], $money($sum['rest']));
    $pdf->line();
    foreach (array_filter(explode("\n", $s['foot']), fn($x) => $x !== '') as $x) $pdf->text($x, 'center');
    $pdf->text($T['not_fiscal'], 'center');
    return $pdf->pdf();
}

/** The email with the bill: it speaks for the venue, and who answers writes to the venue. */
function send_slip_mail(array $v, array $o, string $email, string $lang): void
{
    require_once __DIR__ . '/public.php';
    $T = mail_t($lang);
    $s = slip_of($v);
    $total = order_totals($o, lines_of((int)$o['id']))['total'];
    $vars = ['venue' => $v['name'], 'when' => when_text($v, $o['closed_at'] ?? now_utc(), $lang), 'total' => money($total, $v['currency'], $lang), 'number' => order_code($o), 'email' => $v['email']];
    $own = array_values(array_filter(explode("\n", $s['mail']), fn($x) => $x !== ''));
    $contacts = array_values(slip_contacts($v));
    $p = fn(string $x, string $style = '') => '<p style="margin:0 0 14px;' . $style . '">' . $x . '</p>';
    $blocks = [
        $p(e(fill($T['slip_body'], $vars))),
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;background:#FBF6EC;border-radius:10px"><tr><td style="padding:14px 18px;font-size:15px">' . e($T['slip_total']) . '<br><span style="font-size:13px;color:#5D6B6F">' . e(fill($T['slip_number'], $vars)) . '</span></td><td align="right" style="padding:14px 18px;font-size:24px;font-weight:800;white-space:nowrap">' . e($vars['total']) . '</td></tr></table>',
        $own ? $p(implode('<br>', array_map('e', $own))) : '',
        $p(e($T['slip_file']), 'color:#5D6B6F;font-size:13px'),
        $contacts ? '<p style="margin:18px 0 0;padding-top:16px;border-top:1px solid #EADFCB;font-size:13px;line-height:1.6;color:#5D6B6F"><b style="color:#1B2B30">' . e($v['name']) . '</b><br>' . implode('<br>', array_map('e', $contacts)) . '</p>' : '',
    ];
    $foot = fill($T['slip_foot'], $vars) . ' ' . fill($T[$v['email'] !== '' ? 'slip_answer' : 'slip_no_answer'], $vars);
    $text = implode("\n\n", array_filter([fill($T['slip_body'], $vars), $T['slip_total'] . ': ' . $vars['total'] . "\n" . fill($T['slip_number'], $vars), implode("\n", $own), $T['slip_file'], $contacts ? implode("\n", [$v['name'], ...$contacts]) : '', $foot]));
    queue_mail($email, '', fill($T['slip_subject'], $vars), mail_layout($lang, $T['slip_title'], $blocks, $v['name'], $foot), $text, 2880, [
        'from_name' => $v['name'] . ' · ' . APP_NAME, 'reply_to' => $v['email'], 'file' => slip_pdf($v, $o, $lang), 'file_name' => trim(($lang === 'it' ? 'conto-' : 'bill-') . trim(substr(slug($v['name']), 0, 40), '-') . '-' . $vars['number'], '-') . '.pdf',
    ]);
}

function slip_route(string $r): void
{
    switch ($r) {
        case 'slip.save': // {venue, company, vat, more, foot, mail (up to eight lines each), show: some of SLIP_SHOW}
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'venue.edit');
            q('UPDATE ' . t('venues') . ' SET slip = ? WHERE id = ?', [slip_input(body()), $v['id']]);
            touch_venue((int)$v['id']);
            send_json(['ok' => true, 'slip' => slip_of(venue_row((int)$v['id']))]);

        case 'bill.mail': // {venue, id, email, lang}: also a closed one, as when it is printed
            [$v] = worker(venue_id(), 'bill');
            $b = body();
            $o = venue_order((int)($b['id'] ?? 0), $v, false);
            $email = clean_email($b);
            $lang = in_array($b['lang'] ?? '', LANGS, true) ? $b['lang'] : 'en';
            if (!mail_settings() && !config_value('debug', false)) fail('mail_off', 503);
            if (too_many_attempts('slip', 6, 60, 'o' . $o['id']) || too_many_attempts('slip_venue', 300, 1440, 'v' . $v['id'])) fail('slow_down', 429);
            record_attempt('slip', 'o' . $o['id']);
            record_attempt('slip_venue', 'v' . $v['id']);
            send_slip_mail($v, $o, $email, $lang);
            send_json(['ok' => true, 'email' => $email]);
    }
}
