/**
 * MyCurriculum — the spell check of the editor. The words of each text field are checked by a worker running
 * Hunspell with the dictionary of the CV language being edited (assets/spell-worker.js); possible mistakes get a wavy
 * underline drawn by a transparent layer over the field. Putting the cursor on one (click, tap or arrows) opens a
 * small menu: suggestions, "Ignore" (for this session) and "Add to dictionary" (settings.dictionary, kept with the CV
 * and shared by all its languages).
 *
 * Proper names, acronyms, words with digits or capitals inside (JavaScript, iOS), links and email addresses are not
 * checked. A language without a dictionary is not checked; then the browser's own spell check is left on.
 */

const WORD = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*['’]?/gu;
const LINKS = /\b(?:https?:\/\/|www\.)\S+|[^\s@]+@[^\s@]+\.[^\s@]+/gi;

const cfg = {
    t: (k) => k,
    dict: () => null,          // the dictionary code of the language being edited (it, en-gb…), or null
    personal: () => [],        // words of the personal dictionary
    extra: () => [],           // words accepted without being in a dictionary (the person's name…)
    onAdd: () => {},           // a word was added to the personal dictionary
    onCount: () => {},         // the number of possible mistakes on the page changed
    reveal: () => {},          // opens the collapsed card that holds a field
};
let enabled = true;
let worker = null;
let failed = false;
let seq = 0;
const waiting = new Map();
const verdicts = new Map();    // dict → Map(word → true when wrong)
const ignored = new Set();     // lowercase words ignored in this session
const fields = new Set();      // the attached fields (pruned when they leave the page)
let menu = null;
let menuAt = 0;

export function setupSpell(options) {
    Object.assign(cfg, options);
}

export function spellEnabled() {
    return enabled && !failed;
}

export function setSpellEnabled(on) {
    enabled = on;
    for (const el of live()) refresh(el);
}

function ask(msg) {
    if (failed) return Promise.reject(new Error('off'));
    if (!worker) {
        try {
            worker = new Worker(new URL('./spell-worker.js', import.meta.url), {type: 'module'});
            worker.addEventListener('message', ({data}) => {
                const w = waiting.get(data.id);
                waiting.delete(data.id);
                if (w) (data.error ? w.reject(new Error(data.error)) : w.resolve(data));
            });
            worker.addEventListener('error', () => {
                failed = true; // module workers or WebAssembly not available: the browser's spell check stays on
                for (const w of waiting.values()) w.reject(new Error('worker'));
                waiting.clear();
                for (const el of live()) refresh(el);
            });
        } catch (e) {
            failed = true;
            return Promise.reject(e);
        }
    }
    const id = ++seq;
    return new Promise((resolve, reject) => {
        waiting.set(id, {resolve, reject});
        worker.postMessage({id, ...msg});
    });
}

function live() {
    for (const el of fields) if (!el.isConnected) fields.delete(el);
    return [...fields];
}

/** The words of a text worth checking, with their positions. */
function words(text) {
    const clean = text.replace(LINKS, (m) => ' '.repeat(m.length));
    const out = [];
    for (const m of clean.matchAll(WORD)) {
        const w = m[0];
        if (w.length < 2) continue;
        const before = clean[m.index - 1] || '';
        const after = clean[m.index + m[0].length] || '';
        if (/[\d_/\\.@#]/.test(before) || /[\d_/\\@#]/.test(after)) continue; // part of a code, version, path…
        if (/^\p{Lu}[\p{Lu}\d'’-]+$/u.test(w)) continue;                       // ACRONYMS
        if (/\p{Ll}\p{Lu}/u.test(w)) continue;                                  // JavaScript, iOS
        out.push({w, o: m.index, l: w.length});
    }
    return out;
}

function accepted() {
    const s = new Set(ignored);
    for (const w of [...cfg.personal(), ...cfg.extra()]) for (const p of String(w).toLowerCase().split(/\s+/)) if (p) s.add(p);
    return s;
}

/** The possible mistakes of a field, from the verdicts already known (sync); unknown words are asked for. */
function issues(el) {
    const dict = cfg.dict();
    if (!spellEnabled() || !dict) return [];
    const known = verdicts.get(dict) || verdicts.set(dict, new Map()).get(dict);
    const ok = accepted();
    const list = words(el.value);
    const unknown = [...new Set(list.map((x) => x.w).filter((w) => !known.has(w)))];
    if (unknown.length) queueCheck(dict, unknown);
    return list.filter((x) => known.get(x.w) && !ok.has(x.w.toLowerCase()));
}

const pending = new Map(); // dict → Set of words to ask about
let pendingTimer = 0;

function queueCheck(dict, list) {
    const set = pending.get(dict) || pending.set(dict, new Set()).get(dict);
    for (const w of list) set.add(w);
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(flush, 250);
}

async function flush() {
    for (const [dict, set] of pending) {
        pending.delete(dict);
        const list = [...set];
        const known = verdicts.get(dict) || verdicts.set(dict, new Map()).get(dict);
        for (const w of list) known.set(w, false); // not asked twice while waiting
        try {
            const {bad} = await ask({op: 'check', dict, words: list});
            for (const w of bad) known.set(w, true);
        } catch (e) {
            if (e.message === 'no dictionary') verdicts.set(dict, new Map()); // a language without a dictionary: nothing marked
        }
        if (cfg.dict() === dict) for (const el of live()) draw(el);
    }
}

// ---------------------------------------------------------------- the layer with the underlines

function esc(s) {
    return s.replace(/[&<>]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]);
}

const COPY = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform', 'textIndent',
    'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'textAlign', 'wordSpacing', 'tabSize'];

function place(el) {
    const back = el._spell?.back;
    if (!back) return;
    const cs = getComputedStyle(el);
    for (const k of COPY) back.style[k] = cs[k];
    back.style.left = el.offsetLeft + el.clientLeft + 'px';
    back.style.top = el.offsetTop + el.clientTop + 'px';
    back.style.width = el.clientWidth + 'px';
    back.style.height = el.clientHeight + 'px';
    if (el.tagName === 'INPUT') {
        // a one-line field centres its text: the layer does it with a line as tall as the field
        back.style.lineHeight = el.clientHeight + 'px';
        back.style.paddingTop = back.style.paddingBottom = '0px';
    }
    back.scrollTop = el.scrollTop;
    back.scrollLeft = el.scrollLeft;
}

function draw(el) {
    const st = el._spell;
    if (!st) return;
    const list = issues(el);
    st.issues = list;
    if (!list.length) {
        st.back.textContent = '';
    } else {
        let html = '';
        let at = 0;
        const text = el.value;
        list.forEach((x, i) => {
            html += esc(text.slice(at, x.o)) + `<mark data-i="${i}">` + esc(text.slice(x.o, x.o + x.l)) + '</mark>';
            at = x.o + x.l;
        });
        st.back.innerHTML = html + esc(text.slice(at)) + (el.tagName === 'TEXTAREA' ? '\n' : '');
        place(el);
    }
    count();
}

let countTimer = 0;

function count() {
    clearTimeout(countTimer);
    countTimer = setTimeout(() => cfg.onCount(live().reduce((n, el) => n + (el._spell?.issues.length || 0), 0)), 60);
}

function refresh(el) {
    const on = spellEnabled() && !!cfg.dict();
    // our check replaces the browser's (which follows the browser's language, not the CV's)
    el.spellcheck = !on;
    draw(el);
}

const sizer = 'ResizeObserver' in window ? new ResizeObserver((entries) => entries.forEach((e) => place(e.target))) : null;

/** Checks a text field (input or textarea); the underlines follow what is typed. */
export function attachSpell(el, lang) {
    if (!el || el._spell) return el;
    if (lang) el.lang = lang;
    const wrap = document.createElement('span');
    wrap.className = 'spell-wrap' + (el.tagName === 'TEXTAREA' ? ' is-area' : '');
    const back = document.createElement('div');
    back.className = 'spell-back';
    back.setAttribute('aria-hidden', 'true');
    el.replaceWith(wrap);
    wrap.append(el, back);
    el._spell = {back, issues: []};
    fields.add(el);
    let timer = 0;
    el.addEventListener('input', () => {
        closeMenu();
        clearTimeout(timer);
        timer = setTimeout(() => draw(el), 350);
    });
    el.addEventListener('scroll', () => {
        back.scrollTop = el.scrollTop;
        back.scrollLeft = el.scrollLeft;
    }, {passive: true});
    const atCaret = () => setTimeout(() => openAtCaret(el), 0);
    el.addEventListener('click', atCaret);
    el.addEventListener('keyup', (e) => /^(Arrow|Home|End)/.test(e.key) && atCaret());
    el.addEventListener('blur', () => setTimeout(() => !menu?.contains(document.activeElement) && closeMenu(), 150));
    sizer?.observe(el);
    requestAnimationFrame(() => refresh(el));
    return el;
}

/** After the personal dictionary or the language changed: the underlines are drawn again. */
export function redrawSpell() {
    for (const el of live()) refresh(el);
}

export function spellCount() {
    return live().reduce((n, el) => n + (el._spell?.issues.length || 0), 0);
}

// ---------------------------------------------------------------- the menu of one mistake

function closeMenu() {
    menu?.remove();
    menu = null;
}

function openAtCaret(el) {
    const st = el._spell;
    if (!st?.issues.length || el.selectionStart !== el.selectionEnd) return closeMenu();
    const pos = el.selectionStart;
    const i = st.issues.findIndex((x) => pos >= x.o && pos <= x.o + x.l);
    if (i < 0) return closeMenu();
    openMenu(el, i);
}

function openMenu(el, i) {
    closeMenu();
    const st = el._spell;
    const issue = st.issues[i];
    const mark = st.back.querySelector(`mark[data-i="${i}"]`);
    const t = cfg.t;
    menu = document.createElement('div');
    menuAt = Date.now();
    menu.className = 'spell-menu';
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', t('sp_menu'));
    const head = document.createElement('p');
    head.className = 'spell-word';
    head.textContent = '«' + issue.w + '»';
    const sug = document.createElement('div');
    sug.className = 'spell-sug';
    sug.textContent = t('sp_looking');
    const btn = (label, cls, run) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        b.textContent = label;
        b.addEventListener('mousedown', (e) => e.preventDefault()); // keep the focus (and the cursor) in the field
        b.addEventListener('click', run);
        return b;
    };
    const replace = (word) => {
        const v = el.value;
        el.value = v.slice(0, issue.o) + word + v.slice(issue.o + issue.l);
        const caret = issue.o + word.length;
        el.focus();
        el.setSelectionRange(caret, caret);
        el.dispatchEvent(new Event('input', {bubbles: true})); // the editor saves it like typing
        closeMenu();
        draw(el);
    };
    const actions = document.createElement('div');
    actions.className = 'spell-actions';
    actions.append(
        btn(t('sp_ignore'), 'spell-act', () => {
            ignored.add(issue.w.toLowerCase());
            closeMenu();
            redrawSpell();
        }),
        btn(t('sp_add'), 'spell-act', () => {
            cfg.onAdd(issue.w);
            closeMenu();
            redrawSpell();
        }),
        btn(t('sync_next'), 'spell-act', nextSpell));
    menu.append(head, sug, actions);
    document.body.append(menu);
    const r = (mark || el).getBoundingClientRect();
    const mw = Math.min(280, innerWidth - 16);
    menu.style.width = mw + 'px';
    menu.style.left = Math.max(8, Math.min(r.left, innerWidth - mw - 8)) + 'px';
    const below = r.bottom + 6;
    menu.style.top = (below + 160 > innerHeight && r.top > 180 ? r.top - 6 - menu.offsetHeight : below) + 'px';
    const dict = cfg.dict();
    ask({op: 'suggest', dict, word: issue.w}).then(({list}) => {
        if (!menu || !menu.isConnected) return;
        sug.textContent = '';
        if (!list.length) sug.textContent = t('sp_none');
        for (const s of list) sug.append(btn(s, 'spell-choice', () => replace(s)));
    }, () => menu && (sug.textContent = t('sp_none')));
}

document.addEventListener('mousedown', (e) => menu && !menu.contains(e.target) && !e.target.closest?.('.spell-wrap') && closeMenu());
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeMenu());
window.addEventListener('scroll', (e) => menu && Date.now() - menuAt > 400 && !menu.contains(e.target) && closeMenu(), {passive: true, capture: true});

/** Goes to the next possible mistake after the focused field (opening collapsed cards), and opens its menu. */
export function nextSpell() {
    const all = live().filter((el) => el._spell?.issues.length);
    if (!all.length) return false;
    all.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const cur = document.activeElement;
    let idx = all.indexOf(cur);
    let el;
    let issue = 0;
    if (idx >= 0) {
        const pos = cur.selectionEnd ?? 0;
        const later = cur._spell.issues.findIndex((x) => x.o > pos);
        if (later >= 0) {
            el = cur;
            issue = later;
        } else el = all[(idx + 1) % all.length];
    } else {
        el = all.find((x) => cur && cur.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) || all[0];
    }
    cfg.reveal(el);
    const x = el._spell.issues[issue];
    el.focus({preventScroll: true});
    el.scrollIntoView({block: 'center'});
    el.setSelectionRange(x.o, x.o + x.l);
    requestAnimationFrame(() => {
        place(el);
        openMenu(el, issue);
    });
    return true;
}
