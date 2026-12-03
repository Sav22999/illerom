"""
The QR codes of assets/getapp.js: one SVG per Android app, to its Google Play page, shown to who opens the project on a
computer. Made once here (no QR library is loaded by the pages):
    pip install segno && python3 tools/getapp-qr.py
Writes assets/getapp/<package>.svg for every page that includes getapp.js with a data-play package.
"""
import glob
import os
import re

import segno

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'assets', 'getapp')
URL = 'https://play.google.com/store/apps/details?id={}&referrer=utm_source%3Dillerom%26utm_medium%3Dweb_qr'

os.makedirs(OUT, exist_ok=True)
packages = set()
for page in glob.glob(os.path.join(ROOT, '*', 'index.php')) + glob.glob(os.path.join(ROOT, '*', 'index.html')):
    s = open(page, encoding='utf-8').read()
    for tag in re.findall(r'<script[^>]+getapp\.js[^>]*>', s):
        m = re.search(r'data-play="([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+)"', tag)
        if m:
            packages.add(m.group(1))
for pkg in sorted(packages):
    qr = segno.make(URL.format(pkg), error='m')
    path = os.path.join(OUT, pkg + '.svg')
    qr.save(path, kind='svg', scale=4, border=2, dark='#141414', light='#ffffff', xmldecl=False, svgns=True, nl=False)
    print('made', os.path.relpath(path, ROOT), qr.designator)
