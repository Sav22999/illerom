/**
 * The pictures of the apps for the App Store, from the captures of capture.mjs:
 *   node tools/store/apple/compose.mjs <base url> <raw dir> <out dir> [app …] [--devices=iphone,ipad,mac] [--langs=en,it,…]
 * Writes <out dir>/<app>/<lang>/<device>/<n>-<name>.jpg, in the order of the texts, at the sizes App Store Connect asks for: iPhone 6.9"
 * 1320 x 2868, iPad 13" 2064 x 2752, Mac 2880 x 1800 (JPEG: the App Store refuses pictures with transparency).
 * Titles and lines: those of Google Play (../games/store.json and ../apps/<app>/store.json) and, for the apps that have none there,
 * store.json, where the colours and the type of every app are (and in "skip" the captures left out); the look: frame.html. The base url serves this repository.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { browser, sleep } from './chrome.mjs';

const HERE = dirname(new URL(import.meta.url).pathname), args = process.argv.slice(2);
const opt = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3).split(',');
const [BASE, RAW, OUT, ...ONLY] = args.filter((a) => !a.startsWith('--'));
if (!OUT) { console.error('Usage: node tools/store/apple/compose.mjs <base url> <raw dir> <out dir> [app …]'); process.exit(1); }
const SIZE = { iphone: [1320, 2868], ipad: [2064, 2752], mac: [2880, 1800] };
const read = (f) => JSON.parse(readFileSync(join(HERE, f), 'utf8'));
const looks = read('store.json'), games = read('../games/store.json');

/** The texts of one app in one language: [{raw, title, sub}], or null when it has none in it. */
function texts(app, lang) {
  const own = looks[app].shots ? looks[app] : games[app] || read(`../apps/${app}/store.json`);
  const say = (v) => (typeof v === 'string' ? (lang === 'en' ? v : null) : v[lang]);
  const list = own.shots.map((s, i) => { const tr = lang !== 'en' && own.i18n?.[lang]?.shots[i]; return tr ? { raw: s.raw, ...tr } : { raw: s.raw, title: say(s.title), sub: say(s.sub) }; });
  return list.every((s) => s.title) ? list.filter((s) => !looks[app].skip?.includes(s.raw)) : null;
}

const work = [];
for (const app of ONLY.length ? ONLY : Object.keys(looks)) for (const lang of opt('langs') || ['en', 'it', 'es', 'de', 'fr', 'pt', 'zh', 'ru', 'ar']) {
  const list = texts(app, lang);
  if (list) for (const device of opt('devices') || Object.keys(SIZE)) {
    let n = 0;
    for (const s of list) { const img = join(RAW, app, lang, device, s.raw + '.png'); if (existsSync(img)) work.push({ app, lang, device, img, n: ++n, ...s }); }
  }
}
let bad = 0;
while (work.length) { // a few pictures for each Chrome
  const some = work.splice(0, 12), { send, quit } = await browser();
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId);
    await s('Page.enable');
    await s('Page.navigate', { url: `${BASE}/tools/store/apple/frame.html` });
    await sleep(900);
    for (const j of some) {
      const [width, height] = SIZE[j.device], file = join(OUT, j.app, j.lang, j.device, `${j.n}-${j.raw.replace(/^\d-/, '')}.jpg`);
      await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      const cfg = { device: j.device, name: looks[j.app].name, look: looks[j.app].look, title: j.title, sub: j.sub, lang: j.lang, img: 'data:image/png;base64,' + readFileSync(j.img).toString('base64') };
      const r = await s('Runtime.evaluate', { expression: `render(${JSON.stringify(cfg)})`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      if (!r.result.value) { bad++; console.error('TOO LONG', j.app, j.lang, j.device, j.title); }
      const { data } = await s('Page.captureScreenshot', { format: 'jpeg', quality: 92, clip: { x: 0, y: 0, width, height, scale: 1 } });
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log('made', j.app, j.lang, j.device, j.n);
    }
  } finally { await quit(); }
}
process.exit(bad ? 1 : 0);
