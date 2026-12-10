/*
 * The panel of the icon of SavOffice in the menu bar or tray (tray.js): the installed apps with a search, as the grid of
 * the SavOffice button in the apps; the uploads of SavDrive and SavPhotos going on; Open SavOffice and Quit.
 */
const W = {
  it: { find: 'Cerca un’app…', none: 'Nessuna app installata: aprile da SavOffice.', nothing: 'Nessuna app trovata', show: 'Apri SavOffice', quit: 'Esci', left: 'Ancora {left} file su {n} · {pc}%' },
  en: { find: 'Find an app…', none: 'No app installed yet: get them in SavOffice.', nothing: 'No app found', show: 'Open SavOffice', quit: 'Quit', left: '{left} of {n} files left · {pc}%' },
};
let S = { lang: 'en', apps: [], uploads: [] }, query = '';
const t = (k, v = {}) => (W[S.lang] || W.en)[k].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
function h(sel, attrs, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k);
  return el;
}
const iconOf = (slug) => h('img', { src: `../launcher/icons/${slug}.svg`, alt: '' });
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const root = document.getElementById('root');
const search = h('sav-input', { type: 'search', placeholder: '', 'aria-label': 'Find', clearable: true });
search.addEventListener('input', () => { query = search.value || ''; drawGrid(); });
search.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { const first = list()[0]; if (first) window.savtray.open(first.slug); }
  if (e.key === 'Escape') { if (query) { search.value = ''; query = ''; drawGrid(); } else window.savtray.hide(); }
});
const grid = h('div.tgrid'), ups = h('div.tups');
const list = () => S.apps.filter((a) => !query || norm(a.name + ' ' + a.short).includes(norm(query)));

function drawGrid() {
  const l = list();
  grid.replaceChildren(...(S.apps.length ? (l.length ? l.map((a) => h('button.tapp', { title: a.name, onclick: () => window.savtray.open(a.slug) }, iconOf(a.slug), h('span', a.short || a.name)))
    : [h('div.tnone', { style: 'grid-column:1/-1' }, t('nothing'))]) : [h('div.tnone', { style: 'grid-column:1/-1' }, t('none'))]));
  fit();
}
function drawUps() {
  ups.replaceChildren(...S.uploads.map((u) => h('div.tup', { role: 'button', tabindex: '0', title: u.name, onclick: () => window.savtray.open(u.slug) },
    iconOf(u.slug), h('div', h('b', u.name), ' ', h('small', t('left', u))), h('sav-progress-bar', { value: u.pc, max: 100, 'aria-label': u.name }))));
  ups.hidden = !S.uploads.length;
  fit();
}
function draw() {
  document.documentElement.lang = S.lang;
  search.setAttribute('placeholder', t('find'));
  root.replaceChildren(
    h('div.thead', { role: 'img', 'aria-label': 'SavOffice' }, h('img.lg-light', { src: '../launcher/icons/savoffice-lockup.svg', alt: '' }), h('img.lg-dark', { src: '../launcher/icons/savoffice-lockup-dark.svg', alt: '' })),
    search, ups, grid,
    h('div.tfoot', h('sav-button', { size: 'sm', appearance: 'ghost', icon: 'layout-grid', onclick: () => window.savtray.show() }, t('show')),
      h('sav-button', { size: 'sm', appearance: 'ghost', icon: 'log-out', onclick: () => window.savtray.quit() }, t('quit'))));
  drawUps(); drawGrid();
}
let fitting = 0;
function fit() { cancelAnimationFrame(fitting); fitting = requestAnimationFrame(() => window.savtray.size(Math.ceil(root.getBoundingClientRect().height))); }
new ResizeObserver(fit).observe(root);

if (navigator.userAgent.includes('Mac')) document.documentElement.classList.add('mac');
window.savtray.onState((s) => { const langChanged = s.lang !== S.lang; S = s; if (langChanged) draw(); else { drawUps(); drawGrid(); } });
window.savtray.onShown((s) => { S = s; query = ''; search.value = ''; draw(); setTimeout(() => search.focus(), 30); });
window.savtray.state().then((s) => { S = s; draw(); });
