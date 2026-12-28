/** Checks that every icon is in the files of the site: one that is not would be asked to savcomponents.com, and our security policy does not let it in. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const lib = readFileSync(root + '../assets/sav/sav.js', 'utf8');
const from = lib.indexOf('const ICONS = {') + 14, to = lib.indexOf('\n  };', from) + 4;
const built = (0, eval)('(' + lib.slice(from, to) + ')');
const { ICONS } = await import('../assets/icons.js');
const names = (s, ...res) => new Set(res.flatMap((re) => [...s.matchAll(re)].map((m) => m[1])));

const bad = [];
// what the components draw by themselves
const drawn = names(lib.slice(to), /svgIcon\('([a-z0-9-]+)'/g, /<sav-icon[^>]*\bname="([a-z0-9-]+)"/g);
for (const k of drawn) if (!(k in built) && !(k in ICONS)) bad.push(`${k}: drawn by a component, not in our files`);
// what the pages ask for
const code = readdirSync(root + 'assets').filter((f) => f.endsWith('.js') && f !== 'icons.js').map((f) => readFileSync(root + 'assets/' + f, 'utf8')).join('\n');
const used = names(code, /\b(?:icon|iconBtn|empty|tile|stateTile)\('([a-z0-9-]+)'/g, /\bicon: '([a-z0-9-]+)'/g, /setAttribute\('icon', [^)]*?'([a-z0-9-]+)'/g);
for (const k of used) if (!(k in built) && !(k in ICONS)) bad.push(`${k}: used, not in our files`);
// what the pages made by PHP draw by themselves: they only know icons.js
const pages = [...readdirSync(root).filter((f) => f.endsWith('.php')), ...readdirSync(root + 'lib').filter((f) => f.endsWith('.php')).map((f) => 'lib/' + f)].map((f) => readFileSync(root + f, 'utf8')).join('\n');
const php = names(pages, /icon_svg\('([a-z0-9-]+)'/g, /=> \['([a-z0-9-]+)', (?:\d|'(?:-[td])?')\]/g);
for (const k of php) if (!(k in ICONS)) bad.push(`${k}: drawn by a page of PHP, not in icons.js`);
// the icons for the figures of a venue: the same in the app and in the API, all with a name
const list = (s) => [...(/FIGURE_ICONS = \[([^\]]+)\]/.exec(s)?.[1] || '').matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
const figures = list(readFileSync(root + 'assets/ui.js', 'utf8')), words = readFileSync(root + 'assets/i18n-work.js', 'utf8');
if (!figures.length || figures.join() !== list(readFileSync(root + 'lib/venues.php', 'utf8')).join()) bad.push('FIGURE_ICONS: not the same in assets/ui.js and lib/venues.php');
for (const k of figures) { if (!(k in built) && !(k in ICONS)) bad.push(`${k}: for the figures, not in our files`); if (!new RegExp(`\\bic_${k}'?: `).test(words)) bad.push(`ic_${k}: no text`); }
console.log(bad.length ? bad.join('\n') : `${used.size} icons of the app, ${drawn.size} of the components, ${php.size} of the pages made by PHP: all in our files`);
process.exit(bad.length ? 1 : 0);
