"""
Rodeo de la Cabra: cabra mecánica de feria, cráneo sagrado del arco, pacas, barriles, nopal y público.
Uso: /opt/bl/venv/bin/python herramientas/modelos/arena_rodeo.py
Todo mira a +Z. La cabra: pies en y=0, el cuello es el origen de la cabeza, la cadera el de la pata.
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
OUT = os.path.join(os.path.dirname(__file__), '../../recursos/modelos')
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
NEG, NAR, NAR2, MOR, ROJ, HUE, ORO, MET = '#1d1b24', '#ff7a14', '#ffb02a', '#7a35d8', '#e0162b', '#f3e6cc', '#ffc23a', '#b9bcc8'


def caja_de(f, lo, hi, n=30):
    lo = np.asarray(lo, float); hi = np.asarray(hi, float)
    ax = [np.linspace(lo[i], hi[i], n) for i in range(3)]
    X = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); s = (hi - lo) / (n - 1)
    Q = X[f(X) < np.linalg.norm(s)]
    return np.maximum(Q.min(0) - s, lo), np.minimum(Q.max(0) + s, hi)


def esc(f, lo, hi, step, tris, color='#ffffff', rough=.4, **k):
    a, b = caja_de(f, lo, hi)
    return sculpt(f, a, b, step=step, tris=tris, color=color, rough=rough, **k)


def pinta(m, fn, col, ro=None):
    k = np.clip(fn(m.v), 0, 1); c = srgb(col); m.color = m.color * (1 - k[:, None]) + c * k[:, None]
    if ro is not None: m.rough = m.rough * (1 - k) + ro * k
    return m


def cuerno(pts, r0, r1, anillos=9, prof=.10):
    """Cuerno curvo con anillos: puntos → curva suave, radio que baja hasta la punta."""
    P0 = np.array(pts, float); t = np.linspace(0, 1, len(P0)); T = np.linspace(0, 1, 26)
    from scipy.interpolate import CubicSpline
    C = CubicSpline(t, P0)(T); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); L /= L[-1]
    def f(P):
        best = np.full(len(P), 9.); u = np.zeros(len(P))
        for i in range(len(C) - 1):
            ab = C[i + 1] - C[i]; q = np.clip(((P - C[i]) @ ab) / (ab @ ab), 0, 1); s = L[i] + (L[i + 1] - L[i]) * q
            d = np.linalg.norm(P - (C[i] + q[:, None] * ab), axis=1) - (r0 + (r1 - r0) * s ** .85); m = d < best; best = np.where(m, d, best); u = np.where(m, s, u)
        rr = r0 + (r1 - r0) * u ** .85
        return best - prof * rr * (np.abs(np.sin(u * np.pi * anillos)) ** .6 - .6) * (1 - smooth(.72, .95, u))
    f.u = lambda P: L[np.argmin(np.linalg.norm(P[:, None, :] - C[None], axis=2), axis=1)]
    return f


def cadena(curva, n, R, r, cerrada=True):
    """Eslabones alternados sobre una curva fn(t)→xyz."""
    fs = []
    for i in range(n):
        t = i / n; p = np.array(curva(t)); q = np.array(curva(t + .004)) - np.array(curva(t - .004)); d = q / np.linalg.norm(q)
        up = np.array([0, 1., 0]) if abs(d[1]) < .9 else np.array([1., 0, 0]); a = np.cross(up, d); a /= np.linalg.norm(a); b = np.cross(d, a)
        w = a if i % 2 else b
        nrm = np.cross(d, w); M = np.stack([d, w, nrm], 1)
        def g(P, p=p, M=M):
            Q = (P - p) @ M; x = np.maximum(np.abs(Q[:, 0]) - R * .45, 0)
            return np.hypot(np.hypot(x, Q[:, 1]) - R * .62, Q[:, 2]) - r
        fs.append((p, g))
    def f(P):
        o = np.full(len(P), 1.)
        for p, g in fs:
            m = np.linalg.norm(P - p, axis=1) < R * 2.6
            if m.any(): o[m] = np.minimum(o[m], g(P[m]))
        return o
    return f


# ══ CABRA MECÁNICA ═══════════════════════════════════════════
def cabra():
    S = {}
    # cuerpo: tambor de robot con costuras, remaches y pecho
    tronco = sunion(.18, superell((0, 1.00, -.12), (.50, .44, .80), 2.7), superell((0, 1.02, .42), (.53, .50, .40), 2.5), superell((0, 1.0, -.62), (.50, .47, .36), 2.4))
    cuello = capsule((0, 1.18, .55), (0, 1.38, .72), .30, .27)
    base = sunion(.10, tronco, cuello)
    costura = lambda P, z0: np.exp(-((P[:, 2] - z0) / .013) ** 2)
    def cuerpo_f(P):
        d = base(P); hondo = .020 * np.maximum(costura(P, .13), costura(P, -.42)) + .018 * np.exp(-((P[:, 1] - .86) / .012) ** 2) * (np.abs(P[:, 0]) > .2)
        return d + hondo
    m = esc(cuerpo_f, (-.7, .4, -1.15), (.7, 1.75, 1.05), .020, 2300, NEG, .36); m.ao(cuerpo_f, .7)
    # panza más clara: placa de acero pintada de naranja en la cadera y los hombros
    S['cabra_cuerpo'] = m
    # silla de montar con vuelo
    silla_reg = lambda P: np.maximum.reduce([np.abs(P[:, 2] + .15) - (.25 + .06 * smooth(1.0, 1.4, P[:, 1])), .84 - P[:, 1]])
    silla = lambda P: np.maximum(grow(base, .040)(P), silla_reg(P))
    pomo = sunion(.05, capsule((0, 1.42, .10), (0, 1.56, .13), .055, .045), ellipsoid((0, 1.59, .14), (.085, .045, .075))); arz = ellipsoid((0, 1.46, -.36), (.27, .11, .07))
    sf = sunion(.05, silla, pomo, arz); m = esc(sf, (-.7, .8, -.6), (.7, 1.75, .35), .017, 1300, ROJ, .42); m.ao(sf, .5)
    borde = lambda P: np.maximum(smooth(.035, .018, np.abs(silla_reg(P) + .018)), 0) * (base(P) > .02); pinta(m, borde, NAR2, .35); pinta(m, lambda P: smooth(1.50, 1.53, P[:, 1]), NAR2, .3); S['cabra_silla'] = m
    # pecho: corazón con volumen
    def cor(P):
        x = np.abs(P[:, 0]); y = P[:, 1]; h = np.minimum(np.hypot(x - .074, y - .045) - .088, 9); w = np.maximum(np.maximum((x * .80 - (y + .155) * .60), y - .05), -(y + .165)); d2 = smin(h, w, .03); z = np.abs(P[:, 2]); return np.where(d2 > 0, np.hypot(d2, np.maximum(z - .0, 0)), np.maximum(d2, 0)) + z * .0 - .0 + np.where(d2 > 0, 0, np.maximum(z - .055 * np.sqrt(np.clip(-d2 / .06, 0, 1)), d2 * .5)) - .012
    S['cabra_corazon'] = esc(cor, (-.24, -.24, -.12), (.24, .2, .12), .010, 420, ROJ, .16)
    # cadena al cuello
    esl = lambda P: np.hypot(np.hypot(np.maximum(np.abs(P[:, 0]) - .030, 0), P[:, 1]) - .036, P[:, 2]) - .0165; S['eslabon'] = esc(esl, (-.1,) * 3, (.1,) * 3, .007, 150, '#ffffff', .24)
    # llave de cuerda (gira)
    aro = lambda s: torus((s * .125, .20, 0), .082, .030, axis=2)
    S['cabra_llave'] = esc(sunion(.03, capsule((0, -.10, 0), (0, .12, 0), .030), aro(1), aro(-1), sphere((0, .17, 0), .05), rcyl((0, .0, 0), .065, .022, .01)), (-.3, -.15, -.1), (.3, .36, .1), .011, 760, ORO, .28)
    # escapes y cola
    esp = mirror(polycapsule([(.30, 1.20, -.78), (.36, 1.30, -.98), (.38, 1.50, -1.08)], [.060, .062, .068], k=.03)); esh = mirror(capsule((.372, 1.42, -1.045), (.386, 1.60, -1.115), .046))
    ef = ssub(.01, esp, esh); S['cabra_escape'] = esc(ef, (-.55, 1.05, -1.3), (.55, 1.65, -.6), .013, 800, MET, .3)
    co = sunion(.04, polycapsule([(0, 1.22, -.92), (0, 1.40, -1.04), (0, 1.56, -1.00)], [.075, .095, .025], k=.05), ellipsoid((0, 1.40, -1.06), (.10, .13, .08))); S['cabra_cola'] = esc(co, (-.2, 1.05, -1.25), (.2, 1.7, -.8), .014, 300, NEG, .5)
    # ── cabeza (origen = cuello; se arma aparte) ──
    cr = sunion(.12, superell((0, .26, .24), (.43, .37, .40), 2.5), superell((0, .10, .56), (.285, .235, .30), 2.4))
    ceja = mirror(capsule((.10, .43, .575), (.36, .52, .47), .055, .05)); nar = mirror(ellipsoid((.105, .165, .845), (.050, .042, .05)))
    cuenca = mirror(sphere((.215, .335, .640), .142))
    boca = lambda P: rbox((0, -.055, .72), (.40, .030, .42), .02)(P)
    cf0 = ssub(.02, ssub(.03, ssub(.02, sunion(.05, cr, ceja), cuenca), nar), boca)
    cab = lambda P: cf0(P) + .014 * np.exp(-((P[:, 2] - .16) / .012) ** 2)
    m = esc(cab, (-.62, -.25, -.25), (.62, .75, .95), .0165, 2700, NEG, .34); m.ao(cab, .8)
    pinta(m, lambda P: smooth(.40, .52, P[:, 2]) * smooth(-.02, .02, P[:, 1]) * smooth(.24, .16, np.abs(P[:, 0]) + np.maximum(P[:, 1] - .20, 0) * 1.4) * .0, HUE)
    pinta(m, lambda P: smooth(.012, -.006, nar(P)) * .9, ROJ, .3); S['cabra_cabeza'] = m
    # placa frontal hueso, como máscara de feria
    mas = lambda P: np.maximum(grow(cf0, .016)(P), np.maximum(np.maximum(np.abs(P[:, 0]) - (.060 + .10 * smooth(.45, .80, P[:, 2]) + .05 * smooth(.40, .62, P[:, 1])), .30 - P[:, 2]), .05 - P[:, 1]))
    mm = esc(ssub(.01, mas, grow(nar, .014)), (-.4, .0, .25), (.4, .75, .95), .012, 1000, HUE, .38); S['cabra_mascara'] = mm
    # aros de los faros
    S['cabra_aros'] = esc(torus((0, 0, 0), .138, .026, axis=2), (-.2, -.2, -.05), (.2, .2, .05), .011, 420, ORO, .25)
    S['cabra_foco'] = esc(superell((0, 0, 0), (.128, .128, .075), 2.1), (-.15, -.15, -.1), (.15, .15, .1), .012, 300, '#ffffff', .2)
    parp = lambda P: np.maximum(np.maximum(np.abs(np.linalg.norm(P / np.array([1, 1, .74]), axis=1) - .148) - .011, -P[:, 1] + .015), -P[:, 2])
    S['cabra_parpado'] = esc(parp, (-.2, -.05, -.05), (.2, .2, .2), .009, 320, NEG, .34)
    gem = superell((0, .555, .545), (.052, .066, .040), 1.7); S['cabra_gema'] = esc(gem, (-.1, .4, .45), (.1, .65, .65), .009, 160, '#ff2038', .1)
    # cuernos: dos grandes que barren atrás y dos chicos al frente
    g = cuerno([(.20, .50, .22), (.33, .78, .20), (.52, .98, .02), (.70, .96, -.24), (.78, .74, -.40)], .125, .022, 7, .20); c = cuerno([(.13, .56, .42), (.17, .74, .47), (.24, .86, .44), (.31, .93, .35)], .058, .012, 5, .14)
    for nom, f, tr, st in (('cabra_cuerno', g, 1300, .014), ('cabra_cuerno2', c, 420, .011)):
        m = esc(f, (.0, .35, -.65), (1.05, 1.25, .65), st, tr, NAR, .36); u = f.u(m.v); pinta(m, lambda P: smooth(.45, 1.0, u), '#ffd23a', .3); pinta(m, lambda P: (1 - np.abs(np.sin(u * np.pi * (7 if nom[-1] == 'o' else 5))) ** .6) * .55 * (1 - smooth(.72, .95, u)), '#b33a08'); S[nom] = m
    ore = lambda P: smin(ellipsoid((.66, .27, .14), (.27, .105, .055))(P), capsule((.40, .36, .16), (.56, .30, .15), .05, .06)(P), .06); oh = ellipsoid((.70, .275, .195), (.20, .064, .055))
    of = ssub(.02, ore, oh); m = esc(of, (.3, .05, -.05), (1.0, .5, .35), .012, 520, NEG, .4); pinta(m, lambda P: smooth(.012, -.004, oh(P)), MOR, .4); S['cabra_oreja'] = m
    # quijada (origen = bisagra) con dientes, lengua partida y barba
    q = superell((0, -.045, .30), (.235, .085, .335), 2.7); hq = superell((0, .055, .36), (.165, .075, .25), 2.4); qf = ssub(.02, q, hq); m = esc(qf, (-.35, -.2, -.1), (.35, .15, .75), .012, 800, NEG, .36); pinta(m, lambda P: smooth(.008, -.004, hq(P)), '#7c1020', .5)
    di = mirror(union(*[rbox((x, .045, .555 - x * x * 2.4), (.030, .045, .026), .015) for x in (.034, .100)])); dm = esc(di, (-.2, -.03, .4), (.2, .12, .62), .009, 240, HUE, .25)
    le = sunion(.03, capsule((0, .035, .16), (0, .055, .40), .055, .05), mirror(capsule((.01, .055, .40), (.052, .03, .60), .042, .016))); lm = esc(le, (-.15, -.05, .05), (.15, .15, .7), .010, 300, MOR, .2)
    ba = lambda P: sunion(.03, *[capsule((x, -.09, z), (x * 1.5, y, z + dz), r, .010) for x, z, y, dz, r in ((0, .50, -.42, .05, .062), (.07, .46, -.34, .03, .050), (-.07, .46, -.35, .03, .050), (0, .40, -.33, -.02, .055))])(P); bm = esc(ba, (-.25, -.5, .2), (.25, 0, .7), .012, 420, NAR, .45); pinta(bm, lambda P: smooth(-.22, -.05, P[:, 1]), '#c8400a')
    S['cabra_quijada'] = merge(m, dm, lm, bm)
    # pata: muslo, rodilla de metal, caña y pezuña partida (origen = cadera)
    mu = capsule((0, .02, 0), (0, -.30, .03), .165, .110); ro = rcyl((0, -.40, .03), .098, .125, .03, axis=0); ca = capsule((0, -.42, .03), (0, -.66, -.02), .078, .072); pe = superell((0, -.79, .02), (.125, .115, .145), 2.6); ran = rbox((0, -.86, .13), (.014, .10, .10), .008); pu = rcyl((0, -.665, -.015), .092, .030, .012)
    pm = lambda f, lo, hi, st, tr, col, r: esc(f, lo, hi, st, tr, col, r)
    L, H = (-.3, -1.0, -.3), (.3, .25, .3); a = pm(mu, L, H, .015, 380, NEG, .36); b = pm(ro, L, H, .012, 260, MET, .28); c2 = pm(ca, L, H, .012, 160, NEG, .4); d = pm(ssub(.012, inter(pe, halfspace((0, -1, 0), .90)), ran), L, H, .012, 380, NAR, .34); e = pm(pu, L, H, .010, 180, ORO, .28)
    S['cabra_pata'] = merge(a, b, c2, d, e)
    return S


# ══ CRÁNEO SAGRADO (arco) ════════════════════════════════════
def craneo():
    S = {}
    fr = superell((0, .30, 0), (.50, .40, .30), 2.4); ho = sunion(.10, capsule((0, .05, .10), (0, -.62, .26), .27, .165), mirror(capsule((.16, -.05, .10), (.10, -.62, .24), .13, .09)))
    pom = mirror(ellipsoid((.36, .02, .08), (.17, .12, .16))); cej = mirror(capsule((.12, .235, .27), (.42, .23, .16), .065, .055))
    cue = mirror(superell((.255, .085, .26), (.135, .115, .17), 2.2)); nas = mirror(ellipsoid((.062, -.50, .42), (.050, .135, .10))); den = mirror(union(*[rbox((x, -.80, .27), (.004, .06, .2), .003) for x in (.0, .055, .11)]))
    f = ssub(.03, ssub(.035, sunion(.09, fr, ho, pom, cej), cue), nas)
    di = inter(superell((0, -.755, .24), (.165, .085, .12), 2.8), lambda P: -den(P)); f2 = sunion(.02, f, di)
    m = esc(f2, (-.75, -1.0, -.45), (.75, .85, .62), .0155, 3400, HUE, .5); m.ao(f2, 1.15, lo=.18); pinta(m, lambda P: smooth(.02, -.03, cue(P)), '#24101c', .6); pinta(m, lambda P: smooth(.012, -.02, nas(P)), '#24101c', .6); S['craneo'] = m
    # ornamento propio: flor en la frente, rayos sobre las cejas, gotas y puntos en la nariz
    def orn(P, dib):
        return np.maximum(np.maximum(f(P) - .020, -(f(P) + .03)), np.maximum(dib(P[:, 0], P[:, 1]), .02 - P[:, 2]))
    pet = lambda x, y, cx, cy, a, l, w: (lambda u, v: np.hypot((u - l * .55) / (l * .5), v / w) * min(l * .5, w) - min(l * .5, w))((x - cx) * np.cos(a) + (y - cy) * np.sin(a), -(x - cx) * np.sin(a) + (y - cy) * np.cos(a))
    flor = lambda x, y: np.min([pet(x, y, 0, .43, k * np.pi / 4, .155, .034) for k in range(8)], 0); cen = lambda x, y: np.hypot(x, y - .43) - .040
    raya = lambda x, y: np.min([pet(np.abs(x), y, .255, .10, a, .285, .020) for a in (.35, .85, 1.35, 1.85)], 0) ; raya2 = lambda x, y: np.maximum(raya(x, y), .185 - np.hypot(np.abs(x) - .255, y - .10))
    gota = lambda x, y: np.min([np.hypot(np.abs(x), (y - yy)) - rr for yy, rr in ((.16, .034), (.06, .028), (-.03, .023), (-.11, .018))], 0); lag = lambda x, y: np.min([pet(np.abs(x), y, .30, -.09, a, .16, .022) for a in (-2.0, -1.55, -1.1)], 0)
    hoj = lambda x, y: np.min([pet(np.abs(x), y, .055, -.17, a, .15, .022) for a in (-.9, -.45)], 0)
    partes = [(flor, ROJ), (cen, ORO), (raya2, MOR), (gota, NAR), (lag, NAR), (hoj, ROJ)]
    S['craneo_orn'] = merge(*[esc(lambda P, d=d: orn(P, d), (-.62, -.4, .0), (.62, .75, .6), .0115, 640 if d is flor else 340, c, .34) for d, c in partes])
    g = cuerno([(.30, .52, .02), (.62, .80, -.02), (1.08, .92, .04), (1.50, .74, .16), (1.62, .36, .28), (1.40, .12, .36)], .185, .024, 11, .20); c = cuerno([(.16, .60, .10), (.20, .84, .16), (.30, 1.02, .18), (.44, 1.12, .14)], .080, .014, 6, .14)
    for nom, h, tr, an in (('craneo_cuerno', g, 1500, 11), ('craneo_cuerno2', c, 360, 6)):
        m = esc(h, (.0, -.1, -.4), (2.0, 1.35, .7), .020 if tr > 1000 else .014, tr, NAR, .38); u = h.u(m.v); pinta(m, lambda P: smooth(.4, 1.0, u), '#ffd23a', .3); pinta(m, lambda P: (1 - np.abs(np.sin(u * np.pi * an)) ** .6) * .6 * (1 - smooth(.72, .95, u)), '#a83606'); S[nom] = m
    S['craneo_ojo'] = esc(sphere((0, 0, 0), .078), (-.1,) * 3, (.1,) * 3, .012, 140, '#ffffff', .2)
    return S


# ══ UTILERÍA ═════════════════════════════════════════════════
def utileria():
    S = {}; rg = np.random.default_rng(4)
    K = rg.normal(size=(26, 3)) * np.array([9, 60, 60]); fa = rg.uniform(0, 6.28, 26)
    ruido = lambda P: np.sin(P @ K.T + fa).mean(1)
    def paca(P):
        d = rbox((0, .275, 0), (.50, .275, .47), .075)(P); d = d + .030 * ruido(P)
        for z in (-.22, .22): d = d + .030 * np.exp(-((P[:, 2] - z) / .030) ** 2)
        return d
    m = esc(paca, (-.6, -.06, -.6), (.6, .65, .6), .030, 640, '#f0b440', .9); k = ruido(m.v) * 2.4; m.color *= (1 - .32 * smooth(-.2, .9, k) + .12 * smooth(.2, -.9, k))[:, None]; m.ao(paca, .5); S['paca'] = m
    pan = lambda P: .62 + .10 * np.sin(np.clip(P[:, 1] / 1.14, 0, 1) * np.pi)
    def barril(P):
        a = np.arctan2(P[:, 2], P[:, 0]); r = np.hypot(P[:, 0], P[:, 2]); d = np.maximum((r - pan(P)) * .98, np.abs(P[:, 1] - .57) - .57); d = d + .014 * np.exp(-((np.abs(((a / (2 * np.pi) * 18) % 1) - .5) - .5) / .055) ** 2); hueco = np.maximum(r - .545, 1.085 - P[:, 1]); return -smin(-d, hueco, .02)
    m = esc(barril, (-.8, -.02, -.8), (.8, 1.2, .8), .021, 1300, '#ffffff', .5); m.v[:, 1] = np.maximum(m.v[:, 1], 0); m.ao(barril, .5); S['barril'] = m
    pen = lambda c, r, a, h=.075: xf(ellipsoid((0, r[1] * .92, 0), (r[0], r[1], h)), c, a)
    p1 = pen((0, 0, 0), (.26, .36), (0, .1, 0)); ps = [p1, pen((-.12, .52, 0), (.20, .27), (0, .5, .55)), pen((.13, .55, .02), (.21, .30), (0, -.4, -.5)), pen((.02, .62, -.02), (.18, .24), (.1, .2, .05)), pen((.42, .92, .02), (.13, .17), (0, -.3, -.7)), pen((-.42, .86, 0), (.13, .18), (0, .5, .6))]
    nop = sunion(.02, *ps); m = esc(nop, (-1, -.05, -.4), (1, 1.6, .4), .018, 900, '#2f9a5a', .5); m.v[:, 1] = np.maximum(m.v[:, 1], 0); m.ao(nop, .7); m.color *= (.75 + .45 * smooth(0, 1.3, m.v[:, 1]))[:, None]
    tun = [(-.33, .98, 0), (.02, 1.09, 0), (.36, 1.06, .02), (.55, 1.19, .02), (.68, 1.13, .02), (-.64, 1.16, 0)]; tm = merge(*[esc(ellipsoid(p, (.050, .068, .050)), np.array(p) - .1, np.array(p) + .1, .014, 80, '#ff2f6e', .3) for p in tun]); S['nopal'] = merge(m, tm)
    # público: muñequito sencillo en tres piezas (se pinta por instancia)
    cu = sunion(.05, superell((0, .22, 0), (.20, .24, .15), 2.4), mirror(capsule((.17, .36, .0), (.30, .62, .04), .066, .060))); S['fan_cuerpo'] = esc(cu, (-.45, -.05, -.25), (.45, .75, .25), .024, 170, '#ffffff', .6)
    ca = superell((0, .66, .01), (.27, .235, .235), 2.4); m = esc(ca, (-.35, .4, -.3), (.35, .95, .3), .026, 150, '#ffffff', .4); S['fan_cabeza'] = m
    oj = merge(*[esc(ellipsoid((s * .095, .655, .235), (.026, .036, .016)), (s * .095 - .04, .6, .2), (s * .095 + .04, .71, .27), .009, 30, '#17151c', .2) for s in (1, -1)]); bo = esc(ellipsoid((0, .575, .232), (.045, .028, .016)), (-.06, .54, .2), (.06, .61, .26), .009, 30, '#7a1626', .4); S['fan_cara'] = merge(oj, bo)
    go = sunion(.02, inter(superell((0, .72, .0), (.285, .215, .255), 2.3), halfspace((0, -1, 0), -.735)), inter(ellipsoid((0, .752, .30), (.215, .020, .20)), halfspace((0, 0, -1), -.10))); S['fan_gorra'] = esc(go, (-.35, .68, -.3), (.35, .98, .55), .018, 190, '#ffffff', .6)
    return S


if __name__ == '__main__':
    que = sys.argv[1:] or ['cabra', 'craneo', 'utileria']; import pickle
    cache = os.environ.get('CACHE', '/tmp') + '/rodeo_%s.pkl'; T = {}
    for n in ('cabra', 'craneo', 'utileria'):
        if n in que or not os.path.exists(cache % n): R = globals()[n](); pickle.dump(R, open(cache % n, 'wb'))
        T.update(pickle.load(open(cache % n, 'rb')))
    for k, m in T.items(): print(f'{k:18s} {len(m.f):6d} tris  y {m.v[:,1].min():.2f}..{m.v[:,1].max():.2f}  x {m.v[:,0].min():.2f}..{m.v[:,0].max():.2f}  z {m.v[:,2].min():.2f}..{m.v[:,2].max():.2f}')
    pack(os.path.join(OUT, 'arena_rodeo'), T); print(os.path.getsize(os.path.join(OUT, 'arena_rodeo.bin')) // 1024, 'KB', sum(len(m.f) for m in T.values()), 'tris')
