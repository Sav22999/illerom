/** The state of the app and the calls to the API. */
import { getLang } from './i18n.js';

/** The version of this page (../changelog.json). */
export const VERSION = document.documentElement.dataset.version || '';

/** user, venues, request: a signed-in person. device: this browser is a shared device of a venue. */
export const S = { user: null, venues: [], request: null, waiting: 0, device: null, csrf: '', config: {} };

/** Takes what the API says about the account. */
export function take(d) {
  for (const k of ['user', 'venues', 'request', 'waiting', 'device', 'csrf']) if (d[k] !== undefined) S[k] = d[k];
  if (d.device) S.csrf = d.device.csrf || '';
  return d;
}
export const forget = () => Object.assign(S, { user: null, venues: [], request: null, waiting: 0, device: null, csrf: '' });

export async function api(route, body, query = {}) {
  const qs = new URLSearchParams({ r: route, ...Object.fromEntries(Object.entries(query).filter(([, v]) => v !== '' && v !== null && v !== undefined)) });
  const opt = { method: body ? 'POST' : 'GET', headers: { 'X-Lang': getLang() }, credentials: 'same-origin', cache: 'no-store' };
  if (body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); if (S.csrf) opt.headers['X-CSRF-Token'] = S.csrf; }
  let r;
  try { r = await fetch('../api/?' + qs, opt); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  const now = r.headers.get('OpenBistro-Version');
  if (now && VERSION && now !== VERSION) dispatchEvent(new Event('openbistro-new'));
  let d = null;
  try { d = await r.json(); } catch { /* not JSON */ }
  if (!d || d.ok === false) throw Object.assign(new Error(d?.error || 'server'), { code: d?.error || 'server', data: d });
  return d;
}

/** The invitation that opened the app: kept while the person signs in (also through SavAccount, which leaves the page). */
const KEY = 'openbistro-invite';
export const invite = {
  get: () => sessionStorage.getItem(KEY) || '',
  set: (token) => { if (token) sessionStorage.setItem(KEY, token); else sessionStorage.removeItem(KEY); },
};
