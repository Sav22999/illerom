/**
 * The frame of every page once signed in, as in SavDrive and the other apps of SavOffice: the bar at the top (brand, the
 * pill search, SavOffice, the account), the side with the big "New" menu and the places with their counts; the page in the
 * middle and the footer. On phones and tablets the places are in the bar at the bottom (SavOffice.bottomNav) and the side
 * becomes a row with "New". The viewer has no frame, so no bar: the pages have the room.
 */
import { h, icon, item, put } from './ui.js';
import { getLang, t } from './i18n.js';
import { S } from './store.js';
import { appsButton, brand, credit, go, langButton, userMenu } from './account.js';
import { fromImages, newBlank, openDevice, openDrive } from './files.js';

const PLACES = [['mine', 'layout-grid', 'nav_mine', '#/'], ['recent', 'clock', 'nav_recent', '#/recent'], ['starred', 'star', 'nav_starred', '#/starred'], ['bookmarks', 'bookmark', 'nav_bookmarks', '#/bookmarks'], ['trash', 'trash', 'nav_trash', '#/trash']];
const COUNTED = new Set(['starred', 'bookmarks', 'trash']); // as in SavDocuments: the places with a number
/** As in SavDocuments: 5,1 MB di 524 MB */
const bytes = (n) => (n < 1e6 ? `${Math.round(n / 1e3)} KB` : n < 1e9 ? `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB` : `${(n / 1e9).toFixed(1)} GB`).replace('.', getLang() === 'it' ? ',' : '.');
const n99 = (n) => (n > 999 ? '999+' : String(n));

/** The search of the bar, as in the other apps: it filters the list of the page while typing (event pdf-search). */
function searchBox() {
  const ph = t('search_ph');
  const s = h('sav-input', { type: 'search', placeholder: ph, value: S.homeQ || '', clearable: true, pill: true, 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  const set = () => { S.homeQ = String(s.value || ''); dispatchEvent(new CustomEvent('pdf-search')); };
  s.addEventListener('input', set);
  s.addEventListener('sav-clear', () => { s.value = ''; set(); });
  return h('div.hsearch', s);
}

/** The big button on top of the side: what can be opened or made, as in SavDrive. */
export function newMenu() {
  const trig = h('sav-button', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', block: true, slot: 'trigger', class: 'newb' }, t('new'));
  const d = h('sav-dropdown.newd', { placement: 'bottom-start', 'sheet-on-mobile': true, label: t('new') }, trig,
    item('device', 'file-up', t('open_device')), item('drive', 'hard-drive', t('open_drive')), h('sav-divider'),
    item('blank', 'file-plus', t('new_blank')), item('images', 'images', t('new_images')));
  d.addEventListener('sav-select', (e) => { const v = String(e.detail.value); setTimeout(() => { const r = v === 'device' ? openDevice() : v === 'drive' ? openDrive() : v === 'blank' ? newBlank() : fromImages(); r?.catch?.(() => {}); }, 20); });
  return d;
}

/** frame(root, active, ...content): active is mine | recent | starred | bookmarks | trash. Returns the <main>. */
export function frame(root, active, ...content) {
  // a guest (no account, SavOffice.guest: the page of the tools): no places, no space; SavOffice and «Sign in» in the bar
  if (!S.user) {
    const main = h('main.hmain', content);
    put(root, h('div.home.guest', h('header.htop', brand('#/welcome'), h('div.spacer'), langButton(), appsButton(), h('sav-button', { appearance: 'outline', variant: 'neutral', href: '#/signin' }, t('sign_in'))), h('div.hbody', main), credit()));
    return main;
  }
  const badge = (k) => { const n = COUNTED.has(k) ? S.counts[k] || 0 : 0; return n ? h('sav-badge', { slot: 'suffix', appearance: 'soft', variant: 'neutral', pill: true }, n99(n)) : null; };
  const menu = h('sav-menu.dnav', { label: 'SavPdfs', selectable: true }, PLACES.map(([k, ic, label]) => {
    const x = item(k, ic, t(label));
    x.toggleAttribute('current', k === active);
    const b = badge(k);
    if (b) x.append(b);
    return x;
  }));
  menu.addEventListener('sav-select', (e) => go(PLACES.find((p) => p[0] === e.detail.value)[3]));
  // the space of SavOffice, as in SavDocuments: one for every app, the space of SavDrive
  const quota = () => {
    const sp = S.space;
    if (!sp?.quota) return null;
    const pct = sp.unlimited ? 0 : Math.min(100, (sp.used / sp.quota) * 100);
    return h('div.quota', h('sav-progress-bar', { value: pct, style: '--height:6px', label: t('space') }), h('small', t('space_used', { a: bytes(sp.used), b: sp.unlimited ? '∞' : bytes(sp.quota) })));
  };
  let q = quota();
  const side = h('nav.hside', { 'aria-label': 'SavPdfs' }, newMenu(), menu, q);
  const main = h('main.hmain', content);
  // phones and tablets: the places in the bar at the bottom, as in every app of SavOffice
  const bar = window.SavOffice?.bottomNav?.({ label: 'SavPdfs', current: active, items: PLACES.map(([k, ic, label, to]) => ({ value: k, icon: ic, label: t(label), href: to, badge: !COUNTED.has(k) || !S.counts[k] ? null : n99(S.counts[k]) })) }) || null;
  put(root, h('div.home', h('header.htop', brand(), searchBox(), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bar));
  // the side follows the counts while the page stays
  const again = () => {
    if (!side.isConnected) { removeEventListener('pdf-counts', again); return; }
    const nq = quota();
    if (q) q.replaceWith(nq || ''); else if (nq) side.append(nq);
    q = nq;
    for (const [k] of PLACES) { const mi = menu.querySelector(`sav-menu-item[value="${k}"]`); mi?.querySelector('sav-badge')?.remove(); const b = badge(k); if (b) mi?.append(b); }
  };
  addEventListener('pdf-counts', again);
  return main;
}

/** The title of a page with what goes on its right. */
export const head = (title, ...right) => h('div.dhead', h('h1', title), h('span.spacer'), right);
