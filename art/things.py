"""Everything that stands in the room: booths, tables, cakes and kitchen things."""
from ink import *

ICING = {None: ('#fff3dc', '#e0c49a', None), 'pink': ('#f494b4', '#c9608a', '#a12f5c'), 'blue': ('#74b1e6', '#4479b0', '#245a92')}
STEEL, STEEL2 = '#d5dbe0', '#8993a1'
CREAM = '#fff8e3'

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
    # A card for the table's number
    P('M104 598H170L178 676H96Z', '#fffaf0', 4)

def cake(shape, frosting):
    sponge, sponge2 = '#f2bd6c', '#c98542'
    icing, icing2, mark = ICING[frosting]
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

def tin(shape):
    """A plain cake on a baking tray, to start a new one."""
    E(50, 75, 46, 7, INK, o=.2); S('M6 66H94L88 78H12Z', STEEL, 'M50 60H100V80H50Z', STEEL2, 2.6)
    w('<g transform="translate(11 0) scale(1.3 1.24)">'); cake(shape, None); w('</g>')

def tub(col):
    """A bowl of frosting, with the same pattern as the outfits."""
    icing, icing2, mark = ICING[col]
    S(blob((12, 46), (26, 26), (48, 24), (60, 4), (76, 20), (100, 24), (118, 46), (65, 60)), icing, 'M74 0H130V70H84Q96 40 74 20Z', icing2, 3)
    I((34, 38, 1), (60, 30, 4), (92, 36, 1), c=icing2); I((52, 24, 1), (64, 17, 3), (76, 22, 1), c=icing2)
    def pattern(): dots(6, 58, 126, 84, 17, 4, mark) if col == 'pink' else stripes(8, 40, 126, 92, 15, 6, mark)
    S('M6 44H124Q120 84 92 88H38Q10 84 6 44Z', CREAM, 'M84 40H130V92H74Q92 70 84 40Z', '#e0c49a', 3, pattern); R(2, 40, 126, 9, STEEL, 2.6, 4)

def oven(tall, lit):
    """What is behind the door: walls, a rack where the cake stands, and bars that glow when it is hot."""
    h, top, glass, rack = (190, 19, 118, 114) if tall else (94, 11, 56, 62)
    R(4, 3, 112, h - 6, '#e7d3ac', 3.2, 10)
    R(12, top - 4, 96, glass + 8, '#f0913a' if lit else '#3a2733', 3.2, 9); R(24, top + 6, 72, glass - 18, '#ffcf70' if lit else '#4d3643', 0, 5)
    if lit: w(f'<ellipse cx="60" cy="{top + glass * .6}" rx="36" ry="{glass * .36}" fill="#fff3c4" filter="url(#b8)"/>')
    if tall: I((26, top + 5, 4), (94, top + 5, 4), c='#fff0c2' if lit else '#7c4038')
    I((16, rack, 3), (104, rack, 3), c='#a5683f' if lit else '#8993a1'); [I((x, rack, 2), (x, rack + 5, 2), c='#a5683f' if lit else '#8993a1') for x in range(24, 104, 12)]

def door(tall):
    """The oven door: a steel handle and a big window. It folds down at its bottom edge."""
    top, glass = (19, 118) if tall else (11, 56)
    hole = f'M20 {top + 7}H100V{top + glass - 7}H20Z'
    w(f'<path d="M12 {top - 6}H108V{top + glass + 6}H12Z{hole}" fill="#c9533a" fill-rule="evenodd"/>'); R(12, top - 6, 96, glass + 12, 'none', 3.2, 8); R(20, top + 7, 80, glass - 14, 'none', 2.8, 6)
    F(f'M30 {top + 10}H44L32 {top + glass - 10}H24V{top + 24}Z', '#fff', .2)
    R(26, top - 5, 68, 8, STEEL, 2.6, 4); I((32, top - 2, 1.6), (84, top - 2, 1.6), c='#fff')

def bitten(shape, frosting, bites):
    """A cake on its way out."""
    x = 43 if bites == 1 else 25
    edge = f'M{x + 6} -4Q{x - 7} 4 {x + 2} 12Q{x - 8} 20 {x + 1} 28Q{x - 8} 37 {x + 1} 45Q{x - 6} 52 {x + 4} 64'
    whole = 'M5 22Q5 8 30 8Q55 8 55 22V47Q30 62 5 47Z' if shape == 'round' else 'M4 27L18 13H56V41L42 54H4Z'
    w(f'<g {clip(edge + "H-4V-4Z")}>'); cake(shape, frosting)
    w(f'<g {clip(whole)}>')
    for c, sw in (('#ffe2a8', 11), (INK, 3)): w(f'<path d="{edge}" fill="none" stroke="{c}" stroke-width="{sw}"/>')
    w('</g></g>')

def puff(): F(blob((6, 26), (10, 14), (22, 7), (34, 12), (41, 24), (34, 37), (20, 41), (9, 36)), '#fffaf0')
def heart(): P('M15 26C-6 12 3 1 9 2Q13 2 15 8Q17 2 21 2C27 1 36 12 15 26Z', '#e0455a', 2.6); E(9, 8, 2.4, 2, '#ffd0d6')
def crumb(): E(5, 5, 3.6, 3, '#e9ad5a', 1.6)

def bin_():
    E(36, 69, 30, 5, INK, o=.25); S('M10 22H62L57 70H15Z', '#8c9aa6', 'M36 16H70V74H36Z', '#65727f', 3); [I((x, 30, 2), (x + d, 62, 2.4), c='#56626e') for x, d in ((22, 2), (36, 0), (50, -2))]
    S('M5 22Q8 10 28 9H44Q64 10 67 22Z', STEEL, 'M36 0H72V26H36Z', STEEL2, 3); P('M28 9Q28 2 36 2Q44 2 44 9', 'none', 3)

def treat():
    E(36, 69, 26, 5, INK, o=.25); P('M30 56H42L48 70H24Z', STEEL2, 2.6); E(36, 57, 32, 6, STEEL, 2.8)
    S('M18 34H54L48 55H24Z', '#7fb069', 'M38 30H60V58H36Z', '#557f49', 2.8); [I((x, 38, 1.5), (x + d, 53, 1.8), c='#3f6a47') for x, d in ((27, 2), (36, 0), (45, -2))]
    S(blob((12, 34), (18, 22), (28, 18), (36, 8), (46, 18), (54, 22), (60, 34), (36, 40)), CREAM, 'M42 0H70V44H46Z', '#e0c49a', 2.8); E(36, 9, 5.5, 5.5, '#d8323f', 2.4)
    for x, y, c in ((26, 28, '#d8323f'), (36, 24, '#4a86bd'), (46, 29, '#e0b04e'), (33, 33, '#7fb069')): R(x, y, 5, 3, c, 0, 1)

def case():
    R(4, 66, 82, 8, STEEL, 2.8, 2); R(8, 5, 74, 62, '#dff0f8', 2.8, 8, .5); F('M18 10H32L20 62H13V20Z', '#fff', .6); R(8, 5, 74, 62, 'none', 2.8, 8); R(38, 0, 14, 6, STEEL2, 2.4, 2)

def hearts(full):
    for i in range(5):
        x = 2 + i * 21; d = f'M{x + 9} 19C{x - 5} 10 {x} 1 {x + 5} 2Q{x + 8} 2 {x + 9} 6Q{x + 10} 2 {x + 13} 2C{x + 18} 1 {x + 23} 10 {x + 9} 19Z'
        P(d, '#d8323f' if i < full else '#f3e2c6', 2.1, INK if i < full else '#a58c7c')

def star(full):
    P('M' + 'L'.join(f'{20 + r * math.sin(i * math.pi / 5):.1f} {21 - r * math.cos(i * math.pi / 5):.1f}' for i in range(10) for r in [8 if i % 2 else 17]) + 'Z', '#f2b84b' if full else '#efe1c4', 2.8, INK if full else '#a58c7c')

def sound(on):
    P('M6 17H14L26 7V39L14 29H6Z', CREAM, 3)
    for c, sw in ((INK, 8), (CREAM, 3.4)):
        for d in (('M32 17Q36 23 32 29', 'M38 11Q46 23 38 35') if on else ('M33 17L44 29', 'M44 17L33 29')): w(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{sw}"/>')
