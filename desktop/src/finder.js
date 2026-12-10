/*
 * SavOffice for Mac — SavDrive in Finder: "Show in Finder" in the settings of SavDrive (window.SavOfficeDesktop.finder,
 * app-preload.js) connects to the WebDAV address of SavDrive (../../savdrive/dav/index.php) as Finder's Go › Connect to
 * Server does, then opens it: SavDrive shows under Locations, as a drive.
 *
 * - The page gives the address and the email, and a WebDAV password the first time (made for this Mac by SavDrive, shown
 *   nowhere): it is kept here, encrypted with the keychain of macOS (safeStorage), in HOME/drive-key.json, so that the next
 *   time the drive is connected again without asking. A password revoked in SavDrive is noticed before connecting
 *   ('auth'): the page then makes a new one.
 * - Only the WebDAV address of the site of the apps (ORIGIN/savdrive/dav/), never another one.
 * - macOS only for now: elsewhere the page shows the address to connect by hand.
 */
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { ipcMain, net, safeStorage, shell } = require('electron');
const env = require('./env');

const FILE = path.join(env.HOME, 'drive-key.json');
const MAC = process.platform === 'darwin';
const okUrl = (u) => typeof u === 'string' && u.startsWith(env.ORIGIN + '/savdrive/dav/') && !/[\s"\\]/.test(u);

// the keychain of macOS through safeStorage: the asynchronous calls of newer Electron, the older ones otherwise
const S = safeStorage;
const canCrypt = async () => (S.isAsyncEncryptionAvailable ? S.isAsyncEncryptionAvailable() : S.isEncryptionAvailable());
const enc = async (v) => (S.encryptStringAsync ? S.encryptStringAsync(v) : S.encryptString(v));
const dec = async (b) => { const r = S.decryptStringAsync ? await S.decryptStringAsync(b) : S.decryptString(b); return typeof r === 'string' ? r : r?.result ?? ''; };
async function readKey(user) {
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (j.user !== user || !(await canCrypt())) return null;
    return (await dec(Buffer.from(j.key, 'base64'))) || null;
  } catch { return null; }
}
async function saveKey(user, key) {
  if (!(await canCrypt())) return; // never in clear: the next time a new password is made
  try { fs.writeFileSync(FILE, JSON.stringify({ user, key: Buffer.from(await enc(key)).toString('base64') }), { mode: 0o600 }); } catch { /* not kept */ }
}
const forget = () => { try { fs.unlinkSync(FILE); } catch { /* none */ } };

const run = (cmd, args) => new Promise((ok) => execFile(cmd, args, { timeout: 120000 }, (err, out) => ok({ err, out: String(out || '') })));
/** Where that address is connected now ("/Volumes/SavDrive"), or null. */
async function mountedAt(url) {
  const { out } = await run('/sbin/mount', []);
  const want = url.replace(/\/+$/, '');
  for (const line of out.split('\n')) {
    const m = line.match(/^(\S+) on (.+) \((webdav|[^)]*webdav[^)]*)\)$/);
    if (m && m[1].replace(/\/+$/, '') === want) return m[2];
  }
  return null;
}
/** The password still works (a PROPFIND of the drive): 'ok', 'auth' (wrong or revoked), or 'net'. */
async function check(url, user, key) {
  try {
    const r = await net.fetch(url, { method: 'PROPFIND', headers: { Depth: '0', Authorization: 'Basic ' + Buffer.from(`${user}:${key}`).toString('base64') } });
    return r.status === 207 ? 'ok' : r.status === 401 ? 'auth' : 'net';
  } catch { return 'net'; }
}

/**
 * {url, user, key?}: connects SavDrive and opens it in Finder. Answers {ok: true} or {ok: false, error}: 'platform',
 * 'bad_request', 'need_key' (no password kept for this account: the page makes one and calls again with it), 'auth'
 * (the password does not work any more: the page makes a new one), 'net', 'failed'.
 */
async function show({ url, user, key } = {}) {
  if (!MAC) return { ok: false, error: 'platform' };
  if (!okUrl(url) || typeof user !== 'string' || !user) return { ok: false, error: 'bad_request' };
  const there = await mountedAt(url);
  if (there) { await shell.openPath(there); return { ok: true }; }
  const pass = typeof key === 'string' && key ? key : await readKey(user);
  if (!pass) return { ok: false, error: 'need_key' };
  const c = await check(url, user, pass);
  if (c !== 'ok') { if (c === 'auth') forget(); return { ok: false, error: c }; }
  if (key) await saveKey(user, key);
  // the same as Finder's Connect to Server; the password goes as an argument of the script, never inside its text
  const r = await run('/usr/bin/osascript', ['-e', 'on run argv', '-e', 'mount volume (item 1 of argv) as user name (item 2 of argv) with password (item 3 of argv)', '-e', 'end run', url, user, pass]);
  const at = await mountedAt(url);
  if (!at) return { ok: false, error: 'failed', detail: r.err ? String(r.err.message || '').slice(0, 200) : '' };
  await shell.openPath(at);
  return { ok: true };
}

/** Disconnects the drive (if connected) and forgets the password kept here. */
async function disconnect({ url } = {}) {
  if (!MAC || !okUrl(url)) return { ok: false };
  const at = await mountedAt(url);
  if (at) await run('/usr/sbin/diskutil', ['unmount', at]);
  forget();
  return { ok: true };
}

function register() {
  ipcMain.handle('desk-finder-show', (e, o) => show(o || {}));
  ipcMain.handle('desk-finder-off', (e, o) => disconnect(o || {}));
  ipcMain.handle('desk-finder-state', async (e, o) => ({ mac: MAC, connected: MAC && okUrl(o?.url) ? !!(await mountedAt(o.url)) : false, kept: MAC && !!(await readKey(String(o?.user || ''))) }));
}

module.exports = { register, show, disconnect };
