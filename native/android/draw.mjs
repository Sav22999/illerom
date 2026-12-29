/*
 * Has the widgets drawn by the apps themselves, on an emulator that is already on (Android 11 or newer; adb, and Gradle as
 * GRADLE=…, with JAVA_HOME of Java 17):
 *   node native/android/draw.mjs <work folder> [app…]                      the pictures of the gallery, then generate.mjs again
 *   node native/android/draw.mjs <work folder> --answers <folder> [app…]   to look at them: <app>-<state or kind>-<language>.json of
 *                                                                          that folder, in <work folder>/out, small, medium and large
 * SIZES='{"x":[110,110]}' (dp) and FONT=1.3 try others, and larger letters.
 * It builds copies of the projects in the work folder, which must be outside the repository: nothing is built here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { apps, HERE as NATIVE, ROOT } from '../facts.mjs';

const args = process.argv.slice(2), work = path.resolve(args.shift()), from = args[0] === '--answers' ? args.splice(0, 2)[1] : '';
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 28 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FOLDER = { en: 'drawable-xxhdpi', 'pt-BR': 'drawable-pt-rBR-xxhdpi', 'zh-Hans': 'drawable-zh-rCN-xxhdpi' };
if ((work + path.sep).startsWith(ROOT + path.sep)) throw new Error('the work folder must be outside the repository');
const SIZES = process.env.SIZES ? JSON.parse(process.env.SIZES) : { s: [170, 190], m: [350, 190], l: [350, 390] }, font = Number(process.env.FONT || 1);

/** What the gallery shows: the example of widgets.json, or the picture of a game with what the widget is. */
function example(a, k, l) {
  const say = (o) => o?.[l] || o?.en || '', number = say(k.number).split('|');
  const items = say(k.example).split('\n').filter(Boolean).map((r) => r.split('|')).map(([title, sub, label, tone, icon = '']) => ({ title, sub, label, tone, icon }));
  const file = path.join(NATIVE, 'apple/Apps', a.slug, 'Assets.xcassets/Example.imageset/example.png'), picture = !k.kind && fs.existsSync(file) ? `data:image/png;base64,${fs.readFileSync(file, 'base64')}` : '';
  return {
    frames: [{
      from: '2026-01-01T00:00:00Z', title: say(k.name), items, empty: items.length ? '' : say(k.about), picture: picture && 'example', big: number.length === 2 ? { value: number[0], text: number[1], tone: 'ok' } : null,
      week: k.look === 'streak' ? [1, 1, 1, 1, 1, 1, 1] : null, progress: number[0].endsWith('%') ? parseFloat(number[0]) / 100 : null,
    }], pictures: { example: { light: picture, dark: picture } },
  };
}

for (const a of apps.filter((x) => !args.length || args.includes(x.slug))) {
  const at = path.join(work, a.slug), debug = path.join(at, 'app/src/debug'), kinds = [{ ...a.widget, kind: '' }, ...a.widget.more], all = [];
  execFileSync('rsync', ['-a', '--delete', '--exclude=/store', '--exclude=build', '--exclude=.gradle', '--exclude=/app/src/debug', '--exclude=*.jks', '--exclude=keystore.properties', `${path.join(ROOT, a.slug, 'android')}/`, `${at}/`]);
  fs.rmSync(debug, { recursive: true, force: true });
  const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(debug, f)), { recursive: true }); fs.writeFileSync(path.join(debug, f), s); };
  if (from) for (const f of fs.readdirSync(from)) {
    const [, state, lang] = new RegExp(`^${a.slug}-(\\w+)-([a-zA-Z]{2}|pt-BR|zh-Hans)\\.json$`).exec(f) || [];
    if (!state) continue;
    put(`assets/${f}`, fs.readFileSync(path.join(from, f)));
    const kind = Math.max(0, kinds.findIndex((k) => k.kind === state));
    for (const [z, [w, h]] of Object.entries(SIZES)) for (const night of [false, true]) all.push({ name: `${a.slug}-${state}-${lang}-${z}-${night ? 'd' : 'l'}.png`, answer: f, kind, w, h, density: 2, night, font });
  } else kinds.forEach((k, kind) => Object.keys(a.widget.name).forEach((l) => {
    put(`assets/${k.kind}-${l}.json`, JSON.stringify(example(a, k, l)));
    all.push({ name: `${l}--${k.kind ? `_${k.kind.replace(/-/g, '_')}` : ''}.webp`, answer: `${k.kind}-${l}.json`, kind, w: 170, h: 180, density: 3, night: false });
  }));
  put('assets/draw.json', JSON.stringify({ all }));
  put(`java/${a.id.replaceAll('.', '/')}/WidgetDraw.java`, fs.readFileSync(path.join(NATIVE, 'android/Draw/WidgetDraw.java'), 'utf8').replace('PACKAGE', a.id));
  put('AndroidManifest.xml', '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application><activity android:name=".WidgetDraw" android:exported="true"/></application></manifest>');
  execFileSync(process.env.GRADLE || 'gradle', ['-q', '--max-workers=4', ':app:assembleDebug'], { cwd: at, stdio: 'inherit' });
  adb('install', '-r', '-t', path.join(at, 'app/build/outputs/apk/debug/app-debug.apk'));
  adb('shell', `run-as ${a.id} rm -rf files/draw; am start -n ${a.id}/.WidgetDraw`);
  let done = false;
  for (let i = 0; i < 90 && !done; i++) { await wait(1000); done = `${adb('shell', `run-as ${a.id} ls files/draw 2>/dev/null || true`)}`.includes('done'); }
  if (!done) throw new Error(`${a.slug}: not drawn, see adb logcat -s WidgetDraw`);
  const out = path.join(work, 'out');
  fs.mkdirSync(out, { recursive: true });
  execFileSync('tar', ['x', '-C', out], { input: adb('exec-out', `run-as ${a.id} tar c -C files/draw .`) });
  if (!from) for (const { name } of all) {
    const [, l, end] = /^(.+)--(.*)\.webp$/.exec(name), to = path.join(ROOT, a.slug, 'android/app/src/main/res', FOLDER[l] || `drawable-${l}-xxhdpi`, `widget_preview${end}.webp`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(out, name), to);
  }
  console.log(a.slug, all.length);
}
if (!from) console.log('now: node native/android/generate.mjs');
