#!/usr/bin/env node
/* Which app the shell is: node tools/prepare.mjs <app>. Writes src/app.json from ../apps.json and ../facts.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { apps } from '../../facts.mjs';

const HERE = path.dirname(import.meta.dirname);
const slug = process.argv[2];
const list = apps.filter((a) => a.desktop);
const a = list.find((x) => x.slug === slug);
if (!a) { console.error(`node tools/prepare.mjs <${list.map((x) => x.slug).join(' | ')}>`); process.exit(2); }
if (!/^\d+\.\d+\.\d+$/.test(a.desktop.version)) throw new Error(`${slug}: "${a.desktop.version}" is not a version (1.2.3)`);
for (const f of ['icon.ico', '256x256.png']) if (!fs.existsSync(path.join(HERE, 'icons', slug, f))) throw new Error(`icons/${slug}/${f} is missing: python3 tools/icons.py`);
const out = {
  slug, name: a.name, id: a.id, package: `illerom-${slug}`, version: a.desktop.version, start: a.start, linux: a.desktop.linux,
  accent: `#${a.accent}`, light: `#${a.light}`, dark: `#${a.dark}`, about: a.about.en[0], more: a.about.en[1], outside: a.desktop.outside || [],
};
fs.writeFileSync(path.join(HERE, 'src/app.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`${a.name} ${a.desktop.version}`);
