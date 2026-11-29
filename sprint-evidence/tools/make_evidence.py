"""Build the sprint evidence from a capture run.

SCRUM-53 (pins on a map): reads sprint-evidence/test-results.json and the screenshots made by capture.js, then writes:
  sprint-evidence/AC4-pins-update.png                (before / after)
  sprint-evidence/AC5-map-list-switch-desktop.png    (List view / Map view after tapping a stop)
  sprint-evidence/AC5-map-list-switch-phone.png      (phone: Map / List / tap a stop)
  sprint-evidence/route-map-sprint-evidence.pdf

Every other story: reads sprint-evidence/SCRUM-xx/test-results.json and the AC screenshots beside it, then writes
  sprint-evidence/SCRUM-xx/SCRUM-xx-evidence.pdf     (the story, then a page per criterion: Pass/Fail, screenshots, how it is met)
The story titles, criteria and "how it is met" sentences are in tools/stories.json.

Pass/Fail and check counts come straight from test-results.json.
Run:  python3 sprint-evidence/tools/make_evidence.py
"""
import io
import json
import os
from datetime import datetime
from zoneinfo import ZoneInfo

from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
RAW = os.path.join(HERE, 'raw')
R = json.load(open(os.path.join(OUT, 'test-results.json')))

# The StreetDay look: black and white, with red only for a failure.
INK, MUTED, LINE, ACCENT, PASS_C, FAIL_C = '#111111', '#666666', '#e0e0dc', '#111111', '#111111', '#c0392b'

# ---------------------------------------------------------------- composites
INTER = '/usr/share/fonts/opentype/inter/'
def font(size, bold=False):
    for f in ([INTER + 'Inter-Bold.otf'] if bold else [INTER + 'Inter-Medium.otf', INTER + 'Inter-Regular.otf']) + ['/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if bold else '')]:
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()

def wrap(draw, text, fnt, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=fnt) <= width or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    return lines + [cur] if cur else lines

def composite(panels, out, panel_w, gap=36, pad=36):
    """panels: list of (image path, label, caption). Each panel gets a caption above it."""
    ims = []
    for p, _, _ in panels:
        im = Image.open(p).convert('RGB')
        ims.append(im.resize((panel_w, round(im.height * panel_w / im.width)), Image.LANCZOS))
    lab_f, cap_f = font(round(panel_w * 0.02) + 10, True), font(round(panel_w * 0.022) + 10)
    probe = ImageDraw.Draw(Image.new('RGB', (10, 10)))
    caps = [wrap(probe, c, cap_f, panel_w) for _, _, c in panels]
    line_h = round(cap_f.size * 1.35)
    cap_h = round(lab_f.size * 1.9) + max(len(c) for c in caps) * line_h + 14
    W = pad * 2 + panel_w * len(ims) + gap * (len(ims) - 1)
    H = pad * 2 + cap_h + max(im.height for im in ims)
    canvas = Image.new('RGB', (W, H), 'white')
    d = ImageDraw.Draw(canvas)
    x = pad
    for im, (_, label, _), lines in zip(ims, panels, caps):
        # label pill
        tw = d.textlength(label, font=lab_f)
        ph = round(lab_f.size * 1.5)
        d.rounded_rectangle([x, pad, x + tw + lab_f.size * 1.2, pad + ph], radius=ph // 2, fill=INK)
        d.text((x + lab_f.size * 0.6, pad + ph / 2), label, font=lab_f, fill='white', anchor='lm')
        y = pad + round(lab_f.size * 1.9)
        for ln in lines:
            d.text((x, y), ln, font=cap_f, fill=INK); y += line_h
        top = pad + cap_h
        canvas.paste(im, (x, top))
        d.rectangle([x - 1, top - 1, x + im.width, top + im.height], outline=LINE, width=2)
        x += panel_w + gap
    canvas.save(out, optimize=True)
    return out

a4 = R['criteria']['AC4']['panels']
d5, p5 = R['criteria']['AC5']['panels']['desktop'], R['criteria']['AC5']['panels']['phone']
# The single panels come from a live SCRUM-53 run. Without them (only other stories were run) the composites are left as they are.
HAVE_PANELS = all(os.path.exists(os.path.join(RAW, f)) for f in [a4['before'], a4['after'], *d5, *p5])
if not HAVE_PANELS:
    composite = lambda *a, **k: None
composite([
    (os.path.join(RAW, a4['before']), 'BEFORE', 'Optimized route: the start (house pin) and 5 jobs, numbered in list order.'),
    (os.path.join(RAW, a4['after']), 'AFTER',
     f"{a4['moved']} moved up with ▲, {a4['canceled']} canceled (grey pin, no number), {a4['added']} added as stop 5 (NEW flag). "
     "Pins renumbered at once and the route redrew by itself."),
], os.path.join(OUT, 'AC4-pins-update.png'), 1440)

composite([
    (os.path.join(RAW, d5[0]), 'LIST VIEW', 'Computer, List chosen on the floating switch: the full stop list, no map.'),
    (os.path.join(RAW, d5[1]), 'MAP VIEW', 'After tapping stop 3 in the list: Map view opens with that pin highlighted.'),
], os.path.join(OUT, 'AC5-map-list-switch-desktop.png'), 1440)
composite([
    (os.path.join(RAW, p5[0]), 'MAP', 'A phone opens in Map view. The switch under the header offers Map / List.'),
    (os.path.join(RAW, p5[1]), 'LIST', 'Tap List for the full stop list.'),
    (os.path.join(RAW, p5[2]), 'TAP A STOP', 'Tapping stop 2 jumps to Map with its pin highlighted.'),
], os.path.join(OUT, 'AC5-map-list-switch-phone.png'), 900)

# ---------------------------------------------------------------- PDF
DJ = '/usr/share/fonts/truetype/dejavu/'
pdfmetrics.registerFont(TTFont('Sans', DJ + 'DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('Sans-Bold', DJ + 'DejaVuSans-Bold.ttf'))
from reportlab.lib.fonts import addMapping
addMapping('Sans', 0, 0, 'Sans'); addMapping('Sans', 1, 0, 'Sans-Bold')
from reportlab.pdfgen import canvas as pdfcanvas

PW, PH = landscape(letter)
M = 36
story = ('As a field technician, I want to see my stops on a map connected to my route list so that I can '
         'easily see where each job is located and keep track of route changes.')
CRIT = {
    'AC1': ('Every stop appears as a numbered pin on the map.', ['AC1-numbered-pins.png'],
            'Each stop shows on the map as a black pin with the same number it has in the stop list, placed at the stop\'s address. '
            'The start (the shop) is a white square with a house.'),
    'AC2': ('Tapping a pin shows the customer name, address, and arrival time.', ['AC2-pin-popup.png'],
            'Tapping a pin opens a popup with the stop number, customer name, address and the arrival time from the trip plan; '
            'the start shows its leaving time and a canceled stop says it is not in the route.'),
    'AC3': ('Selecting a stop from the list highlights its pin on the map.', ['AC3-list-selects-pin.png'],
            'Selecting a stop in the list outlines its card in black, makes its pin bigger with a ring on top of the other pins, '
            'centres the map on it and opens its popup; tapping a pin selects its row the same way.'),
    'AC4': ('Pins automatically update when jobs are added, canceled, or reordered.', ['AC4-pins-update.png'],
            'Adding, canceling, removing or reordering a stop (Edit, then ▲ ▼) renumbers the pins at once, and the drawn route and '
            'arrival times redraw on their own about half a second later without moving the map. A stop added after the route was '
            'built carries a NEW flag, and a dark "Pins updated" note says what changed.'),
    'AC5': ('Technicians can switch between the map and list views.', ['AC5-map-list-switch-desktop.png', 'AC5-map-list-switch-phone.png'],
            'A computer has a floating Both / Map / List switch at the bottom of the screen; a phone has a Map / List switch under '
            'the header. The choice is remembered, and tapping a stop in List view jumps to its highlighted pin on the map.'),
}
SHOT_AC = {'AC1-numbered-pins.png': 'AC1', 'AC2-pin-popup.png': 'AC2', 'AC3-list-selects-pin.png': 'AC3',
           'AC4-before.png': 'AC4 (before)', 'AC4-after.png': 'AC4 (after)', 'AC5-desktop-list.png': 'AC5 desktop',
           'AC5-desktop-map.png': 'AC5 desktop', 'AC5-phone-map.png': 'AC5 phone', 'AC5-phone-list.png': 'AC5 phone',
           'AC5-phone-tap.png': 'AC5 phone'}

def style(size, color=INK, bold=False, lead=1.38, **kw):
    return ParagraphStyle('s', fontName='Sans-Bold' if bold else 'Sans', fontSize=size, leading=size * lead, textColor=HexColor(color), **kw)

def para(c, text, st, x, y_top, w):
    p = Paragraph(text, st)
    _, h = p.wrap(w, 1000)
    p.drawOn(c, x, y_top - h)
    return h

def badge(c, ok, x_right, y_top, size=15):
    txt = 'PASS' if ok else 'FAIL'
    w = c.stringWidth(txt, 'Sans-Bold', size) + size * 1.6
    h = size * 1.9
    c.setFillColor(HexColor(PASS_C if ok else FAIL_C))
    c.roundRect(x_right - w, y_top - h, w, h, h / 2, stroke=0, fill=1)
    c.setFillColor(white); c.setFont('Sans-Bold', size)
    c.drawCentredString(x_right - w / 2, y_top - h / 2 - size * 0.36, txt)
    return w

def place_image(c, path, x, y_top, max_w, max_h):
    im = Image.open(path).convert('RGB')
    s = min(max_w / im.width, max_h / im.height)
    w, h = im.width * s, im.height * s
    px = int(min(im.width, w / 72 * 200))                      # about 200 dpi in the PDF
    small = im.resize((px, round(im.height * px / im.width)), Image.LANCZOS)
    buf = io.BytesIO(); small.save(buf, 'JPEG', quality=86); buf.seek(0)
    xx = x + (max_w - w) / 2
    c.drawImage(ImageReader(buf), xx, y_top - h, w, h)
    c.setStrokeColor(HexColor(LINE)); c.setLineWidth(0.6); c.rect(xx, y_top - h, w, h)
    return h

def footer(c, n, story='SCRUM-53'):
    c.setFont('Sans', 7.5); c.setFillColor(HexColor(MUTED))
    c.drawString(M, 18, f'StreetDay · Connecticut Route Map · Sprint evidence ({story})')
    c.drawRightString(PW - M, 18, f'Page {n}')

run = datetime.fromisoformat(R['runAt'].replace('Z', '+00:00')).astimezone(ZoneInfo('America/New_York'))
crit = R['criteria']
all_checks = [x for k in CRIT for x in crit[k]['checks']]
reg = R['regressions']['checks']
served = R.get('served', {})
ns = R.get('networkSummary', {})
fc_ok = sorted({SHOT_AC[f] for f, s in R['shotState'].items() if s['weather'] == 'forecast shown'})
fc_no = sorted({SHOT_AC[f] for f, s in R['shotState'].items() if s['weather'] != 'forecast shown'})

pdf_path = os.path.join(OUT, 'route-map-sprint-evidence.pdf')
c = pdfcanvas.Canvas(pdf_path, pagesize=(PW, PH))
c.setTitle('Connecticut Route Map – Sprint evidence')
c.setAuthor('Connecticut Route Map team')
c.setSubject(story)

# ---- Title page
y = PH - M - 6
c.setFillColor(HexColor(ACCENT)); c.setFont('Sans-Bold', 10)
c.drawString(M, y, 'SPRINT EVIDENCE')
y -= 30
c.setFillColor(HexColor(INK)); c.setFont('Sans-Bold', 28)
c.drawString(M, y, 'Connecticut Route Map')
y -= 24
c.setFont('Sans', 16); c.drawString(M, y, 'Stops on a map, connected to the route list')
y -= 20
c.setFont('Sans', 10.5); c.setFillColor(HexColor(MUTED))
c.drawString(M, y, f'Tested {run.strftime("%B %-d, %Y at %-I:%M %p")} ET  ·  automated with Playwright and headless Chromium against the updated index.html')
y -= 26
# user story box
box_w = PW - 2 * M
h = Paragraph(f'“{story}”', style(15, INK, lead=1.4)).wrap(box_w - 40, 500)[1]
c.setFillColor(HexColor('#f4f4f2')); c.setStrokeColor(HexColor(LINE))
c.roundRect(M, y - h - 44, box_w, h + 44, 10, stroke=1, fill=1)
c.setFillColor(HexColor(ACCENT)); c.setFont('Sans-Bold', 9); c.drawString(M + 20, y - 18, 'USER STORY')
para(c, f'“{story}”', style(15, INK, lead=1.4), M + 20, y - 26, box_w - 40)
y -= h + 64
# criteria table
c.setFillColor(HexColor(MUTED)); c.setFont('Sans-Bold', 9); c.drawString(M, y, 'ACCEPTANCE CRITERIA')
c.drawRightString(PW - M - 92, y, 'AUTOMATED CHECKS'); c.drawRightString(PW - M, y, 'RESULT')
y -= 8
for k, (title, _, _) in CRIT.items():
    c.setStrokeColor(HexColor(LINE)); c.setLineWidth(0.6); c.line(M, y, PW - M, y)
    y -= 24
    c.setFillColor(HexColor(INK)); c.setFont('Sans-Bold', 11.5); c.drawString(M, y + 4, k)
    c.setFont('Sans', 11.5); c.drawString(M + 44, y + 4, title)
    n = crit[k]['checks']; c.setFillColor(HexColor(MUTED)); c.setFont('Sans', 10.5)
    c.drawRightString(PW - M - 92, y + 4, f'{sum(x["pass"] for x in n)} of {len(n)} passed')
    badge(c, crit[k]['pass'], PW - M, y + 16, size=9.5)
    y -= 6
c.line(M, y, PW - M, y)
y -= 18
notes = (f'<b>How it was tested.</b> A script drove the real page the way a technician would: pasted six Hartford-area addresses '
         f'(town halls and other public buildings, with made-up customer names; the first is the start), set a start of 8:00 AM the next day, optimized, '
         f'then tapped pins, picked rows, moved, canceled, added and removed stops, and switched views on a computer screen and a '
         f'phone screen. {len(all_checks)} criterion checks and {len(reg)} regression checks ran ('
         f'{sum(x["pass"] for x in all_checks + reg)} passed). The regression checks include old share links, saved customer names, '
         f'town selection and dropping a stop on the map.')
y -= para(c, notes, style(9.6, INK, lead=1.42), M, y, PW - 2 * M) + 6
live = (f'<b>Live services.</b> Map tiles from OpenStreetMap, shown in gray ({served.get("tiles", 0)} served), road routes and drive times from the '
        f'public OSRM server ({served.get("osrm", 0)} requests), and address lookup from Photon ({served.get("photon", 0)} requests). '
        f'Nothing about the route was faked. Weather and elevation come from Open-Meteo, which turned away some requests from the test '
        f'environment (HTTP 429, its free daily limit; {ns.get("weather429", 0)} refused, {served.get("openMeteo", 0)} answered). '
        f'The app says so on screen rather than guessing. Arrival times then use the traffic model with no weather adjustment. '
        f'Forecast shown in: {", ".join(fc_ok) or "none"}. Not available in: {", ".join(fc_no) or "none"}.')
para(c, live, style(9.6, INK, lead=1.42), M, y, PW - 2 * M)
footer(c, 1)
c.showPage()

# ---- One page per criterion
for i, (k, (title, shots, sentence)) in enumerate(CRIT.items(), start=2):
    ok = crit[k]['pass']; n = crit[k]['checks']
    y = PH - M
    c.setFillColor(HexColor(ACCENT)); c.setFont('Sans-Bold', 11); c.drawString(M, y - 10, k)
    bw = badge(c, ok, PW - M, y + 2, size=14)
    fs = 18
    while c.stringWidth(title, 'Sans-Bold', fs) > PW - 2 * M - bw - 24 and fs > 12: fs -= 0.5
    c.setFillColor(HexColor(INK)); c.setFont('Sans-Bold', fs); c.drawString(M, y - 34, title)
    c.setFillColor(HexColor(MUTED)); c.setFont('Sans', 9.5)
    c.drawString(M, y - 52, f'Automated checks: {sum(x["pass"] for x in n)} of {len(n)} passed')
    top = y - 64
    sent_h = Paragraph(sentence, style(12.5, INK, lead=1.4)).wrap(PW - 2 * M, 300)[1]
    bottom = 30 + sent_h + 16
    avail_h, avail_w = top - bottom, PW - 2 * M
    if len(shots) == 1:
        ih = place_image(c, os.path.join(OUT, shots[0]), M, top, avail_w, avail_h)
        text_top = top - ih - 16
    else:
        # AC5: computer composite above the phone composite, both at the largest common width that fits
        a = [Image.open(os.path.join(OUT, f)).size for f in shots]
        lab_h = 14
        w = min(avail_w, (avail_h - 2 * lab_h - 10) / sum(h / w_ for w_, h in a))
        x0 = M + (avail_w - w) / 2
        c.setFont('Sans-Bold', 8.5); c.setFillColor(HexColor(MUTED))
        c.drawString(x0, top - 9, 'ON A COMPUTER (1440 × 900)')
        h1 = place_image(c, os.path.join(OUT, shots[0]), x0, top - lab_h, w, avail_h)
        y2 = top - lab_h - h1 - 10
        c.setFont('Sans-Bold', 8.5); c.setFillColor(HexColor(MUTED))
        c.drawString(x0, y2 - 9, 'ON A PHONE (390 × 844)')
        h2 = place_image(c, os.path.join(OUT, shots[1]), x0, y2 - lab_h, w, avail_h)
        text_top = y2 - lab_h - h2 - 16
    para(c, sentence, style(12.5, INK, lead=1.4), M, text_top, PW - 2 * M)
    footer(c, i)
    c.showPage()

c.save()
print('wrote', pdf_path)
for f in sorted(os.listdir(OUT)):
    p = os.path.join(OUT, f)
    if os.path.isfile(p):
        print(f'{f:42s} {os.path.getsize(p) / 1e6:5.2f} MB', Image.open(p).size if f.endswith('.png') else '')


# ---------------------------------------------------------------- one PDF per story (everything after SCRUM-53)
STORIES = json.load(open(os.path.join(HERE, 'stories.json')))
SERVICE = {'tiles': 'map tiles', 'photon': 'address lookup (Photon)', 'osrm': 'drive routing (OSRM)', 'valhalla': 'walking and main-road routing (Valhalla)',
           'weather': 'weather forecast (Open-Meteo)', 'elevation': 'elevation (Open-Meteo)', 'tomtom': 'live traffic (TomTom)'}

def state_badge(c, crit, x_right, y_top, size=15):
    txt, col = ('PENDING', '#8c8c87') if crit.get('pending') else ('PASS', PASS_C) if crit['pass'] else ('FAIL', FAIL_C)
    w = c.stringWidth(txt, 'Sans-Bold', size) + size * 1.6
    h = size * 1.9
    c.setFillColor(HexColor(col)); c.roundRect(x_right - w, y_top - h, w, h, h / 2, stroke=0, fill=1)
    c.setFillColor(white); c.setFont('Sans-Bold', size); c.drawCentredString(x_right - w / 2, y_top - h / 2 - size * 0.36, txt)
    return w

def story_pdf(sid):
    d = os.path.join(OUT, sid)
    rp = os.path.join(d, 'test-results.json')
    if not os.path.exists(rp):
        return None
    res, meta = json.load(open(rp)), STORIES[sid]
    crit = res['criteria']
    run = datetime.fromisoformat(res['runAt'].replace('Z', '+00:00')).astimezone(ZoneInfo('America/New_York'))
    checks = [x for k in crit for x in crit[k]['checks']]
    pdf = os.path.join(d, f'{sid}-evidence.pdf')
    c = pdfcanvas.Canvas(pdf, pagesize=(PW, PH))
    c.setTitle(f'{sid} {meta["title"]} – Sprint evidence'); c.setAuthor('StreetDay team')

    # ---- title page
    y = PH - M - 6
    c.setFillColor(HexColor(ACCENT)); c.setFont('Sans-Bold', 10); c.drawString(M, y, f'SPRINT EVIDENCE · {sid}')
    y -= 30
    c.setFillColor(HexColor(INK)); c.setFont('Sans-Bold', 28); c.drawString(M, y, meta['title'])
    y -= 22
    c.setFont('Sans', 10.5); c.setFillColor(HexColor(MUTED))
    c.drawString(M, y, f'StreetDay · Connecticut Route Map  ·  tested {run.strftime("%B %-d, %Y at %-I:%M %p")} ET  ·  automated with Playwright and headless Chromium')
    y -= 24
    box_w = PW - 2 * M
    if meta.get('note'):
        y -= para(c, meta['note'], style(10, MUTED, lead=1.4), M, y + 6, box_w) + 4
    if meta.get('story'):
        h = Paragraph(f'“{meta["story"]}”', style(14, INK, lead=1.4)).wrap(box_w - 40, 500)[1]
        c.setFillColor(HexColor('#f4f4f2')); c.setStrokeColor(HexColor(LINE)); c.roundRect(M, y - h - 42, box_w, h + 42, 10, stroke=1, fill=1)
        c.setFillColor(HexColor(ACCENT)); c.setFont('Sans-Bold', 9); c.drawString(M + 20, y - 18, 'USER STORY')
        para(c, f'“{meta["story"]}”', style(14, INK, lead=1.4), M + 20, y - 26, box_w - 40)
        y -= h + 60
    c.setFillColor(HexColor(MUTED)); c.setFont('Sans-Bold', 9); c.drawString(M, y, 'ACCEPTANCE CRITERIA')
    c.drawRightString(PW - M - 100, y, 'AUTOMATED CHECKS'); c.drawRightString(PW - M, y, 'RESULT')
    y -= 8
    for k, cr in crit.items():
        c.setStrokeColor(HexColor(LINE)); c.setLineWidth(0.6); c.line(M, y, PW - M, y)
        th = Paragraph(cr['text'], style(11, INK, lead=1.3)).wrap(PW - 2 * M - 44 - 230, 200)[1]
        row = max(24, th + 10)
        c.setFillColor(HexColor(INK)); c.setFont('Sans-Bold', 11); c.drawString(M, y - 17, k)
        para(c, cr['text'], style(11, INK, lead=1.3), M + 44, y - 5, PW - 2 * M - 44 - 230)
        n = cr['checks']; c.setFillColor(HexColor(MUTED)); c.setFont('Sans', 10)
        c.drawRightString(PW - M - 100, y - 17, 'checked with a later story' if cr.get('pending') else f'{sum(x["pass"] for x in n)} of {len(n)} passed')
        state_badge(c, cr, PW - M, y - 4, size=9.5)
        y -= row + 2
    c.line(M, y, PW - M, y)
    y -= 16
    stubbed = res.get('stubbed', [])
    live = [v for k, v in SERVICE.items() if k not in stubbed and k not in ('valhalla', 'elevation')]
    notes = (f'<b>How it was tested.</b> A script drove the real page at phone size (390 × 844), the way a person would: tapping, typing and '
             f'importing files. The clock was fixed at Thursday, November 12, 2026, the day in the mockups, so the times on screen are the same '
             f'on every run. Customer names are made up and the addresses are public buildings. {len(checks)} checks ran '
             f'({sum(x["pass"] for x in checks)} passed).')
    y -= para(c, notes, style(9.4, INK, lead=1.42), M, y, PW - 2 * M) + 6
    svc = ('<b>Services.</b> ' + (f'Stubbed with fixed answers in this run: {", ".join(SERVICE[k] for k in SERVICE if k in stubbed)}. ' if stubbed else '')
           + (f'Live: {", ".join(live)}. ' if live else 'Nothing was live apart from the page itself, Leaflet and the fonts. ')
           + 'Live traffic is always a stub here, because no TomTom key is stored with the project. Where a story needs a particular forecast, the weather is a stub too.'
           + (' ' + res['note'] if res.get('note') else ''))
    para(c, svc, style(9.4, INK, lead=1.42), M, y, PW - 2 * M)
    footer(c, 1, sid); c.showPage()

    # ---- one page per criterion
    for i, (k, cr) in enumerate(crit.items(), start=2):
        y = PH - M
        c.setFillColor(HexColor(ACCENT)); c.setFont('Sans-Bold', 11); c.drawString(M, y - 10, f'{sid} · {k}')
        bw = state_badge(c, cr, PW - M, y + 2, size=14)
        th = para(c, cr['text'], style(16, INK, bold=True, lead=1.25), M, y - 20, PW - 2 * M - bw - 24)
        top = y - 20 - th - 10
        c.setFillColor(HexColor(MUTED)); c.setFont('Sans', 9.5)
        n = cr['checks']
        c.drawString(M, top, 'Checked with a later story.' if cr.get('pending') else f'Automated checks: {sum(x["pass"] for x in n)} of {len(n)} passed')
        top -= 14
        shots = cr.get('shots', [])
        avail_h = top - 34
        text_x, text_w = M, PW - 2 * M
        if shots:
            ims = [Image.open(os.path.join(d, sh['file'])).size for sh in shots]
            cap_h = 34
            img_h = avail_h - cap_h
            per_w = min(img_h * ims[0][0] / ims[0][1], (PW - 2 * M) * 0.62 / len(shots) - 10)
            x = M
            for sh in shots:
                hh = place_image(c, os.path.join(d, sh['file']), x, top, per_w, img_h)
                para(c, sh.get('caption', ''), style(7.6, MUTED, lead=1.3), x, top - hh - 4, per_w)
                x += per_w + 12
            text_x, text_w = x + 8, PW - M - x - 8
        ty = top
        c.setFillColor(HexColor(MUTED)); c.setFont('Sans-Bold', 8.5); c.drawString(text_x, ty - 8, 'HOW IT IS MET')
        ty -= 14
        ty -= para(c, STORIES[sid]['criteria'][k]['how'], style(10.6, INK, lead=1.42), text_x, ty, text_w) + 14
        if n:
            c.setFillColor(HexColor(MUTED)); c.setFont('Sans-Bold', 8.5); c.drawString(text_x, ty - 8, 'CHECKS')
            ty -= 15
            fs = 8.4 if len(n) <= 10 else 7.6
            for x_ in n:
                mark = '<font color="#111111">✓</font>' if x_['pass'] else f'<font color="{FAIL_C}">✗</font>'
                ty -= para(c, f'{mark}  {x_["name"]}', style(fs, INK if x_['pass'] else FAIL_C, lead=1.32), text_x, ty, text_w) + 2.5
        footer(c, i, sid); c.showPage()
    c.save()
    return pdf

for sid in STORIES:
    out = story_pdf(sid)
    if out:
        print('wrote', out, f'{os.path.getsize(out) / 1e6:.2f} MB')
