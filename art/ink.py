"""Ink-style drawing tools: every function adds SVG to `out`."""
import math

INK = '#2a1626'
out, defs, clips = [], [], [0]
# Small pictures need bolder lines than the drawing they come from.
bold = 1


def w(s): out.append(s)
def bold_now(): return bold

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
