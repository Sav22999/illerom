/** The master administrator: who may open a venue, the requests to open one, every account, every venue. */
import { h, arrow, put, icon, oneOf, stepper, btn, ask, dialog, toast, empty, go, face, day, field, loading, fail, title, item, badge, tile, kind, role, KINDS } from './ui.js';
import { t } from './i18n.js';
import { S, api, take } from './store.js';
import { shell, route } from './app.js';
import { installed, up } from './native.js';

const TABS = { requests: 'inbox', users: 'user', venues: 'store', rules: 'settings' };
const RULES = ['all', 'ask', 'picked', 'none']; // the same as OPEN_RULES in lib/bootstrap.php

export async function area(root, tab, id) {
  tab = TABS[tab] ? tab : 'requests';
  document.title = t('admin') + ' · OpenBistro';
  if (tab === 'users' && id) return oneUser(root, id);
  const o = await api('admin.overview');
  if (S.waiting !== o.waiting) { S.waiting = o.waiting; shell(); }
  const list = h('div.stack', loading());
  const find = ['requests', 'rules'].includes(tab) ? null : h('sav-search', { label: t('ad_find_' + tab), live: true, 'no-filter': true });
  const rows = { requests: requestRow, users: userRow, venues: venueRow }[tab];
  let turn = 0;
  const load = async (page = 1) => {
    if (tab === 'rules') return rules(list, o, () => accounts.setAttribute('caption', t('ad_enabled_n', { n: o.enabled })));
    const mine = ++turn;
    const d = await api('admin.' + tab, null, { q: String(find?.value || '').trim(), page });
    if (mine !== turn) return;
    const pager = d.pages > 1 ? h('sav-pagination', { page: d.page, pages: d.pages, align: 'center' }) : null;
    pager?.addEventListener('change', (e) => load(e.detail.page).catch(fail));
    put(list, tab === 'requests' ? h('sav-list', { appearance: 'card' }, item(t('ad_rule_now', { rule: t('rule_' + o.rule) }), { href: '#/admin/rules', prefix: icon('settings') })) : null, d[tab].length ? h('sav-list', { appearance: 'card' }, d[tab].map(rows)) : h('sav-card', empty(tab === 'requests' ? 'inbox' : 'search', t(tab === 'requests' ? 'ad_no_requests' : 'ad_none'), '')), pager);
  };
  find?.addEventListener('sav-search', () => load().catch(fail));
  const tabs = h('sav-tabs.views.four', { appearance: 'segmented' }, Object.entries(TABS).map(([name, icon]) => h('sav-tab', { name, icon, label: t('ad_' + name) + (name === 'requests' && o.waiting ? ` (${o.waiting})` : ''), active: tab === name }, tab === name ? h('div.stack.pane', find, list) : null)));
  tabs.addEventListener('sav-tab-show', (e) => { if (e.detail.name !== tab) go('#/admin/' + e.detail.name); });
  const stat = (label, value, icon, caption) => h('sav-stat', { label, value, icon, caption });
  const accounts = stat(t('ad_users'), o.users, 'user', t('ad_enabled_n', { n: o.enabled }));
  put(root, h('div.tt', installed ? arrow(() => up('#/')) : null, title(t('admin'), 1)),
    h('sav-grid.stats', { columns: 4 }, accounts, stat(t('ad_venues'), o.venues, 'store', o.suspended ? t('ad_suspended_n', { n: o.suspended }) : null), stat(t('staff'), o.staff, 'users'), stat(t('devices'), o.devices, 'tablet')),
    o.mailWaiting ? h('sav-alert', { variant: 'warning' }, t('ad_mail', { n: o.mailWaiting })) : null, tabs);
  await load();
}

// ------------------------------------------------------------------ rules

/** Who may open a venue, and how many. $o: the overview, which knows the rules of now and how many requests wait; changed() when they are not the same any more. */
function rules(box, o, changed) {
  const rule = h('sav-radio-group', { label: t('ad_rule'), value: o.rule, appearance: 'cards', style: '--sav-choice-min:min(max(17rem,34%),100%)' }, RULES.map((r) => h('sav-radio', { value: r }, t('rule_' + r), h('span', { slot: 'description' }, t(`rule_${r}_t`)))));
  const left = h('div');
  const say = () => put(left, o.waiting && o.rule !== 'ask' ? h('sav-alert', { variant: 'warning' }, t(`ad_rule_${o.rule}_w`, { n: o.waiting }), h('div.row.top', btn(t('ad_see_requests'), { icon: 'inbox', href: '#/admin/requests' }))) : null);
  rule.addEventListener('change', async () => { try { await api('admin.rule.save', { rule: rule.value }); toast(t('saved')); Object.assign(o, await api('admin.overview')); say(); changed(); } catch (e) { rule.value = o.rule; fail(e); } });
  const most = limit(t('ad_most'), t('ad_most_t'), o.maxVenues, async (n) => { await api('admin.rule.save', { maxVenues: n }); o.maxVenues = n; });
  put(box, h('div.stack', h('sav-card', h('div.stack', rule, left, h('p.muted.small', t('ad_rule_note')))), h('sav-card', most)));
  say();
}

/** A number of venues, saved by save(n) a moment after the last touch, also when the page has changed meanwhile. */
function limit(label, help, now, save) {
  const f = stepper(label, now, 0, 1000, { help, style: 'max-width:30rem' });
  let later;
  f.addEventListener('change', () => { clearTimeout(later); later = setTimeout(async () => {
    if ((f.value ?? '') === '') f.value = now;
    const n = Number(f.value);
    if (!Number.isInteger(n) || n === now) return;
    try { await save(n); now = n; toast(t('saved')); } catch (e) { f.value = now; fail(e); }
  }, 600); });
  f.stop = () => clearTimeout(later);
  return f;
}

// ------------------------------------------------------------------ requests

const STATUS = { pending: 'warning', approved: 'success', rejected: 'neutral' };
const requestRow = (r) => item(r.venue, { button: true, prefix: tile(KINDS[r.kind], r.status === 'pending' ? 1 : 4), suffix: badge(t('req_' + r.status + (r.status === 'rejected' ? '_s' : '')), STATUS[r.status]), description: [r.name || r.email, kind(r.kind), r.city, day(r.created)].filter(Boolean).join(' · '), onclick: () => decide(r) });

function decide(r) {
  const note = h('sav-textarea', { label: t('ad_note'), maxlength: 300, rows: 2 });
  const run = (status) => async () => { await api('admin.request.decide', { id: r.id, status, note: note.value }); toast(t('ad_answered')); route(); };
  dialog({
    title: r.venue, body: h('div.stack', h('p', h('strong', r.name || ''), h('br'), r.email), h('p.muted', [kind(r.kind), r.city, day(r.created)].filter(Boolean).join(' · ')), r.message ? h('blockquote', r.message) : null, r.status === 'pending' ? note : h('p', badge(t('req_' + r.status + (r.status === 'rejected' ? '_s' : '')), STATUS[r.status]), ' ', day(r.decided))),
    actions: r.status === 'pending' ? [{ label: t('ad_reject'), danger: true, run: run('rejected') }, { label: t('ad_approve'), primary: true, run: run('approved') }] : [{ label: t('close') }],
  });
}

// ------------------------------------------------------------------ accounts

const nameOf = (u) => u.name || t('ad_noname');
const tags = (u) => [u.master ? badge(t('ad_admin'), 'primary') : u.opens === 'yes' ? badge(t('ad_enabled'), 'success') : u.opens === 'no' ? badge(t('ad_not_enabled'), 'neutral') : null, u.status === 'disabled' ? badge(t('ad_blocked'), 'danger') : null].filter(Boolean);
const userRow = (u) => item(nameOf(u), { href: '#/admin/users/' + u.id, prefix: face(u.name || u.email, 40), suffix: tags(u), description: `${u.email} · ${t('ad_in_venues', { n: u.venues })}` });

async function oneUser(root, id) {
  const { user: u, limit: all, venues, onlyOwnerOf } = await api('admin.user', null, { id });
  const reason = () => h('sav-textarea', { label: t('ad_reason'), maxlength: 300, rows: 2 });
  const save = (o) => api('admin.user.save', { id: u.id, ...o });
  const block = () => { const why = reason(); ask(t('ad_block_q', { name: nameOf(u) }), t('ad_block_text'), t('ad_block'), async () => { await save({ status: 'disabled', reason: why.value }); route(); }, { danger: true, body: why }); };
  const unblock = () => ask(t('ad_unblock_q', { name: nameOf(u) }), t('ad_unblock_text'), t('ad_unblock'), async () => { await save({ status: 'active' }); route(); });
  const remove = () => {
    if (onlyOwnerOf.length) { dialog({ title: t('ad_delete'), body: h('div.stack', h('p', t('ad_only_owner')), h('ul', onlyOwnerOf.map((v) => h('li', h('strong', v))))), actions: [{ label: t('close') }] }); return; }
    const why = reason();
    ask(t('ad_delete_q', { name: nameOf(u) }), t('ad_delete_text'), t('ad_delete'), async () => { await api('admin.user.delete', { id: u.id, reason: why.value }); toast(t('ad_deleted')); go('#/admin/users'); }, { danger: true, body: why });
  };
  const may = oneOf(t('ad_may_open'), u.opens, ['rule', 'yes', 'no'].map((x) => [x, t('ad_opens_' + x)]));
  may.addEventListener('change', async () => { try { await save({ opens: may.value }); u.opens = may.value; toast(t('saved')); } catch (e) { may.value = u.opens; fail(e); } });
  const opens = h('div.stack.tight', h('strong.small', { 'aria-hidden': 'true' }, t('ad_may_open')), may, h('p.muted.small', u.openRule === 'none' ? t('ad_opens_none') : t('ad_opens_t', { rule: t('rule_' + u.openRule) })));
  // as many venues as everybody, or a number of its own
  const which = oneOf(t('ad_limit'), u.ownLimit === null ? 'rule' : 'own', ['rule', 'own'].map((x) => [x, t('ad_limit_' + x)]));
  const own = h('div');
  let number;
  const show = () => { number?.stop(); number = u.ownLimit === null ? null : limit(t('ad_limit_n'), t('ad_limit_zero'), u.ownLimit, async (n) => { await save({ maxVenues: n }); u.ownLimit = n; }); put(own, number); own.hidden = !number; };
  which.addEventListener('change', async () => { number?.stop(); const n = which.value === 'own' ? all : null; try { await save({ maxVenues: n }); u.ownLimit = n; toast(t('saved')); } catch (e) { which.value = u.ownLimit === null ? 'rule' : 'own'; fail(e); } show(); });
  show();
  const owned = venues.filter((v) => v.role === 'owner').length;
  const most = h('div.stack.tight', h('strong.small', { 'aria-hidden': 'true' }, t('ad_limit')), which, h('p.muted.small', t('ad_opens_t', { rule: all || t('ad_no_limit') }), ' ', t('ad_owns_now', { n: owned })), own);
  const keys = h('sav-switch', { checked: u.canApi, help: t('ad_may_api_help') }, t('ad_may_api'));
  keys.addEventListener('change', async () => { try { await save({ canApi: keys.checked }); toast(t('saved')); } catch (e) { keys.checked = !keys.checked; fail(e); } });
  put(root, installed ? null : h('sav-breadcrumb', h('sav-breadcrumb-item', { href: '#/admin/users' }, t('ad_users')), h('sav-breadcrumb-item', { current: true }, nameOf(u))),
    h('div.row.wrap.tt', installed ? arrow('#/admin/users') : null, face(u.name || u.email, installed ? 40 : 56), title(nameOf(u), 1, { subtitle: u.email }), tags(u)),
    h('sav-card', h('div.stack', title(t('profile')), h('p.muted.small', t('member_since'), ' ', day(u.created), ' · ', t('ad_last'), ' ', day(u.lastLogin), u.googleLinked ? ' · Google' : '', u.savLinked ? ' · SavAccount' : ''), u.master ? null : [opens, most, keys],
      u.master ? h('p.muted', t('ad_master_text')) : h('div.row.wrap', u.status === 'active' ? btn(t('ad_block'), { icon: 'lock', onclick: () => { block(); } }) : btn(t('ad_unblock'), { icon: 'unlock', onclick: () => { unblock(); } }), btn(t('ad_delete'), { icon: 'trash', variant: 'danger', onclick: () => { remove(); } })))),
    h('sav-card', h('div.stack', title(t('ad_venues')), venues.length ? h('sav-list', venues.map((v) => item(v.name, { prefix: tile(KINDS[v.kind], 3), suffix: badge(role(v.role)), description: [kind(v.kind), v.city].filter(Boolean).join(' · ') }))) : h('p.muted', t('ad_no_venues')))));
}

// ------------------------------------------------------------------ venues

const venueRow = (v) => item(v.name, { button: true, prefix: tile(KINDS[v.kind], 3), suffix: v.status === 'suspended' ? badge(t('suspended'), 'danger') : null, description: [v.city, v.owners, t('n_staff', { n: v.staff }), day(v.created)].filter(Boolean).join(' · '), onclick: () => oneVenue(v) });

function oneVenue(v) {
  const on = v.status === 'active';
  const remove = () => {
    const name = field(t('type_name', { name: v.name }), '', { autocomplete: 'off' });
    ask(t('delete_venue_q'), t('delete_venue_text'), t('delete_venue'), async () => { await api('admin.venue.delete', { id: v.id, name: name.value }); take(await api('auth.me')); toast(t('venue_deleted')); route(); }, { danger: true, body: name });
  };
  const box = dialog({
    title: v.name, body: h('div.stack', h('p', [kind(v.kind), v.city].filter(Boolean).join(' · '), h('br'), t('role_owner'), ': ', v.owners || '—'), h('p.muted', t(on ? 'ad_suspend_text' : 'ad_resume_text')),
      h('div.row', btn(t('delete_venue'), { icon: 'trash', variant: 'danger', appearance: 'ghost', onclick: () => { box.hide(); remove(); } }))),
    actions: [{ label: t('cancel') }, { label: t(on ? 'ad_suspend' : 'ad_resume'), danger: on, primary: !on, run: async () => { await api('admin.venue.save', { id: v.id, status: on ? 'suspended' : 'active' }); take(await api('auth.me')); route(); } }],
  });
}
