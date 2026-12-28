/*
 * Given to every page of OpenBistro before its own scripts (MainActivity): what the web view of Android lacks.
 * The same work is done by native/apple/Shell/page.js on iPhone, iPad and Mac.
 */
(() => {
  if (window.top !== window || location.origin !== 'https://www.illerom.eu' || window.__illeromApp) return;
  const app = window.IlleromShell;
  if (!app) return;
  window.__illeromApp = true;

  // ---------------------------------------------------------------- no Google sign-in
  // Google refuses it inside a web view: the settings that the server sends always say that there is none here.
  // Who has an account made with Google signs in with the same email address.
  const json = Response.prototype.json;
  Response.prototype.json = async function () {
    const d = await json.call(this);
    if (d && typeof d === 'object') {
      if (typeof d.googleClientId === 'string') d.googleClientId = '';
      if (d.available && typeof d.available === 'object' && 'google' in d.available) d.available.google = false;
    }
    return d;
  };

  // ---------------------------------------------------------------- printing, sharing, the screen that stays on
  window.print = () => app.print();
  if (!navigator.share) {
    navigator.canShare = (d) => !!d && !d.files;
    navigator.share = async (d = {}) => { app.share(String(d.title || ''), [d.text, d.url].filter(Boolean).join(' ')); };
  }
  if (!navigator.wakeLock) {
    let held = 0;
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => {
      const lock = Object.assign(new EventTarget(), { type: 'screen', released: false, release: async () => {
        if (lock.released) return;
        lock.released = true;
        if (!--held) app.awake(false);
        lock.dispatchEvent(new Event('release'));
      } });
      if (!held++) app.awake(true);
      return lock;
    } } });
  }

  // ---------------------------------------------------------------- files to save
  // A web view does not download: the page reads the file (a blob made here, or a page of the server, with the session of
  // who is signed in) and the app asks where to put it.
  const made = new Map(), create = URL.createObjectURL;
  URL.createObjectURL = (b) => { const u = create.call(URL, b); if (b instanceof Blob) { made.set(u, b); setTimeout(() => made.delete(u), 60000); } return u; };
  const save = async (url, name) => {
    try {
      let blob = made.get(url);
      if (!blob) {
        const r = await fetch(url, { credentials: 'same-origin' });
        if (!r.ok) throw new Error(r.status);
        blob = await r.blob();
        const said = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(r.headers.get('Content-Disposition') || '');
        if (said) name = decodeURIComponent(said[1]);
      }
      const f = new FileReader();
      f.onload = () => app.save(name || 'file', blob.type.split(';')[0], f.result.slice(f.result.indexOf(',') + 1));
      f.onerror = () => app.notSaved();
      f.readAsDataURL(blob);
    } catch { app.notSaved(); }
  };
  window.__illeromSave = save; // for the links without "download", which MainActivity finds out are files
  const ours = (a) => a.hasAttribute('download') && /^(blob:|data:|https:\/\/www\.illerom\.eu\/)/.test(a.href);
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (ours(this) && !this.isConnected) save(this.href, this.download); else click.call(this); };
  addEventListener('click', (e) => {
    const a = e.composedPath().find((x) => x instanceof HTMLAnchorElement);
    if (!a || e.defaultPrevented || !ours(a)) return;
    e.preventDefault();
    save(a.href, a.download);
  });
})();
