/** The button of Google (Identity Services): it is drawn by Google, in a frame of its own, and gives a signed token. */
import { h, put } from './ui.js';
import { t, getLang } from './i18n.js';
import { S } from './store.js';

const LOGO = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

let script = null;
/** Loaded once, and only where the button is shown. */
const load = () => script ||= new Promise((resolve, reject) => {
  const s = h('script', { src: 'https://accounts.google.com/gsi/client?hl=' + getLang(), async: true });
  s.addEventListener('load', () => resolve(window.google));
  s.addEventListener('error', () => { script = null; s.remove(); reject(new Error('google')); });
  document.head.append(s);
});

/**
 * Draws the button in slot; done(credential) after the choice of the account. Until the frame of Google is ready, a
 * look-alike that cannot be pressed holds its place, so the page does not jump.
 */
export function mountGoogle(slot, done) {
  const hold = h('button.g-hold', { type: 'button', disabled: true });
  hold.innerHTML = LOGO;
  hold.append(t('google_go'));
  slot.classList.add('g-slot');
  put(slot, hold);
  load().then((google) => {
    if (!slot.isConnected) return;
    google.accounts.id.initialize({ client_id: S.config.googleClientId, callback: (r) => done(r.credential) });
    const host = h('div.g-host');
    slot.append(host);
    let ready = false;
    const swap = () => { if (ready) return; ready = true; look.disconnect(); host.classList.add('ready'); hold.remove(); };
    const look = new MutationObserver(() => host.querySelector('iframe')?.addEventListener('load', swap, { once: true }));
    look.observe(host, { childList: true, subtree: true });
    google.accounts.id.renderButton(host, { theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with', logo_alignment: 'center', width: Math.min(400, Math.max(200, Math.floor(slot.clientWidth))), locale: getLang() });
    setTimeout(swap, 8000); // never wait for ever
  }, () => put(slot, h('p.muted.small', t('google_off'))));
  return slot;
}

/** The button, or null when Google is not set up. */
export function googleButton(done) {
  if (!S.config.googleClientId) return null;
  const slot = h('div');
  requestAnimationFrame(() => mountGoogle(slot, done)); // its width is known once it is in the page
  return slot;
}
