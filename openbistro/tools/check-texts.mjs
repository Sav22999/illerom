/** Checks the texts of the app: the same keys and placeholders in every language, nothing used without a text, no error of the API without one. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {} } });
const root = fileURLToPath(new URL('..', import.meta.url));
const { texts } = await import('../assets/i18n.js');
const bad = [];
const [first, ...others] = Object.keys(texts);
const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
for (const l of others) {
  for (const k of new Set([...Object.keys(texts[first]), ...Object.keys(texts[l])])) {
    if (!(k in texts[first]) || !(k in texts[l])) bad.push(`${k}: only in one language`);
    else if (holes(texts[first][k]) !== holes(texts[l][k])) bad.push(`${k}: different placeholders`);
  }
}
const source = readFileSync(root + 'assets/i18n-work.js', 'utf8'), once = new Set();
for (const [, k] of source.matchAll(/\b([a-z][a-z_0-9-]*)'?: \['/g)) { if (once.has(k)) bad.push(`${k}: written twice in i18n-work.js`); once.add(k); }
const code = readdirSync(root + 'assets').filter((f) => f.endsWith('.js') && !['i18n.js', 'i18n-work.js', 'icons.js'].includes(f)).map((f) => readFileSync(root + 'assets/' + f, 'utf8')).join('\n');
const words = new Set([...code.matchAll(/'([a-z][a-z_0-9]*)'/g)].map((m) => m[1]));
for (const [, k] of code.matchAll(/\bt\('([a-z_0-9]+)'\s*[,)]/g)) if (!(k in texts[first])) bad.push(`${k}: used, but there is no text`);
const php = ['api/index.php', ...readdirSync(root + 'lib').filter((f) => f.endsWith('.php') && !/ \d/.test(f)).map((f) => 'lib/' + f)].map((f) => readFileSync(root + f, 'utf8')).join('\n');
const outside = ['key_missing', 'key_invalid', 'scope_missing', 'guest_off', 'book_too_many', 'phone_required', 'slot_taken', 'booking_over']; // only other programs and the public pages meet these
for (const k of new Set([...php.matchAll(/\bfail\('([a-z_]+)'/g)].map((m) => m[1]))) if (!outside.includes(k) && !('err_' + k in texts[first])) bad.push(`err_${k}: the API answers it, but there is no text`);
const dynamic = /^(err_|kind_|role_|job_|al_|tag_|st_kitchen|st_bar|st_none|shape_|pay_|slip_|line_|sc_|ev_|ic_|qr_mode_|look_|span_|file_|ad_find_|ad_(requests|users|venues|rules)$|ad_rule_\w+_w$|ad_opens_|ad_limit_(rule|own)$|rule_|no_(open|mine)_|req_(pending|approved|rejected_s)$)/;
for (const k of Object.keys(texts[first])) if (!words.has(k) && !dynamic.test(k)) bad.push(`${k}: never used`);
// the guides: what they call by name is written on a button or a field of the app, in the same language
const [helpEn, helpIt] = readFileSync(root + 'lib/help.php', 'utf8').split("\n    'it' => [");
for (const [l, s] of [['en', helpEn], ['it', helpIt]]) {
  const labels = new Set(Object.values(texts[l]));
  for (const x of new Set([...s.matchAll(/<b>([^<…]+)<\/b>/g)].map((m) => m[1]))) if (!labels.has(x)) bad.push(`help.php (${l}): the app has nothing called “${x}”`);
}
// the bill sent by email is written by PHP: the same words as the one that is printed
const [slipEn, slipIt] = /const SLIP_TEXT = \[([\s\S]*?)\n\];/.exec(readFileSync(root + 'lib/slip.php', 'utf8'))[1].split("\n    'it' => [");
for (const [l, s] of [['en', slipEn], ['it', slipIt]]) for (const [, k, x] of s.matchAll(/'([a-z_]+)' => '([^']*)'/g)) if (texts[l][k] !== x) bad.push(`slip.php (${l}): ${k} is not “${texts[l][k]}”`);
// the versions: newest first, each with its day and the same things said in both languages
const log = JSON.parse(readFileSync(root + 'changelog.json', 'utf8'));
const num = (v) => v.split('.').reduce((n, x) => n * 1000 + Number(x), 0);
log.forEach((c, i) => {
  if (!/^\d+\.\d+\.\d+$/.test(c.v) || !/^\d{4}-\d\d-\d\d$/.test(c.date) || !c.items.length || c.items.some((x) => x.length !== 2 || !x[0] || !x[1])) bad.push(`changelog.json: ${c.v} is not complete`);
  if (i && num(c.v) >= num(log[i - 1].v)) bad.push(`changelog.json: ${c.v} is out of order`);
});
console.log(bad.length ? bad.join('\n') : `${Object.keys(texts[first]).length} texts in ${1 + others.length} languages: all fine`);
process.exit(bad.length ? 1 : 0);
