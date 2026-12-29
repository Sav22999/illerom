/** The opening hours of a venue: one page for the week and the special days, and a card with what they are for the pages that need them. */
import { h, arrow, add, put, btn, primary, iconBtn, toast, title, toggle, go } from './ui.js';
import { t, getLang } from './i18n.js';
import { api } from './store.js';
import { writing } from './native.js';
import { specialCard, spansText, days as when, warnOutside } from './special.js';

/** Monday is 0. As inside a sentence ("martedì"), and as at its start. */
const dayIn = (n) => new Intl.DateTimeFormat(getLang(), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + n)));
const dayName = (n) => { const s = dayIn(n); return s[0].toUpperCase() + s.slice(1); };
const copy = (spans) => spans.map((x) => [...x]);
/** What a day starts from, before anybody writes: it is quicker to correct than to write. */
const USUAL = { bar: [['07:00', '20:00']], cafe: [['07:00', '20:00']], pub: [['18:00', '01:00']], other: [['09:00', '19:00']] };
const usual = (v) => USUAL[v.kind] || [['12:00', '15:00'], ['19:00', '23:00']];

/** One more time for a day, that does not clash with those it has; empty when it has to be thought about. */
const another = (d) => [...[['12:00', '15:00'], ['19:00', '23:00'], ['08:00', '11:00'], ['15:30', '18:30']].find(([a, b]) => d.every(([c, e]) => b <= c || (e > c && a >= e))) || ['', '']];

/** Is the venue ever open? Without hours nobody can book from the web. */
export const hasHours = (v) => v.hours.some((d) => d.length) || v.special.some((s) => s.hours.length);

/** [['Mon–Fri', '12:00–15:00, 19:00–23:00'], ['Sat–Sun', 'Closed']]: the days in a row with the same hours stay together. */
function weekRows(hours) {
  const rows = [];
  hours.forEach((d, n) => { const text = d.length ? spansText(d) : t('closed_day'), last = rows.at(-1); if (last?.text === text) last.to = n; else rows.push({ from: n, to: n, text }); });
  return rows.map((r) => [r.from === r.to ? dayName(r.from) : r.to - r.from === 6 ? t('every_day') : `${dayName(r.from)} – ${dayIn(r.to)}`, r.text]);
}

let from = null; // the page that sent here: one goes back there
/** The hours as they are, and the way to change them. why: what they are for on this page. */
export function hoursCard(v, why) {
  const set = hasHours(v), next = v.special[0];
  return h('sav-card', h('div.stack', title(t('hours'), 2, { subtitle: why }),
    set ? h('dl.open-hours', weekRows(v.hours).map(([a, b]) => h('div', h('dt', a), h('dd', b)))) : h('sav-alert', { variant: 'warning' }, t('hours_none')),
    next ? h('p.muted.small', t('hours_next', { days: when(next), what: [next.hours.length ? spansText(next.hours) : t('closed_day').toLocaleLowerCase(getLang()), next.note].filter(Boolean).join(' · ') })) : null,
    h('div.row', (set ? btn : primary)(t(set ? 'hours_change' : 'hours_set'), { icon: 'door-open', onclick: () => { toHours(v); } }))));
}
export const toHours = (v) => { from = location.hash; go(v.base + '/hours'); };

/** Seven days, each with its switch and up to three stretches. */
function weekEditor(v) {
  const week = v.hours.map(copy), kept = v.hours.map(copy); // kept: a day closed by mistake comes back as it was
  const rows = week.map((_, n) => ({ on: toggle(dayName(n), week[n].length), body: h('div.stack.tight'), wrong: h('sav-alert', { variant: 'danger', hidden: true }) }));
  const time = (n, label, s, k) => { const f = h('sav-time-picker', { label, value: s[k], step: 15, 'sheet-on-mobile': true }); f.addEventListener('change', () => { s[k] = String(f.value || ''); rows[n].wrong.hidden = true; }); return f; };
  const draw = () => {
    const first = week.findIndex((d) => d.length);
    week.forEach((d, n) => {
      const r = rows[n];
      r.on.checked = d.length > 0;
      put(r.body, d.length ? d.map((s, k) => h('div.span', time(n, t('from'), s, 0), time(n, t('to'), s, 1), d.length > 1 ? iconBtn('x', t('remove'), () => { d.splice(k, 1); draw(); }) : null)) : h('span.muted.shut', t('closed_day')),
        d.length ? h('div.row.wrap', d.length < 3 ? btn(t('add_hours'), { icon: 'plus', size: 'sm', appearance: 'ghost', onclick: () => { d.push(another(d)); draw(); } }) : null,
          n === first ? btn(t('copy_all'), { icon: 'copy', size: 'sm', appearance: 'ghost', onclick: () => { week.forEach((_, k) => { week[k] = copy(d); }); draw(); toast(t('copied_all', { day: dayIn(n) })); } }) : null) : null, r.wrong);
    });
  };
  rows.forEach((r, n) => r.on.addEventListener('change', () => {
    if (r.on.checked) week[n] = copy(kept[n].length ? kept[n] : week.slice(0, n).findLast((d) => d.length) || week.find((d) => d.length) || usual(v));
    else { kept[n] = week[n]; week[n] = []; }
    r.wrong.hidden = true;
    draw();
  }));
  draw();
  /** The days as they are, or null when one is wrong: it says which. */
  const read = () => {
    let bad = null;
    week.forEach((d, n) => {
      const s = copy(d).sort(([a], [b]) => (a < b ? -1 : 1)), late = s.findIndex(([a, b]) => b < a);
      const why = s.some(([a, b]) => !a || !b) ? 'hours_empty' : s.some(([a, b]) => a === b) ? 'hours_same' : s.some(([a], k) => k && a < s[k - 1][1]) || (late >= 0 && late < s.length - 1) ? 'hours_overlap' : null;
      rows[n].wrong.hidden = !why;
      if (why) { rows[n].wrong.textContent = t(why); bad ??= rows[n].wrong; }
    });
    bad?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return bad ? null : week;
  };
  return { box: h('div.hours', rows.map((r) => h('div.day', r.on, r.body))), read };
}

export function hoursPage(box, v) {
  if (!v.can.includes('venue.edit') || v.status !== 'active') throw { code: 'not_found' };
  const to = from, week = weekEditor(v);
  from = null;
  const back = to ? () => go(to) : null;
  add(box, h('div.form.stack.big', h('div.row.tt', back ? arrow(back) : null, title(t('hours'), 1, { subtitle: t('hours_t'), class: 'say' })),
    h('sav-card', h('div.stack', title(t('hours_week'), 2, { subtitle: t('hours_help') }), week.box)),
    specialCard(v, v.special),
    h('div.row.end.bar', back ? btn(t('cancel'), { size: 'lg', onclick: back }) : null, primary(t('save'), { size: 'lg', onclick: async () => {
      const hours = week.read();
      if (!hours) return;
      const d = await api('hours.save', { venue: v.id, hours });
      writing(false);
      toast(t('hours_saved'));
      if (d.outside.length) warnOutside(v, d.outside); else back?.(); // who had already booked is told by the staff
    } }))));
}
