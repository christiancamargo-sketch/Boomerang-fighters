"""Piezas del Museo INKCAP: marcos tallados, columna estriada, cortinaje, cojín capitoné, fósil del Gorrasaurio."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
OUT = os.path.join(os.path.dirname(__file__), '../../recursos/modelos')
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
ORO = '#e2a93b'

def rect2(P, a, b):
    """Distancia con signo al rectángulo a×b (medias medidas) en el plano XY."""
    qx = np.abs(P[:, 0]) - a; qy = np.abs(P[:, 1]) - b
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0)

def marco(a, b, g=.27):
    """Marco barroco: a, b = medias medidas de la ventana; g = ancho de la moldura. Frente en +Z."""
    def f(P):
        u = rect2(P, a, b)                                  # 0 en la orilla de la ventana, g en la orilla de afuera
        qx = np.abs(P[:, 0]) - a; qy = np.abs(P[:, 1]) - b
        s = np.where(qx > qy, P[:, 1], P[:, 0])            # avance a lo largo del lado
        z = P[:, 2]
        base = np.maximum(np.maximum(-u, u - g), np.maximum(-z, z - .065)) - .004
        ext = np.hypot(u - g + .055, z - .085) - .066 - .010 * np.cos(s * 2 * np.pi / .17)   # cordón de afuera, gallonado
        med = np.hypot(u - g * .47, (z - .05) * 1.25) - .044
        inn = np.hypot(u - .030, z - .062) - .030
        d = smin(np.minimum(base, np.minimum(med, inn)), ext, .02)
        # esquinas: hojas en abanico
        Q = np.stack([np.abs(P[:, 0]) - (a + g * .62), np.abs(P[:, 1]) - (b + g * .62), z - .085], 1)
        d = smin(d, ellipsoid((0, 0, 0), (.115, .115, .085))(Q), .03)
        for an, L in ((0.0, .30), (.42, .25), (np.pi / 2, .30), (np.pi / 2 - .42, .25)):
            e = np.array([-np.cos(an), -np.sin(an), 0]);
            d = smin(d, capsule(e * .05, e * L + [0, 0, -.02], .058, .026)(Q), .018)
        d = smin(d, -(-sphere((0, 0, .062), .050)(Q)), .006)
        # medallón al centro de cada lado
        for (mx, my) in ((a + g * .62, 0), (0, b + g * .62)):
            q = np.stack([np.abs(P[:, 0]) - mx if mx else P[:, 0], np.abs(P[:, 1]) - my if my else P[:, 1], z - .09], 1)
            d = smin(d, ellipsoid((0, 0, 0), (.085, .16, .07) if mx else (.16, .085, .07))(q), .025)
            t = q[:, 1] if mx else q[:, 0]; n = q[:, 0] if mx else q[:, 1]
            for k in (-1, 1):
                d = smin(d, capsule((0, k * .16, 0) if mx else (k * .16, 0, 0), (0, k * .34, -.03) if mx else (k * .34, 0, -.03), .045, .018)(q), .02)
        return np.maximum(d, -z)
    o = .02; W = a + g + .05; H = b + g + .05
    m = sculpt(f, (-W, -H, -.02), (W, H, .22), step=.017, tris=4300, color=ORO, rough=.30)
    # pátina: oscurece lo hondo
    u = rect2(m.v, a, b); m.color *= (1 - .45 * sm(.10, .03, m.v[:, 2]))[:, None]
    # los triángulos del respaldo no se ven
    keep = ~((m.v[m.f][:, :, 2].max(1) < .004)); m.f = m.f[keep]; used = np.unique(m.f); r = -np.ones(len(m.v), int); r[used] = np.arange(len(used))
    return Mesh(m.v[used], r[m.f], m.n[used], m.color[used], m.rough[used])

def main():
    M = {}
    M['marco/retrato'] = marco(.76, 1.02); M['marco/cuadro'] = marco(1.04, 1.02); M['marco/paisaje'] = marco(1.22, .80, .24)
    # ── columna estriada (alto 3.1): fuste en malla regular para que las estrías salgan limpias; basa y capitel esculpidos
    YS = np.array([.34, .50, .56, .75, 1.4, 2.0, 2.40, 2.48, 2.66])
    def fuste(u, v):
        y = np.interp(v * (len(YS) - 1), np.arange(len(YS)), YS); a = u * 2 * np.pi; n = 14
        est = (1 - np.abs(np.cos(a * n / 2)) ** 5) * sm(.50, .58, y) * (1 - sm(2.40, 2.48, y)); r = .30 - .035 * sm(.4, 2.6, y) - .034 * est
        return np.stack([r * np.cos(a), y, r * np.sin(a)], 1)
    f = grid_surface(fuste, 112, len(YS) - 1, color='#ffffff', rough=.34, closed_u=True); f.uv[:] = 0
    if ((f.n * (f.v * [1, 0, 1])).sum(1)).mean() < 0: f.n = -f.n; f.f = f.f[:, ::-1]
    a = f.v; rr = np.hypot(a[:, 0], a[:, 2]); f.color *= (.62 + .38 * sm(.232, .275, rr + .035 * sm(.4, 2.6, a[:, 1])))[:, None]
    basa = union(lambda P: np.hypot(np.hypot(P[:, 0], P[:, 2]) - .285, P[:, 1] - .37) - .045, lambda P: np.hypot(np.hypot(P[:, 0], P[:, 2]) - .335, P[:, 1] - .27) - .068, rcyl((0, .28, 0), .33, .09, .02))
    col1 = sculpt(basa, (-.45, .15, -.45), (.45, .45, .45), step=.020, tris=700, color=ORO, rough=.3)
    def capi(P):
        y = P[:, 1]; r = np.hypot(P[:, 0], P[:, 2]); a = np.arctan2(P[:, 2], P[:, 0])
        d = np.maximum(r - (.255 + .155 * sm(2.66, 2.92, y) + .024 * np.abs(np.cos(a * 4)) * sm(2.70, 2.86, y)), np.maximum(2.62 - y, y - 2.93)) * .75
        return np.minimum(d, np.hypot(r - .262, y - 2.62) - .034)
    col2 = sculpt(capi, (-.5, 2.55, -.5), (.5, 2.97, .5), step=.020, tris=1100, color=ORO, rough=.3)
    M['columna/fuste'] = f; M['columna/oro'] = merge(col1, col2)
    M['columna/losa'] = merge(sculpt(rbox((0, .10, 0), (.44, .10, .44), .022), (-.5, -.02, -.5), (.5, .24, .5), step=.03, tris=140, rough=.34), sculpt(rbox((0, 3.0, 0), (.46, .075, .46), .02), (-.5, 2.9, -.5), (.5, 3.1, .5), step=.03, tris=140, rough=.34))
    # ── cortinaje de terciopelo recogido (lado izquierdo; se espeja con esc x:-1). alto 3.2, ancho 1.5
    def tela(u, v):
        y = 3.2 * (1 - v); am = np.exp(-((y - 1.15) / .45) ** 2); anc = 1.5 - 1.04 * am - .40 * sm(1.0, .2, y)
        cae = .10 * u * np.sin(np.clip((y - 1.15) / 2.05, 0, 1) * np.pi)                # la tela cuelga en curva
        f = np.sin(u * 2 * np.pi * 5 + .4 * np.sin(y * 1.3)) * (.085 - .035 * am) + .018 * np.sin(u * 23 + y * 1.7)
        return np.stack([u * anc, y - cae * .4, .14 + f + .10 * am + .04 * np.sin(u * np.pi)], 1)
    k = grid_surface(tela, 60, 18, color='#ffffff', rough=.8); k.uv[:] = 0
    if k.n[:, 2].mean() < 0: k.n = -k.n; k.f = k.f[:, ::-1]
    k.color *= (.34 + .66 * sm(-.07, .08, np.sin(np.linspace(0, 1, 61).repeat(19) * 2 * np.pi * 5 + .4 * np.sin(k.v[:, 1] * 1.3)) * .085))[:, None]
    M['cortina/tela'] = k
    M['cortina/lazo'] = sculpt(lambda P: (lambda q: np.hypot(np.hypot(q[:, 0], q[:, 2] * 1.5) - .265, q[:, 1] * .8) - .036)(P - [.23, 1.12, .22]), (-.12, 1.0, -.05), (.60, 1.24, .48), step=.018, tris=420, color=ORO, rough=.32)
    # ── cojín capitoné de la banca: 3.2 × .70, alto .20
    bot = [(-1.6 + .32 + i * .64 / 1.0 - 0 , 0) for i in range(5)]
    pts = [(-1.36 + i * .34, (.155 if i % 2 else -.155)) for i in range(9)]
    def coj(P):
        d = rbox((0, .10, 0), (1.58, .10, .335), .075)(P)
        for (x, z) in pts:
            r = np.hypot(P[:, 0] - x, P[:, 2] - z); d = d + .060 * np.exp(-(r / .075) ** 2) * sm(.06, .16, P[:, 1])
        for i in range(len(pts) - 1):                          # pliegues entre botones
            a, b = np.array(pts[i]), np.array(pts[i + 1]); ab = b - a; q = P[:, [0, 2]] - a; t = np.clip((q @ ab) / (ab @ ab), 0, 1); r = np.linalg.norm(q - t[:, None] * ab, axis=1); d = d + .022 * np.exp(-(r / .030) ** 2) * sm(.08, .17, P[:, 1])
        return d * .85
    cj = sculpt(coj, (-1.66, -.02, -.4), (1.66, .24, .4), step=.021, tris=2600, color='#ffffff', rough=.7).ao(coj, .7)
    bt = [sculpt(ellipsoid((x, .150, z), (.030, .018, .030)), (x - .05, .12, z - .05), (x + .05, .18, z + .05), step=.012, tris=60, color=ORO, rough=.3) for x, z in pts]
    M['cojin'] = merge(cj, *bt)
    # ── fósil del «Gorrasaurio» acostado: cabe en 1.5 × 2.7 (la cabeza hacia −Z)
    cad = [(-.10, .10, -.42), (.12, .12, -.16), (.20, .13, .12), (.12, .13, .42), (-.06, .12, .70), (-.22, .10, .98), (-.24, .07, 1.22)]
    def fos(P):
        d = 9.0 * np.ones(len(P))
        for i in range(len(cad) - 1): d = smin(d, capsule(cad[i], cad[i + 1], .060 - .006 * i, .054 - .006 * i)(P), .02)
        for i in range(len(cad) - 1):
            for t in (.0, .5): p = np.array(cad[i]) * (1 - t) + np.array(cad[i + 1]) * t; d = smin(d, sphere(p, .082 - .007 * i), .015) if False else np.minimum(d, sphere(p, .084 - .008 * i)(P))
        for i, L in enumerate((.36, .44, .46, .40, .30)):      # costillas
            z = -.18 + i * .165; cx = np.interp(z, [c[2] for c in cad], [c[0] for c in cad])
            for s in (-1, 1): d = np.minimum(d, polycapsule([(cx, .13, z), (cx + s * L * .55, .20, z + .02), (cx + s * L, .13, z + .10), (cx + s * L * 1.04, .03, z + .20)], [.036, .034, .030, .018])(P))
        for s in (-1, 1):                                       # patitas
            d = np.minimum(d, polycapsule([(.10 + s * .1, .08, .62), (.10 + s * .42, .08, .56), (.10 + s * .54, .06, .82)], [.05, .04, .03])(P))
            for k in (-1, 0, 1): d = np.minimum(d, capsule((.10 + s * .54, .06, .82), (.10 + s * (.54 + .05 * k + .06), .05, .97), .022, .012)(P))
        # cráneo de frente a la cámara
        c = np.array([-.16, .17, -.78]); Q = P - c
        cr = smin(ellipsoid((0, .02, -.04), (.31, .23, .27))(Q), rbox((0, -.03, .24), (.18, .13, .20), .09)(Q), .10)
        for s in (-1, 1): cr = -smin(-cr, ellipsoid((s * .165, .10, .15), (.085, .085, .12))(Q), .02); cr = -smin(-cr, ellipsoid((s * .06, .09, .43), (.028, .035, .06))(Q), .01)
        d = np.minimum(d, cr); mand = rbox((0, -.155, .22), (.165, .035, .20), .03)(Q); d = np.minimum(d, mand)
        for i in range(5): d = np.minimum(d, capsule((-.13 + i * .065, -.12, .425), (-.13 + i * .065, -.175, .43), .024, .010)(Q))
        return d
    fo = sculpt(fos, (-.75, -.03, -1.15), (.85, .48, 1.32), step=.017, tris=4200, color='#efe3c6', rough=.72).ao(fos, 1.0)
    M['fosil'] = fo
    pack(os.path.join(OUT, 'arena_museo'), M, {})
if __name__ == '__main__': main()
