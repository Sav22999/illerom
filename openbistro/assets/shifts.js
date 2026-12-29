/** The shifts of the staff: by week, person by person, and by month. Who plans them writes and publishes; the others read what is published. */
import { h, act, add, put, icon, btn, primary, iconBtn, ask, dialog, toast, field, item, badge, empty, tile, title, select, stepper, watch, face, job, role, memberTile, position, loc, fail, ROLES, tabs, oneOf } from './ui.js';
import { t } from './i18n.js';
import { api } from './store.js';
import { installed, slim, swipe } from './native.js';

const DAY = 86400000;
const shift = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const weekday = (day) => (new Date(day).getUTCDay() + 6) % 7; // 0: Monday
const monday = (day) => shift(day, -weekday(day));
const show = (day, o) => new Intl.DateTimeFormat(loc(), { timeZone: 'UTC', ...o }).format(new Date(day));
const capital = (x) => x[0].toLocaleUpperCase(loc()) + x.slice(1);
const range = (a, b, month = 'long') => new Intl.DateTimeFormat(loc(), { day: 'numeric', month, year: 'numeric', timeZone: 'UTC' }).formatRange(new Date(a), new Date(b)).replace(/\b0(\d)\b/g, '$1'); // “04–10 gennaio” is how some browsers write it
const hours = (m) => (m % 60 ? t('h_min', { h: Math.floor(m / 60), m: m % 60 }) : t('n_h', { n: m / 60 }));
const times = (x) => (x.kind === 'off' ? t('day_off') : `${x.starts}–${x.ends}`);
const narrow = matchMedia('(max-width: 760px)');
const kept = { view: 'week', day: '', who: null };

export async function page(box, v, sub, live) {
  const edit = v.can.includes('shifts.edit') && v.status !== 'suspended';
  const first = new Intl.DateTimeFormat('en-CA', { timeZone: v.timezone }).format(new Date());
  kept.day ||= first;
  kept.who ??= edit ? 'all' : 'mine';
  /** The days on the screen: a week, or the whole weeks of a month. */
  const span = () => { if (kept.view === 'week') return [monday(kept.day), shift(monday(kept.day), 6)]; const a = monday(kept.day.slice(0, 8) + '01'), next = shift(shift(kept.day.slice(0, 8) + '01', 32).slice(0, 8) + '01', -1); return [a, shift(monday(next), 6)]; };
  const load = (o = {}) => { const [from, to] = span(); return api('shifts', null, { venue: v.id, from, to, ...o }); };
  let d = await load();
  if (!live()) return;
  const head = h('div.page-head'), bar = h('div.day-bar'), tools = h('div.row.wrap'), out = h('div.stack.big'), paper = h('div.rota', { 'aria-hidden': 'true' });
  const again = async () => { d = await load(); draw(); };
  const move = (day) => { kept.day = day; return again(); };
  const person = (id) => d.staff.find((m) => m.id === id);
  /** Who somebody is during a shift: their figure, unless they work in another area that day. */
  const as = (x) => { const m = person(x.member); return m?.role === x.role ? m : { role: x.role }; };
  const color = (x) => (x.kind === 'work' && as(x).figure ? `--c:color-mix(in oklab, ${as(x).figure.color} 82%, var(--sav-color-text))` : null);
  const seen = () => d.shifts.filter((x) => kept.who === 'all' || (kept.who === 'mine' ? x.member === d.me : x.member === Number(kept.who)));
  const drafts = () => d.shifts.filter((x) => !x.published);

  function form(x = null, start = {}) {
    const [from] = span(), base = x?.day || start.day || (kept.view === 'week' ? from : kept.day), week = Array.from({ length: 7 }, (_, i) => shift(monday(base), i));
    const people = d.staff.filter((m) => m.active || m.id === x?.member);
    const who = select(t('person'), String(x?.member || start.member || ''), people.map((m) => [String(m.id), m.name, job(m)]), { required: true, placeholder: t('choose_person'), searchable: people.length > 8 });
    const days = x ? h('sav-date-picker', { label: t('day'), value: x.day, required: true, format: 'full', 'sheet-on-mobile': true })
      : h('sav-chip-group', { 'aria-label': t('days'), multiple: true, value: start.day || '' }, week.map((y) => h('sav-chip', { value: y, size: 'lg' }, show(y, { weekday: 'short', day: 'numeric' }))));
    const kind = oneOf(t('works_or_not'), x?.kind || 'work', [['work', t('works')], ['off', t('day_off')]]);
    const clock = (label, value) => h('sav-time-picker', { label, value, step: 15, required: true, 'sheet-on-mobile': true });
    const starts = clock(t('from'), x?.starts || '18:00'), ends = clock(t('to'), x?.ends || '23:30');
    const pause = select(t('pause'), String(x?.pause ?? 0), [...new Set([0, 15, 30, 45, 60, 90, 120, x?.pause || 0])].sort((a, b) => a - b).map((n) => [String(n), n ? t('n_min', { n }) : t('no_pause')]));
    const where = select(t('works_as'), x?.role || person(Number(who.value))?.role || 'waiter', Object.keys(ROLES).map((r) => [r, role(r)]));
    if (!x) who.addEventListener('change', () => { const m = person(Number(who.value)); if (m) where.value = m.role; });
    // the hours used most, to write them with a touch
    const count = new Map();
    for (const y of d.shifts) if (y.kind === 'work') { const k = `${y.starts}–${y.ends}`; count.set(k, [(count.get(k)?.[0] || 0) + 1, y]); }
    const usual = [...count.values()].sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, y]) => btn(times(y), { size: 'sm', onclick: () => { starts.value = y.starts; ends.value = y.ends; pause.value = String(y.pause); tell(); } }));
    const long = h('p.muted.small', { role: 'status' });
    const tell = () => { const m = (y) => Number(String(y).slice(0, 2)) * 60 + Number(String(y).slice(3)), a = m(starts.value), b = m(ends.value), n = (b <= a ? b + 1440 : b) - a - Number(pause.value); long.textContent = n > 0 ? t(b <= a ? 'long_night' : 'long', { time: hours(n) }) : ''; };
    for (const f of [starts, ends, pause]) for (const e of ['input', 'change']) f.addEventListener(e, () => requestAnimationFrame(tell));
    const note = field(t('note_staff'), x?.note, { maxlength: 120, placeholder: t('note_staff_ph'), help: t('note_staff_help'), autocomplete: 'off' });
    const work = h('div.stack', usual.length > 1 ? h('div.row.wrap', { role: 'group', 'aria-label': t('usual_hours') }, usual) : null, h('div.two', starts, ends), h('div.two', pause, where), long, note);
    const turn = () => { work.hidden = kind.value === 'off'; };
    kind.addEventListener('change', turn);
    turn();
    tell();
    const w = dialog({
      title: t(x ? 'shift_edit' : 'shift_new'), width: '34rem', body: h('div.stack', who, x ? days : h('div.stack.tight', h('strong.small', t('days')), days), kind, work,
        x ? h('div.row', btn(t('shift_delete'), { icon: 'trash', variant: 'danger', onclick: () => { w.hide(); ask(t('shift_delete_q'), `${person(x.member)?.name || ''}, ${show(x.day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${times(x)}`, t('shift_delete'), async () => { await api('shift.delete', { venue: v.id, id: x.id }); await again(); }, { danger: true }); } })) : null),
      actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
        const on = x ? [String(days.value)] : (Array.isArray(days.value) ? days.value : String(days.value || '').split(',')).filter(Boolean);
        if (!who.value) throw { code: 'person_missing' };
        if (!on.length) throw { code: 'days_missing' };
        await api('shift.save', { venue: v.id, id: x?.id, member: Number(who.value), days: on, kind: kind.value, starts: String(starts.value), ends: String(ends.value), pause: Number(pause.value), role: where.value, note: kind.value === 'off' ? '' : note.value });
        toast(t('saved'));
        again().catch(fail);
      } }],
    });
  }

  /** What one shift is, for who only reads. */
  function read(x) {
    const m = person(x.member);
    dialog({ title: m?.name || '', body: h('div.stack', h('p', h('strong', capital(show(x.day, { weekday: 'long', day: 'numeric', month: 'long' }))), h('br'), x.kind === 'off' ? t('day_off') : [times(x), hours(x.minutes), x.pause ? t('with_pause', { n: x.pause }) : null].filter(Boolean).join(' · ')), x.kind === 'off' ? null : h('p', position(as(x))), x.note ? h('sav-alert', x.note) : null), actions: [{ label: t('close') }] });
  }
  const open = (x) => { if (edit) form(x); else read(x); };
  const mark = (x, name = false) => h('button.sh.r-' + (x.kind === 'off' ? 'off' : x.role), { type: 'button', class: x.published ? '' : 'draft', style: color(x), onclick: () => open(x), 'aria-label': [person(x.member)?.name, show(x.day, { weekday: 'long', day: 'numeric' }), times(x), x.kind === 'off' ? null : position(as(x)), x.note, x.published ? null : t('draft')].filter(Boolean).join(', ') },
    name ? h('b', person(x.member)?.name) : null, h('span', x.kind === 'work' && !name && x.role !== person(x.member)?.role ? icon(ROLES[x.role]) : null, times(x)), x.note && !name ? h('small', x.note) : null);

  function publish() {
    const [from, to] = span(), n = drafts().length;
    ask(t('publish_q'), t(n === 1 ? 'publish_one' : 'publish_n', { n, range: range(from, to) }), t('publish'), async () => { await api('shift.publish', { venue: v.id, from, to }); toast(t('published')); await again(); });
  }
  function copy() {
    const from = monday(kept.day), n = stepper(t('copy_weeks'), 1, 1, 8);
    dialog({ title: t('copy_week'), width: '28rem', body: h('div.stack', h('p', t('copy_week_t', { range: range(from, shift(from, 6)) })), n), actions: [{ label: t('cancel') }, { label: t('copy_it'), primary: true, run: async () => {
      let made = 0;
      for (let k = 1; k <= Math.min(8, Math.max(1, Number(n.value) || 1)); k++) made += (await api('shift.copy', { venue: v.id, from, to: shift(from, 7 * k), days: 7 })).copied;
      toast(t(made === 1 ? 'copied_one' : 'copied_n', { n: made }), made ? 'success' : 'warning');
      if (made) await move(shift(from, 7)); else await again();
    } }] });
  }

  /** How many are at work, area by area. */
  const cover = (day) => { const on = d.shifts.filter((x) => x.day === day && x.kind === 'work'), n = {}; for (const x of on) (n[x.role] ||= new Set()).add(x.member); return Object.keys(ROLES).filter((r) => n[r]).map((r) => [r, n[r].size]); };
  const covers = (day) => h('span.cover', cover(day).map(([r, n]) => h('span', { title: role(r) }, icon(ROLES[r]), h('span.sr', role(r) + ': '), String(n))));
  const planned = (id) => d.shifts.filter((x) => x.member === id).reduce((s, x) => s + x.minutes, 0);
  const rows = () => { const list = seen(), all = kept.who === 'all'; return d.staff.filter((m) => (all ? m.active || list.some((x) => x.member === m.id) : list.some((x) => x.member === m.id) || String(m.id) === kept.who || (kept.who === 'mine' && m.id === d.me))); };

  function week() {
    const days = Array.from({ length: 7 }, (_, i) => shift(d.from, i)), list = seen(), people = rows();
    // installed on a phone, one day at a time: the others are one tap away, not one screen below
    const strip = installed && narrow.matches ? h('div.strip', { role: 'group', 'aria-label': t('days') }, days.map((day) => h('button', { type: 'button', class: day === d.today ? 'today' : '', 'aria-pressed': String(day === kept.day), 'aria-label': show(day, { weekday: 'long', day: 'numeric', month: 'long' }), onclick: () => { kept.day = day; draw(); } }, h('small', capital(show(day, { weekday: 'short' }))), h('b', show(day, { day: 'numeric' })), h('i', { class: list.some((x) => x.day === day) ? 'on' : '' })))) : null;
    if (narrow.matches) return [strip, ...days.filter((day) => !strip || day === kept.day).map((day) => {
      const on = list.filter((x) => x.day === day);
      return h('section.stack.tight', { id: 'd' + day }, h('div.row', title(capital(show(day, { weekday: 'long', day: 'numeric', month: 'long' })), 2), day === d.today ? badge(t('today'), 'primary') : null, edit && !strip ? iconBtn('plus', t('shift_on', { day: show(day, { weekday: 'long' }) }), () => { form(null, { day }); }, { appearance: 'outline' }) : null),
        kept.who === 'all' && on.length ? covers(day) : null, on.length ? h('sav-list', { appearance: 'card' }, on.map((x) => item(person(x.member)?.name || '', { button: true, onclick: () => open(x), prefix: x.kind === 'off' ? tile('coffee', 4) : memberTile(as(x)), description: [x.kind === 'off' ? null : position(as(x)), x.note].filter(Boolean).join(' · ') || null, suffix: [x.published ? null : badge(t('draft'), 'warning'), h('strong.nums', times(x))] })))
          : strip ? h('sav-card', empty('calendar-clock', t('nobody_on'), '')) : h('p.muted.small', t('nobody_on')));
    })];
    return h('div.scroll-x', h('table.week', h('thead', h('tr', h('th', t('person')), days.map((day) => h('th', { class: day === d.today ? 'today' : '' }, h('span', capital(show(day, { weekday: 'short' }))), ' ', h('b', show(day, { day: 'numeric' })))))),
      h('tbody', people.map((m) => h('tr', h('th', { scope: 'row' }, h('span.who', face(m.name, 34), h('span', h('b', m.name), h('small.muted', edit || m.id === d.me ? hours(planned(m.id)) : job(m))))), days.map((day) => {
        const on = list.filter((x) => x.member === m.id && x.day === day);
        return h('td', { class: day === d.today ? 'today' : '' }, on.map((x) => mark(x)), edit ? h('button.plus', { type: 'button', 'aria-label': `${t('shift_new')}: ${m.name}, ${show(day, { weekday: 'long', day: 'numeric' })}`, onclick: () => { form(null, { day, member: m.id }); } }, icon('plus')) : null);
      })))), kept.who === 'all' ? h('tfoot', h('tr', h('th', { scope: 'row' }, t('at_work')), days.map((day) => h('td', { class: day === d.today ? 'today' : '' }, covers(day))))) : null));
  }

  function month() {
    const list = seen(), days = [];
    for (let day = d.from; day <= d.to; day = shift(day, 1)) days.push(day);
    const toWeek = (day) => { kept.view = 'week'; move(day).then(() => { if (narrow.matches) document.getElementById('d' + day)?.scrollIntoView({ block: 'start' }); }).catch(fail); };
    return h('div.month', { role: 'list' }, days.slice(0, 7).map((day) => h('span.wd', { 'aria-hidden': 'true' }, capital(show(day, { weekday: 'short' })))), days.map((day) => {
      const on = list.filter((x) => x.day === day), out1 = day.slice(0, 7) !== kept.day.slice(0, 7), work = on.filter((x) => x.kind === 'work');
      const words = on.length ? on.map((x) => `${person(x.member)?.name} ${times(x)}`).join(', ') : t('nobody_on');
      return h('div', { role: 'listitem', class: [out1 ? 'out' : '', day === d.today ? 'today' : ''].join(' ') }, h('button', { type: 'button', 'aria-label': `${show(day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${words}`, onclick: () => toWeek(day) }, h('b', show(day, { day: 'numeric' })),
        kept.who === 'all' ? (narrow.matches ? (work.length ? h('span.n', String(new Set(work.map((x) => x.member)).size)) : null) : covers(day)) : on.map((x) => h('span.sh.r-' + (x.kind === 'off' ? 'off' : x.role), { class: x.published ? '' : 'draft', style: color(x) }, narrow.matches ? (x.kind === 'off' ? '–' : x.starts) : times(x)))));
    }));
  }

  /** The week on a sheet, to hang on the wall. */
  function drawPaper() {
    if (kept.view !== 'week') { put(paper); return; }
    const days = Array.from({ length: 7 }, (_, i) => shift(d.from, i));
    put(paper, h('h1', v.name), h('p', range(d.from, d.to)), h('table', h('thead', h('tr', h('th'), days.map((day) => h('th', capital(show(day, { weekday: 'short', day: 'numeric', month: 'short' })))))), h('tbody', rows().map((m) => h('tr', h('th', m.name), days.map((day) => h('td', seen().filter((x) => x.member === m.id && x.day === day).map((x) => h('div', times(x), x.note ? h('small', x.note) : null)))))))));
  }

  const small = (ic, label, run) => (installed ? act(label, { icon: ic, onclick: run }) : narrow.matches ? iconBtn(ic, label, run, { appearance: 'outline' }) : btn(label, { icon: ic, onclick: run }));
  const jump = (k) => move(kept.view === 'week' ? shift(kept.day, 7 * k) : k < 0 ? shift(kept.day.slice(0, 8) + '01', -1).slice(0, 8) + '01' : shift(kept.day.slice(0, 8) + '01', 32).slice(0, 8) + '01');
  function draw() {
    const [from, to] = span(), n = drafts().length, now = kept.view === 'week' ? monday(d.today) === from : d.today.slice(0, 7) === kept.day.slice(0, 7);
    put(head, h('div.row.grow.tt', title(t('shifts'), 1, { subtitle: capital(kept.view === 'week' ? range(from, to, slim() ? 'short' : 'long') : show(kept.day, { month: 'long', year: 'numeric' })) })), edit ? primary(t('shift_new'), { icon: 'plus', size: 'lg', class: 'fab', onclick: () => { form(null, installed && narrow.matches && kept.view === 'week' ? { day: kept.day } : {}); } }) : null);
    const pick = h('sav-date-picker', { 'aria-label': t('go_to_day'), value: kept.day, format: narrow.matches ? 'medium' : 'full', 'sheet-on-mobile': true });
    pick.addEventListener('change', () => { if (pick.value && pick.value !== kept.day) move(String(pick.value)).catch(fail); });
    put(bar, iconBtn('chevron-left', t(kept.view === 'week' ? 'week_before' : 'month_before'), () => jump(-1), { appearance: 'outline' }), pick, iconBtn('chevron-right', t(kept.view === 'week' ? 'week_after' : 'month_after'), () => jump(1), { appearance: 'outline' }), now ? null : btn(t('today'), { onclick: () => move(d.today) }));
    const views = tabs(t('view'), kept.view, [['week', t('week')], ['month', t('month')]], out, (x) => { kept.view = x; again().catch(fail); });
    const who = select(null, String(kept.who), [['all', t('everybody')], d.staff.some((m) => m.id === d.me) ? ['mine', t('only_mine')] : null, ...d.staff.filter((m) => m.id !== d.me).map((m) => [String(m.id), m.name, job(m)])].filter(Boolean), { 'aria-label': t('who'), class: 'who-pick' });
    who.addEventListener('change', () => { kept.who = who.value; draw(); });
    const acts = kept.view === 'week' ? [edit ? small('copy', t('copy_week'), copy) : null, small('printer', t('print'), () => { print(); })] : null;
    if (installed) add(head.firstChild, acts);
    put(tools, views, who, installed || !acts ? null : h('div.row', acts));
    const none = !seen().length;
    put(out, edit && n ? h('sav-alert', { variant: 'warning', heading: t(n === 1 ? 'one_draft' : 'n_drafts', { n }) }, h('div.row.wrap', h('span.grow', t('drafts_t')), primary(t('publish'), { icon: 'send', onclick: publish }))) : null,
      none && !edit ? h('sav-card', empty('calendar-clock', t('no_shifts'), t('no_shifts_t'))) : kept.view === 'week' ? week() : month());
    drawPaper();
  }
  add(box, head, installed ? h('div.tools', bar, tools) : [bar, tools], out, paper);
  draw();
  swipe(out, (dir) => (narrow.matches && kept.view === 'week' ? move(shift(kept.day, dir)) : jump(dir))); // on a phone a week is one day at a time
  const turned = () => { if (box.isConnected) draw(); else narrow.removeEventListener('change', turned); };
  narrow.addEventListener('change', turned);
  watch(box, async () => { const x = await load({ rev: d.rev }); if (x.same) return false; d = x; draw(); return true; }, 5000);
}
