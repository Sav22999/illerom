/*
 * The apps for iPhone, iPad and Mac: one Xcode project with a target for each, all with the same code (Shell/). Run it after
 * a change to ../apps.json, to the name, the icon or the colours of a project, or to the texts of its store:
 *   node native/apple/generate.mjs            everything
 *   node native/apple/generate.mjs --no-icons without drawing the icons again (they need Google Chrome)
 * It writes Illerom.xcodeproj, Apps/<slug>/ (pictures, colours, texts), store/<slug>/ (the texts of the App Store) and, with
 * the "teamId" of ../apps.json, what opens the links of the site in the apps: Links/<slug>.entitlements and
 * /.well-known/apple-app-site-association. A second target for each app is its widget (Widget/, Shared/; ../widgets.json).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { apps, words as WORDS, config, HERE as NATIVE, ROOT, LPROJ } from '../facts.mjs';
import { icons } from '../icons.mjs';

const HERE = path.join(NATIVE, 'apple'), only = apps.filter((a) => a.apple);
const team = config.teamId || '';
const made = new Set();
/** Only what changes is written, and what is not made any more goes at the end (tidy): a folder in iCloud or Dropbox makes
 *  copies ("name 2.txt") of files deleted and written again at once. */
const write = (f, s) => { made.add(f); if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === s) return; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const tidy = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) tidy(f); else if (!made.has(f)) fs.rmSync(f); }
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
};
const bundle = (a) => a.id || `com.saverio.${a.slug.replace(/-/g, '')}`;

// ------------------------------------------------------------------ texts of the shell
const T = {
  en: ['No connection', 'Check the connection and try again.', 'Try again', 'Cancel', 'The file could not be saved', 'Back', 'Reload', 'Signing in…'],
  it: ['Nessuna connessione', 'Controlla la connessione e riprova.', 'Riprova', 'Annulla', 'Non è stato possibile salvare il file', 'Indietro', 'Ricarica', 'Accesso in corso…'],
  es: ['Sin conexión', 'Comprueba la conexión e inténtalo de nuevo.', 'Reintentar', 'Cancelar', 'No se ha podido guardar el archivo', 'Atrás', 'Recargar', 'Iniciando sesión…'],
  fr: ['Pas de connexion', 'Vérifie la connexion et réessaie.', 'Réessayer', 'Annuler', 'Impossible d’enregistrer le fichier', 'Retour', 'Recharger', 'Connexion en cours…'],
  de: ['Keine Verbindung', 'Prüfe die Verbindung und versuche es erneut.', 'Erneut versuchen', 'Abbrechen', 'Die Datei konnte nicht gesichert werden', 'Zurück', 'Neu laden', 'Anmeldung läuft…'],
  'pt-BR': ['Sem conexão', 'Verifique a conexão e tente de novo.', 'Tentar de novo', 'Cancelar', 'Não foi possível salvar o arquivo', 'Voltar', 'Recarregar', 'Entrando…'],
  'zh-Hans': ['无网络连接', '请检查网络连接后重试。', '重试', '取消', '无法保存文件', '返回', '重新载入', '正在登录…'],
  ru: ['Нет подключения', 'Проверьте подключение и попробуйте снова.', 'Повторить', 'Отмена', 'Не удалось сохранить файл', 'Назад', 'Обновить', 'Выполняется вход…'],
  ar: ['لا يوجد اتصال', 'تحقق من الاتصال وحاول مرة أخرى.', 'إعادة المحاولة', 'إلغاء', 'تعذّر حفظ الملف', 'رجوع', 'إعادة التحميل', 'جارٍ تسجيل الدخول…'],
};
const CAMERA = { en: 'The camera reads the barcode of a product, to add it without typing.', it: 'La fotocamera legge il codice a barre di un prodotto, per aggiungerlo senza scrivere.' };
const q = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;

// ------------------------------------------------------------------ icons
/** The drawing of the icon without its rounded corners: the system cuts them. Icons/<slug>.png for who has no such drawing. */
function square(slug) {
  const own = path.join(HERE, 'Icons', `${slug}.png`);
  if (fs.existsSync(own)) return `<svg viewBox="0 0 1024 1024"><image href="file://${own}" width="1024" height="1024"/></svg>`;
  const f = ['shhanta' === slug ? 'icons/maskable.svg' : 'icons/icon.svg', 'icons/favicon.svg', 'assets/icons/favicon.svg'].map((x) => path.join(ROOT, slug, x)).find((x) => fs.existsSync(x));
  const svg = fs.readFileSync(f, 'utf8'), side = /viewBox="0 0 (\d+)/.exec(svg)[1];
  return svg.replace(/<rect\b[^>]*>/g, (r) => (new RegExp(`\\swidth="${side}"`).test(r) && new RegExp(`\\sheight="${side}"`).test(r) ? r.replace(/\srx="[^"]*"/, '') : r));
}

function draw(list) {
  const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'illerom-icons-'));
  for (const a of list) {
    const svg = square(a.slug).replace(/<svg\b[^>]*>/, (t) => t.replace(/\s(width|height)="[^"]*"/g, '').replace(/<svg/, '<svg width="1024" height="1024"'));
    const page = path.join(tmp, `${a.slug}.html`), out = path.join(tmp, `${a.slug}.png`), icons = path.join(HERE, 'Apps', a.slug, 'Assets.xcassets');
    fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#${a.accent}}svg{display:block}</style>${svg}`);
    execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${path.join(tmp, 'c')}`, '--force-device-scale-factor=1', '--window-size=1024,1024', `--screenshot=${out}`, `file://${page}`], { stdio: 'ignore' });
    // without transparency: the App Store refuses an icon that has it
    execFileSync('python3', ['-c', 'import sys;from PIL import Image;m=Image.open(sys.argv[1]).convert("RGB");assert m.size==(1024,1024);m.save(sys.argv[2],optimize=True);m.resize((264,264),Image.LANCZOS).save(sys.argv[3],optimize=True)', out, ...['AppIcon.appiconset/icon.png', 'Logo.imageset/logo.png'].map((f) => { fs.mkdirSync(path.join(icons, path.dirname(f)), { recursive: true }); return path.join(icons, f); })]);
    console.log('icon', a.slug);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ------------------------------------------------------------------ Apps/<slug>
const INFO = { author: 'xcode', version: 1 }, DARK = [{ appearance: 'luminosity', value: 'dark' }];
const colour = (hex) => ({ 'color-space': 'srgb', components: { red: `0x${hex.slice(0, 2)}`, green: `0x${hex.slice(2, 4)}`, blue: `0x${hex.slice(4, 6)}`, alpha: '1.000' } });
for (const a of only) {
  const dir = path.join(HERE, 'Apps', a.slug), assets = path.join(dir, 'Assets.xcassets');
  const json = (name, v) => write(path.join(assets, name, 'Contents.json'), JSON.stringify({ ...v, info: INFO }, null, 2) + '\n');
  json('.', {});
  json('AppIcon.appiconset', { images: [{ filename: 'icon.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }] });
  json('Logo.imageset', { images: [{ idiom: 'universal' , filename: 'logo.png' }] });
  json('Background.colorset', { colors: [{ idiom: 'universal', color: colour(a.light) }, { idiom: 'universal', color: colour(a.dark), appearances: DARK }] });
  if (fs.existsSync(path.join(assets, 'Example.imageset/example.png'))) { // of a game: a picture that its widget.js drew, for the gallery
    json('Example.imageset', { images: [{ idiom: 'universal', filename: 'example.png' }] });
    made.add(path.join(assets, 'Example.imageset/example.png'));
  }
  if (a.widget.icons.length) for (const [n, svg] of Object.entries(await icons(ROOT, a.slug, a.widget.icons))) { // of the tiles
    write(path.join(assets, `Icon-${n}.imageset/icon.svg`), svg);
    json(`Icon-${n}.imageset`, { images: [{ idiom: 'universal', filename: 'icon.svg' }], properties: { 'preserves-vector-representation': true, 'template-rendering-intent': 'template' } });
  }
  json('AccentColor.colorset', { colors: [{ idiom: 'universal', color: colour(a.accent) }] });
  for (const f of ['AppIcon.appiconset/icon.png', 'Logo.imageset/logo.png']) made.add(path.join(assets, f)); // draw()
  for (const l of a.langs) {
    const words = T.en.map((k, i) => [k, (T[l] || T.en)[i]]);
    const say = (o) => o?.[l] || o?.en || '';
    words.push(['Widget name', say(a.widget.name)], ['Widget description', say(a.widget.about)], ['Widget first', say(WORDS[a.widget.from === 'site' ? 'signin' : 'begin'])],
      ['Widget example', say(a.widget.example)], ['Widget number', say(a.widget.number)]);
    for (const w of a.widget.more) for (const [k, v] of [['name', w.name], ['description', w.about], ['example', w.example], ['number', w.number]]) words.push([`Widget ${k} ${w.kind}`, say(v)]);
    write(path.join(dir, `${l}.lproj`, 'Localizable.strings'), words.map(([k, v]) => `${q(k)} = ${q(v)};`).join('\n') + '\n');
    const info = [`CFBundleDisplayName = ${q(a.names[l] || a.name)};`];
    if (a.apple.camera) info.push(`NSCameraUsageDescription = ${q(CAMERA[l] || CAMERA.en)};`);
    write(path.join(dir, `${l}.lproj`, 'InfoPlist.strings'), info.join('\n') + '\n');
  }
}
if (!process.argv.includes('--no-icons')) draw(only);

// ------------------------------------------------------------------ links of the site that open in the apps
if (team) {
  for (const a of only) write(path.join(HERE, 'Links', `${a.slug}.entitlements`), entitlements(`	<key>com.apple.developer.associated-domains</key><array><string>applinks:www.illerom.eu</string></array>`));
  write(path.join(ROOT, '.well-known/apple-app-site-association'), JSON.stringify({ applinks: { details: only.map((a) => ({ appIDs: [`${team}.${bundle(a)}`], components: [a.slug, a.apple.was].filter(Boolean).flatMap((s) => [{ '/': `/${s}/api/*`, exclude: true }, { '/': `/${s}/*` }]) })) } }, null, 2) + '\n');
}
function entitlements(inside) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n${inside}\n</dict>\n</plist>\n`;
}
const SANDBOX = ['app-sandbox', 'network.client', 'files.user-selected.read-write', 'print'].map((k) => `	<key>com.apple.security.${k}</key><true/>`).join('\n');
write(path.join(HERE, 'Mac.entitlements'), entitlements(SANDBOX));
const links = '	<key>com.apple.developer.associated-domains</key><array><string>applinks:www.illerom.eu</string></array>';
// The app and its widget (Shared/Session.swift): on the Mac a folder for the two, whose name begins with the team and so needs
// nothing from Apple; on iPhone and iPad the widget reads the keychain of the app, which needs no permission of its own.
const group = (a) => `${team}.${bundle(a)}`;
if (team) for (const a of only) {
  const w = (name, inside) => write(path.join(HERE, 'Links', `${name}-${a.slug}.entitlements`), entitlements(inside));
  const both = `	<key>com.apple.security.application-groups</key><array><string>${group(a)}</string></array>`;
  w('Mac', `${SANDBOX}\n${links}\n${both}`); // the Mac App Store
  w('Dmg', `${SANDBOX}\n${both}`);
  w('Widget', `	<key>keychain-access-groups</key><array><string>${group(a)}</string></array>`);
  w('MacWidget', `${['app-sandbox', 'network.client'].map((k) => `	<key>com.apple.security.${k}</key><true/>`).join('\n')}\n${both}`);
}

// ------------------------------------------------------------------ the project
const id = (...k) => createHash('sha256').update(k.join('/')).digest('hex').slice(0, 24).toUpperCase();
const target = (a) => a.names.en || a.name.replace(/[^A-Za-z0-9]/g, '');
const set = (o) => `{${Object.entries(o).map(([k, v]) => `${/^\w+$/.test(k) ? k : q(k)} = ${/^[\w.]+$/.test(v) ? v : q(v)}; `).join('')}}`;
const out = [], obj = (key, body) => out.push(`		${key} = ${body};`);
const SHELL = id('shell'), PLIST = id('plist'), PRODUCTS = id('products'), MAIN = id('main'), APPS = id('apps'), PROJECT = id('project'), SHARED = id('shared'), WIDGETS = id('widgets'), WIDGETPLIST = id('widgets', 'plist');
const configs = (key, both, more) => {
  for (const n of ['Debug', 'Release']) obj(id(key, n), `{isa = XCBuildConfiguration; buildSettings = ${set({ ...both, ...more[n] })}; name = ${n}; }`);
  obj(id(key, 'list'), `{isa = XCConfigurationList; buildConfigurations = (${id(key, 'Debug')}, ${id(key, 'Release')}); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; }`);
};
obj(SHELL, '{isa = PBXFileSystemSynchronizedRootGroup; path = Shell; sourceTree = "<group>"; }');
obj(PLIST, '{isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; }');
obj(SHARED, '{isa = PBXFileSystemSynchronizedRootGroup; path = Shared; sourceTree = "<group>"; }');
obj(WIDGETS, '{isa = PBXFileSystemSynchronizedRootGroup; path = Widget; sourceTree = "<group>"; }');
obj(WIDGETPLIST, '{isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Widget.plist; sourceTree = "<group>"; }');
obj(APPS, `{isa = PBXGroup; children = (${only.map((a) => id(a.slug, 'folder')).join(', ')}); path = Apps; sourceTree = "<group>"; }`);
obj(PRODUCTS, `{isa = PBXGroup; children = (${only.flatMap((a) => ['product', 'widget-product'].map((x) => id(a.slug, x))).join(', ')}); name = Products; sourceTree = "<group>"; }`);
obj(MAIN, `{isa = PBXGroup; children = (${[SHELL, SHARED, WIDGETS, APPS, PLIST, WIDGETPLIST, PRODUCTS].join(', ')}); sourceTree = "<group>"; }`);
for (const a of only) {
  const t = target(a), k = (x) => id(a.slug, x);
  obj(k('product'), `{isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = ${q(t + '.app')}; sourceTree = BUILT_PRODUCTS_DIR; }`);
  obj(k('folder'), `{isa = PBXFileSystemSynchronizedRootGroup; path = ${q(a.slug)}; sourceTree = "<group>"; }`);
  for (const p of ['Sources', 'Frameworks', 'Resources']) obj(k(p), `{isa = PBX${p}BuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; }`);
  obj(k('target'), `{isa = PBXNativeTarget; buildConfigurationList = ${k('list')}; buildPhases = (${['Sources', 'Frameworks', 'Resources', 'embed'].map(k).join(', ')}); buildRules = (); dependencies = (${k('depends')}); fileSystemSynchronizedGroups = (${[SHELL, k('folder'), SHARED].join(', ')}); name = ${q(t)}; productName = ${q(t)}; productReference = ${k('product')}; productType = "com.apple.product-type.application"; }`);
  const facts = {
    ILLEROM_SLUG: a.slug, ILLEROM_NAME: a.name, ILLEROM_START: a.start, ILLEROM_AGENT: `${t}App`, ILLEROM_GROUP: group(a), ILLEROM_WIDGET: a.widget.from,
    MARKETING_VERSION: a.apple.version,
  };
  configs(a.slug, {
    ...facts, ...(a.apple.was ? { ILLEROM_WAS: a.apple.was } : {}), ILLEROM_CAMERA: a.apple.camera ? 'YES' : 'NO', ILLEROM_FILE: t, PRODUCT_NAME: '$(ILLEROM_FILE)', PRODUCT_BUNDLE_IDENTIFIER: bundle(a), INFOPLIST_KEY_LSApplicationCategoryType: `public.app-category.${a.apple.category}`,
    ...(a.apple.camera ? { INFOPLIST_KEY_NSCameraUsageDescription: CAMERA.en } : {}),
    ...(team ? { CODE_SIGN_ENTITLEMENTS: `Links/${a.slug}.entitlements` } : {}), 'CODE_SIGN_ENTITLEMENTS[sdk=macosx*]': team ? `Links/Mac-${a.slug}.entitlements` : 'Mac.entitlements',
  }, {});
  const x = `${t}Widget`, e = (n) => k(`widget-${n}`);
  obj(e('product'), `{isa = PBXFileReference; explicitFileType = "wrapper.app-extension"; includeInIndex = 0; path = ${q(`${x}.appex`)}; sourceTree = BUILT_PRODUCTS_DIR; }`);
  for (const p of ['Sources', 'Frameworks', 'Resources']) obj(e(p), `{isa = PBX${p}BuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; }`);
  obj(e('target'), `{isa = PBXNativeTarget; buildConfigurationList = ${id(a.slug, 'widget', 'list')}; buildPhases = (${['Sources', 'Frameworks', 'Resources'].map(e).join(', ')}); buildRules = (); dependencies = (); fileSystemSynchronizedGroups = (${WIDGETS}, ${SHARED}, ${k('folder')}); name = ${q(x)}; productName = ${q(x)}; productReference = ${e('product')}; productType = "com.apple.product-type.app-extension"; }`);
  obj(e('inside'), `{isa = PBXBuildFile; fileRef = ${e('product')}; settings = {ATTRIBUTES = (RemoveHeadersOnCopy, ); }; }`);
  obj(k('embed'), `{isa = PBXCopyFilesBuildPhase; buildActionMask = 2147483647; dstPath = ""; dstSubfolderSpec = 13; files = (${e('inside')}); name = "Embed Foundation Extensions"; runOnlyForDeploymentPostprocessing = 0; }`);
  obj(e('proxy'), `{isa = PBXContainerItemProxy; containerPortal = ${PROJECT}; proxyType = 1; remoteGlobalIDString = ${e('target')}; remoteInfo = ${q(x)}; }`);
  obj(k('depends'), `{isa = PBXTargetDependency; target = ${e('target')}; targetProxy = ${e('proxy')}; }`);
  configs(`${a.slug}/widget`, {
    ...facts, ILLEROM_LOOK: a.widget.look, ILLEROM_PAINT: Object.entries(a.widget.paint).map(([k, v]) => `${k}:${v.join('/')}`).join(' '), ILLEROM_SYMBOL: a.widget.symbol, ...(a.widget.more.length ? { ILLEROM_MORE: a.widget.more.map((w) => [w.kind, w.look, w.symbol].join(':')).join(' '), SWIFT_ACTIVE_COMPILATION_CONDITIONS: ['$(inherited)', ...a.widget.more.map((_, i) => `WIDGET_${i + 2}`)].join(' ') } : {}), PRODUCT_NAME: '$(TARGET_NAME)', PRODUCT_BUNDLE_IDENTIFIER: `${bundle(a)}.widget`, INFOPLIST_FILE: 'Widget.plist', SKIP_INSTALL: 'YES', APPLICATION_EXTENSION_API_ONLY: 'YES', ASSETCATALOG_COMPILER_APPICON_NAME: '',
    LD_RUNPATH_SEARCH_PATHS: '$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks', 'LD_RUNPATH_SEARCH_PATHS[sdk=macosx*]': '$(inherited) @executable_path/../Frameworks @executable_path/../../../../Frameworks',
    ...(team ? { CODE_SIGN_ENTITLEMENTS: `Links/Widget-${a.slug}.entitlements`, 'CODE_SIGN_ENTITLEMENTS[sdk=macosx*]': `Links/MacWidget-${a.slug}.entitlements` } : {}),
  }, {});
  const ref = `<BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="${k('target')}" BuildableName="${t}.app" BlueprintName="${t}" ReferencedContainer="container:Illerom.xcodeproj"/>`;
  write(path.join(HERE, 'Illerom.xcodeproj/xcshareddata/xcschemes', `${a.slug}.xcscheme`), `<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="2700" version="1.7">
  <BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES"><BuildActionEntries><BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES">${ref}</BuildActionEntry></BuildActionEntries></BuildAction>
  <LaunchAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" launchStyle="0" useCustomWorkingDirectory="NO" debugDocumentVersioning="YES"><BuildableProductRunnable runnableDebuggingMode="0">${ref}</BuildableProductRunnable></LaunchAction>
  <ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/>
</Scheme>
`);
}
configs('project', {
  ALWAYS_SEARCH_USER_PATHS: 'NO', ASSETCATALOG_COMPILER_APPICON_NAME: 'AppIcon', ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME: 'AccentColor', CLANG_ENABLE_MODULES: 'YES',
  CODE_SIGN_STYLE: 'Automatic', ...(team ? { DEVELOPMENT_TEAM: team } : {}), CURRENT_PROJECT_VERSION: '1', DERIVE_MACCATALYST_PRODUCT_BUNDLE_IDENTIFIER: 'NO', 'ENABLE_HARDENED_RUNTIME[sdk=macosx*]': 'YES',
  ENABLE_USER_SCRIPT_SANDBOXING: 'YES', GENERATE_INFOPLIST_FILE: 'YES', INFOPLIST_FILE: 'Info.plist',
  INFOPLIST_KEY_UISupportedInterfaceOrientations_iPad: 'UIInterfaceOrientationPortrait UIInterfaceOrientationPortraitUpsideDown UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight',
  INFOPLIST_KEY_UISupportedInterfaceOrientations_iPhone: 'UIInterfaceOrientationPortrait UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight',
  IPHONEOS_DEPLOYMENT_TARGET: '17.0', LD_RUNPATH_SEARCH_PATHS: '$(inherited) @executable_path/Frameworks', SDKROOT: 'iphoneos', SUPPORTS_MACCATALYST: 'YES', SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD: 'NO',
  SWIFT_VERSION: '5.0', TARGETED_DEVICE_FAMILY: '1,2,6',
}, {
  Debug: { DEBUG_INFORMATION_FORMAT: 'dwarf', ENABLE_TESTABILITY: 'YES', ONLY_ACTIVE_ARCH: 'YES', SWIFT_ACTIVE_COMPILATION_CONDITIONS: 'DEBUG', SWIFT_OPTIMIZATION_LEVEL: '-Onone' },
  Release: { DEBUG_INFORMATION_FORMAT: 'dwarf-with-dsym', SWIFT_COMPILATION_MODE: 'wholemodule', VALIDATE_PRODUCT: 'YES' },
});
const regions = [...new Set(only.flatMap((a) => a.langs))];
obj(PROJECT, `{isa = PBXProject; attributes = {BuildIndependentTargetsInParallel = 1; LastUpgradeCheck = 2700; }; buildConfigurationList = ${id('project', 'list')}; developmentRegion = en; hasScannedForEncodings = 0; knownRegions = (${regions.map(q).join(', ')}, Base); mainGroup = ${MAIN}; preferredProjectObjectVersion = 77; productRefGroup = ${PRODUCTS}; projectDirPath = ""; projectRoot = ""; targets = (${only.flatMap((a) => ['target', 'widget-target'].map((x) => id(a.slug, x))).join(', ')}); }`);
write(path.join(HERE, 'Illerom.xcodeproj/project.pbxproj'), `// !$*UTF8*$!\n// Written by generate.mjs: do not edit by hand.\n{\n	archiveVersion = 1;\n	classes = {};\n	objectVersion = 77;\n	objects = {\n${out.join('\n')}\n	};\n	rootObject = ${PROJECT};\n}\n`);

// ------------------------------------------------------------------ the texts of the App Store
const texts = JSON.parse(fs.readFileSync(path.join(HERE, 'store.json'), 'utf8'));
/** "email, Google or SavAccount", in every language: there is no Google here (Shell/page.js). */
const noGoogle = (s) => s.replace(/(?:,|、| أو) ?Google(?= *(?:or|o|ou|oder|или|或|أو) *SavAccount)/g, '');
/** The widgets, before the last list of the description: the first with what it shows, the others with their name too. */
const HEADING = { en: ['WIDGET', 'WIDGETS'], it: ['WIDGET', 'WIDGET'], fr: ['WIDGET', 'WIDGETS'], de: ['WIDGET', 'WIDGETS'], es: ['WIDGET', 'WIDGETS'], 'pt-BR': ['WIDGET', 'WIDGETS'], 'zh-Hans': ['小组件', '小组件'], ru: ['ВИДЖЕТ', 'ВИДЖЕТЫ'], ar: ['الأداة', 'الأدوات'] };
const widgets = (text, w, l) => {
  const k = w.about[l] ? l : l.split('-')[0], blocks = text.split('\n\n'), at = blocks.findLastIndex((b) => b.includes('\n• '));
  if (at < 0 || !w.about[k]) throw new Error(`no place for the widgets in the description in ${l}`);
  const all = w.more.length ? [w, ...w.more].map((x) => `• ${x.name[k]}${k === 'zh-Hans' ? '：' : ': '}${x.about[k]}`) : [`• ${w.about[k]}`];
  return blocks.toSpliced(at, 0, [HEADING[k][w.more.length ? 1 : 0], ...all].join('\n')).join('\n\n');
};
const LIMIT = { name: 30, subtitle: 30, keywords: 100, promotional_text: 170, description: 4000 };
for (const a of only) {
  const own = texts[a.slug] || {}, langs = new Set([...Object.keys(a.store), ...Object.keys(own).filter((k) => k !== 'replace')]);
  for (const l of langs) {
    const from = a.store[l] || {}, mine = own[l] || {};
    const clean = (s) => (own.replace || []).filter((r) => r[0] === l).reduce((t, [, a1, b1]) => { if (!t.includes(a1)) throw new Error(`${a.slug} ${l}: "${a1}" is not in the text any more (store.json)`); return t.replace(a1, b1); }, noGoogle(s || ''));
    const files = { name: mine.name || from.name, subtitle: mine.subtitle, keywords: mine.keywords, promotional_text: mine.short || from.short, description: widgets(clean(mine.full || from.full), a.widget, l) };
    for (const [k, v] of Object.entries(files)) {
      if (!v) { if (k === 'name' || k === 'description') throw new Error(`${a.slug} ${l}: no ${k}`); continue; }
      if ([...v].length > LIMIT[k]) throw new Error(`${a.slug} ${l}: ${k} is ${[...v].length} characters, at most ${LIMIT[k]}`);
      const other = /google|android|\b(?:on|for|per|su) windows\b/i.exec(v);
      if (other) throw new Error(`${a.slug} ${l}: ${k} names ${other[0]}, which the App Store refuses: …${v.slice(Math.max(0, other.index - 40), other.index + 40)}…`);
      write(path.join(HERE, 'store', a.slug, l, `${k}.txt`), v + '\n');
    }
  }
}
for (const d of ['Apps', 'Links', 'store']) tidy(path.join(HERE, d));
console.log(`${only.length} apps${team ? '' : ' (no teamId in native/apps.json: only for the simulator and for this Mac)'}`);
