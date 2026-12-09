/**
 * MyCurriculum — keeping the languages of a CV together.
 *
 * Each language has its own full copy of the texts (content[lang]); sections, entries and custom fields carry an id
 * that is the same in every language, so the editor knows which entry is the translation of which.
 *
 *  - Structure (settings.sync, on by default): adding, removing or moving a section, an entry or a field in one
 *    language does the same in the others; dates, links, levels and the show/hide switches are shared too. A new
 *    entry reaches the other languages with the texts of the language it was written in, marked "to update".
 *  - Texts: when a text changes in one language, the same part of every other language is marked outdated
 *    (content[l].outdated[unit] = the language that changed). Editing that part in an outdated language catches it
 *    up (the mark goes, the others are not marked); translating, copying or "it is up to date" do the same.
 *    An automatic translation leaves a review mark until the user says it was checked.
 *
 * Nothing here touches the DOM: syncChange() compares the language just edited with how it was before the change and
 * repeats the change in the other languages.
 *
 * A unit is the smallest part that is translated as a whole: headline, location, summary, footer, a section title
 * (and the text of a text section) "s:<id>", an entry "i:<id>", a custom field "f:<id>".
 */

import {CONSENT, CV_WORDS, SECTION_KINDS} from './i18n.js';

export const TOP_UNITS = ['headline', 'location', 'summary', 'footer'];

/** The texts of an entry that are translated, by section type; the rest (dates, links, levels) is shared. */
const ITEM_TEXT = {
    timeline: ['title', 'org', 'place', 'text', 'grade'],
    list: ['title', 'subtitle', 'text'],
    skills: ['name'],
    langs: ['name', 'level'],
};
const ITEM_SHARED = {
    timeline: ['start', 'end', 'current', 'url', 'eqf', 'show'],
    list: ['date', 'url', 'show'],
    skills: ['level'],
    langs: ['dots'],
};
const SECTION_SHARED = ['show', 'scale', 'langShow'];

export function uid() {
    return Math.random().toString(36).slice(2, 10).padEnd(8, '0');
}

function clone(o) {
    return JSON.parse(JSON.stringify(o));
}

// ---------------------------------------------------------------- units

/** The section text fields of a section unit. */
function sectionFields(s) {
    return s.type === 'text' ? ['title', 'text'] : ['title'];
}

/** Every unit of one language: key → {obj, fields, kind, sec}. */
export function units(c) {
    const map = new Map();
    if (!c) return map;
    for (const k of TOP_UNITS) map.set(k, {obj: c, fields: [k], kind: 'top'});
    for (const f of c.fields || []) if (f.id) map.set('f:' + f.id, {obj: f, fields: ['label', 'value'], kind: 'field'});
    for (const s of c.sections || []) {
        if (!s.id) continue;
        map.set('s:' + s.id, {obj: s, fields: sectionFields(s), kind: 'section', sec: s});
        for (const it of s.items || []) if (it.id) map.set('i:' + it.id, {obj: it, fields: ITEM_TEXT[s.type] || ITEM_TEXT.list, kind: 'item', sec: s});
    }
    return map;
}

/** The texts of one unit: {field: text}, only the non-empty ones. */
export function unitTexts(u) {
    const out = {};
    if (!u) return out;
    for (const f of u.fields) if (typeof u.obj[f] === 'string' && u.obj[f].trim()) out[f] = u.obj[f];
    return out;
}

function hasText(u) {
    return Object.keys(unitTexts(u)).length > 0;
}

function sameTexts(a, b, fields) {
    return fields.every((f) => (a?.[f] ?? '') === (b?.[f] ?? ''));
}

// ---------------------------------------------------------------- marks

function marks(c, kind) {
    if (!c[kind] || Array.isArray(c[kind])) c[kind] = {}; // PHP sends [] for an empty map
    return c[kind];
}

export function outdated(c) {
    return marks(c, 'outdated');
}

export function review(c) {
    return marks(c, 'review');
}

/** What the editor shows for one language: the parts behind another language and the translations to check. */
export function todo(cv, lang) {
    const c = cv.content[lang];
    if (!c) return {outdated: [], review: []};
    return {outdated: Object.keys(outdated(c)), review: Object.keys(review(c))};
}

/** Removes marks of units that no longer exist or point to a language that was removed. */
export function prune(cv) {
    const langs = cv.settings.langs;
    for (const l of langs) {
        const c = cv.content[l];
        if (!c) continue;
        const have = units(c);
        for (const kind of ['outdated', 'review']) {
            const m = marks(c, kind);
            for (const [k, from] of Object.entries(m)) if (!have.has(k) || !langs.includes(from) || from === l) delete m[k];
        }
    }
}

/**
 * The typing that is going on: while the user keeps editing the same part of the same language, the first keystroke
 * decided whether it is a new change (the other languages get marked) or a catch-up (nothing else is marked).
 */
let burst = {key: '', mode: ''};

/**
 * Which texts of a part changed, for the parts marked to update while the editor is open: `${lang}|${key}` → Set of
 * fields. The translation then redoes only those (a changed description does not retranslate the job title).
 */
const changedFields = new Map();

/** The fields of `key` that changed in another language since it was marked in `lang` (null: not known). */
export function fieldsToUpdate(lang, key) {
    return changedFields.get(lang + '|' + key) || null;
}

export function endBurst() {
    burst = {key: '', mode: ''};
}

/** Texts (`fields`) of `key` were edited by hand in `lang`. */
function edited(cv, lang, key, fields) {
    const c = cv.content[lang];
    const id = lang + '|' + key;
    if (burst.key === id && burst.mode === 'catchup') return;
    const own = outdated(c);
    if (burst.key !== id && own[key]) {
        delete own[key];
        changedFields.delete(id);
        burst = {key: id, mode: 'catchup'};
        return;
    }
    burst = {key: id, mode: 'new'};
    for (const l of cv.settings.langs) {
        if (l === lang || !cv.content[l]) continue;
        const u = units(cv.content[l]).get(key);
        if (!u) continue;
        const marks = outdated(cv.content[l]);
        const there = l + '|' + key;
        if (!marks[key] || !changedFields.has(there)) changedFields.set(there, new Set());
        for (const f of fields) changedFields.get(there).add(f);
        marks[key] = lang;
    }
}

/** The fields whose text differs between two versions of a part. */
function diffFields(a, b, fields) {
    return fields.filter((f) => (a?.[f] ?? '') !== (b?.[f] ?? ''));
}

// ---------------------------------------------------------------- copies for another language

/** A section title that is the default title of its kind in `from` (or empty) becomes the default title in `to`. */
function titleFor(s, from, to) {
    const kind = SECTION_KINDS[s.kind];
    if (kind && (!s.title || s.title === kind[from])) return {title: kind[to] || kind.en || s.title, translated: true};
    return {title: s.title, translated: false};
}

/** An entry copied into another language: same id and shared data, the texts of `from` marked to update. */
function copyItem(it, type, from, to, target) {
    const copy = clone(it);
    if (type === 'langs' && CV_WORDS[from] && CV_WORDS[to] && copy.level === CV_WORDS[from].native) copy.level = CV_WORDS[to].native;
    if (hasText({obj: copy, fields: ITEM_TEXT[type] || ITEM_TEXT.list})) outdated(target)['i:' + copy.id] = from;
    return copy;
}

function copySection(s, from, to, target) {
    const copy = clone(s);
    const t = titleFor(s, from, to);
    copy.title = t.title;
    if ((!t.translated && copy.title) || (copy.type === 'text' && copy.text)) outdated(target)['s:' + copy.id] = from;
    copy.items = (s.items || []).map((it) => copyItem(it, s.type, from, to, target));
    return copy;
}

function copyField(f, from, target) {
    const copy = clone(f);
    if (copy.label || copy.value) outdated(target)['f:' + copy.id] = from;
    return copy;
}

/**
 * A whole new language copied from another: every text that needs translating is marked outdated, so the editor can
 * offer to translate them all. Section titles never edited and the standard consent are translated at once.
 */
export function copyLanguage(src, from, to, empty) {
    const c = {...clone(empty), outdated: {}, review: {}};
    for (const k of TOP_UNITS) {
        c[k] = src[k] || '';
        if (!c[k]) continue;
        if (k === 'footer' && c[k] === CONSENT[from] && CONSENT[to]) c[k] = CONSENT[to];
        else c.outdated[k] = from;
    }
    c.fields = (src.fields || []).map((f) => copyField(f, from, c));
    c.sections = (src.sections || []).map((s) => copySection(s, from, to, c));
    return c;
}

// ---------------------------------------------------------------- the change, repeated in the other languages

/**
 * Applies to `target` the changes of a list (sections, entries or fields) between `before` and `after`:
 * removed ids go, moved ones follow the new order, new ones are inserted after the same neighbour.
 */
function syncList(before, after, target, makeCopy) {
    const was = new Set(before.map((x) => x.id));
    const now = new Set(after.map((x) => x.id));
    // removed
    let out = target.filter((x) => !(was.has(x.id) && !now.has(x.id)));
    // moved: the entries both lists know take the order of `after`, in the places they already occupy
    const order = new Map(after.map((x, i) => [x.id, i]));
    const slots = [];
    out.forEach((x, i) => order.has(x.id) && slots.push(i));
    const known = slots.map((i) => out[i]).sort((a, b) => order.get(a.id) - order.get(b.id));
    slots.forEach((slot, n) => (out[slot] = known[n]));
    // added: after the closest previous neighbour that the target has
    after.forEach((x, i) => {
        if (was.has(x.id) || out.some((y) => y.id === x.id)) return;
        let at = 0;
        for (let j = i - 1; j >= 0; j--) {
            const k = out.findIndex((y) => y.id === after[j].id);
            if (k >= 0) {
                at = k + 1;
                break;
            }
        }
        out.splice(at, 0, makeCopy(x));
    });
    target.splice(0, target.length, ...out);
}

/** Ids for the sections, entries and fields of one language that have none yet (just added). */
function giveIds(c) {
    for (const f of c.fields || []) f.id ||= uid();
    for (const s of c.sections || []) {
        s.id ||= uid();
        for (const it of s.items || []) it.id ||= uid();
    }
}

function byId(list) {
    return new Map((list || []).map((x) => [x.id, x]));
}

/**
 * The language `lang` changed from `before` (its content before the change) to cv.content[lang] now. Texts that
 * changed mark the other languages outdated; with settings.sync, the structure and shared data follow too.
 */
export function syncChange(cv, lang, before) {
    const now = cv.content[lang];
    if (!before || !now) return;
    giveIds(now); // what was just added gets its id now, so its copies in the other languages share it
    const structure = cv.settings.sync !== false;
    const others = cv.settings.langs.filter((l) => l !== lang && cv.content[l]);

    for (const k of TOP_UNITS) if ((before[k] || '') !== (now[k] || '')) edited(cv, lang, k, [k]);

    // custom fields
    const fieldsBefore = byId(before.fields);
    for (const f of now.fields || []) {
        const b = fieldsBefore.get(f.id);
        const d = b ? diffFields(b, f, ['label', 'value']) : [];
        if (d.length) edited(cv, lang, 'f:' + f.id, d);
    }
    // sections and their entries
    const secBefore = byId(before.sections);
    for (const s of now.sections || []) {
        const b = secBefore.get(s.id);
        if (!b) continue;
        const ds = diffFields(b, s, sectionFields(s));
        if (ds.length) edited(cv, lang, 's:' + s.id, ds);
        const itemsBefore = byId(b.items);
        for (const it of s.items || []) {
            const ib = itemsBefore.get(it.id);
            const di = ib ? diffFields(ib, it, ITEM_TEXT[s.type] || ITEM_TEXT.list) : [];
            if (di.length) edited(cv, lang, 'i:' + it.id, di);
        }
    }
    if (!structure) return;

    for (const l of others) {
        const c = cv.content[l];
        c.fields ||= [];
        c.sections ||= [];
        syncList(before.fields || [], now.fields || [], c.fields, (f) => copyField(f, lang, c));
        const fieldsThere = byId(c.fields);
        for (const f of now.fields || []) {
            const b = fieldsBefore.get(f.id);
            const there = fieldsThere.get(f.id);
            if (b && there && b.show !== f.show) there.show = f.show;
        }
        syncList(before.sections || [], now.sections || [], c.sections, (s) => copySection(s, lang, l, c));
        const secThere = byId(c.sections);
        for (const s of now.sections || []) {
            const b = secBefore.get(s.id);
            const there = secThere.get(s.id);
            if (!b || !there || there.type !== s.type) continue;
            for (const p of SECTION_SHARED) if (b[p] !== s[p]) there[p] = s[p];
            there.items ||= [];
            syncList(b.items || [], s.items || [], there.items, (it) => copyItem(it, s.type, lang, l, c));
            const itemsBefore = byId(b.items);
            const itemsThere = byId(there.items);
            for (const it of s.items || []) {
                const ib = itemsBefore.get(it.id);
                const ith = itemsThere.get(it.id);
                if (!ib || !ith) continue;
                for (const p of ITEM_SHARED[s.type] || []) if (JSON.stringify(ib[p]) !== JSON.stringify(it[p])) ith[p] = clone(it[p] ?? null);
            }
        }
    }
    prune(cv);
}

// ---------------------------------------------------------------- what one language has and another lacks

/** Sections, entries and fields of `from` that `to` does not have (by id). */
export function missingIn(cv, from, to) {
    const a = cv.content[from];
    const b = cv.content[to];
    if (!a || !b) return [];
    const have = units(b);
    const out = [];
    for (const [k, u] of units(a)) if (u.kind !== 'top' && !have.has(k) && !(u.kind === 'item' && !have.has('s:' + u.sec.id))) out.push(k);
    return out;
}

/** Adds to `to` what `from` has and `to` lacks, in the same places, with the texts of `from` marked to update. */
export function addMissing(cv, from, to) {
    const a = cv.content[from];
    const b = cv.content[to];
    const empty = {fields: [], sections: []};
    syncList(empty.fields, a.fields || [], (b.fields ||= []), (f) => copyField(f, from, b));
    syncList(empty.sections, a.sections || [], (b.sections ||= []), (s) => copySection(s, from, to, b));
    const there = byId(b.sections);
    for (const s of a.sections || []) {
        const t = there.get(s.id);
        if (t && t.type === s.type) syncList([], s.items || [], (t.items ||= []), (it) => copyItem(it, s.type, from, to, b));
    }
}

// ---------------------------------------------------------------- ids for CVs saved before ids existed

/** What identifies an entry whatever the language: its dates (timelines, lists), its name (skills). */
function signature(it, type) {
    if (type === 'timeline') return [it.start, it.end, it.current ? 1 : 0].join('|').replace(/[^0-9|]/g, '');
    if (type === 'list') return String(it.date || '').replace(/[^0-9]/g, '');
    if (type === 'skills') return String(it.name || '').trim().toLowerCase();
    return '';
}

/**
 * Gives ids to the entries and fields that have none, the same id to the same entry in every language: matched by
 * their dates or name, or by position when the lists are equally long. Sections of the same kind that ended up with
 * different ids (added separately in each language) get the same id when each language has exactly one.
 * Returns true when something changed (the CV is then saved once).
 */
export function alignIds(cv) {
    let changed = false;
    const langs = cv.settings.langs.filter((l) => cv.content[l]);
    const ref = langs.includes(cv.settings.defaultLang) ? cv.settings.defaultLang : langs[0];
    if (!ref) return false;
    const refC = cv.content[ref];
    const order = [ref, ...langs.filter((l) => l !== ref)];

    for (const l of order) for (const s of cv.content[l].sections || []) if (!s.id) {
        s.id = uid();
        changed = true;
    }
    // sections of the same kind with different ids
    for (const l of order.slice(1)) {
        const c = cv.content[l];
        const ids = new Set(c.sections.map((s) => s.id));
        for (const rs of refC.sections || []) {
            if (ids.has(rs.id) || !rs.kind || rs.kind === 'custom') continue;
            const mine = c.sections.filter((s) => s.kind === rs.kind);
            const theirs = refC.sections.filter((s) => s.kind === rs.kind);
            if (mine.length === 1 && theirs.length === 1 && !refC.sections.some((x) => x.id === mine[0].id)) {
                mine[0].id = rs.id;
                changed = true;
            }
        }
    }
    // entries
    const sectionIds = new Set(order.flatMap((l) => cv.content[l].sections.map((s) => s.id)));
    for (const sid of sectionIds) {
        const lists = order.map((l) => cv.content[l].sections.find((s) => s.id === sid)).filter(Boolean);
        const lead = lists[0];
        for (const it of lead.items || []) if (!it.id) {
            it.id = uid();
            changed = true;
        }
        for (const s of lists.slice(1)) {
            const items = s.items || [];
            if (!items.some((it) => !it.id)) continue;
            const taken = new Set(items.map((it) => it.id).filter(Boolean));
            const free = (lead.items || []).filter((it) => !taken.has(it.id));
            const sameLength = items.length === (lead.items || []).length;
            items.forEach((it, i) => {
                if (it.id) return;
                const sig = signature(it, s.type);
                let match = sig ? free.find((x) => signature(x, s.type) === sig) : null;
                if (!match && sameLength && lead.items[i] && free.includes(lead.items[i])) match = lead.items[i];
                it.id = match ? match.id : uid();
                if (match) free.splice(free.indexOf(match), 1);
                changed = true;
            });
        }
    }
    // custom fields: by position when the lists are equally long
    const refFields = refC.fields || [];
    for (const f of refFields) if (!f.id) {
        f.id = uid();
        changed = true;
    }
    for (const l of order.slice(1)) {
        const fields = cv.content[l].fields || [];
        const taken = new Set(fields.map((f) => f.id).filter(Boolean));
        fields.forEach((f, i) => {
            if (f.id) return;
            const r = fields.length === refFields.length ? refFields[i] : null;
            f.id = r && !taken.has(r.id) ? r.id : uid();
            taken.add(f.id);
            changed = true;
        });
    }
    for (const l of langs) {
        outdated(cv.content[l]);
        review(cv.content[l]);
    }
    return changed;
}

/** Puts translated or copied texts into a unit of `lang` (no outdated mark anywhere else). */
export function setUnitTexts(cv, lang, key, texts) {
    const u = units(cv.content[lang]).get(key);
    if (!u) return false;
    for (const [f, v] of Object.entries(texts)) if (u.fields.includes(f)) u.obj[f] = v;
    changedFields.delete(lang + '|' + key);
    return true;
}
