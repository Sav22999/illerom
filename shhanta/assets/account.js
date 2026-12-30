/** Accounts: the code by email or SavAccount (no passwords), the username, the account page. */
import { h, put, icon, btn, primary, dialog, ask, toast, errText, go, day, face, field, onEnter, title, item, docSheet, INSTALLED } from './ui.js';
import { t, getLang } from './i18n.js';
import { layer, goBack } from './nav.js';
import { S, api, invite } from './store.js';
import { signedIn, shell, route, frame, credits, langChoice, themeChoice } from './app.js';
import { inviteCard } from './groups.js';

export async function signOut() {
  await api('auth.logout', {});
  S.user = null;
  S.csrf = '';
  shell();
  go('#/');
}

const steps = () => {
  const step = (ic, k) => item(t(k), { description: t(k + '_t'), prefix: h('span.step-i', icon(ic)) });
  return h('sav-grid.steps', { min: '15rem' }, step('users', 'step1'), step('link', 'step2'), step('gift', 'step3'));
};
const logo = () => h('img.logo', { src: 'icons/favicon.svg', width: 88, height: 88, alt: '' });

/** The signed-out page: what Shhanta is (or the invitation) next to the sign-in. Installed: one screen, with only what it takes to sign in. */
export async function welcome(root) {
  const card = invite.get() ? await inviteCard() : null;
  if (INSTALLED) {
    root.bar = { gate: true };
    const form = signIn((back) => { root.classList.toggle('inner', !!back); root.bar = { gate: true, back }; if (root.isConnected) frame(root); });
    put(root, h('div.enter', h('div.intro', card || [logo(), h('h1', 'Shhanta'), h('p.muted', t('hero_title'))]), form, langChoice()));
    return;
  }
  put(root, h('div.hero', card || title(t('hero_title'), 1, { size: 1, subtitle: t('hero_text'), class: 'hero-t' }), signIn()), steps());
}

/** onStep: told when the step of the code begins (with the way back from it) and when it ends. */
function signIn(onStep) {
  const box = h('div.stack');
  let over = () => {};
  const err = h('sav-alert', { variant: 'danger', hidden: true });
  const guard = async (b, f) => {
    if (b.loading) return;
    b.loading = true;
    err.hidden = true;
    try { await f(); } catch (e) { err.textContent = errText(e); err.hidden = false; } finally { b.loading = false; }
  };

  const askEmail = (value = '') => {
    err.hidden = true;
    over();
    onStep?.(null);
    const email = field(t('email'), value, { type: 'email', autocomplete: 'email', inputmode: 'email', enterkeyhint: 'send', required: true });
    const send = primary(t('send_code'), { block: true });
    send.addEventListener('click', () => guard(send, async () => askCode((await api('auth.code', { email: String(email.value).trim() })).email)));
    const sav = window.Identity?.button(S.config.savAccount);
    put(box, INSTALLED ? h('p.lead', t('start_text')) : title(t('start_title'), 2, { size: 3, subtitle: t('start_text') }),
      S.config.mailReady ? onEnter(h('div.stack', email, err, send), send) : h('sav-alert', { variant: 'warning' }, t('mail_off')),
      sav ? [h('sav-divider', t('or')), sav] : null);
  };

  const askCode = (email) => {
    over = layer(() => askEmail(email));
    onStep?.(goBack);
    const otp = h('sav-otp', { length: 6, separator: 3, label: t('code_label'), required: true });
    const enter = primary(t('enter'), { block: true });
    const verify = () => guard(enter, async () => {
      try { const r = await api('auth.verify', { code: otp.value }); over(); signedIn(r); } catch (e) { otp.value = ''; throw e; }
    });
    enter.addEventListener('click', verify);
    otp.addEventListener('sav-complete', verify);
    const again = btn('', { size: 'sm', appearance: 'ghost', onclick: async () => { await api('auth.code', { email }); err.hidden = true; toast(t('code_sent')); wait(); } });
    const wait = () => {
      let n = 60;
      const tick = () => { again.disabled = n > 0; again.textContent = n > 0 ? t('resend_in', { n }) : t('resend_code'); if (n-- > 0 && again.isConnected !== false) setTimeout(tick, 1000); };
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
  const name = field(t('username'), '', { maxlength: 24, autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'done', help: t('username_help'), required: true });
  const doc = (file, label, heading) => h('a', { href: file, target: '_blank', onclick: (e) => { if (INSTALLED) { e.preventDefault(); docSheet(t(heading), file); } } }, t(label));
  const terms = h('sav-checkbox', t('accept_a') + ' ', doc('terms.html', 'terms_low', 'terms'), ` ${t('accept_b')}${t('accept_b').endsWith('’') ? '' : ' '}`, doc('privacy.html', 'privacy_low', 'privacy'));
  const ok = primary(t('done'), { block: true });
  ok.addEventListener('click', async () => {
    if (ok.loading) return;
    ok.loading = true;
    err.hidden = true;
    try { signedIn(await api('auth.name', { name: name.value, acceptTerms: !!terms.checked })); } catch (e) { err.textContent = errText(e); err.hidden = false; } finally { ok.loading = false; }
  });
  if (INSTALLED) {
    root.bar = { gate: true };
    put(root, h('div.enter', h('div.intro', logo(), h('h1', t('name_title')), h('p.muted', t('name_text'))),
      h('sav-card.sign', onEnter(h('div.stack', name, terms, err, ok), ok)), btn(t('sign_out'), { icon: 'log-out', appearance: 'ghost', onclick: signOut })));
    return;
  }
  put(root, h('div.narrow', h('sav-card', onEnter(h('div.stack', title(t('name_title'), 1, { subtitle: t('name_text') }), name, terms, err, ok), ok))));
}

export function me(root, part) {
  const u = S.user;
  document.title = t('my_account') + ' · Shhanta';
  const name = field(t('username'), u.name, { maxlength: 24, autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'done', help: t('username_help') });
  const rename = async () => { S.user = (await api('auth.name', { name: name.value })).user; shell(); toast(t('saved')); };
  const save = primary(t('save'), { onclick: rename });
  const unlink = () => ask(t('unlink_q'), t('unlink_text'), t('unlink'), async () => { await api('auth.methods.unlink', { provider: 'savaccount' }); S.user = { ...S.user, savLinked: false, picture: null }; shell(); route(); }, { danger: true });
  const remove = () => ask(t('delete_account_q'), t('delete_account_text'), t('delete_account'), async () => { await api('auth.delete', {}); S.user = null; S.csrf = ''; shell(); go('#/'); toast(t('account_deleted')); }, { danger: true });
  if (INSTALLED) { settings(root, part, { name, rename, unlink, remove }); return; }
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

/** The account when installed: the settings of the app, with what a site keeps in its header and footer. Inner screens: the data, the app. */
function settings(root, part, { name, rename, unlink, remove }) {
  const u = S.user;
  root.bar = { section: '#/me', title: t(part === 'data' ? 'your_data' : part === 'info' ? 'about' : 'account'), back: !!part };
  const row = (ic, text, o = {}) => item(text, { prefix: icon(ic), ...o });
  const link = (ic, text, run) => row(ic, text, { button: true, onclick: run });
  const follow = (href, o) => h('a', { href, ...o }).click(); // the rows know neither target nor download
  if (part === 'data') {
    put(root, h('div.narrow.stack', h('p.muted', t('your_data_text')),
      h('sav-list', { appearance: 'card' }, link('download', t('export'), () => follow('api/?r=auth.export', { download: 'shhanta.json' })), u.master ? null : link('trash', t('delete_account'), () => { remove(); })),
      h('p.muted.small', t('ad_signup'), ' ', day(u.created))));
    return;
  }
  if (part === 'info') {
    const doc = (k, file) => link('file-text', t(k), () => { docSheet(t(k), file); });
    put(root, h('div.narrow.stack.about', h('div.intro', logo(), h('strong', t('hero_title')), h('p.muted', t('hero_text'))), steps(),
      h('sav-list', { appearance: 'card' }, doc('privacy', 'privacy.html'), doc('terms', 'terms.html'), link('external', 'Illerom', () => follow('https://www.illerom.eu/', { target: '_blank', rel: 'noopener' }))), credits()));
    return;
  }
  const edit = () => dialog({ title: t('username'), width: '28rem', body: name, actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => { await rename(); route(); } }] });
  put(root, h('div.narrow.stack',
    h('sav-card', h('div.row', face(u.name, 52), h('div.whoami', h('strong', u.name), h('span.muted.small', { 'data-select': true }, u.email)),
      h('sav-button', { appearance: 'ghost', square: true, icon: 'edit', label: `${t('edit')}: ${t('username')}`, onclick: () => { edit(); } }))),
    h('sav-list', { appearance: 'card' },
      S.config.savAccount || u.savLinked ? row('link', t('sav_title'), { description: t(u.savLinked ? 'sav_on' : 'sav_text'),
        suffix: u.savLinked ? btn(t('unlink'), { size: 'sm', onclick: () => { unlink(); } }) : btn(t('link'), { size: 'sm', onclick: () => window.Identity.start('connect') }) }) : null,
      row('globe', t('language'), { suffix: langChoice() }), row('sun', t('theme'), { suffix: themeChoice() })),
    h('sav-list', { appearance: 'card' }, link('file-text', t('your_data'), () => go('#/me/data')), link('info', t('about'), () => go('#/me/info')), link('log-out', t('sign_out'), signOut))));
}
