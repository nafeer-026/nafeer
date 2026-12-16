#!/usr/bin/env python3
"""Generate the 1200x630 social share images (og-en.jpg, og-ar.jpg).

Requires Pillow built with libraqm (for Arabic shaping), fontTools and brotli
(to unpack the self-hosted woff2 fonts). Run from the repo root:
    python3 scripts/make_og.py
"""
import os, tempfile
from fontTools.ttLib import TTFont
from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/images/brand')
W, H = 1200, 630
BURGUNDY, BURGUNDY_DARK, BRASS, IVORY = (0x32, 0x13, 0x1B), (0x26, 0x0E, 0x14), (0xC6, 0x9A, 0x35), (0xF8, 0xF5, 0xF1)
MUTED = (0xE6, 0xD9, 0xCF)

tmp = tempfile.mkdtemp()
def ttf(name):
    path = os.path.join(tmp, name + '.ttf')
    f = TTFont(os.path.join(ROOT, 'assets/fonts', name + '.woff2')); f.flavor = None; f.save(path)
    return path
FONTS = {'ar': ttf('cairo-arabic'), 'latin': ttf('jakarta-latin')}

def font(kind, size, weight):
    f = ImageFont.truetype(FONTS[kind], size, layout_engine=ImageFont.Layout.RAQM)
    try: f.set_variation_by_axes([weight])
    except Exception: pass
    return f

COPY = {
    'en': {'eyebrow': 'BILINGUAL DIGITAL MARKETING · MALAYSIA',
           'lines': ['Websites, search and', 'campaigns that turn', 'attention into enquiries.'],
           'accent': 2, 'foot': 'nafeerdigital.com', 'sub': 'English & Arabic · SEO · Ads · Web'},
    'ar': {'eyebrow': 'تسويق رقمي ثنائي اللغة من ماليزيا',
           'lines': ['مواقع وبحث وحملات', 'تحوّل الاهتمام', 'إلى استفسارات'],
           'accent': 2, 'foot': 'nafeerdigital.com', 'sub': 'تحسين البحث، الإعلانات، المواقع، بالعربية والإنجليزية'},
}

def make(lang):
    rtl = lang == 'ar'
    c = COPY[lang]
    im = Image.new('RGB', (W, H), BURGUNDY)
    d = ImageDraw.Draw(im)
    # subtle diagonal depth band
    for i in range(H):
        t = i / H
        col = tuple(int(BURGUNDY[k] * (1 - t * 0.35) + BURGUNDY_DARK[k] * t * 0.35) for k in range(3))
        d.line([(0, i), (W, i)], fill=col)

    # ivory logo panel
    pw = 420
    px = W - pw if rtl else 0
    d.rectangle([px, 0, px + pw, H], fill=IVORY)
    bx = px if rtl else px + pw - 8
    d.rectangle([bx, 0, bx + 8, H], fill=BRASS)
    logo = Image.open(os.path.join(ROOT, 'assets/images/nafeer-official-logo.png')).convert('RGB')
    logo = logo.crop((8, 8, logo.width - 8, int(logo.height * 0.82)))  # trim scan border, drop tagline line
    logo = logo.point(lambda v: 255 if v > 232 else min(255, int(v * 255 / 232)))  # flatten off-white paper
    logo = ImageChops.multiply(logo, Image.new('RGB', logo.size, IVORY))  # white paper -> brand ivory
    s = 330 / logo.width
    logo = logo.resize((330, int(logo.height * s)), Image.LANCZOS)
    inner = (px + 8, px + pw) if rtl else (px, px + pw - 8)
    im.paste(logo, (inner[0] + (inner[1] - inner[0] - logo.width) // 2, (H - logo.height) // 2))

    # text area
    tx0, tx1 = (64, W - pw - 56) if rtl else (pw + 64, W - 56)
    kind = 'ar' if rtl else 'latin'
    def put(y, text, f, fill):
        if rtl:
            d.text((tx1, y), text, font=f, fill=fill, anchor='ra', direction='rtl', language='ar')
        else:
            d.text((tx0, y), text, font=f, fill=fill, anchor='la')

    ef = font(kind, 24 if rtl else 19, 700)
    hf = font(kind, 62 if rtl else 54, 800 if rtl else 800)
    sf = font(kind, 26 if rtl else 22, 500)
    ff = font('latin', 24, 700)

    y = 92
    put(y, c['eyebrow'], ef, BRASS)
    bb = d.textbbox((tx1 if rtl else tx0, y), c['eyebrow'], font=ef, anchor='ra' if rtl else 'la', **({'direction': 'rtl', 'language': 'ar'} if rtl else {}))
    y = bb[3] + 18
    # brass rule
    if rtl: d.rectangle([tx1 - 72, y, tx1, y + 4], fill=BRASS)
    else: d.rectangle([tx0, y, tx0 + 72, y + 4], fill=BRASS)
    y += 30
    lh = 92 if rtl else 70
    for i, line in enumerate(c['lines']):
        put(y, line, hf, BRASS if i == c['accent'] else IVORY)
        y += lh
    y += 18
    put(y, c['sub'], sf, MUTED)
    # footer url
    fy = H - 70
    if rtl:
        d.text((tx1, fy), c['foot'], font=ff, fill=IVORY, anchor='ra')
    else:
        d.text((tx0, fy), c['foot'], font=ff, fill=IVORY, anchor='la')
    path = os.path.join(OUT, f'og-{lang}.jpg')
    im.save(path, 'JPEG', quality=88, optimize=True, progressive=True)
    print('wrote', path)

for l in ('en', 'ar'):
    make(l)
