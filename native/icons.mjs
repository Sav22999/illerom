/**
 * The icons of the tiles in the widgets, taken from the apps themselves so that one function has one icon: { name: SVG }, 24×24,
 * of one colour (black, painted by who draws them). For Android each is made of paths only, as it knows nothing else.
 */
import fs from 'node:fs';
import path from 'node:path';

const svg = (inside, more) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" ${more}>${inside.replace(/<title>.*?<\/title>/s, '').replace(/\s+/g, ' ').replace(/> </g, '><').trim()}</svg>\n`;
const LINES = 'fill="none" stroke="#000" stroke-width="W" stroke-linecap="round" stroke-linejoin="round"';

export async function icons(root, slug, names) {
  const out = {};
  if (slug === 'foodtrack') {
    const ui = fs.readFileSync(path.join(root, slug, 'assets/ui.js'), 'utf8'), all = fs.readFileSync(path.join(root, slug, 'assets/img/icons.svg'), 'utf8');
    for (const n of names) out[n] = svg(`<path d="${new RegExp(`^\\s+${n}: '([^']+)'`, 'm').exec(ui)[1]}"/>`, 'fill="#000"');
    for (const [, n, inside] of all.matchAll(/<symbol id="spaces-([\w-]+)"[^>]*>(.*?)<\/symbol>/gs)) out[n] = svg(inside.replaceAll('currentColor', '#000'), LINES.replace('W', '1.6'));
  } else {
    const { ICONS } = await import(path.join(root, slug, 'assets/icons.js'));
    for (const n of names) out[n] = svg(ICONS[n], LINES.replace('W', '2'));
  }
  return out;
}

const round = (n) => String(Math.round(n * 1000) / 1000);
/** Every shape as a path; the numbers of the arcs apart, because older versions of Android do not read "0 01". */
function toPath(tag, a) {
  const n = (k) => Number(a[k] || 0);
  if (tag === 'line') return `M${a.x1},${a.y1}L${a.x2},${a.y2}`;
  if (tag === 'circle') return `M${round(n('cx') - n('r'))},${a.cy}a${a.r},${a.r} 0 1,0 ${2 * n('r')},0a${a.r},${a.r} 0 1,0 ${-2 * n('r')},0z`;
  if (tag === 'rect') {
    const [x, y, w, h, r] = ['x', 'y', 'width', 'height', 'rx'].map(n);
    return `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0,1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0,1 ${-r},${r}h${-(w - 2 * r)}a${r},${r} 0 0,1 ${-r},${-r}v${-(h - 2 * r)}a${r},${r} 0 0,1 ${r},${-r}z`;
  }
  return a.d.replace(/([a-zA-Z])([^a-zA-Z]*)/g, (_, c, rest) => {
    if (c.toLowerCase() !== 'a') return c + rest.trim();
    const nums = [], re = /\s*,?\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/iy, flag = /\s*,?\s*([01])/y;
    for (let i = 0, k = 0; i < rest.trimEnd().length; k++) { const e = k % 7 === 3 || k % 7 === 4 ? flag : re; e.lastIndex = i; const m = e.exec(rest); if (!m) throw new Error(`arc: ${rest}`); nums.push(m[1]); i = e.lastIndex; }
    return c + nums.join(' ');
  });
}

/** An SVG of icons() as a drawable of Android. */
export function drawable(text) {
  const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const [, head, inside] = /<svg([^>]*)>(.*)<\/svg>/s.exec(text), all = attrs(head);
  const paths = [...inside.matchAll(/<(path|line|circle|rect)([^>]*?)\/?>/g)].map(([, tag, s]) => {
    const a = attrs(s), fill = a.fill ?? all.fill, stroke = a.stroke ?? all.stroke;
    return `    <path android:pathData="${toPath(tag, a)}"${fill && fill !== 'none' ? ` android:fillColor="#000"${a['fill-opacity'] ? ` android:fillAlpha="${Number(a['fill-opacity'])}"` : ''}` : ''}${stroke && stroke !== 'none' ? ` android:strokeColor="#000" android:strokeWidth="${a['stroke-width'] ?? all['stroke-width']}" android:strokeLineCap="round" android:strokeLineJoin="round"` : ''} />`;
  });
  if (/<(?!path|line|circle|rect|\/)/.test(inside)) throw new Error(`not a simple shape: ${inside}`);
  return `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">\n${paths.join('\n')}\n</vector>\n`;
}
