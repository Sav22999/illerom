/*
 * SavOffice for Mac, Windows and Linux — the icon of SavOffice in the menu bar (macOS) or in the tray (Windows, Linux),
 * in the Toolbox only, when the setting "tray" is on.
 *   a click        a small panel under the icon (traypanel/): the installed apps, to open them, with a search, as the grid
 *                  of the SavOffice button in the apps; the uploads going on; Open SavOffice, Quit
 *   right click    the same as a menu (on Linux the only way: most trays there give no click to the app)
 *   uploading      while SavDrive or SavPhotos upload files (uploads.js), a ring turns over the corner of the icon and its
 *                  tooltip says how far it is
 * The mark in colour, as the rules of the logo want (illerom.eu/savoffice/logos/); the ring over it is an exception chosen on
 * purpose. The pictures are drawn by tools/tray.js into tray/.
 */
const path = require('path');
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, screen } = require('electron');
const settings = require('./settings');
const uploads = require('./uploads');
const { lang } = require('./common');

const MAC = process.platform === 'darwin';
const DIR = path.join(__dirname, 'tray');
const W = {
  it: { show: 'Apri SavOffice', quit: 'Esci da SavOffice', left: '{app}: ancora {left} file su {n} ({pc}%)', none: 'Nessuna app installata' },
  en: { show: 'Open SavOffice', quit: 'Quit SavOffice', left: '{app}: {left} of {n} files left ({pc}%)', none: 'No app installed' },
};
const t = (k, v = {}) => W[lang()][k].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);

let tray = null, panel = null, deps = null, poll = null, spin = null, step = 0, hiddenAt = 0;
let busy = [], lastKey = '';
const pictures = new Map();
/** The picture of the icon: the mark of SavOffice in colour (null), or with the ring of the uploads at step n (0-7). */
function picture(n) {
  const name = (n === null ? 'tray' : `trayBusy`) + (MAC ? 'Mac' : '') + (n === null ? '' : n);
  if (!pictures.has(name)) pictures.set(name, nativeImage.createFromPath(path.join(DIR, name + '.png')));
  return pictures.get(name);
}

const pc = (u) => (u.size ? Math.min(99, Math.floor((u.sent / u.size) * 100)) : 0);
const nameOf = (slug) => deps.apps(true).find((a) => a.slug === slug)?.name || slug;
const upText = (u) => t('left', { app: nameOf(u.slug), left: u.left, n: u.n, pc: pc(u) });

/** What the panel shows. */
const state = () => ({
  lang: lang(),
  apps: deps.apps(),
  uploads: busy.map((u) => ({ ...u, name: nameOf(u.slug), pc: pc(u) })),
});

function menu() {
  const apps = deps.apps();
  return Menu.buildFromTemplate([
    { label: t('show'), click: () => deps.show() },
    ...(busy.length ? [{ type: 'separator' }, ...busy.map((u) => ({ label: upText(u), click: () => deps.open(u.slug) }))] : []),
    { type: 'separator' },
    ...(apps.length ? apps.map((a) => ({ label: a.name, click: () => deps.open(a.slug) })) : [{ label: t('none'), enabled: false }]),
    { type: 'separator' },
    { label: t('quit'), click: () => app.quit() },
  ]);
}

/** The uploads again (every 1.5 s): the ring, the tooltip, the menu, the panel. */
function refresh(force) {
  if (!tray) return;
  busy = uploads.active();
  const key = JSON.stringify(busy) + lang() + deps.apps().map((a) => a.slug).join();
  if (!force && key === lastKey) return;
  lastKey = key;
  const tip = busy.length ? ['SavOffice', ...busy.map(upText)].join('\n') : 'SavOffice';
  tray.setToolTip(tip);
  // the uploads: the ring turns over the icon while they last
  if (busy.length && !spin) spin = setInterval(() => { step = (step + 1) % 8; tray?.setImage(picture(step)); }, 120);
  if (!busy.length && spin) { clearInterval(spin); spin = null; tray.setImage(picture(null)); }
  if (process.platform === 'linux') tray.setContextMenu(menu());
  if (panel && !panel.isDestroyed()) panel.webContents.send('tray-state', state());
}

/** Under the icon (above it with a tray at the bottom of the screen), always inside the screen. */
function place() {
  const b = tray.getBounds(), [w, h] = panel.getSize();
  const known = b.width > 0 && b.height > 0;
  const at = known ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : screen.getCursorScreenPoint();
  const wa = screen.getDisplayNearestPoint(at).workArea;
  let x = Math.round(at.x - w / 2), y;
  if (at.y < wa.y + wa.height / 2) y = known ? b.y + b.height + 4 : wa.y + 8;
  else y = (known ? b.y : wa.y + wa.height) - h - 8;
  x = Math.max(wa.x + 8, Math.min(x, wa.x + wa.width - w - 8));
  y = Math.max(wa.y + 4, Math.min(y, wa.y + wa.height - h - 4));
  panel.setPosition(x, Math.round(y));
}

function makePanel() {
  panel = new BrowserWindow({
    width: 400, height: 420, show: false, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, title: 'SavOffice',
    ...(MAC ? { type: 'panel', vibrancy: 'popover', visualEffectState: 'active', backgroundColor: '#00000000', roundedCorners: true } : {}),
    webPreferences: { preload: path.join(__dirname, 'tray-preload.js'), contextIsolation: true, sandbox: true },
  });
  if (MAC) panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  panel.on('blur', () => { if (!panel.webContents.isDevToolsOpened()) { panel.hide(); hiddenAt = Date.now(); } });
  panel.on('closed', () => { panel = null; });
  panel.webContents.on('will-navigate', (e) => e.preventDefault());
  panel.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  panel.loadFile(path.join(__dirname, 'traypanel', 'index.html'));
}

function toggle() {
  if (panel && panel.isVisible()) { panel.hide(); return; }
  if (Date.now() - hiddenAt < 250) return; // the click on the icon that has just hidden it (it took the focus away)
  if (!panel) makePanel();
  const show = () => { place(); panel.show(); panel.focus(); panel.webContents.send('tray-shown', state()); };
  if (panel.webContents.isLoading()) panel.webContents.once('did-finish-load', show); else show();
}

function create() {
  tray = new Tray(picture(null));
  tray.setToolTip('SavOffice');
  if (process.platform === 'linux') tray.setContextMenu(menu());
  else {
    tray.on('click', toggle);
    tray.on('right-click', () => { panel?.hide(); tray.popUpContextMenu(menu()); });
  }
  lastKey = '';
  refresh(true);
  poll = setInterval(() => refresh(false), 1500);
}
function destroy() {
  clearInterval(poll); clearInterval(spin); poll = spin = null;
  panel?.destroy(); panel = null;
  tray?.destroy(); tray = null;
}

/** The icon there or not, as the setting says (again at every change of the settings). */
function apply() {
  const want = settings.get('tray') !== false;
  if (want && !tray) create();
  else if (!want && tray) destroy();
  else refresh(true);
}

/**
 * d: { apps(all?) → [{ slug, name, short }] (the installed ones in their order; all: the catalog), open(slug), show() }.
 */
function init(d) {
  deps = d;
  ipcMain.handle('tray-state', () => state());
  ipcMain.handle('tray-open', (e, slug) => { panel?.hide(); deps.open(String(slug)); });
  ipcMain.handle('tray-show', () => { panel?.hide(); deps.show(); });
  ipcMain.handle('tray-hide', () => { panel?.hide(); hiddenAt = 0; });
  ipcMain.handle('tray-quit', () => app.quit());
  ipcMain.handle('tray-size', (e, h) => {
    if (!panel || panel.isDestroyed()) return;
    const want = Math.max(160, Math.min(600, Math.round(+h || 0)));
    if (panel.getSize()[1] !== want) { panel.setSize(400, want); if (panel.isVisible()) place(); }
  });
  apply();
}

module.exports = { init, apply, toggle, refresh: () => refresh(true), get panel() { return panel; }, get tray() { return tray; } };
