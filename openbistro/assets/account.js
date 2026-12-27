/** Accounts: the code by email or SavAccount (no passwords), the name, the invitations, the account page. */
import { h, put, btn, primary, ask, dialog, toast, errText, go, day, field, onEnter, title, role, kind, tile, KINDS } from './ui.js';
import { t, getLang } from './i18n.js';
import { S, api, take, forget, invite } from './store.js';
import { signedIn, shell, route, preferences } from './app.js';

export async function signOut() {
  await api('auth.logout', {});
  forget();
  shell();
  go('#/');
}

/** Runs f with the button busy; an error is written in the box. */
const guard = async (b, err, f) => {
  if (b.loading) return;
  b.loading = true;
  err.hidden = true;
  try { await f(); } catch (e) { err.textContent = errText(e); err.hidden = false; } finally { b.loading = false; }
};
const alertBox = () => h('sav-alert', { variant: 'danger', hidden: true });

export async function welcome(root) {
  const card = invite.get() ? await inviteCard() : null;
  put(root, h('div.narrow.stack.big', card, signIn(!!card), card ? null : btn(t('pair_open'), { icon: 'tablet', appearance: 'ghost', block: true, onclick: () => { pairDialog(); } })));
}

function signIn(invited) {
  const box = h('div.stack');
  const err = alertBox();

  const askEmail = (value = '') => {
    err.hidden = true;
    const email = field(t('email'), value, { type: 'email', autocomplete: 'email', inputmode: 'email', required: true, size: 'lg' });
    const send = primary(t('send_code'), { block: true, size: 'lg' });
    send.addEventListener('click', () => guard(send, err, async () => askCode((await api('auth.code', { email: String(email.value).trim() })).email)));
    const sav = window.Identity?.button(S.config.savAccount);
    put(box, title(t('start_title'), invited ? 2 : 1, { size: 3, subtitle: t('start_text') }),
      S.config.mailReady ? onEnter(h('div.stack', email, err, send), send) : h('sav-alert', { variant: 'warning' }, t('mail_off')),
      sav ? [h('sav-divider', t('or')), sav] : null);
  };

  const askCode = (email) => {
    const otp = h('sav-otp', { length: 6, separator: 3, label: t('code_label'), required: true });
    const enter = primary(t('enter'), { block: true, size: 'lg' });
    const verify = () => guard(enter, err, async () => {
      try { signedIn(await api('auth.verify', { code: otp.value })); } catch (e) { otp.value = ''; throw e; }
    });
    enter.addEventListener('click', verify);
    otp.addEventListener('sav-complete', verify);
    const again = btn('', { appearance: 'ghost', onclick: async () => { await api('auth.code', { email }); err.hidden = true; toast(t('code_sent')); wait(); } });
    const wait = () => {
      let n = 60;
      const tick = () => { again.disabled = n > 0; again.textContent = n > 0 ? t('resend_in', { n }) : t('resend'); if (n-- > 0 && again.isConnected !== false) setTimeout(tick, 1000); };
      tick();
    };
    put(box, title(t('code_title'), invited ? 2 : 1, { size: 3, subtitle: t('code_text', { email }) }), otp, err, enter,
      h('div.row.wrap', again, btn(t('other_email'), { appearance: 'ghost', onclick: () => askEmail(email) })));
    wait();
    setTimeout(() => otp.focus(), 50);
  };

  askEmail();
  return h('sav-card.sign', box);
}

/** This browser becomes a shared device of a venue: with the code its owner or a manager has on the screen. */
function pairDialog() {
  const code = h('sav-otp', { length: 8, separator: 4, type: 'alphanumeric', label: t('pair_code'), required: true });
  dialog({ title: t('pair_title'), body: h('div.stack', h('p', t('pair_text')), code),
    actions: [{ label: t('cancel') }, { label: t('pair_do'), primary: true, run: async () => { await api('device.pair', { code: code.value }); take(await api('auth.me')); route(); } }] });
  setTimeout(() => code.focus(), 300);
}

const legal = (page, text) => h('a', { href: `../${page}.html${getLang() === 'en' ? '#en' : ''}`, target: '_blank' }, text);

/** The last step of a new account. */
export function chooseName(root) {
  const err = alertBox();
  const name = field(t('your_name'), '', { maxlength: 60, autocomplete: 'name', help: t('your_name_help'), required: true, size: 'lg' });
  const terms = h('sav-checkbox', t('accept_a'), ' ', legal('terms', t('terms_low')), ' ', t('accept_b') + (t('accept_b').endsWith('’') ? '' : ' '), legal('privacy', t('privacy_low')));
  const ok = primary(t('done'), { block: true, size: 'lg' });
  ok.addEventListener('click', () => guard(ok, err, async () => signedIn(await api('auth.name', { name: name.value, acceptTerms: !!terms.checked }))));
  if (invite.get()) api('invite', null, { token: invite.get() }).then((d) => { if (!name.value) name.value = d.name; }, () => {}); // as the venue wrote it
  put(root, h('div.narrow', h('sav-card', onEnter(h('div.stack', title(t('name_title'), 1, { size: 3, subtitle: t('name_text') }), name, terms, err, ok), ok))));
}

// ------------------------------------------------------------------ invitations to the staff of a venue

async function inviteCard(actions = null) {
  let d;
  try { d = await api('invite', null, { token: invite.get() }); } catch (e) {
    if (e.code !== 'invite_invalid') throw e;
    return h('sav-alert', { variant: 'warning', heading: t('inv_bad') }, t('inv_bad_text'), S.user ? h('div.row.top', btn(t('go_on'), { onclick: () => { invite.set(''); go('#/'); } })) : null);
  }
  return h('sav-card', h('div.stack', h('div.row', tile(KINDS[d.kind] || 'store', 1, true), title(d.venue, 1, { size: 3, subtitle: [kind(d.kind), d.city].filter(Boolean).join(' · ') })),
    h('p', t('inv_text', { name: d.name, role: role(d.role) })), S.user ? null : h('p.muted', t('inv_sign')), d.already ? h('sav-alert', t('err_already_member')) : null, actions?.(d)));
}

export async function invited(root) {
  const drop = btn(t('not_now'), { size: 'lg', onclick: () => { invite.set(''); go('#/'); } });
  const accept = primary(t('inv_accept'), { size: 'lg', onclick: async () => { const d = take(await api('invite.accept', { token: invite.get() })); invite.set(''); toast(t('inv_done')); go('#/v/' + d.id); } });
  put(root, h('div.narrow', await inviteCard((d) => h('div.row.wrap', d.already ? null : accept, drop))));
}

// ------------------------------------------------------------------ the account

export function me(root) {
  const u = S.user;
  document.title = t('my_account') + ' · OpenBistro';
  const name = field(t('your_name'), u.name, { maxlength: 60, autocomplete: 'name', help: t('your_name_help') });
  const save = primary(t('save'), { onclick: async () => { take(await api('auth.name', { name: name.value })); shell(); toast(t('saved')); } });
  const unlink = () => ask(t('unlink_q'), t('unlink_text'), t('unlink'), async () => { await api('auth.methods.unlink', { provider: 'savaccount' }); S.user = { ...S.user, savLinked: false, picture: null }; shell(); route(); }, { danger: true });
  const remove = async () => {
    const { venues } = await api('auth.blockers');
    if (venues.length) { dialog({ title: t('delete_account'), body: h('div.stack', h('p', t('blockers')), h('ul', venues.map((v) => h('li', h('strong', v))))), actions: [{ label: t('close') }] }); return; }
    ask(t('delete_account_q'), t('delete_account_text'), t('delete_account'), async () => { await api('auth.delete', {}); forget(); shell(); go('#/'); toast(t('account_deleted')); }, { danger: true });
  };
  put(root, h('div.narrow.stack.big',
    title(t('my_account'), 1),
    h('sav-card', onEnter(h('div.stack', title(t('profile')), name, h('p.muted.small', h('strong', u.email), h('br'), t('email_fixed')), h('div.row', save)), save)),
    S.config.savAccount || u.savLinked ? h('sav-card', h('div.stack', title(t('sav_title'), 2, { subtitle: t(u.savLinked ? 'sav_on' : 'sav_text') }),
      h('div.row', u.savLinked ? btn(t('unlink'), { onclick: () => { unlink(); } }) : btn(t('link'), { icon: 'link', onclick: () => window.Identity.start('connect') })))) : null,
    h('sav-card', h('div.stack', title(t('preferences')), preferences())),
    h('sav-card', h('div.stack', title(t('your_data'), 2, { subtitle: t('your_data_text') }), h('div.row.wrap',
      btn(t('export'), { icon: 'download', href: '../api/?r=auth.export', download: 'openbistro.json' }),
      u.master ? null : btn(t('delete_account'), { icon: 'trash', variant: 'danger', onclick: remove })), h('p.muted.small', t('member_since'), ' ', day(u.created)))),
    h('div.row', btn(t('sign_out'), { icon: 'log-out', appearance: 'ghost', onclick: signOut }))));
}
