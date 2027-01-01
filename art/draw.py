"""Draws the game's pictures as ink-style SVG and packs them into src/art/corner.webp and corner.json.

Run: python art/draw.py   (needs Python with Pillow, and Microsoft Edge to turn the SVG into pixels)
"""
import json, math, os, random, subprocess, tempfile
from PIL import Image

EDGE = os.environ.get('EDGE', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')
INK = '#2a1626'
SKIN = ('#eab48c', '#cf8f68', '#c98a66')
COATS = {
    'blue': dict(coat='#5a8fc4', shade='#3c689c', lapel='#4b7db3', dark='#315a8c', hat='#3c6190', hatdark='#284469', brim='#2f4d76', tie='#c9533a', mark='#234a78'),
    'pink': dict(coat='#ea8fae', shade='#c4638a', lapel='#dc7599', dark='#a84a72', hat='#b84a74', hatdark='#8a3156', brim='#98395f', tie='#f0c24f', mark='#8f2f58'),
}
random.seed(4)
out, defs, clips = [], [], [0]
# Small pictures need bolder lines than the drawing they come from.
bold = 1


def w(s): out.append(s)

def curve(pts, closed=False, steps=12):
    p = [pts[-1]] + pts + [pts[0], pts[1]] if closed else [pts[0]] + pts + [pts[-1]]
    r = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for s in range(steps):
            t = s / steps
            r.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in range(len(b))))
    return r if closed else r + [pts[-1]]

def poly(r): return 'M' + 'L'.join(f'{p[0]:.1f} {p[1]:.1f}' for p in r) + 'Z'
def blob(*pts): return poly(curve(list(pts), True))

def taper(pts):
    """A limb or ink stroke: each point is x, y and the width there."""
    r = curve([tuple(map(float, p)) for p in pts]); left, right = [], []
    for i, (x, y, wd) in enumerate(r):
        a, b = r[max(i - 1, 0)], r[min(i + 1, len(r) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; m = math.hypot(dx, dy) or 1
        left.append((x - dy / m * wd / 2, y + dx / m * wd / 2)); right.append((x + dy / m * wd / 2, y - dx / m * wd / 2))
    def cap(at, away):
        (x, y, wd), m = at, math.hypot(at[0] - away[0], at[1] - away[1]) or 1
        ux, uy = (x - away[0]) / m, (y - away[1]) / m
        return [(x + wd / 2 * (math.cos(t) * ux - math.sin(t) * uy), y + wd / 2 * (math.cos(t) * uy + math.sin(t) * ux)) for t in (-1, -.5, 0, .5, 1)]
    return poly(left + cap(r[-1], r[-2])[::-1] + right[::-1] + cap(r[0], r[1])[::-1])

def P(d, f, sw=4, st=INK, x=''): w(f'<path d="{d}" fill="{f}" stroke="{st}" stroke-width="{sw * bold:.2f}" {x}/>')
def F(d, f, o=1): w(f'<path d="{d}" fill="{f}" opacity="{o}"/>')
def clip(d):
    clips[0] += 1; defs.append(f'<clipPath id="c{clips[0]}"><path d="{d}"/></clipPath>'); return f'clip-path="url(#c{clips[0]})"'
def S(d, f, shadow, col, sw=4, inside=None):
    """A shape with a hard-edged shadow, and an ink outline on top."""
    F(d, f); w(f'<g {clip(d)}>'); F(shadow, col)
    if inside: inside()
    w('</g>'); P(d, 'none', sw)
def I(*pts, c=INK): F(taper([(x, y, t * (bold if c == INK else 1)) for x, y, t in pts]), c)
def E(x, y, a, b, f, sw=0, rot=0, o=1): w(f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{f}" stroke="{INK}" stroke-width="{sw * bold:.2f}" opacity="{o}" transform="rotate({rot} {x} {y})"/>')
def R(x, y, a, b, f, sw=0, rx=0, o=1): w(f'<rect x="{x}" y="{y}" width="{a}" height="{b}" rx="{rx}" fill="{f}" stroke="{INK}" stroke-width="{sw * bold:.2f}" opacity="{o}"/>')

def dots(x0, y0, x1, y1, step, r, c):
    for j, y in enumerate(range(int(y0), int(y1), step)):
        for x in range(int(x0 + (j % 2) * step / 2), int(x1), step): E(x, y, r, r, c)
def stripes(x0, y0, x1, y1, step, t, c):
    for x in range(int(x0), int(x1), step): R(x, y0, t, y1 - y0, c)

# --- the room -----------------------------------------------------------------

WIN = (36, 14, 548, 116)

def sky():
    x0, y0, a, b = WIN
    R(x0, y0, a, b, 'url(#sky)')
    for x, h, ww, c in [(30, 78, 70, '#1b2650'), (96, 96, 62, '#22305f'), (154, 62, 80, '#18234b'), (232, 88, 66, '#22315f'), (296, 70, 84, '#1a2650'), (378, 98, 64, '#202e5c'), (440, 66, 70, '#18234b'), (506, 86, 84, '#22305f')]:
        R(x, y0 + b - h, ww, h, c)
        for p in range(x + 8, x + ww - 10, 14):
            for q in range(int(y0 + b - h) + 9, y0 + b - 8, 17):
                if random.random() < .42: R(p, q, 6, 9, random.choice(['#f2b84b', '#e89a3c', '#7fa0c9']), o=.85)
    w('<circle cx="356" cy="52" r="26" fill="#ffd98a" opacity=".5" filter="url(#b8)"/>')
    E(356, 52, 7, 5, '#fff0c2'); I((356, 56, 4), (356, 134, 5), c='#0f1738'); I((356, 51, 3), (370, 46, 3), (376, 54, 2), c='#0f1738')

def room():
    x0, y0, a, b = WIN
    wall, floor = 146, 290
    hole = f'M0 0H620V{wall}H0ZM{x0} {y0}V{y0 + b}H{x0 + a}V{y0}Z'
    w(f'<path d="{hole}" fill="url(#wall)" fill-rule="evenodd"/>')
    for x in list(range(4, x0, 16)) + list(range(x0 + a + 12, 620, 16)): R(x, 0, 2, wall, '#6b3f2a', o=.4)
    # The checked floor, in perspective.
    at = lambda u, z: (310 + u / z, -60 + 210 / z)
    rows = [1 / (1 + i * .105) for i in range(8)]
    for i in range(7):
        for k in range(-9, 9):
            q = [at(k * 46, rows[i]), at((k + 1) * 46, rows[i]), at((k + 1) * 46, rows[i + 1]), at(k * 46, rows[i + 1])]
            F(poly(q), '#dbbd90' if (i + k) % 2 else '#84444a')
    # Light from the window side is cold, light from the lamp is warm.
    w('<ellipse cx="290" cy="215" rx="220" ry="62" fill="#ffc873" opacity=".28" filter="url(#b8)"/>')
    F('M0 146H620V176H0Z', INK, .22); R(0, 286, 620, 6, INK)
    # Tiles and skirting
    R(0, 130, 620, 18, '#d9a441', 0)
    for x in range(0, 620, 22): R(x + 1, 132, 20, 15, random.choice(['#dfae4c', '#d0983a', '#e6b95c']), 0, 2)
    R(-4, 146, 628, 7, '#3f2027')
    # Window frame, bars and sill
    w(f'<rect x="{x0}" y="{y0}" width="{a}" height="{b}" rx="6" fill="none" stroke="{INK}" stroke-width="15"/>')
    w(f'<rect x="{x0}" y="{y0}" width="{a}" height="{b}" rx="6" fill="none" stroke="#6b3532" stroke-width="9"/>')
    for x in (218, 400): R(x, y0 + 4, 8, b - 8, '#6b3532', 2.5)
    S(f'M{x0 - 16} 124H{x0 + a + 16}V136H{x0 - 16}Z', '#8a4a3c', f'M0 131H620V140H0Z', '#5b2f2c', 3)
    # Drops and reflections on the glass
    for _ in range(36): E(round(random.uniform(x0 + 8, x0 + a - 8)), round(random.uniform(y0 + 8, y0 + b - 12)), 1.4, 2.2, '#d5e6fa', o=.75)
    for x in (60, 250, 430): F(f'M{x} {y0 + 6}H{x + 30}L{x - 2} 122H{x - 32}Z', '#fff', .08); F(f'M{x + 42} {y0 + 6}H{x + 52}L{x + 20} 122H{x + 10}Z', '#fff', .08)
    # A little life on the sill: a cactus in a cup, and a stack of pie tins
    S('M44 126L41 108H63L60 126Z', '#fff3dc', 'M54 104H66V128H54Z', '#d8bd93', 2.5); S(blob((45, 108), (44, 92), (52, 85), (60, 92), (59, 108)), '#5f8f5a', 'M53 84H64V110H53Z', '#3f6a47', 2.5); E(53, 86, 4, 3.5, '#ea8fae', 2)
    for i, x in enumerate((548, 551, 549)): S(f'M{x} {124 - i * 7}H{x + 40}L{x + 35} {117 - i * 7}H{x + 5}Z', '#c5ccd3', f'M{x + 24} 90H{x + 44}V126H{x + 24}Z', '#8993a1', 2.2)

def neon(strokes):
    for col, sw, fi, o in strokes:
        w(f'<text transform="translate(146 50) scale(-1 1)" font-family="Brush Script MT,Segoe Script,cursive" font-size="44" fill="none" stroke="{col}" stroke-width="{sw}" opacity="{o}" {fi}>Open late</text>')

def lamp():
    I((60, 0, 3), (60, 20, 3))
    S('M26 48Q29 22 50 18H70Q91 22 94 48Z', '#c9533a', 'M68 10H100V52H72Z', '#8c302c', 3); E(60, 48, 34, 6, '#ffeab0', 2.5)

def light(): w('<path d="M92 0H128L214 210H6Z" fill="url(#cone)" filter="url(#b8)"/>')

# --- booth and table, in the coordinates of the first big drawing ----------------

def booth(col):
    c = {'pink': ('#dd7d9f', '#a8496f', '#7e2e52', '#f7bccf'), 'blue': ('#4a86bd', '#2c5a8c', '#1d3b63', '#9fcbea')}[col]
    def padding():
        # Pink seats are buttoned and blue ones are striped, like the outfits.
        if col == 'pink':
            for j, y in enumerate((432, 486, 540)):
                for x in range(112 + (j % 2) * 42, 640, 84):
                    I((x - 42, y - 54, 1), (x, y, 5), (x + 42, y - 54, 1), c=c[1]); E(x, y, 10, 9, c[2])
        else:
            for x in range(108, 640, 62): R(x, 360, 22, 300, c[1])
    S(blob((84, 392), (200, 376), (360, 382), (560, 376), (632, 396), (646, 500), (640, 660), (360, 668), (80, 660), (68, 500)), c[0], 'M60 590H660V690H60Z', c[1], 6, padding)
    I((98, 404, 3), (220, 392, 11), (350, 397, 4), c=c[3]); I((430, 396, 3), (530, 391, 10), (612, 406, 3), c=c[3])

def table():
    E(345, 842, 190, 30, INK, o=.35); P('M322 690H372L380 820H314Z', '#aeb7c0', 5); F('M352 690H372L380 820H356Z', '#77818f'); P(blob((236, 834), (346, 808), (456, 834), (346, 856)), '#aeb7c0', 5)
    S('M84 674H630V698Q622 726 600 726H112Q88 724 84 698Z', '#d5dbe0', 'M84 704H630V732H84Z', '#8993a1', 5)
    S('M150 584H560L630 680H84Z', '#f9ead0', 'M500 570L650 690H530L454 584Z', '#e8cb9a', 5); I((180, 598, 2), (340, 596, 6), (500, 598, 2), c='#fffdf4')
    R(150, 594, 46, 52, '#c5ccd3', 4, 6); R(160, 606, 26, 22, '#8993a1', 2.5, 3); P('M156 594Q172 580 190 594Z', '#fff', 3)

# --- the regular: a tired commuter with a big moustache ----------------------------

def head(c, mood):
    skin, skin2, skin3 = ('#e9977c', '#c96a55', '#b85a48') if mood == 'angry' else SKIN
    P('M282 380H334V430Q308 448 282 430Z', skin3, 4)
    E(362, 322, 14, 23, skin2, 4); I((360, 312, 2), (367, 322, 4), (360, 332, 2))
    S(blob((252, 262), (300, 246), (350, 258), (360, 310), (352, 372), (324, 410), (288, 410), (258, 380), (242, 346), (246, 300)), skin, 'M324 230H384V420H302Q348 380 336 320Z', skin2, 5)
    E(280, 304, 22, 19, '#fff8e6', 3.5); E(330, 302, 22, 19, '#fff8e6', 3.5)
    look = {'happy': (6, 1), 'bored': (11, 5), 'angry': (4, 2)}[mood]
    for x, y in ((280, 304), (330, 302)): E(x + look[0], y + look[1], 8, 9.5, INK); E(x + look[0] - 3, y + look[1] - 4, 2.6, 3, '#fff')
    if mood == 'happy':
        I((256, 274, 4), (276, 262, 12), (302, 272, 5)); I((312, 270, 5), (336, 258, 12), (358, 270, 4))
        I((262, 326, 2), (280, 330, 4), (298, 326, 1), c=skin2); E(262, 346, 13, 8, '#e88f78', o=.7)
        P(blob((284, 378), (308, 384), (338, 374), (330, 398), (308, 404), (290, 396)), '#5a2030', 3); F(blob((292, 380), (308, 385), (330, 378), (326, 388), (308, 391), (294, 387)), '#fffaf0')
    if mood == 'bored':
        P('M256 308Q278 276 305 300L304 307Q280 302 256 308Z', skin3, 3); P('M306 304Q328 274 355 300L353 307Q330 299 306 304Z', skin3, 3)
        I((254, 282, 5), (276, 274, 12), (302, 286, 5)); I((312, 284, 5), (336, 268, 12), (358, 274, 4))
        I((262, 330, 2), (280, 335, 5), (300, 328, 1), c=skin2); I((286, 396, 3), (306, 389, 8), (330, 398, 3))
    if mood == 'angry':
        I((248, 272, 7), (276, 284, 17), (306, 302, 8)); I((308, 302, 8), (336, 280, 17), (362, 264, 6))
        P('M282 384Q308 372 338 380L334 402Q308 396 286 404Z', '#fffaf0', 3.5); [I((x, 381, 2), (x + 1, 399, 2)) for x in (296, 310, 324)]
    P(blob((304, 306), (318, 322), (326, 350), (304, 360), (282, 348), (292, 328)), '#e07c60' if mood == 'angry' else '#e09a72', 4)
    lift = {'happy': -10, 'bored': 6, 'angry': -2}[mood]
    P(blob((302, 352), (334, 354), (358, 378 + lift), (338, 380), (302, 370), (268, 384), (244, 380 + lift), (272, 356)), '#5c3c3a', 4)
    P(blob((198, 262), (240, 248), (300, 262), (362, 244), (410, 248), (380, 278), (306, 286), (230, 282)), c['brim'], 5)
    S(blob((240, 256), (242, 204), (268, 172), (300, 188), (332, 168), (360, 196), (368, 250), (304, 270)), c['hat'], 'M314 150H390V290H324Z', c['hatdark'], 5)
    P(blob((239, 238), (300, 252), (367, 232), (369, 254), (304, 272), (239, 262)), c['tie'], 3.5)
    if mood == 'bored': [P(f'M{a} {b - 6}q-8 16 0 17q8 -1 0 -17Z', '#bcd9f2', 2.5) for a, b in [(216, 288), (396, 272)]]
    if mood == 'angry':
        for s, x in ((-1, 206), (1, 400)):
            for i in range(2): P(blob((x + s * i * 26, 330 - i * 16), (x + s * (12 + i * 26), 318 - i * 16), (x + s * (24 + i * 26), 330 - i * 16), (x + s * (12 + i * 26), 342 - i * 16)), '#fffaf0', 3)

def regular(col, mood, seated):
    c = COATS[col]
    def cloth(x0, y0, x1, y1):
        return lambda: dots(x0, y0, x1, y1, 34, 7, c['mark']) if col == 'pink' else stripes(x0, y0, x1, y1, 24, 7, c['mark'])
    end = 588 if seated else 556
    w(f'<g {clip(f"M100 100H520V{end}H100Z") if seated else ""}>')
    low = 640 if seated else 548
    S(blob((212, 470), (258, 426), (318, 414), (376, 428), (414, 476), (424, low), (316, low + 8), (194, low)), c['coat'], 'M326 400L440 420V660H342Z', c['shade'], 6, cloth(190, 430, 440, 660))
    P('M282 418L318 500L352 420L330 404H300Z', '#f4e6cf', 3.5); P(taper([(318, 428, 17), (314, 462, 19), (321, 516, 28)]), c['tie'], 3.5)
    P('M282 414L252 452L288 464L318 524L302 452Z', c['lapel'], 3.5); P('M352 416L388 450L354 464L320 524L332 452Z', c['dark'], 3.5); w('</g>')
    if not seated:
        S(taper([(222, 462, 50), (200, 510, 50), (206, 546, 44)]), c['coat'], 'M150 530H260V600H150Z', c['shade'], 5, cloth(170, 440, 250, 580)); S(taper([(402, 462, 48), (426, 510, 48), (420, 546, 44)]), c['shade'], 'M150 530H460V600H150Z', c['dark'], 5)
    if seated and mood == 'bored':
        # Chin on fist, and fingers drumming on the table.
        S(taper([(198, 606, 54), (216, 530, 48), (238, 452, 40)]), c['coat'], 'M226 640L248 440H290V660H226Z', c['shade'], 5, cloth(160, 420, 280, 660))
    w('<g transform="rotate(%s 308 400) translate(308 410) scale(1.16) translate(-308 -410)">' % {'happy': -3, 'bored': -10, 'angry': 4}[mood]); head(c, mood); w('</g>')
    if not seated: return
    def hand(x, y):
        for k in range(3): P(taper([(x, y + k * 9, 18), (x - 26, y - 6 + k * 12, 17), (x - 42, y + 8 + k * 11, 12)]), SKIN[0], 3.5)
        P(blob((x - 6, y - 12), (x + 22, y - 14), (x + 28, y + 16), (x + 2, y + 26), (x - 10, y + 8)), SKIN[0], 4)
    if mood == 'bored':
        P(taper([(228, 462, 46), (246, 448, 44)]), '#f4e6cf', 3.5)
        P(blob((222, 392), (250, 378), (276, 390), (278, 432), (252, 448), (224, 436)), SKIN[0], 4.5); I((236, 400, 2), (252, 408, 5), (270, 402, 2)); I((234, 418, 2), (252, 425, 5), (272, 418, 2))
        S(taper([(394, 462, 52), (434, 552, 54), (406, 612, 46), (344, 636, 38)]), c['coat'], 'M384 560L480 520V690H334Z', c['shade'], 5, cloth(330, 440, 480, 680)); P(taper([(346, 634, 40), (332, 638, 38)]), '#f4e6cf', 3.5); hand(304, 632)
    elif mood == 'happy':
        for s, x in ((-1, 1), (1, 0)):
            m = lambda p: p if s == 1 else 632 - p
            S(taper([(m(396), 466, 50), (m(440), 556, 52), (m(402), 620, 42), (m(352), 640, 36)]), c['coat'], 'M150 590H490V690H150Z', c['shade'], 5, cloth(150, 440, 490, 680))
        P(blob((270, 622), (316, 610), (362, 622), (366, 650), (318, 660), (268, 650)), SKIN[0], 4.5); I((318, 614, 2), (312, 634, 5), (318, 656, 2)); [I((x, 630, 2), (x + 2, 650, 4)) for x in (292, 340)]
    else:
        # Both fists on the table.
        for s in (1, -1):
            m = lambda p: p if s == 1 else 632 - p
            S(taper([(m(396), 466, 52), (m(452), 540, 54), (m(430), 612, 44)]), c['coat'], 'M150 580H490V690H150Z', c['shade'], 5, cloth(140, 440, 500, 680)); P(taper([(m(430), 606, 46), (m(427), 618, 44)]), '#f4e6cf', 3.5)
            P(blob((m(396), 618), (m(424), 606), (m(456), 618), (m(456), 652), (m(426), 662), (m(394), 650)), '#e9977c', 4.5); [I((m(x), 626, 2), (m(x), 642, 4)) for x in (412, 428, 444)]

# --- the owner, on roller skates ---------------------------------------------------

def skate(x, y, r, fast):
    w(f'<g transform="translate({x} {y}) rotate({r})">')
    for a in (-34, 24): E(a, 28, 18, 18, '#e8452f' if fast else '#e2b453', 4.5); E(a, 28, 6, 6, '#fff3a0' if fast else INK)
    R(-50, 8, 94, 11, '#aeb7c0', 3.5, 3)
    S('M-60 8Q-64 -16 -36 -22L-8 -28L-4 -64H34V8Z', '#fff3dc', 'M8 -70H44V10H-64V0H8Z', '#d8bd93', 5); R(-9, -70, 48, 15, '#c9533a', 3.5, 5)
    for j in range(2): I((-14 + j * 3, -28 - j * 15, 6), (9 + j, -23 - j * 15, 5), c='#c9533a')
    w('</g>')

HEAD = '<g transform="translate(884 384) scale(1.42) translate(-884 -384)">'
SKIN2 = ('#dda577', '#b87750', '#e6b184', '#bd7d56')

def owner(glide, fast):
    E(890, 846, 130, 18, INK, o=.35)
    if glide:
        S(taper([(950, 590, 64), (1010, 664, 52), (1060, 684, 42), (1106, 664, 34)]), SKIN2[0], 'M900 660L1120 700V740H900Z', SKIN2[1], 5); P(taper([(1072, 684, 46), (1110, 664, 40)]), '#fff3dc', 4); skate(1140, 644, -62, fast)
    else:
        S(taper([(950, 590, 62), (962, 690, 50), (958, 786, 32)]), SKIN2[1], 'M900 560H1000V800H900Z', '#a06543', 5); P(taper([(958, 730, 44), (958, 786, 38)]), '#e0c49a', 4); skate(962, 800, 0, fast)
    S(taper([(914, 590, 68), (880, 680, 54), (868, 740, 38), (870, 786, 32)]), SKIN2[0], 'M892 560H960V800H876Z', SKIN2[1], 5); P(taper([(868, 728, 46), (870, 786, 40)]), '#fff3dc', 4); skate(868, 800, 0, fast)
    if glide:
        S(taper([(938, 400, 44), (1004, 444, 38), (1068, 426, 30), (1094, 410, 26)]), SKIN2[0], 'M930 436H1110V490H930Z', SKIN2[1], 5)
        for a in [((1096, 410, 20), (1124, 390, 16), (1142, 370, 11)), ((1100, 418, 20), (1134, 412, 16), (1156, 404, 11))]: P(taper(a), SKIN2[0], 4)
        P(blob((1078, 398), (1106, 394), (1116, 416), (1100, 434), (1076, 428)), SKIN2[0], 4)
    else:
        S(taper([(938, 400, 44), (1020, 446, 38), (1008, 500, 30), (958, 520, 28)]), SKIN2[0], 'M930 470H1060V560H930Z', SKIN2[1], 5)
    P(blob((922, 376), (964, 380), (998, 422), (972, 456), (930, 438)), '#c9533a', 5)
    # Hair at the back
    w(HEAD)
    curls = [(842, 196, 40), (884, 174, 46), (930, 190, 48), (962, 232, 46), (966, 282, 42), (944, 322, 36), (820, 226, 30), (910, 230, 60)]
    for x, y, r in curls: E(x, y, r, r, INK, 9)
    for x, y, r in curls: E(x, y, r, r, '#4a2a3c')
    for x, y, r in curls[1:6]: I((x - r * .5, y - r * .3, 2), (x - r * .1, y - r * .6, 9), (x + r * .4, y - r * .4, 2), c='#8a5674')
    w('</g>')
    # Dress and apron
    S(blob((876, 372), (926, 366), (962, 392), (968, 450), (954, 510), (1006, 572), (1052, 626), (990, 654), (920, 662), (842, 646), (850, 580), (876, 500), (858, 430)), '#c9533a', 'M934 350H1090V700H954Q934 560 942 480Z', '#96352f', 6)
    S(blob((872, 440), (914, 432), (936, 450), (934, 510), (950, 570), (962, 634), (900, 644), (850, 626), (862, 570), (880, 506)), '#fff3dc', 'M918 420H980V660H930Z', '#e0c49a', 4.5)
    P(blob((872, 498), (912, 508), (952, 496), (952, 520), (912, 530), (872, 520)), '#e2b453', 4)
    P(taper([(950, 508, 11), (1000, 498, 26), (1052, 520, 28), (1078, 506, 5)]), '#fff3dc', 4)
    # Head
    w(HEAD)
    P(taper([(892, 392, 34), (880, 340, 34)]), SKIN2[3], 4)
    E(914, 290, 15, 20, SKIN2[0], 4); w(f'<circle cx="920" cy="328" r="13" fill="none" stroke="{INK}" stroke-width="13"/><circle cx="920" cy="328" r="13" fill="none" stroke="#f0c24f" stroke-width="6"/>')
    S(blob((800, 236), (850, 212), (904, 226), (916, 280), (904, 330), (868, 366), (834, 366), (806, 338), (790, 304), (793, 268)), SKIN2[2], 'M886 200H930V380H844Q898 340 892 280Z', SKIN2[3], 4.5)
    E(816, 284, 19, 24, '#fffaf0', 3, -4); E(864, 280, 23, 26, '#fffaf0', 3, 4); E(808, 289, 9.5, 13, INK); E(852, 286, 11, 14, INK); E(805, 284, 3.5, 4, '#fff'); E(848, 281, 4, 4.5, '#fff')
    I((790, 282, 4), (814, 264, 9), (838, 276, 3)); I((840, 274, 4), (868, 256, 10), (900, 268, 4)); I((892, 268, 6), (908, 256, 2))
    I((792, 250, 4), (810, 240, 10), (834, 250, 4), c='#2f1828'); I((846, 236, 4), (872, 222, 11), (896, 236, 4), c='#2f1828')
    I((836, 290, 1), (822, 312, 5), (833, 319, 6), (845, 315, 1), c='#9a5a3c')
    P(blob((808, 328), (840, 338), (886, 312), (880, 342), (852, 358), (822, 350)), '#5a2030', 3.5); F(blob((816, 333), (840, 342), (880, 319), (872, 336), (842, 348), (822, 342)), '#fffaf0')
    fringe = [(802, 236, 20), (828, 220, 24), (864, 214, 26), (898, 226, 24), (918, 250, 19)]
    for x, y, q in fringe: E(x, y, q, q, INK, 7)
    for x, y, q in fringe: E(x, y, q, q, '#4a2a3c')
    for x, y, q in fringe[:4]: I((x - q * .5, y - q * .2, 1), (x, y - q * .5, 7), (x + q * .5, y, 1), c='#8a5674')
    S('M794 210Q798 154 846 136L924 146Q946 174 936 206Q866 180 794 210Z', '#fff6e0', 'M888 126H960V220H894Z', '#dcc8a6', 4.5); P('M796 192Q866 158 940 186L936 208Q866 182 794 212Z', '#3f78ad', 3.5)
    P(taper([(946, 264, 10), (982, 214, 11), (1002, 184, 11)]), '#f0c24f', 3); w('</g>')
    P(blob((872, 380), (898, 388), (900, 434), (866, 452), (840, 424), (848, 394)), '#c9533a', 5)

def arm(): S(taper([(866, 420, 38), (812, 470, 34), (790, 536, 26)]), SKIN2[0], 'M760 480L850 470V580H760Z', SKIN2[1], 5); P(blob((772, 530), (800, 526), (810, 552), (790, 572), (768, 558)), SKIN2[0], 4)

TRAY = (572, 400)
def tray():
    x, y = TRAY
    S(taper([(866, 420, 40), (790, 516, 36), (690, 506, 30), (604, 456, 26)]), SKIN2[0], 'M600 510L880 510V590H600Z', SKIN2[1], 5)
    P(blob((558, 424), (606, 418), (626, 446), (600, 470), (564, 460)), SKIN2[0], 4.5)
    E(x, y + 12, 226, 30, '#77818f', 5); E(x, y, 226, 30, '#e1e6ea', 5); E(x, y - 1, 196, 20, '#aeb7c0')

# --- cakes, 60 by 60 -----------------------------------------------------------------

def cake(shape, frosting):
    sponge, sponge2 = '#f2bd6c', '#c98542'
    icing, icing2, mark = {None: ('#fff3dc', '#e0c49a', None), 'pink': ('#f494b4', '#c9608a', '#a12f5c'), 'blue': ('#74b1e6', '#4479b0', '#245a92')}[frosting]
    E(31, 54, 27, 5, INK, o=.25)
    if shape == 'round':
        body, shade, lid = 'M5 23V47Q30 62 55 47V23Z', 'M40 10H60V60H36Z', blob((5, 22), (30, 12), (55, 22), (30, 32))
        drip = [(5, 20), (8, 36), (13, 28), (19, 40), (25, 33), (31, 45), (37, 33), (43, 40), (48, 29), (53, 35), (55, 20), (30, 30)]
    else:
        body, shade, lid = 'M4 26V54H42L56 41V15L42 28Z', 'M42 10H60V60H42Z', 'M4 27L18 13H56L42 27Z'
        drip = [(4, 27), (6, 38), (11, 33), (16, 43), (22, 34), (29, 45), (35, 34), (42, 42), (47, 28), (51, 32), (56, 15), (42, 27)]
    def layers():
        for dy in (0,) if frosting else (-2,): F(f'M0 {41 + dy}Q30 {53 + dy if shape == "round" else 41 + dy} 42 {41 + dy + (6 if shape == "round" else 0)}L60 {37 + dy if shape == "round" else 24 + dy}V{43 + dy if shape == "round" else 31 + dy}L42 {47 + dy + (6 if shape == "round" else 0)}Q30 {59 + dy if shape == "round" else 47 + dy} 0 {47 + dy}Z', '#fff3dc')
    S(body, sponge, shade, sponge2, 2.6, layers)
    if frosting:
        d = poly(curve(drip, True, 8)); S(d, icing, shade, icing2, 2.4)
    S(lid, icing if frosting else sponge, 'M0 0H0Z', icing, 2.6, lambda: (dots(8, 14, 56, 32, 9, 1.9, mark) if frosting == 'pink' else [F(f'M{x} 34L{x + 14} 10H{x + 18}L{x + 4} 34Z', mark) for x in range(0, 50, 10)]) if frosting else None)
    if frosting: E(30, 14, 6.5, 6.5, '#d8323f', 2.4); E(28, 12, 2, 1.6, '#ffd0cb'); I((31, 8, 1.6), (35, 2, 2))
    else: I((14, 20, 1), (26, 17, 2.4), (38, 18, 1), c='#ffdc9c')

def plate(): E(42, 16, 40, 13, INK, o=.25); E(42, 13, 39, 12, '#fffaf0', 2.6); E(42, 12, 27, 7, '#e2d3bb')

def ticket():
    zig = ''.join(f'L{x} {112 if i % 2 else 104}' for i, x in enumerate(range(106, 3, -10)))
    P(f'M6 8L106 4V104{zig}Z', '#fff8e3', 2.6); E(56, 9, 5, 5, '#c9533a', 2.2); I((14, 80, 1), (56, 79, 2), (98, 80, 1), c='#d9c4a4')

# --- packing ---------------------------------------------------------------------------

def scaled(k, x, y, draw, *args, lines=1):
    """Draws in big-drawing coordinates, where x, y is the picture's top left corner."""
    def run():
        global bold
        bold = lines; w(f'<g transform="scale({k}) translate({-x} {-y})">'); draw(*args); w('</g>'); bold = 1
    return run

G, O = .35, .23
sprites = {'sky': (620, 150, sky, 0), 'room': (620, 290, room, 2), 'lamp': (120, 60, lamp, 2), 'light': (220, 220, light, 0),
    'neon-glow': (200, 70, lambda: neon([('#ff5d73', 9, 'filter="url(#b4)"', .9)]), 0), 'neon': (200, 70, lambda: neon([('#ff6d80', 4.4, '', 1), ('#ffe9e6', 1.7, '', 1)]), 1),
    'table': (210, 110, scaled(G, 57, 562, table, lines=1.5), 2), 'ticket': (112, 116, ticket, 2), 'plate': (84, 32, plate, 1)}
for col in COATS:
    sprites[f'booth-{col}'] = (216, 112, scaled(G, 48, 360, booth, col, lines=1.5), 2)
    for mood in ('happy', 'bored', 'angry'):
        sprites[f'regular-{col}-{mood}'] = (150, 200, scaled(G, 104, 108, regular, col, mood, True, lines=1.45), 2)
        sprites[f'regular-{col}-{mood}-queue'] = (100, 104, scaled(.24, 104, 122, regular, col, mood, False, lines=1.9), 1.5)
for name, glide, fast in (('stand', 0, 0), ('glide', 1, 0), ('stand-fast', 0, 1), ('glide-fast', 1, 1)):
    sprites[f'owner-{name}'] = (215, 215, scaled(O, 330, -40, owner, glide, fast, lines=1.9), 2)
sprites['owner-arm'] = (215, 215, scaled(O, 330, -40, arm, lines=1.9), 2)
sprites['owner-tray'] = (215, 215, scaled(O, 330, -40, tray, lines=1.9), 2)
for shape in ('round', 'square'):
    for frosting in (None, 'pink', 'blue'): sprites[f'cake-{shape}-{frosting or "plain"}'] = (60, 60, lambda s=shape, f=frosting: cake(s, f), 1)

defs.append('''<filter id="b4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter><filter id="b8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14204a"/><stop offset="1" stop-color="#41609a"/></linearGradient>
<linearGradient id="wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a35"/><stop offset=".45" stop-color="#b0763d"/><stop offset="1" stop-color="#7d4a33"/></linearGradient>
<linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffc86a" stop-opacity="0"/></linearGradient>''')

WIDTH, GAP = 1300, 4
frames, x, y, row = {}, 0, 0, 0
for name, (sw, sh, draw, wobble) in sorted(sprites.items(), key=lambda s: -s[1][1]):
    if x + sw > WIDTH: x, y, row = 0, y + row + GAP, 0
    frames[name] = {'frame': {'x': x, 'y': y, 'w': sw, 'h': sh}}
    cell = clip(f'M0 0H{sw}V{sh}H0Z')
    # The same uneven hand in every picture, so an arm still fits its body.
    w(f'<g transform="translate({x} {y})"><g {cell}><g {f"filter={chr(34)}url(#wob{wobble}){chr(34)}" if wobble else ""}>'); draw(); w('</g></g></g>')
    x += sw + GAP; row = max(row, sh)
for k in (1, 1.5, 2):
    defs.append(f'<filter id="wob{k}" filterUnits="userSpaceOnUse" x="0" y="0" width="620" height="290"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="8"/><feDisplacementMap in="SourceGraphic" scale="{k * 2}"/></filter>')
height = y + row
os.makedirs(OUT, exist_ok=True)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    svg, png = os.path.join(tmp, 'sheet.html'), os.path.join(tmp, 'sheet.png')
    open(svg, 'w', encoding='utf-8').write(f'<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{height}" stroke-linejoin="round" stroke-linecap="round"><defs>{"".join(defs)}</defs>{"".join(out)}</svg>')
    # Drawn at twice the size and then shrunk, for smooth lines.
    subprocess.run([EDGE, '--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', '--default-background-color=00000000', f'--user-data-dir={tmp}/profile', f'--window-size={WIDTH},{height}', f'--screenshot={png}', 'file:///' + svg.replace('\\', '/')], check=True, timeout=60, stderr=subprocess.DEVNULL)
    sheet = Image.open(png).convert('RGBa').resize((WIDTH, height), Image.LANCZOS).convert('RGBA')
sheet.save(os.path.join(OUT, 'corner.webp'), quality=92, method=6)
json.dump({'frames': frames, 'meta': {'size': {'w': WIDTH, 'h': height}}}, open(os.path.join(OUT, 'corner.json'), 'w'), separators=(',', ':'))
print(WIDTH, height, os.path.getsize(os.path.join(OUT, 'corner.webp')), len(frames))
