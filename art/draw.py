"""Draws the game's pictures and packs them into src/art. Needs Python, Pillow and Microsoft Edge.

    python art/draw.py
"""
import json, os, random, subprocess, sys, tempfile
sys.dont_write_bytecode = True
from PIL import Image
import ink
from ink import *
from guests import COATS, HEADS, guest, legs
from owner import arm, owner, tray
from room import city, front_door, lamp, light, neon, room
from street import board, sign, street
from things import bin_, bitten, booth, cake, case, crumb, door, heart, hearts, oven, plate, puff, sound, star, table, ticket, tin, treat, tub

random.seed(4)
EDGE = os.environ.get('EDGE', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'art')

def scaled(k, x, y, draw, *args, lines=1):
    """Draws in big-drawing coordinates, where x, y is the picture's top left corner."""
    def run():
        ink.bold = lines; w(f'<g transform="scale({k}) translate({-x} {-y})">'); draw(*args); w('</g>'); ink.bold = 1
    return run

GLOW = [('#ff5d73', 9, 'filter="url(#b4)"', .9)]
TUBES = [('#ff6d80', 4.4, '', 1), ('#ffe9e6', 1.7, '', 1)]
G, O = .35, .23
# name: width, height, how to draw it, and how uneven the hand is
sprites = {
    'city': (1280, 720, city, 0), 'room': (1280, 720, room, 2), 'lamp': (120, 60, lamp, 2), 'light': (220, 220, light, 0),
    'neon-glow': (200, 70, lambda: neon('Open late', 44, GLOW, True), 0), 'neon': (200, 70, lambda: neon('Open late', 44, TUBES, True), 1),
    'street': (1280, 484, street, 2), 'board': (760, 244, board, 2), 'title-glow': (760, 210, lambda: sign(True), 0), 'title': (760, 210, lambda: sign(False), 1),
    'table': (210, 110, scaled(G, 57, 562, table, lines=1.5), 2), 'ticket': (112, 116, ticket, 2), 'plate': (84, 32, plate, 1),
    'bin': (72, 74, bin_, 1), 'treat': (72, 74, treat, 1), 'case': (90, 76, case, 1), 'star-full': (40, 40, lambda: star(True), 1), 'star-empty': (40, 40, lambda: star(False), 1),
    'door': (140, 132, front_door, 1), 'puff': (48, 48, puff, 1), 'heart': (30, 28, heart, 0), 'crumb': (10, 10, crumb, 0),
    'sound-on': (48, 46, lambda: sound(True), 1), 'sound-off': (48, 46, lambda: sound(False), 1),
    'owner-arm': (215, 215, scaled(O, 330, -40, arm, lines=1.9), 2), 'owner-tray': (215, 215, scaled(O, 330, -40, tray, lines=1.9), 2),
}
for col in COATS:
    sprites[f'booth-{col}'] = (216, 112, scaled(G, 48, 360, booth, col, lines=1.5), 2)
    sprites[f'tub-{col}'] = (130, 92, lambda c=col: tub(c), 1)
    for kind in HEADS:
        for step in range(3): sprites[f'legs-{kind}-{col}-{step}'] = (88, 60, scaled(.23, 130, 112 + 84 / .23, legs, kind, col, step, lines=1.9), 1.5)
        for mood in ('happy', 'bored', 'angry'):
            sprites[f'{kind}-{col}-{mood}'] = (150, 200, scaled(G, 104, 108, guest, kind, col, mood, True, lines=1.45), 2)
            sprites[f'{kind}-{col}-{mood}-queue'] = (88, 144, scaled(.23, 130, 112, guest, kind, col, mood, False, lines=1.9), 1.5)
for name, glide, fast in (('stand', 0, 0), ('glide', 1, 0), ('stand-fast', 0, 1), ('glide-fast', 1, 1)):
    sprites[f'owner-{name}'] = (215, 215, scaled(O, 330, -40, owner, glide, fast, lines=1.9), 2)
for shape in ('round', 'square'):
    sprites[f'tin-{shape}'] = (100, 82, lambda s=shape: tin(s), 1)
    for frosting in (None, 'pink', 'blue'): sprites[f'cake-{shape}-{frosting or "plain"}'] = (60, 60, lambda s=shape, f=frosting: cake(s, f), 1)
    for frosting in ('pink', 'blue'):
        for bites in (1, 2): sprites[f'cake-{shape}-{frosting}-{bites}'] = (60, 60, lambda s=shape, f=frosting, b=bites: bitten(s, f, b), 1)
for size, tall in (('tall', True), ('short', False)):
    for lit in (False, True): sprites[f'oven-{size}{"-lit" if lit else ""}'] = (120, 190 if tall else 94, lambda t=tall, l=lit: oven(t, l), 1)
    sprites[f'oven-{size}-door'] = (120, 144 if tall else 76, lambda t=tall: door(t), 1)
for full in range(6): sprites[f'hearts-{full}'] = (108, 22, lambda f=full: hearts(f), 0)

blurs = ''.join(f'<filter id="b{n}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="{n}"/></filter>' for n in (4, 8, 30))
defs.append(blurs + '''<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14204a"/><stop offset="1" stop-color="#41609a"/></linearGradient>
<linearGradient id="wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a35"/><stop offset=".45" stop-color="#b0763d"/><stop offset="1" stop-color="#7d4a33"/></linearGradient>
<linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffc86a" stop-opacity="0"/></linearGradient>''')

WIDTH, GAP = 2048, 4
frames, x, y, row = {}, 0, 0, 0
for name, (sw, sh, draw, wobble) in sorted(sprites.items(), key=lambda s: -s[1][1]):
    if x + sw > WIDTH: x, y, row = 0, y + row + GAP, 0
    frames[name] = {'frame': {'x': x, 'y': y, 'w': sw, 'h': sh}}
    cell = clip(f'M0 0H{sw}V{sh}H0Z')
    # The same uneven hand in every picture, so an arm still fits its body.
    w(f'<g transform="translate({x} {y})"><g {cell}><g {f"filter={chr(34)}url(#wob{wobble}){chr(34)}" if wobble else ""}>'); draw(); w('</g></g></g>')
    x += sw + GAP; row = max(row, sh)
for k in (1, 1.5, 2):
    defs.append(f'<filter id="wob{k}" filterUnits="userSpaceOnUse" x="-10" y="-10" width="1300" height="740"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="8"/><feDisplacementMap in="SourceGraphic" scale="{k * 2}"/></filter>')
height = y + row
assert height <= 4096, 'Older phones cannot show a taller sheet: start a second one'
os.makedirs(OUT, exist_ok=True)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    svg, png = os.path.join(tmp, 'sheet.html'), os.path.join(tmp, 'sheet.png')
    open(svg, 'w', encoding='utf-8').write(f'<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{height}" stroke-linejoin="round" stroke-linecap="round"><defs>{"".join(defs)}</defs>{"".join(out)}</svg>')
    # Drawn at twice the size and then shrunk, for smooth lines.
    subprocess.run([EDGE, '--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', '--default-background-color=00000000', f'--user-data-dir={tmp}/profile', f'--window-size={WIDTH},{height}', f'--screenshot={png}', 'file:///' + svg.replace('\\', '/')], check=True, timeout=60, stderr=subprocess.DEVNULL)
    big = Image.open(png).convert('RGBa')
    sheet = big.resize((WIDTH, height), Image.LANCZOS).convert('RGBA')
sheet.save(os.path.join(OUT, 'diner.webp'), quality=92, method=6)
# The app icon: the skate from the sign.
icon = Image.new('RGBA', (360, 360), '#3a1c3c')
left, top = frames['title']['frame']['x'] + 37, frames['title']['frame']['y'] + 10
icon.alpha_composite(big.crop((left * 2, top * 2, left * 2 + 360, top * 2 + 360)).convert('RGBA'))
icon.convert('RGB').save(os.path.join(OUT, '..', '..', 'public', 'icon.png'), optimize=True)
json.dump({'frames': frames, 'meta': {'size': {'w': WIDTH, 'h': height}}}, open(os.path.join(OUT, 'diner.json'), 'w'), separators=(',', ':'))
print(WIDTH, height, os.path.getsize(os.path.join(OUT, 'diner.webp')), len(frames))
