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
const code = readdirSync(root + 'assets').filter((f) => f.endsWith('.js') && !['i18n.js', 'i18n-work.js', 'icons.js'].includes(f)).map((f) => readFileSync(root + 'assets/' + f, 'utf8')).join('\n');
const words = new Set([...code.matchAll(/'([a-z][a-z_0-9]*)'/g)].map((m) => m[1]));
for (const [, k] of code.matchAll(/\bt\('([a-z_0-9]+)'\s*[,)]/g)) if (!(k in texts[first])) bad.push(`${k}: used, but there is no text`);
const php = ['api/index.php', ...readdirSync(root + 'lib').filter((f) => f.endsWith('.php') && !/ \d/.test(f)).map((f) => 'lib/' + f)].map((f) => readFileSync(root + f, 'utf8')).join('\n');
for (const [, k] of php.matchAll(/\bfail\('([a-z_]+)'/g)) if (!('err_' + k in texts[first])) bad.push(`err_${k}: the API answers it, but there is no text`);
const dynamic = /^(err_|kind_|role_|job_|al_|tag_|st_kitchen|st_bar|st_none|shape_|pay_|line_|ad_find_|ad_(requests|users|venues)$|req_(pending|approved|rejected_s)$)/;
for (const k of Object.keys(texts[first])) if (!words.has(k) && !dynamic.test(k)) bad.push(`${k}: never used`);
console.log(bad.length ? bad.join('\n') : `${Object.keys(texts[first]).length} texts in ${1 + others.length} languages: all fine`);
process.exit(bad.length ? 1 : 0);
