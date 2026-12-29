/** Accounts: the code by email, Google or SavAccount (no passwords), the name, the invitations, the account page. */
import { h, put, btn, arrow, primary, ask, dialog, toast, errText, go, day, field, onEnter, title, role, kind, tile, KINDS } from './ui.js';
import { t, getLang } from './i18n.js';
import { S, api, take, forget, invite } from './store.js';
import { signedIn, shell, route, preferences } from './app.js';
import { installed, up } from './native.js';
import { googleButton } from './google.js';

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
  put(root, gate(card, signIn(!!card), card ? null : btn(t('pair_open'), { icon: 'tablet', appearance: 'ghost', block: true, onclick: () => { pairDialog(); } })));
}

/** What is there before the app. Installed, it is one screen: the name of the app and what there is to do, in the middle. */
const gate = (...x) => h('div.narrow.stack.big' + (installed ? '.gate' : ''), installed ? h('div.gate-app', h('img', { src: '../icons/icon.svg', width: 72, height: 72, alt: '' }), h('span.wordmark', h('i', 'Open'), h('b', 'Bistro')), h('p.muted', t('in_a_line'))) : null, x);

function signIn(invited) {
  const box = h('div.stack');
  const err = alertBox();

  const askEmail = (value = '') => {
    err.hidden = true;
    const email = field(t('email'), value, { type: 'email', autocomplete: 'email', inputmode: 'email', required: true, size: 'lg' });
    const send = primary(t('send_code'), { block: true, size: 'lg' });
    send.addEventListener('click', () => guard(send, err, async () => askCode((await api('auth.code', { email: String(email.value).trim() })).email)));
    const others = [googleButton((credential) => { withGoogle(credential); }), window.Identity?.button(S.config.savAccount)].filter(Boolean);
    put(box, title(t('start_title'), invited ? 2 : 1, { size: 3, subtitle: t('start_text') }),
      S.config.mailReady ? onEnter(h('div.stack', email, err, send), send) : h('sav-alert', { variant: 'warning' }, t('mail_off')),
      others.length ? [h('sav-divider', t('or')), h('div.others', others)] : null, wrong);
  };

  // an account that is there signs in; a new one says its name and accepts the terms first, an email that is already here is proved (identity.js)
  const wrong = alertBox();
  const withGoogle = async (credential, more = {}) => {
    wrong.hidden = true;
    try {
      await api('auth.google', { credential, ...more });
      signedIn(await api('auth.me'));
    } catch (e) {
      if (e.code === 'needs_signup') put(box, nameForm(e.data.name || '', (d) => withGoogle(credential, d), { email: e.data.email, level: invited ? 2 : 1 }));
      else if (more.name !== undefined) throw e; // the form shows it
      else if (!window.Identity?.handle(e)) { wrong.textContent = errText(e); wrong.hidden = false; }
    }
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
      h('div.row.wrap' + (installed ? '.center' : ''), again, btn(t('other_email'), { appearance: 'ghost', onclick: () => askEmail(email) })));
    wait();
    setTimeout(() => otp.focus(), 50);
  };

  askEmail();
  return h('sav-card.sign', box);
}

/** This browser becomes a shared device of a venue: with the code its owner or a manager has on the screen. */
function pairDialog() {
  const code = h('sav-otp', { length: 8, separator: 4, type: 'alphanumeric', label: t('pair_code'), required: true });
  dialog({ title: t('pair_title'), body: h('div.stack', h('p', t(installed ? 'pair_text_app' : 'pair_text')), code),
    actions: [{ label: t('cancel') }, { label: t('pair_do'), primary: true, run: async () => { await api('device.pair', { code: code.value }); take(await api('auth.me')); route(); } }] });
  setTimeout(() => code.focus(), 300);
}

const legal = (page, text) => h('a', { href: `../${page}.html${getLang() === 'en' ? '#en' : ''}`, target: '_blank' }, text);

/** The last step of a new account: send({ name, acceptTerms }). */
function nameForm(value, send, { email = '', level = 1 } = {}) {
  const err = alertBox();
  const name = field(t('your_name'), value, { maxlength: 60, autocomplete: 'name', help: t('your_name_help'), required: true, size: 'lg' });
  const terms = h('sav-checkbox', t('accept_a'), ' ', legal('terms', t('terms_low')), ' ', t('accept_b') + (t('accept_b').endsWith('’') ? '' : ' '), legal('privacy', t('privacy_low')));
  const ok = primary(t('done'), { block: true, size: 'lg' });
  ok.addEventListener('click', () => guard(ok, err, () => send({ name: name.value, acceptTerms: !!terms.checked })));
  if (invite.get()) api('invite', null, { token: invite.get() }).then((d) => { if (!name.value) name.value = d.name; }, () => {}); // as the venue wrote it
  return onEnter(h('div.stack', title(t('name_title'), level, { size: 3, subtitle: t('name_text') }), email ? h('p.muted.small', h('strong', email)) : null, name, terms, err, ok), ok);
}

export function chooseName(root) {
  const form = h('sav-card', nameForm('', async (d) => signedIn(await api('auth.name', d))));
  put(root, installed ? gate(form) : h('div.narrow', form));
}

// ------------------------------------------------------------------ invitations to the staff of a venue

async function inviteCard(actions = null) {
  let d;
  try { d = await api('invite', null, { token: invite.get() }); } catch (e) {
    if (e.code !== 'invite_invalid') throw e;
    return h('sav-alert', { variant: 'warning', heading: t('inv_bad') }, t('inv_bad_text'), S.user ? h('div.row.top', btn(t('go_on'), { onclick: () => { invite.set(''); go('#/'); } })) : null);
  }
  return h('sav-card', h('div.stack', h('div.row', tile(KINDS[d.kind] || 'store', 1, true), title(d.venue, 1, { size: 3, subtitle: [kind(d.kind), d.city].filter(Boolean).join(' · ') })),
    h('p', t('inv_text', { name: d.name, role: d.figure || role(d.role) })), S.user ? null : h('p.muted', t('inv_sign')), d.already ? h('sav-alert', t('err_already_member')) : null, actions?.(d)));
}

export async function invited(root) {
  const drop = btn(t('not_now'), { size: 'lg', onclick: () => { invite.set(''); go('#/'); } });
  const accept = primary(t('inv_accept'), { size: 'lg', onclick: async () => { const d = take(await api('invite.accept', { token: invite.get() })); invite.set(''); toast(t('inv_done')); go('#/v/' + d.id); } });
  const card = await inviteCard((d) => h('div.row.wrap', d.already ? null : accept, drop));
  put(root, installed ? gate(card) : h('div.narrow', card));
}

// ------------------------------------------------------------------ the account

export function me(root) {
  const u = S.user;
  document.title = t('my_account') + ' · OpenBistro';
  const name = field(t('your_name'), u.name, { maxlength: 60, autocomplete: 'name', help: t('your_name_help') });
  const save = primary(t('save'), { onclick: async () => { take(await api('auth.name', { name: name.value })); shell(); toast(t('saved')); } });
  const linked = (d) => { S.user = { ...S.user, savLinked: d.savaccount, googleLinked: d.google, ...(d.savaccount ? {} : { picture: null }) }; shell(); route(); };
  const unlink = (provider, name) => ask(t('unlink_q', { name }), t('unlink_text'), t('unlink'), async () => linked(await api('auth.methods.unlink', { provider })), { danger: true });
  const wrong = alertBox();
  /** One way of signing in: its state and what can be done. */
  const way = (provider, name, on, act) => h('div.way', h('div', h('strong', name), h('div.muted.small', t(on ? 'linked' : 'not_linked'))), on ? btn(t('unlink'), { onclick: () => { unlink(provider, name); } }) : act);
  const google = u.googleLinked ? null : googleButton(async (credential) => {
    wrong.hidden = true;
    try { linked(await api('auth.methods.link', { provider: 'google', credential })); toast(t('linked')); } catch (e) { wrong.textContent = errText(e); wrong.hidden = false; }
  });
  const ways = [google || u.googleLinked ? way('google', 'Google', u.googleLinked, google) : null,
    S.config.savAccount || u.savLinked ? way('savaccount', 'SavAccount', u.savLinked, btn(t('link'), { icon: 'link', onclick: () => window.Identity.start('connect') })) : null].filter(Boolean);
  const remove = async () => {
    const { venues } = await api('auth.blockers');
    if (venues.length) { dialog({ title: t('delete_account'), body: h('div.stack', h('p', t('blockers')), h('ul', venues.map((v) => h('li', h('strong', v))))), actions: [{ label: t('close') }] }); return; }
    ask(t('delete_account_q'), t('delete_account_text'), t('delete_account'), async () => { await api('auth.delete', {}); forget(); shell(); go('#/'); toast(t('account_deleted')); }, { danger: true });
  };
  put(root, h('div.narrow.stack.big',
    h('div.tt', installed ? arrow(() => up('#/')) : null, title(t('my_account'), 1)),
    h('sav-card', onEnter(h('div.stack', title(t('profile')), name, h('p.muted.small', h('strong', u.email), h('br'), t('email_fixed')), h('div.row', save)), save)),
    ways.length ? h('sav-card', h('div.stack', title(t('ways'), 2, { subtitle: t('ways_text') }), ways, wrong)) : null,
    h('sav-card', h('div.stack', title(t('preferences')), preferences())),
    h('sav-card', h('div.stack', title(t('your_data'), 2, { subtitle: t('your_data_text') }), h('div.row.wrap',
      btn(t('export'), { icon: 'download', href: '../api/?r=auth.export', download: 'openbistro.json' }),
      u.master ? null : btn(t('delete_account'), { icon: 'trash', variant: 'danger', onclick: remove })), h('p.muted.small', t('member_since'), ' ', day(u.created)))),
    installed ? null : h('div.row', btn(t('sign_out'), { icon: 'log-out', appearance: 'ghost', onclick: signOut }))));
}
