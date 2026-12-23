"""Piezas de La Azotea: nubes gordas, cochecitos, nopal, maguey, paloma y gato de tinaco."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
OUT = os.path.join(os.path.dirname(__file__), '../../recursos/modelos')
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
pinta = lambda m, mask, col, ro=None: (m.color.__setitem__(mask, srgb(col)), m.rough.__setitem__(mask, ro) if ro is not None else None)

def nube(bolas, k=.16):
    f0 = sunion(k, *[sphere((x, y, z), r) for x, y, z, r in bolas]); piso = lambda P: -(P[:, 1] + .30)
    f = lambda P: -smin(-f0(P), -piso(P), .22)
    b = np.array(bolas); lo = (b[:, :3] - b[:, 3:]).min(0) - .1; hi = (b[:, :3] + b[:, 3:]).max(0) + .1; lo[1] = -.40
    m = sculpt(f, lo, hi, step=.055, tris=760, rough=.95); t = np.clip(m.n[:, 1] * .5 + .5, 0, 1) * .65 + .35 * sm(-.3, .9, m.v[:, 1])
    m.color = srgb('#a9cdf0')[None] * (1 - t[:, None]) + srgb('#ffffff')[None] * t[:, None]; return m

def main():
    M = {}
    M['nube/a'] = nube([(-1.5, .05, 0, .55), (-.75, .35, .1, .75), (.25, .62, -.05, .95), (1.15, .28, .1, .70), (1.85, .02, 0, .48), (-.1, .1, .55, .62), (.8, .0, .5, .5)])
    M['nube/b'] = nube([(-1.1, .0, 0, .50), (-.35, .38, 0, .72), (.55, .22, .1, .66), (1.2, -.02, 0, .44), (.1, .0, .45, .5)])
    M['nube/c'] = nube([(-2.3, -.02, 0, .50), (-1.5, .30, .05, .72), (-.6, .72, 0, .98), (.5, .50, .1, .90), (1.4, .66, -.1, .82), (2.2, .15, 0, .62), (2.9, -.05, 0, .42), (-.2, .05, .7, .62), (1.0, .0, .6, .55)])
    # ── coche de juguete: 0.86 × 0.66 × 1.7, frente a +Z
    carr = sunion(.05, rbox((0, .27, 0), (.40, .15, .82), .11), superell((0, .46, -.06), (.335, .22, .50), 3.2))
    def coche(P):
        d = carr(P)
        for x in (-.40, .40):
            for z in (-.50, .50): d = -smin(-d, np.hypot(np.hypot(P[:, 1] - .16, P[:, 2] - z) - 0, 0) - .185 + 0 * x, .015) if False else np.maximum(d, -np.maximum(np.hypot(P[:, 1] - .15, P[:, 2] - z) - .185, .27 - np.abs(P[:, 0])))
        return d
    c = sculpt(coche, (-.5, .02, -.95), (.5, .75, .95), step=.030, tris=820, color='#ffffff', rough=.25); y, z, x = c.v[:, 1], c.v[:, 2], c.v[:, 0]
    vid = (y > .435) & (y < .635) & (c.n[:, 1] < .72); pinta(c, vid, '#1d2a3c', .1); pinta(c, (np.abs(z) > .74) & (y < .23), '#d9dce3', .3); pinta(c, (z > .76) & (np.abs(np.abs(x) - .27) < .08) & (y > .25) & (y < .36), '#fff6c8', .2); pinta(c, (z < -.76) & (np.abs(np.abs(x) - .28) < .07) & (y > .25) & (y < .36), '#e0202c', .2)
    ll = [sculpt(rcyl((s * .345, .15, zz), .15, .065, .03, axis=0), (s * .345 - .1, -.02, zz - .18), (s * .345 + .1, .32, zz + .18), step=.03, tris=90, color='#1a1b20', rough=.8) for s in (-1, 1) for zz in (-.50, .50)]
    M['coche'] = merge(c, *ll)
    mb = sculpt(rbox((0, .56, 0), (.44, .44, 1.12), .10), (-.5, .05, -1.2), (.5, 1.05, 1.2), step=.05, tris=300, color='#ffffff', rough=.3)
    ven = [sculpt(rbox((s * .425, .70, zz), (.03, .13, .17), .02), (s * .425 - .05, .52, zz - .22), (s * .425 + .05, .88, zz + .22), step=.03, tris=50, color='#1d2a3c', rough=.1) for s in (-1, 1) for zz in (-.80, -.36, .08, .52)] + [sculpt(rbox((0, .70, 1.105), (.36, .15, .03), .02), (-.42, .5, 1.05), (.42, .9, 1.16), step=.035, tris=50, color='#1d2a3c', rough=.1), sculpt(rbox((0, 1.01, -.2), (.22, .04, .30), .02), (-.3, .95, -.6), (.3, 1.08, .2), step=.035, tris=50, color='#e9e4da', rough=.6)]; mb = merge(mb, *ven)
    M['micro'] = merge(mb, *[sculpt(rcyl((s * .37, .16, zz), .16, .07, .03, axis=0), (s * .37 - .1, -.02, zz - .2), (s * .37 + .1, .34, zz + .2), step=.032, tris=80, color='#1a1b20', rough=.8) for s in (-1, 1) for zz in (-.68, .68)])
    # ── nopal
    def penca(p, r, w, h, g=.075):
        R = rot(*r); p = np.array(p, float); e = ellipsoid((0, h * .5, 0), (w, h * .54, g)); return lambda P: e((P - p) @ R)
    ps = [((0, 0, 0), (0, .2, 0), .20, .46), ((-.10, .33, .02), (0, .5, .55), .155, .36), ((.12, .34, 0), (.1, -.3, -.55), .16, .38), ((.02, .40, -.02), (-.1, .1, .02), .15, .36), ((-.24, .55, .05), (.1, .3, .9), .11, .24), ((.30, .58, .02), (0, -.5, -.35), .115, .26)]
    nf = sunion(.02, *[penca(*q) for q in ps]); n = sculpt(nf, (-.65, -.05, -.4), (.65, 1.0, .4), step=.022, tris=1300, color='#4fa35a', rough=.55).ao(nf, .8); t = sm(.0, .8, n.v[:, 1]); n.color *= (.72 + .42 * t)[:, None]
    tun = []
    for q in ps[1:]:
        R = rot(*q[1]); pt = np.array(q[0]) + R @ np.array([0, q[3] * 1.0, 0]); tun.append(sculpt(ellipsoid(pt, (.042, .062, .042)), pt - .09, pt + .09, step=.022, tris=70, color='#e8306a', rough=.4)); o = pt + R @ np.array([q[2] * .62, -q[3] * .18, 0]); tun.append(sculpt(ellipsoid(o, (.036, .050, .036)), o - .08, o + .08, step=.02, tris=60, color='#ffb02e', rough=.4))
    M['nopal'] = merge(n, *tun)
    # ── maguey
    hs = []; r = np.random.default_rng(4)
    for i in range(17):
        a = i * 2.39996; inc = .28 + (i / 17) * .95; L = .62 + .10 * r.random(); d = np.array([np.cos(a) * np.sin(inc), np.cos(inc), np.sin(a) * np.sin(inc)]); m = d * L * .55 + np.array([0, .04, 0]); fin = d * L + np.array([0, .10 * inc, 0]); hs.append(polycapsule([(0, .05, 0), m, fin], [.062, .060, .008]))
    mg = sunion(.02, *hs); g = sculpt(mg, (-.75, -.05, -.75), (.75, .85, .75), step=.026, tris=1700, color='#5fae9a', rough=.5).ao(mg, 1.1); rr = np.linalg.norm(g.v - [0, .05, 0], axis=1); g.color *= (.60 + .55 * sm(.05, .55, rr))[:, None]; pinta(g, rr > .655, '#7a3b2a')
    M['maguey'] = g
    # ── paloma (0.36 de largo), frente a +Z
    pf = sunion(.035, ellipsoid((0, .15, 0), (.085, .085, .135)), sphere((0, .255, .095), .055), capsule((0, .19, .06), (0, .24, .09), .05, .045), ellipsoid((0, .15, -.17), (.05, .022, .10)))
    p = sculpt(pf, (-.12, .03, -.30), (.12, .34, .19), step=.014, tris=460, color='#8d97ab', rough=.7); y, z = p.v[:, 1], p.v[:, 2]; pinta(p, (y > .185) & (y < .235) & (z > .02), '#3fa58a'); pinta(p, y > .235, '#5f6b84'); pinta(p, z < -.19, '#4a5266')
    pk = sculpt(capsule((0, .25, .14), (0, .243, .185), .016, .006), (-.03, .22, .12), (.03, .28, .2), step=.008, tris=40, color='#f0a53c'); ojos = [sculpt(sphere((s * .046, .268, .118), .012), (s * .046 - .02, .25, .1), (s * .046 + .02, .29, .14), step=.008, tris=30, color='#ff7a2a') for s in (-1, 1)]; pat = [sculpt(capsule((s * .03, .0, .01), (s * .03, .09, 0), .009), (s * .03 - .02, -.02, -.02), (s * .03 + .02, .11, .03), step=.009, tris=36, color='#e2705a') for s in (-1, 1)]
    M['paloma'] = merge(p, pk, *ojos, *pat)
    # ── gato calicó echado como pan, frente a +Z
    cu = sunion(.06, ellipsoid((0, .135, -.02), (.155, .135, .25)), ellipsoid((0, .10, .20), (.115, .075, .09)), polycapsule([(.10, .05, -.24), (.21, .045, -.12), (.20, .045, .06), (.12, .045, .17)], [.045, .042, .036, .026])); ca = sunion(.025, ellipsoid((0, .285, .215), (.118, .098, .100)), ellipsoid((0, .262, .295), (.055, .040, .035)))
    or_ = union(*[capsule((s * .068, .355, .20), (s * .088, .425, .195), .036, .006) for s in (-1, 1)]); gf = sunion(.03, cu, sunion(.012, ca, or_))
    gt = sculpt(gf, (-.24, -.02, -.34), (.28, .46, .36), step=.0165, tris=1100, color='#fbf3e6', rough=.8).ao(gf, .8); x, y, z = gt.v.T
    m1 = (np.hypot(x - .06, (z + .10) * .8) < .14) & (y > .10) | (np.hypot(x + .08, z - .20) < .085) & (y > .30); m2 = (np.hypot(x + .09, z + .16) < .10) & (y > .10) | (x > .13) & (y < .11); pinta(gt, m1, '#ef9238'); pinta(gt, m2, '#33302f')
    ex = [sculpt(ellipsoid((s * .048, .292, .309), (.020, .006, .008)), (s * .048 - .03, .27, .29), (s * .048 + .03, .31, .33), step=.008, tris=24, color='#2a2422', rough=.4) for s in (-1, 1)] + [sculpt(ellipsoid((0, .276, .330), (.012, .009, .008)), (-.03, .25, .31), (.03, .30, .35), step=.008, tris=24, color='#e8788a', rough=.4)]
    M['gato'] = merge(gt, *ex)
    pack(os.path.join(OUT, 'arena_azotea'), M, {})
if __name__ == '__main__': main()
