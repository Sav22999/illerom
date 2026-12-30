/**
 * MyCurriculum — the app: accounts (email + password with email confirmation, or Google) and the CV editor.
 *
 * The editor keeps the whole CV in S.cv and saves it a moment after each change (cv.save). The form on the left
 * edits one CV language at a time; the preview on the right is the same HTML the public page shows, on an A4 sheet.
 */

import {
    CONSENT,
    CV_LANGS,
    CV_WORDS,
    flagSrc,
    getLang,
    LANG_LEVELS,
    SECTION_KINDS,
    setLang,
    t,
    UI_LANGS
} from './i18n.js';
import {
    ACCENTS,
    buildModel,
    cvWords,
    emptyLang,
    fixContactSeparators,
    FONTS,
    langDots,
    langLabel,
    renderCV,
    TEMPLATES
} from './cv.js';
import {downloadPdf, pdfFileName} from './pdf.js';
import {
    addMissing,
    alignIds,
    copyLanguage,
    endBurst,
    fieldsToUpdate,
    missingIn,
    outdated,
    prune,
    review,
    setUnitTexts,
    syncChange,
    units,
    unitTexts
} from './langsync.js';
import {attachSpell, nextSpell, redrawSpell, setSpellEnabled, setupSpell, spellCount, spellEnabled} from './spell.js';
import {downloadSize, registry, translateTexts} from './translate.js';
import {IN_APP, layer, pinch, SPLIT, WIDE} from './shell.js';

const S = {
    config: {},
    user: null,
    csrf: '',
    cv: null,
    lang: '',
    tab: 'content',
    preview: wantsPreview(),
    saveState: 'saved',
    collapsed: new Set(),
    base: null,      // the content as it was after the last change: syncChange() compares with it
    mode: 'cv',      // 'cv' or 'draft' (the temporary copy is being edited)
    main: null,      // while editing the temporary copy: the CV's own settings, profile and content
    draft: null,     // the temporary copy {name, createdAt, settings, profile, content}, or null
    trFrom: new Set(), // languages the translation models can translate from (and to)
    trTo: new Set(),
    // the installed app (see "the app on a phone or a tablet")
    screen: '',          // the open part of the contents: the data-anchor of its card, or '' for their list
    unfolded: new Set(), // there the entries start closed: the ones that were opened
    look: 'template',    // what the design section shows: 'template' (with the colour) or 'font'
    zoom: 1,             // of the preview
};
const app = document.getElementById('app');
const BASE = new URL('./', location.href).href.replace(/[?#].*$/, '');

// ---------------------------------------------------------------- tiny DOM helpers

/**
 * h('div.a.b#id', {attrs}, ...children)
 * A 'button.btn…' is a <sav-button> (SavComponents, Soft style): .btn-primary is the solid indigo one, .btn-danger the red
 * one, .btn-ghost has no border, the others are outlined; .btn-sm, .btn-icon (square) and .btn-block set its size.
 */
function h(tag, attrs, ...kids) {
    const [, name, rest] = tag.match(/^([a-z0-9-]+)(.*)$/i);
    const classes = (rest.match(/\.[^.#]+/g) || []).map((c) => c.slice(1));
    const el = document.createElement(name === 'button' && classes.includes('btn') ? 'sav-button' : name);
    for (const part of rest.match(/[.#][^.#]+/g) || []) part[0] === '.' ? el.classList.add(part.slice(1)) : (el.id = part.slice(1));
    if (el.localName === 'sav-button') {
        const has = (c) => classes.includes(c);
        el.setAttribute('variant', has('btn-primary') ? 'primary' : has('btn-danger') ? 'danger' : 'neutral');
        el.setAttribute('appearance', has('btn-primary') || has('btn-danger') ? 'solid' : has('btn-ghost') ? 'ghost' : 'outline');
        el.setAttribute('size', has('btn-sm') || has('btn-xs') || has('btn-icon') ? 'sm' : 'md');
        if (has('btn-icon')) el.setAttribute('square', '');
        if (has('btn-block')) el.setAttribute('block', '');
    }
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
        kids.unshift(attrs);
        attrs = null;
    }
    for (const [k, v] of Object.entries(attrs || {})) {
        if (v === undefined || v === null || v === false) continue;
        if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'value') el.value = v;
        else if (k === 'checked') el.checked = !!v;
        else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
    if (el.localName === 'sav-button' && el.hasAttribute('aria-label') && !el.hasAttribute('label')) el.setAttribute('label', el.getAttribute('aria-label'));
    return ((name === 'label' || (name === 'div' && classes.includes('field'))) && savify(el, classes)) || el;
}

/**
 * The fields of forms and windows become SavComponents: label.field with an input → sav-input (its span is the label,
 * its small the help), a select in a .field → sav-select, label.switch → sav-switch, label.check → sav-checkbox.
 * The native element the code already holds stays as a proxy: its value / checked read and write the component, and the
 * component's input and change events reach the listeners on it, so the code around it does not change.
 * The text fields of the CV itself stay native (div.field from textField): the spell check draws over them.
 */
function savify(el, classes) {
    const proxy = (native, ctrl, prop, events) => {
        Object.defineProperty(native, prop, {get: () => ctrl[prop], set: (v) => (ctrl[prop] = v), configurable: true});
        native.focus = (o) => ctrl.focus(o);
        for (const ev of events) ctrl.addEventListener(ev, (e) => {
            if (e.target === ctrl) native.dispatchEvent(new Event(ev));
        });
    };
    const copy = (from, to, names) => {
        for (const a of names) if (from.hasAttribute(a)) to.setAttribute(a, from.getAttribute(a));
    };
    const box = [...el.children];
    if (classes.includes('switch') || classes.includes('check')) {
        const input = box.find((k) => k.localName === 'input' && k.type === 'checkbox');
        if (!input) return;
        const ctrl = document.createElement(classes.includes('switch') ? 'sav-switch' : 'sav-checkbox');
        copy(input, ctrl, ['name', 'required', 'aria-label', 'disabled']);
        if (classes.includes('switch')) ctrl.setAttribute('size', 'sm');
        ctrl.checked = input.checked;
        if (input.checked) ctrl.setAttribute('checked', '');
        for (const a of ['title', 'style']) if (el.hasAttribute(a)) ctrl.setAttribute(a, el.getAttribute(a));
        ctrl.className = el.className;
        input.remove();
        ctrl.append(...el.childNodes);
        proxy(input, ctrl, 'checked', ['change']);
        return ctrl;
    }
    if (!classes.includes('field')) return;
    const label = box.find((k) => k.localName === 'span' && !k.classList.contains('spell-wrap'));
    const help = box.find((k) => k.localName === 'small');
    // the address of the public CV: the fixed part before the name, inside the field
    const prefix = (el.localName === 'label' && box.find((k) => k.classList?.contains('username-field'))) || null;
    if (prefix?.querySelector('input')) return savifyPrefixed(el, prefix, prefix.querySelector('span'), prefix.querySelector('input'), label, help, copy, proxy);
    const sel = box.find((k) => k.localName === 'select');
    const input = !sel && el.localName === 'label' && box.find((k) => k.localName === 'input' && !['checkbox', 'radio', 'file', 'color', 'hidden'].includes(k.type));
    const native = sel || input;
    if (!native) return;
    const ctrl = document.createElement(sel ? 'sav-select' : 'sav-input');
    copy(native, ctrl, ['name', 'required', 'type', 'placeholder', 'maxlength', 'minlength', 'pattern', 'autocomplete', 'spellcheck', 'aria-label', 'disabled', 'list', 'autocapitalize']);
    if (label) ctrl.setAttribute('label', label.textContent);
    if (help) ctrl.setAttribute('help', help.textContent);
    if (sel) {
        ctrl.append(...native.children);
        ctrl.setAttribute('value', native.value || ctrl.querySelector('option[selected]')?.value || ctrl.querySelector('option')?.value || '');
        ctrl.setAttribute('sheet-on-mobile', '');
    } else ctrl.setAttribute('value', native.value);
    native.replaceWith(ctrl);
    label?.remove();
    help?.remove();
    proxy(native, ctrl, 'value', sel ? ['change'] : ['input', 'change']);
    return asDiv(el);
}

/** A <label> around a SavComponent becomes a <div>: the component has its own label inside. */
function asDiv(el) {
    if (el.localName !== 'label') {
        el.classList.add('sav-field');
        return el;
    }
    const div = document.createElement('div');
    for (const a of el.attributes) div.setAttribute(a.name, a.value);
    div.classList.add('sav-field');
    div.append(...el.childNodes);
    return div;
}

/** label.field with the "?user=" part before the name: a sav-input with that part as its prefix. */
function savifyPrefixed(el, prefix, fixed, input, label, help, copy, proxy) {
    const ctrl = document.createElement('sav-input');
    copy(input, ctrl, ['name', 'required', 'maxlength', 'minlength', 'pattern', 'autocomplete', 'spellcheck', 'aria-label', 'autocapitalize']);
    if (label) ctrl.setAttribute('label', label.textContent);
    if (help) ctrl.setAttribute('help', help.textContent);
    ctrl.setAttribute('value', input.value);
    if (fixed) ctrl.append(h('span.field-prefix', {slot: 'prefix'}, fixed.textContent));
    prefix.replaceWith(ctrl);
    label?.remove();
    help?.remove();
    proxy(input, ctrl, 'value', ['input', 'change']);
    return asDiv(el);
}

/** Like parent.append(), but skips false, null and undefined (DOM append would write them as text). */
function add(parent, ...kids) {
    parent.append(...kids.flat().filter((k) => k !== false && k !== null && k !== undefined));
}

function put(parent, ...kids) {
    parent.replaceChildren(...kids.flat().filter(Boolean));
}

const ICON = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M9 9h12"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    chevRight: '<path d="m9 6 6 6-6 6"/>',
    back: '<path d="m15 5-7 7 7 7"/>',
    more: '<path d="M12 5h.01M12 12h.01M12 19h.01"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3M13.500 9.500l2 2"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    lang: '<path d="M4 5h9M8.5 3v2M6 5c1 4 4 7 7 8M11 5c-1 4-4 7-7 8M13 21l4-9 4 9M14.5 18h5"/>',
    shared: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    shareArrow: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    fold: '<path d="m7 20 5-5 5 5M7 4l5 5 5-5"/>',
    unfold: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    grip: '<circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/>',
    drag: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
    sparkle: '<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4zM19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8zM5 15l.6 1.5 1.4.5-1.4.6L5 19l-.6-1.4L3 17l1.4-.5z"/>',
    sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/>',
    spell: '<path d="M4 16 8.5 5h1L14 16M5.6 12.5h6.8"/><path d="m13 19 2.5 2.5L21 15"/>',
    draft: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="M14 3v5h5v3"/><path d="m18.4 14.6 2 2-5.4 5.4H13v-2z"/>',
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
};

function svg(name, cls = 'ico') {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', cls);
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICON[name] || '';
    return s;
}

function iconBtn(name, title, onclick, extra = '') {
    return h('button.btn.btn-ghost.btn-icon' + extra, {type: 'button', title, 'aria-label': title, onclick}, svg(name));
}

/** The flag of a built-in language; a globe for a language added by the user. */
function flag(l) {
    const src = flagSrc(l);
    return src ? h('img.flag', {
        src,
        alt: '',
        width: 20,
        height: 15,
        loading: 'lazy'
    }) : h('span.flag.flag-globe', svg('globe'));
}

/** A row of language buttons with flags (a <select> cannot show images). */
function langPicker(langs, selected, onPick, label = (l) => [flag(l), langLabel(S.cv, l)]) {
    const box = h('sav-chip-group.lang-pick', {required: true, value: selected}, langs.map((l) => h('sav-chip', {value: l, selected: l === selected}, label(l))));
    box.addEventListener('change', (e) => {
        if (e.target !== box) return;
        // one choice always stays selected (sav-chip-group lets a second press on it switch it off, also with required)
        if (!box.value) return (box.value = selected);
        selected = box.value;
        onPick(selected);
    });
    return box;
}

/**
 * The CV preview is hidden by default, so the form gets the whole width; the choice is remembered on this device.
 * On a narrow screen the preview takes the place of the form, so it always starts hidden there.
 */
function wantsPreview() {
    if (IN_APP) return WIDE.matches;
    if (matchMedia('(max-width: 960px)').matches) return false;
    try {
        return localStorage.getItem('mc_preview') === '1';
    } catch (e) {
        return false;
    }
}

function setPreview(on) {
    S.preview = on;
    try {
        if (!matchMedia('(max-width: 960px)').matches) localStorage.setItem('mc_preview', on ? '1' : '0');
    } catch (e) { /* storage blocked */
    }
    R.editor.dataset.preview = on ? 'on' : 'off';
    put(R.viewBtn, ...previewBtnContent());
    R.viewBtn.setAttribute('aria-label', on ? t('preview_hide') : t('preview_show'));
    R.viewBtn.title = on ? t('preview_hide') : t('preview_show');
    R.viewBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) drawPreview();
    if (matchMedia('(max-width: 960px)').matches) window.scrollTo(0, 0);
}

function previewBtnContent() {
    // on a phone only the icon (the bar also holds undo, redo and history); the name stays for screen readers
    return [svg(S.preview ? 'eyeOff' : 'eye'), h('span.hide-sm', S.preview ? t('preview_hide') : t('preview_show'))];
}

function clone(o) {
    return JSON.parse(JSON.stringify(o));
}

function uid() {
    return Math.random().toString(36).slice(2, 10);
}

// ---------------------------------------------------------------- API

class ApiError extends Error {
    constructor(code, data) {
        super(code);
        this.data = data;
    }
}

async function api(route, body, query = '') {
    const opts = {method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: {}};
    if (body) {
        opts.headers['Content-Type'] = 'application/json';
        if (S.csrf) opts.headers['X-CSRF-Token'] = S.csrf;
        opts.body = JSON.stringify(body);
    }
    let res;
    try {
        res = await fetch('api/?r=' + route + query, opts);
    } catch (e) {
        throw new ApiError('network');
    }
    const d = await res.json().catch(() => ({ok: false, error: 'server'}));
    if (d.ok === false && d.error !== 'needs_signup') throw new ApiError(d.error || 'server', d);
    return d;
}

function errText(e) {
    const code = e instanceof ApiError ? e.message : 'generic';
    const s = t('err_' + code);
    return s === 'err_' + code ? t('err_generic') : s;
}

// ---------------------------------------------------------------- toasts and modals

/** A short message in a corner (Sav.toast); with an action, a button in it (e.g. Undo). */
function toast(text, {bad = false, action = null, ms = 4500} = {}) {
    const el = window.Sav.toast(text, {variant: bad ? 'danger' : 'neutral', placement: 'bottom-center', duration: action ? Math.max(ms, 9000) : ms});
    if (action && el) el.append(h('sav-button', {
        size: 'sm', appearance: 'soft', variant: bad ? 'danger' : 'primary', class: 'toast-action', onclick: () => {
            action.run();
            el.remove();
        }
    }, action.label));
    return el;
}

/**
 * A window (sav-dialog; a sheet from the bottom on phones). actions: [{label, primary, danger, submit, form, run(close)}];
 * a submit action sends the form with that id. Returns close().
 */
function modal(title, body, actions = [], onClose = null) {
    const dlg = h('sav-dialog.modal', {label: title, 'sheet-on-mobile': true}, body);
    const close = () => dlg.open && dlg.hide();
    for (const a of actions) dlg.append(h('sav-button', {
        slot: 'footer',
        variant: a.danger ? 'danger' : a.primary ? 'primary' : 'neutral',
        appearance: a.primary || a.danger ? 'solid' : 'ghost',
        onclick: () => (a.submit ? document.getElementById(a.form)?.requestSubmit() : a.run ? a.run(close) : close())
    }, a.label));
    dlg.addEventListener('sav-after-hide', (e) => {
        if (e.target !== dlg) return;
        dlg.remove();
        onClose?.();
    });
    document.body.append(dlg);
    requestAnimationFrame(() => {
        dlg.show();
        // with a finger the keyboard opens when a field is touched, not with the window
        if (!IN_APP) setTimeout(() => body.querySelector?.('sav-input, input:not([type=checkbox]):not([type=file]), sav-select, select, textarea')?.focus(), 60);
    });
    return close;
}

function confirmBox(text, label, run, danger = true) {
    modal(t('confirm'), h('p', text), [{label: t('cancel')}, {
        label, primary: !danger, danger, run: (close) => {
            close();
            run();
        }
    }]);
}

// ---------------------------------------------------------------- start

// ---------------------------------------------------------------- web app and Android app

/** Works offline as an installed web app (sw.js caches the shell; the CV always comes from the network). */
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => null);

/**
 * Inside the Android app (android/, a WebView) window.MyCurriculumAndroid is injected: Google sign-in goes through the
 * system account picker (Google does not allow it inside a WebView), PDFs are saved and links shared natively.
 * The app answers through window.MyCurriculumNative.result(kind, value, error).
 */
const native = window.MyCurriculumAndroid || null;
const nativeWait = {};
window.MyCurriculumNative = {
    result(kind, value, error) {
        const w = nativeWait[kind];
        delete nativeWait[kind];
        if (w) (error ? w.reject(new Error(error)) : w.resolve(value));
    },
};

function nativeCall(kind, fn) {
    return new Promise((resolve, reject) => {
        nativeWait[kind] = {resolve, reject};
        try {
            fn();
        } catch (e) {
            delete nativeWait[kind];
            reject(e);
        }
    });
}

/** Shares the link of the public CV: the Android share sheet, the browser's share sheet, or nothing (copy instead). */
function canShare() {
    return !!(native?.share || navigator.share);
}

async function shareLink(url, title) {
    if (native?.share) return native.share(title, url);
    try {
        await navigator.share({title, url});
    } catch (e) { /* closed by the user */
    }
}

// Google and SavAccount: joining an account that already exists, new accounts, ways of signing in (../identity/)
if (window.Identity) Identity.setup({
    name: 'MyCurriculum',
    lang: getLang,
    accent: 'var(--primary)',
    onAccent: 'var(--on-primary)',
    google: (slot, cb) => S.config.googleClientId && mountGoogle(slot, cb),
    username: {
        it: 'L’indirizzo del tuo CV pubblico: lettere, numeri e trattini (3–30). Potrai cambiarlo dopo.',
        en: 'The address of your public CV: letters, digits and dashes (3–30). You can change it later.'
    },
    body: () => ({lang: getLang(), cvLang: getLang()}),
});

async function boot() {
    document.documentElement.lang = getLang();
    put(app, h('div.center-card', h('span.spinner')));
    const noAnswer = (e) => {
        put(app, h('div.center-card', h('p', errText(e)), h('sav-button', {onclick: () => location.reload()}, t('retry'))));
        addEventListener('online', () => location.reload(), {once: true});
    };
    try {
        S.config = await api('auth.config');
    } catch (e) {
        return noAnswer(e);
    }
    if (S.config.installed === false) return put(app, h('div.center-card', h('p', t('err_not_installed'))));
    const verify = new URLSearchParams(location.search).get('verify');
    try {
        const d = await api('auth.me');
        S.user = d.user;
        S.csrf = d.csrf || '';
    } catch (e) { // no answer doesn't mean signed out
        return noAnswer(e);
    }
    if (verify && /^[a-f0-9]{64}$/.test(verify)) return verifyLinkScreen(verify);
    route();
}

function route() {
    if (!S.user) return landing();
    if (S.user.mustVerify) return verifyScreen();
    return openEditor();
}

function langSwitch(onChange) {
    return h('sav-button-group.ui-lang', {label: 'Language'}, UI_LANGS.map((l) => h('sav-button', {
        size: 'sm', variant: l === getLang() ? 'primary' : 'neutral', appearance: l === getLang() ? 'soft' : 'outline',
        'aria-pressed': l === getLang() ? 'true' : 'false', onclick: () => {
            setLang(l);
            onChange();
        }
    }, l.toUpperCase())));
}

function brand() {
    return h('a.brand', {href: './'}, h('img', {
        src: 'icons/favicon.svg',
        alt: ''
    }), wordmark());
}

const wordmark = (tag = 'span') => h(tag + '.wordmark', h('b', 'My'), h('u', 'Curriculum'));

function credit() {
    return h('footer.site-foot', h('a', {href: 'privacy.html'}, t('privacy')), ' · ',
        h('a.sm-credit', {
            href: 'https://www.saveriomorelli.com/',
            target: '_blank',
            rel: 'noopener'
        }, h('span', t('made_by')), ' Saverio Morelli'));
}

// ---------------------------------------------------------------- landing and accounts

function landing(mode = 'signin') {
    if (IN_APP) return authScreen(mode);
    const feat = (ico, title, body) => h('div.feature', h('div.feature-ico', svg(ico)), h('div', h('b', title), h('span', body)));
    const hero = h('section.hero',
        h('h1', {html: getLang() === 'it' ? 'Il tuo curriculum, <em>in ogni lingua</em> che parli' : 'Your CV, <em>in every language</em> you speak'}),
        h('p', t('hero_body')),
        h('div.features', feat('lang', t('feat_langs'), t('feat_langs_b')), feat('layout', t('feat_tpl'), t('feat_tpl_b')), feat('globe', t('feat_web'), t('feat_web_b')), feat('file', t('feat_import'), t('feat_import_b'))));
    put(app, h('div.landing',
        h('header.landing-top', brand(), langSwitch(() => landing(mode))),
        h('main.landing-main', hero, authCard(mode)),
        credit()));
}

/** Signed out, in the installed app: the name and the form, in one screen. A new account is a second one, with a way back. */
let dropSignup = null;

function authScreen(mode) {
    if (mode === 'signup') dropSignup ||= layer(() => {
        dropSignup = null;
        authScreen('signin');
    });
    else {
        dropSignup?.();
        dropSignup = null;
    }
    app.className = '';
    put(app, h('div.auth-screen', {'data-mode': mode},
        h('header.auth-top', mode === 'signup' && iconBtn('back', t('back'), () => landing('signin')), h('span.spacer'), langSwitch(() => landing(mode))),
        h('main.auth-in', h('img.auth-ico', {src: 'icons/icon-192.png', alt: ''}), wordmark('h1'), h('p.auth-line', t('tagline')), authCard(mode))));
}

function authCard(mode) {
    const google = h('div.google-slot');
    const sav = window.Identity ? Identity.button(S.config.savAccount) : null;
    const msg = h('p.msg', {role: 'alert'});
    const card = h('sav-card.auth-card', {appearance: 'elevated'});
    let form;
    if (mode === 'signin') {
        form = h('form', {
                onsubmit: async (e) => {
                    e.preventDefault();
                    const f = new FormData(form);
                    busy(form, true);
                    try {
                        const d = await api('auth.login', {email: f.get('email'), password: f.get('password')});
                        signedIn(d);
                    } catch (err) {
                        msg.textContent = errText(err);
                        busy(form, false);
                    }
                }
            },
            h('label.field', h('span', t('email')), h('input', {
                type: 'email',
                name: 'email',
                required: true,
                autocomplete: 'email'
            })),
            h('label.field', h('span', t('password')), h('input', {
                type: 'password',
                name: 'password',
                required: true,
                autocomplete: 'current-password'
            })),
            msg, h('button.btn.btn-primary.btn-block', {type: 'submit'}, t('signin')));
    } else {
        const nameIn = h('input', {name: 'name', required: true, autocomplete: 'name', maxlength: 80});
        const userIn = h('input', {
            name: 'username',
            required: true,
            pattern: '[a-z0-9][a-z0-9\\-]{1,28}[a-z0-9]',
            maxlength: 30,
            autocapitalize: 'off',
            spellcheck: 'false'
        });
        let touched = false;
        userIn.addEventListener('input', () => {
            touched = true;
            userIn.value = userIn.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
        });
        nameIn.addEventListener('input', () => {
            if (!touched) userIn.value = slugify(nameIn.value);
        });
        form = h('form', {
                onsubmit: async (e) => {
                    e.preventDefault();
                    const f = new FormData(form);
                    busy(form, true);
                    try {
                        await api('auth.register', {
                            name: f.get('name'),
                            email: f.get('email'),
                            password: f.get('password'),
                            username: f.get('username'),
                            acceptPrivacy: !!f.get('privacy'),
                            lang: getLang(),
                            cvLang: getLang()
                        });
                        checkEmailScreen(String(f.get('email')));
                    } catch (err) {
                        msg.textContent = errText(err);
                        busy(form, false);
                    }
                }
            },
            h('label.field', h('span', t('name')), nameIn),
            h('label.field', h('span', t('email')), h('input', {
                type: 'email',
                name: 'email',
                required: true,
                autocomplete: 'email'
            })),
            h('label.field', h('span', t('password')), h('input', {
                type: 'password',
                name: 'password',
                required: true,
                minlength: 8,
                autocomplete: 'new-password'
            })),
            h('label.field', h('span', t('username')), h('div.username-field', h('span', '?user='), userIn), h('small', t('username_hint'))),
            h('label.check', h('input', {
                type: 'checkbox',
                name: 'privacy',
                required: true
            }), h('span', {html: t('accept_privacy')})),
            msg, h('button.btn.btn-primary.btn-block', {type: 'submit'}, t('signup')));
    }
    put(card,
        h('h2', mode === 'signin' ? t('signin') : t('signup')),
        h('p.note', t('tagline')),
        S.config.googleClientId ? google : null, sav, S.config.googleClientId || sav ? h('sav-divider.or', t('or')) : h('div', {style: 'height:14px'}),
        form,
        h('p.auth-switch', mode === 'signin' ? t('no_account') : t('have_account'), ' ', h('sav-button', {
            appearance: 'link', size: 'sm',
            onclick: () => landing(mode === 'signin' ? 'signup' : 'signin')
        }, mode === 'signin' ? t('signup') : t('signin'))));
    if (S.config.googleClientId) mountGoogle(google);
    return card;
}

function slugify(s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
}

function busy(form, on) {
    for (const b of form.querySelectorAll('[type=submit]')) b.loading = on;
}

const G_LOGO = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

let gisPromise = null;

/** Google Identity Services, loaded once (a re-render while it loads must not add the script again). */
function loadGis() {
    if (!gisPromise) {
        gisPromise = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = 'https://accounts.google.com/gsi/client';
            s.async = true;
            s.onload = () => resolve(window.google);
            s.onerror = () => {
                gisPromise = null;
                reject(new Error('Google unreachable'));
            };
            document.head.append(s);
        });
    }
    return gisPromise;
}

/**
 * Google's button arrives late (first its script, then a frame of its own): until that frame has loaded a disabled
 * look-alike holds its place, so the button is there from the start and the form below does not jump.
 */
function googleHold(slot, label, dark, width) {
    const ph = document.createElement('button');
    ph.type = 'button';
    ph.className = 'g-hold' + (dark ? ' dark' : '');
    ph.disabled = true;
    ph.setAttribute('aria-busy', 'true');
    ph.style.width = width + 'px';
    ph.innerHTML = G_LOGO + '<span></span>';
    ph.lastChild.textContent = label;
    slot.replaceChildren(ph);
    return {
        // render(host) draws Google's button in host, kept invisible over the look-alike until its frame has loaded
        swap(render) {
            const host = document.createElement('div');
            host.className = 'g-host';
            slot.append(host);
            let frame = null;
            const done = () => {
                mo.disconnect();
                host.classList.add('ready');
                ph.remove();
            };
            const watch = () => {
                const f = host.querySelector('iframe');
                if (f && f !== frame) (frame = f).addEventListener('load', done, {once: true});
            };
            const mo = new MutationObserver(watch);
            mo.observe(host, {childList: true, subtree: true});
            render(host);
            watch();
            setTimeout(done, 8000); // never wait forever on Google's frame
        },
    };
}

function mountGoogle(slot, done = googleSignIn) {
    if (native?.googleSignIn) {
        // Android app: the system account picker gives the same ID token the website gets
        put(slot, h('button.btn.btn-block.google-native', {
            type: 'button', onclick: async () => {
                try {
                    done(await nativeCall('google', () => native.googleSignIn(S.config.googleClientId)));
                } catch (e) {
                    if (e.message !== 'cancelled') toast(t('err_google_token'), {bad: true});
                }
            }
        }, h('span', {html: G_LOGO}), t('google_continue')));
        return;
    }
    const hold = googleHold(slot, t('google_continue'), false, 300);
    loadGis().then((g) => {
        g.accounts.id.initialize({client_id: S.config.googleClientId, callback: (r) => done(r.credential)});
        hold.swap((host) => g.accounts.id.renderButton(host, {
            theme: 'outline',
            size: 'large',
            shape: 'pill',
            text: 'continue_with',
            width: 300,
            locale: getLang()
        }));
    }, () => put(slot, h('p.note', t('err_google_token'))));
}

async function googleSignIn(credential) {
    try {
        const d = await api('auth.google', {credential, lang: getLang(), cvLang: getLang()});
        if (d.error === 'needs_signup') return googleFinish(credential, d.suggest || '');
        signedIn(d);
    } catch (e) {
        if (window.Identity && Identity.handle(e)) return;
        toast(errText(e), {bad: true});
    }
}

function googleFinish(credential, suggest) {
    const msg = h('p.msg');
    const userIn = h('input', {name: 'username', required: true, value: suggest, maxlength: 30, autocapitalize: 'off'});
    userIn.addEventListener('input', () => (userIn.value = userIn.value.toLowerCase().replace(/[^a-z0-9-]/g, '')));
    const form = h('form.stack', {
            id: 'gform', onsubmit: async (e) => {
                e.preventDefault();
                const f = new FormData(form);
                try {
                    const d = await api('auth.google', {
                        credential,
                        username: f.get('username'),
                        acceptPrivacy: !!f.get('privacy'),
                        lang: getLang(),
                        cvLang: getLang()
                    });
                    close();
                    signedIn(d);
                } catch (err) {
                    msg.textContent = errText(err);
                }
            }
        },
        h('p.note', t('google_finish_body')),
        h('label.field', h('span', t('username')), h('div.username-field', h('span', '?user='), userIn)),
        h('label.check', h('input', {
            type: 'checkbox',
            name: 'privacy',
            required: true
        }), h('span', {html: t('accept_privacy')})), msg);
    const close = modal(t('google_finish'), form, [{label: t('cancel')}, {
        label: t('continue'),
        primary: true,
        submit: true,
        form: 'gform'
    }]);
}

function signedIn(d) {
    S.user = d.user;
    S.csrf = d.csrf || S.csrf;
    history.replaceState(history.state, '', location.pathname);
    dropSignup?.();
    dropSignup = null;
    route();
}

/** again: draws the same screen in the other language. */
function centerCard(again, ico, title, ...body) {
    app.className = '';
    put(app, h(IN_APP ? 'div.auth-screen' : 'div', h('header.' + (IN_APP ? 'auth-top' : 'landing-top'), IN_APP ? h('span.spacer') : brand(), langSwitch(again)),
        h('div.center-card', h('div.big-ico', svg(ico)), h('h1', {style: 'font-size:26px;margin:0 0 10px'}, title), ...body)), !IN_APP && credit());
}

function checkEmailScreen(email) {
    centerCard(() => checkEmailScreen(email), 'mail', t('check_email_title'), h('p', t('check_email_body', {email})), !S.config.mailReady && h('p.note.bad', t('verify_nomail')),
        h('p', h('button.btn', {type: 'button', onclick: () => landing('signin')}, t('signin'))));
}

function verifyScreen() {
    const msg = h('p.msg');
    centerCard(verifyScreen, 'mail', t('verify_title'),
        h('p', {html: t('verify_body', {email: S.user.email.replace(/[<>&"]/g, '')})}),
        !S.config.mailReady && h('p.note.bad', t('verify_nomail')),
        h('p.row', {style: 'justify-content:center'},
            h('button.btn.btn-primary', {
                type: 'button', onclick: async () => {
                    try {
                        await api('auth.resend', {lang: getLang()});
                        msg.className = 'msg ok';
                        msg.textContent = t('verify_sent');
                    } catch (e) {
                        msg.className = 'msg';
                        msg.textContent = errText(e);
                    }
                }
            }, t('verify_resend')),
            h('button.btn', {type: 'button', onclick: logout}, t('logout'))), msg);
}

function verifyLinkScreen(token) {
    const msg = h('p.msg');
    const btn = h('button.btn.btn-primary', {
        type: 'button', onclick: async () => {
            btn.disabled = true;
            try {
                signedIn(await api('auth.verify', {token}));
            } catch (e) {
                msg.textContent = errText(e);
                btn.disabled = false;
            }
        }
    }, t('verify_link_btn'));
    centerCard(() => verifyLinkScreen(token), 'check', t('verify_link_title'), h('p', t('verify_link_body')), h('p', btn), msg);
}

function signedOut() {
    S.user = null;
    S.cv = null;
    S.csrf = '';
    for (const drop of [S.dropScreen, S.dropTab]) drop?.();
    Object.assign(S, {tab: 'content', screen: '', dropScreen: null, dropTab: null});
    landing();
}

async function logout() {
    await flushSave();
    try {
        await api('auth.logout', {});
    } catch (e) { /* signed out anyway */
    }
    signedOut();
}

// ---------------------------------------------------------------- editor

async function openEditor() {
    put(app, h('div.center-card', h('span.spinner')));
    try {
        const d = await api('cv.get');
        S.cv = d.cv;
    } catch (e) {
        if (e.message === 'unauthenticated') {
            S.user = null;
            return landing();
        }
        return put(app, h('div.center-card', h('p', errText(e)), h('button.btn', {onclick: openEditor}, t('retry'))));
    }
    S.draft = S.cv.draft || null;
    delete S.cv.draft;
    S.mode = 'cv';
    S.main = null;
    S.migrated = prepareDoc(S.cv);
    if (S.draft && prepareDoc(S.draft)) S.migrated = true;
    S.lang = S.cv.settings.langs.includes(S.lang) ? S.lang : S.cv.settings.defaultLang;
    S.base = clone(S.cv.content);
    setSpellEnabled(localStorage.getItem('mc_spell') !== '0');
    setupSpell({
        t,
        dict: () => dictCode(S.lang),
        personal: () => mainDoc().settings.dictionary || [],
        extra: () => [S.cv.profile.firstName, S.cv.profile.lastName],
        onAdd: addToDictionary,
        onCount: drawSpellStatus,
        reveal,
    });
    drawEditor();
    resetHistory();
    if (S.migrated) changed(true, t('h_upgrade'), '', {noSync: true}); // saved once in the new form (a one-off update, not an undoable step)
    // the languages the translation models on this site can translate (from and to English, or through it)
    registry().then((reg) => {
        if (!reg) return;
        S.trFrom = new Set(['en', ...reg.filter((m) => m.to === 'en').map((m) => m.from)]);
        S.trTo = new Set(['en', ...reg.filter((m) => m.from === 'en').map((m) => m.to)]);
        if (S.tab === 'content' && R.panel) drawPanel();
    });
}

/**
 * Brings a CV (or the temporary copy) loaded from the server to the form the editor works with: a content for every
 * language, ids on every entry (the same in each language), the maps PHP sends as []. True when it changed.
 */
function prepareDoc(doc) {
    for (const l of doc.settings.langs) if (!doc.content[l]) doc.content[l] = emptyLang();
    if (Array.isArray(doc.settings.customLangs) || !doc.settings.customLangs) doc.settings.customLangs = {}; // PHP sends [] when empty
    if (!Array.isArray(doc.settings.dictionary)) doc.settings.dictionary = [];
    if (doc.settings.sync === undefined) doc.settings.sync = true;
    const a = upgradeProjects(doc);
    const b = alignIds(doc);
    return a || b;
}

/**
 * Projects and volunteering used to be simple lists with one "date": they are timelines now, with from, to and
 * ongoing. Old sections are converted when the CV opens ("2020 – 2022" is split, "2021 – present" becomes ongoing,
 * the subtitle becomes the second line). Returns true when something changed (then the CV is saved once).
 */
function upgradeProjects(cv) {
    const PRESENT = /^(present|presente|current|ongoing|in corso|oggi|today|now|heute|actualidad|aujourd.hui|heden|obecnie|prezent|nu)$/i;
    let changed = false;
    for (const c of Object.values(cv.content || {})) {
        for (const s of c.sections || []) {
            if (s.type !== 'list' || (s.kind !== 'projects' && s.kind !== 'volunteering')) continue;
            s.type = 'timeline';
            s.items = (s.items || []).map((i) => {
                const parts = String(i.date || '').split(/\s+[–—-]\s+|\s*[–—]\s*/).map((x) => x.trim()).filter(Boolean);
                const current = parts.length > 1 && PRESENT.test(parts[1]);
                return {
                    title: i.title || '',
                    org: i.subtitle || '',
                    place: '',
                    text: i.text || '',
                    url: i.url || '',
                    eqf: 0,
                    grade: '',
                    start: parts.length > 1 ? parts[0] : '',
                    end: parts.length > 1 ? (current ? '' : parts[1]) : parts[0] || '',
                    current,
                };
            });
            changed = true;
        }
    }
    return changed;
}

const R = {}; // the parts of the editor that get redrawn

function drawEditor() {
    if (IN_APP) return drawShell();
    R.save = h('span.save-state', h('i'), h('em', ''));
    R.langbar = h('div.langbar');
    R.panel = h('div.panel');
    R.preview = h('div.preview');
    R.editor = h('div.editor', {'data-preview': S.preview ? 'on' : 'off'}, R.panel, R.preview);
    // the outline follows the reading position; a scroll by the user ends the lock set by a click on the outline
    // (scroll events come at most once per frame; the update only reads a few positions)
    R.panel.addEventListener('scroll', updateOutline, {passive: true});
    for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) R.panel.addEventListener(ev, (e) => {
        if (R.outlineLock && !e.target.closest?.('.outline')) R.outlineLock = null;
    }, {passive: true});
    R.viewBtn = h('button.btn.btn-sm', {
        type: 'button',
        'aria-pressed': S.preview ? 'true' : 'false',
        'aria-label': S.preview ? t('preview_hide') : t('preview_show'),
        title: S.preview ? t('preview_hide') : t('preview_show'),
        onclick: () => setPreview(!S.preview)
    }, previewBtnContent());
    R.undoBtn = h('button.btn.btn-sm.btn-icon', {type: 'button', 'aria-label': t('undo'), onclick: undo}, svg('undo'));
    R.redoBtn = h('button.btn.btn-sm.btn-icon', {type: 'button', 'aria-label': t('redo'), onclick: redo}, svg('redo'));
    put(app, h('header.topbar', brand(), h('span.spacer'), R.save, h('div.history-tools', R.undoBtn, R.redoBtn, historyMenu()), R.viewBtn, langSwitch(drawEditor), accountMenu()), S.mode === 'draft' && draftBar(), R.langbar, R.editor);
    app.classList.toggle('in-draft', S.mode === 'draft');
    setSaveState(S.saveState);
    drawHistoryButtons();
    drawLangbar();
    drawPanel();
    drawPreview();
}

function accountMenu() {
    const icon = (n) => {
        const i = svg(n);
        i.setAttribute('slot', 'prefix');
        return i;
    };
    const dd = h('sav-dropdown.account-menu', {placement: 'bottom-end', label: S.user.email, 'sheet-on-mobile': true},
        h('sav-button', {slot: 'trigger', size: 'sm', variant: 'neutral', appearance: 'outline', caret: true, label: t('account')}, svg('user'), h('span.hide-sm', S.user.name.split(' ')[0])),
        h('sav-menu-label', S.user.email),
        h('sav-menu-item', {value: 'account'}, icon('user'), t('account')),
        h('sav-menu-item', {value: 'logout'}, icon('logout'), t('logout')));
    dd.addEventListener('sav-select', (e) => {
        if (e.detail.value === 'logout') return logout();
        S.tab = 'share';
        drawPanel();
        if (S.preview && matchMedia('(max-width: 960px)').matches) setPreview(false);
    });
    return dd;
}

function drawLangbar() {
    if (IN_APP) return put(R.langbar, appLangMenu());
    const langs = S.cv.settings.langs;
    put(R.langbar,
        h('span.langbar-label.hide-sm', t('cv_lang')),
        // each language: a button that opens it and, when the CV has more than one, a small × that removes it
        langChips(langs),
        langs.length < CV_LANGS.length && h('button.btn.btn-sm.btn-ghost.chip-add', {
            type: 'button',
            onclick: addLanguage,
            title: t('add_lang'),
            'aria-label': t('add_lang')
        }, svg('plus'), h('span.hide-sm', t('add_lang'))),
        h('button.btn.btn-sm', {
            type: 'button',
            onclick: importDialog,
            title: t('import_pdf'),
            'aria-label': t('import_pdf')
        }, svg('upload'), h('span.hide-sm', t('import_pdf'))),
        S.mode === 'cv' && h('button.btn.btn-sm', {
            type: 'button',
            onclick: draftDialog,
            title: t('draft_btn'),
            'aria-label': t('draft_btn')
        }, svg('draft'), h('span.hide-sm', t('draft_btn'))),
        h('button.btn.btn-sm.btn-primary', {
            type: 'button',
            onclick: () => makePdf(S.lang),
            'aria-label': t('pdf')
        }, svg('download'), h('span.hide-sm', t('pdf')), h('span.show-sm', 'PDF')));
}

/** The languages of the CV: one chip each (the open one is selected), with a × to remove it when there are more. */
function langChips(langs) {
    const group = h('sav-chip-group.lang-chips', {required: true, value: S.lang}, langs.map((l) => {
        const name = langLabel(S.cv, l);
        const chip = h('sav-chip', {value: l, selected: l === S.lang, removable: langs.length > 1, 'remove-label': t('remove_lang') + ' (' + name + ')'}, flag(l), name, langBadge(l));
        chip.addEventListener('sav-remove', (e) => {
            e.preventDefault();
            removeLanguage(l);
        });
        return chip;
    }));
    group.addEventListener('change', (e) => {
        if (e.target !== group) return;
        // the open language stays selected: a second press on it does not switch it off
        if (!group.value) return (group.value = S.lang);
        openLang(group.value);
    });
    return group;
}

/** The version of the CV to write in. */
function openLang(l) {
    if (l === S.lang) return;
    S.lang = l;
    endBurst();
    drawLangbar();
    drawPanel();
    drawPreview();
    redrawSpell();
}

/* the language of a CV and the tag of sav-language-choice: a CV language is the first part of the tag (pt-BR → pt); the
   languages of the list below have their own words, flags, spell check and translation, the others are added by the user */
const LANG_TAGS = {it: 'it-IT', en: 'en-GB', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', pt: 'pt-PT', nl: 'nl-NL', pl: 'pl-PL', ro: 'ro-RO', sv: 'sv-SE'};
const langOfTag = (tag) => String(tag || '').split('-')[0].toLowerCase();
// the name of a language in itself (hrvatski → Hrvatski), from the browser
function nativeName(l) {
    try {
        const n = new Intl.DisplayNames([l], {type: 'language', fallback: 'none'}).of(l);
        if (n) return n.charAt(0).toLocaleUpperCase(l) + n.slice(1);
    } catch {
        /* an unknown code: the code itself */
    }
    return l.toUpperCase();
}

function addLanguage() {
    const inCv = new Set(S.cv.settings.langs.map(langOfTag));
    // every language of the list (about 140, with search): those already in the CV are left out, with all their variants
    const taken = (window.Sav?.languages || []).map((x) => x.tag).filter((tag) => inCv.has(langOfTag(tag)));
    const firstFree = CV_LANGS.find((l) => !inCv.has(l));
    let picked = firstFree || '';
    const sel = h('sav-language-choice', {
        label: t('cv_lang'),
        'native-names': true,
        'sheet-on-mobile': true,
        exclude: taken.join(','),
        value: firstFree ? LANG_TAGS[firstFree] : ''
    });
    // a language without its own words on the CV: the PDF only has the Latin alphabet
    const pdfNote = h('p.note', t('custom_lang_pdf'));
    const showNote = () => (pdfNote.hidden = !picked || CV_LANGS.includes(picked));
    sel.addEventListener('change', () => {
        picked = langOfTag(sel.value);
        showNote();
        trShow();
    });
    showNote();
    const from = h('select', S.cv.settings.langs.map((l) => h('option', {
        value: l,
        selected: l === S.lang
    }, langLabel(S.cv, l))), h('option', {value: ''}, t('add_lang_empty')));
    // automatic translation of the copy, when the models on this site cover the pair
    const trIn = h('input', {type: 'checkbox', checked: true});
    const trBox = h('label.check', trIn, h('span', t('add_lang_translate')));
    const trShow = () => (trBox.hidden = !(from.value && picked && canTranslate(from.value, picked)));
    from.addEventListener('change', trShow);
    trShow();
    const msg = h('p.msg');
    modal(t('add_lang'), h('div.stack', sel, pdfNote, h('label.field', h('span', t('add_lang_from')), from), h('p.note', t('lang_copy_hint')), trBox, msg), [
        {label: t('cancel')},
        {
            label: t('add_lang'), primary: true, run: (close) => {
                const l = picked;
                if (!/^[a-z]{2,3}$/.test(l)) return (msg.textContent = t('custom_lang_need_lang'));
                if (inCv.has(l)) return (msg.textContent = t('custom_lang_exists'));
                if (!CV_LANGS.includes(l)) {
                    // a language added by the user: its name in itself, its own CV words later (Content, last card)
                    if (Array.isArray(S.cv.settings.customLangs) || !S.cv.settings.customLangs) S.cv.settings.customLangs = {};
                    S.cv.settings.customLangs[l] = {name: nativeName(l), words: {}};
                }
                S.cv.content[l] = from.value ? copyLanguage(S.cv.content[from.value], from.value, l, emptyLang()) : freshLang(l);
                S.cv.settings.langs.push(l);
                S.lang = l;
                endBurst();
                close();
                changed(true, t('h_add_lang', {l: langLabel(S.cv, l)}), '', {noSync: true});
                drawLangbar();
                if (from.value && !trBox.hidden && trIn.checked) translateUnits(Object.keys(outdated(S.cv.content[l])), l);
            }
        },
    ]);
}

function freshLang(l) {
    const c = emptyLang();
    c.outdated = {};
    c.review = {};
    c.sections = ['experience', 'education', 'skills', 'languages'].map((k) => ({
        id: uid(),
        type: SECTION_KINDS[k].type,
        kind: k,
        title: SECTION_KINDS[k][l] || SECTION_KINDS[k].en,
        show: true,
        text: '',
        items: []
    }));
    return c;
}

function removeLanguage(l) {
    confirmBox(t('remove_lang_confirm', {lang: langLabel(S.cv, l)}), t('delete'), () => {
        delete S.cv.content[l];
        S.cv.settings.langs = S.cv.settings.langs.filter((x) => x !== l);
        for (const k of ['hiddenLangs', 'noPdfLangs']) S.cv.settings[k] = (S.cv.settings[k] || []).filter((x) => x !== l);
        if (S.cv.settings.defaultLang === l) S.cv.settings.defaultLang = S.cv.settings.langs[0];
        if (!S.cv.settings.langs.includes(S.lang)) S.lang = S.cv.settings.langs[0];
        prune(S.cv);
        changed(true, t('h_del_lang', {l: langLabel(S.cv, l)}), '', {noSync: true});
        drawLangbar();
    });
}

// ---------------------------------------------------------------- the app on a phone or a tablet

/**
 * Installed, the editor is an app of five sections (contents, look, preview, sharing, account) in a bar at the bottom, or on the
 * left when the screen is low or wide. The contents are a list of the parts of the CV, each one opens in a screen of its own;
 * on tablets in portrait the list stays beside it, on wider screens the preview does (app.css lays them out).
 * The cards are the ones of the site: here only one of them is shown at a time.
 */
const TABS = [['content', 'file'], ['design', 'layout'], ['preview', 'eye'], ['share', 'shareArrow'], ['account', 'user']];

const appBtn = (name, label, onclick, cls = '') => h('button.app-btn' + cls, {type: 'button', 'aria-label': label, onclick}, svg(name));

function drawShell() {
    R.save = h('span.save-state', h('i'), h('em', ''));
    R.langbar = h('div.app-lang');
    R.panel = h('div.panel');
    R.preview = h('div.preview');
    R.editor = h('div.editor', R.panel, R.preview);
    R.undoBtn = appBtn('undo', t('undo'), undo);
    R.redoBtn = appBtn('redo', t('redo'), redo);
    R.backBtn = appBtn('back', t('back'), closeScreen, '.app-back');
    R.title = h('h1');
    R.pdfBtn = h('button.btn.btn-primary.app-pdf', {type: 'button', 'aria-label': t('pdf'), onclick: () => makePdf(S.lang)}, svg('download'), 'PDF');
    R.nav = h('nav.app-nav', TABS.map(([k, ico]) => h('button', {type: 'button', 'data-tab': k, onclick: () => openTab(k)}, svg(ico), h('span', t(k === 'account' ? 'account' : 'tab_' + k)))));
    put(app, h('header.app-bar', R.backBtn, h('div.app-title', R.title, R.save), R.langbar, R.pdfBtn, R.undoBtn, R.redoBtn, moreMenu()),
        S.mode === 'draft' && draftBar(), R.editor, R.nav);
    app.className = 'shell' + (S.mode === 'draft' ? ' in-draft' : '');
    pinch(R.preview, () => S.zoom, (z) => {
        S.zoom = z;
        R.sizePaper?.();
    });
    setSaveState(S.saveState);
    drawHistoryButtons();
    drawLangbar();
    drawPanel();
    drawPreview();
}

/** Goes to a section. The contents are the home: back from the other sections goes there. */
function openTab(tab) {
    if (tab === S.tab) {
        if (tab === 'content' && S.screen && !SPLIT.matches) return closeScreen();
        return (R.panel.querySelector('.app-list') || R.panel).scrollTo({top: 0, behavior: 'smooth'});
    }
    if (tab === 'content') {
        S.dropTab?.();
        S.dropTab = null;
    } else S.dropTab ||= layer(() => {
        S.dropTab = null;
        showTab('content');
    });
    showTab(tab);
}

function showTab(tab) {
    S.tab = tab;
    S.preview = WIDE.matches || tab === 'preview';
    S.zoom = 1;
    drawPanel();
    if (tab !== 'content') R.panel.scrollTop = 0;
    drawPreview();
}

/** Opens a part of the contents (the data-anchor of its card). */
function openScreen(anchor) {
    if (!S.screen) S.dropScreen = layer(() => {
        S.dropScreen = null;
        S.screen = '';
        showScreen();
    });
    S.screen = anchor;
    // an only entry has nothing to be chosen from: it is open already
    const s = S.cv.content[S.lang].sections.find((x) => 'sec-' + x.id === anchor);
    if (s?.items.length === 1 && ['timeline', 'list'].includes(s.type) && !S.unfolded.has('item:' + objKey(s.items[0]))) {
        R.panel.querySelector(`[data-sec="${s.id}"] .item-fold`)?.click();
    }
    showScreen();
    const detail = R.panel.querySelector('.app-detail');
    if (!detail) return;
    detail.scrollTop = 0;
    detail.classList.add('enter');
    detail.addEventListener('animationend', (e) => e.target === detail && detail.classList.remove('enter'));
}

function closeScreen() {
    S.dropScreen?.();
    S.dropScreen = null;
    S.screen = '';
    showScreen();
}

/** Shows the open part, or the list; with the two side by side a part is always open. */
function showScreen() {
    if (S.tab !== 'content') return drawAppBar();
    const c = S.cv.content[S.lang];
    if (S.screen.startsWith('sec-') && !c.sections.some((s) => 'sec-' + s.id === S.screen)) return closeScreen(); // deleted, or not in this language
    if (S.screen === 'words' && !S.cv.settings.customLangs?.[S.lang]) return closeScreen();
    const open = S.screen || (SPLIT.matches ? 'profile' : '');
    R.panel.toggleAttribute('data-open', !!S.screen);
    R.panel.querySelectorAll('.app-detail [data-anchor]').forEach((x) => x.classList.toggle('is-open', x.dataset.anchor === open));
    drawAppList();
    drawAppBar();
}

function drawAppBar() {
    const inner = S.tab === 'content' && !!S.screen;
    R.backBtn.hidden = !inner || SPLIT.matches;
    R.title.textContent = inner && !SPLIT.matches ? partName(S.screen) : t(S.tab === 'account' ? 'account' : 'tab_' + S.tab);
    app.dataset.tab = S.tab;
    app.toggleAttribute('data-inner', inner);
    for (const b of R.nav.children) b.toggleAttribute('aria-current', b.dataset.tab === S.tab);
}

function partName(anchor) {
    if (anchor === 'sync') return t('app_check');
    if (anchor === 'words') return t('custom_words');
    const s = S.cv.content[S.lang].sections.find((x) => 'sec-' + x.id === anchor);
    return s ? secName(s) : t(anchor);
}

/** drawPanel() of the installed app: where one was in the list and in the open part is kept. */
function drawAppPanel() {
    const parts = ['.app-list', '.app-detail'];
    const at = parts.map((x) => R.panel.querySelector(x)?.scrollTop || 0);
    const scroll = R.panel.scrollTop;
    const body = h('div.panel-body');
    if (S.tab === 'content') {
        contentTab(body);
        R.list = h('nav.app-list', {'aria-label': t('outline')});
        body.className = 'app-detail';
        put(R.panel, R.list, body);
        showScreen();
        parts.forEach((x, i) => (R.panel.querySelector(x).scrollTop = at[i]));
        return;
    }
    if (S.tab === 'design') designTab(body);
    else if (S.tab === 'share') shareTab(body);
    else if (S.tab === 'account') accountTab(body);
    R.panel.removeAttribute('data-open');
    put(R.panel, body);
    if (S.tab === 'design' && S.look === 'template') drawThumbs();
    R.panel.scrollTop = scroll;
    drawAppBar();
}

/** The parts of the CV, one row each: what there is in it, what is hidden, how much is to be checked. */
function drawAppList() {
    if (!R.list?.isConnected || R.list.querySelector('.dragging')) return;
    const c = S.cv.content[S.lang];
    const p = S.cv.profile;
    const open = S.screen || (SPLIT.matches ? 'profile' : '');
    const notes = (anchor) => R.panel.querySelector(`.app-detail [data-anchor="${anchor}"]`)?.querySelectorAll('.sync-note').length || 0;
    const row = (anchor, ico, title, sub, extra = null) => {
        const n = notes(anchor);
        return h('button.app-row' + (anchor === open ? '.on' : ''), {type: 'button', 'data-to': anchor, 'aria-current': anchor === open ? 'true' : null, onclick: () => openScreen(anchor)},
            ico, h('span.app-row-text', h('b', title), sub && h('small', sub)), extra, n ? h('span.chip-badge', String(n)) : null, svg('chevRight'));
    };
    const sections = sortable(h('div.sort-list', c.sections.map((s) => h('div.app-sort' + (s.show === false ? '.is-hidden' : ''), {'data-sort': ''}, dragHandle(),
        row('sec-' + s.id, null, secName(s), s.type === 'text' ? '' : t(s.items.length === 1 ? 'app_items_1' : 'app_items_n', {n: s.items.length}), s.show === false && svg('eyeOff'))))), 'parts', (from, to) => {
        const s = c.sections[from];
        moveTo(c.sections, from, to);
        changed(true, t('h_move_section', {s: secName(s)}));
    });
    const scroll = R.list.scrollTop;
    put(R.list,
        h('div.app-group', row('profile', S.cv.photo ? h('img.app-face', {src: S.cv.photo, alt: ''}) : h('span.app-face', svg('user')), t('profile'), [p.firstName, p.lastName].filter(Boolean).join(' ') || t('empty_name')),
            row('summary', null, t('summary'), String(c.summary || '').trim().slice(0, 90) || t('summary_hint'))),
        h('h2', t('sections')),
        h('div.app-group', sections, h('button.app-row.app-add', {type: 'button', onclick: addSectionDialog}, svg('plus'), h('span.app-row-text', h('b', t('add_section'))))),
        h('div.app-group', row('footer', null, t('footer'), String(c.footer || '').trim().slice(0, 90)),
            S.cv.settings.customLangs?.[S.lang] && row('words', null, t('custom_words')),
            row('sync', null, t('app_check'), checkState() || ' ')));
    R.list.scrollTop = scroll;
}

/** In a line: is this language up to date with the others, are there words to look at. */
function checkState() {
    const c = S.cv.content[S.lang];
    const langs = S.cv.settings.langs;
    const toDo = Object.keys(outdated(c)).length + Object.keys(review(c)).length + langs.filter((l) => l !== S.lang).reduce((n, l) => n + missingIn(S.cv, l, S.lang).length, 0);
    const wrong = dictCode(S.lang) && spellEnabled() ? spellCount() : 0;
    return [langs.length > 1 && (toDo ? t(toDo === 1 ? 'app_todo_1' : 'app_todo_n', {n: toDo}) : t('app_aligned')), wrong && t(wrong === 1 ? 'sp_count_1' : 'sp_count_n', {n: wrong})].filter(Boolean).join(' · ');
}

function addSectionDialog() {
    const close = modal(t('add_section'), sectionKinds(() => close()));
}

/** The language of the CV one writes in: its flag in the bar, the others in the menu, with the ways to add and remove one. */
function appLangMenu() {
    const langs = S.cv.settings.langs;
    const at = (el, slot) => {
        el?.setAttribute('slot', slot);
        return el;
    };
    const name = langLabel(S.cv, S.lang);
    const others = langs.some((l) => l !== S.lang && langBadge(l)); // the others have something to update
    const dd = h('sav-dropdown', {placement: 'bottom-end', label: t('cv_lang'), 'sheet-on-mobile': true},
        h('sav-button' + (others ? '.has-news' : ''), {slot: 'trigger', variant: 'neutral', appearance: 'outline', caret: true, label: t('cv_lang') + ': ' + name}, flag(S.lang), h('span.app-lang-name', name)),
        langs.map((l) => h('sav-menu-item', {value: l, current: l === S.lang}, at(flag(l), 'prefix'), langLabel(S.cv, l), at(langBadge(l) || (l === S.lang ? svg('check') : null), 'suffix'))),
        h('sav-divider'),
        langs.length < CV_LANGS.length && h('sav-menu-item', {value: '+'}, at(svg('plus'), 'prefix'), t('add_lang')),
        langs.length > 1 && h('sav-menu-item', {value: '-', variant: 'danger'}, at(svg('trash'), 'prefix'), t('remove_lang') + ' (' + name + ')'));
    dd.addEventListener('sav-select', (e) => {
        const v = e.detail.value;
        // once the menu is closed: it is drawn again with the language
        setTimeout(() => (v === '+' ? addLanguage() : v === '-' ? removeLanguage(S.lang) : openLang(v)), 200);
    });
    return dd;
}

/** What is needed now and then: the history, the copy for one application, the PDF in and out. */
function moreMenu() {
    const item = (value, ico, label) => {
        const i = svg(ico);
        i.setAttribute('slot', 'prefix');
        return h('sav-menu-item', {value}, i, label);
    };
    const dd = h('sav-dropdown', {placement: 'bottom-end', label: t('app_more'), 'sheet-on-mobile': true},
        h('button.app-btn', {type: 'button', slot: 'trigger', 'aria-label': t('app_more')}, svg('more')),
        item('pdf', 'download', t('pdf') + ' (' + langLabel(S.cv, S.lang) + ')'),
        item('import', 'upload', t('import_pdf')),
        S.mode === 'cv' && item('draft', 'draft', t('draft_btn')),
        item('history', 'clock', t('history')));
    const run = {pdf: () => makePdf(S.lang), import: importDialog, draft: draftDialog, history: historyDialog};
    dd.addEventListener('sav-show', () => (dd.querySelector('[value=pdf]').lastChild.textContent = t('pdf') + ' (' + langLabel(S.cv, S.lang) + ')'));
    dd.addEventListener('sav-select', (e) => setTimeout(run[e.detail.value], 200));
    return dd;
}

/** The account, and what an app has in its settings: its language, the privacy policy, who made it. */
function accountTab(body) {
    const u = S.user;
    const row = (ico, title, run, cls = '', sub = '') => h('button.app-row' + cls, {type: 'button', onclick: run}, svg(ico), h('span.app-row-text', h('b', title), sub && h('small', sub)), svg('chevRight'));
    body.append(
        h('div.app-who', S.cv.photo ? h('img.app-face', {src: S.cv.photo, alt: ''}) : h('span.app-face', svg('user')), h('div', h('b', u.name), h('span', {'data-select': ''}, u.email))),
        h('div.app-group',
            window.Identity ? row('link', Identity.text('methods'), Identity.methods) : null,
            row('key', u.hasPassword ? t('acc_password') : t('acc_set_password'), passwordDialog)),
        h('div.app-group', h('div.app-row', svg('globe'), h('span.app-row-text', h('b', t('app_lang'))), langSwitch(drawEditor))),
        h('div.app-group', row('logout', t('logout'), logout), row('trash', t('acc_delete'), deleteAccount, '.app-del')),
        h('div.app-group', row('file', t('privacy'), privacyDialog)),
        h('p.app-made', h('a.sm-credit', {href: 'https://www.saveriomorelli.com/', target: '_blank', rel: 'noopener'}, t('made_by') + ' Saverio Morelli')));
}

function passwordDialog() {
    const msg = h('p.msg');
    const cur = h('input', {type: 'password', autocomplete: 'current-password'});
    const nw = h('input', {type: 'password', autocomplete: 'new-password', minlength: 8});
    modal(S.user.hasPassword ? t('acc_password') : t('acc_set_password'), h('div.stack', S.user.hasPassword && h('label.field', h('span', t('acc_current')), cur), h('label.field', h('span', t('acc_new')), nw), msg), [
        {label: t('cancel')},
        {
            label: t('save'), primary: true, run: async (close) => {
                try {
                    S.user = (await api('auth.password', {current: cur.value, password: nw.value})).user;
                    close();
                    toast(t('saved'));
                    drawPanel();
                } catch (e) {
                    msg.textContent = errText(e);
                }
            }
        },
    ]);
}

/** privacy.html over the app, instead of a page that takes its place. */
async function privacyDialog() {
    try {
        const page = new DOMParser().parseFromString(await (await fetch('privacy.html')).text(), 'text/html');
        const doc = page.querySelector('main');
        doc.querySelector('a[href="./"]')?.closest('p').remove();
        doc.querySelector('h1')?.remove();
        doc.className = 'app-doc';
        doc.dataset.select = '';
        doc.querySelectorAll('a[href^="http"]').forEach((a) => Object.assign(a, {target: '_blank', rel: 'noopener'}));
        doc.addEventListener('click', (e) => {
            const to = e.target.closest('a[href^="#"]');
            if (!to) return;
            e.preventDefault();
            doc.querySelector(to.getAttribute('href'))?.scrollIntoView();
        });
        modal(t('privacy'), doc);
        if (getLang() !== 'it') setTimeout(() => doc.querySelector('#en')?.scrollIntoView(), 350);
    } catch (e) {
        toast(t('err_network'), {bad: true});
    }
}

if (IN_APP) {
    addEventListener('click', (e) => {
        if (!e.target.closest?.('a[href="privacy.html"]')) return;
        e.preventDefault();
        privacyDialog();
    });
    // turned, or resized beside another app
    for (const m of [WIDE, SPLIT]) m.addEventListener('change', () => {
        if (!S.cv || !R.nav?.isConnected) return;
        if (WIDE.matches && S.tab === 'preview') openTab('content');
        S.preview = WIDE.matches || S.tab === 'preview';
        showScreen();
        drawPreview();
    });
}

// ---------------------------------------------------------------- languages kept together

/** The CV itself, also while its temporary copy is being edited (the personal dictionary lives there). */
const mainDoc = () => (S.mode === 'draft' ? S.main : S.cv);

/** True when the translation models on this site can translate between the two languages (through English too). */
function canTranslate(from, to) {
    const f = String(from || '').slice(0, 2);
    const tt = String(to || '').slice(0, 2);
    return !!f && !!tt && f !== tt && S.trFrom.has(f) && S.trTo.has(tt);
}

/** The number of parts to update or check in one language, next to its name in the language bar. */
function langBadge(l) {
    const c = S.cv.content[l];
    if (!c || S.cv.settings.langs.length < 2) return null;
    const o = Object.keys(outdated(c)).length;
    const r = Object.keys(review(c)).length;
    if (!o && !r) return null;
    const title = [o && t(o === 1 ? 'sync_outdated_1' : 'sync_outdated_n', {n: o}), r && t(r === 1 ? 'sync_review_1' : 'sync_review_n', {n: r})].filter(Boolean).join(' · ');
    return h('span.chip-badge' + (o ? '' : '.is-review'), {title, 'aria-label': title}, String(o + r));
}

/**
 * The card at the top of the content tab: how this language stands against the others (parts to update, automatic
 * translations to check, entries the others have) and the spell check.
 */
function statusCard() {
    const langs = S.cv.settings.langs;
    const c = S.cv.content[S.lang];
    const rows = [];
    if (langs.length > 1) {
        const o = outdated(c);
        const r = review(c);
        const nO = Object.keys(o).length;
        const nR = Object.keys(r).length;
        if (nO) {
            const sources = [...new Set(Object.values(o))].filter((l) => canTranslate(l, S.lang));
            rows.push(h('div.sync-row.is-outdated', svg('sync'), h('span.sync-text', t(nO === 1 ? 'sync_outdated_1' : 'sync_outdated_n', {n: nO})),
                h('div.sync-actions',
                    sources.map((l) => h('button.btn.btn-sm.btn-primary', {
                        type: 'button',
                        onclick: () => translateUnits(Object.keys(o).filter((k) => o[k] === l), S.lang, l)
                    }, svg('sparkle'), t('sync_translate_all', {lang: langLabel(S.cv, l)}))),
                    h('button.btn.btn-sm', {type: 'button', onclick: () => nextNote('outdated')}, t('sync_next')),
                    h('button.btn.btn-sm.btn-ghost', {
                        type: 'button', onclick: () => confirmBox(t('sync_mark_all_confirm'), t('sync_mark_all'), () => {
                            for (const k of Object.keys(o)) delete o[k];
                            changed(true, t('h_mark_done'), '', {noSync: true});
                        }, false)
                    }, svg('check'), t('sync_mark_all')))));
        }
        if (nR) rows.push(h('div.sync-row.is-review', svg('sparkle'), h('span.sync-text', t(nR === 1 ? 'sync_review_1' : 'sync_review_n', {n: nR})),
            h('div.sync-actions', h('button.btn.btn-sm', {type: 'button', onclick: () => nextNote('review')}, t('sync_next')))));
        for (const l of langs) {
            if (l === S.lang) continue;
            const miss = missingIn(S.cv, l, S.lang);
            if (!miss.length) continue;
            rows.push(h('div.sync-row.is-missing', svg('plus'), h('span.sync-text', t('sync_missing', {lang: langLabel(S.cv, l), n: miss.length})),
                h('div.sync-actions', h('button.btn.btn-sm', {
                    type: 'button', onclick: () => {
                        addMissing(S.cv, l, S.lang);
                        changed(true, t('h_add_missing', {l: langLabel(S.cv, l)}), '', {noSync: true});
                    }
                }, t('sync_add_missing')))));
        }
        if (!rows.length) rows.push(h('div.sync-row.is-ok', svg('check'), h('span.sync-text', t('sync_all_ok'))));
    }
    rows.push(spellRow());
    const keep = h('input', {type: 'checkbox', checked: S.cv.settings.sync !== false});
    keep.addEventListener('change', () => {
        S.cv.settings.sync = keep.checked;
        changed(false, t(keep.checked ? 'h_sync_on' : 'h_sync_off'), '', {noSync: true});
    });
    R.sync = h('section.card.sync-card' + (IN_APP && S.screen === 'sync' ? '.is-open' : ''), {'data-anchor': 'sync'},
        langs.length > 1 && h('div.card-head', h('h3', svg('lang'), t('sync_title')), h('label.switch', {title: t('sync_keep_hint')}, keep, h('span', t('sync_keep')))),
        langs.length > 1 && h('p.note.sync-hint', t('sync_keep_hint')),
        h('div.sync-rows', rows));
    return R.sync;
}

/** The note on a part of this language that changed in another one, or that was translated automatically. */
function syncNote(key) {
    if (!R.notes || S.cv.settings.langs.length < 2) return null;
    const c = S.cv.content[S.lang];
    const from = outdated(c)[key];
    const rev = review(c)[key];
    const src = from || rev;
    if (!src) return null;
    const kind = from ? 'outdated' : 'review';
    const name = langLabel(S.cv, src);
    const srcUnit = units(S.cv.content[src]).get(key);
    const orig = h('div.sync-orig', {hidden: true});
    const showOrig = () => {
        if (!orig.hidden) return (orig.hidden = true);
        const texts = Object.values(srcUnit ? unitTexts(srcUnit) : {});
        put(orig, h('small', flag(src), name), texts.length ? texts.map((x) => h('p', x)) : h('p', '—'));
        orig.hidden = false;
    };
    const btn = (label, run, extra = {}) => h('button.btn.btn-xs' + (extra.primary ? '.btn-primary' : ''), {type: 'button', title: extra.title, onclick: run}, extra.icon && svg(extra.icon), label);
    const actions = [btn(t('note_original'), showOrig)];
    if (from) {
        if (srcUnit && canTranslate(from, S.lang)) actions.push(btn(t('note_translate'), () => translateUnits([key], S.lang, from), {icon: 'sparkle', primary: true}));
        if (srcUnit) actions.push(btn(t('note_copy'), () => {
            const u = units(c).get(key);
            if (!u) return;
            setUnitTexts(S.cv, S.lang, key, Object.fromEntries(u.fields.map((f) => [f, srcUnit.obj[f] ?? ''])));
            delete outdated(c)[key];
            changed(true, t('h_copy_unit', {l: name}), '', {noSync: true});
        }, {title: t('note_copy_t', {lang: name})}));
        actions.push(btn(t('note_done'), () => {
            delete outdated(c)[key];
            changed(false, t('h_mark_done'), '', {noSync: true});
        }, {icon: 'check', title: t('note_done_t')}));
    } else {
        actions.push(btn(t('note_checked'), () => {
            delete review(c)[key];
            changed(false, t('h_mark_checked'), '', {noSync: true});
        }, {icon: 'check'}));
    }
    const el = h('div.sync-note.is-' + kind, {'data-kind': kind},
        h('div.sync-note-row', svg(from ? 'sync' : 'sparkle'), h('span', t(from ? 'note_outdated' : 'note_review', {lang: name})), h('div.sync-note-actions', actions)),
        orig);
    R.notes.set(key, el);
    return el;
}

/** After a change that did not redraw the form: notes that no longer apply go, the summary and the badges follow. */
function refreshSync() {
    if (R.langbar) drawLangbar();
    if (S.tab !== 'content' || !R.sync?.isConnected) return;
    if (IN_APP) setTimeout(drawAppList); // the names and the numbers beside the parts, once the notes are right
    const c = S.cv.content[S.lang];
    const o = outdated(c);
    const r = review(c);
    for (const [key, el] of [...R.notes]) {
        const kind = o[key] ? 'outdated' : r[key] ? 'review' : '';
        if (kind === el.dataset.kind) continue;
        R.notes.delete(key);
        const fresh = kind ? syncNote(key) : null;
        if (fresh) el.replaceWith(fresh);
        else {
            el.closest('.item')?.classList.remove('has-note');
            el.remove();
        }
    }
    R.sync.replaceWith(statusCard());
}

/** Opens the collapsed cards that hold an element. */
function reveal(el) {
    const part = IN_APP && el.closest('.app-detail [data-anchor]');
    if (part && !part.classList.contains('is-open')) openScreen(part.dataset.anchor);
    for (let card = el.closest('.collapsed'), n = 0; card && n < 10; card = el.closest('.collapsed'), n++) {
        const btn = card.querySelector('[data-fold]');
        if (btn) btn.click();
        if (card.classList.contains('collapsed')) card.classList.remove('collapsed');
    }
}

/** Scrolls to the next note of a kind below the reading position (then from the top again). */
function nextNote(kind) {
    const all = [...R.panel.querySelectorAll('.sync-note.is-' + kind)];
    if (!all.length) return;
    const top = R.panel.getBoundingClientRect().top + 120;
    // in the app only one part is on the screen: from its last note one goes to the next part that has some
    const el = IN_APP ? all[(all.indexOf(R.lastNote) + 1) % all.length]
        : all.find((x) => !x.classList.contains('flash') && x.getBoundingClientRect().top > top) || all[0];
    R.lastNote = el;
    reveal(el);
    requestAnimationFrame(() => {
        el.scrollIntoView({block: 'center', behavior: 'smooth'});
        all.forEach((x) => x.classList.remove('flash'));
        el.classList.add('flash');
        setTimeout(() => el.classList.remove('flash'), 1600);
    });
}

// ---------------------------------------------------------------- automatic translation

/** Names of companies, schools and places: copied as they are, never machine-translated ("Beta Spa", "Torino"). */
const NAME_FIELDS = ['org', 'place'];
/** Texts long enough to translate well on their own. */
const LONG_FIELDS = ['text', 'summary', 'value', 'footer'];

/**
 * The fields of a part to translate again: the ones that changed in the other language (when the editor saw the
 * change), the empty ones and the ones still identical to the other language (a fresh copy). When the change is not
 * known (marked in an earlier session) the long texts are redone and short ones already translated are kept.
 */
function fieldsToTranslate(u, s, known) {
    return u.fields.filter((f) => {
        const cur = String(u.obj[f] ?? '');
        if (!cur.trim() || cur === String(s.obj[f] ?? '')) return true;
        if (known) return known.has(f);
        return u.fields.length === 1 || LONG_FIELDS.includes(f);
    });
}

/**
 * Translates parts of `lang` from the language they changed in (or `fromLang`), on this device. Before the first
 * use of a pair the models are downloaded: the size is shown and confirmed first. Each translated part keeps a
 * "check it" mark until the user says it was read again.
 */
async function translateUnits(keys, lang, fromLang = null) {
    if (S.translating || !keys.length) return;
    const c = S.cv.content[lang];
    const groups = new Map();
    for (const k of keys) {
        const from = fromLang || outdated(c)[k];
        if (!from || !S.cv.content[from]) continue;
        if (!groups.has(from)) groups.set(from, []);
        groups.get(from).push(k);
    }
    const pairs = [...groups].filter(([from]) => canTranslate(from, lang));
    if (!pairs.length) {
        const from = [...groups.keys()][0];
        if (from) toast(t('tr_no_pair', {from: langLabel(S.cv, from), to: langLabel(S.cv, lang)}), {bad: true});
        return;
    }
    let bytes = 0;
    for (const [from] of pairs) bytes += await downloadSize(from, lang);
    if (bytes > 0) {
        // closed in any other way than "Download" (Cancel, Escape, a tap outside): nothing happens
        const ok = await new Promise((resolve) => {
            let go = false;
            modal(t('tr_title'), h('div.stack',
                h('p', t('tr_download', {from: langLabel(S.cv, pairs[0][0]), to: langLabel(S.cv, lang), mb: Math.max(1, Math.round(bytes / 1048576))})),
                h('p.note', t('tr_download_data')), h('p.note', t('tr_engine'))), [
                {label: t('cancel')},
                {
                    label: t('tr_go'), primary: true, run: (close) => {
                        go = true;
                        close();
                    }
                },
            ], () => resolve(go));
        });
        if (!ok) return;
    }
    S.translating = true;
    const status = h('p', t('tr_starting'));
    const bar = h('progress', {max: 1, value: 0});
    const closeProgress = modal(t('tr_title'), h('div.stack.tr-progress', status, bar, h('p.note', t('tr_engine'))));
    let count = 0;
    try {
        for (const [from, list] of pairs) {
            const src = units(S.cv.content[from]);
            const now0 = units(S.cv.content[lang]);
            const todo = new Map(); // key → the fields to redo
            const items = [];
            for (const k of list) {
                const u = now0.get(k);
                const s = src.get(k);
                if (!u || !s) continue;
                const fields = fieldsToTranslate(u, s, fieldsToUpdate(lang, k));
                todo.set(k, fields);
                for (const f of fields) if (!NAME_FIELDS.includes(f) && String(s.obj[f] ?? '').trim()) items.push({id: k + '|' + f, text: s.obj[f]});
            }
            const res = items.length ? await translateTexts(items, from, lang, ({phase, done, total}) => {
                bar.max = Math.max(1, total);
                bar.value = done;
                status.textContent = phase === 'download'
                    ? t('tr_downloading', {done: (done / 1048576).toFixed(1), total: (total / 1048576).toFixed(1)})
                    : t('tr_working', {done, total});
            }) : {};
            const now = units(S.cv.content[lang]);
            const marks = outdated(S.cv.content[lang]);
            for (const k of list) {
                const u = now.get(k);
                const s = src.get(k);
                // edited by hand meanwhile (the mark is gone): left as it is
                if (!u || !s || !todo.has(k) || (marks[k] !== from && fromLang === null)) continue;
                setUnitTexts(S.cv, lang, k, Object.fromEntries(todo.get(k).map((f) => [f, NAME_FIELDS.includes(f) ? s.obj[f] ?? '' : res[k + '|' + f] ?? ''])));
                delete marks[k];
                review(S.cv.content[lang])[k] = from;
                count++;
            }
        }
        closeProgress();
        if (count) {
            changed(true, t('h_translate', {l: langLabel(S.cv, lang)}), '', {noSync: true});
            drawLangbar();
            toast(t(count === 1 ? 'tr_done_1' : 'tr_done_n', {n: count}), {ms: 9000});
        }
    } catch (e) {
        console.error(e);
        closeProgress();
        toast(t('tr_failed'), {bad: true});
    } finally {
        S.translating = false;
    }
}

// ---------------------------------------------------------------- spelling

const DICTS = ['de', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'ro', 'sv'];

/** The dictionary (dict/<code>) for a CV language, or null when there is none. */
function dictCode(l) {
    const code = String(l || '').toLowerCase();
    if (code.startsWith('en')) {
        if (code === 'en-gb' || code === 'en-us') return code;
        return localStorage.getItem('mc_en_variant') || (navigator.language === 'en-US' ? 'en-us' : 'en-gb');
    }
    return DICTS.includes(code.slice(0, 2)) ? code.slice(0, 2) : null;
}

function addToDictionary(word) {
    const d = (mainDoc().settings.dictionary ||= []);
    if (!d.some((x) => x.toLowerCase() === word.toLowerCase())) d.push(word);
    scheduleSave(); // not a step of the history: undoing a text must not take words out of the dictionary
    toast(t('h_dict_add', {w: word}), {ms: 2500});
    if (S.tab === 'content' && R.sync?.isConnected) R.sync.replaceWith(statusCard());
}

function spellRow() {
    const code = dictCode(S.lang);
    R.spellText = h('span.sync-text');
    R.spellNext = h('button.btn.btn-sm', {type: 'button', onclick: () => nextSpell()}, t('sync_next'));
    const on = h('input', {type: 'checkbox', checked: spellEnabled()});
    on.addEventListener('change', () => {
        localStorage.setItem('mc_spell', on.checked ? '1' : '0');
        setSpellEnabled(on.checked);
        drawSpellStatus();
    });
    // English spelling: two buttons like the language switch at the top (a native select looks out of place here)
    const en = S.lang.startsWith('en') && !/^en-(gb|us)$/.test(S.lang) && h('sav-button-group.seg', {label: t('sp_en_variant'), title: t('sp_en_variant')},
        [['en-gb', t('sp_en_gb')], ['en-us', t('sp_en_us')]].map(([v, label]) => {
            const on = (b, yes) => {
                b.setAttribute('variant', yes ? 'primary' : 'neutral');
                b.setAttribute('appearance', yes ? 'soft' : 'outline');
                b.setAttribute('aria-pressed', yes ? 'true' : 'false');
            };
            const b = h('sav-button', {
                size: 'sm', onclick: () => {
                    localStorage.setItem('mc_en_variant', v);
                    b.parentElement.querySelectorAll('sav-button').forEach((x) => on(x, x === b));
                    redrawSpell();
                }
            }, label);
            on(b, dictCode('en') === v);
            return b;
        }));
    const n = (mainDoc().settings.dictionary || []).length;
    const row = h('div.sync-row.is-spell', svg('spell'), R.spellText,
        h('div.sync-actions',
            code && R.spellNext,
            en,
            h('button.btn.btn-sm.btn-ghost', {type: 'button', onclick: dictionaryDialog}, svg('book'), t('sp_dict', {n})),
            code && h('label.switch', {title: t('sp_on')}, on, h('span', t('sp_on')))));
    requestAnimationFrame(drawSpellStatus);
    return row;
}

function drawSpellStatus() {
    const line = IN_APP && R.list?.querySelector('[data-to=sync] small');
    if (line) line.textContent = checkState() || ' ';
    if (!R.spellText?.isConnected) return;
    const code = dictCode(S.lang);
    const n = spellCount();
    let text;
    if (!code) text = t('sp_no_dict');
    else if (!spellEnabled()) text = t('sp_off');
    else text = n ? t(n === 1 ? 'sp_count_1' : 'sp_count_n', {n}) : t('sp_ok');
    R.spellText.textContent = text;
    R.spellText.parentElement.classList.toggle('has-issues', !!(code && spellEnabled() && n));
    R.spellNext.disabled = !n || !spellEnabled();
}

function dictionaryDialog() {
    const list = h('div.dict-list');
    const draw = () => {
        const d = mainDoc().settings.dictionary || [];
        put(list, d.length ? [...d].sort((a, b) => a.localeCompare(b)).map((w) => h('span.dict-word', w, h('button', {
            type: 'button', title: t('delete'), 'aria-label': t('delete') + ' ' + w, onclick: () => {
                mainDoc().settings.dictionary = d.filter((x) => x !== w);
                scheduleSave();
                draw();
                redrawSpell();
                toast(t('h_dict_del', {w}), {ms: 2500});
            }
        }, svg('x')))) : h('p.note', t('sp_dict_empty')));
    };
    draw();
    modal(t('sp_dict_title'), h('div.stack', h('p.note', t('sp_dict_hint')), list), [{
        label: t('close'), primary: true
    }], () => S.tab === 'content' && R.sync?.isConnected && R.sync.replaceWith(statusCard()));
}

// ---------------------------------------------------------------- the temporary copy

/**
 * A copy of the whole CV for one application (S.draft): opened in the same editor, where S.cv then holds the copy's
 * settings, profile and content and S.main keeps the CV's own. Saved with the CV (cv.save, "draft"), never public.
 */
function draftDialog() {
    const d = S.draft;
    const nameIn = h('input', {maxlength: 60, placeholder: t('draft_name_ph'), autocomplete: 'off'});
    const date = d ? new Date(d.createdAt).toLocaleDateString(getLang(), {day: 'numeric', month: 'long', year: 'numeric'}) : '';
    modal(t('draft_title'), h('div.stack',
        h('p', t('draft_body')),
        d && h('p.note.draft-existing', svg('draft'), h('span', t('draft_existing', {name: '«' + (d.name || t('draft_title')) + '»', date}))),
        h('label.field', h('span', t('draft_name')), nameIn)), [
        {label: t('cancel')},
        d && {
            label: t('draft_continue'), primary: true, run: (close) => {
                close();
                enterDraft();
            }
        },
        {
            label: t('draft_new'), primary: !d, run: (close) => {
                const name = nameIn.value.trim();
                close();
                if (d) confirmBox(t('draft_replace_confirm'), t('draft_new'), () => startDraft(name));
                else startDraft(name);
            }
        },
    ].filter(Boolean));
}

function startDraft(name) {
    S.draft = {name, createdAt: new Date().toISOString(), ...clone({settings: S.cv.settings, profile: S.cv.profile, content: S.cv.content})};
    S.draft.settings.public = false;
    enterDraft();
    scheduleSave(300);
}

function enterDraft() {
    if (!S.draft || S.mode === 'draft') return;
    S.main = {settings: S.cv.settings, profile: S.cv.profile, content: S.cv.content};
    Object.assign(S.cv, {settings: S.draft.settings, profile: S.draft.profile, content: S.draft.content});
    S.mode = 'draft';
    switchedDoc();
}

/** The copy as it is now (while it is edited, its parts are in S.cv). */
function draftNow() {
    if (S.mode !== 'draft') return S.draft;
    return {name: S.draft.name, createdAt: S.draft.createdAt, settings: S.cv.settings, profile: S.cv.profile, content: S.cv.content};
}

function leaveDraft(keep = true) {
    if (S.mode !== 'draft') return;
    S.draft = keep ? draftNow() : null;
    Object.assign(S.cv, S.main);
    S.main = null;
    S.mode = 'cv';
    switchedDoc();
}

function switchedDoc() {
    if (!S.cv.settings.langs.includes(S.lang)) S.lang = S.cv.settings.defaultLang;
    S.base = clone(S.cv.content);
    endBurst();
    drawEditor();
    resetHistory();
    R.panel.scrollTop = 0;
}

function deleteDraft() {
    confirmBox(t('draft_delete_confirm'), t('draft_delete'), () => {
        if (S.mode === 'draft') leaveDraft(false);
        S.draft = null;
        scheduleSave(300);
        toast(t('draft_deleted'));
    });
}

function draftBar() {
    return h('div.draft-bar', {role: 'status'},
        svg('draft'),
        h('span.draft-text', h('b', t('draft_banner') + (S.draft?.name ? ': ' + S.draft.name : '')), h('span.hide-sm', ' — ' + t('draft_banner_b'))),
        h('span.spacer'),
        h('button.btn.btn-sm.btn-ghost', {type: 'button', onclick: deleteDraft, title: t('draft_delete'), 'aria-label': t('draft_delete')}, svg('trash'), h('span.hide-sm', t('draft_delete'))),
        h('button.btn.btn-sm', {type: 'button', onclick: () => leaveDraft()}, svg('undo'), t('draft_back')));
}

// ---------------------------------------------------------------- activity history, undo and redo

/**
 * Each step keeps a snapshot of the whole document (settings, profile, content): small JSON, so undoing is just
 * putting a snapshot back. The photo lives on the server and is not part of it.
 */
const H = {steps: [], pos: -1, lastKey: '', lastAt: 0};
const HISTORY_MAX = 150;
const objIds = new WeakMap();
let objSeq = 0;

/** A stable id for an object of the document: the fields of one entry share it, so typing in them groups well. */
function objKey(o) {
    if (!objIds.has(o)) objIds.set(o, ++objSeq);
    return objIds.get(o);
}

function snapshot() {
    return JSON.stringify({settings: S.cv.settings, profile: S.cv.profile, content: S.cv.content});
}

function resetHistory() {
    H.steps = [{label: t('h_open'), snap: snapshot(), at: Date.now()}];
    H.pos = 0;
    H.lastKey = '';
    drawHistoryButtons();
}

function record(label, key) {
    if (!S.cv || H.pos < 0) return;
    const snap = snapshot();
    if (H.steps[H.pos].snap === snap) return;
    R.undoToast?.remove(); // it would undo this step, not the one it speaks of
    const now = Date.now();
    if (key && key === H.lastKey && now - H.lastAt < 2000 && H.pos === H.steps.length - 1 && H.pos > 0) {
        Object.assign(H.steps[H.pos], {snap, at: now}); // still typing in the same field: one step
    } else {
        H.steps = H.steps.slice(0, H.pos + 1);
        H.steps.push({label, snap, at: now});
        if (H.steps.length > HISTORY_MAX) H.steps.splice(1, 1); // the first step (CV opened) always stays
        H.pos = H.steps.length - 1;
    }
    H.lastKey = key;
    H.lastAt = now;
    drawHistoryButtons();
}

function goToStep(pos) {
    if (pos < 0 || pos >= H.steps.length || pos === H.pos) return;
    H.pos = pos;
    H.lastKey = '';
    const d = JSON.parse(H.steps[pos].snap);
    const dict = mainDoc().settings.dictionary;
    Object.assign(S.cv, d);
    if (S.mode === 'cv') S.cv.settings.dictionary = dict; // the personal dictionary is not part of the history
    if (!S.cv.settings.langs.includes(S.lang)) S.lang = S.cv.settings.defaultLang;
    S.base = clone(S.cv.content);
    endBurst();
    dirty = true;
    setSaveState('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 800);
    drawLangbar();
    drawPanel();
    schedulePreview();
    drawHistoryButtons();
    redrawSpell();
}

/** The history in a window of its own (the installed app): a tap goes back, or forward, to a step. */
function historyDialog() {
    const fmt = new Intl.DateTimeFormat(getLang(), {hour: '2-digit', minute: '2-digit'});
    const close = modal(t('history'), h('div.app-group', H.steps.map((step, i) => h('button.app-row' + (i === H.pos ? '.on' : i > H.pos ? '.ahead' : ''), {
        type: 'button', 'aria-current': i === H.pos ? 'step' : null, onclick: () => {
            close();
            goToStep(i);
        }
    }, h('time', fmt.format(step.at)), h('span.app-row-text', h('b', step.label)), i === H.pos ? h('em', t('history_now')) : null)).reverse()));
}

const undo = () => goToStep(H.pos - 1);
const redo = () => goToStep(H.pos + 1);

function drawHistoryButtons() {
    if (!R.undoBtn) return;
    R.undoBtn.disabled = H.pos <= 0;
    R.redoBtn.disabled = H.pos >= H.steps.length - 1;
    R.undoBtn.title = H.pos > 0 ? t('undo') + ': ' + H.steps[H.pos].label : t('undo');
    R.redoBtn.title = H.pos < H.steps.length - 1 ? t('redo') + ': ' + H.steps[H.pos + 1].label : t('redo');
    if (R.historyList?.isConnected) drawHistoryList();
}

function historyMenu() {
    const dd = h('sav-dropdown.history-menu', {placement: 'bottom-end', label: t('history'), 'sheet-on-mobile': true},
        h('sav-button', {slot: 'trigger', size: 'sm', square: true, variant: 'neutral', appearance: 'ghost', label: t('history'), title: t('history')}, svg('clock')));
    R.historyList = dd;
    // the steps are written when the menu opens, and again after each change while it is open
    for (const ev of ['pointerdown', 'keydown']) dd.firstChild.addEventListener(ev, () => !dd.open && drawHistoryList(), true);
    dd.addEventListener('sav-select', (e) => goToStep(+e.detail.value));
    drawHistoryList();
    return dd;
}

function drawHistoryList() {
    const dd = R.historyList;
    if (!dd) return;
    const fmt = new Intl.DateTimeFormat(getLang(), {hour: '2-digit', minute: '2-digit', second: '2-digit'});
    const hint = /Mac|iPhone|iPad/.test(navigator.platform) ? t('history_hint').replace(/Ctrl\+/g, '⌘').replace(/(Maiusc|Shift)\+/g, '⇧') : t('history_hint');
    for (const k of [...dd.children]) if (k.slot !== 'trigger') k.remove();
    dd.append(h('sav-menu-label', h('b', t('history')), h('span.history-hint', hint)),
        ...H.steps.map((step, i) => h('sav-menu-item' + (i === H.pos ? '.now' : i > H.pos ? '.ahead' : ''), {value: String(i), 'aria-current': i === H.pos ? 'step' : undefined},
            h('time', {slot: 'prefix'}, fmt.format(step.at)), step.label, i === H.pos ? h('em', {slot: 'suffix'}, t('history_now')) : null)).reverse());
}

document.addEventListener('keydown', (e) => {
    if (!S.cv || !R.editor?.isConnected || document.querySelector('sav-dialog[open]')) return;
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
    } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault();
        redo();
    }
});

// ---------------------------------------------------------------- drag and drop

function moveTo(arr, from, to) {
    const [x] = arr.splice(from, 1);
    arr.splice(to, 0, x);
}

/** ↑ and ↓: the same moves as drag and drop, one step at a time; the focus follows the button. */
function moveButtons(arr, i, label, listKey) {
    const go = (d, cls) => {
        moveTo(arr, i, i + d);
        changed(true, label());
        requestAnimationFrame(() => R.panel.querySelector(`[data-list="${CSS.escape(listKey)}"]`)?.querySelectorAll(':scope > [data-sort]')[i + d]?.querySelector('.' + cls)?.focus());
    };
    const up = iconBtn('up', t('move_up'), () => go(-1, 'mv-up'), '.mv-up');
    const down = iconBtn('down', t('move_down'), () => go(1, 'mv-down'), '.mv-down');
    up.disabled = i === 0;
    down.disabled = i === arr.length - 1;
    return h('span.move-btns', up, down);
}

/** The handle that drags a row: also a keyboard control (↑/↓ move the row). */
function dragHandle() {
    return h('button.drag', {type: 'button', title: t('drag'), 'aria-label': t('drag') + ' (↑ ↓)'}, svg('grip'));
}

/** What scrolls under a list: the panel, one of its two parts in the installed app, the window on a phone. */
function scrollerOf(list) {
    for (const el of [list.closest('.app-list, .app-detail'), R.panel]) {
        if (el && el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY !== 'visible') return el;
    }
    return document.scrollingElement;
}

/** Animates the rows that change place (FLIP): fn moves the DOM, the rows glide to their new spot. */
function flip(list, fn) {
    const els = [...list.children];
    const before = new Map(els.map((el) => [el, el.getBoundingClientRect().top]));
    fn();
    for (const el of els) {
        if (el.classList.contains('dragging') || !el.isConnected) continue;
        const dy = before.get(el) - el.getBoundingClientRect().top;
        if (!dy) continue;
        el.style.transition = 'none';
        el.style.transform = `translateY(${dy}px)`;
        requestAnimationFrame(() => {
            el.style.transition = 'transform .16s ease';
            el.style.transform = '';
        });
    }
}

/**
 * Drag to reorder the [data-sort] children of list, with mouse, finger or pen: the row follows the pointer, the
 * others make room, the panel scrolls near its edges. onMove(from, to) changes the data (and redraws).
 * key: the data-list name, to give the focus back to the handle after a keyboard move.
 */
function sortable(list, key, onMove) {
    list.dataset.list = key;
    const rows = () => [...list.children].filter((el) => el.hasAttribute('data-sort'));
    const refocus = (to) => requestAnimationFrame(() => R.panel.querySelector(`[data-list="${CSS.escape(key)}"]`)?.querySelectorAll(':scope > [data-sort]')[to]?.querySelector('.drag')?.focus());
    list.addEventListener('keydown', (e) => {
        const handle = e.target.closest?.('.drag');
        if (!handle || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        const row = handle.closest('[data-sort]');
        if (row?.parentElement !== list) return;
        e.preventDefault();
        const from = rows().indexOf(row);
        const to = from + (e.key === 'ArrowUp' ? -1 : 1);
        if (to < 0 || to >= rows().length) return;
        onMove(from, to);
        refocus(to);
    });
    list.addEventListener('pointerdown', (e) => {
        const handle = e.target.closest('.drag');
        const row = handle?.closest('[data-sort]');
        if (!handle || row?.parentElement !== list || e.button > 0) return;
        e.preventDefault();
        handle.focus({preventScroll: true});
        const from = rows().indexOf(row);
        // long cards (sections) shrink to their title bar while dragging: the list becomes short and easy to sort
        if (list.classList.contains('fold-on-drag')) {
            const before = row.getBoundingClientRect().top;
            list.classList.add('folded');
            const scroller0 = scrollerOf(list);
            scroller0.scrollTop += row.getBoundingClientRect().top - before; // keep the grabbed card under the pointer
        }
        const rect = row.getBoundingClientRect();
        const dy = Math.min(e.clientY - rect.top, rect.height - 8);
        const slot = h('div.drop-slot', {style: `height:${rect.height}px`});
        row.after(slot);
        row.classList.add('dragging');
        Object.assign(row.style, {
            position: 'fixed',
            left: rect.left + 'px',
            top: rect.top + 'px',
            width: rect.width + 'px',
            zIndex: 60
        });
        document.body.classList.add('is-dragging');
        try {
            handle.setPointerCapture(e.pointerId); // keeps the moves coming even when the pointer leaves the handle
        } catch (err) { /* synthetic events have no capturable pointer */
        }
        const scroller = scrollerOf(list);
        const panelScrolls = scroller !== document.scrollingElement;
        let y = e.clientY;
        let raf = 0;
        // the row follows the pointer and the slot moves at every pointer move...
        const update = () => {
            row.style.top = y - dy + 'px';
            let before = null;
            for (const el of rows()) {
                if (el === row) continue;
                const r = el.getBoundingClientRect();
                if (y < r.top + r.height / 2) {
                    before = el;
                    break;
                }
            }
            if (before ? slot.nextElementSibling !== before && before !== slot : list.lastElementChild !== slot) {
                flip(list, () => (before ? list.insertBefore(slot, before) : list.append(slot)));
            }
        };
        // ...and, at every frame, the panel (or the window on a phone) scrolls when the pointer is near its edges
        const tick = () => {
            const box = panelScrolls ? scroller.getBoundingClientRect() : {top: 0, bottom: innerHeight};
            const edge = 70;
            const before = scroller.scrollTop;
            if (y < box.top + edge) scroller.scrollTop -= Math.ceil((box.top + edge - y) / 6);
            else if (y > box.bottom - edge) scroller.scrollTop += Math.ceil((y - box.bottom + edge) / 6);
            if (scroller.scrollTop !== before) update();
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        const onMovePointer = (ev) => {
            y = ev.clientY;
            update();
        };
        const end = () => {
            cancelAnimationFrame(raf);
            handle.removeEventListener('pointermove', onMovePointer);
            handle.removeEventListener('pointerup', end);
            handle.removeEventListener('pointercancel', end);
            document.body.classList.remove('is-dragging');
            list.classList.remove('folded');
            row.classList.remove('dragging');
            row.removeAttribute('style');
            list.insertBefore(row, slot);
            slot.remove();
            const to = rows().indexOf(row);
            if (to !== from) {
                onMove(from, to);
                refocus(to);
            }
        };
        handle.addEventListener('pointermove', onMovePointer);
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
    });
    return list;
}

// ---------------------------------------------------------------- saving

let saveTimer = null;
let saving = null;
let dirty = false;

function setSaveState(state) {
    S.saveState = state;
    if (!R.save) return;
    R.save.className = 'save-state' + (state === 'saving' ? ' busy' : state === 'failed' ? ' bad' : '');
    R.save.querySelector('em').textContent = state === 'saving' ? t('saving') : state === 'failed' ? t('save_failed') : t('saved');
}

/**
 * Something changed: the preview follows at once, the server a moment later. redraw: rebuild the form too.
 * label: what the activity history shows; key: changes with the same key within 2 s are one step (typing).
 * The change is repeated in the other languages (langsync.js) unless opts.noSync: translations, copies and other
 * changes made for one language only.
 */
function changed(redraw = false, label = '', key = '', opts = {}) {
    if (!opts.noSync && S.base) syncChange(S.cv, S.lang, S.base[S.lang]);
    S.base = clone(S.cv.content);
    record(label || t('h_generic'), key);
    dirty = true;
    setSaveState('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 1200);
    if (redraw) drawPanel();
    else refreshSync();
    schedulePreview();
}

/** What is saved: the CV and its temporary copy (while the copy is edited, S.cv holds the copy). */
function payload() {
    const main = S.mode === 'draft' ? S.main : S.cv;
    return {settings: main.settings, profile: main.profile, content: main.content, draft: draftNow(), base: S.cv.rev};
}

function scheduleSave(ms = 600) {
    dirty = true;
    setSaveState('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, ms);
}

async function save() {
    if (saving) {
        saveTimer = setTimeout(save, 400);
        return;
    }
    if (S.conflict) return; // another window saved a newer version: only a reload can continue
    dirty = false;
    saving = api('cv.save', payload()).then((d) => {
        if (typeof d.rev === 'number') S.cv.rev = d.rev;
        setSaveState(dirty ? 'saving' : 'saved');
    }).catch((e) => {
        dirty = true;
        setSaveState('failed');
        if (e.message === 'cv_conflict') {
            // the CV was saved by another window or device: never overwrite it, offer to reload
            S.conflict = true;
            clearTimeout(saveTimer);
            return toast(errText(e), {
                bad: true, ms: 60000, action: {
                    label: t('reload'), run: () => {
                        dirty = false;
                        location.reload();
                    }
                }
            });
        }
        if (e.message === 'csrf' || e.message === 'unauthenticated') return toast(errText(e), {bad: true, ms: 60000, action: {label: t('reload'), run: () => location.reload()}});
        if (e.message !== 'network' && e.message !== 'server') toast(errText(e), {bad: true});
        clearTimeout(saveTimer);
        saveTimer = setTimeout(save, 5000);
    }).finally(() => (saving = null));
    await saving;
}

async function flushSave() {
    if (dirty) {
        clearTimeout(saveTimer);
        await save();
    } else if (saving) await saving;
}

window.addEventListener('beforeunload', (e) => {
    if (!dirty || !S.cv) return;
    // last try: keepalive survives the closing page
    fetch('api/?r=cv.save', {
        method: 'POST',
        keepalive: true,
        credentials: 'same-origin',
        headers: {'Content-Type': 'application/json', 'X-CSRF-Token': S.csrf},
        body: JSON.stringify(payload())
    });
    e.preventDefault();
});

// ---------------------------------------------------------------- preview

let previewQueued = false;

function schedulePreview() {
    if (previewQueued) return;
    previewQueued = true;
    requestAnimationFrame(() => {
        previewQueued = false;
        drawPreview();
        if (S.tab === 'design' && S.look === 'template') drawThumbs();
    });
}

function model(lang = S.lang, cv = S.cv) {
    return buildModel(cv, lang, cv.photo || null);
}

/** Top and bottom margin of the PDF pages of each template, in preview pixels (see pageMargins in pdf.js). */
const PAGE_PAD = {
    classic: 48,
    modern: 40,
    minimal: 56,
    elegant: 52,
    banner: 48,
    timeline: 48,
    compact: 36,
    studio: 48,
    monogram: 48,
    contrast: 48,
    swiss: 52
};
const PAGE_H = 1123; // an A4 page at 96 dpi, the width of the preview being 794

/**
 * Paginates the preview the way the PDF does: an entry (or a heading with its first entry) that would cross the end of
 * a page moves to the top of the next one. Only what fits on a page is moved; long free text flows on, as in the PDF.
 */
function paginate(root, template) {
    root.querySelectorAll('[data-push]').forEach((el) => {
        el.style.marginTop = el.dataset.push;
        delete el.dataset.push;
    });
    const pad = PAGE_PAD[template] ?? 48;
    const blocks = [];
    for (const sec of root.querySelectorAll('.cv-sec')) {
        const units = [...sec.querySelectorAll(':scope > .cv-item, :scope > ul > li, :scope > .cv-text > p, :scope > .cv-text > ul > li, :scope > .cv-fields > div, :scope > .cv-contacts > li')];
        const head = sec.querySelector(':scope > h3');
        // the heading travels with the first entry of its section
        if (head || units.length) blocks.push({el: sec, last: units[0] || head});
        for (const u of units.slice(1)) blocks.push({el: u, last: u});
    }
    const footer = root.querySelector('.cv-footer');
    if (footer) blocks.push({el: footer, last: footer});
    const origin = root.getBoundingClientRect().top;
    for (const b of blocks) {
        const top = b.el.getBoundingClientRect().top - origin;
        const bottom = b.last.getBoundingClientRect().bottom - origin;
        const page = Math.floor(top / PAGE_H);
        const end = (page + 1) * PAGE_H - pad;
        if (bottom <= end || top <= page * PAGE_H + pad + 1 || bottom - top > PAGE_H - 2 * pad) continue;
        b.el.dataset.push = b.el.style.marginTop || '';
        const margin = parseFloat(getComputedStyle(b.el).marginTop) || 0;
        b.el.style.marginTop = margin + ((page + 1) * PAGE_H + pad - top) + 'px';
    }
}

function drawPreview() {
    if (!R.preview || !S.preview) return;
    const scroll = R.preview.scrollTop;
    const paper = h('div.paper-scale', {html: renderCV(model(), 'paper')});
    const wrap = h('div.paper-wrap', paper);
    put(R.preview, wrap);
    let height = 0;
    const fit = () => {
        paper.style.transform = '';
        fixContactSeparators(paper);
        paginate(paper.firstElementChild, S.cv.settings.template);
        height = paper.firstElementChild.offsetHeight;
        size();
    };
    const size = R.sizePaper = () => {
        const avail = R.preview.clientWidth - (IN_APP ? 24 : 48);
        const scale = Math.min(1.1, Math.max(0.3, avail / 794)) * S.zoom;
        paper.style.transform = `scale(${scale})`;
        wrap.style.width = 794 * scale + 'px';
        wrap.style.height = height * scale + 'px';
        wrap.querySelectorAll('.page-break').forEach((b) => b.remove());
        for (let p = 1; p * 1123 < height - 40; p++) wrap.append(h('div.page-break', {style: `top:${p * 1123 * scale}px`}, h('span', (getLang() === 'it' ? 'Pagina ' : 'Page ') + (p + 1))));
    };
    fit();
    R.preview.scrollTop = scroll;
    document.fonts?.ready.then(fit);
}

window.addEventListener('resize', () => R.preview && S.cv && drawPreview());

// ---------------------------------------------------------------- the form

function drawPanel() {
    if (!R.panel) return;
    if (IN_APP) return drawAppPanel();
    const scroll = R.panel.scrollTop;
    // the three parts of the panel: segmented tabs (their panels stay empty: the body below is drawn for the open one)
    const tabs = h('sav-tabs.tabs', {appearance: 'segmented', active: S.tab}, [['content', t('tab_content')], ['design', t('tab_design')], ['share', t('tab_share')]].map(([k, label]) => h('sav-tab', {name: k, label, active: S.tab === k})));
    tabs.addEventListener('sav-tab-show', (e) => {
        if (e.target !== tabs || e.detail.name === S.tab) return;
        S.tab = e.detail.name;
        drawPanel();
        R.panel.scrollTop = 0;
    });
    const body = h('div.panel-body');
    if (S.tab === 'content') {
        contentTab(body);
        body.prepend(outline());
    } else if (S.tab === 'design') designTab(body);
    else shareTab(body);
    put(R.panel, tabs, body);
    if (S.tab === 'design') drawThumbs(); // after the panel is on the page
    R.panel.scrollTop = scroll;
}

/** A text field bound to obj[key]. */
function textField(label, obj, key, opts = {}) {
    const tag = opts.area ? 'textarea' : 'input';
    const el = h(tag, {
        type: opts.area ? undefined : opts.type || 'text',
        value: obj[key] ?? '',
        placeholder: opts.placeholder,
        maxlength: opts.max,
        rows: opts.rows,
        list: opts.list,
        // the details of the person: the phone knows them already
        autocomplete: (IN_APP && opts.fill) || 'off',
        autocapitalize: opts.caps,
        enterkeyhint: opts.area ? undefined : 'done'
    });
    el.addEventListener('input', () => {
        obj[key] = el.value;
        // typing in one field is one step of the history (see record)
        changed(false, t('h_edit', {f: opts.histLabel || label || '…'}), (opts.histKey || 'o' + objKey(obj)) + ':' + key);
        opts.onInput?.(el.value);
    });
    if (label) el.setAttribute('aria-label', label);
    // a div, not a label: the show/hide switch next to the title is a label of its own
    const field = h('div.field', opts.noLabel ? null : h('span', label, opts.extra || null), el, opts.hint ? h('small', opts.hint) : null);
    if (opts.spell !== false && (opts.area || !opts.type || opts.type === 'text')) attachSpell(el, S.lang);
    return field;
}

function showSwitch(obj, key, what = '') {
    const input = h('input', {
        type: 'checkbox',
        checked: obj[key] !== false,
        'aria-label': t('show_on_cv') + (what ? ' — ' + what : '')
    });
    const onChange = typeof what === 'function' ? what : null;
    input.addEventListener('change', () => {
        obj[key] = input.checked;
        changed(false, t('h_show', {f: typeof what === 'string' && what ? what : t(key === 'photo' ? 'photo' : 'show_on_cv')}));
        onChange?.(input.checked);
    });
    return h('label.switch', {title: t('show_on_cv')}, input, h('span', t('show_on_cv')));
}

function contentTab(body) {
    const c = S.cv.content[S.lang];
    const p = S.cv.profile;
    const show = S.cv.settings.show;
    R.notes = new Map();
    body.append(statusCard());

    // Personal details
    const photoBox = h('div.photo-box', S.cv.photo ? h('img', {src: S.cv.photo, alt: ''}) : svg('user'));
    const fileIn = h('input', {
        type: 'file',
        accept: 'image/jpeg,image/png,image/webp',
        hidden: true,
        onchange: () => fileIn.files[0] && uploadPhoto(fileIn.files[0])
    });
    const photoRow = h('div.photo-row', photoBox, h('div.photo-actions',
        h('div.row', h('button.btn.btn-sm', {
                type: 'button',
                onclick: () => fileIn.click()
            }, svg('upload'), S.cv.photo ? t('photo_change') : t('photo_upload')),
            S.cv.photo && h('button.btn.btn-sm.btn-ghost.btn-danger', {
                type: 'button',
                onclick: removePhoto
            }, t('photo_remove'))),
        showSwitch(show, 'photo')), fileIn);

    const links = sortable(h('div.stack.sort-list', (p.links || []).map((l, i) => h('div.kv-row', {'data-sort': ''},
        dragHandle(),
        h('div.kv-inputs',
            h('input', {
                value: l.label,
                placeholder: t('link_label') + ' (LinkedIn…)',
                'aria-label': t('link_label'),
                oninput: (e) => {
                    l.label = e.target.value;
                    changed(false, t('h_edit', {f: t('links')}), 'link' + objKey(l));
                }
            }),
            h('input', {
                type: 'url', value: l.url, placeholder: 'https://', 'aria-label': t('link_url'), oninput: (e) => {
                    l.url = e.target.value;
                    changed(false, t('h_edit', {f: t('links')}), 'link' + objKey(l));
                }
            })),
        h('span'),
        iconBtn('trash', t('delete'), () => {
            p.links.splice(i, 1);
            changed(true, t('h_del_link'));
        })))), 'links', (from, to) => {
        moveTo(p.links, from, to);
        changed(true, t('h_move_item', {s: t('links')}));
    });
    const linksBox = h('div.stack', links, h('div.row', h('button.btn.btn-sm', {
        type: 'button', onclick: () => {
            (p.links ||= []).push({label: '', url: ''});
            changed(true, t('h_add_link'));
        }
    }, svg('plus'), t('add_link')), h('span.grow'), showSwitch(show, 'links', t('links'))));

    const fields = sortable(h('div.stack.sort-list', c.fields.map((f, i) => h('div.kv-row', {'data-sort': ''},
        dragHandle(),
        h('div.kv-inputs.spell-me',
            h('input', {
                value: f.label, placeholder: t('field_label'), 'aria-label': t('field_label'), oninput: (e) => {
                    f.label = e.target.value;
                    changed(false, t('h_edit', {f: f.label || t('custom_fields')}), 'field' + objKey(f));
                }
            }),
            h('input', {
                value: f.value, placeholder: t('field_value'), 'aria-label': t('field_value'), oninput: (e) => {
                    f.value = e.target.value;
                    changed(false, t('h_edit', {f: f.label || t('custom_fields')}), 'field' + objKey(f));
                }
            })),
        h('label.switch', {title: t('show_on_cv')}, h('input', {
            type: 'checkbox', checked: f.show !== false, 'aria-label': t('show_on_cv'), onchange: (e) => {
                f.show = e.target.checked;
                changed(false, t('h_show', {f: f.label || t('custom_fields')}));
            }
        })),
        iconBtn('trash', t('delete'), () => {
            c.fields.splice(i, 1);
            changed(true, t('h_del_field'));
        }), syncNote('f:' + f.id)))), 'fields', (from, to) => {
        moveTo(c.fields, from, to);
        changed(true, t('h_move_item', {s: t('custom_fields')}));
    });
    fields.querySelectorAll('.spell-me input').forEach((el) => attachSpell(el, S.lang));
    const fieldsBox = h('div.stack', fields, h('div', h('button.btn.btn-sm', {
        type: 'button', onclick: () => {
            c.fields.push({id: uid(), label: '', value: '', show: true});
            changed(true, t('h_add_field'));
        }
    }, svg('plus'), t('add_field'))));

    const shared = h('span.badge', {title: t('shared_all_langs')}, svg('shared'), t('shared_all_langs'));
    body.append(h('section.card', {'data-anchor': 'profile'},
        h('div.card-head', h('h3', t('profile'))),
        photoRow,
        h('div.grid2',
            textField(t('first_name'), p, 'firstName', {max: 60, spell: false, fill: 'given-name', caps: 'words'}),
            textField(t('last_name'), p, 'lastName', {max: 60, spell: false, fill: 'family-name', caps: 'words'}),
            textField(t('headline'), c, 'headline', {max: 120}),
            textField(t('location'), c, 'location', {max: 120, extra: showSwitch(show, 'location', t('location'))}),
            textField(t('email'), p, 'email', {type: 'email', max: 190, fill: 'email', extra: showSwitch(show, 'email', t('email'))}),
            textField(t('phone'), p, 'phone', {type: 'tel', max: 40, fill: 'tel', extra: showSwitch(show, 'phone', t('phone'))}),
            textField(t('website'), p, 'website', {
                type: 'url',
                max: 300,
                fill: 'url',
                placeholder: 'https://',
                extra: showSwitch(show, 'website', t('website'))
            }),
            textField(t('birth'), p, 'birthDate', {type: 'date', fill: 'bday', extra: showSwitch(show, 'birth', t('birth'))})),
        syncNote('headline'), syncNote('location'),
        h('div.field', {style: 'margin-top:14px'}, h('span', t('links')), linksBox),
        h('div.field', {style: 'margin-top:14px'}, h('span', t('custom_fields')), h('small', t('custom_fields_hint')), fieldsBox),
        h('p.note', {style: 'margin-top:12px'}, shared, ' ', t('first_name') + ', ' + t('last_name').toLowerCase() + ', ' + t('email').toLowerCase() + ', ' + t('phone').toLowerCase() + '…')));

    body.append(h('section.card', {'data-anchor': 'summary'}, h('div.card-head', h('h3', t('summary'))), syncNote('summary'), textField(t('summary'), c, 'summary', {
        area: true,
        rows: 4,
        max: 4000,
        hint: t('summary_hint'),
        noLabel: true
    })));

    body.append(sortable(h('div.sections.sort-list.fold-on-drag', c.sections.map((s, idx) => sectionCard(c, s, idx))), 'sections', (from, to) => {
        const s = c.sections[from];
        moveTo(c.sections, from, to);
        changed(true, t('h_move_section', {s: secName(s)}));
    }));

    // in the app the kinds are in a window of their own (addSectionDialog)
    if (!IN_APP) body.append(h('section.card', {'data-anchor': 'add'}, h('div.card-head', h('h3', t('add_section'))), sectionKinds()));

    const footer = textField(t('footer'), c, 'footer', {
        area: true,
        rows: 3,
        max: 1000,
        hint: t('footer_hint'),
        noLabel: true
    });
    body.append(h('section.card', {'data-anchor': 'footer'}, h('div.card-head', h('h3', t('footer')),
        h('button.btn.btn-sm', {
            type: 'button', onclick: () => {
                c.footer = CONSENT[S.lang] || CONSENT.en;
                changed(true, t('h_footer'));
            }
        }, t('footer_consent'))), syncNote('footer'), footer));

    const customLang = S.cv.settings.customLangs?.[S.lang];
    if (customLang) body.append(customWordsCard(customLang));

    if (S.cv.settings.langs.length > 1 && !IN_APP) body.append(h('div', h('button.btn.btn-sm.btn-ghost.btn-danger', {
        type: 'button',
        onclick: () => removeLanguage(S.lang)
    }, svg('trash'), t('remove_lang') + ' (' + langLabel(S.cv, S.lang) + ')')));
}

/** A button for each kind of section one can add; before() runs first (a window that closes). */
function sectionKinds(before = null) {
    const c = S.cv.content[S.lang];
    return h('div.add-sec', Object.keys(SECTION_KINDS).map((k) => h('button.btn.btn-sm', {
        type: 'button', onclick: () => {
            const sec = {
                id: uid(),
                type: SECTION_KINDS[k].type,
                kind: k,
                title: SECTION_KINDS[k][S.lang] || SECTION_KINDS[k].en,
                show: true,
                text: '',
                items: []
            };
            if (sec.type !== 'text') sec.items.push(newItem(sec.type));
            c.sections.push(sec);
            before?.();
            changed(true, t('h_add_section', {s: secName(sec)}));
            if (IN_APP) return openScreen('sec-' + sec.id);
            requestAnimationFrame(() => R.panel.querySelector(`[data-sec="${sec.id}"]`)?.scrollIntoView({
                behavior: 'smooth',
                block: 'center'
            }));
        }
    }, svg('plus'), t('k_' + k))));
}

/**
 * A language added by the user: its name and the small words printed on the CV, which the built-in languages
 * already have. Empty words fall back to English (shown as placeholders).
 */
function customWordsCard(lang) {
    lang.words = Array.isArray(lang.words) || !lang.words ? {} : lang.words; // PHP sends [] when empty
    const en = CV_WORDS.en;
    const word = (key, label) => textField(label, lang.words, key, {
        max: 60,
        placeholder: en[key],
        histLabel: t('custom_words'),
        spell: false
    });
    const nameField = textField(t('custom_lang_name'), lang, 'name', {
        spell: false,
        max: 40,
        histLabel: t('custom_lang_name'),
        onInput: () => drawLangbar()
    });
    return h('section.card', {'data-anchor': 'words'}, h('div.card-head', h('h3', t('custom_words')), h('span.badge', S.lang)),
        h('p.note', {style: 'margin-bottom:12px'}, t('custom_words_hint')),
        h('div.grid2', nameField, word('present', t('w_present')), word('born', t('birth')), word('profile', t('summary')), word('contacts', t('w_contacts')),
            word('native', t('w_native')), word('eqf', t('t_eqf')), word('grade', t('t_grade')), word('link', t('t_link')),
            word('pageOf', t('w_page_of'))));
}

/**
 * The outline of the content (wide screens with the preview hidden): every card of the form, the current one
 * highlighted while scrolling; a click scrolls to it. Sections show how many entries they have and whether hidden.
 */
function outline() {
    const c = S.cv.content[S.lang];
    const nav = h('nav.outline', {'aria-label': t('outline')});
    const go = (anchor) => () => {
        const el = R.panel.querySelector(`[data-anchor="${anchor}"]`);
        if (!el) return;
        // the clicked item stays selected until the user scrolls by themselves (a card near the end cannot
        // reach the top, and the smooth scroll passes over the others)
        R.outlineLock = anchor;
        markOutline(anchor);
        el.scrollIntoView({behavior: 'smooth', block: 'start'});
        el.classList.add('flash');
        setTimeout(() => el.classList.remove('flash'), 900);
    };
    const link = (anchor, label, extra = null, cls = '') => h('button.outline-link' + cls, {
        type: 'button',
        'data-to': anchor,
        onclick: go(anchor)
    }, h('span', label), extra);
    const allFolded = c.sections.length && c.sections.every((s) => S.collapsed.has('sec:' + s.id));
    nav.append(...[
        h('p.outline-title', t('outline')),
        link('profile', t('profile')),
        link('summary', t('summary')),
        h('div.outline-secs', c.sections.map((s) => link('sec-' + s.id, secName(s), h('em', s.type === 'text' ? '' : String(s.items.length)), s.show === false ? '.is-hidden' : ''))),
        link('add', '+ ' + t('add_section'), null, '.muted'),
        link('footer', t('footer')),
        S.cv.settings.customLangs?.[S.lang] ? link('words', t('custom_words')) : null,
        c.sections.length ? h('button.btn.btn-sm.btn-ghost.outline-fold', {
            type: 'button', onclick: () => {
                // the page changes height: keep the selected section in view and selected
                const keep = R.outlineLock || R.panel.querySelector('.outline-link.on')?.dataset.to;
                for (const s of c.sections) allFolded ? S.collapsed.delete('sec:' + s.id) : S.collapsed.add('sec:' + s.id);
                drawPanel();
                const el = keep && R.panel.querySelector(`[data-anchor="${keep}"]`);
                if (el) {
                    R.outlineLock = keep;
                    el.scrollIntoView({block: 'start'});
                    markOutline(keep);
                }
            }
        }, svg(allFolded ? 'unfold' : 'fold'), allFolded ? t('expand_all') : t('collapse_all')) : null,
    ].filter(Boolean)); // DOM append would write null as text
    setTimeout(updateOutline); // once the panel is on the page
    return nav;
}

/** Highlights one item of the outline. */
function markOutline(anchor) {
    R.panel?.querySelectorAll('.outline-link').forEach((b) => b.classList.toggle('on', b.dataset.to === anchor));
}

/**
 * The card being read: the last one whose top has gone past the line just under the sticky tabs. At the very end of
 * the page, the last card. Collapsed cards are short, so a band in the middle of the panel would pick the next one.
 */
function updateOutline() {
    if (!R.panel?.querySelector('.outline') || R.outlineLock) return;
    const cards = [...R.panel.querySelectorAll('.panel-body > [data-anchor], .panel-body [data-anchor].sec-card')];
    if (!cards.length) return;
    const line = R.panel.getBoundingClientRect().top + 80;
    let current = cards[0];
    for (const c of cards) if (c.getBoundingClientRect().top <= line) current = c;
    // scrolled to the very end: the last cards can never reach the line, the last one is the one being read
    const scrolls = R.panel.scrollHeight > R.panel.clientHeight + 2;
    if (scrolls && R.panel.scrollTop > 0 && R.panel.scrollTop + R.panel.clientHeight >= R.panel.scrollHeight - 2) current = cards[cards.length - 1];
    markOutline(current.dataset.anchor);
}

function secName(s) {
    return s.title || t('k_' + s.kind);
}

function newItem(type) {
    if (type === 'timeline') return {
        id: uid(),
        title: '',
        org: '',
        place: '',
        start: '',
        end: '',
        current: false,
        text: '',
        url: '',
        eqf: 0,
        grade: ''
    };
    if (type === 'skills') return {id: uid(), name: '', level: 0};
    if (type === 'langs') return {id: uid(), name: '', level: ''};
    return {id: uid(), title: '', subtitle: '', date: '', url: '', text: ''};
}

/** One section: drag handle, title, collapse, show/hide, delete; then its entries (also draggable). */
function sectionCard(c, s, idx) {
    const name = secName(s);
    const colKey = 'sec:' + s.id;
    const titleIn = h('input.sec-title', {
        value: s.title,
        placeholder: t('section_title'),
        'aria-label': t('section_title'),
        maxlength: 80,
        oninput: (e) => {
            s.title = e.target.value;
            changed(false, t('h_edit', {f: t('section_title')}), 'title' + objKey(s));
        }
    });
    const eye = iconBtn(s.show !== false ? 'eye' : 'eyeOff', s.show !== false ? t('show_on_cv') : t('section_hidden'), () => {
        s.show = s.show === false;
        changed(true, t('h_toggle_section', {s: name}));
    });
    const card = h('section.card.sec-card' + (s.show === false ? '.is-hidden' : '') + (S.collapsed.has(colKey) ? '.collapsed' : ''), {
        'data-sec': s.id,
        'data-sort': '',
        'data-anchor': 'sec-' + s.id
    });
    const fold = iconBtn(S.collapsed.has(colKey) ? 'unfold' : 'fold', t('fold'), () => {
        S.collapsed.has(colKey) ? S.collapsed.delete(colKey) : S.collapsed.add(colKey);
        card.classList.toggle('collapsed');
        if (!card.classList.contains('collapsed')) requestAnimationFrame(redrawSpell); // the underlines of fields that were hidden
        put(fold, svg(card.classList.contains('collapsed') ? 'unfold' : 'fold'));
        fold.setAttribute('aria-expanded', card.classList.contains('collapsed') ? 'false' : 'true');
    });
    fold.setAttribute('aria-expanded', S.collapsed.has(colKey) ? 'false' : 'true');
    fold.setAttribute('aria-label', name);
    const remove = () => confirmBox(t('del_confirm', {s: name}), t('delete'), () => {
        c.sections.splice(idx, 1);
        changed(true, t('h_del_section', {s: name}));
    });
    const move = moveButtons(c.sections, idx, () => t('h_move_section', {s: name}), 'sections');
    const body = h('div.sec-body', syncNote('s:' + s.id));
    if (IN_APP) {
        // a screen of its own, with room: the title as a field, what concerns the whole section at the end
        const shown = h('input', {type: 'checkbox', checked: s.show !== false, onchange: () => {
            s.show = shown.checked;
            changed(true, t('h_toggle_section', {s: name}));
        }});
        card.classList.remove('collapsed');
        card.append(h('div.field.sec-name', h('span', t('section_title'), h('label.switch', shown, h('span', t('show_on_cv')))), titleIn), body,
            h('div.app-tools', move, h('span.spacer'), h('button.btn.btn-sm.btn-ghost.app-del', {type: 'button', onclick: remove}, svg('trash'), t('del_section'))));
    } else {
        card.append(h('div.card-head', dragHandle(), h('div', {style: 'flex:1;min-width:0'}, titleIn), eye, fold, move, iconBtn('trash', t('delete'), remove)), body);
        fold.dataset.fold = '';
    }
    attachSpell(titleIn, S.lang);
    if (s.type === 'text') {
        body.append(textField(name, s, 'text', {area: true, rows: 4, max: 4000, noLabel: true}));
        return card;
    }
    let items;
    if (s.type === 'skills' || s.type === 'langs') {
        if (s.type === 'skills') body.append(h('label.check', {style: 'margin-bottom:10px'}, h('input', {
            type: 'checkbox', checked: s.scale !== false, onchange: (e) => {
                s.scale = e.target.checked;
                changed(true, t('h_skill_scale', {s: name}));
            }
        }), h('span', t('skill_scale'))));
        if (s.type === 'langs') body.append(h('div.field', {style: 'margin-bottom:10px'}, h('span', t('lang_show')), h('select', {
            'aria-label': t('lang_show'), onchange: (e) => {
                s.langShow = e.target.value;
                changed(true, t('h_lang_show', {s: name}));
            }
        }, ['both', 'level', 'dots', 'none'].map((v) => h('option', {value: v, selected: (s.langShow || 'both') === v}, t('lang_show_' + v))))));
        if (s.type === 'langs') body.append(h('datalist', {id: 'lv-' + s.id}, [cvWords(S.cv, S.lang).native, ...LANG_LEVELS].map((v) => h('option', {value: v}))));
        items = h('div.items.sort-list', s.items.map((it, i) => {
            const dots = s.type === 'langs' ? langDotsPicker(it, name) : null;
            // the parts this section does not print stay in their place (the row keeps its grid) but are hidden
            const mode = s.langShow || 'both';
            if (dots && (mode === 'level' || mode === 'none')) dots.style.visibility = 'hidden';
            return h('div.tag-row' + (s.type === 'langs' ? '.lang-row' : ''), {'data-sort': ''},
                dragHandle(),
                h('input.spell-me', {
                    value: it.name,
                    placeholder: s.type === 'skills' ? t('t_skill') : t('t_lang'),
                    'aria-label': s.type === 'skills' ? t('t_skill') : t('t_lang'),
                    maxlength: 80,
                    oninput: (e) => {
                        it.name = e.target.value;
                        changed(false, t('h_edit', {f: name}), 'tag' + objKey(it));
                    }
                }),
                s.type === 'skills' ? (s.scale !== false ? levelPicker(it, name) : null) : h('input', {
                    style: mode === 'none' ? 'visibility:hidden' : undefined,
                    value: it.level,
                    placeholder: t('t_level'),
                    'aria-label': t('t_level'),
                    list: 'lv-' + s.id,
                    maxlength: 60,
                    oninput: (e) => {
                        it.level = e.target.value;
                        dots.redraw(); // automatic dots follow the written level
                        changed(false, t('h_edit', {f: name}), 'tag' + objKey(it));
                    }
                }),
                dots,
                iconBtn('trash', t('delete'), () => {
                    s.items.splice(i, 1);
                    changed(true, t('h_del_item', {s: name}));
                }), syncNote('i:' + it.id));
        }));
        items.querySelectorAll('input.spell-me').forEach((el) => attachSpell(el, S.lang));
    } else {
        items = h('div.items.sort-list', s.items.map((it, i) => itemCard(s, it, i)));
    }
    sortable(items, 'items:' + s.id, (from, to) => {
        moveTo(s.items, from, to);
        changed(true, t('h_move_item', {s: name}));
    });
    body.append(items, h('div', {style: 'margin-top:10px'}, h('button.btn.btn-sm', {
        type: 'button', onclick: () => {
            const it = newItem(s.type);
            s.items.push(it);
            S.unfolded.add('item:' + objKey(it));
            changed(true, t('h_add_item', {s: name}));
            requestAnimationFrame(() => {
                const rows = R.panel.querySelectorAll(`[data-sec="${s.id}"] .items > [data-sort]`);
                rows[rows.length - 1]?.querySelector('input')?.focus();
            });
        }
    }, svg('plus'), t('add_item'))));
    return card;
}

function levelPicker(it, name) {
    const box = h('div.level', {role: 'radiogroup', 'aria-label': t('t_level')});
    const draw = () => put(box, [1, 2, 3, 4, 5].map((n) => h('button' + (n <= it.level ? '.on' : ''), {
        type: 'button',
        'aria-label': n + '/5',
        'aria-checked': n === it.level ? 'true' : 'false',
        role: 'radio',
        onclick: () => {
            it.level = it.level === n ? 0 : n;
            draw();
            changed(false, t('h_edit', {f: name}));
        }
    })));
    draw();
    return box;
}

/**
 * Dots of a language: lighter while they follow the written level (C1 → 5), solid once chosen by hand.
 * Clicking the dot already chosen removes the dots.
 */
function langDotsPicker(it, name) {
    const box = h('div.level', {role: 'radiogroup', 'aria-label': t('t_level')});
    box.redraw = () => {
        const n = langDots(it);
        const auto = it.dots === null || it.dots === undefined;
        box.classList.toggle('auto', auto);
        box.title = auto ? t('dots_auto') : '';
        put(box, [1, 2, 3, 4, 5].map((k) => h('button' + (k <= n ? '.on' : ''), {
            type: 'button',
            'aria-label': k + '/5',
            'aria-checked': k === n ? 'true' : 'false',
            role: 'radio',
            onclick: () => {
                it.dots = n === k && !auto ? 0 : k;
                box.redraw();
                changed(false, t('h_edit', {f: name}));
            }
        })));
    };
    box.redraw();
    return box;
}

/** One entry of a timeline or list section, collapsible. Education adds EQF level and grade; projects a link. */
function itemCard(s, it, i) {
    const name = secName(s);
    const key = 'item:' + objKey(it);
    const label = () => (s.type === 'timeline' ? [it.title, it.org].filter(Boolean).join(' · ') : it.title) || '…';
    const lab = h('b', label());
    const note = syncNote('i:' + it.id);
    // in the app the entries are closed and open with a tap; on the site they are all open
    const folded = () => (IN_APP ? !S.unfolded.has(key) : S.collapsed.has(key));
    const card = h('div.item' + (folded() ? '.collapsed' : '') + (it.show === false ? '.is-hidden' : '') + (note ? '.has-note' : ''), {'data-sort': ''});
    const toggle = () => {
        const set = IN_APP ? S.unfolded : S.collapsed;
        set.has(key) ? set.delete(key) : set.add(key);
        card.classList.toggle('collapsed', folded());
        if (!IN_APP) put(fold, svg(folded() ? 'unfold' : 'fold'));
        fold.setAttribute('aria-expanded', folded() ? 'false' : 'true');
        if (!folded()) requestAnimationFrame(redrawSpell);
    };
    const fold = iconBtn(IN_APP ? 'chev' : folded() ? 'unfold' : 'fold', t('fold'), toggle, '.item-fold');
    fold.dataset.fold = '';
    fold.setAttribute('aria-expanded', folded() ? 'false' : 'true');
    lab.addEventListener('click', toggle);
    // one entry can be hidden from the CV and kept in the editor (as a whole section can)
    const eye = iconBtn(it.show !== false ? 'eye' : 'eyeOff', it.show !== false ? t('show_on_cv') : t('item_hidden'), () => {
        it.show = it.show === false;
        changed(true, t('h_toggle_item', {s: label()}));
    });
    const move = moveButtons(s.items, i, () => t('h_move_item', {s: name}), 'items:' + s.id);
    const remove = () => {
        s.items.splice(i, 1);
        changed(true, t('h_del_item', {s: name}));
        // an entry is many fields: on a phone, where a finger lands on the wrong button, it can come back at once
        if (IN_APP) R.undoToast = toast(t('h_del_item', {s: name}), {action: {label: t('undo'), run: undo}});
    };
    card.append(IN_APP ? h('div.item-head', dragHandle(), lab, note && h('span.chip-badge', '1'), it.show === false && svg('eyeOff'), fold)
        : h('div.item-head', dragHandle(), fold, lab, eye, move, iconBtn('trash', t('delete'), remove)));
    if (note) card.append(note);
    const relabel = () => (lab.textContent = label());
    const f = (lbl, k, opts = {}) => textField(lbl, it, k, {...opts, histLabel: name, histKey: key});
    if (s.type === 'timeline') {
        const endField = f(t('t_end'), 'end', {max: 20, placeholder: t('date_hint'), spell: false});
        endField.querySelector('input').disabled = !!it.current;
        const cur = h('label.check', {style: 'font-size:13px'}, h('input', {
            type: 'checkbox', checked: !!it.current, onchange: (e) => {
                it.current = e.target.checked;
                endField.querySelector('input').disabled = it.current;
                changed(false, t('h_edit', {f: name}));
            }
        }), h('span', t('t_current')));
        const isEdu = s.kind === 'education';
        const isProject = s.kind === 'projects' || s.kind === 'volunteering' || s.kind === 'list';
        add(card,
            f(isProject ? t('t_title') : t('t_role'), 'title', {max: 120, onInput: relabel}),
            h('div.grid2', f(isProject ? t('t_subtitle') : t('t_org'), 'org', {
                max: 120,
                onInput: relabel
            }), f(t('t_place'), 'place', {max: 80})),
            h('div.grid2', f(t('t_start'), 'start', {max: 20, placeholder: t('date_hint'), spell: false}), endField),
            cur,
            isEdu && h('div.grid2', eqfSelect(it, name), f(t('t_grade'), 'grade', {
                max: 40,
                placeholder: t('t_grade_hint'),
                spell: false
            })),
            f(t('t_text'), 'text', {area: true, rows: 3, max: 3000, hint: t('t_text_hint')}),
            !isEdu && s.kind !== 'experience' && f(t('t_link'), 'url', {
                type: 'url',
                max: 300,
                placeholder: 'https://'
            }));
    } else {
        add(card,
            h('div.grid2', f(t('t_title'), 'title', {
                max: 160,
                onInput: relabel
            }), f(t('t_subtitle'), 'subtitle', {max: 160})),
            h('div.grid2', f(t('t_date'), 'date', {max: 40, spell: false}), f(t('t_url'), 'url', {
                type: 'url',
                max: 300,
                placeholder: 'https://'
            })),
            f(t('t_text'), 'text', {area: true, rows: 2, max: 2000}));
    }
    if (IN_APP) card.append(h('div.app-tools', eye, move, h('span.spacer'), h('button.btn.btn-sm.btn-ghost.app-del', {type: 'button', onclick: remove}, svg('trash'), t('delete'))));
    return card;
}

/** EQF level 1–8 (European Qualifications Framework), optional. */
function eqfSelect(it, name) {
    const sel = h('select', {
        'aria-label': t('t_eqf'), onchange: (e) => {
            it.eqf = +e.target.value;
            changed(false, t('h_edit', {f: t('t_eqf')}));
        }
    }, h('option', {value: 0}, '— ' + t('t_eqf_none')), [1, 2, 3, 4, 5, 6, 7, 8].map((n) => h('option', {
        value: n,
        selected: (it.eqf || 0) === n
    }, 'EQF ' + n)));
    return h('div.field', h('span', t('t_eqf')), sel);
}

// ---------------------------------------------------------------- photo

async function uploadPhoto(file) {
    try {
        const img = new Image();
        img.src = URL.createObjectURL(file);
        await img.decode();
        const S2 = 480;
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const cnv = document.createElement('canvas');
        cnv.width = cnv.height = S2;
        const g = cnv.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, S2, S2);
        g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, S2, S2);
        URL.revokeObjectURL(img.src);
        const d = await api('cv.photoSet', {data: cnv.toDataURL('image/jpeg', 0.86)});
        S.cv.photo = d.photo;
        if (!S.cv.settings.show.photo) {
            S.cv.settings.show.photo = true;
            changed(false, t('h_show', {f: t('photo')}));
        }
        drawPanel();
        drawPreview();
    } catch (e) {
        toast(e instanceof ApiError ? errText(e) : t('err_photo_invalid'), {bad: true});
    }
}

function removePhoto() {
    confirmBox(t('photo_remove') + '?', t('photo_remove'), async () => {
        try {
            await api('cv.photoDelete', {});
            S.cv.photo = null;
            drawPanel();
            drawPreview();
        } catch (e) {
            toast(errText(e), {bad: true});
        }
    });
}

// ---------------------------------------------------------------- design

function designTab(body) {
    const st = S.cv.settings;
    R.thumbs = {};
    const templates = h('section.card', h('div.card-head', h('h3', t('design_template'))),
        h('div.tpl-grid', TEMPLATES.map((tp) => {
            const thumb = h('div.tpl-thumb');
            R.thumbs[tp] = thumb;
            return h('button.tpl' + (st.template === tp ? '.on' : ''), {
                type: 'button', 'aria-pressed': st.template === tp ? 'true' : 'false', onclick: () => {
                    st.template = tp;
                    changed(true, t('h_template', {x: t('tpl_' + tp)}));
                }
            }, thumb, t('tpl_' + tp));
        })));
    const custom = h('input', {
        type: 'color', value: st.accent, 'aria-label': t('design_color'), oninput: (e) => {
            st.accent = e.target.value.toUpperCase();
            changed(false, t('h_color'), 'accent');
            body.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('on', s.dataset.c === st.accent));
        }
    });
    const colours = h('section.card', h('div.card-head', h('h3', t('design_color'))),
        h('div.swatches', ACCENTS.map((c) => h('button.swatch' + (c === st.accent ? '.on' : ''), {
            type: 'button', 'data-c': c, style: `background:${c}`, 'aria-label': c, onclick: () => {
                st.accent = c;
                changed(true, t('h_color'));
            }
        })), h('label.swatch.swatch-custom' + (ACCENTS.includes(st.accent) ? '' : '.on'), {title: t('design_color')}, custom)));
    // typefaces in two groups; each name is written in its own typeface (the browser loads only the regular weight here)
    const fontGroup = (kind, title) => h('div.font-group', h('h4', title), h('div.font-grid', {
            role: 'radiogroup',
            'aria-label': title
        },
        Object.entries(FONTS).filter(([, f]) => f.kind === kind).map(([id, f]) => h('button.font-opt' + (st.font === id ? '.on' : ''), {
            type: 'button',
            role: 'radio',
            'aria-checked': st.font === id ? 'true' : 'false',
            style: `font-family:${f.css}, ${kind === 'serif' ? 'Georgia, serif' : 'sans-serif'}`,
            onclick: () => {
                st.font = id;
                changed(true, t('h_font') + ': ' + f.name);
            },
        }, h('span.font-sample', 'Aa'), h('span.font-name', f.name)))));
    const fonts = h('section.card', h('div.card-head', h('h3', t('design_font'))), fontGroup('sans', t('font_sans')), fontGroup('serif', t('font_serif')));
    if (!IN_APP) return body.append(templates, colours, fonts, pdfOptionsCard());
    // in the app one thing at a time; the options of the PDF are with the PDF, in the sharing section
    const seg = h('sav-tabs.app-seg', {appearance: 'segmented', active: S.look}, [['template', t('design_template')], ['font', t('design_font')]].map(([k, label]) => h('sav-tab', {name: k, label, active: S.look === k})));
    seg.addEventListener('sav-tab-show', (e) => {
        if (e.target !== seg || e.detail.name === S.look) return;
        S.look = e.detail.name;
        drawPanel();
        R.panel.scrollTop = 0;
    });
    body.append(...[seg, ...(S.look === 'font' ? [fonts] : [colours, templates])]);
}

/** PDF options: "Page X of Y" in the footer (on by default). */
function pdfOptionsCard() {
    const st = S.cv.settings;
    const input = h('input', {
        type: 'checkbox', checked: st.pageNumbers !== false, onchange: (e) => {
            st.pageNumbers = e.target.checked;
            changed(false, t('h_page_numbers'));
        }
    });
    const option = [h('label.check', input, h('span', t('page_numbers'))), h('p.note', {style: 'margin-top:6px'}, t('page_numbers_hint'))];
    return IN_APP ? h('div.pdf-option', option) : h('section.card', h('div.card-head', h('h3', t('design_pdf'))), option);
}

const thumbSizer = 'ResizeObserver' in window ? new ResizeObserver((entries) => {
    for (const e of entries) e.target.style.setProperty('--thumb-scale', String(e.contentRect.width / 794));
}) : null;

/** The template thumbnails: the real CV, rendered on an A4 page scaled to the width of each box. */
function drawThumbs() {
    if (!R.thumbs) return;
    for (const [tp, el] of Object.entries(R.thumbs)) {
        if (!el.isConnected) continue;
        const cv = {...S.cv, settings: {...S.cv.settings, template: tp}};
        el.innerHTML = renderCV(model(S.lang, cv), 'paper');
        el.style.setProperty('--thumb-scale', String((el.clientWidth || 175) / 794));
        fixContactSeparators(el);
        thumbSizer?.observe(el);
    }
}

// ---------------------------------------------------------------- share and account

function publicUrl() {
    return BASE + '?user=' + encodeURIComponent(S.user.username);
}

function shareTab(body) {
    const st = S.cv.settings;
    if (S.mode === 'draft') {
        body.append(h('section.card', h('div.card-head', h('h3', t('pdf'))), h('p.note', {style: 'margin-bottom:12px'}, t('draft_no_share')),
            h('div.pdf-list', st.langs.map((l) => h('button.btn', {type: 'button', onclick: () => makePdf(l)}, svg('download'), flag(l), langLabel(S.cv, l)))), IN_APP && pdfOptionsCard()));
        return;
    }
    const url = publicUrl();
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(url);
            toast(t('share_copied'));
        } catch (e) {
            modal(t('share_copy'), h('p', {'data-select': ''}, url)); // not allowed: to be copied by hand
        }
    };
    const send = () => shareLink(url, [S.cv.profile.firstName, S.cv.profile.lastName].filter(Boolean).join(' ') + ' — CV');
    const pub = h('input', {type: 'checkbox', checked: st.public});
    pub.addEventListener('change', () => {
        st.public = pub.checked;
        changed(true, t('h_public'));
    });
    body.append(h('section.card',
        h('div.card-head', h('h3', t('share_public')), h('label.switch', pub, h('span', st.public ? 'ON' : 'OFF'))),
        h('p.note', st.public ? t('share_public_on') : t('share_public_off')),
        IN_APP ? [
            h('p.share-url', h('code', {'data-select': ''}, url.replace(/^https?:\/\//, ''))),
            h('div.share-acts', canShare() && h('button.btn.btn-primary', {type: 'button', onclick: send}, svg('shareArrow'), t('share_share')),
                h('button.btn', {type: 'button', onclick: copy}, svg('copy'), t('share_copy')),
                h('button.btn', {href: url, target: '_blank', rel: 'noopener'}, svg('eye'), t('share_open')))
        ] : h('div.share-url', {style: 'margin:10px 0'}, h('code', url),
            iconBtn('copy', t('share_copy'), copy),
            canShare() && iconBtn('shareArrow', t('share_share'), send),
            h('button.btn.btn-ghost.btn-icon', {
                href: url,
                target: '_blank',
                rel: 'noopener',
                title: t('share_open'),
                'aria-label': t('share_open')
            }, svg('ext'))),
        h('div.stack',
            usernameEditor(),
            publicLangsEditor(),
            h('p.note', t('share_views', {n: S.cv.views || 0}) + ' · ' + t('share_note')))));

    body.append(h('section.card', h('div.card-head', h('h3', t('pdf'))),
        h('div.pdf-list', st.langs.map((l) => h('button.btn', {
            type: 'button',
            onclick: () => makePdf(l)
        }, svg('download'), flag(l), langLabel(S.cv, l)))), IN_APP && pdfOptionsCard()));

    if (!IN_APP) body.append(accountCard());
}

/**
 * Which languages the public page shows and in which of them visitors can download the PDF. The settings keep the
 * languages left out (hiddenLangs, noPdfLangs), so a language added later is shown like the others. At least one
 * language stays shown; the language shown first is chosen among the shown ones.
 */
function publicLangsEditor() {
    const st = S.cv.settings;
    st.hiddenLangs ||= [];
    st.noPdfLangs ||= [];
    const box = h('div.stack');
    const toggle = (key, l, on) => {
        st[key] = on ? st[key].filter((x) => x !== l) : [...st[key], l];
        const shown = st.langs.filter((x) => !st.hiddenLangs.includes(x));
        if (!shown.includes(st.defaultLang)) st.defaultLang = shown[0];
        changed(false, t('h_settings'));
        draw();
    };
    const draw = () => {
        const shown = st.langs.filter((l) => !st.hiddenLangs.includes(l));
        put(box,
            h('div.field', h('span', t('share_langs')),
                h('div.pub-langs', {role: 'table', 'aria-label': t('share_langs')},
                    h('div.pub-langs-row.pub-langs-head', {role: 'row'}, h('span', {role: 'columnheader'}, t('t_lang')),
                        h('span', {role: 'columnheader'}, t('share_lang_shown')), h('span', {role: 'columnheader'}, t('share_lang_pdf'))),
                    st.langs.map((l) => {
                        const visible = shown.includes(l);
                        const last = visible && shown.length === 1;
                        const name = langLabel(S.cv, l);
                        return h('div.pub-langs-row', {role: 'row'},
                            h('span.pub-langs-name', {role: 'cell'}, flag(l), name),
                            h('span', {role: 'cell'}, h('input', {
                                type: 'checkbox', checked: visible, disabled: last, title: last ? t('share_lang_last') : null,
                                'aria-label': t('share_lang_shown') + ' — ' + name, onchange: (e) => toggle('hiddenLangs', l, e.target.checked)
                            })),
                            h('span', {role: 'cell'}, h('input', {
                                type: 'checkbox', checked: visible && !st.noPdfLangs.includes(l), disabled: !visible,
                                'aria-label': t('share_lang_pdf') + ' — ' + name, onchange: (e) => toggle('noPdfLangs', l, e.target.checked)
                            })));
                    }))),
            shown.length > 1 && h('div.field', h('span', t('share_default_lang')), langPicker(shown, st.defaultLang, (l) => {
                st.defaultLang = l;
                changed(false, t('h_settings'));
            })));
    };
    draw();
    return box;
}

function usernameEditor() {
    const input = h('input', {value: S.user.username, maxlength: 30, autocapitalize: 'off'});
    input.addEventListener('input', () => (input.value = input.value.toLowerCase().replace(/[^a-z0-9-]/g, '')));
    const msg = h('p.msg');
    return h('div.field', h('span', t('share_address')),
        h('div.row', h('div.username-field.grow', h('span', '?user='), input),
            h('button.btn', {
                type: 'button', onclick: async () => {
                    if (input.value === S.user.username) return;
                    try {
                        const d = await api('auth.username', {username: input.value});
                        S.user = d.user;
                        S.cv.username = d.user.username;
                        if (S.cv.photo) S.cv.photo = S.cv.photo.replace(/user=[^&]+/, 'user=' + encodeURIComponent(d.user.username));
                        drawPanel();
                        toast(t('saved'));
                    } catch (e) {
                        msg.textContent = errText(e);
                    }
                }
            }, t('save'))), msg);
}

function accountCard() {
    const u = S.user;
    const msg = h('p.msg');
    const cur = h('input', {type: 'password', autocomplete: 'current-password'});
    const nw = h('input', {type: 'password', autocomplete: 'new-password', minlength: 8});
    return h('section.card', h('div.card-head', h('h3', t('account'))),
        h('div.stack',
            h('label.field', h('span', t('acc_email')), h('input', {
                value: u.email,
                readonly: true
            }), h('small', t('acc_email_note'))),
            window.Identity ? h('div', h('button.btn.btn-sm', {
                type: 'button',
                onclick: Identity.methods
            }, Identity.text('methods'))) : u.googleLinked && h('p.note.with-ico', svg('check'), t('acc_google')),
            h('div.field', h('span', u.hasPassword ? t('acc_password') : t('acc_set_password')),
                u.hasPassword && h('label.field', h('small', t('acc_current')), cur),
                h('label.field', h('small', t('acc_new')), nw),
                h('div', h('button.btn.btn-sm', {
                    type: 'button', onclick: async () => {
                        try {
                            const d = await api('auth.password', {current: cur.value, password: nw.value});
                            S.user = d.user;
                            cur.value = nw.value = '';
                            msg.className = 'msg ok';
                            msg.textContent = t('saved');
                        } catch (e) {
                            msg.className = 'msg';
                            msg.textContent = errText(e);
                        }
                    }
                }, t('save'))), msg),
            h('div.row', {style: 'flex-wrap:wrap'},
                h('button.btn.btn-sm', {type: 'button', onclick: logout}, svg('logout'), t('logout')),
                h('button.btn.btn-sm.btn-ghost.btn-danger', {
                    type: 'button',
                    onclick: deleteAccount
                }, svg('trash'), t('acc_delete')))));
}

function deleteAccount() {
    const pw = h('input', {type: 'password', autocomplete: 'current-password'});
    const msg = h('p.msg');
    modal(t('acc_delete'), h('div.stack', h('p', t('acc_delete_body')), S.user.hasPassword && h('label.field', h('span', t('password')), pw), msg), [
        {label: t('cancel')},
        {
            label: t('acc_delete'), danger: true, run: async (close) => {
                try {
                    await api('auth.delete', {password: pw.value});
                    close();
                    dirty = false;
                    signedOut();
                } catch (e) {
                    msg.textContent = errText(e);
                }
            }
        },
    ]);
}

// ---------------------------------------------------------------- PDF export and import

async function makePdf(lang) {
    const m = model(lang);
    toast(t('pdf_making'), {ms: 2500});
    try {
        await downloadPdf(m, BASE, pdfFileName(m));
    } catch (e) {
        console.error(e);
        toast(t('err_generic'), {bad: true});
    }
}

function importDialog() {
    const lang = S.lang;
    const msg = h('p.msg');
    const fileIn = h('input', {type: 'file', accept: 'application/pdf,.pdf', hidden: true});
    const btn = h('button.btn.btn-primary', {
        type: 'button',
        onclick: () => fileIn.click()
    }, svg('file'), t('import_choose'));
    let close;
    fileIn.addEventListener('change', async () => {
        const file = fileIn.files[0];
        if (!file) return;
        btn.disabled = true;
        btn.replaceChildren(h('span.spinner'), t('import_reading'));
        try {
            const {importPdf} = await import('./import.js');
            const res = await importPdf(file, lang);
            const before = clone({profile: S.cv.profile, content: S.cv.content[lang]});
            applyImport(res, lang);
            prune(S.cv);
            close();
            changed(true, t('h_import'), '', {noSync: true}); // the other languages are not touched: "Add them here" brings the new parts
            toast(t('import_done', {n: res.stats.sections}), {
                ms: 12000, action: {
                    label: t('import_undo'), run: () => {
                        S.cv.profile = before.profile;
                        S.cv.content[lang] = before.content;
                        changed(true, t('import_undo') + ': ' + t('h_import'), '', {noSync: true});
                    }
                }
            });
        } catch (e) {
            console.error(e);
            msg.textContent = e.message === 'scanned' ? t('import_scanned') : t('import_failed');
            btn.disabled = false;
            btn.replaceChildren(svg('file'), t('import_choose'));
        }
    });
    close = modal(t('import_title'), h('div.stack', h('p', t('import_body')), h('p.note', h('b', t('import_into', {lang: langLabel(S.cv, lang)})), ' — ', t('import_replace')), h('div', btn, fileIn), msg), [{label: t('cancel')}]);
}

function applyImport(res, lang) {
    const p = S.cv.profile;
    for (const [k, v] of Object.entries(res.profile)) {
        if (k === 'links') {
            if (!p.links?.length) p.links = v;
        } else if (!p[k]) p[k] = v;
    }
    const c = S.cv.content[lang];
    if (res.content.headline) c.headline = res.content.headline;
    if (res.content.summary) c.summary = res.content.summary;
    if (res.content.footer) c.footer = res.content.footer;
    if (res.content.sections.length) c.sections = res.content.sections.map((s) => ({...s, id: uid(), items: (s.items || []).map((it) => ({...it, id: uid()}))}));
}

boot();
