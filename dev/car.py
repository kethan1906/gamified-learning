"""Builds the JEEVERSE coupe, an original design, and writes src/jeeverse/assets/car-high.glb and car-low.glb.

Usage: python3 dev/car.py   (needs: pip install numpy scipy manifold3d)

Axes: +z is forward, +y up, metres. The body is lofted from cross-sections along the car, then cut into glass,
paint and trim with solid operations. Every vertex keeps the normal of the smooth surface it came from.
"""
import json, struct, sys
from pathlib import Path
import numpy as np
from manifold3d import CrossSection, Manifold, Mesh
from scipy.interpolate import BSpline, PchipInterpolator

FRONT, REAR, WHEEL_R = 1.42, -1.34, 0.36
MATERIALS = {  # name: colour, roughness, metalness. Paint, glass and lamps are replaced by the game.
    'paint': ((0.02, 0.25, 0.6), 0.3, 0.3), 'glass': ((0.004, 0.005, 0.006), 0.05, 0.5), 'roof': ((0.006, 0.007, 0.008), 0.18, 0.3),
    'black': ((0.009, 0.01, 0.011), 0.55, 0.1), 'void': ((0.002, 0.002, 0.002), 1, 0), 'headlight': ((0.8, 0.9, 1), 0.3, 0),
    'brakelight': ((0.3, 0, 0), 0.3, 0), 'signal': ((0.3, 0.05, 0), 0.3, 0), 'chrome': ((0.5, 0.5, 0.52), 0.18, 1),
    'tyre': ((0.012, 0.012, 0.013), 0.85, 0), 'rim': ((0.03, 0.032, 0.036), 0.28, 0.85), 'rimEdge': ((0.42, 0.44, 0.47), 0.2, 1),
    'disc': ((0.25, 0.25, 0.26), 0.35, 1), 'caliper': ((0.55, 0.13, 0.01), 0.35, 0.2),
}
owner: dict[int, str] = {}   # original solid id -> material of its surface
curve = lambda *p: PchipInterpolator(*zip(*sorted(p)))
bump = lambda z, at, w: np.exp(-(np.abs((z - at) / w)) ** 2.6)


# ---------- solids that remember a material and smooth normals ----------
def solid(pos, tri, material, smooth=True, crease=0.6):
    pos, tri = np.asarray(pos, float), np.asarray(tri, np.uint32)
    a, b, c = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    face = np.cross(b - a, c - a)
    if (np.einsum('ij,ij->i', a, face)).sum() < 0: tri, face = tri[:, ::-1].copy(), -face
    n = np.zeros_like(pos)
    for k in range(3): np.add.at(n, tri[:, k], face)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    i = Manifold.reserve_ids(1)
    owner[i] = material
    m = Manifold(Mesh(np.hstack([pos, n]).astype(np.float32), np.ascontiguousarray(tri, np.uint32), run_original_id=np.array([i], np.uint32), run_index=np.array([0, tri.size], np.uint32)))
    assert m.num_tri() > 0, (material, m.status())
    return m


def tag(m, material):
    """Flat-shaded solid: no stored normals, so the writer uses face normals."""
    m = m.as_original()
    owner[m.original_id()] = material
    return m


def loft(rows, material):
    """rows: stations x points x 3, each a closed ring. The ends are closed with a fan."""
    s, n = rows.shape[:2]
    pos = np.vstack([rows.reshape(-1, 3), rows[0].mean(0), rows[-1].mean(0)])
    i, j = np.meshgrid(np.arange(s - 1), np.arange(n), indexing='ij')
    a, b, c, d = i * n + j, i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n
    tri = [np.stack([a, b, d], -1).reshape(-1, 3), np.stack([a, d, c], -1).reshape(-1, 3)]
    k = np.arange(n)
    tri += [np.stack([(k + 1) % n, k, np.full(n, s * n)], -1), np.stack([(s - 1) * n + k, (s - 1) * n + (k + 1) % n, np.full(n, s * n + 1)], -1)]
    return solid(pos, np.vstack(tri), material)


def ring(controls, samples):
    """Smooth half-sections from control points (stations x k x 2), mirrored into full rings."""
    k = controls.shape[1]
    knots = np.r_[[0] * 3, np.linspace(0, 1, k - 2), [1] * 3]
    basis = BSpline.design_matrix(np.linspace(0, 1, samples) * (1 - 1e-9), knots, 3).toarray()
    half = np.einsum('uk,skc->suc', basis, controls)
    half[:, [0, -1], 0] = 0
    return np.concatenate([half, (half * [-1, 1])[:, -2:0:-1]], 1)


def prism(points, axis, lo, hi, material='void'):
    """An outline extruded along x (outline is z, y), y (outline is x, z) or z (outline is x, y)."""
    cs = points if isinstance(points, CrossSection) else CrossSection.non_zero([np.asarray(points, float)])
    m = cs.extrude(hi - lo).translate([0, 0, lo])
    turn = {'x': [[0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0]], 'y': [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]], 'z': [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]}[axis]
    return tag(m.transform(np.array(turn, float)), material)


outline = lambda pts: CrossSection.non_zero([np.asarray(pts, float)])
rounded = lambda pts, r: outline(pts).offset(-r).offset(r) if r else outline(pts)
both = lambda m: m + m.mirror([1, 0, 0])
flip = lambda pts: [(-x, y) for x, y in pts]
pair = lambda pts, r=0: rounded(pts, r) + rounded(flip(pts), r)


class Skin:
    """A closed shell whose surface is divided among materials. Cut walls are dropped, recess walls are kept."""
    def __init__(self, base): self.rest, self.bits = base, []

    def paint(self, region, material):
        inside, self.rest = self.rest.split(tag(region, 'cut'))
        self.bits.append((inside, material))

    def line(self, cs, axis, lo, hi, w=0.0035): self.paint(prism(cs.offset(w) - cs.offset(-w), axis, lo, hi), 'void')

    def carve(self, tool): self.rest = self.rest - tool


# ---------- the shape ----------
NOSE, TAIL = 2.2, -2.18
width = curve((NOSE, .865), (1.9, .905), (FRONT, .915), (.6, .885), (-.2, .885), (-.8, .915), (REAR, .93), (-1.85, .905), (TAIL, .86))
flare = lambda z: .045 * bump(z, FRONT, .52) + .062 * bump(z, REAR, .6)
under = curve((NOSE, .17), (1.8, .14), (0, .14), (-1.6, .16), (TAIL, .27))
shoulder = curve((NOSE, .665), (1.9, .715), (FRONT, .775), (.6, .815), (-.3, .85), (REAR, .895), (-1.9, .9), (TAIL, .9))
centre = curve((NOSE, .70), (1.9, .775), (FRONT, .85), (.8, .915), (.3, .935), (-1.2, .955), (-1.75, .965), (-2.02, .985), (TAIL, 1.0))


def body_shell(stations, samples):
    z = np.sort(np.r_[NOSE - .16 * np.linspace(0, 1, stations // 5) ** 2, np.linspace(2.02, -2.0, stations), TAIL + .16 * np.linspace(0, 1, stations // 5) ** 2])[::-1]
    w, f, lo, sh, top = width(z), flare(z), under(z), shoulder(z), centre(z)
    crown = .035 * bump(z, FRONT, .55) + .028 * bump(z, REAR, .6)
    waist = .028 * bump(z, .05, .75)
    P = lambda x, y: np.stack([x, y], -1)
    controls = np.stack([
        P(w * 0, lo), P(w * .5, lo), P(w * .9, lo), P(w * .985 + f * .55, lo + .025), P(w * .985 + f * .9 - waist * .2, lo + .17),
        P(w + f - waist, .50 + 0 * z), P(w + f * 1.05 - waist * .5, sh - .155), P(w * .992 + f * .9, sh - .045), P(w * .965 + f * .55, sh + .012),
        P(w * .86 + f * .2, sh + .04 + crown), P(w * .69, (sh + top) / 2 + .035 + crown * .35), P(w * .5, top + .012), P(w * .22, top), P(w * 0, top)], 1)
    rows = ring(controls, samples)
    # Round the two ends, then sweep the corners back in plan and lean the faces.
    d = np.minimum(NOSE - z, z - TAIL)
    e = np.clip(1 - d / .16, 0, 1)
    k = (1 - e ** 2.6) ** (1 / 2.6)
    mid = np.where(z > 0, .44, .62)
    # Rings that shrink across each end face, so that its reflections stay smooth.
    inner = np.linspace(.94, .06, 14 if stations > 60 else 5)
    m = len(inner)
    pick = np.r_[[0] * m, np.arange(len(z)), [len(z) - 1] * m]
    shrink = np.r_[inner[::-1], np.ones(len(z)), inner]
    rows, z, k, e, mid = rows[pick], z[pick], k[pick], e[pick], mid[pick]
    out = np.empty(rows.shape[:2] + (3,))
    for i in range(len(z)):
        x, y = rows[i, :, 0], rows[i, :, 1]
        grow = .74 + .26 * k[i] if e[i] < 1 else .74
        x2 = x * (.86 + .14 * k[i]) * shrink[i]; y2 = mid[i] + (y - mid[i]) * grow * shrink[i]
        a = np.abs(x2) / .9
        if z[i] > 0:
            t = np.clip((z[i] - .9) / (NOSE - .9), 0, 1) ** 1.6
            back = t * (.21 * a ** 3 + .10 * np.clip((y2 - .40) / .35, 0, 1) ** 1.6)
        else:
            t = np.clip((-z[i] - 1.2) / (-TAIL - 1.2), 0, 1) ** 1.6
            back = -t * (.17 * a ** 3 + .08 * np.clip((.62 - y2) / .4, 0, 1) - .05 * np.clip((y2 - .86) / .12, 0, 1))
        out[i] = np.stack([x2, y2, z[i] - back], -1)
    return out


roof = curve((.86, .86), (.70, .935), (.45, 1.075), (.2, 1.205), (-.02, 1.30), (-.22, 1.348), (-.45, 1.362), (-.75, 1.342), (-1.05, 1.27), (-1.35, 1.155), (-1.62, 1.03), (-1.82, .93), (-1.92, .87))
cabin = curve((.86, .70), (.5, .765), (0, .80), (-.6, .80), (-1.2, .765), (-1.7, .69), (-1.92, .64))
side = lambda z, y: cabin(z) - .40 * np.clip(y - .86, 0, 1) - .10 * np.clip(y - 1.1, 0, 1)
corner = lambda z: roof(z) - .045


def cabin_shell(stations, samples):
    z = np.linspace(.86, -1.92, stations)
    top, c = roof(z), corner(z)
    P = lambda x, y: np.stack([x, y], -1)
    sx = lambda y: side(z, y)
    base = 0 * z + .72
    h = lambda t: base + (c - base) * t
    controls = np.stack([P(z * 0, base), P(sx(base) * .6, base), P(sx(base), base), P(sx(base), base + .01), P(sx(h(.35)), h(.35)), P(sx(h(.7)), h(.7)), P(sx(h(.93)), h(.93)),
                         P(sx(c) - .012, c + .016), P(sx(c) - .06, c + .034), P(sx(c) * .72, top - .004), P(sx(c) * .35, top + .006), P(z * 0, top + .008)], 1)
    rows = ring(controls, samples)
    return np.concatenate([rows, np.broadcast_to(z[:, None, None], rows.shape[:2] + (1,))], -1)


def build(high):
    A, B, C, D = (118, 74, 84, 56) if high else (34, 30, 26, 24)
    shell = loft(body_shell(A, B), 'paint')
    top = loft(cabin_shell(C, D), 'paint')
    parts = []
    add = lambda m, material=None: parts.append((m, material))

    # ----- cabin -----
    cab = Skin(top - tag(shell, 'cut'))
    zz = np.linspace(.62, -1.58, 40)
    line = lambda z, drop: np.stack([z, corner(z) - drop], -1)
    sill = lambda z: np.interp(z, [-1.6, -1.2, .7], [.985, .955, .925])
    up = [p for p in line(zz, .035) if p[1] > sill(p[0]) + .004]
    window = CrossSection.non_zero([np.array(up + [(z, sill(z)) for z in np.linspace(up[-1][0], up[0][0], 12)])]).offset(-.02).offset(.02)
    pillar = outline([(-.40, .8), (-.46, 1.4), (-.53, 1.4), (-.47, .8)])
    for s in (1, -1):
        lo, hi = (.3, 1.1) if s > 0 else (-1.1, -.3)
        glass = window.offset(-.016) - pillar
        cab.paint(prism(glass, 'x', lo, hi), 'glass'); cab.paint(prism(window, 'x', lo, hi), 'roof')
    def span(z0, z1, inset, n=16):
        z = np.linspace(z0, z1, n); x = side(z, corner(z)) - inset
        return outline(np.r_[np.stack([x, z], -1), np.stack([-x, z], -1)[::-1]])
    cab.paint(prism(span(.80, -.06, .055), 'y', .8, 1.5), 'glass')
    cab.paint(prism(span(-1.02, -1.74, .075), 'y', .8, 1.5), 'glass')
    cab.paint(prism(span(-.06, -1.02, -.012), 'y', 1.2, 1.5), 'roof')
    cab.paint(prism(span(-1.02, -1.78, .055), 'y', .8, 1.5), 'roof')
    cab.paint(prism(span(.84, -.06, .035), 'y', .8, 1.5), 'roof')

    # ----- body -----
    skin = Skin(shell - tag(top, 'cut'))   # nothing is kept under the cabin
    seg = 72 if high else 28
    arch = lambda z, r: tag(Manifold.cylinder(1, r, quality=seg).rotate([0, 90, 0]).translate([.58, WHEEL_R + .005, z]), 'void')
    for z, r in ((FRONT, .405), (REAR, .41)):
        skin.carve(both(arch(z, r)))
    # Lower intake, corner ducts, one slim band that joins the lamps.
    intake = rounded([(-.46, .445), (.46, .445), (.60, .235), (-.60, .235)], .025)
    skin.carve(prism(intake, 'z', 1.86, 3))
    duct = pair([(.69, .47), (.745, .50), (.80, .27), (.68, .235)], .012)
    skin.carve(prism(duct, 'z', 1.74, 3))
    band = rounded([(-.80, .655), (-.5, .612), (.5, .612), (.80, .655), (.86, .70), (.55, .668), (-.55, .668), (-.86, .70)], .006)
    lamp = pair([(.50, .628), (.79, .666), (.835, .69), (.50, .652)], .003)
    skin.paint(prism(lamp, 'z', 1.2, 3), 'headlight')
    skin.paint(prism(band, 'z', 1.2, 3), 'roof')
    signal = pair([(.70, .50), (.742, .512), (.744, .522), (.70, .511)])
    skin.paint(prism(signal, 'z', 1.2, 3), 'signal')
    # Tail: a full-width light in a dark panel, then a diffuser.
    glow = rounded([(-.80, .80), (.80, .80), (.83, .832), (-.83, .832)], .008)
    glow = glow + pair([(.60, .745), (.785, .745), (.80, .80), (.62, .80)], .006)
    skin.paint(prism(glow, 'z', -3, -1.7), 'brakelight')
    skin.paint(prism(rounded([(-.84, .725), (.84, .725), (.88, .85), (-.88, .85)], .02), 'z', -3, -1.7), 'roof')
    skin.paint(prism([(-1.2, 0), (1.2, 0), (1.2, .37), (.72, .37), (.62, .44), (-.62, .44), (-.72, .37), (-1.2, .37)], 'z', -3, -1.80), 'black')
    skin.carve(prism(rounded([(-.24, .52), (.24, .52), (.22, .65), (-.22, .65)], .012), 'z', -3, -2.115))
    skin.paint(prism(outline([(-1.05, .97), (1.05, .97), (1.05, 1.2), (-1.05, 1.2)]), 'z', -3, -2.07), 'black')
    # Sills and splitter.
    skin.paint(prism([(-3, 0), (3, 0), (3, .205), (-3, .205)], 'x', -2, 2), 'black')
    skin.paint(prism([(-.86, .1), (.92, .1), (.92, .225), (-.86, .285)], 'x', -2, 2), 'black')
    if high:
        door = rounded([(.70, .30), (.735, .55), (.60, .95), (-.60, .97), (-.72, .72), (-.60, .36)], .09)
        for lo, hi in ((.6, 1.2), (-1.2, -.6)):
            skin.line(door, 'x', lo, hi)
            skin.paint(prism(rounded([(-.54, .735), (-.36, .728), (-.36, .75), (-.54, .757)], .008), 'x', lo, hi), 'roof')
            skin.paint(prism([(1.0, .60), (.80, .575), (.79, .555), (1.0, .555)], 'x', lo, hi), 'black')
        hood = rounded([(-.70, .74), (.70, .74), (.76, 1.2), (.68, 1.93), (-.68, 1.93), (-.76, 1.2)], .06)
        skin.line(hood, 'y', .6, 1.2)
        for s in (1, -1): skin.paint(prism(rounded([(s * .34, .98), (s * .50, 1.02), (s * .47, 1.30), (s * .39, 1.27)], .02), 'y', .7, 1.2), 'black')

    keep = lambda bits, rest: [(m, mat) for m, mat in bits] + [(rest, None)]
    for m, mat in keep(cab.bits, cab.rest) + keep(skin.bits, skin.rest): add(m, mat)

    # ----- pieces that stand on or in the shell -----
    box = lambda size, at, material, turn=(0, 0, 0): add(tag(Manifold.cube(size, center=True).rotate(list(turn)).translate(list(at)), material))
    for i in range(3): box([1.12 - .07 * i, .012, .03], [0, .29 + .05 * i, 1.965], 'black')
    if high:
        for x in (-.3, 0, .3): box([.014, .2, .03], [x, .34, 1.945], 'black')
    blade = [(x, 2.215 - .21 * (abs(x) / .9) ** 3) for x in np.linspace(-.80, .80, 25 if high else 9)]
    add(prism(blade + [(.78, 1.7), (-.78, 1.7)], 'y', .125, .150, 'roof'))
    for s in (1, -1):
        box([.02, .07, 1.7], [s * .905, .165, .04], 'roof', (0, 0, s * -20))
        for x in (.18, .42): box([.014, .10, .26], [s * x, .27, -1.99], 'roof')
        tube = Manifold.cylinder(.22, .052, quality=32 if high else 12) - Manifold.cylinder(.3, .043, quality=32 if high else 12).translate([0, 0, -.02])
        add(tag(tube.translate([s * .57, .315, -2.13]), 'chrome'))
        add(tag(Manifold.cylinder(.02, .045, quality=16).translate([s * .57, .315, -2.03]), 'void'))
        # Mirror: a pod on a thin arm.
        n, r = (24, 14) if high else (10, 6)
        th = np.linspace(0, np.pi, r + 2)[1:-1]; ph = np.linspace(0, 2 * np.pi, n, endpoint=False)
        se = lambda v, p: np.sign(v) * np.abs(v) ** p
        rows = np.stack([np.stack([.105 * np.full(n, se(np.cos(t), .8)), .058 * se(np.sin(t), .7) * se(np.sin(ph), .8), .075 * se(np.sin(t), .7) * se(np.cos(ph), .8) * np.where(np.cos(ph) > 0, 1.15, .6)], -1) for t in th])
        rows = rows * [s, 1, 1] + [s * .945, 1.0, .52]
        rows[..., 2] -= .22 * (np.abs(rows[..., 0]) - .85) * 1.0
        pod = Skin(loft(rows, 'paint'))
        pod.paint(prism([(-3, .9), (3, .9), (3, .972), (-3, .972)], 'x', -2, 2), 'roof')
        for m, mat in pod.bits + [(pod.rest, None)]: add(m, mat)
        box([.20, .018, .05], [s * .80, .955, .52], 'roof', (0, 0, s * 12))
    return {'body': parts, 'wheel': wheel(high), 'caliper': caliper(high)}


def lathe(profile, material, seg):
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    p = np.asarray(profile, float)   # closed profile of (axial x, radius)
    rows = np.stack([np.stack([p[:, 0], p[:, 1] * np.sin(t), p[:, 1] * np.cos(t)], -1) for t in a])
    n, k = rows.shape[:2]
    i, j = np.meshgrid(np.arange(n), np.arange(k), indexing='ij')
    q = lambda i, j: (i % n) * k + j % k
    tri = np.vstack([np.stack([q(i, j), q(i + 1, j), q(i + 1, j + 1)], -1).reshape(-1, 3), np.stack([q(i, j), q(i + 1, j + 1), q(i, j + 1)], -1).reshape(-1, 3)])
    return solid(rows.reshape(-1, 3), tri, material)


def soft(points, r=.006, n=3):
    """Round the corners of a closed profile."""
    p, out = np.asarray(points, float), []
    for i in range(len(p)):
        a, b, c = p[i - 1], p[i], p[(i + 1) % len(p)]
        u, v = b + (a - b) * min(.45, r / np.linalg.norm(a - b)), b + (c - b) * min(.45, r / np.linalg.norm(c - b))
        for t in np.linspace(0, 1, n): out.append((1 - t) ** 2 * u + 2 * t * (1 - t) * b + t * t * v)
    return out


def wheel(high):
    """Hub at the origin, +x faces outward. Ten slim spokes in five pairs."""
    seg, W, R, r = (64 if high else 20), .125, WHEEL_R, .262
    n = 4 if high else 2
    tyre = lathe(soft([(-W, r), (-W - .008, r + .05), (-W + .018, R), (W - .018, R), (W + .008, r + .05), (W, r)], .022, n), 'tyre', seg)
    barrel = lathe(soft([(-W, r - .012), (-W, r + .004), (W - .01, r + .004), (W - .01, r - .014), (0, r - .03)], .004, 2), 'rim', seg)
    edge = lathe(soft([(W - .014, r - .014), (W - .014, r + .006), (W + .004, r + .006), (W + .004, r - .010)], .004, 2), 'rimEdge', seg)
    disc = lathe(soft([(-.01, .07), (-.01, .195), (.014, .195), (.014, .07)], .003, 2), 'disc', seg)
    back = tag(Manifold.cylinder(.01, r - .02, quality=seg).rotate([0, 90, 0]).translate([-.06, 0, 0]), 'void')
    hub = lathe(soft([(.02, .001), (.02, .062), (.078, .056), (.088, .030), (.088, .001)], .006, n), 'rim', 24 if high else 10)
    spokes = []
    for i in range(5):
        for s in (-1, 1):
            a = [(.03, .040), (.03, .080), (W - .035, r - .004), (W - .002, r - .004), (.086, .040)]
            m = CrossSection.non_zero([np.array([(x, y) for x, y in a])]).extrude(.022).translate([0, 0, -.011])
            m = m.rotate([s * 9.5, 0, 0]).rotate([72 * i, 0, 0])
            spokes.append((tag(m, 'rim'), None))
    return [(m, None) for m in (tyre, barrel, edge, disc, back, hub)] + spokes


def caliper(high):
    seg = 48 if high else 20
    ring_ = Manifold.cylinder(.062, .222, quality=seg) - Manifold.cylinder(.2, .135, quality=seg).translate([0, 0, -.05])
    wedge = CrossSection.non_zero([np.array([(0, 0), (.4, -.27), (.4, .27)])]).extrude(.3).translate([0, 0, -.1])
    return [(tag((ring_ ^ wedge).rotate([0, 0, 200]).rotate([0, 90, 0]).translate([-.022, 0, 0]), 'caliper'), None)]


# ---------- writing ----------
def triangles(parts, tolerance):
    """Collect positions and normals by material. Walls made by a flush cut never show, so they are left out."""
    out: dict[str, list] = {}
    for m, material in parts:
        mesh = m.simplify(tolerance).to_mesh()
        v, t = np.asarray(mesh.vert_properties), np.asarray(mesh.tri_verts)
        ids, runs = list(mesh.run_original_id), list(mesh.run_index)
        for i, a, b in zip(ids, runs, runs[1:]):
            own = owner.get(i, 'void')
            f = t[a // 3:b // 3]
            if not len(f) or own == 'cut' or (material and own == 'void'): continue
            p = v[f][:, :, :3].astype(float)
            face = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); area = np.linalg.norm(face, axis=1)
            ok = area > 1e-9; p, f, face = p[ok], f[ok], face[ok] / area[ok, None]
            n = np.repeat(face[:, None], 3, 1)
            if v.shape[1] >= 6:
                s = v[f][:, :, 3:6].astype(float); L = np.linalg.norm(s, axis=2, keepdims=True)
                n = np.where((L > .3) & (np.einsum('ijk,ik->ij', s, face)[..., None] > .2 * L), s / np.maximum(L, 1e-9), n)
            out.setdefault(material or own, []).append((p.reshape(-1, 3), n.reshape(-1, 3)))
    return {k: tuple(np.vstack(x) for x in zip(*v)) for k, v in out.items()}


def write(path, model, tolerance):
    blob, views, acc, meshes, nodes, names = bytearray(), [], [], [], [], list(MATERIALS)
    def push(data, target, **kw):
        while len(blob) % 4: blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': data.nbytes, 'target': target, **({'byteStride': 8} if target == 34962 else {})})
        blob.extend(data.tobytes()); acc.append({'bufferView': len(views) - 1, **kw}); return len(acc) - 1
    total = 0
    for name, parts in model.items():
        groups = triangles(parts, tolerance)
        if '-v' in sys.argv: print(name, {k: len(p) // 3 for k, (p, _) in groups.items()})
        size = max(np.abs(p).max() for p, _ in groups.values())
        prims = []
        for mat, (p, n) in groups.items():
            q = np.hstack([np.round(p / size * 32767), np.round(n * 1023) * 32]).astype(np.int16)
            u, idx = np.unique(q, axis=0, return_inverse=True); idx = idx.reshape(-1, 3)
            idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])]
            total += len(idx)
            pad = np.zeros((len(u), 1), np.int16)
            pos = push(np.hstack([u[:, :3], pad]), 34962, componentType=5122, normalized=True, count=len(u), type='VEC3', min=(u[:, :3].min(0)).tolist(), max=(u[:, :3].max(0)).tolist())
            nor = push(np.hstack([u[:, 3:], pad]), 34962, componentType=5122, normalized=True, count=len(u), type='VEC3')
            small = len(u) < 65536
            ind = push(idx.astype(np.uint16 if small else np.uint32).ravel(), 34963, componentType=5123 if small else 5125, count=idx.size, type='SCALAR')
            prims.append({'attributes': {'POSITION': pos, 'NORMAL': nor}, 'indices': ind, 'material': names.index(mat)})
        meshes.append({'name': name, 'primitives': prims})
        nodes.append({'name': name, 'mesh': len(meshes) - 1, 'scale': [float(size)] * 3})
    while len(blob) % 4: blob.append(0)
    doc = {'asset': {'version': '2.0', 'generator': 'JEEVERSE dev/car.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
           'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
           'materials': [{'name': k, 'pbrMetallicRoughness': {'baseColorFactor': [*c, 1], 'roughnessFactor': r, 'metallicFactor': m}} for k, (c, r, m) in MATERIALS.items()]}
    text = json.dumps(doc, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    data = struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(blob)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob)
    Path(path).write_bytes(data)
    print(path, f'{len(data) // 1024} KB', total, 'triangles')


if __name__ == '__main__':
    out = Path(__file__).resolve().parent.parent / 'src/jeeverse/assets'
    for name, high in (('car-high', True), ('car-low', False)): write(out / f'{name}.glb', build(high), 0.0003 if high else 0.002)
