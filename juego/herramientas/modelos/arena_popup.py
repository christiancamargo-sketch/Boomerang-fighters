"""Piezas del Pop-up Store: playera colgada, playera de canto, torso, cortina de probador, bolsa, caja registradora."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
OUT = os.path.join(os.path.dirname(__file__), '../../recursos/modelos')
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
pinta = lambda m, mask, col, ro=None: (m.color.__setitem__(mask, srgb(col)), m.rough.__setitem__(mask, ro) if ro is not None else None)

smax = lambda a, b, k: -smin(-a, -b, k)

def poly2(P, pts):
    """Distancia con signo a un polígono en XY."""
    p = P[:, :2]; pts = np.asarray(pts, float); n = len(pts); d = np.full(len(p), 1e9); s = np.ones(len(p))
    for i in range(n):
        a = pts[i]; b = pts[(i + 1) % n]; e = b - a; w = p - a; t = np.clip((w @ e) / (e @ e), 0, 1); q = w - t[:, None] * e; d = np.minimum(d, (q * q).sum(1))
        c1 = p[:, 1] >= a[1]; c2 = p[:, 1] < b[1]; c3 = e[0] * w[:, 1] > e[1] * w[:, 0]; f = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3); s = np.where(f, -s, s)
    return s * np.sqrt(d)

# molde: cuello en el origen, 1.0 de manga a manga, 0.92 de largo
CUERPO = [(-.115, -.012), (.115, -.012), (.345, -.085), (.340, -.905), (-.340, -.905), (-.345, -.085)]
MANGA = [(.300, -.066), (.372, -.108), (.500, -.352), (.352, -.432), (.300, -.300)]
def playera(P):
    Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); cu = poly2(P, CUERPO) - .010; ma = poly2(Q, MANGA) - .012; s = smin(cu, ma, .030)
    hondo = .040 + .055 * sm(-.030, .034, P[:, 2]); el = np.hypot(P[:, 0] / .112, (P[:, 1] - .004) / hondo) - 1; cue = el * np.minimum(.112, hondo); s = smax(s, -cue, .010)
    d = np.clip(-s, 0, 1); y = P[:, 1]; inf = .050 * (1 - np.exp(-d / .060)) + .008 + .020 * np.exp(-((P[:, 0]) / .2) ** 2) * sm(-.05, -.25, y)
    inf = inf + .007 * (1 - sm(.018, .026, np.abs(cue - .016)))  # cuello de cardigán
    pl = .020 * np.sin(P[:, 0] * 21 + 1.2) * sm(-.35, -.9, y) + .014 * np.sin((P[:, 0] + y * .8) * 17) * sm(-.6, -.2, y) * sm(.10, .3, np.abs(P[:, 0]))
    return np.maximum(s, np.abs(P[:, 2] - pl) - inf) * .8

def main():
    M = {}
    M['playera'] = sculpt(playera, (-.56, -.98, -.13), (.56, .06, .15), step=.0135, tris=1900, color='#ffffff', rough=.9)
    # versión ligera para el montón del rack
    M['playera_lod'] = sculpt(playera, (-.56, -.98, -.13), (.56, .06, .15), step=.020, tris=720, color='#ffffff', rough=.9)
    # ── cortina recta de probador 1.5 × 2.3
    def tela(u, v): y = 2.3 * (1 - v); f = np.sin(u * 2 * np.pi * 7 + .5 * np.sin(y * 1.1)) * (.045 + .035 * v); return np.stack([(u - .5) * 1.5 + .02 * np.sin(u * 40 + y), y, f + .02 * np.sin(u * 17 + y * 1.3)], 1)
    k = grid_surface(tela, 70, 8, color='#ffffff', rough=.8); k.uv[:] = 0
    if k.n[:, 2].mean() < 0: k.n = -k.n; k.f = k.f[:, ::-1]
    u = np.linspace(0, 1, 71).repeat(9); k.color *= (.40 + .60 * sm(-.9, .8, np.sin(u * 2 * np.pi * 7 + .5 * np.sin(k.v[:, 1] * 1.1))))[:, None]; M['cortina'] = k
    # ── bolsa de papel con asas 0.62 × 0.78 × .26
    bf = lambda P: np.maximum(rbox((0, .37, 0), (.31, .37, .13), .018)(P), -rbox((0, .50, 0), (.285, .34, .105), .01)(P)); b = sculpt(bf, (-.36, -.02, -.18), (.36, .80, .18), step=.022, tris=420, color='#ffffff', rough=.6)
    asas = [sculpt(polycapsule([(-.13, .70, z), (-.12, .90, z), (0, .97, z), (.12, .90, z), (.13, .70, z)], [.013] * 5), (-.17, .66, z - .04), (.17, 1.01, z + .04), step=.013, tris=180, color='#17171a', rough=.7) for z in (-.12, .12)]
    M['bolsa'] = b; M['bolsa/asas'] = merge(*asas)
    # ── playeras dobladas (una pieza 0.52 × 0.085 × 0.60 con cuello)
    df = lambda P: np.minimum(smin(rbox((0, .026, 0), (.26, .026, .30), .024)(P), rbox((0, .060, -.01), (.25, .024, .285), .022)(P), .004), torus((0, .083, .20), .085, .014)(P)); M['doblada'] = sculpt(df, (-.3, -.02, -.34), (.3, .13, .34), step=.017, tris=420, color='#ffffff', rough=.9)
    pack(os.path.join(OUT, 'arena_popup'), M, {})
if __name__ == '__main__': main()
