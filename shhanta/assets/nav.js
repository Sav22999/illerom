/**
 * Installed on a phone or a tablet (../../assets/installed.js) the app moves as the ones around it: a step back first closes
 * what is open over the page (a dialog, a menu, the step of a form), and a page one comes back to is where it was left.
 * In a browser nothing changes: go() only sets the address.
 */
export const INSTALLED = document.documentElement.dataset.installed || '';

const draw = () => dispatchEvent(new HashChangeEvent('hashchange'));
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

// The state of every entry of the history: the page it belongs to, how many steps from the first one, how many layers over the page
let cur = { at: '', depth: 0, over: 0 };
const layers = [];         // what is open over the page, the last one on top
const places = new Map();  // how far each page was scrolled
let shown = '';            // the page on the screen
let scroller = null;
let ours = null;           // a step back made here, not by the person: what to do after it
let timer = 0;

/** As many entries as open layers. A moment later: a menu that closes and the dialog it opens are one change, not two. */
const soon = () => { timer ||= setTimeout(even); };
function even() {
  timer = 0;
  if (ours) return;
  for (let i = layers.length; i--;) if (layers[i].el && !layers[i].el.isConnected) layers.splice(i, 1); // it went away with the page it was on
  for (let n = layers.length - cur.over; n > 0; n--) { cur = { ...cur, depth: cur.depth + 1, over: cur.over + 1 }; history.pushState(cur, ''); }
  if (layers.length < cur.over) leap(layers.length - cur.over, soon);
}
function leap(n, then) { ours = then; history.go(n); }

/** Something opened over the page: close() is called by a step back. Gives what to call when it closes by itself. */
export function layer(close, el = null) {
  if (!INSTALLED) return () => {};
  const l = { close, el };
  layers.push(l);
  soon();
  return () => { const i = layers.indexOf(l); if (i >= 0) { layers.splice(i, 1); soon(); } };
}
export const covered = () => layers.length > 0;
export const settle = () => { if (INSTALLED) soon(); };

/** The first page of the app is always under the one a link opens: a step back never leaves the app from there. */
export function start(main, inner) {
  scroller = main;
  if (!INSTALLED) return;
  if (history.state?.at) { cur = history.state; soon(); return; } // the page was loaded again
  const here = location.hash;
  cur = { at: newId(), depth: 0, over: 0 };
  history.replaceState(cur, '', '#/');
  if (inner) { cur = { at: newId(), depth: 1, over: 0 }; history.pushState(cur, '', here); }
}

/** Called for every page to show; gives where it was scrolled when it was left (0: a new page). */
export function arrive() {
  if (!INSTALLED) return 0;
  if (history.state?.at) cur = history.state;
  else { cur = { at: newId(), depth: cur.depth + 1, over: 0 }; layers.length = 0; history.replaceState(cur, ''); }
  if (cur.over > layers.length) soon();
  const y = shown === cur.at ? scroller.scrollTop : places.get(cur.at) || 0;
  shown = cur.at;
  return y;
}

export function go(x, { replace = false } = {}) {
  const same = location.hash === x || (x === '#/' && !location.hash);
  if (INSTALLED) {
    if (x === '#/' && cur.depth) { // back to the first page, not one more on top
      layers.length = 0;
      leap(-cur.depth, () => { if (same) draw(); });
      return;
    }
    if (replace || cur.over) { // the page takes the place of the dialog that opened it
      layers.length = 0;
      places.set(shown, scroller.scrollTop);
      cur = { at: newId(), depth: cur.depth, over: 0 };
      history.replaceState(cur, '', x);
      draw();
      return;
    }
  }
  if (same) draw(); else location.hash = x;
}
/** One page back, or the first one. */
export const goBack = () => { if (cur.depth) history.back(); else go('#/'); };

if (INSTALLED) {
  history.scrollRestoration = 'manual';
  addEventListener('popstate', () => {
    const now = history.state;
    if (shown && now?.at !== shown) places.set(shown, scroller.scrollTop);
    if (!now?.at) return; // a link was followed: arrive() gives the new page its state
    cur = now;
    if (ours) { const then = ours; ours = null; then(); return; }
    while (layers.length > cur.over) layers.pop().close();
  });

  // the dialogs, the menus and the lists of the components
  const OVER = 'sav-dialog, sav-action-sheet, sav-dropdown, sav-select, sav-language-choice, sav-date-picker';
  const open = new WeakMap();
  addEventListener('sav-show', (e) => { const n = e.composedPath()[0]; if (n.matches?.(OVER) && !open.has(n)) open.set(n, layer(() => n.hide(), n)); });
  addEventListener('sav-hide', (e) => { const n = e.composedPath()[0]; open.get(n)?.(); open.delete(n); });

  // An iPhone, and a web app on the home screen, lay the keyboard over the page: the page and the dialogs follow the part that
  // stays visible (--vv-top and --vv-h in app.css), so that the field being written and the main button can be seen
  const view = window.visualViewport, style = document.documentElement.style;
  let last = view?.height;
  const follow = () => {
    if (innerHeight - view.height > 80) { style.setProperty('--vv-top', view.offsetTop + 'px'); style.setProperty('--vv-h', view.height + 'px'); }
    else { style.removeProperty('--vv-top'); style.removeProperty('--vv-h'); }
    const el = document.activeElement;
    if (view.height < last && el && el !== document.body && el !== scroller) requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' }));
    last = view.height;
  };
  view?.addEventListener('resize', follow);
  view?.addEventListener('scroll', follow);
}
