/** The groups: my groups, one group (invitation, people, draw, the secret name), creating, joining. */
import { h, put, icon, btn, primary, dialog, ask, empty, toast, go, face, day, money, people, field, title, item, badge } from './ui.js';
import { t } from './i18n.js';
import { scratch } from './scratch.js';
import { S, api, invite, readCode, inviteLink } from './store.js';
import { route, watch } from './app.js';

export const state = (g) => badge(t(g.drawnAt ? 'st_drawn' : g.closed ? 'st_closed' : 'st_open'), g.drawnAt ? 'success' : g.closed ? 'warning' : 'primary');
const fact = (ic, label, value) => item(value, { description: label, prefix: icon(ic) });
export const facts = (g) => h('sav-grid.facts', { min: '9rem', gap: '.5rem 1rem' },
  fact('users', t('people'), people(g.count)),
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
  const { groups } = await api('groups');
  homeList(root, groups);
  keepFresh(async () => (await api('groups')).groups, (gs) => homeList(root, gs), groups);
}

function homeList(root, groups) {
  const actions = [primary(t('new_group'), { icon: 'plus', onclick: () => { edit(); } }), btn(t('have_code'), { icon: 'key', onclick: () => { withCode(); } })];
  put(root, groups.length ? [h('div.page-head', title(t('my_groups'), 1), h('div.row.wrap', actions)),
    h('sav-list', { appearance: 'card' }, groups.map((g) => item(g.name, { href: '#/g/' + g.id, prefix: icon('gift'), suffix: state(g),
      description: [g.isOwner ? t('you_organise') : `${t('organiser')}: ${g.owner || t('gone')}`, people(g.count), g.budget === null ? null : money(g.budget)].filter(Boolean).join(' · ') })))]
    : empty('gift', t('no_groups'), t('no_groups_text'), h('div.row.wrap.center-row', actions)));
}

function withCode() {
  const code = field(t('code'), '', { help: t('join_help'), autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false', maxlength: 200 });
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
  const no = () => { invite.set(''); route(); };
  if (!d) return h('sav-card.invite', h('div.stack', title(t('nf_title'), 1, { subtitle: t('inv_bad') }), h('div.row', btn(t('close'), { onclick: no }))));
  const g = d.group;
  const why = d.isMember ? null : g.drawnAt ? t('inv_drawn') : g.closed ? t('inv_closed') : null;
  return h('sav-card.invite', h('div.stack',
    title(g.name, 1, { eyebrow: t(d.isMember ? 'already_in' : 'invited'), subtitle: d.isMember ? null : g.owner ? t('invited_by', { owner: g.owner }) : t('invited_to') }),
    facts(g),
    why ? h('sav-alert', { variant: 'warning' }, why) : null,
    h('div.row.wrap', why ? btn(t('close'), { onclick: no }) : actions ? actions(d) : h('p.muted', t('invited_sign')))));
}

export async function invited(root) {
  const no = () => { invite.set(''); route(); };
  put(root, h('div.narrow', await inviteCard((d) => (d.isMember
    ? primary(t('open_group'), { onclick: () => { invite.set(''); go('#/g/' + d.group.id); } })
    : [primary(t('join'), { icon: 'check', onclick: async () => { const r = await api('group.join', { code: invite.get() }); invite.set(''); toast(t('joined')); go('#/g/' + r.id); } }), btn(t('not_now'), { appearance: 'ghost', onclick: no })]))));
}

// ------------------------------------------------------------------ creating and editing

const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function edit(g = null) {
  const name = field(t('group_name'), g?.name, { maxlength: 60, placeholder: t('group_name_ph'), required: true });
  const budget = h('sav-input', { label: t('budget_label'), help: t('budget_help'), inputmode: 'decimal', maxlength: 9, value: g?.budget ?? '' }, h('span', { slot: 'suffix' }, '€'));
  const on = h('sav-switch', { checked: !!g?.closesAt }, t('use_deadline'));
  const last = h('sav-date-picker', { label: t('deadline_label'), min: localDay(new Date()), value: g?.closesAt ? localDay(new Date(g.closesAt)) : '', 'sheet-on-mobile': true });
  const hint = h('p.muted.small', t('deadline_help'));
  const show = () => { last.hidden = !on.checked; hint.hidden = on.checked; };
  on.addEventListener('change', show);
  show();
  const join = g ? null : h('sav-switch', { checked: true }, t('take_part'));
  dialog({ title: t(g ? 'edit_group' : 'new_group'), body: h('div.stack', name, budget, on, last, hint, join ? h('div', join, h('p.muted.small', t('take_part_help'))) : null),
    actions: [{ label: t('cancel') }, { label: t(g ? 'save' : 'create'), primary: true, run: async () => {
      const raw = String(budget.value ?? '').trim().replace(',', '.');
      let closesAt = null;
      if (on.checked) {
        if (!last.value) throw Object.assign(new Error(), { code: 'closes_invalid' });
        const [y, m, d] = last.value.split('-').map(Number);
        closesAt = new Date(y, m - 1, d, 23, 59, 59).toISOString(); // until the end of that day, where the organiser is
      }
      const b = { name: name.value, budget: raw === '' ? null : raw, closesAt };
      if (g) { await api('group.save', { id: g.id, ...b }); toast(t('saved')); route(); } else { const r = await api('group.create', { ...b, join: !!join.checked }); toast(t('created')); go('#/g/' + r.id); }
    } }] });
}

// ------------------------------------------------------------------ one group

export async function group(root, id) {
  const { group: g } = await api('group', null, { id });
  const view = { shown: false }; // the secret name stays uncovered when the page is redrawn
  groupPage(root, g, view);
  keepFresh(async () => (await api('group', null, { id })).group, (now, before) => {
    if (!now.drawnAt !== !before.drawnAt) toast(t(now.drawnAt ? 'drawn_live' : 'undrawn_live'), now.drawnAt ? 'success' : 'warning');
    if (now.givesTo !== before.givesTo) view.shown = false;
    groupPage(root, now, view);
  }, g);
}

function groupPage(root, g, view) {
  document.title = g.name + ' · Shhanta';
  const open = !g.drawnAt;
  const act = (route_, body = {}) => api(route_, { id: g.id, ...body });

  const leave = () => ask(t('leave_q'), t('leave_text'), t('leave'), async () => { const r = await act('group.leave'); toast(t('left')); if (r.isOwner) route(); else go('#/'); }, { danger: true });
  const remove = () => ask(t('delete_group_q'), t(open ? 'delete_group_text' : 'delete_group_drawn'), t('delete_group'), async () => { await act('group.delete'); toast(t('group_deleted')); go('#/'); }, { danger: true });
  const undraw = () => dialog({ title: t('undraw_q'), width: '28rem', body: h('p', t('undraw_text')),
    actions: [{ label: t('keep_draw') }, { label: t('undraw'), danger: true, run: async () => { await act('group.undraw'); toast(t('undrawn')); route(); } }] });
  const kick = (p) => ask(t('remove_q', { name: p.name }), t('remove_text'), t('remove'), async () => { await act('group.kick', { user: p.id }); route(); }, { danger: true });
  const resend = (p) => ask(t('resend_q', { name: p.name }), t('resend_text', { name: p.name }), t('resend'), async () => { await act('group.remind', { user: p.id }); toast(t('resent', { name: p.name })); });
  const tool = (p) => {
    if (p.id === S.user.id || !g.isOwner) return null;
    if (open) return h('sav-button', { appearance: 'ghost', size: 'sm', square: true, icon: 'x', label: `${t('remove')} ${p.name}`, title: t('remove'), onclick: () => kick(p) });
    return h('sav-button', { appearance: 'ghost', size: 'sm', square: true, icon: 'mail', label: t('resend_to', { name: p.name }), title: t('resend'), onclick: () => resend(p) });
  };

  put(root,
    h('div.page-head', h('div.row.wrap', title(g.name, 1), state(g)),
      g.isOwner ? h('div.row.wrap', open ? btn(t('edit_group'), { icon: 'edit', size: 'sm', onclick: () => { edit(g); } })
        : btn(t('undraw'), { icon: 'rotate-ccw', size: 'sm', onclick: () => { undraw(); } }), btn(t('delete_group'), { icon: 'trash', size: 'sm', variant: 'danger', onclick: () => { remove(); } })) : null),
    facts(g),
    h('div.cols',
      h('div.stack.big',
        open ? null : g.isMember ? secret(g, view) : h('sav-card', title(t('not_in_draw'), 2, { subtitle: t('not_in_draw_text') })),
        open && g.isOwner ? inviting(g) : null,
        open && g.isOwner ? drawing(g) : null,
        open && !g.isOwner ? h('sav-card', title(t('wait_title'), 2, { subtitle: t('wait_text') })) : null),
      h('sav-card.people', title(`${t('people')} (${g.count})`, 2, !open && g.isOwner && g.people.some((p) => p.id !== S.user.id) ? { subtitle: t('resend_hint') } : {}),
        g.people.length ? h('sav-list', g.people.map((p) => item(p.id === S.user.id ? `${p.name} (${t('you')})` : p.name, { prefix: face(p.name), description: p.owner ? t('organiser') : null,
          suffix: tool(p) }))) : h('p.muted', t('nobody')),
        open ? h('div.row.wrap.pact', g.isMember ? btn(t('leave'), { size: 'sm', appearance: 'ghost', icon: 'log-out', onclick: () => { leave(); } })
          : btn(t('join_me'), { size: 'sm', icon: 'user-plus', onclick: async () => { await api('group.join', { code: g.code }); route(); } })) : null)));
}

function inviting(g) {
  const url = inviteLink(g.code);
  return h('sav-card', h('div.stack', title(t('invite_title'), 2, { subtitle: t('invite_text') }),
    g.closed ? h('sav-alert', { variant: 'warning' }, t('invite_closed')) : null,
    h('sav-input', { label: t('link_label'), value: url, readonly: true, help: `${t('invite_code')}: ${g.code}` }),
    h('div.row.wrap', h('sav-copy-button', { value: url }, t('copy_link')),
      navigator.share ? primary(t('share'), { icon: 'share', onclick: () => navigator.share({ title: 'Shhanta', text: t('share_text', { name: g.name }), url }).catch(() => {}) }) : null,
      btn(t('new_link'), { icon: 'refresh', appearance: 'ghost', onclick: () => { ask(t('new_link') + '?', t('new_link_text'), t('new_link'), async () => { await api('group.code', { id: g.id }); toast(t('new_link_done')); route(); }); } }))));
}

function drawing(g) {
  const missing = g.min - g.count;
  return h('sav-card', h('div.stack', title(t('draw_title'), 2, { subtitle: t('draw_text') }),
    missing > 0 ? h('sav-alert', { variant: 'info' }, t(missing === 1 ? 'draw_few1' : 'draw_few', { n: g.min, m: missing })) : null,
    h('div.row', primary(t('draw'), { icon: 'sparkles', disabled: missing > 0, onclick: () => {
      ask(t('draw_q'), t('draw_confirm', { n: g.count }), t('draw'), async () => { await api('group.draw', { id: g.id }); toast(t('drawn')); route(); });
    } }))));
}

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
