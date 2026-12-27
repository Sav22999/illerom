"""
The QR codes of assets/getapp.js: one SVG per Android app, to its Google Play page, shown to who opens the project on a
computer. They carry a short address (/a/<folder of the project>, see index.php) in capitals: the shorter the text, the
bigger the dots, and capitals take less room in a QR code. Made once here (no QR library is loaded by the pages):
    pip install segno && python3 tools/getapp-qr.py
Writes assets/getapp/<package>.svg for every page that includes getapp.js with a data-play package.
"""
import glob
import os
import re

import segno

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'assets', 'getapp')
URL = 'HTTPS://WWW.ILLEROM.EU/A/{}'

os.makedirs(OUT, exist_ok=True)
packages = {}
for page in glob.glob(os.path.join(ROOT, '*', 'index.php')) + glob.glob(os.path.join(ROOT, '*', 'index.html')):
    s = open(page, encoding='utf-8').read()
    for tag in re.findall(r'<script[^>]+getapp\.js[^>]*>', s):
        m = re.search(r'data-play="([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+)"', tag)
        if m:
            packages[m.group(1)] = os.path.basename(os.path.dirname(page))
for pkg, slug in sorted(packages.items()):
    qr = segno.make(URL.format(slug.upper()), error='m')
    path = os.path.join(OUT, pkg + '.svg')
    qr.save(path, kind='svg', scale=4, border=2, dark='#141414', light='#ffffff', xmldecl=False, svgns=True, nl=False)
    print('made', os.path.relpath(path, ROOT), qr.designator)
