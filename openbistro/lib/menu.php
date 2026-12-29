<?php
/**
 * OpenBistro — the menu: categories, dishes, variants, photos, allergens, what has run out, and what the public sees.
 *
 * Routes:  menu (everything, for the staff), menu.settings (the public page), category.save, category.delete, item.save,
 *          item.delete, item.image (adds or removes the photo), item.stock (has run out, is back), menu.sort
 */

declare(strict_types=1);

/** The fourteen of annex II of Regulation (EU) 1169/2011. */
const ALLERGENS = ['gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk', 'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'];
const ITEM_TAGS = ['vegetarian', 'vegan', 'spicy', 'frozen', 'homemade', 'new'];
const STATIONS = ['kitchen', 'bar', 'none'];
const MAX_CATEGORIES = 60;
const MAX_ITEMS = 1000;
const MAX_COURSES = 5;
const IMAGE_SIDE = 1200;    // px, the longest side of a photo as it is kept
const IMAGE_BYTES = 8000000;
const MENU_LANGS = ['bg', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'fi', 'fr', 'ga', 'hr', 'hu', 'it', 'ja', 'lt', 'lv', 'mt', 'nl', 'no', 'pl', 'pt', 'ro', 'sk', 'sl', 'sq', 'sv', 'tr', 'uk', 'zh'];
const FOREVER = '9999-12-31 00:00:00';
const MAX_TIMES = 6;        // of one dish, or of one category

/** When something can be ordered: [{days: [0 = Monday … 6 = Sunday], from, to}]; [] always; null: a dish follows its category, a category is always there. */
function times_of(?string $json): ?array
{
    return $json === null ? null : (json_decode($json, true) ?: []);
}

/** Is it a moment when it can be ordered? $at: in the time of the venue. A "to" that comes before the "from" is of the next day. */
function times_open(array $times, DateTimeImmutable $at): bool
{
    $day = (int)$at->format('N') - 1;
    $now = $at->format('H:i');
    foreach ($times as $x) {
        $today = in_array($day, $x['days'], true);
        if ($x['from'] < $x['to'] ? $today && $now >= $x['from'] && $now < $x['to'] : ($today && $now >= $x['from']) || (in_array(($day + 6) % 7, $x['days'], true) && $now < $x['to'])) return true;
    }
    return !$times;
}

function times_input(array $b): ?string
{
    if (($b['times'] ?? null) === null) return null;
    $out = [];
    foreach (rows($b, 'times', MAX_TIMES) as $x) {
        if (!is_array($x)) fail('bad_request', 422);
        $days = array_values(array_intersect(range(0, 6), array_filter(rows($x, 'days', 7), 'is_int')));
        if (!$days) fail('times_days', 422);
        foreach (['from', 'to'] as $k) if (!is_string($x[$k] ?? null) || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $x[$k])) fail('times_invalid', 422);
        if ($x['from'] === $x['to']) fail('times_invalid', 422);
        $out[] = ['days' => $days, 'from' => $x['from'], 'to' => $x['to']];
    }
    return json_encode($out);
}

function category_out(array $c): array
{
    return ['id' => (int)$c['id'], 'name' => $c['name'], 'description' => $c['description'], 'name2' => $c['name2'], 'description2' => $c['description2'], 'station' => $c['station'], 'course' => (int)$c['course'], 'tax' => $c['tax_id'] === null ? null : (int)$c['tax_id'], 'public' => (bool)$c['public'], 'times' => times_of($c['times'])];
}

function words(string $list): array
{
    return $list === '' ? [] : explode(',', $list);
}

/** null: available. 'today': back tomorrow by itself. 'off': until somebody says it is back. */
function sold_out(array $i): ?string
{
    if ($i['soldout_until'] === null || $i['soldout_until'] <= now_utc()) return null;
    return $i['soldout_until'] >= FOREVER ? 'off' : 'today';
}

function item_out(array $i): array
{
    return ['id' => (int)$i['id'], 'category' => (int)$i['category_id'], 'name' => $i['name'], 'description' => $i['description'], 'name2' => $i['name2'], 'description2' => $i['description2'], 'price' => (int)$i['price'], 'tax' => $i['tax_id'] === null ? null : (int)$i['tax_id'],
        'image' => image_url($i), 'allergens' => words($i['allergens']), 'allergensOk' => (bool)$i['allergens_ok'], 'tags' => words($i['tags']),
        'options' => json_decode((string)$i['options'], true) ?: [], 'ingredients' => json_decode((string)$i['ingredients'], true) ?: [], 'public' => (bool)$i['public'], 'active' => (bool)$i['active'], 'soldOut' => sold_out($i), 'soldOutHide' => (bool)$i['soldout_hide'], 'times' => times_of($i['times'])];
}

function menu_of(array $v): array
{
    return ['categories' => array_map('category_out', q('SELECT * FROM ' . t('categories') . ' WHERE venue_id = ? ORDER BY sort, id', [$v['id']])->fetchAll()),
        'items' => array_map('item_out', q('SELECT * FROM ' . t('items') . ' WHERE venue_id = ? ORDER BY sort, id', [$v['id']])->fetchAll())];
}

/** What anybody may see: only what is public, in the order of the menu; what has run out is in grey or missing, as the venue chose. $second: in the second language, where there is one. */
function public_menu(array $v, bool $second = false): array
{
    $m = menu_of($v);
    $say = fn(array $x, string $k) => $second && $x[$k . '2'] !== '' ? $x[$k . '2'] : $x[$k];
    $out = [];
    foreach ($m['categories'] as $c) {
        if (!$c['public']) continue;
        $items = array_values(array_filter($m['items'], fn($i) => $i['category'] === $c['id'] && $i['public'] && $i['active'] && !($i['soldOut'] && $i['soldOutHide'])));
        if (!$items) continue;
        $out[] = ['id' => $c['id'], 'name' => $say($c, 'name'), 'description' => $say($c, 'description'), 'times' => $c['times'] ?? [], 'items' => array_map(fn($i) => ['id' => $i['id'], 'name' => $say($i, 'name'), 'description' => $say($i, 'description'), 'price' => $i['price'], 'image' => $i['image'],
            'allergens' => $i['allergensOk'] ? $i['allergens'] : null, 'tags' => $i['tags'], 'options' => $i['options'], 'ingredients' => $i['ingredients'], 'soldOut' => $i['soldOut'] !== null, 'times' => $i['times'] ?? $c['times'] ?? [], 'ownTimes' => $i['times'] !== null && $i['times'] !== $c['times']], $items)];
    }
    return $out;
}

// ---------- The public page ----------

/** An address made of the name: "Trattoria da Anna" → trattoria-da-anna. */
function slug(string $s): string
{
    $s = strtr(mb_strtolower($s), ['à' => 'a', 'á' => 'a', 'â' => 'a', 'ä' => 'a', 'ã' => 'a', 'å' => 'a', 'æ' => 'ae', 'ç' => 'c', 'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e', 'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i', 'ñ' => 'n', 'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'ö' => 'o', 'õ' => 'o', 'ø' => 'o', 'œ' => 'oe', 'ß' => 'ss', 'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u', 'ý' => 'y', 'ł' => 'l', 'ś' => 's', 'š' => 's', 'ž' => 'z', 'ż' => 'z', 'č' => 'c', 'ř' => 'r', 'ě' => 'e', "'" => '', '’' => '']);
    return trim(substr(trim((string)preg_replace('/[^a-z0-9]+/', '-', $s), '-'), 0, 56), '-');
}

/** The first free address like $want. */
function free_slug(string $want, int $venueId): string
{
    $base = strlen($want) >= 3 ? $want : trim("venue-$want", '-');
    for ($n = 1; ; $n++) {
        $try = $n === 1 ? $base : "$base-$n";
        if (!q('SELECT 1 FROM ' . t('venues') . ' WHERE slug = ? AND id <> ?', [$try, $venueId])->fetchColumn()) return $try;
    }
}

function public_url(array $v): string
{
    return app_url() . 'm/' . $v['slug'];
}

/** The settings of the public side, for who edits them. */
function page_out(array $v): array
{
    return ['slug' => $v['slug'], 'url' => $v['slug'] ? public_url($v) : null, 'suggested' => $v['slug'] ?: free_slug(slug($v['name']), (int)$v['id']), 'public' => (bool)$v['menu_public'], 'index' => (bool)$v['menu_index'], 'about' => $v['about'], 'lang' => $v['lang'], 'lang2' => $v['lang2'],
        'soldOutHide' => (bool)$v['soldout_hide']];
}

/** Seven lists of ["HH:MM", "HH:MM"], Monday first. A time to that comes before the time from is of the next day. */
function hours_of(array $v): array
{
    $h = json_decode((string)$v['hours'], true);
    return is_array($h) && count($h) === 7 ? $h : array_fill(0, 7, []);
}

/** Has the venue written when it is open? Without it nobody can choose a time to book. */
function has_hours(array $v): bool
{
    return array_filter(hours_of($v)) || array_filter(array_column(specials_of($v), 'hours'));
}

function hours_input(array $b): string
{
    $days = rows($b, 'hours', 7);
    if (count($days) !== 7) fail('bad_request', 422);
    return json_encode(array_map('spans_input', $days));
}

/** The opening hours of one day: up to three stretches that do not overlap. */
function spans_input(mixed $spans): array
{
    if (!is_array($spans) || count($spans) > 3) fail('hours_invalid', 422);
    $day = [];
    foreach ($spans as $x) {
        if (!is_array($x) || count($x) !== 2) fail('hours_invalid', 422);
        [$from, $to] = array_values($x);
        foreach ([$from, $to] as $h) if (!is_string($h) || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $h)) fail('hours_invalid', 422);
        if ($from === $to) fail('hours_invalid', 422);
        $day[] = [$from, $to];
    }
    usort($day, fn($a, $b) => strcmp($a[0], $b[0]));
    for ($i = 1; $i < count($day); $i++) if ($day[$i][0] < $day[$i - 1][1] || $day[$i - 1][1] < $day[$i - 1][0]) fail('hours_invalid', 422);
    return $day;
}

const SPECIAL_MAX = 60;

/** A special opening or closing, among the others: no day has two. $was is the first day of the one that changes. */
function save_special(array $v, array $b, string $was): array
{
    $from = a_day(s($b, 'from', 10));
    $to = a_day(s($b, 'to', 10) ?: $from);
    $today = venue_now($v);
    if ($to < $from || $to < $today->format('Y-m-d') || $to > $today->modify('+2 years')->format('Y-m-d')) fail('special_dates', 422);
    $hours = empty($b['closed']) ? spans_input($b['hours'] ?? null) : [];
    if (empty($b['closed']) && !$hours) fail('hours_invalid', 422);
    $all = drop_special($v, $was);
    foreach ($all as $x) if ($x['from'] <= $to && $from <= $x['to']) fail('special_overlap', 409);
    if (count($all) >= SPECIAL_MAX) fail('special_many', 422);
    $all[] = ['from' => $from, 'to' => $to, 'hours' => $hours, 'note' => s($b, 'note', 80)];
    usort($all, fn($a, $b) => strcmp($a['from'], $b['from']));
    return $all;
}

/** The others, without the one that starts on $was ('' takes none away). */
function drop_special(array $v, string $was): array
{
    $all = specials_of($v);
    $left = array_values(array_filter($all, fn($x) => $x['from'] !== $was));
    if ($was !== '' && count($left) === count($all)) fail('not_found', 404);
    return $left;
}

/** The bookings to come from $from to $to that are outside the opening hours: nobody cancels them alone. */
function bookings_outside(array $v, string $from, string $to): array
{
    $out = [];
    $zone = new DateTimeZone($v['timezone']);
    foreach (q('SELECT at FROM ' . t('bookings') . " WHERE venue_id = ? AND status IN ('asked', 'confirmed') AND at > ? AND at >= ? AND at < ? ORDER BY at", [$v['id'], now_utc(), local_moment($v, $from, DAY_ENDS), local_moment($v, date('Y-m-d', strtotime("$to +1 day")), DAY_ENDS)])->fetchAll(PDO::FETCH_COLUMN) as $at) {
        $here = (new DateTimeImmutable($at, new DateTimeZone('UTC')))->setTimezone($zone);
        $day = $here->modify('-' . DAY_ENDS . ' hours'); // after midnight it is still the evening before
        foreach (openings($v, $day) as [$a, $b]) if ($a <= $here && $here < $b) continue 2;
        $out[] = $day->format('Y-m-d');
    }
    return $out;
}

// ---------- Photos ----------

function image_dir(int $venueId): string
{
    return dirname(__DIR__) . '/storage/' . $venueId . '/';
}

function image_url(array $i): ?string
{
    return $i['image'] ? 'storage/' . $i['venue_id'] . '/' . $i['image'] : null;
}

function drop_image(array $i): void
{
    if ($i['image'] && preg_match('/^[a-f0-9]{24}\.(webp|jpg)$/', $i['image'])) @unlink(image_dir((int)$i['venue_id']) . $i['image']);
}

/** Every photo of a venue that is going away. */
function drop_images(int $venueId): void
{
    foreach (glob(image_dir($venueId) . '*') ?: [] as $f) @unlink($f);
    @rmdir(image_dir($venueId));
}

/** The photo is always drawn again, smaller: nothing of the original file is kept (where it was taken, what else was inside). */
function store_image(int $venueId, string $data): string
{
    if (!function_exists('imagecreatefromstring')) fail('image_off', 503);
    if (!preg_match('#^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$#', $data, $m)) fail('image_invalid', 422);
    $bin = base64_decode($m[2], true);
    if ($bin === false || strlen($bin) > IMAGE_BYTES) fail('image_big', 422);
    $size = @getimagesizefromstring($bin);
    if (!$size || !in_array($size[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) fail('image_invalid', 422);
    if ($size[0] < 100 || $size[1] < 100 || $size[0] * $size[1] > 30000000) fail('image_size', 422);
    $src = @imagecreatefromstring($bin);
    if (!$src) fail('image_invalid', 422);
    $k = min(1, IMAGE_SIDE / max($size[0], $size[1]));
    $w = max(1, (int)round($size[0] * $k));
    $h = max(1, (int)round($size[1] * $k));
    $im = imagecreatetruecolor($w, $h);
    imagefill($im, 0, 0, imagecolorallocate($im, 255, 255, 255));
    imagecopyresampled($im, $src, 0, 0, 0, 0, $w, $h, $size[0], $size[1]);
    $dir = image_dir($venueId);
    if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) throw new RuntimeException('storage/ cannot be written');
    $webp = function_exists('imagewebp');
    $name = bin2hex(random_bytes(12)) . ($webp ? '.webp' : '.jpg');
    if (!($webp ? imagewebp($im, $dir . $name, 82) : imagejpeg($im, $dir . $name, 84))) throw new RuntimeException('the photo cannot be written');
    return $name;
}

// ---------- What comes from the forms ----------

function venue_category(int $id, array $v): array
{
    $c = q('SELECT * FROM ' . t('categories') . ' WHERE id = ? AND venue_id = ?', [$id, $v['id']])->fetch();
    if (!$c) fail('category_required', 422);
    return $c;
}

function venue_item(int $id, array $v): array
{
    $i = q('SELECT * FROM ' . t('items') . ' WHERE id = ? AND venue_id = ?', [$id, $v['id']])->fetch();
    if (!$i) fail('not_found', 404);
    return $i;
}

/** Codes of a known list, in its order. */
function codes(array $b, string $key, array $known): string
{
    return implode(',', array_values(array_intersect($known, array_filter(rows($b, $key, 40), 'is_string'))));
}

/** Variants and additions: groups of choices, one (a size) or many (additions), each with what it adds to the price. */
function options_input(array $b): ?string
{
    $out = [];
    foreach (rows($b, 'options', 12) as $g) {
        if (!is_array($g)) fail('bad_request', 422);
        $name = s($g, 'name', 60);
        if ($name === '') fail('option_name_required', 422);
        $many = !empty($g['many']);
        $choices = [];
        foreach (rows($g, 'choices', 30) as $c) {
            if (!is_array($c)) fail('bad_request', 422);
            $label = s($c, 'name', 60);
            if ($label === '') continue;
            if (in_array(mb_strtolower($label), array_map(fn($x) => mb_strtolower($x['name']), $choices), true)) fail('option_twice', 422);
            $choices[] = ['name' => $label, 'price' => amount($c['price'] ?? 0)];
        }
        if (!$choices) fail('option_empty', 422);
        if (in_array(mb_strtolower($name), array_map(fn($x) => mb_strtolower($x['name']), $out), true)) fail('option_twice', 422);
        $out[] = ['name' => $name, 'many' => $many, 'required' => !$many && !empty($g['required']), 'choices' => $choices];
    }
    return $out ? json_encode($out, JSON_UNESCAPED_UNICODE) : null;
}

/** The ingredients that a customer can ask to leave out. */
function ingredients_input(array $b): ?string
{
    $out = [];
    foreach (rows($b, 'ingredients', 30) as $x) {
        if (!is_string($x)) fail('bad_request', 422);
        $x = s(['x' => $x], 'x', 60);
        if ($x !== '') $out[mb_strtolower($x)] ??= $x;
    }
    return $out ? json_encode(array_values($out), JSON_UNESCAPED_UNICODE) : null;
}

/** Puts rows in the order given: only those of the venue; the ones left out keep their place at the end. */
function sort_rows(string $table, array $v, array $ids): void
{
    $have = array_map('intval', q('SELECT id FROM ' . t($table) . ' WHERE venue_id = ? ORDER BY sort, id', [$v['id']])->fetchAll(PDO::FETCH_COLUMN));
    $ids = array_values(array_unique(array_intersect(array_map('intval', $ids), $have)));
    $st = db()->prepare('UPDATE ' . t($table) . ' SET sort = ? WHERE id = ?');
    foreach ([...$ids, ...array_diff($have, $ids)] as $n => $id) $st->execute([$n + 1, $id]);
}

function next_sort(string $table, array $v): int
{
    return 1 + (int)q('SELECT MAX(sort) FROM ' . t($table) . ' WHERE venue_id = ?', [$v['id']])->fetchColumn();
}

// ---------- Routes ----------

/** A dish runs out, or comes back. $what: null (there is), 'today', 'off' (until somebody says so). */
function set_stock(array $v, array $i, $what, bool $hide): void
{
    if (!in_array($what, [null, 'today', 'off'], true)) fail('bad_request', 422);
    q('UPDATE ' . t('items') . ' SET soldout_until = ?, soldout_hide = ? WHERE id = ?', [$what === null ? null : ($what === 'today' ? end_of_day($v) : FOREVER), $what === null ? 0 : (int)$hide, $i['id']]);
    touch_venue((int)$v['id']);
}

function menu_route(string $r): void
{
    switch ($r) {
        case 'menu':
            only('GET');
            [$v, $m] = worker(venue_id(), 'menu.stock', false);
            same_revision($v);
            send_json(['ok' => true, 'rev' => (string)$v['rev']] + menu_of($v) + ['soldOutHide' => (bool)$v['soldout_hide'], 'lang2' => $v['lang2']] + (can($m['role'], 'menu.edit') ? ['page' => page_out($v), 'taxes' => taxes_of($v)] : []));

        case 'menu.settings': // {venue, slug, public, index, about, lang, lang2, soldOutHide}
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'menu.edit');
            $b = body();
            $slug = slug(s($b, 'slug', 80)) ?: slug($v['name']);
            if (strlen($slug) < 3) fail('slug_short', 422);
            $lang = s($b, 'lang', 2);
            $lang2 = s($b, 'lang2', 2);
            if (!in_array($lang, MENU_LANGS, true) || ($lang2 !== '' && (!in_array($lang2, MENU_LANGS, true) || $lang2 === $lang))) fail('bad_request', 422);
            atomic(function () use ($v, $b, $slug, $lang, $lang2): void {
                if (q('SELECT 1 FROM ' . t('venues') . ' WHERE slug = ? AND id <> ? FOR UPDATE', [$slug, $v['id']])->fetchColumn()) fail('slug_taken', 409);
                q('UPDATE ' . t('venues') . ' SET slug = ?, menu_public = ?, menu_index = ?, about = ?, lang = ?, lang2 = ?, soldout_hide = ?, rev = rev + 1 WHERE id = ?', [$slug, (int)!empty($b['public']), (int)!empty($b['index']), s($b, 'about', 400), $lang, $lang2, (int)!empty($b['soldOutHide']), $v['id']]);
            });
            send_json(['ok' => true, 'page' => page_out(venue_row((int)$v['id']))]);

        case 'hours.save': // {venue, hours: seven lists of [from, to], Monday first}
            $u = writer();
            $hours = hours_input(body());
            $v = atomic(function () use ($u, $hours): array {
                [$v] = lock_venue(venue_id(), $u, 'venue.edit');
                q('UPDATE ' . t('venues') . ' SET hours = ?, rev = rev + 1 WHERE id = ?', [$hours, $v['id']]);
                return venue_row((int)$v['id']);
            });
            $today = venue_now($v);
            send_json(['ok' => true, 'hours' => hours_of($v), 'outside' => bookings_outside($v, $today->format('Y-m-d'), $today->modify('+1 year')->format('Y-m-d'))]);

        case 'special.save': // {venue, was? (the first day of the one that changes), from, to, closed, hours: [[from, to]], note}
        case 'special.delete': // {venue, was}
            $u = writer();
            $b = body();
            $out = atomic(function () use ($r, $u, $b): array {
                [$v] = lock_venue(venue_id(), $u, 'menu.edit');
                $was = s($b, 'was', 10);
                if ($r === 'special.delete' && $was === '') fail('not_found', 404);
                $all = $r === 'special.save' ? save_special($v, $b, $was) : drop_special($v, $was);
                q('UPDATE ' . t('venues') . ' SET special = ?, rev = rev + 1 WHERE id = ?', [$all ? json_encode($all, JSON_UNESCAPED_UNICODE) : null, $v['id']]);
                $v = venue_row((int)$v['id']);
                return ['special' => specials_of($v), 'outside' => $r === 'special.save' ? bookings_outside($v, s($b, 'from', 10), s($b, 'to', 10) ?: s($b, 'from', 10)) : []];
            });
            send_json(['ok' => true] + $out);

        case 'category.save': // {venue, id?, name, description, station, course, tax, public, times}
            $u = writer();
            $b = body();
            $id = atomic(function () use ($u, $b): int {
                [$v] = lock_venue(venue_id(), $u, 'menu.edit');
                $in = ['name' => s($b, 'name', 80), 'description' => s($b, 'description', 300), 'name2' => s($b, 'name2', 80), 'description2' => s($b, 'description2', 300), 'tax_id' => tax_input($b, $v), 'station' => s($b, 'station', 10), 'course' => min(MAX_COURSES, max(1, (int)($b['course'] ?? 1))), 'public' => (int)!empty($b['public']), 'times' => times_input($b) === '[]' ? null : times_input($b)];
                if ($in['name'] === '') fail('category_name_required', 422);
                if (!in_array($in['station'], STATIONS, true)) fail('bad_request', 422);
                $id = (int)($b['id'] ?? 0);
                if ($id) {
                    if (!q('SELECT 1 FROM ' . t('categories') . ' WHERE id = ? AND venue_id = ?', [$id, $v['id']])->fetchColumn()) fail('not_found', 404);
                    q('UPDATE ' . t('categories') . ' SET name = ?, description = ?, name2 = ?, description2 = ?, tax_id = ?, station = ?, course = ?, public = ?, times = ? WHERE id = ?', [...array_values($in), $id]);
                } else {
                    if ((int)q('SELECT COUNT(*) FROM ' . t('categories') . ' WHERE venue_id = ?', [$v['id']])->fetchColumn() >= MAX_CATEGORIES) fail('too_many', 409);
                    q('INSERT INTO ' . t('categories') . ' (name, description, name2, description2, tax_id, station, course, public, times, venue_id, sort) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [...array_values($in), $v['id'], next_sort('categories', $v)]);
                    $id = (int)db()->lastInsertId();
                }
                touch_venue((int)$v['id']);
                return $id;
            });
            send_json(['ok' => true, 'id' => $id]);

        case 'category.delete': // with its dishes: the past orders keep what was ordered
            $u = writer();
            $gone = atomic(function () use ($u): array {
                [$v] = lock_venue(venue_id(), $u, 'menu.edit');
                $c = venue_category((int)(body()['id'] ?? 0), $v);
                $items = q('SELECT * FROM ' . t('items') . ' WHERE category_id = ?', [$c['id']])->fetchAll();
                q('DELETE FROM ' . t('categories') . ' WHERE id = ?', [$c['id']]);
                touch_venue((int)$v['id']);
                return $items;
            });
            array_map('drop_image', $gone);
            send_json(['ok' => true]);

        case 'item.save': // {venue, id?, category, name, description, price (tax included), tax, allergens, allergensOk, tags, options, ingredients, public, active, times}
            $u = writer();
            $b = body();
            $id = atomic(function () use ($u, $b): int {
                [$v] = lock_venue(venue_id(), $u, 'menu.edit');
                $c = venue_category((int)($b['category'] ?? 0), $v);
                $in = ['category_id' => $c['id'], 'name' => s($b, 'name', 100), 'description' => s($b, 'description', 500), 'name2' => s($b, 'name2', 100), 'description2' => s($b, 'description2', 500), 'price' => amount($b['price'] ?? null), 'tax_id' => tax_input($b, $v), 'allergens' => codes($b, 'allergens', ALLERGENS),
                    'allergens_ok' => (int)!empty($b['allergensOk']), 'tags' => codes($b, 'tags', ITEM_TAGS), 'options' => options_input($b), 'ingredients' => ingredients_input($b), 'public' => (int)!empty($b['public']), 'active' => (int)!empty($b['active']), 'times' => times_input($b)];
                if ($in['allergens'] !== '') $in['allergens_ok'] = 1;
                if ($in['name'] === '') fail('item_name_required', 422);
                $id = (int)($b['id'] ?? 0);
                if ($id) {
                    venue_item($id, $v);
                    q('UPDATE ' . t('items') . ' SET ' . implode(', ', array_map(fn($k) => "`$k` = ?", array_keys($in))) . ' WHERE id = ?', [...array_values($in), $id]);
                } else {
                    if ((int)q('SELECT COUNT(*) FROM ' . t('items') . ' WHERE venue_id = ?', [$v['id']])->fetchColumn() >= MAX_ITEMS) fail('too_many', 409);
                    $in += ['venue_id' => $v['id'], 'sort' => next_sort('items', $v), 'created_at' => now_utc()];
                    q('INSERT INTO ' . t('items') . ' (`' . implode('`, `', array_keys($in)) . '`) VALUES (' . implode(',', array_fill(0, count($in), '?')) . ')', array_values($in));
                    $id = (int)db()->lastInsertId();
                }
                touch_venue((int)$v['id']);
                return $id;
            });
            send_json(['ok' => true, 'id' => $id]);

        case 'item.delete':
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'menu.edit');
            $i = venue_item((int)(body()['id'] ?? 0), $v);
            q('DELETE FROM ' . t('items') . ' WHERE id = ?', [$i['id']]);
            drop_image($i);
            touch_venue((int)$v['id']);
            send_json(['ok' => true]);

        case 'item.image': // {venue, id, image: 'data:image/…' | '' (removes it)}
            $u = writer();
            [$v] = my_venue(venue_id(), $u, 'menu.edit');
            $i = venue_item((int)(body()['id'] ?? 0), $v);
            $data = body()['image'] ?? '';
            if (!is_string($data)) fail('bad_request', 422);
            $new = $data === '' ? null : store_image((int)$v['id'], $data);
            q('UPDATE ' . t('items') . ' SET image = ? WHERE id = ?', [$new, $i['id']]);
            drop_image($i);
            touch_venue((int)$v['id']);
            send_json(['ok' => true, 'image' => image_url(['image' => $new] + $i)]);

        case 'item.stock': // {venue, id, soldOut: null | 'today' | 'off', hide}: also with the PIN
            [$v] = worker(venue_id(), 'menu.stock');
            $b = body();
            $i = venue_item((int)($b['id'] ?? 0), $v);
            set_stock($v, $i, $b['soldOut'] ?? null, !empty($b['hide']));
            send_json(['ok' => true, 'item' => item_out(venue_item((int)$i['id'], $v))]);

        case 'menu.sort': // {venue, categories: [ids]} or {venue, items: [ids]}
            $u = writer();
            atomic(function () use ($u): void {
                [$v] = lock_venue(venue_id(), $u, 'menu.edit');
                foreach (['categories' => MAX_CATEGORIES, 'items' => MAX_ITEMS] as $k => $max) if (isset(body()[$k])) sort_rows($k, $v, array_filter(rows(body(), $k, $max), 'is_int'));
                touch_venue((int)$v['id']);
            });
            send_json(['ok' => true]);
    }
}
