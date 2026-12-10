/**
 * SavPhotos — Memories: this day in the years before, the trips (a month in a place that is not the usual one), someone over
 * the years. Chosen again by the server every day (photos.memories); on unless turned off in the settings. A memory opens
 * as the photos of its days (#/memory/<from>/<to>[/<country>/<place>]) or of its person (#/person/<id>).
 */
import { btn, empty, errText, h, icon, put } from './ui.js';
import { getLang, t } from './i18n.js';
import { api, thumbFor } from './store.js';
import { commands, frame, prefs } from './account.js';
import { monthLabel } from './grid.js';

const pad = (n) => String(n).padStart(2, '0');
/** The day of the device (not of the server): the memories of «this day» are the ones of the person's day. */
export const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const longDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(getLang(), { day: 'numeric', month: 'long', year: 'numeric' });
const photos = (n) => t(n === 1 ? 'n_items_1' : 'n_items', { n: n.toLocaleString(getLang()) });

/** Where a memory opens. */
export function memHref(m) {
  if (m.kind === 'person') return '#/person/' + m.person.id;
  return `#/memory/${m.from}/${m.to}` + (m.place ? `/${m.cc || 'XX'}/${encodeURIComponent(m.place)}` : '');
}

/** Its title and the line under it. */
export function memText(m) {
  if (m.kind === 'day') return [t(m.years === 1 ? 'mem_year_ago' : 'mem_years_ago', { n: m.years }), longDate(m.from) + ' · ' + photos(m.count)];
  if (m.kind === 'trip') {
    const a = monthLabel(m.from.slice(0, 7)), b = monthLabel(m.to.slice(0, 7));
    return [m.place, (a === b ? a : `${a} – ${b}`) + ' · ' + photos(m.count)];
  }
  const who = m.person.name || (m.person.me ? t('me') : '');
  return [t(m.person.me && !m.person.name ? 'mem_you_years' : 'mem_person_years', { name: who }), `${m.span[0]} – ${m.span[1]} · ` + photos(m.count)];
}

/** The title of the photos of a memory opened from its address (#/memory/…): what the library shows on top. */
export function memTitle(from, to, place) {
  if (place) { const a = monthLabel(from.slice(0, 7)), b = monthLabel(to.slice(0, 7)); return `${place} · ${a === b ? a : a + ' – ' + b}`; }
  return from === to ? longDate(from) : `${longDate(from)} – ${longDate(to)}`;
}

const KIND_ICON = { day: 'calendar', trip: 'map', person: 'smile' };

/** A memory as a card: up to 4 photos together, its title on them. */
function card(m) {
  const [title, sub] = memText(m), cv = m.covers || [];
  return h('a.mcard', { href: memHref(m), title: `${title} · ${sub}` },
    h('div.mmos.n' + Math.min(4, Math.max(1, cv.length)), cv.slice(0, 4).map((x) => { const im = h('img', { alt: '' }); thumbFor(x).then((u) => { im.src = u; }, () => im.classList.add('noimg')); return im; })),
    h('span.mkind', icon(KIND_ICON[m.kind] || 'heart')), h('div.mtext', h('b', title), h('small', sub)));
}

let cache = null; // {day, list}: asked once a day while the app is open (photos added meanwhile: «Look again»)
async function load(force = false) {
  const day = localDay();
  if (!force && cache?.day === day) return cache.r;
  const r = await api('photos.memories', undefined, { today: day });
  cache = { day, r };
  return r;
}
export const forgetMemories = () => { cache = null; };

/** The row of memories on top of the photos (none when off, or when there are none): this day first, then the others. */
/** after: a promise to wait for before asking (the first page of photos goes first) */
export function memoriesStrip(after = Promise.resolve()) {
  const box = h('section.mstrip', { hidden: true, 'aria-label': t('memories') });
  if (prefs().memories === false || prefs().memoriesHome === false) return box; // off, or only in their own page
  after.catch(() => {}).then(load).then((r) => {
    if (!r.on || !r.memories.length) return;
    put(box, h('div.mshead', h('h3', icon('heart'), t('memories')), h('a.mall', { href: '#/memories' }, t('see_all'))), h('div.mrow', r.memories.slice(0, 8).map(card)));
    box.hidden = false;
  }).catch(() => {});
  return box;
}

/** The page of the memories, by kind. */
export async function memoriesPage(root) {
  const head = h('div.dhead'), box = h('div.mbox');
  frame(root, 'memories', h('main.hmain.dmain', head, box), { cls: 'photos' });
  document.title = t('memories') + ' – SavPhotos';
  commands([t('memories'), [['refresh', t('refresh'), () => draw(true)]]]);
  put(head, h('h1', t('memories')), h('span.grow'), btn(h('span.lbl', t('refresh')), { size: 'sm', appearance: 'ghost', icon: 'refresh', label: t('refresh'), onclick: () => draw(true) }));
  async function draw(force) {
    put(box, h('div.mgrid', Array.from({ length: 6 }, () => h('div.mcard', h('sav-skeleton', { style: 'width:100%;aspect-ratio:4/3;border-radius:14px' })))));
    let r;
    try { r = await load(force); } catch (e) { put(box, h('div.dempty', empty('cloud-off', errText(e)))); return; }
    if (!r.on) { put(box, h('div.dempty', empty('heart', t('mem_off'), t('mem_off_t'), btn(t('open_settings'), { icon: 'settings', href: '#/settings/photos' })))); return; }
    if (!r.memories.length) { put(box, h('div.dempty', empty('heart', t('mem_none'), t('mem_none_t')))); return; }
    const sec = (kind, label) => { const l = r.memories.filter((m) => m.kind === kind); return l.length ? h('section', h('h3.dayh', h('span', label)), h('div.mgrid', l.map(card))) : null; };
    put(box, sec('day', t('mem_day')), sec('trip', t('mem_trips')), sec('person', t('mem_people')));
  }
  await draw(false);
}
