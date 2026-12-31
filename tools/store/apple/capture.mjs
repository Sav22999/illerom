/**
 * Captures of the apps in the three sizes of the App Store, as the app for Apple shows them:
 *   node tools/store/apple/capture.mjs <base url> <raw dir> <shots.json> [--devices=iphone,ipad,mac] [--only=<app>[/<lang>[/<name>]]]
 * Writes <raw dir>/<app>/<lang>/<device>/<name>.png, only the page: the clock, the island and the window are drawn by compose.mjs.
 * --devices=android: the same shots as the app for Android shows them, in <raw dir>/<app>/<lang>/<name>.png, for ../games/compose.mjs and ../apps/compose.mjs.
 * Each shot: {app, lang, name, path, login: {email, password}, cookies: {name: value}, storage: {key: value}, setup: "js run in the page", wait, after (ms),
 * devices: {mac: {setup: …}} (what changes on one device)}.
 * The base url is a local copy with sample data, never the real site: the shots sign in.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { browser, sleep } from './chrome.mjs';

/** The page inside each device, in points: the screen of the 6.9" iPhone and of the 13" iPad without the bar with the clock, a window on the Mac. */
export const DEVICES = {
  iphone: { width: 440, height: 894, scale: 3, touch: true, insets: { top: 0, bottom: 34, left: 0, right: 0 }, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)' },
  ipad: { width: 1032, height: 1344, scale: 2, touch: true, insets: { top: 0, bottom: 20, left: 0, right: 0 }, ua: 'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)' },
  android: { width: 412, height: 915, scale: 2.625, touch: true, insets: { top: 0, bottom: 0, left: 0, right: 0 }, ua: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' },
  mac: { width: 1280, height: 772, scale: 2, touch: false, insets: { top: 0, bottom: 0, left: 0, right: 0 }, ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)' },
};
const opt = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const [BASE, OUT, LIST] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!LIST) { console.error('Usage: node tools/store/apple/capture.mjs <base url> <raw dir> <shots.json>'); process.exit(1); }
const only = opt('only')?.split('/') || [], devices = (opt('devices') || 'iphone,ipad,mac').split(',');
const SHELL = readFileSync(new URL('../../../native/apple/Shell/page.js', import.meta.url), 'utf8').replace("'https://www.illerom.eu'", 'location.origin');
const AT_ONCE = +(process.env.AT_ONCE || 5);
const folder = (sh, device) => join(OUT, sh.app, sh.lang, device === 'android' ? '' : device);
/** What an app adds to the user agent, as its MainActivity.java: prism-mine → PrismMineApp/Android. */
const NAMES = { dischop: 'DiscHop', faceguess: 'FaceGuess', foodtrack: 'FoodTrack', letterhop: 'LetterHop', mycurriculum: 'MyCurriculum', openbistro: 'OpenBistro', thinkhop: 'ThinkHop' };
const appName = (slug) => (NAMES[slug] || slug.replace(/(^|-)(.)/g, (m, d, c) => c.toUpperCase())) + 'App/Android SavAccount';

/** A Chrome of its own for every shot: nothing of a page, an account or a setting reaches the next one. */
async function shoot(shot, device) {
  const d = DEVICES[device], sh = { ...shot, ...(shot.devices?.[device] || {}) }, dir = folder(sh, device);
  const { send, quit } = await browser();
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId);
    const js = async (code) => {
      const r = await Promise.race([s('Runtime.evaluate', { expression: `(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); ${code} })()`, awaitPromise: true, returnByValue: true }), sleep(40000).then(() => ({ late: true }))]);
      if (r.late) throw new Error('timeout');
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    await s('Page.enable');
    await s('Emulation.setDeviceMetricsOverride', { width: d.width, height: d.height, deviceScaleFactor: d.scale, mobile: d.touch, screenWidth: d.width, screenHeight: d.height });
    if (d.touch) await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await s('Emulation.setSafeAreaInsetsOverride', { insets: d.insets }).catch(() => {});
    await s('Emulation.setFocusEmulationEnabled', { enabled: true });
    await s('Emulation.setUserAgentOverride', { userAgent: device === 'android' ? `${d.ua} ${appName(sh.app)}` : `${d.ua} Safari/605.1.15 IlleromApp/iOS 1.0.0`, acceptLanguage: sh.lang });
    await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: sh.dark ? 'dark' : 'light' }] });
    // what the app gives to every page (no donations, no Google…): the same script, with nobody to answer behind it
    if (device !== 'android') await s('Page.addScriptToEvaluateOnNewDocument', { source: `{ const APP = { slug: '${sh.app}', notifications: 'granted' };
      window.webkit = { messageHandlers: { illerom: { postMessage: async () => null } } };
      ${SHELL} }` });
    const origin = `${BASE}/${sh.app}/`;
    await s('Page.navigate', { url: origin + 'favicon.ico' });
    await sleep(500);
    await js(`for (const [k, v] of Object.entries(${JSON.stringify(sh.storage || {})})) localStorage.setItem(k, v);`);
    if (sh.login) {
      const r = await js(`return (await fetch('${origin}api/?r=auth.login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(sh.login))} })).status;`);
      if (r !== 200) throw new Error('sign-in: ' + r);
    }
    for (const [name, value] of Object.entries(sh.cookies || {})) await s('Network.setCookie', { name, value, url: origin });
    await s('Page.navigate', { url: origin + (sh.path || '') });
    await sleep(sh.wait ?? 3000);
    // a slow computer: the grey shapes of a page that is still loading are not a picture of it
    for (let i = 0; i < 30 && await js(`return !!document.querySelector('sav-skeleton, [class*="skel"], [class^="sk-"], .loading');`); i++) await sleep(500);
    if (sh.setup) { await js(sh.setup); await sleep(sh.after ?? 1200); }
    // the links in the page have the address of the site, not the one of this copy
    await js(`const real = (v) => v.replaceAll('${BASE}', 'https://www.illerom.eu').replaceAll('${BASE.replace(/^\w+:\/\//, '')}', 'www.illerom.eu');
      const fix = (r) => { for (const n of r.childNodes) { if (n.nodeType === 3 && real(n.data) !== n.data) n.data = real(n.data); if (typeof n.value === 'string' && real(n.value) !== n.value) n.value = real(n.value); fix(n); if (n.shadowRoot) fix(n.shadowRoot); } };
      fix(document.body);`);
    const { data } = await Promise.race([s('Page.captureScreenshot', { format: 'png' }), sleep(20000).then(() => { throw new Error('no picture'); })]);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, sh.name + '.png'), Buffer.from(data, 'base64'));
    console.log('shot', sh.app, sh.lang, device, sh.name);
  } finally { await quit(); }
}

const work = JSON.parse(readFileSync(LIST, 'utf8')).filter((s) => (!only[0] || s.app === only[0]) && (!only[1] || s.lang === only[1]) && (!only[2] || s.name === only[2]))
  .flatMap((s) => devices.map((d) => [s, d])).filter(([s, d]) => process.env.AGAIN || !existsSync(join(folder(s, d), s.name + '.png')));
let bad = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let j; (j = work.shift());) {
    for (let k = 0; ; k++) { try { await shoot(...j); break; } catch (e) { if (k < 1) continue; bad++; console.error('FAILED', j[0].app, j[0].lang, j[1], j[0].name, e.message.slice(0, 200)); break; } }
  }
}));
process.exit(bad ? 1 : 0);
