/**
 * OpenBistro — the app: one page, the routes in the hash.
 *   #/                     my venues (straight to the venue when there is only one)
 *   #/new                  a new venue
 *   #/v/<id>[/tables|kitchen|bill|bookings|menu|hours|shifts|stats|staff|devices|api|settings[/<sub>]]
 *   #/me                   the account
 *   #/admin[/requests|users|venues|rules[/<id>]]   master administrator
 * An invitation opens the page with ?invite=<token>. On a shared device the venue is always the same: the lock screen,
 * then #/tables, #/kitchen… for who unlocked it (device.js).
 */
import { h, put, add, icon, btn, iconBtn, go, face, dialog, item, fail, loading, notFound, errorBox, loc, setZone } from './ui.js';
import { t, getLang, setLang } from './i18n.js';
import { S, VERSION, api, take, forget, invite } from './store.js';
import { ICONS } from './icons.js';
import { mountGoogle } from './google.js';
import * as acc from './account.js';
import * as venues from './venues.js';
import * as device from './device.js';
import * as admin from './admin.js';
import { installed, page, leave, follow, settle, appear } from './native.js';
import { pulse } from './now.js';

const root = document.getElementById('app');
const main = h('main.main', { id: 'main', tabindex: '-1' });
const header = h('sav-header.top', { sticky: true, breakpoint: 1 });
const side = h('nav.side');
const bottom = h('div.bottom');
const footer = h('footer.foot');
const corner = h('div.corner'); // installed: the account, at the end of the bar of the title
const PARTS = installed ? [side, main, bottom, corner] : [header, side, main, bottom, footer];
let current = null; // the venue on the screen

// ------------------------------------------------------------------ theme, language and the frame of every page

const theme = () => localStorage.getItem('openbistro-theme') || 'auto';
/** The button of SavAccount is told its theme: it cannot know the one chosen here. */
const night = matchMedia('(prefers-color-scheme: dark)');
const savTheme = () => document.querySelector('savaccount-button')?.setAttribute('theme', theme() === 'dark' || (theme() === 'auto' && night.matches) ? 'dark' : 'light');
night.addEventListener('change', savTheme);
/** A small menu, or (wide) three buttons with their names. */
export function themeChoice(wide = false) {
  const c = h('sav-theme-choice', { apply: true, ...(wide ? { appearance: 'buttons' } : { 'icons-only': true }), value: theme(), 'sheet-on-mobile': true, label: t('theme') });
  c.addEventListener('change', () => { localStorage.setItem('openbistro-theme', c.value); savTheme(); for (const x of document.querySelectorAll('sav-theme-choice')) if (x !== c) x.value = c.value; });
  return c;
}
const LANGS = { en: 'en-GB', it: 'it-IT' };
export function langChoice(again = () => { shell(); route(); }) {
  const c = h('sav-language-choice', { include: Object.values(LANGS).join(','), value: LANGS[getLang()], 'native-names': true, 'no-code': true, 'no-search': true, label: t('language'), placement: 'top-start', 'sheet-on-mobile': true });
  c.addEventListener('change', () => { setLang(c.value.slice(0, 2)); c.closest('sav-dialog')?.hide(); if (S.user) api('auth.lang', {}).catch(() => {}); again(); });
  return c;
}

/** The theme and the language: in the sheet of the account on a phone, and in the page of the account. */
export const preferences = (again) => h('div.stack', h('div.stack.tight', h('strong.small', t('theme')), themeChoice(true)), langChoice(again));

const menuItem = (value, ic, label, o = {}) => h('sav-menu-item', { value, ...o }, icon(ic, { slot: 'prefix' }), label);
const phone = matchMedia('(max-width: 640px)');
/** The account in a window: where else to go, the theme and the language. */
function accountBox(doors, open) {
  const list = (some) => h('sav-list', { appearance: 'card' }, some.map(([k, ic, label]) => item(label, { button: true, prefix: icon(ic), onclick: () => { box.hide(); open(k); } })));
  const box = dialog({ title: S.user.name || S.user.email, body: h('div.stack.big', installed ? [list(doors.filter(([k]) => k !== 'out')), preferences(), list(doors.filter(([k]) => k === 'out'))] : [list(doors), preferences()]) });
}
function account() {
  if (!S.user) return installed ? iconBtn('info', t('info'), () => { info(); }, { size: 'lg' }) : null;
  const doors = [S.user.name ? ['list', 'store', t('my_venues')] : null, S.user.name ? ['me', 'user', t('my_account')] : null, S.user.name && S.user.master ? ['admin', 'shield', t('admin') + (S.waiting ? ` (${S.waiting})` : '')] : null, ['help', 'help', t('help')], installed ? ['info', 'info', t('info')] : null, ['out', 'log-out', t('sign_out')]].filter(Boolean);
  const open = (to) => { if (to === 'info') info(); else if (to === 'help') page(helpUrl()); else leave(() => (to === 'out' ? acc.signOut().catch(fail) : go('#/' + to))); };
  const trig = face(S.user.name || S.user.email, 40);
  trig.removeAttribute('aria-hidden');
  if (S.user.picture) { const im = new Image(); im.onload = () => trig.setAttribute('image', S.user.picture); im.src = S.user.picture; }
  trig.setAttribute('button', '');
  if (installed) {
    trig.addEventListener('click', () => accountBox(doors, open));
    return trig;
  }
  trig.slot = 'trigger';
  const d = h('sav-dropdown', { placement: 'bottom-end', label: S.user.name || S.user.email, 'sheet-on-mobile': true }, trig,
    h('sav-menu-label', S.user.name || S.user.email),
    doors.map(([k, ic, label]) => [k === 'out' && doors.length > 1 ? h('sav-divider') : null, menuItem(k, ic, label)]));
  d.addEventListener('sav-select', (e) => open(e.detail.value));
  // on a phone a sheet, with the theme and the language at its end: the bar and the foot of the page have no room for them
  trig.addEventListener('click', (e) => {
    if (!phone.matches) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    accountBox(doors, open);
  }, true);
  return d;
}

/** The guides, in another tab: whoever is taking an order does not lose it. */
export const helpUrl = () => `../help.php?lang=${getLang()}`;

export const brand = (size = 40) => h('a.brand', { href: '#/', slot: 'logo', 'aria-label': 'OpenBistro' }, h('img', { src: '../icons/icon.svg', width: size, height: size, alt: '' }), h('span.wordmark', h('i', 'Open'), h('b', 'Bistro')));

export const version = () => h('a', { href: `../changelog.php?lang=${getLang()}`, target: '_blank', title: t('whats_new') }, 'v' + VERSION);

// "Developed by Saverio Morelli": the ready files of saveriomorelli.com/logos/, unchanged
const credit = () => { const src = (dark) => `../../assets/brand/saveriomorelli-credit-${getLang()}${dark ? '-dark' : ''}.svg`; return h('a.credit', { href: 'https://www.saveriomorelli.com/', rel: 'noopener', target: '_blank', title: 'saveriomorelli.com' }, h('img.on-light', { src: src(false), alt: t('made_by') }), h('img.on-dark', { src: src(true), alt: t('made_by') })); };
const text = (name) => `../${name}.html${getLang() === 'en' ? '#en' : ''}`;

/** Installed: what the foot of the site says. With the theme and the language for who has no account here. */
export function info(where = '', again = undefined) {
  const door = (ic, label, url) => item(label, { button: true, prefix: icon(ic), onclick: () => { box.hide(); page(url); } });
  const box = dialog({ title: t('info'), body: h('div.stack.big.info', h('div.info-app', h('img', { src: '../icons/icon.svg', width: 64, height: 64, alt: '' }), h('span.wordmark', h('i', 'Open'), h('b', 'Bistro')), h('span.muted.small', { 'data-select': true }, `${t('version')} ${VERSION}`), where ? h('span.muted.small', where) : null),
    h('sav-list', { appearance: 'card' }, S.user ? null : door('help', t('help'), helpUrl()), door('sparkles', t('whats_new'), `../changelog.php?lang=${getLang()}`), door('shield', t('privacy'), text('privacy')), door('receipt', t('terms'), text('terms'))),
    S.user ? null : preferences(again), h('sav-alert', { heading: t('testing') }, t('testing_t')), h('div.foot', credit())) });
}

/** The sections of a venue: what this person may open. */
const SECTIONS = [['', 'home', 'overview'], ['tables', 'armchair', 'tables', 'orders'], ['kitchen', 'chef-hat', 'kitchen', 'kitchen'], ['bill', 'receipt', 'bill', 'bill'], ['bookings', 'calendar-days', 'bookings', 'bookings'], ['menu', 'utensils', 'menu', 'menu.stock'], ['hours', 'door-open', 'hours', 'venue.edit'], ['shifts', 'calendar-clock', 'shifts', 'shifts'], ['stats', 'chart-column', 'stats', 'stats'], ['staff', 'users', 'staff'], ['devices', 'tablet', 'devices', 'devices'], ['api', 'webhook', 'api', 'api'], ['settings', 'settings', 'settings']];
export const sections = (v) => SECTIONS.filter(([, , , need]) => !need || v.can.includes(need)).map(([k, ic, label]) => (k === 'kitchen' && v.role === 'bar' ? [k, 'wine', t('st_bar')] : [k, ic, t(label)]));

/** Installed: whose the sections of the rail are, and the way to the other venues. */
export const place = (name, href) => h((href ? 'a' : 'div') + '.rail-i.place', { href, title: href ? t('my_venues') : null }, h('img', { src: '../icons/icon.svg', width: 40, height: 40, alt: '' }), h('span', name));

/** Installed: the sections that do not fit in the bar, all in sight in a sheet. */
function others(list) {
  dialog({ title: t('more'), body: h('nav.more', { 'aria-label': t('more') }, list.map((x) => h('a.more-i', { href: x.getAttribute('href'), 'aria-current': x.hasAttribute('current') ? 'page' : null }, icon(x.getAttribute('icon')), h('span', x.getAttribute('label')), x.getAttribute('badge') ? h('b.count', x.getAttribute('badge')) : null))) });
}

/** The sections beside the page, or under it on a phone. */
export function frame(name, items, base, tab, before = null) {
  const link = (k) => base + (k ? '/' + k : '');
  if (installed) {
    const was = side.querySelector('.rail')?.scrollTop || 0;
    const rail = h('nav.rail', { 'aria-label': name }, items.map(([k, ic, label]) => h('a.rail-i', { href: link(k), 'data-k': k, 'aria-current': k === tab ? 'page' : null }, icon(ic), h('span', label))));
    put(side, before, rail);
    requestAnimationFrame(() => { rail.scrollTop = was; rail.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }); // on a phone on its side they do not all fit
  } else put(side, h('sav-menu', { label: name }, before, h('sav-menu-label', name), items.map(([k, ic, label]) => h('sav-menu-item', { href: link(k), current: k === tab }, icon(ic, { slot: 'prefix' }), label))));
  const nav = h('sav-bottom-nav', { fixed: true, label: name, 'more-label': t('more') }, items.map(([k, ic, label]) => h('sav-bottom-nav-item', { icon: ic, label, href: link(k), 'data-k': installed ? k : null, current: k === tab })));
  if (installed) nav.openMore = () => { others(nav.overflow); };
  put(bottom, nav);
  return [side, bottom];
}

export function shell(venue = null, tab = '') {
  current = venue;
  setZone(venue?.timezone);
  document.documentElement.lang = loc();
  root.classList.toggle('with-side', !!venue);
  header.setAttribute('label', t('menu'));
  const who = account();
  if (installed) put(corner, who); else put(header, brand(), h('div.hact', { slot: 'actions' }, h('span' + (S.user ? '.wide' : ''), themeChoice()), who));
  if (venue) {
    const more = S.venues.length > 1 || S.user?.canCreate;
    frame(venue.name, sections(venue), '#/v/' + venue.id, tab, installed ? place(venue.name, more ? '#/list' : null) : more ? h('sav-menu-item', { href: '#/list' }, icon('chevron-left', { slot: 'prefix' }), t('my_venues')) : null);
    if (installed) { const me = account(); add(side, h('button.rail-i.who', { type: 'button', 'aria-label': S.user.name, onclick: (e) => { if (e.target !== me) me.click(); } }, me, h('span', S.user.name))); }
  } else { put(side); put(bottom); }
  if (installed) { pulse(venue); return; }
  put(footer, h('div.foot-in',
    credit(),
    h('nav.foot-links', { 'aria-label': t('about') }, h('a', { href: getLang() === 'it' ? '../?lang=it' : '../?lang=en' }, t('about')), h('a', { href: helpUrl(), target: '_blank' }, t('help')), version(), h('a', { href: text('privacy') }, t('privacy')), h('a', { href: text('terms') }, t('terms')), h('a', { href: 'https://www.illerom.eu/' }, 'Illerom')),
    h('span' + (S.user ? '.wide' : ''), langChoice())));
}

// ------------------------------------------------------------------ routes

let turn = 0;
export async function route() {
  const [a = '', b = '', c = '', d = ''] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  if (S.device) return device.screen(root, a, b);
  if (!main.isConnected) put(root, ...PARTS);
  const mine = ++turn;
  const box = h('div.page'); // a page that arrives late never covers the one asked for after it
  const wait = () => { if (mine === turn && !box.isConnected) { put(main, loading()); scrollTo({ top: 0 }); } };
  document.title = 'OpenBistro';
  const same = a === 'v' && current && String(current.id) === b;
  if (!same) shell();
  if (installed && same) { shell(current, c); setTimeout(wait, 350); } else wait(); // an app does not go blank between a screen and the next
  try {
    if (S.user && !S.user.name) acc.chooseName(box);
    else if (!S.user) await acc.welcome(box);
    else if (invite.get()) await acc.invited(box);
    else if (a === '' && S.venues.length === 1) { history.replaceState(history.state, '', '#/v/' + S.venues[0].id); return route(); }
    else if (a === '' || a === 'list') venues.list(box);
    else if (a === 'new') venues.create(box);
    else if (a === 'v') await venues.venue(box, b, c, d, () => mine === turn);
    else if (a === 'me') acc.me(box);
    else if (a === 'admin' && S.user.master) await admin.area(box, b, c);
    else put(box, notFound());
  } catch (e) {
    if (mine !== turn) return;
    if (e?.code === 'unauthenticated') { forget(); shell(); return route(); }
    put(box, e?.code === 'not_found' ? notFound() : errorBox(e));
    if (!e?.code) console.error(e);
  }
  if (mine !== turn) return;
  put(main, box);
  if (installed) { appear(box); settle(); follow(box); }
  main.focus({ preventScroll: true });
}

/** After signing in, writing the name, or anything that changes the account. */
export function signedIn(d) {
  take(d);
  shell();
  route();
}

// ------------------------------------------------------------------ start

async function boot() {
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon(k, v);
  window.Sav?.setMode(theme());
  const here = new URL(location.href);
  const token = here.searchParams.get('invite');
  if (token !== null) {
    invite.set(/^[a-f0-9]{40}$/.test(token) ? token : 'x');
    here.searchParams.delete('invite');
    history.replaceState(null, '', here.pathname + here.search + here.hash);
  }
  put(root, ...PARTS);
  shell();
  put(main, loading());
  try {
    S.config = await api('auth.config');
    if (S.config.installed) take(await api('auth.me'));
  } catch (e) {
    put(main, errorBox(e));
    return;
  }
  if (!S.config.installed) { put(main, errorBox({ code: 'not_installed' })); return; }
  window.Identity?.setup({ name: 'OpenBistro', api: '../api/index.php', page: 'app', lang: getLang, accept: 'acceptTerms', google: (slot, done) => S.config.googleClientId && mountGoogle(slot, done), acceptUrl: () => '../terms.html' + (getLang() === 'en' ? '#en' : '') });
  addEventListener('hashchange', (e) => {
    if (e.newURL !== e.oldURL) document.querySelectorAll('sav-dialog').forEach((d) => d.hide()); // "back" on a phone: no window stays over another page
    route();
  });
  shell();
  route();
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('../sw.js?v=' + VERSION, { scope: '../' }).catch(() => {});
}
customElements.whenDefined('sav-button').then(boot, boot);
/** A screen that was following the others has been locked, or the session is over: how are things? */
addEventListener('openbistro-out', async () => { try { const d = await api('auth.me'); forget(); take(d); } catch { return; } if (!S.device) shell(); route(); });
/** A new version is out while this page is open: a tablet in a kitchen can stay on for days. */
addEventListener('openbistro-new', () => {
  document.body.append(h('div.newer', { role: 'status' }, h('span', t('new_version')), btn(t('reload'), { icon: 'refresh', variant: 'primary', appearance: 'solid', onclick: () => { location.reload(); } })));
}, { once: true });
if (installed) { // without a connection what is on the screen may no longer be true
  const off = h('div.offline', { role: 'status', hidden: navigator.onLine }, icon('alert-triangle'), t('offline'));
  document.body.append(off);
  for (const e of ['online', 'offline']) addEventListener(e, () => { off.lastChild.textContent = t('offline'); off.hidden = navigator.onLine; });
}
addEventListener('unhandledrejection', (e) => { if (e.reason?.code) { fail(e.reason); e.preventDefault(); } });
