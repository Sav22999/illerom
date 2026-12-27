#!/usr/bin/env python3
"""The achievements of Google Play Games of the Android games.

  python3 tools/play-games.py build [slug…]   what Play Console imports: <slug>/android/store/play-games.zip
                                              (Play Games Services > Achievements > Import achievements)
  python3 tools/play-games.py ids <slug> <file>   after the import: writes the ids of Google in the app, from the file of
                                              "Get resources" (Android XML) saved from the same page

The badges of GameKit are the achievements of its games: drawings of gamekit/badges.js, names of gamekit/kit-i18n.js. The
others are in tools/play-games.json, with the points of all. Needs Chrome, node and Pillow.
"""
import csv, io, json, os, re, subprocess, sys, tempfile, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
KIT = ['chess', 'connect-four', 'faceguess', 'jigsaw', 'letterhop', 'prism-mine', 'sea-battle', 'sudoku']
DATA = json.loads((ROOT / 'tools/play-games.json').read_text(encoding='utf-8'))
LOCALES = {'it': 'it-IT', 'es': 'es-ES', 'fr': 'fr-FR', 'de': 'de-DE', 'pt': 'pt-BR', 'zh': 'zh-CN', 'ru': 'ru-RU', 'ar': 'ar'}
SIZE = 512


def node(script, *args):
    return json.loads(subprocess.run(['node', '-e', script, *args], check=True, capture_output=True, text=True).stdout)


def badges_js(slug):
    """badges.js, with the drawings of the games that are not of GameKit added to its tables."""
    js = (ROOT / 'gamekit/badges.js').read_text(encoding='utf-8')
    g = DATA['games'].get(slug)
    if g:
        for table, value in (('EMBLEMS', {slug: g['emblems']}), ('PALETTE', {slug: g['palette']})):
            head = 'const %s = {' % table
            assert js.count(head) == 1, table
            js = js.replace(head, head + json.dumps(value)[1:-1] + ',')
        # After the table: some ids are the same as those of GameKit and must win over them
        assert js.count('    const TINTS = {') == 1
        js = js.replace('    const TINTS = {', '    Object.assign(BADGES, %s);\n    const TINTS = {' % json.dumps({a[0]: a[2] for a in g['achievements']}))
    return js


def achievements(slug):
    """[(id, points, {lang: [name, how]})]"""
    if slug in DATA['games']:
        return [(a[0], a[1], a[3]) for a in DATA['games'][slug]['achievements']]
    kit = json.loads((ROOT / slug / 'kit.json').read_text(encoding='utf-8'))
    out = node('''const fs = require('fs'), w = global.window = {};
        global.document = {createElementNS: () => ({setAttribute() {}})};
        const [root, kit] = process.argv.slice(1);
        for (const f of ['badges.js', 'kit-i18n.js']) (0, eval)(fs.readFileSync(root + '/gamekit/' + f, 'utf8'));
        const src = fs.readFileSync(root + '/gamekit/kit-i18n.js', 'utf8');
        const I = Object.values(w).find(x => x && x.LANGS), out = [];
        for (const id of w.GameKitBadges.list(JSON.parse(kit))) out.push([id, Object.fromEntries(I.LANGS.map(l => [l, [I.t(l, 'badge_' + id), I.t(l, 'badge_' + id + '_how')]]))]);
        console.log(JSON.stringify(out));''', str(ROOT), json.dumps(kit))
    return [(i, DATA['points'][i], texts) for i, texts in out]


def draw(slug, ids, folder):
    """One picture with all the badges in a column, cut in pieces: Chrome is opened once per game."""
    page = '''<!doctype html><meta charset="utf-8"><style>body{margin:0;font-family:Inter,Helvetica,Arial,sans-serif}svg{display:block;width:%dpx;height:%dpx}</style>
<body><script>%s</script><script>for (const id of %s) document.body.append(window.GameKitBadges.badge(id, {slug: %s}, false));</script>''' % (SIZE, SIZE, badges_js(slug), json.dumps(ids), json.dumps(slug))
    html, png = folder / 'page.html', folder / 'page.png'
    html.write_text(page, encoding='utf-8')
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000',
                    f'--user-data-dir={folder}/chrome', f'--window-size={SIZE},{SIZE * len(ids)}', f'--screenshot={png}', html.as_uri()], check=True, capture_output=True)
    sheet = Image.open(png).convert('RGBA')
    assert sheet.size == (SIZE, SIZE * len(ids)), sheet.size
    icons = {}
    for n, i in enumerate(ids):
        im = sheet.crop((0, SIZE * n, SIZE, SIZE * (n + 1)))
        assert im.getbbox(), i
        b = io.BytesIO()
        im.save(b, 'PNG', optimize=True)
        icons[i] = b.getvalue()
    return icons


def rows(lines):
    b = io.StringIO()
    csv.writer(b, lineterminator='\n').writerows(lines)
    return b.getvalue()


def build(slug):
    items = achievements(slug)
    total = sum(p for _, p, _ in items)
    assert len(items) >= 10 and total <= 1000, (slug, len(items), total)
    assert all(p % 5 == 0 and 5 <= p <= 200 for _, p, _ in items)
    clean = lambda s: re.sub(r'\s*,\s*', ' ', s)  # the import takes no commas
    name = {i: clean(t['en'][0]) for i, _, t in items}
    assert len(set(name.values())) == len(items), slug
    meta = [[name[i], clean(t['en'][1]), 'False', '', 'Revealed', p, n + 1] for n, (i, p, t) in enumerate(items)]
    loc = [[name[i], clean(t[l][0]), clean(t[l][1]), LOCALES[l]] for i, _, t in items for l in t if l != 'en']
    with tempfile.TemporaryDirectory() as tmp:
        icons = draw(slug, [i for i, _, _ in items], Path(tmp))
    out = ROOT / slug / 'android/store/play-games.zip'
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('AchievementsMetadata.csv', rows(meta))
        z.writestr('AchievementsLocalizations.csv', rows(loc))
        z.writestr('AchievementsIconsMappings.csv', rows([[name[i], i + '.png'] for i, _, _ in items]))
        for i, png in icons.items():
            assert len(png) < 1_000_000, i
            z.writestr(i + '.png', png)
    print(f'{slug}: {len(items)} achievements, {total} points, {out.stat().st_size // 1024} KB')


def ids(slug, file):
    got = {e.get('name'): (e.text or '').strip() for e in ET.parse(file).getroot().iter('string')}
    key = lambda s: re.sub(r'[^a-z0-9]+', '_', s.lower()).strip('_')  # how Play Console names the resources
    app = got.get('app_id') or got.get('game_services_project_id') or ''
    assert re.fullmatch(r'\d+', app), 'no app_id in the file'
    lines = [f'    <string name="game_services_project_id" translatable="false">{app}</string>']
    for i, _, t in achievements(slug):
        v = got.get('achievement_' + key(t['en'][0]))
        assert v and re.fullmatch(r'[\w-]+', v), f'{i}: not in the file'
        lines.append(f'    <string name="achievement_{i}" translatable="false">{v}</string>')
    path = ROOT / slug / 'android/app/src/main/res/values/play-games.xml'
    head = path.read_text(encoding='utf-8').split('<resources>')[0]
    path.write_text(head + '<resources>\n' + '\n'.join(lines) + '\n</resources>\n', encoding='utf-8')
    print(f'{slug}: {len(lines) - 1} ids written')


if __name__ == '__main__':
    if sys.argv[1:2] == ['build']:
        for s in sys.argv[2:] or KIT + list(DATA['games']):
            build(s)
    elif sys.argv[1:2] == ['ids'] and len(sys.argv) == 4:
        ids(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
