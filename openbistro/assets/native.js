/**
 * OpenBistro installed on a phone or a tablet (../../assets/installed.js, installed.css). What "back" does in an app and not in a browser:
 *   - it closes the window, the sheet or the menu that is open, and only then leaves the screen;
 *   - it asks before losing what has been written;
 *   - the arrow of a screen is the same thing, and the screen before is found where it had been left.
 * Nothing here does anything in a browser.
 */
import { ask } from './ui.js';
import { t } from './i18n.js';

export const installed = !!document.documentElement.dataset.installed;
/** A phone held upright, as in installed.css. */
export const slim = () => installed && innerWidth < 600;

const TRAIL = 'openbistro-trail';
let at = 0; // the place of this screen in the history
let trail = []; // the address of each place
let moving = false, seek = null;
const places = new Map(); // how far each one had been scrolled
let open = []; // what is over the page, the last one at the end: {el, close}
let guard = false; // an entry of the history that is only there to catch "back"
let undoing = false;
let startAgain = false;
let written = false;
let later = 0;

const needed = () => open.length > 0 || written;
/** The entry that catches "back" is there as long as it has something to catch. */
const tidy = () => { clearTimeout(later); later = setTimeout(() => {
  if (undoing) return; // popped() comes back here
  if (needed() && !guard) { history.pushState({ at, guard: true }, ''); guard = true; } else if (!needed() && guard && history.state?.guard) { guard = false; undoing = true; history.back(); }
}, 40); };

/** Something is over the page: "back" closes it. Gives what to call when it has been closed otherwise. */
export function over(close, el = null) {
  if (!installed) return () => {};
  const x = { el, close };
  open.push(x);
  tidy();
  return () => { open = open.filter((y) => y !== x); tidy(); };
}

/** Another screen, or one that had been left. */
function moved() {
  const s = history.state;
  if (s?.at === at) return;
  open = [];
  guard = false;
  moving = true;
  if (s) at = s.at; else { at++; history.replaceState({ at }, ''); trail.length = at; places.delete(at); }
  trail[at] = location.hash || '#/';
  sessionStorage.setItem(TRAIL, JSON.stringify(trail));
}

function popped() {
  const s = history.state;
  if (undoing) {
    undoing = false;
    if (startAgain) { startAgain = false; history.replaceState(s, '', '#/'); }
    tidy();
    return;
  }
  if (s?.at === at && guard && !s.guard) { // "back", with something to close
    guard = false;
    const x = open.at(-1);
    if (x) { x.close(); setTimeout(tidy, 400); } else if (written) leave(() => { if (at) history.go(guard ? -2 : -1); });
    return;
  }
  moved();
  if (s?.guard || (seek !== null && at > seek)) history.back(); else seek = null; // an old entry with nothing to catch, or not there yet
}

/** A shared device that has been locked starts again from its first screen, whatever was open. */
export function restart() {
  written = false;
  startAgain = guard;
  history.replaceState(history.state, '', '#/');
  trail[at] = '#/';
  if (installed) tidy();
}

/** Runs f, after asking when it would lose what has been written. */
export function leave(f) {
  if (!installed || !written) { f(); return; }
  ask(t('unsaved_q'), t('unsaved_any'), t('unsaved_go'), () => { written = false; f(); }, { danger: true });
}
/** Something has been written on this screen, or it has been saved. */
export const writing = (on = true) => { if (installed && written !== on) { written = on; tidy(); } };
/** The fields of a screen that has a button to save. */
export function follow(box) {
  writing(false);
  if (!installed || !box.querySelector('.bar:not(.send)')) return;
  const field = (x) => !x.target.closest?.('.views, sav-search, .bar, .tt');
  for (const e of ['input', 'change']) box.addEventListener(e, (x) => { if (field(x)) writing(); });
  // a button that adds a row, or chooses a colour, changes something too
  box.addEventListener('click', (x) => {
    if (!field(x)) return;
    const see = new MutationObserver(() => writing());
    see.observe(box, { subtree: true, childList: true, attributeFilter: ['aria-pressed', 'aria-checked'] });
    setTimeout(() => see.disconnect(), 60);
  }, true);
}

/** Goes to a screen. The one that was there before takes one back to it, instead of another copy on top: always for `back`. */
export function travel(x, back = false) {
  if (!installed) { location.hash = x; return; }
  if (undoing) { setTimeout(() => travel(x, back), 30); return; } // a window has just been closed
  written = false;
  const k = at < 1 ? -1 : back ? trail.lastIndexOf(x, at - 1) : trail[at - 1] === x ? at - 1 : -1;
  if (k >= 0) { seek = k; history.go(k - at - (guard ? 1 : 0)); guard = false; open = []; return; }
  if (history.state?.guard) { guard = false; open = []; location.replace(x); return; } // over the entry that catches "back"
  location.hash = x;
}
/** The screen before, or x when there is none. */
export const up = (x) => leave(() => { if (at) travel(trail[at - 1], true); else travel(x); });
/** Where this screen starts from: at its top, or where it had been left. */
export const settle = () => { trail[at] = location.hash || '#/'; scrollTo({ top: places.get(at) || 0 }); moving = false; };

/** A screen comes in without a jump. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const appear = (box) => { if (installed && !calm.matches) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' }); };

/** Something under the finger goes sideways by itself, or is being written in. */
const sideways = (path, box) => { for (const n of path) { if (n === box) return false; if (!(n instanceof Element)) continue; if (n.matches('input, textarea, sav-number-input') || (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX))) return true; } return false; };
/** A finger across the box: run(1) for what comes next, run(-1) for what was before; false when there is nothing there. The edges of the screen are for "back". */
export function swipe(box, run) {
  if (!installed) return;
  let from = null;
  box.addEventListener('touchstart', (e) => { const p = e.touches[0]; from = e.touches.length === 1 && p.clientX > 28 && p.clientX < innerWidth - 28 && !sideways(e.composedPath(), box) ? { x: p.clientX, y: p.clientY, at: Date.now() } : null; }, { passive: true });
  box.addEventListener('touchend', async (e) => {
    const p = e.changedTouches[0], x = from ? p.clientX - from.x : 0, y = from ? p.clientY - from.y : 0;
    if (!from || Date.now() - from.at > 700 || Math.abs(x) < 56 || Math.abs(x) < 2 * Math.abs(y)) return;
    from = null;
    const dir = x < 0 ? 1 : -1;
    if ((await run(dir)) === false || calm.matches) return;
    box.animate([{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: 'none' }], { duration: 170, easing: 'ease-out' });
  }, { passive: true });
}

/** Our own pages of text stay in the app, with a way back (inapp.js): in a browser they open beside it. */
const OURS = /\/openbistro\/((help|changelog|developers)\.php|(privacy|terms)\.html)/;
export const page = (url) => { if (!installed) window.open(url, '_blank', 'noopener'); else if (history.state?.guard) location.replace(url); else location.href = url; };

if (installed) {
  history.scrollRestoration = 'manual';
  try { trail = JSON.parse(sessionStorage.getItem(TRAIL)) || []; } catch { /* a new one */ }
  at = history.state?.at || 0;
  trail[at] = location.hash || '#/';
  if (history.state?.guard) { undoing = true; setTimeout(() => history.back()); } else history.replaceState({ at }, '');
  addEventListener('popstate', popped);
  addEventListener('hashchange', () => { if (!history.state) moved(); });
  addEventListener('scroll', () => { if (!moving) places.set(at, scrollY); }, { passive: true });
  // while one goes down a page its main button is only an icon (.fab): what is under it can be read
  let was = 0;
  addEventListener('scroll', () => { const y = Math.max(0, scrollY); if (Math.abs(y - was) < 12) return; document.documentElement.toggleAttribute('data-down', y > was && y > 40); was = y; }, { passive: true });

  // the keyboard of Android makes the page shorter: what is being written stays in sight, not under the bar of the buttons
  let tall = innerHeight;
  addEventListener('resize', () => {
    const less = innerHeight < tall;
    tall = innerHeight;
    let x = less ? document.activeElement : null;
    while (x?.shadowRoot?.activeElement) x = x.shadowRoot.activeElement;
    if (x?.matches('input, textarea')) x.scrollIntoView({ block: 'center' });
  });

  // every window and every sheet is a dialog of the browser; the menus and the lists of the fields are popovers
  const { showModal } = HTMLDialogElement.prototype;
  HTMLDialogElement.prototype.showModal = function () {
    showModal.call(this);
    const done = over(() => { if (this.dispatchEvent(new Event('cancel', { cancelable: true })) && this.open) this.close(); }, this);
    this.addEventListener('close', done, { once: true });
  };
  const { showPopover } = HTMLElement.prototype;
  if (showPopover) HTMLElement.prototype.showPopover = function (...x) {
    showPopover.apply(this, x);
    if (!/\b(panel|popup)\b/.test(this.getAttribute('part') || '') || open.some((y) => y.el === this)) return;
    const done = over(() => this.hidePopover(), this);
    const shut = (e) => { if (e.newState === 'closed') { this.removeEventListener('toggle', shut); done(); } };
    this.addEventListener('toggle', shut);
  };

  addEventListener('click', (e) => {
    const a = e.composedPath()[0].closest?.('a[href]') || e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented) return;
    const to = new URL(a.href, location.href);
    if (to.origin !== location.origin) return;
    if (OURS.test(to.pathname)) { e.preventDefault(); leave(() => page(to.href)); return; }
    if (to.pathname !== location.pathname || !to.hash.startsWith('#/')) return;
    e.preventDefault();
    if (to.hash === location.hash && !guard) { scrollTo({ top: 0, behavior: 'smooth' }); return; } // the section one is in: at its top
    leave(() => travel(to.hash, !!a.closest('.rail, .more') || !!a.getRootNode().host?.closest?.('sav-bottom-nav')));
  });
}
