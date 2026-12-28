/** Checks that every icon is in the files of the site: one that is not would be asked to savcomponents.com, and our security policy does not let it in. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const lib = readFileSync(root + '../assets/sav/sav.js', 'utf8');
const from = lib.indexOf('const ICONS = {') + 14, to = lib.indexOf('\n  };', from) + 4;
const built = (0, eval)('(' + lib.slice(from, to) + ')');
const { ICONS } = await import('../assets/icons.js');
const site = readFileSync(root + 'assets/site.js', 'utf8');
const film = Object.fromEntries([...site.matchAll(/^\s+'([a-z0-9-]+)': '</gm)].map((m) => [m[1], 1]));
const names = (s, ...res) => new Set(res.flatMap((re) => [...s.matchAll(re)].map((m) => m[1])));

const bad = [];
// what the components draw by themselves; refresh-cw is of <sav-infinite-scroll>, which is not used here
const drawn = names(lib.slice(to), /svgIcon\('([a-z0-9-]+)'/g, /<sav-icon[^>]*\bname="([a-z0-9-]+)"/g);
for (const k of drawn) if (!(k in built) && !(k in ICONS) && !(k in film) && k !== 'refresh-cw') bad.push(`${k}: drawn by a component, not in our files`);
// what the pages ask for
const code = readdirSync(root + 'assets').filter((f) => f.endsWith('.js') && f !== 'icons.js').map((f) => readFileSync(root + 'assets/' + f, 'utf8')).join('\n');
const used = names(code, /\b(?:icon|iconBtn|empty|tile|stateTile)\('([a-z0-9-]+)'/g, /\bicon: '([a-z0-9-]+)'/g, /setAttribute\('icon', [^)]*?'([a-z0-9-]+)'/g);
for (const k of used) if (!(k in built) && !(k in ICONS)) bad.push(`${k}: used, not in our files`);
console.log(bad.length ? bad.join('\n') : `${used.size} icons of the pages and ${drawn.size} of the components: all in our files`);
process.exit(bad.length ? 1 : 0);
