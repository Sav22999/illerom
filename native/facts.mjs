/*
 * What the apps for Apple, Windows and Linux know of each project, gathered from where it is already written:
 *   apps.json                    which apps there are for which system, and their versions
 *   widgets.json                 the widget of each: where it reads, its colours, its name
 *   ../data/projects.php         the main colour and the languages (needs php)
 *   ../<slug>/android/           the name in each language, the colours behind the page, the texts of the store
 */
import fs from 'node:fs';
import path from 'node:path';
import { paint } from './paint.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..');
const widgets = JSON.parse(fs.readFileSync(path.join(HERE, 'widgets.json'), 'utf8'));
export const words = widgets.words;
export const config = JSON.parse(fs.readFileSync(path.join(HERE, 'apps.json'), 'utf8'));

/** Where something is written on a label or on a tile, not on the background. */
const labels = (w) => [w, ...(w.more || [])].some((x) => ['shelf', 'grid', 'floor'].includes(x.look));
const projects = JSON.parse(execFileSync('php', ['-r', `echo json_encode(require '${path.join(ROOT, 'data/projects.php')}');`], { encoding: 'utf8' }));
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
const xml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\\'/g, "'").replace(/&amp;/g, '&').trim();

/** The language of Play Console → the one of the App Store. */
const STORE = { 'en-GB': 'en-US', 'it-IT': 'it', 'es-ES': 'es-ES', 'de-DE': 'de-DE', 'fr-FR': 'fr-FR', 'pt-BR': 'pt-BR', 'zh-CN': 'zh-Hans', 'ru-RU': 'ru', ar: 'ar-SA' };
/** …and the folder of its texts in the app (<language>.lproj). */
export const LPROJ = { 'en-US': 'en', it: 'it', 'es-ES': 'es', 'de-DE': 'de', 'fr-FR': 'fr', 'pt-BR': 'pt-BR', 'zh-Hans': 'zh-Hans', ru: 'ru', 'ar-SA': 'ar' };

/** The texts of the store, from listing.md: {"en-US": {name, short, full}, …}. */
function listing(slug) {
  const out = {}, text = read(path.join(ROOT, slug, 'android/store/listing.md'));
  for (const part of text.split(/^## /m).slice(1)) {
    const lang = STORE[part.split(/[\s(]/)[0]];
    const full = /```\n([\s\S]*?)\n```/.exec(part);
    const short = /^`([^`]+)`$/m.exec(part), name = /\*\*(?:App name|Nome)[^`\n]*`([^`]+)`/.exec(part);
    if (lang && full && name) out[lang] = { name: name[1], short: short ? short[1] : '', full: full[1] };
  }
  return out;
}

export const apps = Object.entries(config.apps).map(([slug, own]) => {
  const p = projects[slug], res = path.join(ROOT, slug, 'android/app/src/main/res');
  if (!p) throw new Error(`${slug} is not in data/projects.php`);
  const string = (dir, name) => { const m = new RegExp(`<string name="${name}"[^>]*>([^<]*)`).exec(read(path.join(res, dir, 'strings.xml'))); return m ? xml(m[1]) : ''; };
  const colour = (dir) => { const m = /<color name="background">#([0-9A-Fa-f]{6})/.exec(read(path.join(res, dir, 'colors.xml'))); return m ? m[1].toUpperCase() : ''; };
  const names = {};
  for (const dir of fs.existsSync(res) ? fs.readdirSync(res) : []) {
    const lang = /^values-([a-z]{2})$/.exec(dir), name = lang && string(dir, 'app_name');
    if (name) names[lang[1]] = name;
  }
  const store = listing(slug);
  return {
    slug, ...own, name: string('values', 'app_name') || p.name, names, accent: p.accent.slice(1).toUpperCase(),
    light: colour('values'), dark: colour('values-night'), id: JSON.parse(JSON.stringify(/applicationId = "([^"]+)"/.exec(read(path.join(ROOT, slug, 'android/app/build.gradle.kts')))?.[1] || '')),
    start: `/${slug}/${own.start || ''}`, langs: [...new Set([...p.langs, ...Object.keys(store).map((l) => LPROJ[l])])].map((l) => ({ pt: 'pt-BR', zh: 'zh-Hans' })[l] || l).filter((l, i, a) => a.indexOf(l) === i),
    about: { en: p.en, it: p.it }, store, widget: { more: [], icons: [], ...widgets.apps[slug], paint: paint(slug, widgets.paint, widgets.apps[slug].paint, labels(widgets.apps[slug])) },
  };
});
export const app = (slug) => apps.find((a) => a.slug === slug);
