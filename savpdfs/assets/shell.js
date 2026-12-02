/**
 * The frame of every page once signed in, as in SavDrive and the other apps of SavOffice: the bar at the top (brand, the
 * pill search, SavOffice, the account), the side with the big "New" menu and the places with their counts; the page in the
 * middle and the footer. On phones and tablets the places are in the bar at the bottom (SavOffice.bottomNav) and the side
 * becomes a row with "New". The viewer has no frame, so no bar: the pages have the room.
 */
import { h, icon, item, put } from './ui.js';
import { t } from './i18n.js';
import { S } from './store.js';
import { brand, credit, go, userMenu } from './account.js';
import { fromImages, newBlank, openDevice, openDrive } from './files.js';

const PLACES = [['recent', 'clock', 'nav_recent', '#/'], ['starred', 'star', 'nav_starred', '#/starred'], ['bookmarks', 'bookmark', 'nav_bookmarks', '#/bookmarks']];
const n99 = (n) => (n > 999 ? '999+' : String(n));

/** The search of the bar: the names of the recent files and the favourites. */
function searchBox(value) {
  const ph = t('search_ph');
  const s = h('sav-input.hsearch', { type: 'search', placeholder: ph, value: value || '', clearable: true, pill: true, 'aria-label': ph }, icon('search', { slot: 'prefix' }));
  s.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const v = s.value.trim(); go(v ? '#/search/' + encodeURIComponent(v) : '#/'); } });
  s.addEventListener('sav-clear', () => go('#/'));
  return s;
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

/** frame(root, active, ...content): active is recent | starred | bookmarks | search. Returns the <main>. */
export function frame(root, active, ...content) {
  const badge = (k) => { const n = S.counts[k] || 0; return n ? h('sav-badge', { slot: 'suffix', pill: true, size: 'sm', variant: 'neutral' }, n99(n)) : null; };
  const menu = h('sav-menu.dnav', { label: 'SavPdfs', selectable: true }, PLACES.map(([k, ic, label]) => {
    const x = item(k, ic, t(label));
    x.toggleAttribute('current', k === active);
    const b = badge(k);
    if (b) x.append(b);
    return x;
  }));
  menu.addEventListener('sav-select', (e) => go(PLACES.find((p) => p[0] === e.detail.value)[3]));
  const side = h('nav.hside', { 'aria-label': 'SavPdfs' }, newMenu(), menu, h('div.side-more', h('p.side-note', icon('shield'), h('span', t('side_private')))));
  const main = h('main.hmain', content);
  const q = location.hash.startsWith('#/search/') ? decodeURIComponent(location.hash.slice(9)) : '';
  // phones and tablets: the places in the bar at the bottom, as in every app of SavOffice
  const bar = window.SavOffice?.bottomNav?.({ label: 'SavPdfs', current: active, items: PLACES.map(([k, ic, label, to]) => ({ value: k, icon: ic, label: t(label), href: to, badge: k === 'recent' || !S.counts[k] ? null : n99(S.counts[k]) })) }) || null;
  put(root, h('div.home', h('header.htop', brand(), searchBox(q), h('div.spacer'), userMenu()), h('div.hbody', side, main), credit(), bar));
  // the side follows the counts while the page stays
  const again = () => {
    if (!side.isConnected) { removeEventListener('pdf-counts', again); return; }
    for (const [k] of PLACES) { const mi = menu.querySelector(`sav-menu-item[value="${k}"]`); mi?.querySelector('sav-badge')?.remove(); const b = badge(k); if (b) mi?.append(b); }
  };
  addEventListener('pdf-counts', again);
  return main;
}

/** The title of a page with what goes on its right. */
export const head = (title, ...right) => h('div.dhead', h('h1', title), h('span.spacer'), right);
