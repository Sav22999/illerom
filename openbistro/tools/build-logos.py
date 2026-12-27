#!/usr/bin/env python3
"""The logos of OpenBistro (brand/): icon, name, lockup and lockup with the payoff, for light and dark backgrounds and in one
colour, as SVG and PNG, and the pictures of a shared link (og-image.png, og-image-it.png). The letters are outlines of Inter
(assets/fonts/, SIL OFL), so nothing needs the font. Needs Python with fontTools, brotli and Pillow, and Chrome (CHROME=...).

    python3 tools/build-logos.py
"""
import os, re, subprocess, tempfile, zipfile
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'brand'
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
CORAL, TEAL, CREAM = '#FF6B52', '#1F4B57', '#FFF0DA'
OPEN_LIGHT = '#C8402A'  # the coral, darker: readable on a light background
PAYOFF = {'en': 'Run your restaurant: tables, orders, menu and bills', 'it': 'Gestisci il tuo ristorante: tavoli, ordini, menu e conti'}

fonts = {}
def font(weight):
    if weight not in fonts:
        f = TTFont(ROOT / 'assets/fonts/inter-latin-wght-normal.woff2')
        fonts[weight] = instantiateVariableFont(f, {'wght': weight})
    return fonts[weight]

def text(s, weight, size, x, y, spacing=0.0):
    """The outline of a line of text starting at x, on the baseline y; spacing in em. Returns the path and the end."""
    f = font(weight); up = f['head'].unitsPerEm; k = size / up
    glyphs, cmap, kern = f.getGlyphSet(), f.getBestCmap(), pairs(f)
    d, prev = '', None
    for ch in s:
        g = cmap[ord(ch)]
        x += kern.get((prev, g), 0) * k
        pen = SVGPathPen(glyphs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.'))
        glyphs[g].draw(TransformPen(pen, (k, 0, 0, -k, x, y)))
        d += pen.getCommands()
        x += glyphs[g].width * k + spacing * size
        prev = g
    return d, x - spacing * size

def pairs(f):
    """The kerning of the few pairs used here (GPOS, format 1 and 2)."""
    if hasattr(f, '_pairs'): return f._pairs
    out, want = {}, {f.getBestCmap()[ord(c)] for c in set('OpenBistro' + ''.join(PAYOFF.values()))}
    if 'GPOS' in f:
        gpos = f['GPOS'].table
        look = {i for r in gpos.FeatureList.FeatureRecord if r.FeatureTag == 'kern' for i in r.Feature.LookupListIndex}
        for i in sorted(look):
            for st in gpos.LookupList.Lookup[i].SubTable:
                st = getattr(st, 'ExtSubTable', st)
                if st.LookupType != 2: continue
                for a in want & set(st.Coverage.glyphs):
                    if st.Format == 1:
                        for r in st.PairSet[st.Coverage.glyphs.index(a)].PairValueRecord:
                            if r.SecondGlyph in want and r.Value1: out.setdefault((a, r.SecondGlyph), getattr(r.Value1, 'XAdvance', 0))
                    else:
                        c1 = st.ClassDef1.classDefs.get(a, 0)
                        for b in want:
                            v = st.Class1Record[c1].Class2Record[st.ClassDef2.classDefs.get(b, 0)].Value1
                            if v and getattr(v, 'XAdvance', 0): out.setdefault((a, b), v.XAdvance)
    f._pairs = out
    return out

full = re.search(r'<svg[^>]*>(?:<title>.*?</title>)?(.*)</svg>', (ROOT / 'icons/icon.svg').read_text(), re.S).group(1)

def mono(colour):
    """One colour: the four tiles are solid and apart, the symbols are cut out of them."""
    cut = ('<g transform="translate(134 134)"><circle r="90"/><circle r="42" fill="#fff"/></g>'
           '<g transform="translate(378 134)"><path d="M-52 -90H52C62 -36 46 10 0 10S-62 -36 -52 -90Z"/><path d="M-39 -42H39C36 -20 24 -9 0 -9S-36 -20 -39 -42Z" fill="#fff"/><rect x="-8" y="4" width="16" height="70"/><path d="M-48 90A48 27 0 0 1 48 90Z"/></g>'
           '<g transform="translate(135 378)"><path d="M-66 -88H10A43 43 0 0 1 32.98 -8.66A50 50 0 0 1 15 88H-66Z"/><path d="M-30 -58H9A13 13 0 0 1 9 -32H-30ZM-30 18H13A20 20 0 0 1 13 58H-30Z" fill="#fff"/></g>'
           '<g transform="translate(378 380)"><circle cy="-62" r="17"/><path d="M-82 36A82 82 0 0 1 82 36Z"/><rect x="-92" y="48" width="184" height="28" rx="14"/></g>'
           '<path d="M249 0h14v512h-14zM0 249h512v14H0z"/>')
    return f'<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><rect width="512" height="512" rx="118" fill="#fff"/><g fill="#000">{cut}</g></mask></defs><rect width="512" height="512" fill="{colour}" mask="url(#m)"/>'

def svg(w, h, body, title='OpenBistro'):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" width="{w:g}" height="{h:g}"><title>{title}</title>{body}</svg>\n'

def name(x, base, size, c1, c2):
    a, x = text('Open', 560, size, x, base, -.035)
    b, x = text('Bistro', 760, size, x - .035 * size, base, -.035)
    return f'<path fill="{c1}" d="{a}"/><path fill="{c2}" d="{b}"/>', x

def lockup(icon, c1, c2, payoff='', c3=''):
    """The icon and the name: the letters are as tall as 47% of the icon, centred on it; with the payoff the two lines are."""
    H, size = 160, 104
    cap = .727 * size
    base = (H + cap) / 2 if not payoff else 82
    body, end = name(H + 34, base, size, c1, c2)
    if payoff:
        d, e2 = text(payoff, 480, 33, H + 37, 136, -.008)
        body += f'<path fill="{c3}" d="{d}"/>'; end = max(end, e2)
    return svg(round(end + 2), H, f'<g transform="scale({H / 512})">{icon}</g>{body}')

files = {
    'icon': svg(512, 512, full), 'icon-mono': svg(512, 512, mono('#000')), 'icon-mono-dark': svg(512, 512, mono('#fff')),
    'lockup': lockup(full, OPEN_LIGHT, TEAL), 'lockup-dark': lockup(full, CORAL, CREAM),
    'lockup-mono': lockup(mono('#000'), '#000', '#000'), 'lockup-mono-dark': lockup(mono('#fff'), '#fff', '#fff'),
}
for l, p in PAYOFF.items():
    files[f'lockup-payoff-{l}'] = lockup(full, OPEN_LIGHT, TEAL, p, '#47585D')
    files[f'lockup-payoff-{l}-dark'] = lockup(full, CORAL, CREAM, p, '#C9D3D0')
for k, c in {'name': (OPEN_LIGHT, TEAL), 'name-dark': (CORAL, CREAM), 'name-mono': ('#000', '#000'), 'name-mono-dark': ('#fff', '#fff')}.items():
    body, end = name(4, 100, 128, *c)
    files[k] = svg(round(end + 6), 136, body)

def shoot(markup, w, h, out, scale=1, clear=True):
    with tempfile.TemporaryDirectory() as t:
        (Path(t) / 'p.html').write_text(f'<!doctype html><meta charset="utf-8"><style>body{{margin:0}}svg{{display:block}}</style>{markup}')
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--user-data-dir={t}/c', f'--force-device-scale-factor={scale}', f'--window-size={max(w, 500)},{max(h, 200)}',
                        *(['--default-background-color=00000000'] if clear else []), f'--screenshot={t}/o.png', f'file://{t}/p.html'], check=True, stderr=subprocess.DEVNULL, stdout=subprocess.DEVNULL)
        im = Image.open(f'{t}/o.png').convert('RGBA' if clear else 'RGB').crop((0, 0, w * scale, h * scale))
        im.save(out, optimize=True)

def og(lang):
    """The picture of a shared link: the lockup and the payoff on the cream, the four tiles large at the side."""
    big = '<g transform="translate(738 113) scale(.789)">' + full.replace('id="r"', 'id="o"').replace('#r)', '#o)') + '</g>'
    n, _ = name(72, 300, 118, OPEN_LIGHT, TEAL)
    words = {'en': ['Run your restaurant: tables,', 'orders, menu and bills.'], 'it': ['Gestisci il tuo ristorante:', 'tavoli, ordini, menu e conti.']}[lang]
    lines = ''.join(f'<path fill="#1B2B30" d="{text(s, 520, 43, 76, 372 + i * 56, -.012)[0]}"/>' for i, s in enumerate(words))
    foot = {'en': 'Free and open source', 'it': 'Gratuito e open source'}[lang]
    lines += f'<path fill="#5A6A6E" d="{text(foot, 520, 27, 76, 540, -.005)[0]}"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630"><rect width="1200" height="630" fill="#FFFDF9"/>{big}{n}{lines}</svg>'

if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for k, s in files.items():
        (OUT / f'openbistro-{k}.svg').write_text(s)
        w, h = map(float, re.search(r'viewBox="0 0 (\S+) (\S+)"', s).groups())
        shoot(s, int(w), int(h), OUT / f"openbistro-{k}.png", 2)
    shoot(og('en'), 1200, 630, ROOT / 'og-image.png', 1, False)
    shoot(og('it'), 1200, 630, ROOT / 'og-image-it.png', 1, False)
    with zipfile.ZipFile(OUT / 'openbistro-logos.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(OUT.glob('openbistro-*.[sp][vn]g')): z.write(f, f'openbistro-logos/{f.name}')
    print(len(files), 'logos,', 'og-image.png, og-image-it.png')
