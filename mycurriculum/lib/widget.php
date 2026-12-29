<?php
/**
 * MyCurriculum — the widget: how much of the CV is filled in, what is missing, how its languages and its web page stand
 * (../../widgets/widget.php). A home screen is seen by others too: no contacts, no texts of the CV, and of the temporary copy
 * not its name, which says where one is applying.
 */

declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/widgets/widget.php';

const WIDGET_MISSING = 4; // then the rest of the CV has room too
const WIDGET_LANGS = ['it' => 'Italiano', 'en' => 'English', 'fr' => 'Français', 'de' => 'Deutsch', 'es' => 'Español', 'pt' => 'Português', 'nl' => 'Nederlands', 'pl' => 'Polski', 'ro' => 'Română', 'sv' => 'Svenska']; // LANG_NAMES of i18n.js

/** What widget.php calls the language of the request. */
function lang(): string
{
    return identity_lang();
}

/** The parts every CV starts with and the sections this one has (a section that was removed or hidden is a choice): [title, filled in?]. */
function cv_parts(array $cv, bool $en): array
{
    $p = $cv['profile'];
    $c = clean_lang_content($cv['content'][$cv['settings']['defaultLang']] ?? null);
    $parts = [
        [$en ? 'Name and surname' : 'Nome e cognome', $p['firstName'] !== '' && $p['lastName'] !== ''],
        [$en ? 'Contacts' : 'Contatti', $p['email'] !== '' || $p['phone'] !== ''],
        [$en ? 'Job title' : 'Professione', $c['headline'] !== ''],
        [$en ? 'Profile' : 'Profilo', $c['summary'] !== ''],
    ];
    $sections = array_filter($c['sections'], fn($s) => $s['show']);
    foreach ($sections as $s) {
        $full = $s['text'] !== '' || array_filter($s['items'], fn($i) => ($i['title'] ?? '') . ($i['org'] ?? '') . ($i['name'] ?? '') . ($i['text'] ?? '') !== '');
        $parts[] = [$s['title'] ?: (section_title($s['kind'], lang()) ?: ($en ? 'Section without a title' : 'Sezione senza titolo')), (bool)$full];
    }
    if (!$sections) $parts[] = [$en ? 'Experience and studies' : 'Esperienza e studi', false];
    return $parts;
}

function send_widget(array $u): void
{
    $en = lang() !== 'it';
    $zone = widget_zone();
    $cv = load_cv((int)$u['id']) ?? new_cv($u, lang()) + ['draft' => null, 'views' => 0, 'updatedAt' => now_utc()]; // only shown: the editor saves it
    $s = $cv['settings'];
    $parts = cv_parts($cv, $en);
    $missing = array_column(array_filter($parts, fn($p) => !$p[1]), 0);
    $done = 1 - count($missing) / count($parts);
    $day = fn(string $utc): string => (new DateTimeImmutable($utc, new DateTimeZone('UTC')))->setTimezone($zone)->format('Y-m-d');

    $items = array_map(fn($m) => ['title' => $m, 'sub' => $en ? 'Still empty' : 'Ancora da scrivere', 'label' => $en ? 'To fill in' : 'Da compilare', 'tone' => 'warn'], array_slice($missing, 0, WIDGET_MISSING));
    foreach (count($s['langs']) > 1 ? $s['langs'] : [] as $l) { // as the numbers beside each language in the editor
        $old = count($cv['content'][$l]['outdated'] ?? []);
        $new = count($cv['content'][$l]['review'] ?? []);
        $items[] = ['title' => $s['customLangs'][$l]['name'] ?? WIDGET_LANGS[$l]] + match (true) {
            $old > 0 => ['sub' => $en ? ($old === 1 ? '1 part changed in another language' : "$old parts changed in other languages") : ($old === 1 ? '1 parte cambiata in un’altra lingua' : "$old parti cambiate in altre lingue"), 'label' => $en ? 'To update' : 'Da aggiornare', 'tone' => 'warn'],
            $new > 0 => ['sub' => $en ? ($new === 1 ? '1 automatic translation' : "$new automatic translations") : ($new === 1 ? '1 traduzione automatica' : "$new traduzioni automatiche"), 'label' => $en ? 'To check' : 'Da rileggere', 'tone' => 'warn'],
            default => ['sub' => $en ? 'Version of the CV' : 'Versione del CV', 'label' => $en ? 'Up to date' : 'Aggiornata', 'tone' => 'ok'],
        };
    }
    $n = $cv['views'];
    $items[] = ['title' => $en ? 'Web page' : 'Pagina web'] + ($s['public']
        ? ['sub' => $en ? ($n === 1 ? '1 visit' : "$n visits") : ($n === 1 ? '1 visita' : "$n visite"), 'label' => 'Online', 'tone' => 'ok']
        : ['sub' => $en ? 'Only you can see your CV' : 'Il CV lo vedi solo tu', 'label' => $en ? 'Private' : 'Privata']);
    $copy = $cv['draft'] ? $day($cv['draft']['createdAt']) : null;
    $changed = $day($cv['updatedAt']);

    widget_send(function (DateTimeImmutable $at) use ($en, $done, $items, $copy, $changed): array {
        $today = $at->format('Y-m-d');
        if ($copy) $items[] = ['title' => $en ? 'Temporary copy' : 'Copia temporanea', 'sub' => $en ? 'Your CV stays as it is' : 'Il tuo CV resta com’è', 'label' => widget_when($copy, $today)];
        return [
            'title' => $en ? 'Your CV' : 'Il tuo CV', 'items' => $items,
            'note' => ($en ? 'Changed ' : 'Modificato ') . mb_strtolower(widget_when($changed, $today)),
            'big' => ['value' => floor($done * 100) . '%', 'text' => $en ? 'of your CV filled in' : 'del CV compilato', 'tone' => $done < 1 ? '' : 'ok'],
            'progress' => floor($done * 100) / 100,
        ];
    }, $zone);
}
