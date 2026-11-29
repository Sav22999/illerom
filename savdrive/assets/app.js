/** SavDrive — the app: start and addresses. No other module imports this one. */
import { btn, ctxAt, empty, errText, h, icon, menuAt, primary, put } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t, when } from './i18n.js';
import { S, api, pubUrl } from './store.js';
import { applyTheme, brand, commands, credit, go, land, langButton, reportDialog, reset, setUser, signOut, unverified, userMenu, verify, waiting } from './account.js';
import { CHANGES, VERSION } from './version.js';

const root = document.getElementById('app');
let leave = null, turn = 0;

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  try {
    S.config = await api('auth.config');
    if (S.config.installed) { const me = await api('auth.me'); if (me.user) setUser(me.user, me.csrf); }
  } catch (e) {
    S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  window.Identity?.setup({ name: 'SavDrive', lang: getLang, accent: '#0A6FB0', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savdrive-next');
  if (S.user?.verified && next) {
    sessionStorage.removeItem('savdrive-next');
    // SavPhotos sends here to sign in (it uses the account of SavDrive) and gets the person back
    if (/^\.\.\/savphotos\/(#[\w/-]*)?$/.test(next)) return location.replace(next);
    if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next);
  }
  addEventListener('hashchange', route);
  // the right button everywhere else in SavDrive (the drive has its own menus, by place): where to go from here
  root.addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented || e.composedPath().some((n) => n.localName && (/^(input|textarea|sav-input|sav-textarea|sav-search|a)$/.test(n.localName) || n.isContentEditable))) return;
    e.preventDefault();
    const u = S.user, ok = u?.verified && u.activated;
    ctxAt(e.clientX, e.clientY, ok ? [['hard-drive', t('my_drive'), () => go('#/')], ['clock', t('recent'), () => go('#/recent')], ['star', t('starred'), () => go('#/starred')], ['timer', t('temp'), () => go('#/temp')], ['trash-2', t('trash'), () => go('#/trash')], '-',
      ['settings', t('settings'), () => go('#/settings')], u.master ? ['shield', t('admin'), () => go('#/admin')] : null, ['sparkles', t('changelog'), () => go('#/changelog')], '-', ['refresh', t('refresh'), () => route()], ['log-out', t('sign_out'), () => signOut()]]
      : u ? [['refresh', t('refresh'), () => location.reload()], ['log-out', t('sign_out'), () => signOut()]]
        : [['log-in', t('sign_in'), () => go('#/signin')], ['user-plus', t('sign_up'), () => go('#/signup')], ['sparkles', t('changelog'), () => go('#/changelog')]], { label: 'SavDrive' });
  });
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function route() {
  const [, a = '', b = '', c = ''] = location.hash.split('/'), n = ++turn;
  leave?.();
  leave = null;
  commands(); // every address starts from the pages of SavDrive; a screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 's' && b) return await shared(b);
    if (a === 't' && b) { const { tempPage } = await import('./temp.js'); return await tempPage(root, b); } // a temporary link: no account needed
    document.title = 'SavDrive';
    if (a === 'changelog') return changelog();
    if (a === 'signin' || a === 'signup') return S.user ? go('#/') : land(root, a);
    if (!S.user) return land(root, a === '' || a === 'welcome' ? '' : 'signin');
    if (!S.user.verified) return unverified(root);
    if (!S.user.activated) return waiting(root);
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    if (a === 'admin' && S.user.master) { const { admin } = await import('./admin.js'); return await admin(root, b || 'overview'); }
    const { home } = await import('./drive.js');
    const x = await home(root, a, b, c);
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    if (e.code === 'not_activated') { if (S.user) S.user.activated = false; return waiting(root); }
    if (e.code === 'unauthenticated') { S.user = null; return land(root, 'signin'); }
    put(root, h('div.wait', empty('cloud-off', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

/** A file shared with a link: anyone can see it and download it, with or without an account. */
const pubHeader = () => h('header.htop', brand(S.user ? '#/' : '#/welcome'), h('div.spacer'), S.user ? userMenu() : [langButton(), btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })]);

/** Keeps asking the server about a share link (every ~5s, and when the tab comes back); decide(info) returns true to stop. */
function watchShare(tok, decide) {
  let n = 0, busy = false, dead = false;
  const stop = () => { dead = true; clearInterval(iv); removeEventListener('hashchange', onhash); removeEventListener('visibilitychange', wake); removeEventListener('focus', wake); };
  const onhash = () => { if (location.hash !== '#/s/' + tok) stop(); };
  const poll = async () => { if (dead || busy) return; busy = true; try { const r = await api('pub.info', undefined, { t: tok }); if (!dead && decide(r)) { stop(); return; } } catch { /* keep watching */ } busy = false; };
  const wake = () => { if (!document.hidden) poll(); };
  const iv = setInterval(() => { if (!dead && ++n % 5 === 0) poll(); }, 1000);
  addEventListener('hashchange', onhash); addEventListener('visibilitychange', wake); addEventListener('focus', wake);
}

/** A compact "time left" string, e.g. "2g 03:04:12" (days only when there is at least one). */
const fmtLeft = (ms) => { const p = (x) => String(x).padStart(2, '0'); let s = Math.max(0, Math.floor(ms / 1000)); const d = Math.floor(s / 86400); s -= d * 86400; const hr = Math.floor(s / 3600); s -= hr * 3600; const mi = Math.floor(s / 60); s -= mi * 60; return (d ? d + t('emb_d') + ' ' : '') + `${p(hr)}:${p(mi)}:${p(s)}`; };

async function shared(tok) {
  put(root, h('div.wait', h('sav-spinner', { style: 'font-size:2rem' })));
  let info;
  try { info = await api('pub.info', undefined, { t: tok }); } catch (e) {
    put(root, h('div.home', pubHeader(), h('div.wait', empty('link-2-off', t('pub_gone'), t('pub_gone_t'))), credit()));
    return;
  }
  if (info.embargo) return embargoPage(tok, info.embargo);
  const f = info.file;
  const { kindOf, bytes } = await import('./drive.js');
  const { NAMES } = await import('./office.js');
  const k = kindOf(f), src = pubUrl(tok, true);
  const view = k.k === 'image' ? h('img.pvimg', { src, alt: f.name }) : k.k === 'pdf' ? h('iframe.pvpdf', { src, title: f.name }) : k.k === 'video' ? h('sav-video.pvvid', { src, label: f.name }) : k.k === 'audio' ? h('div.pvaud', icon('music'), h('sav-audio', { src, label: f.name }))
    : h('div.pvnone', f.app ? h('img', { src: `../${f.app}/icons/favicon.svg`, width: 72, height: 72, alt: '' }) : h('span.tic.big', { style: `--fc:${k.c}` }, icon(k.ic)), h('b', f.name), f.app ? h('p.muted', t('pub_app', { app: NAMES[f.app] })) : null);
  // an end of availability: a live "available until … · N left" line; the file locks again when it passes
  const untilLeft = f.until ? h('b.pubuntil-left') : null;
  const untilBar = f.until ? h('div.pubuntil', icon('clock'), h('span', t('emb_until', { date: when(f.until) })), untilLeft) : null;
  put(root, h('div.home.pubp', pubHeader(),
    h('main.pubm', h('div.pubhead', h('div', h('h1', f.name), h('p.muted', t('pub_by', { name: f.owner, size: bytes(f.size) }))), h('span.grow'), btn(t('rep_link'), { icon: 'flag', appearance: 'ghost', size: 'sm', title: t('rep_link'), onclick: () => reportDialog(tok) }), primary(t('download'), { icon: 'download', href: pubUrl(tok), download: f.name })),
      untilBar, f.desc ? h('p.pubdesc.muted', f.desc) : null, h('div.pubview', view)), credit()));
  document.title = f.name + ' – SavDrive';
  if (f.until) {
    // count down to the end, and (like a withdraw) go back to the waiting/expired page the moment it is no longer available
    const until = new Date(f.until).getTime();
    let n = 0, busy = false, dead = false;
    const stop = () => { dead = true; clearInterval(iv); removeEventListener('hashchange', onhash); removeEventListener('visibilitychange', wake); removeEventListener('focus', wake); };
    const onhash = () => { if (location.hash !== '#/s/' + tok) stop(); };
    const check = async () => { if (dead || busy) return; busy = true; try { const r = await api('pub.info', undefined, { t: tok }); if (!dead && r.embargo) { stop(); embargoPage(tok, r.embargo); return; } } catch { /* keep watching */ } busy = false; };
    const wake = () => { if (!document.hidden) check(); };
    const paint = () => { const ms = until - Date.now(); if (ms > 0) untilLeft.textContent = ' · ' + t('emb_until_left', { time: fmtLeft(ms) }); else check(); };
    const iv = setInterval(() => { if (dead) return; paint(); if (++n % 5 === 0) check(); }, 1000);
    addEventListener('hashchange', onhash); addEventListener('visibilitychange', wake); addEventListener('focus', wake);
    paint();
  } else if (f.revocable) {
    // open only thanks to a manual release: if the owner withdraws it, the file locks again and this page goes back to waiting
    watchShare(tok, (r) => (r.embargo ? (embargoPage(tok, r.embargo), true) : false));
  }
}

/**
 * A share link with a scheduled release ("embargo") not open yet: it shows only what the owner chose (name, description,
 * size, type, the release time and a live countdown). The server clock decides availability — this page just keeps asking:
 * it opens the file by itself at the set time, and also catches an early release by the owner (a poll every ~20s).
 */
async function embargoPage(tok, em) {
  const { bytes } = await import('./drive.js');
  const { NAMES } = await import('./office.js');
  const expired = !!em.expired; // the availability ended (vs not yet started)
  const target = em.at && !expired ? new Date(em.at).getTime() : 0;
  const pad = (n) => String(n).padStart(2, '0');
  // a soft, dynamic countdown: a card per unit (days appear only when at least a day is left), the seconds give a small pop
  const units = ['d', 'h', 'm', 's'], uv = {}, ucard = {};
  const buildCount = () => { const row = h('div.countdown'); for (const k of units) { uv[k] = h('b.cu-v', '00'); ucard[k] = h('div.cu', uv[k], h('span.cu-l', t('cu_' + k))); row.append(ucard[k]); } return row; };
  const count = target ? buildCount() : null;
  const opening = h('p.embopen', { hidden: true }, h('sav-spinner', { style: 'font-size: 1.1rem' }), h('span', t('emb_opening')));
  const setUnit = (k, val) => { const s = pad(val); if (uv[k].textContent === s) return; uv[k].textContent = s; uv[k].classList.remove('tick'); void uv[k].offsetWidth; uv[k].classList.add('tick'); };
  const meta = [em.size != null ? bytes(em.size) : null, em.type ? (em.app ? NAMES[em.app] : em.type) : null].filter(Boolean).join(' · ');
  const heading = em.name || (expired ? t('emb_expired') : t('emb_title'));
  const card = h('div.embcard',
    h('span.embicon' + (expired ? '.embgone' : ''), { style: '--fc:#0a6fb0' }, icon(expired ? 'lock' : em.at ? 'clock' : 'lock')),
    h('h1', heading),
    em.desc ? h('p.embdesc', em.desc) : null,
    expired ? h('p.muted', t('emb_expired_t')) : target ? h('div.embtime', h('p.muted.small', t('emb_from')), h('p.embat', when(em.at)), count, opening) : h('p.muted', t('emb_manual')),
    meta ? h('p.muted.small', meta) : null,
    expired ? null : h('p.muted.small.embauto', t('emb_auto')),
    h('p', btn(t('rep_link'), { icon: 'flag', appearance: 'ghost', size: 'sm', onclick: () => reportDialog(tok) })));
  put(root, h('div.home.pubp', pubHeader(), h('main.pubm.embm', card), credit()));
  document.title = heading + ' – SavDrive';

  let secs = 1, busy = false, dead = false;
  const stop = () => { dead = true; clearInterval(iv); removeEventListener('hashchange', onhash); removeEventListener('visibilitychange', wake); removeEventListener('focus', wake); };
  const onhash = () => { if (location.hash !== '#/s/' + tok) stop(); };
  const recheck = async () => {
    if (dead || busy) return;
    busy = true;
    try {
      const r = await api('pub.info', undefined, { t: tok });
      if (dead) return;
      if (!r.embargo) { stop(); shared(tok); return; } // released: open the file
      if (JSON.stringify(r.embargo) !== JSON.stringify(em)) { stop(); embargoPage(tok, r.embargo); return; } // the owner changed the time, the text or what is shown
    } catch { /* keep waiting */ }
    busy = false;
  };
  const wake = () => { if (!document.hidden) recheck(); }; // back on this tab: open at once if it was released meanwhile
  const tick = () => {
    if (dead) return;
    if (target) {
      const ms = target - Date.now();
      if (ms > 0) {
        let s = Math.floor(ms / 1000); const d = Math.floor(s / 86400); s -= d * 86400; const hr = Math.floor(s / 3600); s -= hr * 3600; const mi = Math.floor(s / 60); s -= mi * 60;
        ucard.d.hidden = d === 0;
        setUnit('d', d); setUnit('h', hr); setUnit('m', mi); setUnit('s', s);
      } else { if (count) count.hidden = true; opening.hidden = false; recheck(); }
    }
    if (secs % 5 === 0) recheck(); // a manual release, or an early one, shows up within a few seconds
    secs++;
  };
  const iv = setInterval(tick, 1000);
  addEventListener('hashchange', onhash);
  addEventListener('visibilitychange', wake);
  addEventListener('focus', wake);
  tick();
}

function changelog() {
  const it = getLang() === 'it', day = (d) => new Date(d + 'T12:00:00').toLocaleDateString(getLang(), { day: 'numeric', month: 'long', year: 'numeric' });
  put(root, h('div.home.setp', h('header.htop', brand(S.user ? '#/' : '#/welcome'), h('div.spacer'), S.user ? userMenu() : [langButton(), btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })]),
    h('main.smain.chlog', h('div.shd', btn(t('home'), { icon: 'arrow-left', appearance: 'ghost', onclick: () => go(S.user ? '#/' : '#/welcome') }), h('h1', t('changelog'))), h('p.muted', t('changelog_t', { v: VERSION })),
      h('div.vlist', CHANGES.map((c) => h('section.vcard', h('div.vhead', h('sav-badge', { variant: c.v === VERSION ? 'primary' : 'neutral', appearance: 'soft', pill: true }, 'v' + c.v), c.v === VERSION ? h('small.vnow', t('current_v')) : null, h('span.grow'), h('time', { datetime: c.date }, day(c.date))), h('ul', c.items.map((x) => h('li', x[it ? 1 : 0]))))))), credit()));
  document.title = t('changelog') + ' – SavDrive';
}

boot();
