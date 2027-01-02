"""The whole diner as one picture, and the rainy city outside. In screen coordinates, 1280 by 720."""
import random
from ink import *

GLASS = [(40, 78, 140, 132), (238, 76, 584, 114)]  # the door and the window


def city():
    """Seen through the window, and behind the menus."""
    R(0, 0, 1280, 720, 'url(#sky)')
    def block(x, top, wide, c, chance):
        R(x, top, wide, 620 - top, c)
        if random.random() < .5: R(x + wide * .3, top - 16, wide * .3, 17, c)
        for p in range(int(x) + 10, int(x + wide) - 14, 18):
            for q in range(int(top) + 14, 590, 24):
                if random.random() < chance: R(p, q, 8, 12, random.choice(['#f2b84b', '#e89a3c', '#7fa0c9']), o=.8)
    for base, spread, c, chance in ((130, 150, '#25346a', .12), (270, 70, '#1a2650', .3)):
        x = -20
        while x < 1280:
            wide = random.randrange(70, 130); block(x, base + random.randrange(spread), wide, c, chance); x += wide + random.choice((0, 0, 8))
    R(0, 612, 1280, 108, '#111936')
    for x in (130, 420, 700, 1090):
        w(f'<circle cx="{x}" cy="340" r="34" fill="#ffd98a" opacity=".5" filter="url(#b8)"/>')
        I((x, 344, 4), (x, 620, 6), c='#0b1129'); E(x, 340, 9, 6, '#fff0c2')


def floor():
    """Big soft checks in gentle perspective, quiet enough to put people on."""
    at = lambda u, z: (530 + u / z, -500 + 706 / z)
    for i in range(10):
        a, b = 1 - i * .0425, 1 - (i + 1) * .0425
        for k in range(-9, 6): F(poly([at(k * 72, a), at((k + 1) * 72, a), at((k + 1) * 72, b), at(k * 72, b)]), '#e3c9a0' if (i + k) % 2 else '#d3a884')
    w('<ellipse cx="540" cy="420" rx="330" ry="190" fill="#ffdc9a" opacity=".3" filter="url(#b30)"/>')
    F('M0 206H850V236H0Z', INK, .18); R(820, 206, 30, 440, INK, o=.12)
    # A runner where people queue
    P('M18 222H202V660H18Z', '#5b3346', 3.5); w('<path d="M30 236H190V660H30Z" fill="none" stroke="#c99a4a" stroke-width="3"/>')


def wall():
    holes = ''.join(f'M{x} {y}V{y + b}H{x + a}V{y}Z' for x, y, a, b in GLASS)
    w(f'<path d="M-10 56H850V206H-10Z{holes}" fill="url(#wall)" fill-rule="evenodd"/>')
    for x in (8, 22, 198, 212, 226, 836): R(x, 56, 2, 136, '#6b3f2a', o=.4)
    for x0, x1 in ((-20, 26), (194, 850)):
        R(x0, 190, x1 - x0, 17, '#d9a441'); [R(x + 1, 191, 20, 15, random.choice(['#dfae4c', '#d0983a', '#e6b95c']), 0, 2) for x in range(x0, x1 - 20, 22)]
        R(x0, 206, x1 - x0, 6, '#3f2027')
    for x, y, a, b in GLASS:
        for sw, c in ((15, INK), (9, '#6b3532')): w(f'<rect x="{x}" y="{y}" width="{a}" height="{b}" rx="6" fill="none" stroke="{c}" stroke-width="{sw}"/>')
        for _ in range(a // 15): E(round(random.uniform(x + 8, x + a - 8)), round(random.uniform(y + 8, y + b - 12)), 1.4, 2.2, '#d5e6fa', o=.75)
    for x in (270, 470, 660): F(f'M{x} 80H{x + 30}L{x - 2} 186H{x - 32}Z', '#fff', .07); F(f'M{x + 42} 80H{x + 52}L{x + 20} 186H{x + 10}Z', '#fff', .07)
    for x in (428, 624): R(x, 80, 8, 106, '#6b3532', 2.5)
    S('M224 184H836V196H224Z', '#8a4a3c', 'M0 191H850V200H0Z', '#5b2f2c', 3)
    # The doorstep, and a little life on the sill
    R(20, 210, 180, 8, '#8a4a3c', 3)
    S('M254 186L251 168H273L270 186Z', '#fff3dc', 'M264 164H276V188H264Z', '#d8bd93', 2.5); S(blob((255, 168), (254, 152), (262, 145), (270, 152), (269, 168)), '#5f8f5a', 'M263 144H274V170H263Z', '#3f6a47', 2.5); E(263, 146, 4, 3.5, '#ea8fae', 2)


def front_door():
    """Hangs in the doorway and swings on its left side."""
    w('<path d="M0 0H140V132H0ZM12 12V120H128V12Z" fill="#8a4a3c" fill-rule="evenodd"/>'); R(1, 1, 138, 130, 'none', 3, 3); R(12, 12, 116, 108, 'none', 2.6, 3)
    F('M30 14H58L34 118H14V70Z', '#fff', .1); R(8, 78, 124, 9, '#e0b04e', 2.5, 4)


def shelf(x0, x1, y):
    """Steel on top, and a cream strip on the front for the labels."""
    F(f'M{x0} {y + 30}H{x1}V{y + 48}H{x0}Z', INK, .16); R(x0, y + 4, x1 - x0, 29, '#fff8e3', 3, 3); S(f'M{x0 - 4} {y - 3}H{x1 + 4}V{y + 5}H{x0 - 4}Z', '#d5dbe0', f'M0 {y + 1}H1280V{y + 8}H0Z', '#8993a1', 2.6)


def kitchen():
    R(850, 56, 440, 590, '#efe1c4')
    for j, y in enumerate(range(60, 640, 26)):
        R(850, y, 430, 1.6, '#dcc8a4'); [R(x, y, 1.6, 26, '#dcc8a4') for x in range(850 + (j % 2) * 27, 1280, 54)]
    w('<ellipse cx="1060" cy="250" rx="230" ry="200" fill="#ffd890" opacity=".3" filter="url(#b30)"/>')
    # Hanging tools
    I((876, 82, 4), (1096, 82, 4)); [I((x, 82, 2.5), (x, 92, 2.5)) for x in (910, 986, 1062)]
    I((910, 90, 5), (910, 112, 5)); [w(f'<ellipse cx="910" cy="126" rx="{r}" ry="17" fill="none" stroke="{INK}" stroke-width="2.4"/>') for r in (11, 5)]
    I((986, 90, 5), (986, 120, 5)); S('M974 118H998Q998 138 986 138Q974 138 974 118Z', '#c5ccd3', 'M988 110H1000V140H988Z', '#8993a1', 2.6)
    I((1062, 90, 5), (1062, 114, 5)); S('M1052 112H1072L1070 142H1054Z', '#c9533a', 'M1063 110H1074V144H1063Z', '#8c302c', 2.6)
    shelf(864, 1112, 232); shelf(864, 1262, 444); shelf(864, 1262, 580)
    # The oven's body. Its doors are separate pictures.
    S('M1120 84Q1120 74 1130 74H1240Q1250 74 1250 84V296H1120Z', '#c9533a', 'M1192 60H1260V300H1192Z', '#a53f30', 4); R(1112, 296, 146, 10, '#aeb7c0', 3, 2)
    R(850, 612, 440, 30, '#6b3532'); S('M842 56H858V644H842Z', '#8a4a3c', 'M851 50H860V650H851Z', '#5b2f2c', 3.5)


def bars():
    R(-4, -4, 1288, 62, '#7a2e3a', 4); R(0, 48, 1280, 4, '#e0b04e')
    R(-4, 642, 1288, 84, '#5b2f2c', 4); S('M-4 640H1284V652H-4Z', '#d5dbe0', 'M-4 647H1284V656H-4Z', '#8993a1', 3)


def room(): floor(); wall(); kitchen(); bars()


def neon(text, size, strokes, flip):
    """Mirrored when it is read from the street."""
    place = 'translate(146 50) scale(-1 1)' if flip else f'translate(210 {size * 1.1:.0f})'
    for col, sw, extra, o in strokes: w(f'<text transform="{place}" {"" if flip else "text-anchor=" + chr(34) + "middle" + chr(34)} font-family="Brush Script MT,Segoe Script,cursive" font-size="{size}" fill="none" stroke="{col}" stroke-width="{sw * size / 44}" opacity="{o}" {extra}>{text}</text>')


def lamp():
    I((60, 0, 3), (60, 20, 3)); S('M26 48Q29 22 50 18H70Q91 22 94 48Z', '#c9533a', 'M68 10H100V52H72Z', '#8c302c', 3); E(60, 48, 34, 6, '#ffeab0', 2.5)


def light(): w('<path d="M92 0H128L214 210H6Z" fill="url(#cone)" filter="url(#b8)"/>')
