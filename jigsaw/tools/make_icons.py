"""Draws every icon and image of Jigsaw from the same piece: python make_icons.py <project dir>

The piece is cut with the same curve as the game (engine.js, linePoints): a tab on top and on the right, a blank on
the left and at the bottom. The title of the banner uses a rounded system font (Arial Rounded, macOS).
"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

P = sys.argv[1]
TOP, BOTTOM = (52, 211, 153), (4, 120, 87)
DARK, CREAM = (16, 35, 28), (241, 250, 246)
AA = 4
T = 0.1


def line_points(f):
    """The ten points of a cut line, [along, across], with its tab on the side f."""
    return [(0, 0), (.2, 0), (.5, -T * f), (.5 - T, T * f), (.5 - 2 * T, 3 * T * f), (.5 + 2 * T, 3 * T * f), (.5 + T, T * f), (.5, -T * f), (.8, 0), (1, 0)]


def cubic(p0, p1, p2, p3, n=24):
    out = []
    for i in range(1, n + 1):
        t = i / n
        out.append(tuple((1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * p1[k] + 3 * (1 - t) * t * t * p2[k] + t ** 3 * p3[k] for k in range(2)))
    return out


def piece():
    """The control points of the outline around (0, 0), a cell 100 wide: [(x, y), …] in groups of three after the start."""
    sides = []
    top = [(-50 + l * 100, -50 + w * 100) for l, w in line_points(-1)]            # tab up
    right = [(50 + w * 100, -50 + l * 100) for l, w in line_points(1)]            # tab to the right
    bottom = [(-50 + l * 100, 50 + w * 100) for l, w in line_points(-1)][::-1]    # blank
    left = [(-50 + w * 100, -50 + l * 100) for l, w in line_points(1)][::-1]      # blank
    for s in (top, right, bottom, left):
        sides.append(s)
    return sides


def outline(scale, cx, cy):
    pts = []
    for s in piece():
        q = [(cx + x * scale, cy + y * scale) for x, y in s]
        if not pts:
            pts.append(q[0])
        for i in range(1, 10, 3):
            pts += cubic(pts[-1], q[i], q[i + 1], q[i + 2])
    return pts


def svg_path(scale, cx, cy):
    d = ''
    for n, s in enumerate(piece()):
        q = [(round(cx + x * scale, 1), round(cy + y * scale, 1)) for x, y in s]
        if n == 0:
            d += f'M{q[0][0]},{q[0][1]}'
        for i in range(1, 10, 3):
            d += 'C' + ' '.join(f'{x},{y}' for x, y in q[i:i + 3])
    return d + 'Z'


def gradient(size, a=TOP, b=BOTTOM):
    img = Image.new('RGB', (64, 64))
    for y in range(64):
        for x in range(64):
            k = (x + y) / 126
            img.putpixel((x, y), tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(3)))
    return img.resize(size, Image.BICUBIC)


# On a 512 grid the cell is 250 wide; the tabs stick out up and right, so the piece sits a little down and left
CELL, CX, CY = 2.5, 256 - 36, 256 + 36


def mark(size, inset=1.0, fill=(255, 255, 255, 255), shadow=True):
    """The piece alone, on a transparent square."""
    s = size * AA
    k = s / 512 * inset
    off = s * (1 - inset) / 2
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    pts = outline(CELL * k, off + CX * k, off + CY * k)
    if shadow:
        sh = Image.new('RGBA', (s, s), (0, 0, 0, 0))
        ImageDraw.Draw(sh).polygon([(x, y + 10 * k) for x, y in pts], fill=(3, 60, 44, 110))
        img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(9 * k)))
    d = ImageDraw.Draw(img)
    d.polygon(pts, fill=fill)
    return img.resize((size, size), Image.LANCZOS)


def icon(size, radius=116, inset=1.0, bleed=False):
    bg = gradient((size, size)).convert('RGBA')
    out = Image.alpha_composite(bg, mark(size, inset))
    if not bleed and radius:
        mask = Image.new('L', (size * AA, size * AA), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * AA - 1, size * AA - 1), radius * size * AA / 512, fill=255)
        out.putalpha(mask.resize((size, size), Image.LANCZOS))
    return out


def svg():
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
            f'<stop offset="0" stop-color="#34D399"/><stop offset="1" stop-color="#047857"/></linearGradient></defs>'
            '<rect width="512" height="512" rx="116" fill="url(#g)"/>'
            f'<path d="{svg_path(CELL, CX, CY + 10)}" fill="#033C2C" opacity=".28"/>'
            f'<path d="{svg_path(CELL, CX, CY)}" fill="#fff"/></svg>\n')


def banner(size, title_size, sub, sub_size):
    w, h = size
    img = gradient(size).convert('RGBA')
    # A few pale pieces in the background
    for x, y, s, a in ((.08, .2, 150, 26), (.3, .86, 190, 22), (.93, .16, 230, 24), (.74, .9, 160, 26), (.52, .1, 120, 20)):
        m = mark(s, shadow=False, fill=(255, 255, 255, a * 2))
        img.alpha_composite(m, (int(w * x - s / 2), int(h * y - s / 2)))
    tile = int(h * .44)
    img.alpha_composite(mark(tile), (int(w * .09), int(h / 2 - tile / 2)))
    d = ImageDraw.Draw(img)
    path = '/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf'
    f1, f2 = ImageFont.truetype(path, title_size), ImageFont.truetype(path, sub_size)
    x = int(w * .09) + tile + int(w * .03)
    total = title_size + 18 + len(sub) * (sub_size + 10)
    y = (h - total) // 2
    d.text((x, y), 'Jigsaw', font=f1, fill=(255, 255, 255, 255))
    y += title_size + 26
    for line in sub:
        d.text((x + 4, y), line, font=f2, fill=(232, 250, 242, 255))
        y += sub_size + 10
    return img


os.makedirs(f'{P}/icons', exist_ok=True)
open(f'{P}/icons/favicon.svg', 'w').write(svg())
icon(32).save(f'{P}/icons/favicon-32.png')
icon(180, radius=0, bleed=True).save(f'{P}/icons/apple-touch-icon.png')
icon(192).save(f'{P}/icons/icon-192.png')
icon(512).save(f'{P}/icons/icon-512.png')
icon(512, inset=.72, bleed=True).save(f'{P}/icons/icon-maskable-512.png')
icon(256).save(f'{P}/../assets/projects/jigsaw.png')
banner((1200, 630), 132, ['Puzzle worlds, pieces', 'you turn as you like'], 44).convert('RGB').save(f'{P}/og-image.png', optimize=True)

# The Android app (android/): the icon of the store, the feature graphic and the launcher icons, with their layers
A = f'{P}/android'
if os.path.isdir(A):
    os.makedirs(f'{A}/store/en-GB', exist_ok=True)
    icon(512, radius=0, bleed=True).convert('RGB').save(f'{A}/play-store-icon-512.png')
    banner((1024, 500), 112, ['Puzzle worlds, pieces', 'you turn as you like'], 38).convert('RGB').save(f'{A}/store/en-GB/feature-graphic-1024x500.png', optimize=True)
    for name, launcher, layers in (('mdpi', 48, 108), ('hdpi', 72, 162), ('xhdpi', 96, 216), ('xxhdpi', 144, 324), ('xxxhdpi', 192, 432)):
        r = f'{A}/app/src/main/res/mipmap-{name}'
        os.makedirs(r, exist_ok=True)
        icon(launcher).save(f'{r}/ic_launcher.png')
        icon(launcher, radius=256).save(f'{r}/ic_launcher_round.png')
        gradient((layers, layers)).save(f'{r}/ic_launcher_background.png')
        mark(layers, .6).save(f'{r}/ic_launcher_foreground.png')
        mark(layers, .6, shadow=False).save(f'{r}/ic_launcher_monochrome.png')
