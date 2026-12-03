/**
 * «Insert media»: one window for every app of SavOffice, so inserting a picture, a video or something made in another
 * app of the suite looks and works the same everywhere. Its tabs, always in this order (the ones an app cannot take are
 * left out), with the one of the command that opened it in front:
 *
 *   Picture · Video · SavDrive · SavDiagrams · SavWhiteboard · SavSpreadsheets
 *
 * «Picture» and «Video» hold the area where files are dropped and what the app has of its own (its search of free
 * pictures, the pictures it already keeps, a video by its address…); «From this device» is at the bottom. What comes
 * from another app arrives as a file (a picture or a video of SavDrive; a diagram of SavDiagrams and a chart of
 * SavSpreadsheets as PNG), so an app that can take a file can take them all; an app that draws tables and charts itself
 * (onSheet) gets the cells or the chart as data.
 *
 *   import { mediaDialog } from '../../assets/savoffice/media.js';
 *   const w = mediaDialog({
 *     open: 'image' | 'video' | 'drive' | 'diagrams' | 'sheets',     the tab in front
 *     multiple,                                                      several pictures at once
 *     image: { tabs: [{label, icon, node: () => node}], onFiles: async (files, from) => …, help },
 *     video: { tabs: […], onFiles: async (files, from) => …, help },   only the apps that take videos
 *     onSheet: async (x) => …,     cells or a chart chosen in SavSpreadsheets (../../savspreadsheets/assets/embed.js)
 *     note (a line under the tabs), extra (a node under the tabs), errText: (e) => the words of an error of the app
 *   });
 *   w.close() · await w.closed · w.busy(fn)
 * tabs: what the app has of its own for that kind, made when first seen; icon: 'search' | 'mine' | 'link' (these three have
 * the same name in every app, whatever label is given) or an icon of the app. from: {from: 'device' | 'savdrive' | 'savdiagrams' | 'savspreadsheets', title, width, height}. onFiles and
 * onSheet that return false keep the window open; a throw is shown in it.
 */
const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
const T = {
  title: ['Insert media', 'Inserisci media'], acct: ['What you keep in SavOffice is here with an account', 'Quello che tieni in SavOffice è qui con un account'], acct_t: ['As a guest you insert pictures and videos from this device.', 'Come ospite inserisci immagini e video da questo dispositivo.'], acct_btn: ['Why an account', 'Perché un account'], image: ['Picture', 'Immagine'], video: ['Video', 'Video'], device: ['From this device', 'Da questo dispositivo'],
  drop_i: ['Drop pictures here, or press to choose them', 'Trascina qui le immagini, o premi per sceglierle'], drop_v: ['Drop a video here, or press to choose it', 'Trascina qui un video, o premi per sceglierlo'],
  off: ['This does not answer now: try again in a moment.', 'Ora non risponde: riprova tra poco.'], wrong: ['It did not work: try again.', 'Non ha funzionato: riprova.'],
  no_video: ['Videos cannot be put here: choose a picture.', 'Qui non si possono mettere video: scegli un’immagine.'],
  search: ['Search the web', 'Cerca sul web'], mine_image: ['My pictures', 'Le mie immagini'], mine_video: ['My videos', 'I miei video'], link: ['From an address', 'Da un indirizzo'],
};
const ICONS = {
  'so-m-search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'so-m-image': '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  'so-m-mine': '<path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/><rect width="16" height="16" x="6" y="2" rx="2"/>',
  'so-m-film': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
  'so-m-link': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  'so-m-drive': '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
  'so-m-board': '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
  'so-m-flow': '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
  'so-m-table': '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  'so-m-upload': '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
};
const OWN = { search: 'so-m-search', mine: 'so-m-mine', link: 'so-m-link' };
const CSS = `.so-media .so-media-stack{display:grid;gap:.8rem;grid-template-columns:minmax(0,1fr)}.so-media .so-media-tab{min-height:12rem}.so-media sav-tab{--sav-tab-padding:.8rem 0 0}
.so-media .so-media-note{color:var(--sav-color-text-muted,#667);font-size:.82rem;margin:.7rem 0 0}.so-media.so-busy sav-tabs{opacity:.55;pointer-events:none}.so-media .so-media-extra{margin-top:.7rem}`;
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return n; };
const DIAGRAMS = new URL('../../savdiagrams/assets/embed.js', import.meta.url).href, SHEETS = new URL('../../savspreadsheets/assets/embed.js', import.meta.url).href, BOARDS = new URL('../../savwhiteboard/assets/embed.js', import.meta.url).href;
const png = (blob, title, fallback) => new File([blob], (String(title || fallback).replace(/[\\/:*?"<>|]+/g, ' ').trim() || fallback).slice(0, 80) + '.png', { type: 'image/png' });

export function mediaDialog(o = {}) {
  const it = IT(), tx = (k) => T[k][it ? 1 : 0], lang = document.documentElement.lang, SO = window.SavOffice;
  if (!document.getElementById('so-media-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'so-media-css', textContent: CSS }));
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon?.(k, v);
  const kinds = { image: o.image || null, video: o.video || null };
  let end;
  const closed = new Promise((r) => { end = r; });
  const err = el('sav-alert', { variant: 'danger', hidden: true, style: 'margin-top:.7rem' });
  const d = el('sav-dialog', { class: 'so-media', label: tx('title'), style: '--width:min(56rem, calc(100vw - 2rem))', 'sheet-on-mobile': true });
  const close = () => d.hide?.();
  const say = (text) => { err.textContent = text; err.hidden = false; };
  /** Runs something of the app with what was chosen: the window waits, closes when it is done, shows what went wrong. */
  const run = async (fn) => {
    d.classList.add('so-busy'); err.hidden = true;
    try { if ((await fn()) !== false) close(); } catch (e) { say(o.errText?.(e) || tx('wrong')); console.warn(e); } finally { d.classList.remove('so-busy'); }
  };
  /** Files, wherever they come from: the pictures to what the app does with pictures, a video to what it does with videos. */
  const give = (files, from) => {
    const list = [...(files || [])].filter(Boolean), pics = list.filter((f) => !f.type || f.type.startsWith('image/')), vids = list.filter((f) => f.type.startsWith('video/'));
    if (pics.length && kinds.image) return run(() => kinds.image.onFiles(o.multiple ? pics : pics.slice(0, 1), from));
    if (vids.length && kinds.video) return run(() => kinds.video.onFiles(vids.slice(0, 1), from));
    if (vids.length) say(tx('no_video'));
  };
  // a tab is filled the first time it is seen: most of them ask the server, or another app of the suite, for a list
  // a guest (SavOffice.guest): the tabs that read the account (SavDrive and the other apps) say why they need one
  const guest = !!SO?.guest?.on?.();
  const acct = (name) => el('div', { class: 'so-media-tab' }, el('sav-empty-state', { heading: tx('acct'), description: tx('acct_t'), icon: 'so-m-drive' },
    el('sav-button', { slot: 'actions', size: 'sm', appearance: 'outline', variant: 'neutral', onclick: () => { close(); SO.guest.need(name); } }, tx('acct_btn'))));
  const lazy = (make, name) => {
    if (guest) return acct(name);
    const box = el('div', { class: 'so-media-tab' }, el('sav-spinner'));
    new IntersectionObserver((es, io) => { if (!es.some((e) => e.isIntersecting)) return; io.disconnect(); Promise.resolve().then(make).then((n) => box.replaceChildren(...[n].flat().filter(Boolean))).catch((e) => { console.warn(e); box.replaceChildren(el('p', { class: 'so-media-note' }, tx('off'))); }); }).observe(box);
    return box;
  };
  const want = ['image', 'video', 'drive', 'diagrams', 'boards', 'sheets'].includes(o.open) ? o.open : 'image';
  const tab = (id, label, icon, node) => el('sav-tab', { label, icon, name: id, active: id === want || null }, node);
  /** «Picture» / «Video»: where files are dropped, then what the app has of its own for that kind. */
  const own = (kind) => {
    const k = kinds[kind];
    const drop = el('sav-dropzone', { label: tx(kind === 'video' ? 'drop_v' : 'drop_i'), accept: kind + '/*', multiple: (kind === 'image' && o.multiple) || null, help: k.help || null });
    drop.addEventListener('change', (e) => { const list = [...(e.detail?.files || drop.files || [])]; drop.clear?.(); give(list, { from: 'device' }); });
    const list = (k.tabs || []).filter(Boolean);
    return el('div', { class: 'so-media-stack' }, drop, list.length > 1 ? el('sav-tabs', { appearance: 'segmented' }, list.map((x) => el('sav-tab', { label: OWN[x.icon] ? tx(x.icon === 'mine' ? 'mine_' + kind : x.icon) : x.label, icon: OWN[x.icon] || x.icon || null }, lazy(x.node)))) : list.length ? lazy(list[0].node) : null);
  };
  const tabs = [
    kinds.image ? tab('image', tx('image'), 'so-m-image', own('image')) : null,
    kinds.video ? tab('video', tx('video'), 'so-m-film', own('video')) : null,
    SO?.drivePanel ? tab('drive', 'SavDrive', 'so-m-drive', lazy(() => SO.drivePanel({ kind: kinds.video ? (kinds.image ? 'media' : 'video') : 'image', multiple: !!o.multiple }, (files) => give(files, { from: 'savdrive' })), 'SavDrive')) : null,
    // what comes from SavDiagrams, SavWhiteboard and SavSpreadsheets keeps where it comes from (id, version): the app keeps it linked (links.js)
    kinds.image ? tab('diagrams', 'SavDiagrams', 'so-m-flow', lazy(async () => (await import(DIAGRAMS)).diagramsPanel((g) => give([png(g.blob, g.title, 'diagram')], { from: 'savdiagrams', id: g.id, v: g.v, title: g.title, width: g.width, height: g.height }), lang))) : null,
    kinds.image ? tab('boards', 'SavWhiteboard', 'so-m-board', lazy(async () => (await import(BOARDS)).boardsPanel((g) => give([png(g.blob, g.title, 'board')], { from: 'savwhiteboard', id: g.id, v: g.v, title: g.title, width: g.width, height: g.height }), lang))) : null,
    kinds.image || o.onSheet ? tab('sheets', 'SavSpreadsheets', 'so-m-table', lazy(async () => {
      const m = await import(SHEETS);
      // an app that draws tables and charts itself takes them as they are; the others take the chart as a picture
      return m.sheetsPanel((x) => (o.onSheet ? run(() => o.onSheet(x)) : m.chartBlob(x).then((b) => give([png(b, x.title, 'chart')], { from: 'savspreadsheets', src: x.src, v: x.v, title: x.title, width: x.w, height: x.h }))), lang, { only: o.onSheet ? '' : 'chart' });
    })) : null,
  ].filter(Boolean);
  if (!tabs.some((x) => x.hasAttribute('active'))) tabs[0]?.setAttribute('active', '');
  const pick = el('input', { type: 'file', accept: [kinds.image && 'image/*', kinds.video && (kinds.video.accept || 'video/*')].filter(Boolean).join(','), multiple: o.multiple || null, hidden: true });
  pick.addEventListener('change', () => { const list = [...pick.files]; pick.value = ''; give(list, { from: 'device' }); });
  d.append(...[el('sav-tabs', {}, tabs), o.extra ? el('div', { class: 'so-media-extra' }, o.extra) : null, err, o.note ? el('p', { class: 'so-media-note' }, o.note) : null, pick,
    el('sav-button', { slot: 'footer', icon: 'so-m-upload', appearance: 'outline', variant: 'neutral', onclick: () => pick.click() }, tx('device'))].filter(Boolean));
  d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); end(); });
  document.body.append(d);
  customElements.whenDefined('sav-dialog').then(() => d.show());
  return { el: d, close, closed, busy: (fn) => run(fn) };
}
