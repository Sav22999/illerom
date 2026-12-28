#!/usr/bin/env python3
"""The icons for Windows and Linux (icons/<app>/), from those of the apps for Apple (../apple/generate.mjs), with round corners."""
import json, pathlib
from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).resolve().parent.parent
B = 1024
for slug, a in json.loads((HERE.parent / 'apps.json').read_text())['apps'].items():
    if 'desktop' not in a: continue
    src = Image.open(HERE.parent / f'apple/Apps/{slug}/Assets.xcassets/AppIcon.appiconset/icon.png').convert('RGB')
    m = B // 24
    mask = Image.new('L', (B * 2, B * 2), 0)
    ImageDraw.Draw(mask).rounded_rectangle((m * 2, m * 2, (B - m) * 2 - 1, (B - m) * 2 - 1), int(B * 0.2) * 2, fill=255)
    icon = Image.new('RGBA', (B, B))
    icon.paste(src.resize((B - 2 * m, B - 2 * m), Image.LANCZOS), (m, m))
    icon.putalpha(mask.resize((B, B), Image.LANCZOS))
    out = HERE / 'icons' / slug
    out.mkdir(parents=True, exist_ok=True)
    for s in (16, 32, 48, 64, 128, 256, 512): icon.resize((s, s), Image.LANCZOS).save(out / f'{s}x{s}.png', optimize=True)
    icon.resize((256, 256), Image.LANCZOS).save(out / 'icon.ico', sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
    print(slug)
