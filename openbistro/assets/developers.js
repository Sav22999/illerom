/** The doors for other programs: the keys of the API and the webhooks of a venue. For its owner, once an administrator has enabled the account. */
import { h, add, put, icon, btn, primary, ask, dialog, toast, day, moment, field, item, badge, empty, tile, title, toggle, watch } from './ui.js';
import { t, has } from './i18n.js';
import { api } from './store.js';

/** Several choices, each with a line that explains it; .chosen is the list. */
function checks(label, known, on, prefix) {
  const boxes = known.map((k) => { const name = prefix + k.replace('.', '_'); return h('sav-checkbox', { value: k, checked: on.includes(k), help: has(name + '_t') ? t(name + '_t') : null }, t(name)); });
  const box = h('fieldset.ticks', h('legend', label), boxes);
  Object.defineProperty(box, 'chosen', { get: () => boxes.filter((b) => b.checked).map((b) => b.getAttribute('value')) });
  return box;
}
const copy = (value, label) => h('div.copy', h('code', { 'data-select': '' }, value), h('sav-copy-button', { value, label }));

export async function page(box, v) {
  let d = await api('open-api', null, { venue: v.id });
  const call = (what, o = {}) => api(what, { venue: v.id, ...o });
  const out = h('div.stack.big');
  const again = async () => { d = await api('open-api', null, { venue: v.id }); draw(); };
  const names = (list, prefix) => list.map((k) => t(prefix + k.replace('.', '_'))).join(', ');

  // ---- keys
  const newKey = () => {
    const name = field(t('key_name'), '', { maxlength: 60, required: true, placeholder: t('key_name_ph') });
    const scopes = checks(t('key_may'), d.scopes, ['menu.read'], 'sc_');
    dialog({ title: t('key_new'), body: h('div.stack', name, scopes), actions: [{ label: t('cancel') }, { label: t('key_make'), primary: true, run: async () => { const { key } = await call('key.create', { name: name.value, scopes: scopes.chosen }); again(); secret(t('key_ready'), t('key_once'), key); } }] });
  };
  /** Shown once: it is not kept, only its fingerprint is. */
  const secret = (heading, text, value) => dialog({ title: heading, width: '34rem', body: h('div.stack', h('p', text), copy(value, t('copy'))), actions: [{ label: t('done_it'), primary: true }] });
  const oneKey = (k) => {
    const w = dialog({
      title: k.name, body: h('div.stack', h('dl.facts', h('dt', t('key_begins')), h('dd', h('code', `obk_${k.hint}…`)), h('dt', t('key_may')), h('dd', names(k.scopes, 'sc_')), h('dt', t('key_made')), h('dd', `${day(k.created)} · ${k.by}`), h('dt', t('key_used')), h('dd', k.lastUsed ? moment(k.lastUsed) : t('never')))),
      actions: [{ label: t('close') }, { label: t('key_delete'), danger: true, run: () => { w.hide(); ask(t('key_delete_q', { name: k.name }), t('key_delete_text'), t('key_delete'), async () => { await call('key.delete', { id: k.id }); toast(t('key_deleted')); again(); }, { danger: true }); return false; } }],
    });
  };

  // ---- webhooks
  const oneHook = (w = null) => {
    const url = field(t('hook_url'), w?.url || '', { type: 'url', inputmode: 'url', maxlength: 400, required: true, placeholder: 'https://', autocapitalize: 'none', spellcheck: 'false' });
    const events = checks(t('hook_when'), d.events, w?.events || ['order.sent', 'order.closed'], 'ev_');
    const on = w ? toggle(t('hook_on'), w.active) : null;
    const box = dialog({
      title: t(w ? 'hook_one' : 'hook_new'), body: h('div.stack', url, events, on, w ? h('div.row.wrap',
        btn(t('hook_try'), { icon: 'send', onclick: async () => { const { status } = await call('hook.test', { id: w.id }); toast(status >= 200 && status < 300 ? t('hook_try_ok') : answer(status), status >= 200 && status < 300 ? 'success' : 'warning'); } }),
        btn(t('hook_secret'), { icon: 'refresh', onclick: () => { box.hide(); ask(t('hook_secret'), t('hook_secret_q'), t('go_on'), async () => { const x = await call('hook.secret', { id: w.id }); secret(t('hook_secret_ready'), t('hook_secret_t'), x.secret); }); } }),
        btn(t('hook_delete'), { icon: 'trash', variant: 'danger', onclick: () => { box.hide(); ask(t('hook_delete_q'), w.url, t('hook_delete'), async () => { await call('hook.delete', { id: w.id }); toast(t('hook_deleted')); again(); }, { danger: true }); } })) : null),
      actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
        const x = await call('hook.save', { id: w?.id, url: url.value, events: events.chosen, active: w ? !!on.checked : true });
        toast(t('saved'));
        again();
        if (x.secret) secret(t('hook_secret_ready'), t('hook_secret_t'), x.secret);
      } }],
    });
  };
  const answer = (s) => (s ? t('hook_answer', { n: s }) : t('hook_no_answer'));
  const state = (w) => (!w.active ? badge(t('hook_off')) : w.lastStatus === null ? badge(t('hook_never')) : w.lastStatus >= 200 && w.lastStatus < 300 ? badge(t('hook_ok'), 'success') : badge(answer(w.lastStatus), 'warning'));

  function draw() {
    const on = d.enabled && v.status === 'active';
    put(out,
      d.enabled ? null : h('sav-alert', { variant: 'warning', heading: t('api_off') }, t('api_off_t')),
      h('section.stack', h('div.page-head.sub', title(t('keys'), 2, { subtitle: t('keys_t') }), on ? btn(t('key_new'), { icon: 'plus', size: 'lg', onclick: () => { newKey(); } }) : null),
        d.keys.length ? h('sav-list', { appearance: 'card' }, d.keys.map((k) => item(k.name, { button: true, onclick: () => oneKey(k), prefix: tile('key-round', 2), description: `${names(k.scopes, 'sc_')} · ${k.lastUsed ? t('key_used_on', { date: moment(k.lastUsed) }) : t('key_unused')}` })))
          : h('sav-card', empty('key-round', t('keys_none'), t('keys_none_t')))),
      h('section.stack', h('div.page-head.sub', title(t('hooks'), 2, { subtitle: t('hooks_t') }), on ? btn(t('hook_new'), { icon: 'plus', size: 'lg', onclick: () => { oneHook(); } }) : null),
        d.webhooks.length ? h('sav-list', { appearance: 'card' }, d.webhooks.map((w) => item(w.url.replace(/^https?:\/\//, ''), { button: true, onclick: () => oneHook(w), prefix: tile('webhook', 3), suffix: state(w), description: names(w.events, 'ev_') })))
          : h('sav-card', empty('webhook', t('hooks_none'), t('hooks_none_t')))),
      h('sav-card', h('div.stack', title(t('api_where'), 2, { subtitle: t('api_where_t') }), copy(d.base, t('copy_link')), h('div.row', btn(t('api_docs'), { icon: 'code', href: d.docs, target: '_blank' })))));
  }
  add(box, h('div.page-head', h('div.tt', title(t('api'), 1, { subtitle: t('api_t'), class: 'say' }))), out);
  draw();
  let was = JSON.stringify(d);
  watch(box, async () => { const n = await api('open-api', null, { venue: v.id }); if (JSON.stringify(n) === was) return false; was = JSON.stringify(n); d = n; draw(); return true; }, 5000);
}
