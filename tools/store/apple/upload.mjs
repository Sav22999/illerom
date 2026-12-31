/**
 * Sends the pictures of compose.mjs to App Store Connect, to the version of each app that is being prepared:
 *   node tools/store/apple/upload.mjs <out dir> [app …]
 * It needs the key of App Store Connect, as native/apple/tools/appstore.sh: APPLE_API_KEY_ID, APPLE_API_ISSUER_ID and APPLE_API_KEY
 * (the path of the .p8). A group of pictures that is already there, the same and in the same order, is left as it is. It submits nothing.
 */
import { createHash, createPrivateKey, sign } from 'node:crypto';
import fs from 'node:fs';
import { join } from 'node:path';
import { app } from '../../../native/facts.mjs';

const [OUT, ...only] = process.argv.slice(2), { APPLE_API_KEY_ID: kid, APPLE_API_ISSUER_ID: iss, APPLE_API_KEY } = process.env;
if (!OUT || !kid || !iss || !APPLE_API_KEY) { console.error('Usage: APPLE_API_KEY_ID=… APPLE_API_ISSUER_ID=… APPLE_API_KEY=<path> node tools/store/apple/upload.mjs <out dir> [app …]'); process.exit(1); }
const key = createPrivateKey(fs.readFileSync(APPLE_API_KEY)), b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
let token = '', until = 0;
function bearer() {
  const now = Math.floor(Date.now() / 1000);
  if (now > until - 60) {
    until = now + 900;
    const h = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: until, aud: 'appstoreconnect-v1' })}`;
    token = `${h}.${sign('sha256', Buffer.from(h), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
  }
  return token;
}
async function api(method, path, body) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + path, { method, headers: { Authorization: 'Bearer ' + bearer(), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  const text = await r.text(), j = text ? JSON.parse(text) : {};
  if (!r.ok) throw Object.assign(new Error(`${method} ${path} ${r.status} ${(j.errors || []).map((e) => `${e.code}: ${e.detail}`).join(' | ')}`), { status: r.status });
  return j;
}
const LOC = { en: 'en-GB', it: 'it', es: 'es-ES', de: 'de-DE', fr: 'fr-FR', pt: 'pt-BR', zh: 'zh-Hans', ru: 'ru', ar: 'ar-SA' };
const KIND = { iphone: ['IOS', 'APP_IPHONE_67'], ipad: ['IOS', 'APP_IPAD_PRO_3GEN_129'], mac: ['MAC_OS', 'APP_DESKTOP'] };
/** The states of a version whose pictures can be changed: with Apple, or already published, it takes none. */
const OPEN = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'], waits = new Set();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), md5 = (b) => createHash('md5').update(b).digest('hex');
const again = async (f) => { for (let k = 0; ; k++) try { return await f(); } catch (e) { if (k > 3 || (e.status && e.status < 500 && e.status !== 429 && e.status !== 409)) throw e; if (e.status === 409 && k > 1) throw e; await sleep(3000 * (k + 1)); } };
const idOf = (slug) => app(slug)?.id || 'com.saverio.' + slug.replace(/-/g, ''); // DiscHop has the id of its old name
const apps = (await api('GET', '/v1/apps?limit=50&fields[apps]=bundleId')).data; let bad = 0, sent = 0, same = 0;
for (const slug of only.length ? only : fs.readdirSync(OUT)) {
  const its = apps.find((a) => a.attributes.bundleId === idOf(slug)).id, versions = (await api('GET', `/v1/apps/${its}/appStoreVersions`)).data;
  for (const lang of fs.readdirSync(join(OUT, slug))) for (const device of fs.readdirSync(join(OUT, slug, lang))) {
    const [platform, type] = KIND[device], dir = join(OUT, slug, lang, device), v = versions.find((x) => x.attributes.platform === platform && OPEN.includes(x.attributes.appVersionState)), files = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort().slice(0, 10);
    if (!v) { waits.add(`${slug} ${platform === 'IOS' ? 'iPhone and iPad' : 'Mac'}`); continue; }
    try {
      const locs = (await again(() => api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations?limit=50`))).data;
      const loc = locs.find((l) => l.attributes.locale === LOC[lang]) || (lang === 'en' && locs.find((l) => l.attributes.locale.startsWith('en')));
      if (!loc) throw new Error('no locale, there are ' + locs.map((l) => l.attributes.locale));
      const sets = (await again(() => api('GET', `/v1/appStoreVersionLocalizations/${loc.id}/appScreenshotSets?limit=50`))).data;
      let set = sets.find((s) => s.attributes.screenshotDisplayType === type);
      const have = set ? (await again(() => api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots?limit=20`))).data : [];
      const data = files.map((f) => fs.readFileSync(join(dir, f))), sums = data.map(md5);
      if (have.length === files.length && have.every((h, i) => h.attributes.sourceFileChecksum === sums[i] && h.attributes.assetDeliveryState?.state !== 'FAILED')) { same += files.length; continue; }
      for (const h of have) await again(() => api('DELETE', '/v1/appScreenshots/' + h.id));
      set ||= (await again(() => api('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: type }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } } } } }))).data;
      for (const [i, f] of files.entries()) {
        const shot = (await again(() => api('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: f, fileSize: data[i].length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } } } }))).data;
        for (const o of shot.attributes.uploadOperations) await again(async () => { const r = await fetch(o.url, { method: o.method, headers: Object.fromEntries(o.requestHeaders.map((h) => [h.name, h.value])), body: data[i].subarray(o.offset, o.offset + o.length) }); if (!r.ok) throw new Error('upload ' + r.status); });
        await again(() => api('PATCH', '/v1/appScreenshots/' + shot.id, { data: { type: 'appScreenshots', id: shot.id, attributes: { uploaded: true, sourceFileChecksum: sums[i] } } })); sent++;
      }
      console.log('sent', slug, lang, device, files.length);
    } catch (e) { bad++; console.log('PROBLEM', slug, lang, device, e.message.slice(0, 300)); }
  }
}
console.log(`sent ${sent}, already there ${same}, problems ${bad}`);
if (waits.size) console.log('no version takes pictures now: ' + [...waits].join(', '));
process.exit(bad ? 1 : 0);
