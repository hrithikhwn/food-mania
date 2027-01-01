"""The diner from the street, for the main menu. In screen coordinates, drawn from TOP down."""
import random
from ink import *

TOP = 236
WINDOWS = [(128, 372), (780, 372)]  # left edge and width of the glass
GLASS_Y, GLASS_H = 306, 184
DOOR = (588, 330, 104, 226)
STEEL, STEEL2 = '#d5dbe0', '#8993a1'


def awning(x, wide):
    step = wide / 10
    for i in range(10):
        a, b = x + i * step, x + (i + 1) * step
        P(f'M{a} 288H{b}V318Q{(a + b) / 2} 336 {a} 318Z', '#fff3dc' if i % 2 else '#d9607f', 2.6)
    S(f'M{x - 6} 280H{x + wide + 6}V291H{x - 6}Z', STEEL, f'M0 286H1280V295H0Z', STEEL2, 3)


def street():
    w(f'<g transform="translate(0 {-TOP})">')
    # The wet pavement, with the lights of the diner in it
    R(-10, 600, 1300, 130, '#232a52'); R(-10, 600, 1300, 9, '#3a4377')
    for x, wide, c in ((314, 300, '#ff9d3a'), (640, 110, '#ffb04a'), (966, 300, '#ff9d3a')): w(f'<ellipse cx="{x}" cy="648" rx="{wide / 2}" ry="26" fill="{c}" opacity=".3" filter="url(#b8)"/>')
    w('<ellipse cx="640" cy="694" rx="330" ry="12" fill="#ff5d8a" opacity=".3" filter="url(#b8)"/>')
    for _ in range(26):
        x, y, long = random.randrange(20, 1260), random.randrange(622, 712), random.randrange(18, 60); I((x, y, 1), (x + long / 2, y, 2.4), (x + long, y, 1), c='#5a67a8')
    for x in range(40, 1280, 176): I((x + 30, 610, 2), (x - 20, 716, 3), c='#1a2044')
    # Walls, with holes for the glass
    holes = ''.join(f'M{x} {GLASS_Y}V{GLASS_Y + GLASS_H}H{x + a}V{GLASS_Y}Z' for x, a in WINDOWS) + f'M{DOOR[0]} {DOOR[1]}V{DOOR[1] + DOOR[3]}H{DOOR[0] + DOOR[2]}V{DOOR[1]}Z'
    w(f'<path d="M84 262H1196V604H84Z{holes}" fill="#b4432c" fill-rule="evenodd"/>')
    F('M1000 498H1196V604H1000ZM1168 262H1196V604H1168Z', '#8c302c'); R(84, 262, 1112, 20, INK, o=.25)
    for x0, x1 in ((84, 570), (710, 1196)):
        for y in (512, 538, 564): R(x0, y, x1 - x0, 9, STEEL, 2.4); R(x0, y + 5, x1 - x0, 3, STEEL2)
        R(x0, 588, x1 - x0, 16, '#5b2f2c', 3)
    P('M84 262V604', 'none', 5); P('M1196 262V604', 'none', 5)
    for x, a in WINDOWS:
        for sw, c in ((15, INK), (9, STEEL)): w(f'<rect x="{x}" y="{GLASS_Y}" width="{a}" height="{GLASS_H}" rx="10" fill="none" stroke="{c}" stroke-width="{sw}"/>')
        R(x + a / 2 - 4, GLASS_Y + 4, 8, GLASS_H - 8, STEEL, 2.6)
        for dx in (40, 236): F(f'M{x + dx} 312H{x + dx + 34}L{x + dx - 18} 484H{x + dx - 52}Z', '#fff', .1); F(f'M{x + dx + 46} 312H{x + dx + 56}L{x + dx + 4} 484H{x + dx - 6}Z', '#fff', .1)
        S(f'M{x - 14} 488H{x + a + 14}V501H{x - 14}Z', STEEL, 'M0 496H1280V506H0Z', STEEL2, 3); awning(x - 8, a + 16)
    # The door, and a step
    x, y, a, b = DOOR
    for sw, c in ((40, INK), (33, '#6b3532')): w(f'<rect x="{x}" y="{y}" width="{a}" height="{b}" rx="8" fill="none" stroke="{c}" stroke-width="{sw}"/>')
    w(f'<rect x="{x}" y="{y}" width="{a}" height="{b}" rx="6" fill="none" stroke="{INK}" stroke-width="3"/>')
    R(x + 8, 452, a - 16, 10, '#e0b04e', 2.6, 5); F(f'M{x + 20} 336H{x + 48}L{x + 14} 548H{x + 2}V450Z', '#fff', .1)
    R(x - 34, 578, a + 68, 26, STEEL, 3.4, 3); R(x - 34, 594, a + 68, 10, STEEL2)
    awning(x - 32, a + 64)
    # A lamp on each side of the door
    for lx in (540, 740): w(f'<circle cx="{lx}" cy="352" r="36" fill="#ffd98a" opacity=".55" filter="url(#b8)"/>'); R(lx - 5, 322, 10, 16, STEEL2, 2.6, 2); E(lx, 352, 13, 16, '#fff0c2', 3)
    # The roof
    S('M60 268Q60 246 86 246H1194Q1220 246 1220 268V274H60Z', STEEL, 'M50 262H1230V280H50Z', STEEL2, 4); R(76, 252, 1128, 4, '#e0b04e')
    w('</g>')


def board():
    """The sign's dark board on the roof, with a row of bulbs."""
    for x in (150, 610): P(f'M{x} 196V240', 'none', 11); I((x, 198, 6), (x, 240, 6), c=STEEL2)
    S('M34 16H726Q750 16 750 40V180Q750 204 726 204H34Q10 204 10 180V40Q10 16 34 16Z', '#3b1f3f', 'M0 160H760V210H0Z', '#2f1833', 5)
    w(f'<rect x="21" y="27" width="718" height="166" rx="16" fill="none" stroke="#e0b04e" stroke-width="3"/>')
    for x in range(44, 730, 32):
        for y in (27, 193): w(f'<circle cx="{x}" cy="{y}" r="9" fill="#ffd98a" opacity=".5" filter="url(#b4)"/>'); E(x, y, 4.5, 4.5, '#fff0c2', 1.8)


def sign(glow):
    """Neon tubes: the name, and a roller skate with a cherry on top."""
    def tube(d, col):
        for c, sw, o, extra in ([(col, 8, .75, 'filter="url(#b8)"')] if glow else [(col, 6, 1, ''), ('#fff3ee', 2.2, 1, '')]): w(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{sw}" opacity="{o}" {extra}/>')
    blue, pink = '#58c7f0', '#ff6d80'
    tube('M70 66L128 62L131 104Q142 116 168 120Q184 124 184 142H72Q66 104 70 66Z', blue); tube('M132 84L118 87M134 100L120 102', blue)
    tube('M64 151H190', pink)
    for x in (86, 166): tube(f'M{x + 12} 167A12 12 0 1 1 {x - 12} 167A12 12 0 1 1 {x + 12} 167', pink)
    tube('M110 46A11 11 0 1 1 88 46A11 11 0 1 1 110 46M100 35Q104 24 116 22', pink)
    for c, sw, o, extra in ([(pink, 7, .7, 'filter="url(#b8)"')] if glow else [(pink, 7.5, 1, ''), ('#fff3ee', 2.6, 1, '')]):
        w(f'<text x="462" y="144" text-anchor="middle" font-family="Brush Script MT,Segoe Script,cursive" font-size="118" fill="none" stroke="{c}" stroke-width="{sw}" opacity="{o}" {extra}>Roller Bakes</text>')
    tube('M232 172Q470 156 716 170', blue)
