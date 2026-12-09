"""MyCurriculum icons: python3 tools/make_icons.py [--web] (needs Pillow and Inkscape).

The logo is icons/favicon.svg: a CV page as the app's templates draw it (an indigo column with the photo, the name,
two sections) on an amber tile. Its <g id="tile"> and <g id="mark">
are rendered apart: the maskable and Play icons have a square tile and the mark inside the safe zone, the Android
adaptive foreground is the mark alone.

The wordmark: "My" in Poppins Bold, indigo, then "Curriculum" in PT Serif Bold (the CV serif of the app) underlined in
amber. og-image.png and the Play feature graphics use it; assets/app.css draws the same (.brand).

--web: only the icons of the site (icons/ and the Illerom project image), not the Android ones.
"""
import re
import shutil
import sys
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / 'icons'
SITE_IMAGE = ROOT.parent / 'assets' / 'projects' / 'mycurriculum.png'  # the icon on the Illerom site
SVG = (ICONS / 'favicon.svg').read_text()
INKSCAPE = shutil.which('inkscape') or '/Applications/Inkscape.app/Contents/MacOS/inkscape'


def render(svg, size):
    with tempfile.TemporaryDirectory() as tmp:
        src, out = Path(tmp) / 'logo.svg', Path(tmp) / 'logo.png'
        src.write_text(svg)
        subprocess.run([INKSCAPE, str(src), '--export-type=png', f'--export-filename={out}', f'--export-width={size}', f'--export-height={size}'],
                       check=True, capture_output=True)
        return Image.open(out).convert('RGBA')


def part(svg, name):
    """The <g id="name">…</g> group of the logo (its groups hold no nested <g>)."""
    return re.search(r'<g id="%s">.*?</g>' % name, svg, re.S)


def logo(size, maskable=False):
    svg = SVG
    if maskable:
        tile = part(svg, 'tile')
        svg = svg[:tile.start()] + tile.group(0).replace('rx="15"', 'rx="0"') + svg[tile.end():]
        mark = part(svg, 'mark')
        svg = svg[:mark.start()] + '<g transform="translate(32 32) scale(.8) translate(-32 -32)">' + mark.group(0) + '</g>' + svg[mark.end():]
    return render(svg, size)


def wordmark(d, x, y, size, my=(61, 82, 213), rest=(27, 31, 59), line=(255, 179, 71)):
    """Writes the name as the logo does (x, y: top left of the text); returns its width."""
    sans = ImageFont.truetype(str(ROOT / 'fonts' / 'poppins' / 'bold.ttf'), round(size * .97))
    serif = ImageFont.truetype(str(ROOT / 'fonts' / 'PT_Serif-Web-Bold.ttf'), size)
    base = y + serif.getmetrics()[0]  # both words on the same baseline
    d.text((x, base), 'My', font=sans, fill=my, anchor='ls')
    w = d.textlength('My', font=sans) + size * .05
    rw = d.textlength('Curriculum', font=serif)
    d.rounded_rectangle((x + w, base + size * .12, x + w + rw, base + size * .22), radius=size * .05, fill=line)
    d.text((x + w, base), 'Curriculum', font=serif, fill=rest, anchor='ls')
    return w + rw


def og_image():
    W, H = 1200, 630
    img = Image.new('RGB', (W, H), (244, 242, 236))
    d = ImageDraw.Draw(img)
    # soft indigo band on the right with a sample CV sheet
    d.rounded_rectangle((690, -40, 1260, 670), radius=60, fill=(61, 82, 213))
    sheet = (770, 90, 1130, 560)
    d.rounded_rectangle((sheet[0] + 10, sheet[1] + 14, sheet[2] + 10, sheet[3] + 14), radius=18, fill=(40, 52, 150))
    d.rounded_rectangle(sheet, radius=18, fill=(255, 255, 255))
    d.rectangle((sheet[0], sheet[1] + 18, sheet[0] + 110, sheet[3] - 18), fill=(61, 82, 213))
    d.rounded_rectangle((sheet[0], sheet[1], sheet[0] + 110, sheet[1] + 40), radius=18, fill=(61, 82, 213))
    d.rounded_rectangle((sheet[0], sheet[3] - 40, sheet[0] + 110, sheet[3]), radius=18, fill=(61, 82, 213))
    d.ellipse((sheet[0] + 22, sheet[1] + 28, sheet[0] + 88, sheet[1] + 94), fill=(255, 255, 255))
    for i, w in enumerate([70, 54, 62, 40, 58, 46]):
        y = sheet[1] + 130 + i * 26
        d.rounded_rectangle((sheet[0] + 20, y, sheet[0] + 20 + w, y + 8), radius=4, fill=(150, 162, 235))
    x0 = sheet[0] + 135
    d.rounded_rectangle((x0, sheet[1] + 34, x0 + 170, sheet[1] + 52), radius=9, fill=(30, 34, 48))
    d.rounded_rectangle((x0, sheet[1] + 64, x0 + 110, sheet[1] + 76), radius=6, fill=(61, 82, 213))
    for block in range(3):
        y = sheet[1] + 120 + block * 120
        d.rounded_rectangle((x0, y, x0 + 70, y + 10), radius=5, fill=(61, 82, 213))
        for j, w in enumerate([190, 160, 175]):
            d.rounded_rectangle((x0, y + 26 + j * 20, x0 + w, y + 34 + j * 20), radius=4, fill=(210, 214, 228))

    serif = ImageFont.truetype(str(ROOT / 'fonts' / 'PT_Serif-Web-Bold.ttf'), 76)
    sans = ImageFont.truetype(str(ROOT / 'fonts' / 'Roboto-Regular.ttf'), 29)
    sans_b = ImageFont.truetype(str(ROOT / 'fonts' / 'Roboto-Medium.ttf'), 29)
    mark = logo(96)
    img.paste(mark, (80, 90), mark)
    wordmark(d, 196, 104, 50)
    d.text((80, 250), 'Your CV,', font=serif, fill=(27, 31, 59))
    d.rectangle((80, 392, 80 + d.textlength('every language', font=serif), 412), fill=(255, 205, 140))
    d.text((80, 336), 'every language', font=serif, fill=(61, 82, 213))
    d.text((80, 470), 'Templates · PDF download · Web page', font=sans, fill=(100, 106, 130))
    d.text((80, 520), 'Import your existing CV from a PDF', font=sans_b, fill=(27, 31, 59))
    return img


ANDROID = ROOT / 'android'
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def android_foreground(size):
    """Adaptive icon foreground: the drawing without its tile, inside the 66/108 safe zone, on transparency."""
    tile, mark = part(SVG, 'tile'), part(SVG, 'mark')
    svg = SVG[:tile.start()] + '<g transform="translate(32 32) scale(.62) translate(-32 -32)">' + mark.group(0) + '</g>' + SVG[mark.end():]
    return render(svg, size)


def android_icons():
    """Launcher icons for android/: legacy square and round icons plus the adaptive foreground, every density."""
    for name, k in DENSITIES.items():
        d = ANDROID / 'app/src/main/res' / f'mipmap-{name}'
        d.mkdir(parents=True, exist_ok=True)
        legacy = logo(round(48 * k))
        legacy.save(d / 'ic_launcher.png')
        full = logo(round(48 * k), maskable=True)
        mask = Image.new('L', full.size, 0)
        ImageDraw.Draw(mask).ellipse((0, 0, full.size[0] - 1, full.size[1] - 1), fill=255)
        rnd = Image.new('RGBA', full.size, (0, 0, 0, 0))
        rnd.paste(full, (0, 0), mask)
        rnd.save(d / 'ic_launcher_round.png')
        android_foreground(round(108 * k)).save(d / 'ic_launcher_foreground.png')
    # Google Play: 512×512, full bleed (the store applies its own mask)
    logo(512, maskable=True).convert('RGB').save(ANDROID / 'play-store-icon-512.png')


def feature_graphic(lang):
    """Google Play feature graphic (1024×500): name and tagline, and a phone showing the CV preview screenshot."""
    W, H = 1024, 500
    img = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(img)
    for x in range(W):  # indigo gradient, like the icon
        t = x / W
        d.line([(x, 0), (x, H)], fill=(int(84 + (44 - 84) * t), int(104 + (60 - 104) * t), int(234 + (168 - 234) * t)))
    shot = ROOT / 'store' / 'screens' / lang / '2-preview.png'
    if shot.exists():
        phone_w, phone_h = 250, 444
        sc = Image.open(shot).convert('RGB').resize((phone_w - 20, phone_h - 20))
        frame = Image.new('RGBA', (phone_w, phone_h), (0, 0, 0, 0))
        ImageDraw.Draw(frame).rounded_rectangle((0, 0, phone_w - 1, phone_h - 1), radius=34, fill=(27, 31, 59))
        m = Image.new('L', sc.size, 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, sc.size[0] - 1, sc.size[1] - 1), radius=26, fill=255)
        frame.paste(sc, (10, 10), m)
        img.paste(frame, (W - phone_w - 70, 56), frame)
    serif = ImageFont.truetype(str(ROOT / 'fonts' / 'PT_Serif-Web-Bold.ttf'), 58)
    sans = ImageFont.truetype(str(ROOT / 'fonts' / 'Roboto-Regular.ttf'), 26)
    mark = logo(84)
    img.paste(mark, (70, 70), mark)
    wordmark(d, 170, 86, 44, my=(255, 255, 255), rest=(255, 255, 255))
    lines = {'it': ('Il tuo CV,', 'in ogni lingua'), 'en': ('Your CV,', 'in every language')}[lang]
    d.text((70, 200), lines[0], font=serif, fill=(255, 255, 255))
    d.text((70, 268), lines[1], font=serif, fill=(255, 205, 140))
    sub = {'it': 'Modelli · PDF · Pagina web · Importa dal PDF', 'en': 'Templates · PDF · Web page · Import from PDF'}[lang]
    d.text((72, 370), sub, font=sans, fill=(220, 226, 255))
    out = ANDROID / 'store' / {'it': 'it-IT', 'en': 'en-GB'}[lang]
    out.mkdir(parents=True, exist_ok=True)
    img.save(out / 'feature-graphic-1024x500.png')


def main():
    logo(32).save(ICONS / 'favicon-32.png')
    flat = logo(180)
    bg = Image.new('RGBA', flat.size, (247, 168, 72, 255))  # the amber of the tile
    apple = logo(180, maskable=True)
    bg.alpha_composite(apple)
    bg.convert('RGB').save(ICONS / 'apple-touch-icon.png')
    logo(192).save(ICONS / 'icon-192.png')
    logo(512).save(ICONS / 'icon-512.png')
    logo(512, maskable=True).save(ICONS / 'icon-maskable-512.png')
    logo(256).save(SITE_IMAGE)
    og_image().save(ICONS / 'og-image.png')
    if ANDROID.exists() and '--web' not in sys.argv:
        android_icons()
        for lang in ('it', 'en'):
            feature_graphic(lang)
    print('icons written')


if __name__ == '__main__':
    main()
