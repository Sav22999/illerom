/*
 * The apps of Illerom for Windows and Linux: the pages of one app of the site in a window of its own. Which app it is, its
 * colours and its version are in app.json (tools/prepare.mjs, from ../apps.json). What the pages see is in preload.js.
 */
const { app, BrowserWindow, Menu, Notification, dialog, nativeTheme, screen, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const APP = require('./app.json');
const { check } = require('./updater');

const SITE = 'https://www.illerom.eu';
const HOME = `${SITE}/${APP.slug}/`;
const START = SITE + APP.start;
const OFFLINE = path.join(__dirname, 'offline.html');
const TESTING = !!process.env.ILLEROM_USERDATA; // tools/smoke.mjs: a profile of its own, no updates

app.setName(APP.name);
if (TESTING) app.setPath('userData', process.env.ILLEROM_USERDATA);
if (process.platform === 'win32') app.setAppUserModelId(APP.id);
if (!app.requestSingleInstanceLock()) app.quit();

const it = () => app.getLocale().toLowerCase().startsWith('it');
const t = (en, italian) => (it() ? italian : en);
const background = () => (nativeTheme.shouldUseDarkColors ? APP.dark : APP.light);
let win = null;

// ------------------------------------------------------------------ where a link goes

const parse = (u) => { try { return new URL(u); } catch { return null; } };
/** The pages of the app. Those for the customers of a venue of OpenBistro open in the browser, as they see them. */
const ours = (u) => { const x = parse(u); return !!x && x.origin === SITE && x.pathname.startsWith(`/${APP.slug}/`) && !APP.outside.some((p) => x.pathname.startsWith(p)); };
/** Signing in with SavAccount goes to its page and comes back. */
const signIn = (u) => { const x = parse(u); return !!x && x.protocol === 'https:' && (x.hostname === 'savaccount.eu' || x.hostname.endsWith('.savaccount.eu')); };
const outside = (u) => {
  const x = parse(u);
  if (!x || !['https:', 'http:', 'mailto:', 'tel:'].includes(x.protocol)) return;
  if (TESTING) fs.appendFileSync(path.join(app.getPath('userData'), 'opened.txt'), x.href + '\n'); else shell.openExternal(x.href);
};

// ------------------------------------------------------------------ the window, where it was left

const PLACE = () => path.join(app.getPath('userData'), 'window.json');
function place() {
  const usual = { width: 1280, height: 860 };
  try {
    const p = JSON.parse(fs.readFileSync(PLACE(), 'utf8'));
    const seen = screen.getAllDisplays().some(({ workArea: a }) => p.x < a.x + a.width - 80 && p.x + p.width > a.x + 80 && p.y >= a.y - 10 && p.y < a.y + a.height - 80);
    return seen ? p : { ...usual, maximized: p.maximized }; // that screen is not there any more
  } catch { return usual; }
}
function remember() {
  if (!win || win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
  try { fs.writeFileSync(PLACE(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch { /* the next start uses the usual size */ }
}

function open() {
  const { maximized, ...bounds } = place();
  win = new BrowserWindow({
    ...bounds, minWidth: 380, minHeight: 520, show: false, title: APP.name, backgroundColor: background(), autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon: path.join(__dirname, '..', 'icons', APP.slug, '256x256.png') } : {}),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true },
  });
  if (maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  let later = 0;
  for (const e of ['resize', 'move', 'maximize', 'unmaximize']) win.on(e, () => { clearTimeout(later); later = setTimeout(remember, 400); });
  win.on('close', remember);
  win.on('closed', () => { win = null; });
  win.on('page-title-updated', (e, title) => { if (!title) e.preventDefault(); });

  const page = win.webContents;
  page.setWindowOpenHandler(({ url }) => {
    if (signIn(url)) page.loadURL(url); else outside(url);
    return { action: 'deny' };
  });
  const leave = (e, url) => { if (ours(url) || signIn(url)) return; e.preventDefault(); outside(url); };
  page.on('will-navigate', (e) => leave(e, e.url));
  page.on('will-redirect', (e) => { if (e.isMainFrame) leave(e, e.url); });
  // without a connection (and nothing kept by the page to work offline): what happened, and a button to try again
  page.on('did-fail-load', (e, code, text, url, main) => { if (main && code !== -3) win?.loadFile(OFFLINE, { query: { to: ours(url) ? url : START, lang: it() ? 'it' : 'en', colour: APP.accent } }); });
  page.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit') win?.loadURL(START); });
  page.on('context-menu', (e, p) => {
    const items = [
      ...p.dictionarySuggestions.map((s) => ({ label: s, click: () => page.replaceMisspelling(s) })),
      ...(p.dictionarySuggestions.length ? [{ type: 'separator' }] : []),
      ...(p.isEditable ? [{ role: 'cut', label: t('Cut', 'Taglia') }] : []),
      ...(p.isEditable || p.selectionText ? [{ role: 'copy', label: t('Copy', 'Copia') }] : []),
      ...(p.isEditable ? [{ role: 'paste', label: t('Paste', 'Incolla') }, { role: 'selectAll', label: t('Select all', 'Seleziona tutto') }] : []),
    ];
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
  win.loadURL(START);
}

// ------------------------------------------------------------------ the menu (Alt shows it) and its shortcuts

function menu() {
  const page = () => win?.webContents;
  const history = () => page()?.navigationHistory;
  return Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: t('File', 'File'), submenu: [
      { label: t('Print…', 'Stampa…'), accelerator: 'CmdOrCtrl+P', click: () => page()?.executeJavaScript('print()') },
      { type: 'separator' }, { role: 'quit', label: t('Quit', 'Esci') },
    ] },
    { role: 'editMenu', label: t('Edit', 'Modifica') },
    { label: t('View', 'Vista'), submenu: [
      { label: t('Back', 'Indietro'), accelerator: 'Alt+Left', click: () => { if (history()?.canGoBack()) history().goBack(); } },
      { label: t('Forward', 'Avanti'), accelerator: 'Alt+Right', click: () => { if (history()?.canGoForward()) history().goForward(); } },
      { label: t('First page', 'Pagina iniziale'), accelerator: 'Alt+Home', click: () => win?.loadURL(START) },
      { role: 'reload', label: t('Reload', 'Ricarica') }, { type: 'separator' },
      { role: 'resetZoom', label: t('Actual size', 'Dimensioni reali') }, { role: 'zoomIn', label: t('Zoom in', 'Ingrandisci') }, { role: 'zoomOut', label: t('Zoom out', 'Riduci') },
      { type: 'separator' }, { role: 'togglefullscreen', label: t('Full screen', 'Schermo intero') },
    ] },
    { label: t('Help', 'Aiuto'), submenu: [
      { label: t('Check for updates…', 'Cerca aggiornamenti…'), click: () => check({ asked: true, ...tell() }) },
      { label: `Illerom`, click: () => outside(`${SITE}/${it() ? 'it' : 'en'}/`) },
      { label: t(`About ${APP.name}`, `Informazioni su ${APP.name}`), click: () => dialog.showMessageBox(win, { type: 'info', title: APP.name, message: `${APP.name} ${APP.version}`, detail: `${t('Free and open source, part of Illerom.', 'Gratis e open source, parte di Illerom.')}\n© Saverio Morelli · illerom.eu`, buttons: ['OK'] }) },
    ] },
  ]);
}

/** What the updater says, in the language of the system. */
const tell = () => ({ t, window: () => win, outside, notify: (title, body, click) => { if (!Notification.isSupported()) return; const n = new Notification({ title, body }); n.on('click', click); n.show(); } });

app.on('second-instance', () => { if (!win) return open(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); });
app.on('window-all-closed', () => app.quit());
app.on('web-contents-created', (e, c) => c.on('will-attach-webview', (x) => x.preventDefault()));

app.whenReady().then(() => {
  const s = session.defaultSession;
  // a browser like the others, plus the name of the app
  s.setUserAgent(s.getUserAgent().replace(/ Electron\/\S+/, '').replace(new RegExp(` ${APP.package}/\\S+| ${APP.name}/\\S+`, 'g'), '') + ` ${APP.name}App/Desktop ${APP.version}`);
  // what the pages of the app may use without asking: nothing that sees, hears or finds the person
  const may = new Set(['clipboard-sanitized-write', 'fullscreen', 'screen-wake-lock', 'notifications', 'persistent-storage']);
  s.setPermissionRequestHandler((c, what, answer, d) => answer(may.has(what) && ours(d.requestingUrl || c.getURL())));
  s.setPermissionCheckHandler((c, what, origin) => may.has(what) && parse(origin)?.origin === SITE);
  Menu.setApplicationMenu(menu());
  nativeTheme.on('updated', () => win?.setBackgroundColor(background()));
  open();
  if (!TESTING && app.isPackaged) setTimeout(() => check(tell()), 15000);
});
