/** Accounts: the code by email or SavAccount (no passwords), the username, the account page. */
import { h, put, icon, btn, primary, ask, toast, errText, go, day, field, onEnter, title, item } from './ui.js';
import { t } from './i18n.js';
import { S, api, invite } from './store.js';
import { signedIn, shell, route } from './app.js';
import { inviteCard } from './groups.js';

export async function signOut() {
  await api('auth.logout', {});
  S.user = null;
  S.csrf = '';
  shell();
  go('#/');
}

/** The signed-out page: what Shhanta is (or the invitation) next to the sign-in. */
export async function welcome(root) {
  const card = invite.get() ? await inviteCard() : null;
  const step = (ic, k) => item(t(k), { description: t(k + '_t'), prefix: h('span.step-i', icon(ic)) });
  put(root, h('div.hero', card || title(t('hero_title'), 1, { size: 1, subtitle: t('hero_text'), class: 'hero-t' }), signIn()),
    h('sav-grid.steps', { min: '15rem' }, step('users', 'step1'), step('link', 'step2'), step('gift', 'step3')));
}

function signIn() {
  const box = h('div.stack');
  const err = h('sav-alert', { variant: 'danger', hidden: true });
  const guard = async (b, f) => {
    if (b.loading) return;
    b.loading = true;
    err.hidden = true;
    try { await f(); } catch (e) { err.textContent = errText(e); err.hidden = false; } finally { b.loading = false; }
  };

  const askEmail = (value = '') => {
    err.hidden = true;
    const email = field(t('email'), value, { type: 'email', autocomplete: 'email', inputmode: 'email', required: true });
    const send = primary(t('send_code'), { block: true });
    send.addEventListener('click', () => guard(send, async () => askCode((await api('auth.code', { email: String(email.value).trim() })).email)));
    const sav = window.Identity?.button(S.config.savAccount);
    put(box, title(t('start_title'), 2, { size: 3, subtitle: t('start_text') }),
      S.config.mailReady ? onEnter(h('div.stack', email, err, send), send) : h('sav-alert', { variant: 'warning' }, t('mail_off')),
      sav ? [h('sav-divider', t('or')), sav] : null);
  };

  const askCode = (email) => {
    const otp = h('sav-otp', { length: 6, separator: 3, label: t('code_label'), required: true });
    const enter = primary(t('enter'), { block: true });
    const verify = () => guard(enter, async () => {
      try { signedIn(await api('auth.verify', { code: otp.value })); } catch (e) { otp.value = ''; throw e; }
    });
    enter.addEventListener('click', verify);
    otp.addEventListener('sav-complete', verify);
    const again = btn('', { size: 'sm', appearance: 'ghost', onclick: async () => { await api('auth.code', { email }); err.hidden = true; toast(t('code_sent')); wait(); } });
    const wait = () => {
      let n = 60;
      const tick = () => { again.disabled = n > 0; again.textContent = n > 0 ? t('resend_in', { n }) : t('resend'); if (n-- > 0 && again.isConnected !== false) setTimeout(tick, 1000); };
      tick();
    };
    put(box, title(t('code_title'), 2, { size: 3, subtitle: t('code_text', { email }) }), otp, err, enter,
      h('div.row.wrap', again, btn(t('other_email'), { size: 'sm', appearance: 'ghost', onclick: () => askEmail(email) })));
    wait();
    setTimeout(() => otp.focus(), 50);
  };

  askEmail();
  return h('sav-card.sign', box);
}

/** The last step of a new account. */
export function chooseName(root) {
  const err = h('sav-alert', { variant: 'danger', hidden: true });
  const name = field(t('username'), '', { maxlength: 24, autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', help: t('username_help'), required: true });
  const terms = h('sav-checkbox', t('accept_a') + ' ', h('a', { href: 'terms.html', target: '_blank' }, t('terms_low')), ` ${t('accept_b')}${t('accept_b').endsWith('’') ? '' : ' '}`, h('a', { href: 'privacy.html', target: '_blank' }, t('privacy_low')));
  const ok = primary(t('done'), { block: true });
  ok.addEventListener('click', async () => {
    if (ok.loading) return;
    ok.loading = true;
    err.hidden = true;
    try { signedIn(await api('auth.name', { name: name.value, acceptTerms: !!terms.checked })); } catch (e) { err.textContent = errText(e); err.hidden = false; } finally { ok.loading = false; }
  });
  put(root, h('div.narrow', h('sav-card', onEnter(h('div.stack', title(t('name_title'), 1, { subtitle: t('name_text') }), name, terms, err, ok), ok))));
}

export function me(root) {
  const u = S.user;
  document.title = t('my_account') + ' · Shhanta';
  const name = field(t('username'), u.name, { maxlength: 24, autocapitalize: 'none', spellcheck: 'false', help: t('username_help') });
  const save = primary(t('save'), { onclick: async () => { S.user = (await api('auth.name', { name: name.value })).user; shell(); toast(t('saved')); } });
  const unlink = () => ask(t('unlink_q'), t('unlink_text'), t('unlink'), async () => { await api('auth.methods.unlink', { provider: 'savaccount' }); S.user = { ...S.user, savLinked: false, picture: null }; shell(); route(); }, { danger: true });
  const remove = () => ask(t('delete_account_q'), t('delete_account_text'), t('delete_account'), async () => { await api('auth.delete', {}); S.user = null; S.csrf = ''; shell(); go('#/'); toast(t('account_deleted')); }, { danger: true });
  put(root, h('div.narrow.stack',
    title(t('my_account'), 1),
    h('sav-card', onEnter(h('div.stack', title(t('profile')), name, h('p.muted.small', h('strong', u.email), h('br'), t('email_fixed')), h('div.row', save)), save)),
    S.config.savAccount || u.savLinked ? h('sav-card', h('div.stack', title(t('sav_title'), 2, { subtitle: t(u.savLinked ? 'sav_on' : 'sav_text') }),
      h('div.row', u.savLinked ? btn(t('unlink'), { onclick: unlink }) : btn(t('link'), { icon: 'link', onclick: () => window.Identity.start('connect') })))) : null,
    h('sav-card', h('div.stack', title(t('your_data'), 2, { subtitle: t('your_data_text') }), h('div.row.wrap',
      btn(t('export'), { icon: 'download', href: 'api/?r=auth.export', download: 'shhanta.json' }),
      u.master ? null : btn(t('delete_account'), { icon: 'trash', variant: 'danger', onclick: remove })), h('p.muted.small', t('ad_signup'), ' ', day(u.created)))),
    h('div.row', btn(t('sign_out'), { icon: 'log-out', appearance: 'ghost', onclick: signOut }))));
}
