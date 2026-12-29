/**
 * Shhanta — the app: one page, the routes in the hash.
 *   #/            signed out: what it is and the sign-in; signed in: my groups
 *   #/g/<id>      a group
 *   #/me          the account
 *   #/admin[/users|groups[/<id>]]   master administrator
 *   #/me/data, #/me/info   its inner screens, when installed
 * An invitation opens the page with ?j=<code>: the code is kept until the person has joined or said no.
 *
 * Installed on a phone or a tablet, the frame is the one of an app (frame()): a bar at the top that says where one is, the
 * sections at the bottom (beside, on a wide screen), and only the page between them scrolls. In a browser it is a site:
 * header and footer.
 */
import { h, put, icon, go, face, fail, toast, loading, notFound, errorBox } from './ui.js';
import { INSTALLED, start, arrive, goBack, covered, settle } from './nav.js';
import { t, getLang, setLang } from './i18n.js';
import { S, api, invite, readCode } from './store.js';
import * as acc from './account.js';
import * as groups from './groups.js';
import * as admin from './admin.js';

const root = document.getElementById('app');
const main = h('main.main', { id: 'main', tabindex: '-1' });
const header = h('sav-header.top', { sticky: true, breakpoint: 560 });
const footer = h('footer.foot');
const bar = h('sav-bottom-nav.bar');

// ------------------------------------------------------------------ theme, language and the frame of every page

const theme = () => localStorage.getItem('shhanta-theme') || 'auto';
/** The button of SavAccount is told its theme: it cannot know the one chosen here. */
const night = matchMedia('(prefers-color-scheme: dark)');
const savTheme = () => document.querySelector('savaccount-button')?.setAttribute('theme', theme() === 'dark' || (theme() === 'auto' && night.matches) ? 'dark' : 'light');
night.addEventListener('change', savTheme);
export function themeChoice() {
  const c = h('sav-theme-choice', { apply: true, 'icons-only': !INSTALLED, size: INSTALLED ? 'md' : 'sm', value: theme(), 'sheet-on-mobile': true, class: 'on-top' });
  c.addEventListener('change', () => { localStorage.setItem('shhanta-theme', c.value); savTheme(); });
  return c;
}
const LANGS = { it: 'it-IT', en: 'en-GB' };
export function langChoice() {
  const c = h('sav-language-choice', { include: Object.values(LANGS).join(','), value: LANGS[getLang()], 'native-names': true, 'no-code': true, 'no-search': true, size: INSTALLED ? 'md' : 'sm', 'aria-label': t('language'), label: INSTALLED ? null : t('language'), placement: INSTALLED ? 'bottom-end' : 'top-start', 'sheet-on-mobile': true });
  c.addEventListener('change', () => { setLang(c.value.slice(0, 2)); if (S.user) api('auth.lang', {}).catch(() => {}); shell(); route(); });
  return c;
}
function account() {
  if (!S.user) return null;
  const trig = face(S.user.name || S.user.email, 34);
  trig.removeAttribute('aria-hidden');
  if (S.user.picture) { const im = new Image(); im.onload = () => trig.setAttribute('image', S.user.picture); im.src = S.user.picture; }
  trig.setAttribute('button', '');
  trig.slot = 'trigger';
  const item = (value, ic, label) => h('sav-menu-item', { value }, icon(ic, { slot: 'prefix' }), label);
  const d = h('sav-dropdown', { placement: 'bottom-end', label: S.user.name || S.user.email, 'sheet-on-mobile': true }, trig,
    h('sav-menu-label', S.user.name || S.user.email),
    S.user.name ? [item('', 'gift', t('my_groups')), item('me', 'user', t('my_account')), S.user.master ? item('admin', 'shield', t('admin')) : null, h('sav-divider')] : null,
    item('out', 'log-out', t('sign_out')));
  d.addEventListener('sav-select', (e) => (e.detail.value === 'out' ? acc.signOut() : go('#/' + e.detail.value)));
  return d;
}

const brand = (size) => h('a.brand', { href: '#/', slot: 'logo' }, h('img', { src: 'icons/favicon.svg', width: size, height: size, alt: '' }), h('span', 'Shhanta'));
export function shell() {
  document.documentElement.lang = getLang();
  header.setAttribute('label', t('menu'));
  if (INSTALLED) { bar.setAttribute('label', t('menu')); return; } // frame(), with every page
  put(header, brand(38), h('div.hact', { slot: 'actions' }, themeChoice(), account()));
  put(footer, h('div.foot-in', credits(),
    h('nav.foot-links', h('a', { href: 'privacy.html' + (getLang() === 'en' ? '#en' : '') }, t('privacy')), h('a', { href: 'terms.html' + (getLang() === 'en' ? '#en' : '') }, t('terms')), h('a', { href: 'https://www.illerom.eu/' }, 'Illerom')), langChoice()));
}
export function credits() {
  // "Developed by Saverio Morelli": the ready files of saveriomorelli.com/logos/ (stacked: the one for a footer), unchanged
  const credit = (dark) => `../assets/brand/saveriomorelli-credit-${getLang()}${dark ? '-dark' : ''}.svg`;
  return h('div.credits', h('a.credit', { href: 'https://www.saveriomorelli.com/', rel: 'noopener', target: '_blank', title: 'saveriomorelli.com' },
      h('img.on-light', { src: credit(false), alt: t('made_by') }), h('img.on-dark', { src: credit(true), alt: t('made_by') })),
      h('sav-label', { appearance: 'plain', variant: 'neutral', case: 'normal' }, icon('sparkles', { slot: 'prefix' }), t('with_ai')),
      // the ready files of savcomponents.com/logos, unchanged
      h('a.with', { href: 'https://www.savcomponents.com/', rel: 'noopener', target: '_blank' }, t('made_with'),
        h('img.on-light', { src: '../assets/brand/savcomponents-lockup.svg', alt: 'SavComponents' }), h('img.on-dark', { src: '../assets/brand/savcomponents-lockup-dark.svg', alt: 'SavComponents' })));
}

// ------------------------------------------------------------------ the frame of the installed app

let shown = null;
/**
 * What is around a page, as the page asks for it in its .bar: {title, menu (at the end of the bar), back (a way back: true, or
 * what to do), section (the one marked at the bottom), gate (a screen of its own, without sections: before signing in)}.
 */
export function frame(box = shown) {
  if (!INSTALLED) return;
  shown = box;
  settle();
  const { title, menu, back, section, gate } = box.bar || {};
  root.classList.toggle('gate', !!gate);
  header.hidden = !!gate && !back;
  put(header, h('div.where', { slot: 'logo' },
    back ? h('sav-button.back', { appearance: 'ghost', square: true, icon: 'arrow-left', label: t('back'), onclick: back === true ? goBack : back }) : h('img', { src: 'icons/favicon.svg', width: 32, height: 32, alt: '' }),
    title ? h('h1', title) : gate ? null : h('strong', 'Shhanta')),
  menu ? h('div.hact', { slot: 'actions' }, menu) : null);
  bar.hidden = !!gate;
  const tab = (value, ic, label) => h('sav-bottom-nav-item', { value, icon: ic, label, current: section === value });
  put(bar, tab('#/', 'gift', t('groups')), tab('#/me', 'user', t('account')), S.user?.master ? tab('#/admin', 'shield', t('admin_short')) : null);
}
bar.addEventListener('sav-select', (e) => {
  const to = e.detail.value;
  if (location.hash === to || (to === '#/' && !location.hash)) { main.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (to === '#/me' && location.hash.startsWith('#/me/')) goBack(); else go(to);
});

// ------------------------------------------------------------------ routes

let turn = 0;
export async function route() {
  const mine = ++turn;
  watch(null);
  const [a = '', b = '', c = ''] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const box = h('div.page'); // a page that arrives late never covers the one asked for after it
  const inner = b !== '' || !['', 'me', 'admin'].includes(a);
  box.bar = { section: a === 'me' || a === 'admin' ? '#/' + a : '#/', back: inner };
  document.title = 'Shhanta · Secret Santa';
  const top = arrive();
  // installed, the page before stays until this one is ready; the wait is shown only when there is one
  const wait = INSTALLED ? setTimeout(() => { if (mine === turn) put(main, loading()); }, 350) : 0;
  if (!INSTALLED) { put(main, loading()); window.scrollTo({ top: 0 }); }
  try {
    if (S.user && !S.user.name) acc.chooseName(box);
    else if (!S.user) await acc.welcome(box, a !== '' ? location.hash : '');
    else if (invite.get()) await groups.invited(box);
    else if (a === '') await groups.home(box);
    else if (a === 'g') await groups.group(box, b);
    else if (a === 'me') acc.me(box, b);
    else if (a === 'admin' && S.user.master) await admin.area(box, b, c);
    else put(box, notFound());
  } catch (e) {
    if (e?.code === 'unauthenticated') { S.user = null; shell(); return route(); }
    put(box, e?.code === 'not_found' ? notFound() : errorBox(e));
    if (!e?.code) console.error(e);
  }
  clearTimeout(wait);
  if (mine !== turn) return;
  put(main, box);
  frame(box);
  if (INSTALLED) main.scrollTop = top;
  main.focus({ preventScroll: true });
  later();
  box.ready?.(); // what the page opens over itself, now that it can be seen
}

// ------------------------------------------------------------------ keeping the page up to date

/**
 * A page that can change while it is open (a group: people joining, the draw, its cancellation) gives watch() a function
 * that asks the API again and redraws the page in place only if something changed. It runs every EVERY ms while the tab
 * is visible, never while a dialog is open, and at once when the tab comes back into view.
 */
const EVERY = 12000;
let watcher = null;
let timer = 0;
let busy = false;
export function watch(f) {
  watcher = f;
  clearTimeout(timer);
}
function later() {
  clearTimeout(timer);
  if (watcher && !document.hidden) timer = setTimeout(check, EVERY);
}
async function check() {
  const f = watcher, mine = turn;
  if (!f || busy || document.hidden) return;
  if (document.querySelector('sav-dialog') || covered()) { later(); return; }
  busy = true;
  try {
    await f(() => mine === turn && watcher === f);
  } catch (e) {
    if (mine === turn && watcher === f) {
      if (e?.code === 'unauthenticated') { S.user = null; shell(); busy = false; route(); return; }
      if (e?.code === 'not_found') { watch(null); busy = false; toast(t('group_gone'), 'warning'); go('#/'); return; }
    } // otherwise (no network, a busy server…) it tries again at the next turn
  } finally {
    busy = false;
  }
  if (mine === turn && watcher === f) later();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else check(); });

/** After signing in, or choosing the username. */
export function signedIn(r) {
  S.user = r.user;
  S.csrf = r.csrf || S.csrf;
  shell();
  route();
}

// ------------------------------------------------------------------ start

const ICONS = { // Lucide, ISC licence (../../savawards/assets/LICENSE-lucide.txt): the ones SavComponents does not have
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
};

async function boot() {
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon(k, v);
  window.Sav?.setStyle('tilt');
  window.Sav?.setMode(theme());
  const here = new URL(location.href);
  const code = here.searchParams.get('j');
  if (code !== null) {
    invite.set(readCode(code));
    here.searchParams.delete('j');
    history.replaceState(null, '', here.pathname + here.search + here.hash);
  }
  put(root, header, main, INSTALLED ? bar : footer);
  if (INSTALLED) { header.hidden = bar.hidden = true; root.classList.add('gate'); } // until the first page says what it needs
  put(main, loading());
  try {
    S.config = await api('auth.config');
    if (S.config.installed) { const me = await api('auth.me'); if (me.user) { S.user = me.user; S.csrf = me.csrf; } }
  } catch (e) {
    shell();
    put(main, errorBox(e));
    return;
  }
  shell();
  if (!S.config.installed) { put(main, errorBox({ code: 'not_installed' })); return; }
  window.Identity?.setup({ name: 'Shhanta', lang: getLang, shape: 'tilted', accent: '#0f7a50', onAccent: '#fff', accept: 'acceptTerms', acceptUrl: () => 'terms.html' + (getLang() === 'en' ? '#en' : ''), username: { it: t('username_help'), en: t('username_help') } });
  start(main, S.user?.name && !['', '#', '#/'].includes(location.hash));
  addEventListener('hashchange', route);
  route();
}
customElements.whenDefined('sav-button').then(boot, boot);
addEventListener('unhandledrejection', (e) => { if (e.reason?.code) { fail(e.reason); e.preventDefault(); } });
