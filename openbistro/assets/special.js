/** The special openings and closings of a venue: a holiday, a feast day, one more evening. Saved one by one, in the page of the opening hours. */
import { h, put, btn, primary, iconBtn, ask, dialog, toast, field, item, tile, title, go, loc } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';

const long = (day, o = {}) => new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'long', timeZone: 'UTC', ...o }).format(new Date(day));
/** "Thursday 24 December 2026", "24–26 December 2026" or "30 December 2026 – 1 January 2027". */
export const days = ({ from: a, to: b }) => (a === b ? long(a, { weekday: 'long', year: 'numeric' })
  : `${a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))}–` : `${long(a, a.slice(0, 4) === b.slice(0, 4) ? {} : { year: 'numeric' })} – `}${long(b, { year: 'numeric' })}`);
const capital = (s) => s[0].toLocaleUpperCase(loc()) + s.slice(1);
export const spansText = (hours) => hours.map(([a, b]) => `${a}–${b}`).join(', ');

/** What a day says about its hours: closed, or open at other times. null when it is a day like the others. */
export const dayNote = (d) => (d.special ? [d.special.hours.length ? t('special_hours', { hours: spansText(d.special.hours) }) : t('special_shut_day'), d.special.note].filter(Boolean).join(' · ') : d.shut ? t('usually_shut') : null);

/** After a change of the hours: who had already booked outside the new ones is not told by itself. outside: their days. */
export function warnOutside(v, outside) {
  dialog({ title: t(outside.length === 1 ? 'outside_one' : 'outside_n', { n: outside.length }), width: '26rem', body: h('div.stack', h('p', t('outside_t')), h('p', h('strong', [...new Set(outside)].slice(0, 6).map((x) => long(x)).join(', ')))),
    actions: [{ label: t('close') }, v.can.includes('bookings') ? { label: t('outside_see'), primary: true, run: () => { go(`${v.base}/bookings/${outside[0]}`); } } : null].filter(Boolean) });
}

/** The card with the list. list: those of the venue, as the API gives them. */
export function specialCard(v, list) {
  const box = h('div.stack.tight');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: v.timezone }).format(new Date());

  function edit(s, open) {
    const spans = (s?.hours.length ? s.hours : [['19:00', '23:00']]).map((x) => [...x]);
    const day = (label, value, o) => h('sav-date-picker', { label, value, min: today, format: 'medium', 'sheet-on-mobile': true, ...o });
    const from = day(t('special_from'), s?.from, { required: true, min: s && s.from < today ? s.from : today }), to = day(t('special_to'), s && s.to !== s.from ? s.to : '', { clearable: true, help: t('special_to_help') });
    from.addEventListener('change', () => { if (from.value) to.setAttribute('min', from.value); });
    const note = field(t('special_note'), s?.note, { maxlength: 80, placeholder: t(open ? 'special_note_ph_open' : 'special_note_ph'), help: t('special_note_help'), autocomplete: 'off' });
    const times = h('div.stack.tight');
    const time = (label, x, k) => { const f = h('sav-time-picker', { label, value: x[k], step: 15, 'sheet-on-mobile': true }); f.addEventListener('change', () => { x[k] = f.value; }); return f; };
    const draw = () => put(times, spans.map((x, n) => h('div.span', time(t('from'), x, 0), time(t('to'), x, 1), spans.length > 1 ? iconBtn('x', t('remove'), () => { spans.splice(n, 1); draw(); }) : null)),
      spans.length < 3 ? h('div.row', btn(t('add_hours'), { icon: 'plus', size: 'sm', appearance: 'ghost', onclick: () => { spans.push(['12:00', '15:00']); draw(); } })) : null);
    if (open) draw();
    const d = dialog({
      title: t(open ? 'special_open' : 'special_shut'), width: '30rem', body: h('div.stack', h('div.two', from, to), open ? times : null, note,
        s ? h('div.row', btn(t('special_remove'), { icon: 'trash', variant: 'danger', appearance: 'ghost', onclick: () => { d.hide(); ask(t('special_remove_q', { days: days(s) }), t('special_remove_t'), t('special_remove'), async () => { ({ special: list } = await api('special.delete', { venue: v.id, was: s.from })); drawList(); toast(t('saved')); }, { danger: true }); } })) : null),
      actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
        if (!from.value) throw { code: 'date_invalid' };
        const r = await api('special.save', { venue: v.id, was: s?.from, from: String(from.value), to: String(to.value || from.value), closed: !open, hours: open ? spans : [], note: note.value });
        list = r.special;
        drawList();
        toast(t('saved'));
        if (r.outside.length) warnOutside(v, r.outside);
      } }],
    });
  }

  function drawList() {
    put(box, list.length ? h('sav-list', { appearance: 'card' }, list.map((s) => item(capital(days(s)), { button: true, onclick: () => edit(s, s.hours.length > 0), prefix: tile(s.hours.length ? 'door-open' : 'moon', s.hours.length ? 3 : 1), description: [s.hours.length ? spansText(s.hours) : t('closed_day'), s.note].filter(Boolean).join(' · ') }))) : h('p.muted', t('special_none')));
  }
  drawList();
  return h('sav-card', h('div.stack', title(t('special_title'), 2, { subtitle: t('special_help') }), box,
    h('div.row.wrap', btn(t('special_add_shut'), { icon: 'moon', onclick: () => { edit(null, false); } }), btn(t('special_add_open'), { icon: 'door-open', onclick: () => { edit(null, true); } }))));
}
