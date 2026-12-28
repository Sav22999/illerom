#!/usr/bin/env node
/*
 * What is to be released, for the workflows (.github/workflows/desktop-release.yml, apple-release.yml). A version is a line
 * of apps.json: raise it and the release makes itself. Each published version leaves a tag:
 *   desktop-<app>-v1.0.0    Windows and Linux: a GitHub release, which the installed apps look for (desktop/src/updater.js)
 *   mac-<app>-v1.0.0        the DMG for Mac: a GitHub release
 *   appstore-<app>-v1.0.0   uploaded to App Store Connect (iPhone, iPad and Mac): only the tag
 *
 *   node native/releases.mjs list <desktop|mac|appstore> [apps|all] [--new]   JSON; --new: only the versions without a tag
 *   node native/releases.mjs notes <desktop|mac> <app> [folder of the files]  the notes of the release, in Markdown
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, apps } from './facts.mjs';

const KINDS = { desktop: 'desktop', mac: 'apple', appstore: 'apple' };
const args = process.argv.slice(2), only = args.includes('--new');
const [what, kind, which = 'all', folder] = args.filter((x) => x !== '--new');
if (!['list', 'notes'].includes(what) || !KINDS[kind]) { console.error('node native/releases.mjs list|notes <desktop|mac|appstore> [apps|all] [--new]'); process.exit(2); }

const list = apps.filter((a) => a[KINDS[kind]]).map((a) => {
  const version = a[KINDS[kind]].version;
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`apps.json, ${a.slug}: "${version}" is not a version (1.2.3)`);
  return { slug: a.slug, name: a.name, version, tag: `${kind}-${a.slug}-v${version}` };
});
const wanted = which.split(',').map((x) => x.trim()).filter(Boolean);
for (const w of wanted) if (w !== 'all' && !list.some((a) => a.slug === w)) throw new Error(`"${w}" is not one of: ${list.map((a) => a.slug).join(', ')}`);
const chosen = list.filter((a) => wanted.includes('all') || wanted.includes(a.slug));

if (what === 'list') {
  const tags = only ? new Set(execFileSync('git', ['ls-remote', '--tags', 'origin', `refs/tags/${kind}-*`], { cwd: ROOT, encoding: 'utf8' }).split('\n').map((l) => l.split('refs/tags/')[1])) : new Set();
  console.log(JSON.stringify(chosen.filter((a) => !tags.has(a.tag))));
} else {
  const { slug, name } = chosen[0], a = apps.find((x) => x.slug === slug), out = [];
  const news = a[KINDS[kind]].news || {}, known = !!folder && fs.existsSync(path.join(folder, 'notarized')); // apple/tools/dmg.sh
  for (const [l, first, head, how] of [
    ['en', `First version of ${name} for ${kind === 'mac' ? 'Mac' : 'Windows and Linux'}.`, 'Install', kind === 'mac'
      ? ['Open the .dmg and drag the app to Applications. For Macs with Apple silicon or Intel, macOS 14 or newer.', ...known ? ['Signed, and checked by Apple.'] : ['The app is not registered with Apple: the first time macOS stops it. Open **System Settings › Privacy & Security** and choose **Open Anyway**.']]
      : [`**Windows 10 and 11**: open \`${name}-Setup-x64.exe\`. It is not signed: if Windows shows a notice, choose **More info › Run anyway**. Then it updates by itself.`, `**Debian, Ubuntu**: \`sudo apt install ./${name}-x64.deb\``, `**Fedora**: \`sudo dnf install ./${name}-x64.rpm\``]],
    ['it', `Prima versione di ${name} per ${kind === 'mac' ? 'Mac' : 'Windows e Linux'}.`, 'Installazione', kind === 'mac'
      ? ['Apri il .dmg e trascina l’app in Applicazioni. Per Mac con chip Apple o Intel, da macOS 14 in poi.', ...known ? ['Firmata, e controllata da Apple.'] : ['L’app non è registrata presso Apple: la prima volta macOS la blocca. Apri **Impostazioni di Sistema › Privacy e sicurezza** e scegli **Apri comunque**.']]
      : [`**Windows 10 e 11**: apri \`${name}-Setup-x64.exe\`. Non è firmato: se Windows mostra un avviso, scegli **Ulteriori informazioni › Esegui comunque**. Poi si aggiorna da sola.`, `**Debian, Ubuntu**: \`sudo apt install ./${name}-x64.deb\``, `**Fedora**: \`sudo dnf install ./${name}-x64.rpm\``]],
  ]) out.push(`${a.about[l]?.[0] || ''}\n`, ...[news[l] || first].flat().map((x) => `- ${x}`), `\n### ${head}\n`, ...how.map((x) => `- ${x}`), '');
  if (folder) {
    out.push('### SHA-256\n');
    for (const f of fs.readdirSync(folder).filter((x) => /\.(exe|deb|rpm|dmg)$/.test(x)).sort()) out.push(`- \`${f}\`: \`${createHash('sha256').update(fs.readFileSync(path.join(folder, f))).digest('hex')}\``);
  }
  console.log(out.join('\n'));
}
