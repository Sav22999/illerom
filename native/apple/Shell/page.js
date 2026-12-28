/*
 * Given to every page of the app before its own scripts (PageController.swift): nothing in the pages is made for iOS.
 * APP is written by the app before this script: {slug, notifications: granted | denied | default}.
 */
(() => {
  if (window.top !== window || location.origin !== 'https://www.illerom.eu' || window.__illeromApp) return;
  const H = window.webkit?.messageHandlers?.illerom;
  if (!H) return;
  window.__illeromApp = true;
  window.ILLEROM_APP = 'apple'; // for the few things the pages do differently in here
  const call = (name, args) => H.postMessage({ name, ...args });

  // ---------------------------------------------------------------- installed: no invitation to add it to the home screen
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });

  // ---------------------------------------------------------------- no Google sign-in
  // Google refuses it inside an app. Every project asks its server whether there is Google (googleClientId in its settings,
  // "available" in the ways of signing in of ../../../identity/): here the answer is always no. Who has an account made with
  // Google signs in with the same email address.
  const json = Response.prototype.json;
  Response.prototype.json = async function () {
    const d = await json.call(this);
    if (d && typeof d === 'object') {
      if (typeof d.googleClientId === 'string') d.googleClientId = '';
      if (d.available && typeof d.available === 'object' && 'google' in d.available) d.available.google = false;
    }
    return d;
  };

  // ---------------------------------------------------------------- no donations: Apple takes them only through its own payments
  const css = new CSSStyleSheet();
  css.replaceSync('.donate-btn, #donate-overlay, a.donate { display: none !important; }');
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, css];

  // ---------------------------------------------------------------- the notifications of FoodTrack, as in its app for Android
  if (APP.slug === 'foodtrack') {
    let can = APP.notifications;
    window.FoodTrackAndroid = Object.freeze({
      notificationPermission: () => can,
      requestNotificationPermission: () => { call('askNotifications').then((r) => { can = r; window.FoodTrackNative?.result('notify', r, null); }); },
      notify: (title, body) => { call('notify', { title: String(title), body: String(body) }); },
    });
  }

  // ---------------------------------------------------------------- the colour of the page, for the clock over it
  const dot = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  let last = '';
  const colour = () => {
    for (const el of [document.body, document.documentElement]) {
      const c = el && getComputedStyle(el).backgroundColor;
      if (!c) continue;
      dot.clearRect(0, 0, 1, 1);
      dot.fillStyle = c;
      dot.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = dot.getImageData(0, 0, 1, 1).data;
      if (a < 230) continue;
      if (last !== c) { last = c; call('colour', { rgb: [r, g, b] }); }
      return;
    }
  };
  let soon = 0;
  const look = () => { clearTimeout(soon); soon = setTimeout(colour, 300); }; // after a change of colour with a transition
  addEventListener('DOMContentLoaded', () => {
    colour();
    const seen = new MutationObserver(look);
    for (const el of [document.documentElement, document.body]) seen.observe(el, { attributes: true });
  });
  addEventListener('load', look);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', look);

  // ---------------------------------------------------------------- printing
  window.print = () => { call('print'); };
})();
