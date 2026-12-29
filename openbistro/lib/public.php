<?php
/** OpenBistro — what the public pages (m/, t/) share: their texts, the amounts, the opening hours, the menu drawn as HTML. No sign-in here. */

declare(strict_types=1);

require_once __DIR__ . '/icons.php';
require_once __DIR__ . '/bootstrap.php';

const PUBLIC_TEXTS = [
    'en' => [
        'menu' => 'Menu', 'skip' => 'Skip to the menu', 'lang' => 'Language', 'theme' => 'Theme', 'call' => 'Call', 'site' => 'Website', 'map' => 'See on the map',
        'open_now' => 'Open now, until {t}', 'closed_now' => 'Closed now', 'opens' => 'Closed now, opens at {t}', 'hours' => 'Opening hours', 'closed' => 'Closed', 'closed_today' => 'Closed today', 'special' => 'Special openings and closings', 'months' => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
        'sold_out' => 'Sold out for today', 'allergens' => 'Allergens', 'none' => 'none', 'ask' => 'ask the staff', 'filter' => 'Allergies and diet', 'without' => 'Hide the dishes with', 'only' => 'Show only',
        'filter_note' => 'The dishes marked “ask the staff” stay on the list: the venue has not declared their allergens yet.', 'nothing' => 'No dish matches these choices.',
        'allergy_note' => 'The venue writes this information. If you have an allergy, always tell the staff before ordering.', 'frozen_note' => 'Made with an ingredient that was frozen.', 'categories' => 'Categories',
        'made' => 'Made with', 'privacy' => 'Privacy', 'staff' => 'Staff', 'empty' => 'The menu will be here soon.', 'nf_title' => 'This menu is not here', 'nf_text' => 'The address may have changed, or the venue has taken the page down. Ask the staff.', 'nf_home' => 'What is OpenBistro?',
        'desc' => 'The menu of {v}: dishes, prices and allergens.', 'choice' => 'choose one', 'book' => 'Book a table', 'cover' => 'Cover charge: {n} per person.', 'fee_person' => '{f}: {n} per person.', 'fee_bill' => '{f}: {n} for the whole bill.', 'when' => 'Can be ordered', 'always' => 'at any time', 'service' => 'Service: {n}% of the dishes.',
        'al' => ['gluten' => 'gluten', 'crustaceans' => 'crustaceans', 'eggs' => 'eggs', 'fish' => 'fish', 'peanuts' => 'peanuts', 'soy' => 'soy', 'milk' => 'milk', 'nuts' => 'tree nuts', 'celery' => 'celery', 'mustard' => 'mustard', 'sesame' => 'sesame', 'sulphites' => 'sulphites', 'lupin' => 'lupin', 'molluscs' => 'molluscs'],
        'tag' => ['vegetarian' => 'Vegetarian', 'vegan' => 'Vegan', 'spicy' => 'Spicy', 'frozen' => 'Frozen ingredient', 'homemade' => 'Homemade', 'new' => 'New'],
        'days' => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    ],
    'it' => [
        'menu' => 'Menu', 'skip' => 'Vai al menu', 'lang' => 'Lingua', 'theme' => 'Tema', 'call' => 'Chiama', 'site' => 'Sito web', 'map' => 'Vedi sulla mappa',
        'open_now' => 'Aperto ora, fino alle {t}', 'closed_now' => 'Ora è chiuso', 'opens' => 'Ora è chiuso, apre alle {t}', 'hours' => 'Orari di apertura', 'closed' => 'Chiuso', 'closed_today' => 'Oggi chiuso', 'special' => 'Aperture e chiusure straordinarie', 'months' => ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'],
        'sold_out' => 'Esaurito per oggi', 'allergens' => 'Allergeni', 'none' => 'nessuno', 'ask' => 'chiedi allo staff', 'filter' => 'Allergie e dieta', 'without' => 'Nascondi i piatti con', 'only' => 'Mostra solo',
        'filter_note' => 'I piatti con «chiedi allo staff» restano in elenco: il locale non ha ancora dichiarato i loro allergeni.', 'nothing' => 'Nessun piatto corrisponde a queste scelte.',
        'allergy_note' => 'Queste informazioni le scrive il locale. Se hai un’allergia, dillo sempre allo staff prima di ordinare.', 'frozen_note' => 'Preparato con un ingrediente surgelato.', 'categories' => 'Categorie',
        'made' => 'Fatto con', 'privacy' => 'Privacy', 'staff' => 'Staff', 'empty' => 'Il menu arriva presto.', 'nf_title' => 'Questo menu non c’è', 'nf_text' => 'L’indirizzo potrebbe essere cambiato, oppure il locale ha tolto la pagina. Chiedi allo staff.', 'nf_home' => 'Che cos’è OpenBistro?',
        'desc' => 'Il menu di {v}: piatti, prezzi e allergeni.', 'choice' => 'a scelta', 'book' => 'Prenota un tavolo', 'cover' => 'Coperto: {n} a persona.', 'fee_person' => '{f}: {n} a persona.', 'fee_bill' => '{f}: {n} per tutto il conto.', 'when' => 'Si ordina', 'always' => 'a ogni ora', 'service' => 'Servizio: {n}% sui piatti.',
        'al' => ['gluten' => 'glutine', 'crustaceans' => 'crostacei', 'eggs' => 'uova', 'fish' => 'pesce', 'peanuts' => 'arachidi', 'soy' => 'soia', 'milk' => 'latte', 'nuts' => 'frutta a guscio', 'celery' => 'sedano', 'mustard' => 'senape', 'sesame' => 'sesamo', 'sulphites' => 'solfiti', 'lupin' => 'lupini', 'molluscs' => 'molluschi'],
        'tag' => ['vegetarian' => 'Vegetariano', 'vegan' => 'Vegano', 'spicy' => 'Piccante', 'frozen' => 'Ingrediente surgelato', 'homemade' => 'Fatto in casa', 'new' => 'Novità'],
        'days' => ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'],
    ],
];
const SYMBOLS = ['EUR' => '€', 'USD' => '$', 'GBP' => '£', 'AUD' => 'A$', 'BRL' => 'R$', 'CAD' => 'CA$', 'JPY' => '¥', 'MXN' => 'MX$', 'PLN' => 'zł', 'CZK' => 'Kč', 'HUF' => 'Ft', 'TRY' => '₺', 'RON' => 'lei', 'INR' => '₹', 'KRW' => '₩', 'ILS' => '₪', 'UAH' => '₴', 'VND' => '₫', 'PHP' => '₱', 'THB' => '฿', 'NZD' => 'NZ$', 'HKD' => 'HK$', 'CNY' => 'CN¥'];

/** An amount as it is written in a language: €12.50, 12,50 €. */
function money(int $n, string $cur, string $lang): string
{
    $d = CURRENCY_DIGITS[$cur] ?? 2;
    $sym = SYMBOLS[$cur] ?? $cur;
    if ($lang === 'en') return $sym . (mb_strlen($sym) > 2 ? "\u{A0}" : '') . number_format($n / 10 ** $d, $d, '.', ',');
    return number_format($n / 10 ** $d, $d, ',', '.') . "\u{A0}" . $sym;
}

/** The languages a page can be read in: those of the menu, and the two of the page itself. */
function page_langs(array $v): array
{
    return array_values(array_unique(array_filter([$v['lang'], $v['lang2'], ...LANGS])));
}

/** The language asked for: ?lang=, then the browser's, then the one of the menu. */
function page_lang(array $v): string
{
    $known = page_langs($v);
    $want = $_GET['lang'] ?? '';
    if (is_string($want) && in_array($want, $known, true)) return $want;
    foreach (explode(',', (string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')) as $x) if (in_array($l = strtolower(substr(trim($x), 0, 2)), $known, true)) return $l;
    return $known[0];
}

function language_name(string $l): string
{
    return ['bg' => 'Български', 'cs' => 'Čeština', 'da' => 'Dansk', 'de' => 'Deutsch', 'el' => 'Ελληνικά', 'en' => 'English', 'es' => 'Español', 'et' => 'Eesti', 'fi' => 'Suomi', 'fr' => 'Français', 'ga' => 'Gaeilge', 'hr' => 'Hrvatski', 'hu' => 'Magyar', 'it' => 'Italiano', 'ja' => '日本語', 'lt' => 'Lietuvių', 'lv' => 'Latviešu', 'mt' => 'Malti',
        'nl' => 'Nederlands', 'no' => 'Norsk', 'pl' => 'Polski', 'pt' => 'Português', 'ro' => 'Română', 'sk' => 'Slovenčina', 'sl' => 'Slovenščina', 'sq' => 'Shqip', 'sv' => 'Svenska', 'tr' => 'Türkçe', 'uk' => 'Українська', 'zh' => '中文'][$l] ?? $l;
}

/** [is it open?, until when or from when today (HH:MM) or null]; null when the venue has not written its hours. */
function open_now(array $v): ?array
{
    $now = venue_now($v);
    if (!array_filter(hours_of($v)) && !special_on($v, $now->format('Y-m-d'))) return null;
    $spans = [...openings($v, $now->modify('-1 day')), ...openings($v, $now)];
    foreach ($spans as [$a, $b]) if ($a <= $now && $now < $b) return [true, $b->format('H:i')];
    foreach ($spans as [$a]) if ($a > $now) return [false, $a->format('H:i')];
    return [false, null];
}

/** The day or the days of a special opening, to be read: "24 December", "24–26 December", "28 December – 6 January". */
function special_days(array $s, array $x): string
{
    [$a, $b] = array_map(fn($d) => [(int)substr($d, 8), $x['months'][(int)substr($d, 5, 2) - 1]], [$s['from'], $s['to']]);
    if ($s['from'] === $s['to']) return "$a[0]\u{A0}$a[1]";
    return substr($s['from'], 0, 7) === substr($s['to'], 0, 7) ? "$a[0]–$b[0]\u{A0}$b[1]" : "$a[0]\u{A0}$a[1] – $b[0]\u{A0}$b[1]";
}

/** The address of a file of the project, with its version. $up: the way back to the project folder. */
function asset(string $f, string $up): string
{
    return $up . $f . '?v=' . (@filemtime(dirname(__DIR__) . '/' . $f) ?: 1);
}

/** When a dish can be ordered, to be read: "12:00–15:00", or "Mon–Fri 12:00–15:00 · Sat, Sun 19:00–23:00". */
function times_text(array $times, array $x): string
{
    $short = array_map(fn($d) => mb_substr($d, 0, 3), $x['days']);
    return implode(' · ', array_map(function ($s) use ($short) {
        $runs = [];
        foreach ($s['days'] as $d) if ($runs && end($runs)[1] === $d - 1) $runs[array_key_last($runs)][1] = $d; else $runs[] = [$d, $d];
        $days = count($s['days']) === 7 ? '' : implode(', ', array_map(fn($r) => $short[$r[0]] . ($r[1] === $r[0] ? '' : ($r[1] === $r[0] + 1 ? ', ' : '–') . $short[$r[1]]), $runs)) . "\u{A0}";
        return $days . $s['from'] . '–' . $s['to'];
    }, $times));
}

/** The dishes, category by category. $order: with a button to order each one (the page of a table). */
function menu_html(array $menu, array $v, string $lang, array $x, string $up, string $dishLang, bool $order = false): string
{
    $o = '';
    $l = $dishLang === $lang ? '' : ' lang="' . e($dishLang) . '"';
    foreach ($menu as $c) {
        $o .= '<section class="cat" id="c' . $c['id'] . '" aria-labelledby="h' . $c['id'] . '"><h2 id="h' . $c['id'] . '"' . $l . '>' . e($c['name']) . '</h2>' . ($c['description'] !== '' ? '<p class="muted"' . $l . '>' . e($c['description']) . '</p>' : '') . ($c['times'] ? '<p class="when">' . icon_svg('clock') . '<span>' . $x['when'] . ' ' . e(times_text($c['times'], $x)) . '</span></p>' : '') . '<ul class="items">';
        foreach ($c['items'] as $i) {
            $o .= '<li class="item' . ($i['soldOut'] ? ' out' : '') . '" data-id="' . $i['id'] . '" data-al="' . ($i['allergens'] === null ? '?' : implode(' ', $i['allergens'])) . '" data-tags="' . implode(' ', $i['tags']) . '">';
            $o .= '<div class="it"><h3' . $l . '>' . e($i['name']) . '</h3>';
            if ($i['soldOut']) $o .= '<p class="gone">' . $x['sold_out'] . '</p>';
            elseif ($i['ownTimes']) $o .= '<p class="when">' . icon_svg('clock') . '<span>' . $x['when'] . ' ' . ($i['times'] ? e(times_text($i['times'], $x)) : $x['always']) . '</span></p>';
            if ($i['description'] !== '') $o .= '<p' . $l . '>' . e($i['description']) . '</p>';
            foreach ($i['options'] as $g) $o .= '<p class="opt"' . $l . '><b>' . e($g['name']) . ($g['many'] ? '' : ' (<span lang="' . $lang . '">' . $x['choice'] . '</span>)') . ':</b> ' . implode(' · ', array_map(fn($c) => e($c['name']) . ($c['price'] ? ' <span class="plus">+' . money($c['price'], $v['currency'], $lang) . '</span>' : ''), $g['choices'])) . '</p>';
            if ($i['tags']) $o .= '<p class="tags">' . implode('', array_map(fn($t) => '<span class="tag ' . $t . '">' . $x['tag'][$t] . '</span>', $i['tags'])) . '</p>';
            $o .= '<p class="al' . ($i['allergens'] === null ? ' ask' : '') . '"><b>' . $x['allergens'] . ':</b> ' . ($i['allergens'] === null ? $x['ask'] : ($i['allergens'] ? implode(', ', array_map(fn($a) => $x['al'][$a], $i['allergens'])) : $x['none'])) . '</p></div>';
            $o .= '<div class="side"><strong class="price">' . money($i['price'], $v['currency'], $lang) . '</strong>' . ($i['image'] ? '<img src="' . $up . e($i['image']) . '" width="112" height="112" loading="lazy" alt="">' : '') . ($order && !$i['soldOut'] ? '<span class="add" data-add="' . $i['id'] . '"></span>' : '') . '</div></li>';
        }
        $o .= '</ul></section>';
    }
    $second = $dishLang === $v['lang2'];
    $extra = array_filter([(int)$v['cover'] ? strtr($x['cover'], ['{n}' => money((int)$v['cover'], $v['currency'], $lang)]) : '', ...array_map(fn($f) => strtr($x['fee_' . $f['kind']], ['{f}' => e($second && $f['name2'] !== '' ? $f['name2'] : $f['name']), '{n}' => money($f['amount'], $v['currency'], $lang)]), fees_of($v)), (float)$v['service'] ? strtr($x['service'], ['{n}' => rtrim(rtrim(number_format((float)$v['service'], 1, $lang === 'it' ? ',' : '.', ''), '0'), ',.')]) : '']);
    return $o . ($extra ? '<p class="extra">' . implode(' ', $extra) . '</p>' : '');
}

/** The headers of a public page, its <head> and its top bar. $o: title, description, index (bool), canonical, up, theme (where the theme chosen on this page is kept, when it is not the one of the app), extra (more of the head). */
function page_top(string $lang, array $x, array $o): void
{
    header('Vary: Accept-Language');
    header('Content-Language: ' . $lang);
    header('Cache-Control: no-cache');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('X-Frame-Options: SAMEORIGIN');
    header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
    if (empty($o['index'])) header('X-Robots-Tag: noindex');
    $up = $o['up'];
    echo '<!doctype html><html lang="' . e($lang) . '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>' . e($o['title']) . '</title><meta name="description" content="' . e($o['description']) . '">'
        . (empty($o['index']) ? '<meta name="robots" content="noindex">' : '') . '<meta name="theme-color" content="#fbf7f0" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#12201f" media="(prefers-color-scheme: dark)">'
        . '<link rel="icon" href="' . $up . 'favicon.ico" sizes="48x48"><link rel="icon" href="' . $up . 'icons/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="' . $up . 'icons/apple-touch-icon.png">'
        . '<script src="' . asset('assets/theme.js', $up) . '"' . (isset($o['theme']) ? ' data-key="' . $o['theme'] . '"' : '') . '></script><link rel="preload" href="' . $up . 'assets/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>'
        . '<link rel="stylesheet" href="' . asset('../assets/sav/sav.css', $up) . '"><link rel="stylesheet" href="' . asset('assets/base.css', $up) . '"><link rel="stylesheet" href="' . asset('assets/public.css', $up) . '">' . ($o['extra'] ?? '') . '</head><body>';
}

/** The end of a public page: who made it, the choice of the theme, the scripts ($more: those of this page alone). */
function page_end(string $lang, array $x, string $up, array $more = []): void
{
    echo '<footer class="end"><p><a class="made" href="' . $up . ($lang === 'it' ? '?lang=it' : '?lang=en') . '"><img src="' . $up . 'icons/icon.svg" width="28" height="28" alt=""><span>' . $x['made'] . ' <b>OpenBistro</b></span></a></p><p><a href="' . $up . 'privacy.html' . ($lang === 'it' ? '' : '#en') . '">' . $x['privacy'] . '</a><span data-theme="' . $x['theme'] . '"></span></p></footer>'
        . '<script defer src="' . asset('../assets/sav/sav.js', $up) . '" data-flag-base="' . $up . '../assets/sav/flags/1.0.0/"></script><script type="module" src="' . asset('assets/public.js', $up) . '"></script>' . implode('', array_map(fn($f) => '<script type="module" src="' . asset($f, $up) . '"></script>', $more)) . '</body></html>';
}

/** A page that is not there (or not any more). */
function page_missing(string $up): void
{
    $lang = lang();
    $x = PUBLIC_TEXTS[$lang];
    http_response_code(404);
    page_top($lang, $x, ['title' => $x['nf_title'] . ' · OpenBistro', 'description' => $x['nf_text'], 'up' => $up]);
    echo '<main id="main" class="page missing"><img src="' . $up . 'icons/icon.svg" width="72" height="72" alt=""><h1>' . $x['nf_title'] . '</h1><p>' . $x['nf_text'] . '</p><p><a class="button plain" href="' . $up . '">' . $x['nf_home'] . '</a></p></main>';
    page_end($lang, $x, $up);
    exit;
}

/** The venue behind an address, only while its menu is online. */
function public_venue(string $slug): ?array
{
    if (!preg_match('/^[a-z0-9-]{3,60}$/', $slug) || !credentials()) return null;
    return q('SELECT * FROM ' . t('venues') . " WHERE slug = ? AND menu_public = 1 AND status = 'active'", [$slug])->fetch() ?: null;
}

/** What comes after the folder of the script in the address: m/<this>. */
function page_path(string $folder): string
{
    $path = (string)parse_url((string)($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
    $at = strpos($path, "/$folder/");
    return $at === false ? '' : trim(rawurldecode(substr($path, $at + strlen($folder) + 2)), '/');
}

/** The head of a venue: name, where it is, whether it is open. */
function venue_head(array $v, string $lang, array $x, string $dishLang): string
{
    $kindIcon = ['restaurant' => 'utensils', 'pizzeria' => 'pizza', 'bar' => 'martini', 'cafe' => 'coffee', 'pub' => 'beer', 'streetfood' => 'truck'][$v['kind']] ?? 'store';
    $where = implode(', ', array_filter([$v['address'], $v['city']]));
    $o = '<span class="tile big c1" aria-hidden="true">' . icon_svg($kindIcon) . '</span><h1>' . e($v['name']) . '</h1>';
    if ($v['about'] !== '') $o .= '<p class="about"' . ($dishLang === $lang ? '' : ' lang="' . e($dishLang) . '"') . '>' . e($v['about']) . '</p>';
    $today = special_on($v, venue_now($v)->format('Y-m-d'));
    if (($s = open_now($v)) && !$s[0] && $today && !$today['hours']) $o .= '<p class="state off">' . $x['closed_today'] . ($today['note'] !== '' ? ': ' . e($today['note']) : '') . '</p>';
    elseif ($s) $o .= '<p class="state ' . ($s[0] ? 'on' : 'off') . '">' . strtr($x[$s[0] ? 'open_now' : ($s[1] ? 'opens' : 'closed_now')], ['{t}' => (string)$s[1]]) . '</p>';
    $links = [];
    if ($where !== '') $links[] = '<a href="https://www.openstreetmap.org/search?query=' . rawurlencode($v['name'] . ', ' . $where) . '" rel="noopener" target="_blank" title="' . $x['map'] . '">' . icon_svg('map-pin') . e($where) . '</a>';
    if ($v['phone']) $links[] = '<a href="tel:' . e((string)preg_replace('/[^\d+]/', '', $v['phone'])) . '" title="' . $x['call'] . '">' . icon_svg('phone') . e($v['phone']) . '</a>';
    if ($v['website']) $links[] = '<a href="' . e($v['website']) . '" rel="noopener nofollow" target="_blank">' . icon_svg('globe') . $x['site'] . '</a>';
    return $o . ($links ? '<p class="links">' . implode('', $links) . '</p>' : '');
}
