/** The state of the app and the calls to the API. */
import { getLang } from './i18n.js';

export const S = { user: null, csrf: '', config: {} };

export async function api(route, body, query = {}) {
  const qs = new URLSearchParams({ r: route, ...Object.fromEntries(Object.entries(query).filter(([, v]) => v !== '' && v !== null && v !== undefined)) });
  const opt = { method: body ? 'POST' : 'GET', headers: { 'X-Lang': getLang() }, credentials: 'same-origin', cache: 'no-store' };
  if (body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); if (S.csrf) opt.headers['X-CSRF-Token'] = S.csrf; }
  let r;
  try { r = await fetch('api/?' + qs, opt); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  let d = null;
  try { d = await r.json(); } catch { /* not JSON */ }
  if (!d || d.ok === false) throw Object.assign(new Error(d?.error || 'server'), { code: d?.error || 'server' });
  return d;
}

/** The code of the invitation that opened the app: kept while the person signs in (also through SavAccount, which leaves the page). */
const KEY = 'shhanta-invite';
export const invite = {
  get: () => localStorage.getItem(KEY) || '',
  set: (code) => { if (code) localStorage.setItem(KEY, code); else localStorage.removeItem(KEY); },
};
/** The code in a link or typed by hand. */
export const readCode = (s) => (/[?&]j=([^&#]+)/.exec(s)?.[1] || s).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
export const inviteLink = (code) => new URL(`./?j=${code}`, location.href.split(/[?#]/)[0]).href;
