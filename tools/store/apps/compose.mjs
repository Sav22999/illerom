/**
 * The Google Play phone screenshots of the Illerom apps that are not part of the games set (ThinkHop, FoodTrack, Giftwise,
 * MyCurriculum, Fucina, Forkville), from the phone captures made by ../capture.mjs (412 × 915 at 2.625×):
 *   node tools/store/apps/compose.mjs <base url> <raw dir> <app> [lang]
 * Writes <app>/android/store/<en-GB|it-IT>/phone-<n>-<name>.png (1080 × 1920). Every app has a look of its own:
 * tools/store/apps/<app>/frame.html draws it (window.render(o), like ../games/frame.html) and
 * tools/store/apps/<app>/store.json holds its texts and colours:
 *   { "name": "...", "colors": {...}, "shots": [{ "raw": "1-home", "title": "...", "sub": "..." }, ...], ...anything else }
 * (titles per language: "title": {"en": "...", "it": "..."} works too). The phone is the same for every app: generic, no
 * notch, its screen exactly as tall as the capture (412:915). The base url serves this repository, or a copy with the
 * same folders (frame.html, fonts and icons of the app).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';

const [, , BASE, RAW, APP, LANG = 'en'] = process.argv;
if (!BASE || !RAW || !APP) { console.error('Usage: node tools/store/apps/compose.mjs <base url> <raw dir> <app> [lang]'); process.exit(1); }
const HERE = dirname(new URL(import.meta.url).pathname), ROOT = join(HERE, '..', '..', '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = +process.env.STORE_PORT || 9700 + Math.floor(Math.random() * 250);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = (f) => 'data:image/png;base64,' + readFileSync(f).toString('base64');
const pick = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v[LANG] ?? v.en : v);

const profile = join(process.env.STORE_TMP || tmpdir(), 'apps-store-compose-' + PORT);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let ws, seq = 0;
const pending = new Map();
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++seq; pending.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
for (let i = 0; i < 50 && !ws; i++) { try { ws = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); } catch { await sleep(200); } }
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data), p = m.id && pending.get(m.id); if (p) { pending.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); } });
const { targetId } = await send('Target.createTarget', { url: 'about:blank', background: false });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const s = (m, p) => send(m, p, sessionId);
await s('Page.enable');
await s('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
await s('Page.navigate', { url: `${BASE}/tools/store/apps/${APP}/frame.html` });
await sleep(1500);

const conf = JSON.parse(readFileSync(join(HERE, APP, 'store.json'), 'utf8'));
const icon = [join(ROOT, APP, 'icons', 'icon-512.png'), join(ROOT, APP, 'assets', 'icons', 'icon-512.png'), join(ROOT, APP, 'android', 'store', 'icon-512.png')].find(existsSync);
const out = join(ROOT, APP, 'android', 'store', LANG === 'it' ? 'it-IT' : 'en-GB');
mkdirSync(out, { recursive: true });
let n = 0;
async function draw(cfg, name) {
  const r = await s('Runtime.evaluate', { expression: `render(${JSON.stringify(cfg)})`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  const { data: png } = await s('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1080, height: 1920, scale: 1 } });
  const file = join(out, `phone-${++n}-${name}.png`);
  writeFileSync(file, Buffer.from(png, 'base64'));
  console.log('made', file.replace(ROOT + '/', ''));
}
const base = { ...conf, shots: undefined, credit: undefined, lang: LANG, count: conf.shots.length, name: pick(conf.name), icon: icon ? data(icon) : '' };
for (const [i, sh] of conf.shots.entries()) {
  const img = join(RAW, APP, LANG, sh.raw + '.png');
  if (!existsSync(img)) { console.error('missing', img); continue; }
  await draw({ ...base, ...sh, kind: 'shot', index: i, title: pick(sh.title), sub: pick(sh.sub), image: data(img) }, sh.raw.replace(/^\d+-/, ''));
}
// the last picture says who made the app, as in the games: "credit" in store.json = { tagline, facts: [...], url }
// (texts per language allowed); frame.html draws it in render({kind: 'credit', …}) with the photo, the name
// Saverio Morelli and the Illerom wordmark (WORDMARK in ../games/frame.html)
if (conf.credit) {
  const c = conf.credit;
  await draw({ ...base, kind: 'credit', tagline: pick(c.tagline), facts: (pick(c.facts) || []).map(pick), url: c.url || `illerom.eu/${APP}`,
    photo: data(join(HERE, '..', 'saverio.png')), maker: 'Saverio Morelli', by: LANG === 'it' ? 'Sviluppata da' : 'Developed by',
    under: LANG === 'it' ? 'Illerom · progetti aperti' : 'Illerom · open projects' }, 'credit');
}
ws.close();
chrome.kill('SIGKILL');
await sleep(300);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* left */ }
process.exit(0);
