<?php
/**
 * OpenBistro — VAT and other taxes on the dishes: for who runs the venue, never shown on the public menu.
 * A price is always the one the customer pays, tax included; the part without tax is worked out from it. It is a
 * reckoning to keep an eye on things, not a fiscal document.
 *
 * Route:  taxes.save (every rate of the venue at once)
 *
 * The rate of a dish is its own, or the one of its category, or the main one of the venue. It is written in the order
 * together with the price: changing a rate later does not change the past.
 */

declare(strict_types=1);

const MAX_TAXES = 12;

function taxes_of(array $v): array
{
    return array_map(fn($x) => ['id' => (int)$x['id'], 'name' => $x['name'], 'rate' => (float)$x['rate'], 'main' => (int)$x['id'] === (int)$v['tax_id']], q('SELECT * FROM ' . t('taxes') . ' WHERE venue_id = ? ORDER BY sort, id', [$v['id']])->fetchAll());
}

/** The rate for the first of these ids that is still there: [name, rate], or ['', null] when none has been chosen. */
function tax_for(array $v, ...$ids): array
{
    static $all = [];
    $all[$v['id']] ??= array_column(taxes_of($v), null, 'id');
    foreach ([...$ids, $v['tax_id']] as $id) if ($id !== null && isset($all[$v['id']][(int)$id])) return [$all[$v['id']][(int)$id]['name'], $all[$v['id']][(int)$id]['rate']];
    return ['', null];
}

/** The id of a rate as it is chosen for a dish or a category; null follows the category, or the venue. */
function tax_input(array $b, array $v): ?int
{
    if (empty($b['tax'])) return null;
    $id = (int)$b['tax'];
    if (!q('SELECT 1 FROM ' . t('taxes') . ' WHERE id = ? AND venue_id = ?', [$id, $v['id']])->fetchColumn()) fail('not_found', 404);
    return $id;
}

/** What is without tax in an amount that includes it. */
function without_tax(int $gross, float $rate): int
{
    return (int)round($gross / (1 + $rate / 100));
}

const NO_TAX = '|'; // the key of what has no rate

function tax_key(string $name, $rate): string
{
    return $rate === null ? NO_TAX : (float)$rate . '|' . $name;
}

/**
 * How the total of an order is divided among the rates: [key => amount with tax]. $dishes: the same, only for the dishes.
 * The service follows the dishes, the cover and the fixed charges have the rate of the venue, a discount takes from each in proportion.
 */
function tax_parts(array $o, array $dishes): array
{
    $sums = bill_sums($o, array_sum($dishes));
    $all = $dishes;
    if ($sums['service']) foreach (split($sums['service'], $dishes) as $k => $n) $all[$k] += $n;
    if ($sums['covers'] + $sums['fees']) {
        $k = tax_key($o['tax_name'], $o['tax_rate']);
        $all[$k] = ($all[$k] ?? 0) + $sums['covers'] + $sums['fees'];
    }
    if ($sums['discount']) foreach (split($sums['discount'], $all) as $k => $n) $all[$k] -= $n;
    return $all;
}

/** [key => amount with tax] as rows to read, the highest rate first; what has no rate is last, with nothing worked out. */
function tax_rows(array $parts): array
{
    $out = [];
    foreach ($parts as $key => $gross) {
        if (!$gross) continue;
        [$rate, $name] = explode('|', (string)$key, 2);
        $net = $rate === '' ? null : without_tax($gross, (float)$rate);
        $out[] = ['name' => $name, 'rate' => $rate === '' ? null : (float)$rate, 'gross' => $gross, 'net' => $net, 'tax' => $net === null ? null : $gross - $net];
    }
    usort($out, fn($a, $b) => ($b['rate'] ?? -1) <=> ($a['rate'] ?? -1));
    return $out;
}

function order_taxes(array $o, array $lines): array
{
    $dishes = [];
    foreach ($lines as $l) if (!in_array($l['status'], ['asked', 'cancelled'], true)) $dishes[$k] = ($dishes[$k = tax_key($l['tax_name'], $l['tax_rate'])] ?? 0) + (int)$l['price'] * (int)$l['qty'];
    return tax_rows(tax_parts($o, $dishes));
}

function taxes_route(string $r): void
{
    if ($r !== 'taxes.save') return; // {venue, taxes: [{id?, name, rate, main}]}: the ones left out go away
    $u = writer();
    $out = atomic(function () use ($u): array {
        [$v] = lock_venue(venue_id(), $u, 'venue.edit');
        $have = array_map('intval', q('SELECT id FROM ' . t('taxes') . ' WHERE venue_id = ?', [$v['id']])->fetchAll(PDO::FETCH_COLUMN));
        $keep = [];
        $main = null;
        foreach (rows(body(), 'taxes', MAX_TAXES) as $i => $x) {
            if (!is_array($x)) fail('bad_request', 422);
            $name = str_replace('|', '/', s($x, 'name', 40));
            $rate = $x['rate'] ?? null;
            if ($name === '') fail('tax_name_required', 422);
            if ((!is_int($rate) && !is_float($rate)) || $rate < 0 || $rate > 100) fail('tax_rate_invalid', 422);
            $id = (int)($x['id'] ?? 0);
            if ($id) {
                if (!in_array($id, $have, true) || in_array($id, $keep, true)) fail('not_found', 404);
                q('UPDATE ' . t('taxes') . ' SET name = ?, rate = ?, sort = ? WHERE id = ?', [$name, round((float)$rate, 2), $i, $id]);
            } else {
                q('INSERT INTO ' . t('taxes') . ' (venue_id, name, rate, sort) VALUES (?,?,?,?)', [$v['id'], $name, round((float)$rate, 2), $i]);
                $id = (int)db()->lastInsertId();
            }
            $keep[] = $id;
            if (!empty($x['main'])) $main = $id;
        }
        if ($gone = array_diff($have, $keep)) {
            $in = implode(',', $gone);
            foreach (['categories', 'items'] as $table) q('UPDATE ' . t($table) . " SET tax_id = NULL WHERE tax_id IN ($in)"); // they follow the category, or the venue, again
            q('DELETE FROM ' . t('taxes') . " WHERE id IN ($in)");
        }
        q('UPDATE ' . t('venues') . ' SET tax_id = ? WHERE id = ?', [$main, $v['id']]);
        touch_venue((int)$v['id']);
        return taxes_of(['tax_id' => $main] + $v);
    });
    send_json(['ok' => true, 'taxes' => $out]);
}
