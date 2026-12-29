/** The groups: my groups, one group (invitation, people, draw, the secret name), creating, joining. */
import { h, put, icon, btn, primary, dialog, ask, empty, toast, go, face, day, money, people, daysTo, field, title, item, badge, INSTALLED } from './ui.js';
import { t } from './i18n.js';
import { scratch } from './scratch.js';
import { S, api, invite, readCode, inviteLink } from './store.js';
import { layer } from './nav.js';
import { stage, words, path, faces, meet, card, each, first, past, christmas, setOpened } from './next.js';
import { surprise } from './surprise.js';
import { route, watch, frame } from './app.js';

export const state = (g) => badge(t(g.drawnAt ? 'st_drawn' : g.closed ? 'st_closed' : 'st_open'), g.drawnAt ? 'success' : g.closed ? 'warning' : 'primary');
const fact = (ic, label, value) => item(value, { description: label, prefix: icon(ic) });
/** Installed there are bars around the page: the state takes the place of how many they are, already in the title of their tab. */
export const facts = (g) => h('sav-grid.facts', { min: '9rem', gap: '.5rem 1rem' },
  INSTALLED ? item(state(g), { prefix: icon('users'), description: people(g.count) }) : fact('users', t('people'), people(g.count)),
  fact('coins', t('budget'), g.budget === null ? t('no_budget') : money(g.budget)),
  g.drawnAt ? fact('calendar', t('drawn_on'), day(g.drawnAt)) : fact('calendar', t('deadline'), g.closesAt ? day(g.closesAt) : t('no_deadline')),
  fact('user', t('organiser'), g.owner || t('gone')));

// ------------------------------------------------------------------ my groups

/** Redraws the page with fresh data only when it changed; check() of app.js calls it while the page is open. */
const keepFresh = (load, draw, first) => {
  let last = JSON.stringify(first);
  watch(async (still) => {
    const d = await load();
    const now = JSON.stringify(d);
    if (!still() || now === last) return;
    const before = JSON.parse(last);
    last = now;
    draw(d, before);
  });
};

export async function home(root) {
  seen.id = '';
  const { groups } = await api('groups');
  homeList(root, groups);
  keepFresh(async () => (await api('groups')).groups, (gs) => homeList(root, gs), groups);
}

/** Installed: the first thing to do, then a card for every group; the Christmases of other years are a short list at the end. */
function homeApp(root, groups, actions) {
  const old = groups.filter(past), now = groups.filter((g) => !past(g));
  root.bar.menu = christmas();
  if (!groups.length) {
    const step = (ic, k) => h('li', h('span.path-i', icon(ic)), h('div', h('strong', t(k)), h('p.muted.small', t(k + '_t'))));
    put(root, h('div.start', h('img', { src: 'icons/favicon.svg', width: 104, height: 104, alt: '' }), h('h2', t('no_groups')), h('ol.start-s', step('users', 'step1'), step('link', 'step2'), step('gift', 'step3'))), h('div.acts', actions));
  } else {
    put(root, now.length ? first(now, (g, what) => { todo = { id: g.id, what }; go('#/g/' + g.id); }) : null,
      now.length ? h('div.gcards', now.map(card)) : null,
      old.length ? h('section.stack', h('h2.sub', t('past')), h('sav-list', { appearance: 'card' }, old.map((g) => item(g.name, { href: '#/g/' + g.id, prefix: icon('gift'), description: `${day(g.drawnAt || g.closesAt || g.created)} · ${people(g.count)}` })))) : null,
      h('div.acts', actions));
  }
  if (root.isConnected) frame(root);
}

function homeList(root, groups) {
  const actions = [primary(t('new_group'), { icon: 'plus', onclick: () => { edit(); } }), btn(t('have_code'), { icon: 'key', onclick: () => { withCode(); } })];
  root.bar = { section: '#/', title: t('my_groups') };
  if (INSTALLED) { homeApp(root, groups, actions.reverse()); return; }
  put(root, groups.length ? [h('div.page-head', title(t('my_groups'), 1), h('div.row.wrap', actions)),
    h('sav-list', { appearance: 'card' }, groups.map((g) => item(g.name, { href: '#/g/' + g.id, prefix: icon('gift'), suffix: state(g),
      description: [g.isOwner ? t('you_organise') : `${t('organiser')}: ${g.owner || t('gone')}`, people(g.count), g.budget === null ? null : money(g.budget)].filter(Boolean).join(' · ') })))]
    : empty('gift', t('no_groups'), t('no_groups_text'), h('div.row.wrap.center-row', actions)));
}

function withCode() {
  const code = field(t('code'), '', { help: t(INSTALLED ? 'join_help_app' : 'join_help'), autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go', maxlength: 200, autofocus: !!INSTALLED });
  dialog({ title: t('join_title'), body: code, actions: [{ label: t('cancel') }, { label: t('go_on'), primary: true, run: async () => {
    const c = readCode(String(code.value || ''));
    await api('group.invite', null, { code: c });
    invite.set(c);
    route();
  } }] });
}

// ------------------------------------------------------------------ the invitation

/** The card of the invitation that opened the app, or of why it does not work. */
export async function inviteCard(actions = null) {
  let d = null;
  try { d = await api('group.invite', null, { code: invite.get() }); } catch (e) { if (e.code !== 'invite_invalid') throw e; }
  const no = () => { answered(); invite.set(''); route(); };
  if (!d) return h('sav-card.invite', h('div.stack', title(t('nf_title'), 1, { subtitle: t('inv_bad') }), h('div.row', btn(t('close'), { onclick: no }))));
  const g = d.group;
  const why = d.isMember ? null : g.drawnAt ? t('inv_drawn') : g.closed ? t('inv_closed') : null;
  return h('sav-card.invite', h('div.stack',
    title(g.name, 1, { eyebrow: t(d.isMember ? 'already_in' : 'invited'), subtitle: d.isMember ? null : g.owner ? t('invited_by', { owner: g.owner }) : t('invited_to') }),
    INSTALLED ? h('p.brief', [people(g.count), each(g), g.closesAt && !g.closed ? t('until_day', { day: day(g.closesAt) }) : null].filter(Boolean).join(' · ')) : facts(g),
    why ? h('sav-alert', { variant: 'warning' }, why) : null,
    h('div.row.wrap.answer', why ? btn(t('close'), { onclick: no }) : actions ? actions(d) : h('p.muted.invited-sign', t('invited_sign')))));
}

let answered = () => {};
export async function invited(root) {
  const no = () => { answered(); invite.set(''); route(); };
  const yes = (id) => { answered(); invite.set(''); go('#/g/' + id); };
  root.bar = { gate: true };
  answered();
  answered = layer(no); // a step back is "not now"
  put(root, h(INSTALLED ? 'div.enter' : 'div.narrow', INSTALLED ? h('div.intro', h('img.logo', { src: 'icons/favicon.svg', width: 88, height: 88, alt: '' })) : null, await inviteCard((d) => (d.isMember
    ? primary(t('open_group'), { onclick: () => yes(d.group.id) })
    : [primary(t('join'), { icon: 'check', onclick: async () => { const r = await api('group.join', { code: invite.get() }); toast(t('joined')); yes(r.id); } }), btn(t('not_now'), { appearance: 'ghost', onclick: no })]))));
}

// ------------------------------------------------------------------ creating and editing

const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const draft = {}; // a new group closed by mistake (a step back, a tap outside) is found again as it was written

function edit(g = null) {
  const name = field(t('group_name'), (g || draft).name, { maxlength: 60, placeholder: t('group_name_ph'), enterkeyhint: 'next', required: true });
  const budget = h('sav-input', { label: t('budget_label'), help: t('budget_help'), inputmode: 'decimal', enterkeyhint: 'done', maxlength: 9, value: (g || draft).budget ?? '' }, h('span', { slot: 'suffix' }, '€'));
  const quick = INSTALLED ? h('sav-chip-group', { 'aria-label': t('budget'), value: budget.getAttribute('value') }, [10, 15, 20, 30, 50].map((n) => h('sav-chip', { value: n }, money(n)))) : null;
  if (quick) {
    budget.removeAttribute('help');
    quick.addEventListener('change', () => { budget.value = quick.value; if (!g) draft.budget = quick.value; });
    budget.addEventListener('input', () => { quick.value = String(budget.value).trim(); });
  }
  const on = h('sav-switch', { checked: !!g?.closesAt }, t('use_deadline'));
  const last = h('sav-date-picker', { label: t('deadline_label'), min: localDay(new Date()), value: g?.closesAt ? localDay(new Date(g.closesAt)) : '', 'sheet-on-mobile': true });
  const hint = h('p.muted.small', t('deadline_help'));
  const show = () => { last.hidden = !on.checked; hint.hidden = on.checked; };
  on.addEventListener('change', show);
  show();
  const join = g ? null : h('sav-switch', { checked: true }, t('take_part'));
  if (!g) for (const [k, n] of [['name', name], ['budget', budget]]) n.addEventListener('input', () => { draft[k] = n.value; });
  const forget = () => { delete draft.name; delete draft.budget; };
  dialog({ title: t(g ? 'edit_group' : 'new_group'), body: h('div.stack', name, quick ? h('div.quick', budget, quick) : budget, on, last, hint, join ? h('div', join, h('p.muted.small', t('take_part_help'))) : null),
    actions: [{ label: t('cancel'), run: () => { if (!g) forget(); } }, { label: t(g ? 'save' : 'create'), primary: true, run: async () => {
      const raw = String(budget.value ?? '').trim().replace(',', '.');
      let closesAt = null;
      if (on.checked) {
        if (!last.value) throw Object.assign(new Error(), { code: 'closes_invalid' });
        const [y, m, d] = last.value.split('-').map(Number);
        closesAt = new Date(y, m - 1, d, 23, 59, 59).toISOString(); // until the end of that day, where the organiser is
      }
      const b = { name: name.value, budget: raw === '' ? null : raw, closesAt };
      if (g) { await api('group.save', { id: g.id, ...b }); toast(t('saved')); route(); } else { const r = await api('group.create', { ...b, join: !!join.checked }); forget(); if (INSTALLED) todo = { id: r.id, what: 'new' }; else toast(t('created')); go('#/g/' + r.id); }
    } }] });
}

// ------------------------------------------------------------------ one group

let todo = null; // {id, what}: what to do as soon as that group is on the screen (asked for in my groups, or what follows a draw)
const seen = { id: '', tab: 'group' }; // installed: the tab open in the group one is in, also after something was done in it

export async function group(root, id) {
  const { group: g } = await api('group', null, { id });
  if (seen.id !== id) { seen.id = id; seen.tab = 'group'; }
  const view = { shown: false }; // the secret name stays uncovered when the page is redrawn
  view.wide = INSTALLED ? matchMedia('(min-width: 700px)') : null;
  if (view.wide) view.wide.onchange = () => { if (root.isConnected) groupPage(root, view.now, view); };
  groupPage(root, g, view);
  if (INSTALLED) {
    meet(g);
    swipe(root, (tab) => root.querySelector('.two')?.show(tab));
    if (todo?.id === g.id) { const { what } = todo; root.ready = () => does(root, view, what); }
    todo = null;
  }
  keepFresh(async () => (await api('group', null, { id })).group, (now, before) => {
    if (!now.drawnAt !== !before.drawnAt) toast(t(now.drawnAt ? 'drawn_live' : 'undrawn_live'), now.drawnAt ? 'success' : 'warning');
    if (now.givesTo !== before.givesTo) view.shown = false;
    groupPage(root, now, view);
  }, g);
}

/** A finger across the page goes to the other tab. Not from the edges of the screen, where it is a step back. */
function swipe(root, to) {
  let from = null;
  root.addEventListener('touchstart', (e) => { const p = e.touches[0]; from = e.touches.length === 1 && p.clientX > 32 && p.clientX < innerWidth - 32 ? p : null; }, { passive: true });
  root.addEventListener('touchend', (e) => {
    const p = e.changedTouches[0], x = from ? p.clientX - from.clientX : 0;
    if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(p.clientY - from.clientY)) to(x < 0 ? 'people' : 'group');
  }, { passive: true });
}

/** What one can do in a group from a button at the bottom, from the card in my groups, or right after something else. */
function does(root, view, what) {
  const g = view.now;
  if (what === 'edit') edit(g);
  else if (what === 'draw') askDraw(g);
  else if (what === 'invite') send(g);
  else if (what === 'code') invitation(g);
  else if (what === 'new') invitation(g, true);
  else if (g.givesTo && (what === 'parcel' || what === 'fresh')) {
    surprise(g, { again: stage(g) === 'done', fresh: what === 'fresh', onOpen: () => setOpened(g), onClose: () => { if (root.isConnected) groupPage(root, view.now, view); } });
  }
}

/** The group installed: the step it is at and what comes next, a few facts; what one can do is at the bottom, under the thumb. */
function groupApp(root, g, view, { hint, list, joinMe }) {
  const s = stage(g), run = (what) => () => { does(root, view, what); };
  const wide = view.wide.matches;
  const [head, text] = words(g, s);
  const parcel = s === 'find' || s === 'done';
  const row = (ic, label, value, o = {}) => item(label, { prefix: icon(ic), suffix: h('span.val', value), ...o });
  const left = g.closesAt ? daysTo(g.closesAt) : 0;
  const main = h('div.stack',
    h('sav-card.now', path(g, s),
      parcel && g.givesTo ? h('button.wrapped.gift', { type: 'button', onclick: run('parcel') }, h('img', { src: 'icons/favicon.svg', width: 92, height: 92, alt: '' }), h('span', t(s === 'done' ? 'open_again' : 'open_parcel'))) : null,
      h('div.now-t', h('h2', parcel && !g.givesTo ? t('secret_title') : head), h('p.muted', parcel && !g.givesTo ? t('secret_none') : text)),
      wide || g.drawnAt || !g.count ? null : h('button.now-f', { type: 'button', 'aria-label': t('all_people'), onclick: () => root.querySelector('.two').show('people') }, faces(g, { max: 7, size: 34 }))),
    h('sav-list', { appearance: 'card' },
      g.code ? row('key', t('invite_code'), h('span.code-s', g.code), { button: true, onclick: () => { invitation(g); } }) : null,
      row('coins', t('budget'), g.budget === null ? t('none') : money(g.budget)),
      g.drawnAt ? row('calendar', t('drawn_on'), day(g.drawnAt))
        : row('calendar', t('deadline'), g.closesAt ? day(g.closesAt) : t('no_deadline'), g.closesAt ? { description: g.closed ? t('in_past') : left < 2 ? t('in_' + Math.max(0, left)) : t('in_n', { n: left }) } : {}),
      row('user', t('organiser'), g.owner || t('gone'))));
  const invites = (o) => btn(t(o.short ? 'invite' : 'invite_title'), { icon: 'send', onclick: run('invite'), ...o.as });
  const strong = { variant: 'primary', appearance: 'solid' };
  const acts = {
    invite: () => invites({ as: strong }),
    late: () => primary(t('move_deadline'), { icon: 'calendar', onclick: run('edit') }),
    open: () => [invites({ short: true }), primary(t('draw'), { icon: 'sparkles', onclick: run('draw') })],
    draw: () => [g.closed ? btn(t('move_deadline'), { icon: 'calendar', onclick: run('edit') }) : invites({ short: true }), primary(t('draw'), { icon: 'sparkles', onclick: run('draw') })],
  }[s]?.(); // the parcel of a drawn group is a button itself
  const bottom = acts ? h('div.acts', acts) : null;
  // on a phone the group and its people are two tabs, on a tablet they are side by side
  if (wide) put(root, h('div.cols', main, h('sav-card.people', title(`${t('people')} (${g.count})`, 2, hint), list, joinMe ? h('div.pact', joinMe) : null)), bottom);
  else {
    const pane = (name, label, ...kids) => h('sav-tab', { name, label, active: seen.tab === name }, ...kids);
    const tabs = h('sav-tabs.two', { label: g.name, appearance: 'segmented' }, pane('group', t('group'), main), pane('people', `${t('people')} (${g.count})`, h('div.stack', hint.subtitle ? h('p.muted.small', hint.subtitle) : null, list, joinMe)));
    tabs.addEventListener('sav-tab-show', (e) => { seen.tab = e.detail.name; });
    put(root, tabs, bottom);
  }
  if (root.isConnected) frame(root);
}

function groupPage(root, g, view) {
  view.now = g;
  document.title = g.name + ' · Shhanta';
  const open = !g.drawnAt;
  const act = (route_, body = {}) => api(route_, { id: g.id, ...body });

  const leave = () => ask(t('leave_q'), t('leave_text'), t('leave'), async () => { const r = await act('group.leave'); toast(t('left')); if (r.isOwner) route(); else go('#/'); }, { danger: true });
  const remove = () => ask(t('delete_group_q'), t(open ? 'delete_group_text' : 'delete_group_drawn'), t('delete_group'), async () => { await act('group.delete'); toast(t('group_deleted')); go('#/'); }, { danger: true });
  const undraw = () => dialog({ title: t('undraw_q'), width: '28rem', body: h('p', t('undraw_text')),
    actions: [{ label: t('keep_draw') }, { label: t('undraw'), danger: true, run: async () => { await act('group.undraw'); toast(t('undrawn')); route(); } }] });
  const kick = (p) => ask(t('remove_q', { name: p.name }), t('remove_text'), t('remove'), async () => { await act('group.kick', { user: p.id }); route(); }, { danger: true });
  const resend = (p) => ask(t('resend_q', { name: p.name }), t('resend_text', { name: p.name }), t('resend'), async () => { await act('group.remind', { user: p.id }); toast(t('resent', { name: p.name })); });
  const size = INSTALLED ? 'md' : 'sm';
  const tool = (p) => {
    if (p.id === S.user.id || !g.isOwner) return null;
    if (open) return h('sav-button', { appearance: 'ghost', size, square: true, icon: 'x', label: `${t('remove')} ${p.name}`, title: t('remove'), onclick: () => kick(p) });
    return h('sav-button', { appearance: 'ghost', size, square: true, icon: 'mail', label: t('resend_to', { name: p.name }), title: t('resend'), onclick: () => resend(p) });
  };

  const mayLeave = open && g.isMember;
  if (INSTALLED) {
    const act_ = (value, ic, label, danger) => h('sav-menu-item', { value, variant: danger ? 'danger' : null }, icon(ic, { slot: 'prefix' }), label);
    const does = { edit: () => edit(g), link: () => newLink(g), undraw, leave, remove };
    const menu = h('sav-dropdown', { placement: 'bottom-end', label: g.name, 'sheet-on-mobile': true },
      h('sav-button', { slot: 'trigger', appearance: 'ghost', square: true, icon: 'more-vertical', label: t('more') }),
      g.isOwner && open ? [act_('edit', 'edit', t('edit_group')), act_('link', 'refresh', t('new_link'))] : null,
      g.isOwner && !open ? act_('undraw', 'rotate-ccw', t('undraw')) : null,
      mayLeave ? act_('leave', 'log-out', t('leave')) : null,
      g.isOwner ? act_('remove', 'trash', t('delete_group'), true) : null);
    menu.addEventListener('sav-select', (e) => does[e.detail.value]());
    root.bar = { section: '#/', title: g.name, back: true, menu: g.isOwner || mayLeave ? menu : null };
  }

  const main = INSTALLED ? null : h('div.stack.big',
    open ? null : g.isMember ? secret(g, view) : h('sav-card', title(t('not_in_draw'), 2, { subtitle: t('not_in_draw_text') })),
    open && g.isOwner ? inviting(g) : null,
    open && g.isOwner ? drawing(g) : null,
    open && !g.isOwner ? h('sav-card', title(t('wait_title'), 2, { subtitle: t('wait_text') })) : null);
  const hint = !open && g.isOwner && g.people.some((p) => p.id !== S.user.id) ? { subtitle: t('resend_hint') } : {};
  const joinMe = open && !g.isMember ? btn(t('join_me'), { size, icon: 'user-plus', onclick: async () => { await api('group.join', { code: g.code }); toast(t('joined')); route(); } }) : null;
  const list = g.people.length ? h('sav-list', { appearance: INSTALLED && !view.wide.matches ? 'card' : null }, g.people.map((p) => item(p.id === S.user.id ? `${p.name} (${t('you')})` : p.name, { prefix: face(p.name), description: p.owner ? t('organiser') : null,
    suffix: tool(p) }))) : h('p.muted', t('nobody'));

  if (INSTALLED) { groupApp(root, g, view, { hint, list, joinMe }); return; }

  put(root,
    h('div.page-head', h('div.row.wrap', title(g.name, 1), state(g)),
      g.isOwner ? h('div.row.wrap', open ? btn(t('edit_group'), { icon: 'edit', size: 'sm', onclick: () => { edit(g); } })
        : btn(t('undraw'), { icon: 'rotate-ccw', size: 'sm', onclick: () => { undraw(); } }), btn(t('delete_group'), { icon: 'trash', size: 'sm', variant: 'danger', onclick: () => { remove(); } })) : null),
    facts(g),
    h('div.cols', main,
      h('sav-card.people', title(`${t('people')} (${g.count})`, 2, hint), list,
        open ? h('div.row.wrap.pact', mayLeave ? btn(t('leave'), { size, appearance: 'ghost', icon: 'log-out', onclick: () => { leave(); } }) : joinMe) : null)));
}

const newLink = (g) => ask(t('new_link') + '?', t('new_link_text'), t('new_link'), async () => { await api('group.code', { id: g.id }); toast(t('new_link_done')); route(); });

const share = (g, no = () => {}) => navigator.share({ title: 'Shhanta', text: t('share_text', { name: g.name }), url: inviteLink(g.code) }).catch((e) => { if (e?.name !== 'AbortError') no(); });
/** Installed, the invitation goes straight to the apps of the phone; the sheet with the code is one tap away, in the group. */
const send = (g) => { if (navigator.share) share(g, () => invitation(g)); else invitation(g); };

/** The code, large, to show or to say to who is there; the link for the others. */
function invitation(g, fresh = false) {
  const url = inviteLink(g.code);
  const until = g.closesAt ? t('until_day', { day: day(g.closesAt) }) : null;
  dialog({ title: t(fresh ? 'created_title' : 'invite_title'), body: h('div.stack', h('p.muted', t(fresh ? 'created_text' : 'invite_text_app')),
    h('div.ticket', h('span', g.name), h('strong', { 'data-select': true, 'aria-label': `${t('invite_code')}: ${g.code}` }, g.code), h('span.small', [each(g), until].filter(Boolean).join(' · '))),
    navigator.share ? h('sav-copy-button', { value: url }, t('copy_link')) : null),
  actions: [{ label: t(navigator.share ? 'send_invite' : 'copy_link'), primary: true, run: async () => {
    if (navigator.share) await share(g); else { await navigator.clipboard.writeText(url); toast(t('copied')); }
  } }] });
}

function inviting(g) {
  const url = inviteLink(g.code);
  return h('sav-card', h('div.stack', title(t('invite_title'), 2, { subtitle: t('invite_text') }),
    g.closed ? h('sav-alert', { variant: 'warning' }, t('invite_closed')) : null,
    h('sav-input', { label: t('link_label'), value: url, readonly: true, help: `${t('invite_code')}: ${g.code}` }),
    h('div.row.wrap', h('sav-copy-button', { value: url }, t('copy_link')),
      navigator.share ? primary(t('share'), { icon: 'share', onclick: () => share(g) }) : null,
      btn(t('new_link'), { icon: 'refresh', appearance: 'ghost', onclick: () => { newLink(g); } }))));
}

function drawing(g) {
  const missing = g.min - g.count;
  return h('sav-card', h('div.stack', title(t('draw_title'), 2, { subtitle: t('draw_text') }),
    missing > 0 ? h('sav-alert', { variant: 'info' }, t(missing === 1 ? 'draw_few1' : 'draw_few', { n: g.min, m: missing })) : null,
    h('div.row', primary(t('draw'), { icon: 'sparkles', disabled: missing > 0, onclick: () => { askDraw(g); } }))));
}
const askDraw = (g) => ask(t('draw_q'), t('draw_confirm', { n: g.count }), t('draw'), async () => {
  await api('group.draw', { id: g.id });
  if (INSTALLED && g.isMember) todo = { id: g.id, what: 'fresh' }; else toast(t('drawn'));
  route();
});

/** The name drawn, under a parcel to scratch off: somebody may be looking at the screen. */
function secret(g, view) {
  if (g.givesTo === null) return h('sav-card', title(t('secret_title'), 2, { subtitle: t('secret_none') }));
  const card = h('sav-card.secret');
  const name = () => h('div', { class: 'unwrapped', role: 'status' }, h('span', t('give_to')), h('strong.who', g.givesTo), g.budget === null ? null : h('span', `${t('budget')}: ${money(g.budget)}`));
  const hideBtn = () => btn(t('hide'), { icon: 'eye-off', block: true, size: 'lg', onclick: () => { cover(); } });
  function cover() {
    view.shown = false;
    let byButton = false;
    const head = title(t('secret_title'), 2, { size: 3, subtitle: t('scratch_hint') });
    const all = btn(t('reveal_all'), { icon: 'gift', block: true, size: 'lg', onclick: () => { byButton = true; parcel.open(); } });
    const parcel = scratch(name(), { label: t('scratch_label'), hint: t('scratch_here'), onOpen: () => {
      view.shown = true;
      head.setAttribute('subtitle', t('shh'));
      const hide = hideBtn();
      all.replaceWith(hide);
      if (byButton) hide.focus();
    } });
    parcel.slot = 'media';
    put(card, parcel, head, all);
  }
  /** Already scratched, and the page is drawn again (it updates by itself): the name stays in sight. */
  function reveal() {
    const n = name();
    n.slot = 'media';
    put(card, n, title(t('secret_title'), 2, { size: 3, subtitle: t('shh') }), hideBtn());
  }
  if (view.shown) reveal(); else cover();
  return card;
}
