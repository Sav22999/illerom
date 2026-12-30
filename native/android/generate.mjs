/*
 * The widgets of the apps for Android, the same as those for iPhone, iPad and Mac. Run it after a change to ../widgets.json,
 * to Widget/, SavAccount/ or SignIn/, or to an icon of the tiles:
 *   node native/android/generate.mjs
 * It writes in each <app>/android the classes of Widget/ in the package of the app (Widget*.java), all the resources whose name
 * begins with "widget", and a few lines in AndroidManifest.xml and MainActivity.java. A second run changes nothing.
 * It also writes SavAccountApp.java, the sign-in through the SavAccount app (SavAccount/, with the certificates of that app),
 * and savaccount.xml, what one reads on the way back from it; and KeepSignIn.java (SignIn/), which keeps a sign-in just made.
 * The pictures of the gallery (drawable-…/widget_preview….webp) are drawn by the apps themselves: draw.mjs makes them again.
 */
import fs from 'node:fs';
import path from 'node:path';
import { apps, words as WORDS, HERE as NATIVE, ROOT } from '../facts.mjs';
import { icons, drawable } from '../icons.mjs';

const HERE = path.join(NATIVE, 'android'), LOGO = (slug) => path.join(NATIVE, 'apple/Apps', slug, 'Assets.xcassets/Logo.imageset/logo.png');
const HOURS = 36e5;
/** The language of widgets.json → the folder of its texts. */
const FOLDER = { en: 'values', 'pt-BR': 'values-pt-rBR', 'zh-Hans': 'values-zh-rCN' }, folder = (l) => FOLDER[l] || `values-${l}`;
const MADE = '<!-- Written by native/android/generate.mjs: do not edit by hand. -->', XML = `<?xml version="1.0" encoding="utf-8"?>\n`;
const NS = 'xmlns:android="http://schemas.android.com/apk/res/android"';
const made = new Set();
const write = (f, s) => { made.add(f); if (fs.existsSync(f) && fs.readFileSync(f).equals(Buffer.from(s))) return; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); console.log(path.relative(ROOT, f)); };
const id = (s) => s.replace(/-/g, '_'), big = (s) => s[0].toUpperCase() + s.slice(1);
const text = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/(['"\\])/g, '\\$1').replace(/^[@?]/, '\\$&');
const java = (s) => JSON.stringify(s);
/** Puts some lines where they are missing, once. */
const add = (s, where, what, name) => { if (s.includes(what)) return s; if (s.split(where).length !== 2) throw new Error(`${name}: not exactly one "${where.trim()}"`); return s.replace(where, () => what + where); };

const SHA256 = /^((?:[0-9A-F]{2}:){31}[0-9A-F]{2})\s*(?:#.*)?$/;
const certificates = fs.readFileSync(path.join(HERE, 'SavAccount/certificates.txt'), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => { const m = SHA256.exec(l.trim()); if (!m) throw new Error(`certificates.txt: ${l}`); return m[1]; });
const SAVACCOUNT = fs.readFileSync(path.join(HERE, 'SavAccount/SavAccountApp.java'), 'utf8').replace('\nCERTIFICATES\n', () => `\n${certificates.map((c) => `            ${java(c)},`).join('\n')}\n`);
const KEEP = fs.readFileSync(path.join(HERE, 'SignIn/KeepSignIn.java'), 'utf8');
/** On the way back from the SavAccount app, in the languages of each app (the same words of native/apple/generate.mjs). */
const SIGNING = { en: 'Signing in…', it: 'Accesso in corso…', es: 'Iniciando sesión…', fr: 'Connexion en cours…', de: 'Anmeldung läuft…', 'pt-BR': 'Entrando…', 'zh-Hans': '正在登录…', ru: 'Выполняется вход…', ar: 'جارٍ تسجيل الدخول…' };

for (const a of apps) {
  const app = path.join(ROOT, a.slug, 'android/app/src/main'), res = path.join(app, 'res'), w = a.widget, site = w.from === 'site';
  const main = path.join(app, 'java', ...a.id.split('.'), 'MainActivity.java'), folderOf = path.dirname(main);
  const kinds = [{ ...w, kind: '' }, ...w.more], end = (k) => (k.kind ? `_${id(k.kind)}` : ''), type = (k) => (k.kind ? `Widget.${big(k.kind)}` : 'Widget');
  let shell = fs.readFileSync(main, 'utf8');

  // ---------------------------------------------------------------- icons
  const drawn = Object.entries(w.icons.length ? await icons(ROOT, a.slug, w.icons) : {}).map(([n, svg]) => [n, drawable(svg)]);
  if (w.look === 'streak') { // the flame of the days in a row, the one of the app
    const d = /^\s+fire: '([^']+)'/m.exec(fs.readFileSync(path.join(ROOT, a.slug, 'assets/ui.js'), 'utf8'))[1];
    drawn.push(['flame', drawable(`<svg fill="#000"><path d="${d}"/></svg>`)]);
  }
  for (const [n, s] of drawn) write(path.join(res, 'drawable', `widget_${id(n)}.xml`), XML + s);
  write(path.join(res, 'drawable-nodpi/widget_logo.png'), fs.readFileSync(LOGO(a.slug)));

  // ---------------------------------------------------------------- classes
  const colours = Object.entries(w.paint).map(([k, v]) => `            case ${java(k)}: return night ? 0xFF${v[1].slice(1)} : 0xFF${v[0].slice(1)};`);
  const FACTS = `package ${a.id};

/** Written by native/android/generate.mjs from native/widgets.json: do not edit by hand. */
final class WidgetFacts {
    static final String SLUG = ${java(a.slug)}, START = ${java(a.start)}, AGENT = ${java(/" (\w+App)\/Android/.exec(shell)[1])}, PAPER = ${java(w.look)};
    /** Asked to the site, or said by the page of the game. */
    static final boolean SITE = ${site};

    /** One of the widgets of the app: the first has no name of its own. */
    static final class Kind {
        final String id, look;
        final Class<? extends Widget> type;
        final int name;
        Kind(String id, String look, Class<? extends Widget> type, int name) { this.id = id; this.look = look; this.type = type; this.name = name; }
        /** The rows say it all, also when there is a number. */
        boolean rows() { return look.equals("agenda") || look.equals("shelf") || look.equals("grid") || look.equals("floor"); }
    }
    static final Kind[] KINDS = {
${kinds.map((k) => `        new Kind(${java(k.kind)}, ${java(k.look)}, ${type(k)}.class, R.string.widget_name${end(k)}),`).join('\n')}
    };

    /** The icon of a tile, or 0. */
    static int icon(String name) {
        switch (name) {
${drawn.map(([n]) => `            case ${java(n)}: return R.drawable.widget_${id(n)};\n`).join('')}            default: return 0;
        }
    }

    static int colour(String name, boolean night) {
        switch (name) {
${colours.join('\n')}
            default: throw new IllegalArgumentException(name);
        }
    }
}
`;
  write(path.join(folderOf, 'WidgetFacts.java'), FACTS);
  for (const f of fs.readdirSync(path.join(HERE, 'Widget'))) {
    const s = fs.readFileSync(path.join(HERE, 'Widget', f), 'utf8').replace('package PACKAGE;', `package ${a.id};\n\n// Written by native/android/generate.mjs from native/android/Widget/${f}: do not edit by hand.`);
    write(path.join(folderOf, f), s.replace('KINDS}', () => `${w.more.map((k) => `\n    public static class ${big(k.kind)} extends Widget {}`).join('')}${w.more.length ? '\n' : ''}}`));
  }

  write(path.join(folderOf, 'SavAccountApp.java'), SAVACCOUNT.replace('package PACKAGE;', `package ${a.id};\n\n// Written by native/android/generate.mjs from native/android/SavAccount/: do not edit by hand.`));
  write(path.join(folderOf, 'KeepSignIn.java'), KEEP.replace('package PACKAGE;', `package ${a.id};\n\n// Written by native/android/generate.mjs from native/android/SignIn/: do not edit by hand.`));

  // ---------------------------------------------------------------- resources
  const say = (o, l) => o?.[l] || o?.en || '';
  for (const l of Object.keys(w.name)) {
    const words = kinds.flatMap((k) => [[`widget_name${end(k)}`, say(k.name, l)], [`widget_about${end(k)}`, say(k.about, l)]]);
    words.push(['widget_first', say(WORDS[site ? 'signin' : 'begin'], l)]);
    if (site || l === 'en') words.push(['widget_offline', say(WORDS.offline, l)]);
    const only = (k) => (k === 'widget_offline' && !site ? ' translatable="false"' : ''); // the class wants it, a game never says it
    write(path.join(res, folder(l), 'savaccount.xml'), `${XML}${MADE}\n<resources>\n    <string name="savaccount_signing">${text(SIGNING[l])}</string>\n</resources>\n`);
    write(path.join(res, folder(l), 'widget.xml'), `${XML}${MADE}\n<resources>\n${words.map(([k, v]) => `    <string name="${k}"${only(k)}>${text(v)}</string>`).join('\n')}\n</resources>\n`);
  }
  // the pictures of the widget are two, and the phone shows the one of its theme also while the app sleeps
  const themed = (i) => `    <color name="widget_top">${w.paint.top[i]}</color>\n    <color name="widget_bottom">${w.paint.bottom[i]}</color>\n${['Day', 'Night'].map((n, k) => `    <style name="Widget${n}">\n        <item name="android:visibility">${k === i ? 'visible' : 'gone'}</item>\n    </style>`).join('\n')}\n`;
  write(path.join(res, 'values/widget_look.xml'), `${XML}${MADE}\n<resources>\n    <dimen name="widget_radius">22dp</dimen>\n${themed(0)}</resources>\n`);
  write(path.join(res, 'values-night/widget_look.xml'), `${XML}${MADE}\n<resources>\n${themed(1)}</resources>\n`);
  write(path.join(res, 'values-v31/widget_look.xml'), `${XML}${MADE}\n<resources>\n    <dimen name="widget_radius">@android:dimen/system_app_widget_background_radius</dimen>\n</resources>\n`);
  write(path.join(res, 'drawable/widget_back.xml'), `${XML}${MADE}\n<shape ${NS}>\n    <corners android:radius="@dimen/widget_radius"/>\n    <gradient android:angle="270" android:startColor="@color/widget_top" android:endColor="@color/widget_bottom"/>\n</shape>\n`);
  write(path.join(res, 'drawable/widget_touch.xml'), `${XML}${MADE}\n<ripple ${NS} android:color="#40808080">\n    <item android:id="@android:id/mask">\n        <shape>\n            <corners android:radius="8dp"/>\n            <solid android:color="#FFF"/>\n        </shape>\n    </item>\n</ripple>\n`);
  const FULL = 'android:layout_width="match_parent"\n            android:layout_height="match_parent"', picture = (n) => `    <ImageView\n            android:id="@+id/widget_${n.toLowerCase()}"\n            style="@style/Widget${n}"\n            ${FULL}\n            android:importantForAccessibility="no"\n            android:scaleType="fitXY"/>\n`;
  write(path.join(res, 'layout/widget.xml'), `${XML}${MADE}\n<!-- Until the first drawing: the colours and the icon of the app. Then a picture, and an empty view over each of its rows (Widget.java). -->\n<FrameLayout ${NS}\n        android:id="@android:id/background"\n        android:layout_width="match_parent"\n        android:layout_height="match_parent"\n        android:background="@drawable/widget_back">\n\n    <ImageView\n            android:id="@+id/widget_logo"\n            android:layout_width="44dp"\n            android:layout_height="44dp"\n            android:layout_gravity="center"\n            android:importantForAccessibility="no"\n            android:src="@drawable/widget_logo"/>\n\n${picture('Day')}\n${picture('Night')}\n    <FrameLayout\n            android:id="@+id/widget_taps"\n            ${FULL}/>\n</FrameLayout>\n`);
  write(path.join(res, 'layout/widget_tap.xml'), `${XML}${MADE}\n<!-- Its padding says where the row is. -->\n<FrameLayout ${NS}\n        android:id="@+id/widget_tap"\n        android:layout_width="match_parent"\n        android:layout_height="match_parent">\n\n    <FrameLayout\n            android:id="@+id/widget_row"\n            ${FULL}\n            android:background="@drawable/widget_touch"/>\n</FrameLayout>\n`);
  for (const k of kinds) {
    const preview = `widget_preview${end(k)}`, has = fs.existsSync(path.join(res, `drawable-xxhdpi/${preview}.webp`));
    if (!has) console.log(`${a.slug}: no ${preview}.webp, see draw.mjs`);
    for (const l of has ? Object.keys(w.name) : []) made.add(path.join(res, `${folder(l).replace('values', 'drawable')}-xxhdpi/${preview}.webp`));
    write(path.join(res, `xml/widget${end(k)}.xml`), `${XML}${MADE}\n<appwidget-provider ${NS}\n        android:minWidth="110dp"\n        android:minHeight="110dp"\n        android:targetCellWidth="2"\n        android:targetCellHeight="2"\n        android:minResizeWidth="110dp"\n        android:minResizeHeight="110dp"\n        android:resizeMode="horizontal|vertical"\n        android:widgetCategory="home_screen"\n        android:updatePeriodMillis="${(site ? 0.5 : 3) * HOURS}"\n        android:initialLayout="@layout/widget"\n        android:previewImage="@drawable/${has ? preview : 'widget_logo'}"\n        android:description="@string/widget_about${end(k)}"/>\n`);
  }

  // ---------------------------------------------------------------- the two files of the app
  const manifest = path.join(app, 'AndroidManifest.xml'), START = '        <!-- widgets, written by native/android/generate.mjs -->\n', END = '        <!-- /widgets -->\n';
  const receivers = kinds.map((k) => `        <receiver
                android:name=".${type(k).replace('.', '$')}"
                android:exported="false"
                android:label="@string/widget_name${end(k)}">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE"/>
            </intent-filter>
            <meta-data
                    android:name="android.appwidget.provider"
                    android:resource="@xml/widget${end(k)}"/>
        </receiver>\n`).join('');
  let m = fs.readFileSync(manifest, 'utf8');
  if (m.includes(START)) m = m.slice(0, m.indexOf(START)) + m.slice(m.indexOf(END) + END.length); else m = m.replace(/( *)<\/application>/, '\n$&');
  write(manifest, m.replace(/ *<\/application>/, (s) => START + receivers + END + s));
  shell = add(shell, '    private String host;\n', '    private WidgetLink widget; // what the widgets of the home screen need (written by native/android/generate.mjs)\n', main);
  shell = add(shell, '        web.setWebViewClient(new AppClient());\n', '        widget = new WidgetLink(this, web, this::isAppUrl);\n', main);
  shell = add(shell, '        web.setWebViewClient(new AppClient());\n', '        new KeepSignIn(web, launchUrl);\n', main);
  write(main, add(shell, '        web.onPause();\n', '        widget.leaving();\n', main));

  // ---------------------------------------------------------------- what is not made any more
  const old = [folderOf, ...fs.readdirSync(res).map((d) => path.join(res, d))].flatMap((d) => fs.readdirSync(d).filter((f) => /^widget/i.test(f)).map((f) => path.join(d, f)));
  for (const f of old) if (!made.has(f)) { fs.rmSync(f); console.log('-', path.relative(ROOT, f)); if (!fs.readdirSync(path.dirname(f)).length) fs.rmdirSync(path.dirname(f)); }
}
console.log(`${apps.length} apps`);
