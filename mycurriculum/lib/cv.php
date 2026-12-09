<?php
/**
 * MyCurriculum — the CV document: cleaning what the editor sends, and the public copy.
 *
 * settings  { template, accent, font, langs[], defaultLang, public, hiddenLangs[], noPdfLangs[], pageNumbers, customLangs{code: {name, words}}, show{photo,email,phone,website,links,birth,location},
 *             sync (languages kept aligned: the same sections and entries everywhere), dictionary[] (words the spell check accepts) }
 * profile   { firstName, lastName, email, phone, website, birthDate, links[{label,url}] }   (shared by every language)
 * content   { <lang>: { headline, location, summary, fields[{id,label,value,show}], sections[], footer, outdated{}, review{} } }
 *             outdated { unit: lang }  this text changed in lang and was not updated here yet
 *             review   { unit: lang }  translated automatically from lang, not checked yet
 *             unit: headline | location | summary | footer | s:<section id> | i:<entry id> | f:<field id>
 * section   { id, type (timeline|skills|langs|list|text), kind, title, show, text, items[], scale (skills only: false = plain list),
 *             langShow (languages only: both|level|dots|none) }
 * timeline item { id, title, org, place, start, end, current, text, url, eqf (0 = none, 1–8), grade, show }
 * The ids of sections, entries and fields are the same in every language: they say which entry is the translation of
 * which, so a language can follow the others (assets/langsync.js).
 *
 * Everything the browser sends is rebuilt here field by field: unknown keys are dropped, strings are cut,
 * lists are capped. The public copy (web page and PDF) never contains what the owner chose to hide.
 */

declare(strict_types=1);

const TEMPLATES = ['classic', 'modern', 'minimal', 'elegant', 'banner', 'timeline', 'compact', 'studio', 'monogram', 'contrast', 'swiss'];
const SECTION_TYPES = ['timeline', 'skills', 'langs', 'list', 'text'];
const FONTS = ['sans', 'inter', 'opensans', 'sourcesans', 'montserrat', 'poppins', 'serif', 'lora', 'merriweather', 'garamond', 'baskerville', 'playfair']; // see FONTS in assets/cv.js
const SHOW_KEYS = ['photo', 'email', 'phone', 'website', 'links', 'birth', 'location'];

function str_of($v, int $max): string
{
    if (!is_string($v) && !is_numeric($v)) return '';
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string)$v) ?? '';
    $v = str_replace("\r\n", "\n", $v);
    return mb_substr(trim($v), 0, $max);
}

function bool_of($v): bool
{
    return $v === true || $v === 1 || $v === '1';
}

function list_of($v, int $max): array
{
    return is_array($v) ? array_slice(array_values(array_filter($v, 'is_array')), 0, $max) : [];
}

/** Only http(s) and mailto links, so a CV page can never carry a javascript: link. */
function url_of($v): string
{
    $u = str_of($v, 300);
    if ($u === '') return '';
    if (stripos($u, 'mailto:') === 0) return filter_var(substr($u, 7), FILTER_VALIDATE_EMAIL) ? 'mailto:' . substr($u, 7) : '';
    if (!preg_match('~^https?://~i', $u)) $u = 'https://' . ltrim($u, '/');
    return filter_var($u, FILTER_VALIDATE_URL) ? $u : '';
}

/** The id of a section, entry or field: the same in every language. A missing or bad one gets a new random id. */
function id_of($v): string
{
    $v = (string)$v;
    return preg_match('/^[a-z0-9]{1,16}$/', $v) ? $v : substr(bin2hex(random_bytes(4)), 0, 8);
}

const UNIT_RE = '/^(headline|location|summary|footer|[sif]:[a-z0-9]{1,16})$/';
const LANG_RE = '/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/';

/** { unit: lang } maps (outdated, review): only well-formed units and language codes. */
function unit_map($m): array
{
    $out = [];
    if (!is_array($m)) return $out;
    foreach ($m as $k => $l) {
        if (!preg_match(UNIT_RE, (string)$k) || !is_string($l) || !preg_match(LANG_RE, $l)) continue;
        $out[(string)$k] = $l;
        if (count($out) >= 400) break;
    }
    return $out;
}

const MAX_DICTIONARY = 500;

/** The personal dictionary of the spell check: single words or short expressions, no duplicates (case ignored). */
function clean_dictionary($d): array
{
    $out = [];
    $seen = [];
    foreach (is_array($d) ? $d : [] as $w) {
        $w = str_of($w, 40);
        $key = mb_strtolower($w);
        if ($w === '' || isset($seen[$key])) continue;
        $seen[$key] = true;
        $out[] = $w;
        if (count($out) >= MAX_DICTIONARY) break;
    }
    return $out;
}

function default_settings(string $lang): array
{
    return [
        'template' => 'modern', 'accent' => '#3D52D5', 'font' => 'sans',
        'langs' => [$lang], 'defaultLang' => $lang, 'public' => false, 'hiddenLangs' => [], 'noPdfLangs' => [], 'pageNumbers' => true,
        'show' => ['photo' => true, 'email' => true, 'phone' => true, 'website' => true, 'links' => true, 'birth' => false, 'location' => true],
        'sync' => true, 'dictionary' => [],
    ];
}

const CV_WORD_KEYS = ['present', 'born', 'profile', 'contacts', 'native', 'eqf', 'grade', 'link', 'pageOf'];
const MAX_CUSTOM_LANGS = 10;

/**
 * Languages added by the user besides CV_LANGS: { code => {name, words{}} }. The code is an ISO 639 code, maybe with a
 * region (hr, cs, el, pt-br): it formats the dates. words: the small words printed on the CV (see CV_WORDS in i18n.js);
 * a missing word falls back to English.
 */
function clean_custom_langs($c): array
{
    $out = [];
    if (!is_array($c)) return $out;
    foreach ($c as $code => $v) {
        $code = strtolower((string)$code);
        if (!preg_match('/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/', $code) || in_array($code, CV_LANGS, true) || !is_array($v)) continue;
        $name = str_of($v['name'] ?? '', 40);
        if ($name === '') continue;
        $words = [];
        foreach (CV_WORD_KEYS as $k) {
            $w = str_of($v['words'][$k] ?? '', 60);
            if ($w !== '') $words[$k] = $w;
        }
        if (isset($words['pageOf']) && (strpos($words['pageOf'], '{x}') === false || strpos($words['pageOf'], '{y}') === false)) unset($words['pageOf']);
        $out[$code] = ['name' => $name, 'words' => $words];
        if (count($out) >= MAX_CUSTOM_LANGS) break;
    }
    return $out;
}

function cv_lang_ok(string $l, array $custom): bool
{
    return in_array($l, CV_LANGS, true) || isset($custom[$l]);
}

function clean_settings($s, array $contentLangs): array
{
    $s = is_array($s) ? $s : [];
    $custom = clean_custom_langs($s['customLangs'] ?? null);
    $contentLangs = array_values(array_filter($contentLangs, fn($l) => cv_lang_ok((string)$l, $custom)));
    $langs = [];
    foreach ((array)($s['langs'] ?? []) as $l) if (is_string($l) && cv_lang_ok($l, $custom) && in_array($l, $contentLangs, true) && !in_array($l, $langs, true)) $langs[] = $l;
    foreach ($contentLangs as $l) if (!in_array($l, $langs, true)) $langs[] = $l;
    $custom = array_intersect_key($custom, array_flip($langs)); // definitions of removed languages go too
    // On the public page each language can be left out, and its PDF can be withheld. Kept as lists of the languages
    // left out, so a language added later is shown like the others. A CV saved before had one switch for the PDF
    // (allowPdf): off meant no PDF in any language.
    $pick = fn($list) => array_values(array_intersect($langs, array_filter((array)$list, 'is_string')));
    $hidden = $pick($s['hiddenLangs'] ?? []);
    if ($langs && count($hidden) === count($langs)) $hidden = array_values(array_diff($hidden, [$langs[0]])); // one language stays
    $noPdf = array_key_exists('noPdfLangs', $s) ? $pick($s['noPdfLangs']) : (bool_of($s['allowPdf'] ?? true) ? [] : $langs);
    $show = [];
    foreach (SHOW_KEYS as $k) $show[$k] = bool_of($s['show'][$k] ?? false);
    $accent = (string)($s['accent'] ?? '');
    return [
        'template' => in_array($s['template'] ?? '', TEMPLATES, true) ? $s['template'] : 'modern',
        'accent' => preg_match('/^#[0-9a-fA-F]{6}$/', $accent) ? strtoupper($accent) : '#3D52D5',
        'font' => in_array($s['font'] ?? '', FONTS, true) ? $s['font'] : 'sans',
        'langs' => $langs,
        'defaultLang' => in_array($s['defaultLang'] ?? '', $langs, true) ? $s['defaultLang'] : ($langs[0] ?? 'en'),
        'public' => bool_of($s['public'] ?? false),
        'hiddenLangs' => $hidden,
        'noPdfLangs' => $noPdf,
        'pageNumbers' => bool_of($s['pageNumbers'] ?? true), // "Page X of Y" at the bottom of the PDF
        'show' => $show,
        'customLangs' => $custom,
        'sync' => bool_of($s['sync'] ?? true), // adding, removing or moving an entry does the same in every language
        'dictionary' => clean_dictionary($s['dictionary'] ?? []),
    ];
}

function clean_profile($p): array
{
    $p = is_array($p) ? $p : [];
    $links = [];
    foreach (list_of($p['links'] ?? [], 8) as $l) {
        $url = url_of($l['url'] ?? '');
        if ($url !== '') $links[] = ['label' => str_of($l['label'] ?? '', 40), 'url' => $url];
    }
    $birth = str_of($p['birthDate'] ?? '', 10);
    $email = str_of($p['email'] ?? '', 190);
    return [
        'firstName' => str_of($p['firstName'] ?? '', 60),
        'lastName' => str_of($p['lastName'] ?? '', 60),
        'email' => $email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : '',
        'phone' => str_of($p['phone'] ?? '', 40),
        'website' => url_of($p['website'] ?? ''),
        'birthDate' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $birth) ? $birth : '',
        'links' => $links,
    ];
}

function clean_item(string $type, array $i): array
{
    switch ($type) {
        case 'timeline':
            return [
                'id' => id_of($i['id'] ?? ''),
                'title' => str_of($i['title'] ?? '', 120), 'org' => str_of($i['org'] ?? '', 120), 'place' => str_of($i['place'] ?? '', 80),
                'start' => str_of($i['start'] ?? '', 20), 'end' => str_of($i['end'] ?? '', 20), 'current' => bool_of($i['current'] ?? false),
                'text' => str_of($i['text'] ?? '', 3000),
                // optional: a link (projects), the EQF level 1–8 and the final grade (education)
                'url' => url_of($i['url'] ?? ''), 'eqf' => max(0, min(8, (int)($i['eqf'] ?? 0))), 'grade' => str_of($i['grade'] ?? '', 40),
                'show' => bool_of($i['show'] ?? true), // false: kept in the editor, left out of the CV
            ];
        case 'skills':
            return ['id' => id_of($i['id'] ?? ''), 'name' => str_of($i['name'] ?? '', 80), 'level' => max(0, min(5, (int)($i['level'] ?? 0)))];
        case 'langs':
            // dots: null = from the written level (C1, Native…), 0 = none, 1–5 chosen by hand
            $dots = isset($i['dots']) && is_numeric($i['dots']) ? max(0, min(5, (int)$i['dots'])) : null;
            return ['id' => id_of($i['id'] ?? ''), 'name' => str_of($i['name'] ?? '', 60), 'level' => str_of($i['level'] ?? '', 60), 'dots' => $dots];
        default: // list
            return [
                'id' => id_of($i['id'] ?? ''),
                'title' => str_of($i['title'] ?? '', 160), 'subtitle' => str_of($i['subtitle'] ?? '', 160), 'date' => str_of($i['date'] ?? '', 40),
                'url' => url_of($i['url'] ?? ''), 'text' => str_of($i['text'] ?? '', 2000),
                'show' => bool_of($i['show'] ?? true),
            ];
    }
}

function clean_lang_content($c): array
{
    $c = is_array($c) ? $c : [];
    $fields = [];
    foreach (list_of($c['fields'] ?? [], 12) as $f) {
        $f = ['id' => id_of($f['id'] ?? ''), 'label' => str_of($f['label'] ?? '', 40), 'value' => str_of($f['value'] ?? '', 200), 'show' => bool_of($f['show'] ?? true)];
        if ($f['label'] !== '' || $f['value'] !== '') $fields[] = $f;
    }
    $sections = [];
    foreach (list_of($c['sections'] ?? [], 20) as $s) {
        $type = in_array($s['type'] ?? '', SECTION_TYPES, true) ? $s['type'] : 'list';
        $items = [];
        foreach (list_of($s['items'] ?? [], 40) as $i) $items[] = clean_item($type, $i);
        $id = id_of($s['id'] ?? '');
        $sections[] = [
            'id' => $id, 'type' => $type, 'kind' => preg_replace('/[^a-z]/', '', str_of($s['kind'] ?? '', 20)),
            'title' => str_of($s['title'] ?? '', 80), 'show' => bool_of($s['show'] ?? true),
            'text' => $type === 'text' ? str_of($s['text'] ?? '', 4000) : '', 'items' => $type === 'text' ? [] : $items,
        ];
        // skills: with the 1–5 scale (default) or a plain list; the levels are kept either way
        if ($type === 'skills') $sections[count($sections) - 1]['scale'] = bool_of($s['scale'] ?? true);
        // languages: beside each one the written level and the dots (both), one of them, or nothing
        if ($type === 'langs') $sections[count($sections) - 1]['langShow'] = in_array($s['langShow'] ?? '', ['level', 'dots', 'none'], true) ? $s['langShow'] : 'both';
    }
    return [
        'headline' => str_of($c['headline'] ?? '', 120),
        'location' => str_of($c['location'] ?? '', 120),
        'summary' => str_of($c['summary'] ?? '', 4000),
        'fields' => $fields,
        'sections' => $sections,
        'footer' => str_of($c['footer'] ?? '', 1000),
        'outdated' => unit_map($c['outdated'] ?? null),
        'review' => unit_map($c['review'] ?? null),
    ];
}

function clean_content($c, array $custom = []): array
{
    $out = [];
    if (!is_array($c)) return $out;
    foreach ($c as $lang => $v) if (cv_lang_ok((string)$lang, $custom)) $out[$lang] = clean_lang_content($v);
    return $out;
}

/**
 * The temporary copy of a CV, made for one application: a whole CV of its own (settings, profile, content), edited in
 * the same editor and downloaded as a PDF, never shown on the public page. name: a note for the owner.
 */
function clean_draft($d): ?array
{
    if (!is_array($d)) return null;
    $content = clean_content($d['content'] ?? null, clean_custom_langs($d['settings']['customLangs'] ?? null));
    if (!$content) return null;
    foreach ($content as $c) if (strlen(json_out($c)) > MAX_CV_BYTES) fail('cv_too_big', 413);
    $settings = clean_settings($d['settings'] ?? null, array_keys($content));
    $settings['public'] = false;
    $created = str_of($d['createdAt'] ?? '', 25);
    return [
        'name' => str_of($d['name'] ?? '', 60),
        'createdAt' => preg_match('/^\d{4}-\d{2}-\d{2}T[\d:.]+Z?$/', $created) ? $created : gmdate('Y-m-d\TH:i:s\Z'),
        'settings' => $settings,
        'profile' => clean_profile($d['profile'] ?? null),
        'content' => array_intersect_key($content, array_flip($settings['langs'])),
    ];
}

// ---------------------------------------------------------------- storage

function load_cv(int $uid): ?array
{
    $st = db()->prepare('SELECT * FROM ' . t('cvs') . ' WHERE user_id = ?');
    $st->execute([$uid]);
    $r = $st->fetch();
    if (!$r) return null;
    $content = json_decode((string)$r['content'], true) ?: [];
    return [
        'settings' => clean_settings(json_decode((string)$r['settings'], true), array_keys($content)),
        'profile' => clean_profile(json_decode((string)$r['profile'], true)),
        'content' => $content,
        'draft' => isset($r['draft']) && $r['draft'] !== null ? json_decode((string)$r['draft'], true) : null,
        'views' => (int)$r['views'],
        'updatedAt' => $r['updated_at'],
        'rev' => (int)($r['rev'] ?? 0),
    ];
}

/**
 * Saves the CV. $base: the revision the editor started from; when the stored one is newer (another window or device
 * saved in the meantime) nothing is written and null is returned. Otherwise the new revision.
 */
function save_cv(int $uid, array $settings, array $profile, array $content, ?int $base = null): ?int
{
    $now = now_utc();
    $json = [json_out($settings), json_out($profile), json_out($content)];
    if ($base !== null) {
        $st = db()->prepare('UPDATE ' . t('cvs') . ' SET settings = ?, profile = ?, content = ?, updated_at = ?, rev = rev + 1 WHERE user_id = ? AND rev = ?');
        $st->execute([...$json, $now, $uid, $base]);
        if ($st->rowCount() === 0) {
            $exists = db()->prepare('SELECT 1 FROM ' . t('cvs') . ' WHERE user_id = ?');
            $exists->execute([$uid]);
            if ($exists->fetchColumn()) return null; // someone saved a newer revision
        } else return $base + 1;
    }
    db()->prepare('INSERT INTO ' . t('cvs') . ' (user_id, settings, profile, content, created_at, updated_at) VALUES (?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE settings = VALUES(settings), profile = VALUES(profile), content = VALUES(content), updated_at = VALUES(updated_at), rev = rev + 1')
        ->execute([$uid, ...$json, $now, $now]);
    $st = db()->prepare('SELECT rev FROM ' . t('cvs') . ' WHERE user_id = ?');
    $st->execute([$uid]);
    return (int)$st->fetchColumn();
}

/** Saves (or removes, with null) the temporary copy. */
function save_draft(int $uid, ?array $draft): void
{
    db()->prepare('UPDATE ' . t('cvs') . ' SET draft = ? WHERE user_id = ?')->execute([$draft === null ? null : json_out($draft), $uid]);
}

function json_out($v): string
{
    return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function photo_hash(int $uid): ?string
{
    $st = db()->prepare('SELECT hash FROM ' . t('photos') . ' WHERE user_id = ?');
    $st->execute([$uid]);
    $h = $st->fetchColumn();
    return $h ? (string)$h : null;
}

/** A new account starts with the profile it can already know and the usual sections, titled in its language. */
function new_cv(array $u, string $lang): array
{
    $lang = in_array($lang, CV_LANGS, true) ? $lang : 'en';
    $parts = preg_split('/\s+/', trim((string)$u['name']), 2);
    return [
        'settings' => default_settings($lang),
        'profile' => clean_profile(['firstName' => $parts[0] ?? '', 'lastName' => $parts[1] ?? '', 'email' => $u['email']]),
        'content' => [$lang => clean_lang_content(['sections' => [
            ['id' => 'exp', 'type' => 'timeline', 'kind' => 'experience', 'title' => section_title('experience', $lang)],
            ['id' => 'edu', 'type' => 'timeline', 'kind' => 'education', 'title' => section_title('education', $lang)],
            ['id' => 'skl', 'type' => 'skills', 'kind' => 'skills', 'title' => section_title('skills', $lang)],
            ['id' => 'lng', 'type' => 'langs', 'kind' => 'languages', 'title' => section_title('languages', $lang)],
        ]])],
    ];
}

function section_title(string $kind, string $lang): string
{
    static $T = [
        'experience' => ['it' => 'Esperienza professionale', 'en' => 'Work experience', 'fr' => 'Expérience professionnelle', 'de' => 'Berufserfahrung', 'es' => 'Experiencia laboral', 'pt' => 'Experiência profissional', 'nl' => 'Werkervaring', 'pl' => 'Doświadczenie zawodowe', 'ro' => 'Experiență profesională', 'sv' => 'Arbetslivserfarenhet'],
        'education' => ['it' => 'Istruzione e formazione', 'en' => 'Education', 'fr' => 'Formation', 'de' => 'Ausbildung', 'es' => 'Formación', 'pt' => 'Formação', 'nl' => 'Opleiding', 'pl' => 'Wykształcenie', 'ro' => 'Educație', 'sv' => 'Utbildning'],
        'skills' => ['it' => 'Competenze', 'en' => 'Skills', 'fr' => 'Compétences', 'de' => 'Kenntnisse', 'es' => 'Habilidades', 'pt' => 'Competências', 'nl' => 'Vaardigheden', 'pl' => 'Umiejętności', 'ro' => 'Competențe', 'sv' => 'Färdigheter'],
        'languages' => ['it' => 'Lingue', 'en' => 'Languages', 'fr' => 'Langues', 'de' => 'Sprachen', 'es' => 'Idiomas', 'pt' => 'Idiomas', 'nl' => 'Talen', 'pl' => 'Języki', 'ro' => 'Limbi', 'sv' => 'Språk'],
    ];
    return $T[$kind][$lang] ?? $T[$kind]['en'] ?? '';
}

// ---------------------------------------------------------------- the public copy

function user_by_username(string $username): ?array
{
    if (!preg_match('/^[A-Za-z0-9][A-Za-z0-9-]{1,28}[A-Za-z0-9]$/', $username)) return null;
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE username = ? AND status = \'active\'');
    $st->execute([$username]);
    return $st->fetch() ?: null;
}

/**
 * What a visitor may see: the same data the PDF shows. Hidden contacts, fields and sections are removed here,
 * on the server, so they never reach the browser of a visitor.
 */
function public_cv(array $user, array $cv): array
{
    $s = $cv['settings'];
    $p = $cv['profile'];
    $show = $s['show'];
    $profile = [
        'firstName' => $p['firstName'], 'lastName' => $p['lastName'],
        'email' => $show['email'] ? $p['email'] : '', 'phone' => $show['phone'] ? $p['phone'] : '',
        'website' => $show['website'] ? $p['website'] : '', 'birthDate' => $show['birth'] ? $p['birthDate'] : '',
        'links' => $show['links'] ? $p['links'] : [],
    ];
    // only the languages the owner shows; the first one shown when the default is hidden
    $langs = array_values(array_diff($s['langs'], $s['hiddenLangs'])) ?: array_slice($s['langs'], 0, 1);
    $default = in_array($s['defaultLang'], $langs, true) ? $s['defaultLang'] : $langs[0];
    $pdfLangs = array_values(array_diff($langs, $s['noPdfLangs']));
    $content = [];
    foreach ($langs as $lang) {
        $c = clean_lang_content($cv['content'][$lang] ?? []);
        unset($c['outdated'], $c['review']); // the owner's to-do list, not part of the CV
        if (!$show['location']) $c['location'] = '';
        $c['fields'] = array_values(array_map(fn($f) => ['label' => $f['label'], 'value' => $f['value'], 'show' => true], array_filter($c['fields'], fn($f) => $f['show'])));
        $c['sections'] = array_values(array_filter($c['sections'], fn($x) => $x['show']));
        // hidden entries never leave the server (the page could read them from its JSON)
        foreach ($c['sections'] as &$x) $x['items'] = array_values(array_filter($x['items'], fn($i) => $i['show'] ?? true));
        unset($x);
        $content[$lang] = $c;
    }
    $hash = $show['photo'] ? photo_hash((int)$user['id']) : null;
    return [
        'username' => $user['username'],
        'settings' => ['template' => $s['template'], 'accent' => $s['accent'], 'font' => $s['font'], 'langs' => $langs, 'defaultLang' => $default, 'pdfLangs' => $pdfLangs, 'pageNumbers' => $s['pageNumbers'], 'show' => $show, 'customLangs' => array_intersect_key($s['customLangs'], array_flip($langs))],
        'profile' => $profile,
        'content' => $content,
        'photo' => $hash ? 'api/?r=cv.photo&user=' . rawurlencode($user['username']) . '&v=' . $hash : null,
    ];
}
