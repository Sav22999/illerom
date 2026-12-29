/*
 * Installed on a phone or a tablet, a project behaves like the apps around it. The first script of every page (not deferred:
 * nothing is drawn before it), shared by all the projects:
 *   <script src="../assets/installed.js?v=1"></script>
 * It does nothing in a browser and on computers. Installed means: the apps for iPhone and iPad (native/apple/Shell/page.js says
 * ILLEROM_APP), the apps for Android (App/Android in their user agent) and the web app added to the home screen.
 *
 *   html[data-installed="ios | android | pwa"]   for the stylesheets of the projects
 *   html[data-keyboard]                          while the keyboard is open: bars at the bottom have nothing to do over it
 *
 * What a page of a browser does and an app does not:
 *   - the words of buttons, menus and titles are not selected by a long press, and it opens no menu of the browser. What
 *     someone may want to copy is marked by its project with data-select; what is written in fields can always be selected;
 *   - the page is not enlarged by two taps or two fingers, and does not bounce as a whole, its bars with it;
 *   - what the pointer of a mouse lights up (:hover) stayed lit after a tap: here it lights up while it is pressed (:active).
 */
(() => {
  const root = document.documentElement, ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  const home = navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
  const where = window.ILLEROM_APP === 'apple' ? 'ios' : /App\/Android/.test(ua) ? 'android' : home ? 'pwa' : '';
  if (!where || !(ios || /Android/.test(ua)) || root.dataset.installed) return;
  root.dataset.installed = where;

  const FREE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-select]';
  const css = new CSSStyleSheet();
  css.replaceSync(`
    html[data-installed] { overscroll-behavior: none; touch-action: pan-x pan-y; -webkit-tap-highlight-color: transparent; -webkit-text-size-adjust: 100%; text-size-adjust: 100%;
      -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
    html[data-installed] body { overscroll-behavior-y: none; }
    html[data-installed] :is(${FREE}), html[data-installed] [data-select] * { -webkit-touch-callout: default; -webkit-user-select: text; user-select: text; }
    html[data-installed] :is(button, [role="button"]) { -webkit-user-select: none; user-select: none; }
    html[data-installed] :is(dialog, [popover]), html[data-installed] :is(sav-dialog, sav-drawer)::part(panel) { -webkit-user-select: none; user-select: none; } /* a browser lets the words of a dialog be selected */
    html[data-installed] :is(a, img) { -webkit-user-drag: none; }`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, css];

  // a long press opens the menu of the project, if it has one there, never the one of the browser
  const free = (e) => !!(e.target.closest?.(FREE) || (e.composedPath?.()[0] !== e.target && e.composedPath()[0]?.closest?.(FREE)));
  addEventListener('contextmenu', (e) => { if (e.isTrusted && !free(e)) e.preventDefault(); }); // not the ones the pages send themselves
  addEventListener('dragstart', (e) => { if (!e.target.closest?.('[draggable="true"]')) e.preventDefault(); });
  addEventListener('touchstart', () => {}, { passive: true }); // without a listener iOS shows no :active
  // two fingers no longer enlarge the page, and iOS then takes them for a tap on what is under one of them: that tap is left out
  let apart = 0, spread = 0;
  addEventListener('touchmove', (e) => {
    if (e.touches.length < 2) return;
    const [a, b] = e.touches, d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    apart ||= d;
    if (Math.abs(d - apart) > 12) spread = Date.now();
  }, { passive: true, capture: true });
  addEventListener('touchstart', (e) => { if (e.touches.length < 3) apart = 0; }, { passive: true, capture: true });
  addEventListener('click', (e) => { if (e.isTrusted && Date.now() - spread < 500) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  // ---------------------------------------------------------------- pressed, not under a pointer
  if (!matchMedia('(any-hover: hover)').matches) {
    // the components (assets/sav/sav.js) keep their styles inside them: changed while they are written
    const write = CSSStyleSheet.prototype.replaceSync;
    CSSStyleSheet.prototype.replaceSync = function (text) { return write.call(this, String(text).replaceAll(':hover', ':active')); };
    const done = new WeakSet();
    const turn = (rules) => {
      for (const r of rules) {
        if (r.selectorText?.includes(':hover')) r.selectorText = r.selectorText.replaceAll(':hover', ':active');
        if (r.cssRules?.length) turn(r.cssRules);
      }
    };
    const sweep = () => {
      for (const s of [...document.styleSheets, ...document.adoptedStyleSheets]) {
        if (done.has(s)) continue;
        try { turn(s.cssRules); done.add(s); } catch { /* of another site, or not here yet: tried again */ }
      }
    };
    let soon = 0;
    const again = () => { soon ||= setTimeout(() => { soon = 0; sweep(); }, 60); };
    addEventListener('DOMContentLoaded', () => { sweep(); new MutationObserver(again).observe(document.head, { childList: true, subtree: true }); });
    addEventListener('load', (e) => { if (e.target === document || e.target.tagName === 'LINK') sweep(); }, true);
  }

  // ---------------------------------------------------------------- the keyboard
  const FIELD = 'textarea, [contenteditable]:not([contenteditable="false"]), input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=range], [type=file], [type=color])';
  const view = window.visualViewport;
  let tall = 0, wide = 0;
  const look = () => {
    if (!view) return;
    if (innerWidth !== wide) { wide = innerWidth; tall = 0; } // turned
    tall = Math.max(tall, innerHeight, view.height * view.scale);
    let at = document.activeElement;
    while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
    root.toggleAttribute('data-keyboard', !!at?.matches?.(FIELD) && tall - view.height * view.scale > 140);
  };
  // where the keyboard makes the page shorter (Android), what is being written stays in sight, not under a bar at the bottom
  let high = innerHeight;
  addEventListener('resize', () => {
    const less = innerHeight < high - 100;
    high = innerHeight;
    let x = less ? document.activeElement : null;
    while (x?.shadowRoot?.activeElement) x = x.shadowRoot.activeElement;
    if (x?.matches('input, textarea')) x.scrollIntoView({ block: 'center' });
  });
  view?.addEventListener('resize', look);
  addEventListener('focusin', () => setTimeout(look, 50)); // not at once: a button that takes the focus must stay where it is until it has been pressed
  addEventListener('focusout', () => setTimeout(look, 50));
})();
