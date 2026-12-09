#!/usr/bin/env python3
"""The design documents of FoodTrack (university course, Progettazione di Applicazioni Mobili) with a watermark over
every page, as on saveriomorelli.com: the address in Helvetica Bold 38 pt, turned 45 degrees and repeated over the
whole page at 6% opacity, merged into the page itself.

    python3 foodtrack/tools/watermark-docs.py "<folder with Assignment 1.pdf, Assignment 2.pdf, Report implementazione.pdf>"

Writes assets/projects/foodtrack/docs/*.pdf (needs reportlab and pypdf)."""
import io
import sys
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from reportlab.lib.colors import Color
from reportlab.pdfgen import canvas

TEXT = 'illerom.eu'
FILES = {'Assignment 1.pdf': 'assignment-1.pdf', 'Assignment 2.pdf': 'assignment-2.pdf',
         'Report implementazione.pdf': 'implementation-report.pdf'}
OUT = Path(__file__).resolve().parents[2] / 'assets/projects/foodtrack/docs'


def mark(w: float, h: float):
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=(w, h))
    c.setFillColor(Color(0, 0, 0, alpha=.06))
    c.setFont('Helvetica-Bold', 38)
    c.translate(w / 2, h / 2)
    c.rotate(45)
    span = int(max(w, h) * 1.5)
    for y in range(-span, span + 1, 160):
        # every other row shifted, so the words do not line up in columns
        for x in range(-span - (210 if y // 160 % 2 else 0), span + 1, 420):
            c.drawString(x, y, TEXT)
    c.save()
    buf.seek(0)
    return PdfReader(buf).pages[0]


def main(src: Path) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, out in FILES.items():
        writer = PdfWriter(clone_from=src / name)
        for page in writer.pages:
            box = page.mediabox
            page.merge_page(mark(float(box.width), float(box.height)))
        writer.add_metadata({'/Title': f'FoodTrack — {Path(name).stem}', '/Author': 'Saverio Morelli'})
        writer.compress_identical_objects()
        with open(OUT / out, 'wb') as f:
            writer.write(f)
        print(out, len(writer.pages), 'pages')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
