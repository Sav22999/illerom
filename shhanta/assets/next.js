/**
 * What comes next in a group for who is looking at it, and how the installed app says it: the card at the top of my groups with
 * the first thing to do, the cards of the groups, the three steps of a group (invitations, draw, surprise).
 */
import { h, put, icon, badge, face, money, people, daysTo, primary } from './ui.js';
import { t } from './i18n.js';
import { S, api } from './store.js';

const MIN = 3; // as MIN_MEMBERS of the API
const OVER = 180; // days: a group drawn, closed or created before then is of another Christmas (as in lib/widget.php)

// ------------------------------------------------------------------ the parcels already opened

/** Only that a parcel was opened here, and of which draw: never the name. A new draw is a new parcel. */
const KEY = 'shhanta-opened';
const parcels = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const opened = (g) => parcels()[`${S.user.id}-${g.id}`] === g.drawnAt;
export const setOpened = (g) => localStorage.setItem(KEY, JSON.stringify({ ...parcels(), [`${S.user.id}-${g.id}`]: g.drawnAt }));

// ------------------------------------------------------------------ where a group is

/**
 * find: there is a name to discover · done: discovered · drawn: drawn, for an organiser who does not take part
 * wait: a participant waits for the draw · invite: too few people · late: too few, and nobody else can join
 * open: enough people, and still time to join · draw: enough people, nothing else to wait for
 */
export function stage(g) {
  if (g.drawnAt) return !g.isMember ? 'drawn' : opened(g) ? 'done' : 'find';
  if (!g.isOwner) return 'wait';
  if (g.count < MIN) return g.closed ? 'late' : 'invite';
  return g.closesAt && !g.closed ? 'open' : 'draw';
}
export const past = (g) => daysTo(g.drawnAt || g.closesAt || g.created) < -OVER;

const few = (g, key) => (MIN - g.count === 1 ? t(key + '1') : t(key, { n: MIN - g.count }));
const closes = (g) => { const n = daysTo(g.closesAt); return n < 2 ? t('closes_' + Math.max(0, n)) : t('closes_n', { n }); };
/** [title, text]: the same words at the top of my groups and in the group. */
export const words = (g, s = stage(g)) => ({
  find: [t('find_title'), t('find_text')],
  done: [t('shh'), t('done_text')],
  drawn: [t('not_in_draw'), t('not_in_draw_text')],
  wait: [t('wait_title'), t('wait_text_app')],
  invite: [few(g, 'invite_few'), t('invite_few_text')],
  late: [t('late_title'), t('late_text')],
  open: [t('open_title'), t('open_text')],
  draw: [t('draw_ready'), t('draw_text_app')],
}[s]);

const tag = (g, s) => badge(...({
  find: [t('to_find'), 'danger'], done: [t('found'), 'success'], drawn: [t('st_drawn'), 'success'], late: [t('late'), 'warning'],
  wait: [g.closesAt && !g.closed ? closes(g) : t('waiting'), 'neutral'], invite: [few(g, 'few'), 'warning'], open: [closes(g), 'primary'], draw: [t('can_draw'), 'primary'],
}[s]));

/** The three steps of a group; without words it is a line at the bottom of its card. */
export function path(g, s = stage(g), plain = false) {
  const at = { find: 2, done: 3, drawn: 3, draw: 1, wait: g.closed ? 1 : 0 }[s] ?? 0;
  return h('ol.path', plain ? { class: 'plain', 'aria-hidden': 'true' } : { 'aria-label': t('steps') }, ['users', 'sparkles', 'gift'].map((ic, i) =>
    h('li', { class: i < at ? 'done' : i === at ? 'now' : null, 'aria-current': i === at ? 'step' : null }, plain ? null : [h('span.path-i', icon(i < at ? 'check' : ic)), h('span', t('path' + (i + 1)))])));
}

// ------------------------------------------------------------------ the faces of a group

const crowd = new Map(); // the people of the groups already asked for: the list of my groups only has how many they are
export const meet = (g) => { crowd.set(g.id, { n: g.count, people: g.people }); };
/** The first faces of a group, and how many more. */
export function faces(g, { max = 5, size = 28 } = {}) {
  const box = h('span.faces', { style: `--face:${size}px` });
  const show = (list) => put(box, list.slice(0, max).map((p) => (p ? face(p.name, size) : h('sav-skeleton', { shape: 'circle' }))), g.count > max ? h('span.more', '+' + (g.count - max)) : null);
  const known = g.people || (crowd.get(g.id)?.n === g.count && crowd.get(g.id).people);
  show(known || Array(Math.min(g.count, max)).fill(null));
  if (!known && g.count) api('group', null, { id: g.id }).then(({ group }) => { meet(group); show(group.people); }, () => put(box)); // decoration: without it the card is still right
  return box;
}

// ------------------------------------------------------------------ my groups

/** What to do first: a parcel to open, then what only the organiser can do. go(g, what) opens the group and does it. */
const FIRST = ['find', 'late', 'draw', 'invite', 'open'];
const DOES = { find: ['open_parcel', 'gift', 'parcel'], late: ['move_deadline', 'calendar', 'edit'], draw: ['draw', 'sparkles', 'draw'], invite: ['invite_title', 'send', 'code'], open: ['invite_title', 'send', 'code'] };
export function first(groups, go) {
  const g = groups.filter((x) => FIRST.includes(stage(x))).sort((a, b) => FIRST.indexOf(stage(a)) - FIRST.indexOf(stage(b)))[0];
  if (!g) return h('p.calm', icon('check-circle'), t('all_good'));
  const s = stage(g), [title, text] = words(g, s), [label, ic, what] = DOES[s];
  return h('section.first', { class: s === 'find' ? 'wrapped' : null }, h('div.first-t', h('span.first-g', g.name), h('h2', title), h('p', s === 'find' ? text : people(g.count) + (s === 'open' ? ' · ' + closes(g) : ''))),
    h('img', { src: 'icons/favicon.svg', width: 84, height: 84, alt: '' }), primary(t(label), { icon: ic, block: true, onclick: () => { go(g, what); } }));
}

const by = (g) => (g.isOwner ? t('you_organise') : g.owner ? t('by', { owner: g.owner }) : `${t('organiser')}: ${t('gone')}`);
export const each = (g) => (g.budget === null ? null : t('each', { v: money(g.budget) }));
const PAPER = [['#c4201f', '#ffd66b'], ['#0f7a50', '#fff3d6'], ['#e3a81c', '#a81b1a'], ['#1f5f8b', '#e8f3fb'], ['#7a2048', '#ffd66b'], ['#4c7f2c', '#c4201f']]; // paper and ribbon
const parcel = (g) => { const [p, r] = PAPER[g.id % PAPER.length]; return h('span.parcel-i', { style: `--paper:${p};--ribbon:${r}`, 'aria-hidden': 'true' }); };
const SHOWN = 8; // the faces of the first groups only: each of them is a question to the API
export function card(g, i = 0) {
  const s = stage(g);
  return h('a.gcard', { href: '#/g/' + g.id }, h('sav-card', { interactive: true },
    h('div.gc-a', parcel(g), h('div.gc-t', h('strong', g.name), h('span.muted.small', [by(g), each(g)].filter(Boolean).join(' · ')))),
    h('div.gc-b', i < SHOWN ? [faces(g), h('span.sr', people(g.count))] : h('span.muted.small', people(g.count)), tag(g, s)), path(g, s, true)));
}

/** In November and December: how long to Christmas. */
export function christmas(now = new Date()) {
  const n = daysTo(new Date(now.getFullYear(), 11, 25));
  return now.getMonth() < 10 || n < 0 ? null : h('span.xmas', n > 1 ? t('xmas_n', { n }) : t('xmas_' + n));
}
