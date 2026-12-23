"""
Piezas héroe de los escenarios de artistas: Estudio Inkspiral, Barrio Spooky y Café La Cafeína.
Uso: /opt/bl/venv/bin/python herramientas/modelos/arenas_artistas.py [estudio] [panteon] [cafe]
Lo que va en blanco se pinta desde JavaScript (t.modelo(..., { color })).
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
OUT = os.path.join(os.path.dirname(__file__), '../../recursos/modelos')
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
cil = lambda c, r, h, k=.02, axis=1: rcyl(c, r, h, k, axis)
rho = lambda P: np.hypot(P[:, 0], P[:, 2])


def caja_de(f, lo, hi, n=26):
    """Achica la caja de muestreo a lo que ocupa la forma (con holgura)."""
    lo = np.asarray(lo, float); hi = np.asarray(hi, float)
    ax = [np.linspace(lo[i], hi[i], n) for i in range(3)]
    X = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); s = (hi - lo) / (n - 1)
    Q = X[f(X) < np.linalg.norm(s)]
    return np.maximum(Q.min(0) - s, lo), np.minimum(Q.max(0) + s, hi)


def esc(f, lo, hi, step, tris, color='#ffffff', rough=.4, **k):
    a, b = caja_de(f, lo, hi)
    return sculpt(f, a, b, step=step, tris=tris, color=color, rough=rough, **k)


def ranuras(f, ys, prof, ancho):
    """Aros hundidos alrededor del eje Y (agarres, embobinados)."""
    def g(P):
        d = f(P)
        for y in ys:
            d = d + prof * np.exp(-((P[:, 1] - y) / ancho) ** 2)
        return d
    return g


# ── Compartida: el gato de la cuadra (sentado, mira a +Z, alto 0.62) ──
def gato():
    cuerpo = sunion(.10, ellipsoid((0, .17, -.02), (.165, .185, .175)), ellipsoid((0, .29, .03), (.115, .14, .11)))
    patas = mirror(sunion(.04, capsule((.075, .26, .10), (.070, .045, .155), .045, .048), ellipsoid((.068, .035, .185), (.048, .035, .062))))
    muslo = mirror(ellipsoid((.125, .10, .02), (.080, .10, .125)))
    cabeza = superell((0, .455, .055), (.170, .138, .135), 2.35)
    cachete = mirror(ellipsoid((.040, .415, .172), (.050, .036, .035)))
    oreja = mirror(lambda P: smin(capsule((.105, .545, .045), (.142, .650, .040), .060, .014)(P), sphere((.105, .53, .045), .05)(P), .03))
    cola = polycapsule([(.10, .06, -.14), (.22, .05, -.10), (.28, .06, .02), (.25, .075, .13), (.18, .08, .19)], [.042, .042, .040, .037, .030], k=.03)
    f = sunion(.05, sunion(.06, cuerpo, muslo), patas, cola)
    g = sunion(.045, f, sunion(.03, cabeza, cachete, oreja))
    m = esc(g, (-.35, -.02, -.3), (.36, .70, .30), .0125, 800, '#ffffff', .38)
    m.v[:, 1] = np.maximum(m.v[:, 1], 0)
    m.ao(g, .9)
    # interior de la oreja y nariz un poco más claros/rosas (se notan con cualquier color base)
    n = esc(ellipsoid((0, .432, .204), (.017, .012, .012)), (-.05, .40, .17), (.05, .46, .23), .004, 60, '#ff7fb0', .3)
    return merge(m, n)


# ══ ESTUDIO INKSPIRAL ════════════════════════════════════════
def estudio():
    M = {}
    # Máquina de tatuar de bobinas: alto 2.45, la punta queda en y=0
    placa = lambda f, z: (lambda P: np.maximum(f(P), np.abs(P[:, 2]) - z))
    # marco: repisa + poste trasero + brazo que sube y regresa
    a2 = lambda pts, rs, k=.06: (lambda f: (lambda P: f(P * [1, 1, 0])))(polycapsule([(x, y, 0) for x, y in pts], rs, k))
    perfil = sunion(.07, a2([(-.50, 1.37), (.50, 1.37)], [.105, .105]),
                    a2([(.50, 1.37), (.56, 1.62), (.50, 1.86)], [.105, .10, .085]),
                    a2([(-.50, 1.37), (-.62, 1.70), (-.56, 2.08), (-.34, 2.30), (-.06, 2.34)], [.105, .10, .10, .098, .10]))
    marco = lambda P: (lambda d, z: np.where((d > 0) & (z > 0), np.hypot(np.maximum(d, 0), np.maximum(z, 0)), np.maximum(d, z)) - .035)(perfil(P) + .035, np.abs(P[:, 2]) - .135)
    marco = ssub(.03, marco, union(cil((-.50, 1.90, 0), .055, .4, .01, 2), cil((.0, 1.37, .17), .03, .03, .005, 2)))
    todo = marco
    mk = esc(marco, (-.85, 1.1, -.25), (.75, 2.6, .25), .017, 2600, '#ffffff', .24)
    # agarre con anillos, tornillo de presión, cabezas de bobina
    ag = ranuras(sunion(.03, cil((0, .80, 0), .195, .30, .05), ellipsoid((0, .80, 0), (.215, .22, .215))), [.60, .70, .80, .90, 1.0], .022, .020)
    bob = [(-.185, 1.53), (.205, 1.53)]
    ros = union(*[cil((x, y, 0), .185, .032, .012) for x, b in bob for y in (b - .02, b + .47)])
    osc = union(ag, ros, cil((.30, 1.18, 0), .075, .045, .012, 0))
    mo = esc(osc, (-.6, .4, -.3), (.6, 2.2, .3), .0145, 3000, '#1a1622', .34)
    # dorado: embobinado acanalado, tornillo de contacto y perillas
    emb = union(*[ranuras(cil((x, 1.745, 0), .158, .225, .012), [1.55 + i * .049 for i in range(9)], .016, .013) for x, _ in bob])
    tor = union(cil((-.06, 2.34, 0), .045, .30, .01), ranuras(cil((-.06, 2.62, 0), .105, .060, .02), [2.60, 2.64], .01, .009), cil((-.62, 1.70, .16), .06, .045, .012, 2), cil((.56, 1.62, .16), .06, .045, .012, 2), cil((.52, 1.93, 0), .05, .075, .012))
    mg = esc(union(emb, tor), (-.8, 1.4, -.3), (.8, 2.8, .3), .0125, 5200, '#ffc247', .22)
    # acero: barra que golpea, tubo y aguja
    bar = xf(rbox((0, 0, 0), (.44, .028, .10), .012), (.12, 2.055, 0), (0, 0, .03))
    ac = union(bar, cil((0, 1.17, 0), .085, .14, .01), lambda P: np.maximum(rho(P) - .022, np.abs(P[:, 1] - .02) - .10))
    ma = esc(ac, (-.6, -.1, -.2), (.7, 2.2, .2), .0125, 1100, '#dfe3ee', .2)
    pu = lambda P: np.maximum(np.maximum(rho(P) - (.045 + .115 * smooth(.02, .52, P[:, 1])), P[:, 1] - .53), .06 - P[:, 1]) - .012
    mp = esc(pu, (-.25, 0, -.25), (.25, .6, .25), .014, 520, '#ffffff', .28)
    esc_ao = union(marco, osc, emb, bar)
    for m in (mk, mo, mg): m.ao(esc_ao, .55)
    M['maquina/marco'] = mk; M['maquina/negro'] = mo; M['maquina/oro'] = mg; M['maquina/acero'] = ma; M['maquina/punta'] = mp
    # Cojines de camilla: capitonados, con vivo en la orilla
    def cojin(hx, hz, canales, hueco=0):
        base = superell((0, .15, 0), (hx, .155, hz), 5.0)
        def f(P):
            d = base(P)
            for z in canales: d = d + .030 * np.exp(-((P[:, 2] - z) / .022) ** 2) * smooth(.12, .24, P[:, 1])
            d = d - .012 * np.exp(-((P[:, 1] - .205) / .016) ** 2)          # vivo
            return d
        return ssub(.06, f, cil((0, .2, .02), hueco, .4, .02)) if hueco else f
    for k, (hx, hz, c, h, t) in {'cojin': (.555, .455, (-.15, .15), 0, 1500), 'cabecera': (.44, .285, (), .125, 1100)}.items():
        f = cojin(hx, hz, c, h); M['camilla/' + k] = esc(f, (-.7, -.05, -.6), (.7, .4, .6), .018, t, '#ffffff', .30).ao(f, .6)
    # Mano de cerámica con ojo (guiño a los dibujos flash): vive en la repisa del fondo
    palma = sunion(.10, superell((0, .42, 0), (.27, .27, .13), 2.6), capsule((0, 0, 0), (0, .30, 0), .20, .17))
    ded = [((-.20, .60, 0), (-.27, .93, .02), .068), ((-.07, .66, 0), (-.085, 1.08, .02), .072), ((.065, .66, 0), (.09, 1.05, .02), .070), ((.19, .60, 0), (.255, .90, .02), .062)]
    pul = polycapsule([(-.20, .36, .02), (-.36, .50, .05), (-.42, .66, .07)], [.10, .085, .070], .04)
    mano = sunion(.055, palma, pul, *[capsule(a, b, r, r * .92) for a, b, r in ded])
    mano = lambda P, g=mano: np.maximum(g(P), -P[:, 1])
    M['mano'] = esc(mano, (-.6, -.02, -.3), (.5, 1.25, .3), .019, 1700, '#ffffff', .22).ao(mano, .8)
    pack(os.path.join(OUT, 'arena_estudio'), M, {})


# ══ BARRIO SPOOKY ════════════════════════════════════════════
def curva(pts, n=6):
    """Suaviza un trazo (puntos → muchos puntos), igual que quadraticCurveTo por puntos medios."""
    P = [np.array(p, float) for p in pts]
    if len(P) < 3: return P
    out = [P[0]]; ini = P[0]
    for i in range(1, len(P) - 1):
        fin = P[-1] if i == len(P) - 2 else (P[i] + P[i + 1]) / 2
        for t in np.linspace(0, 1, n + 1)[1:]: out.append((1 - t) ** 2 * ini + 2 * t * (1 - t) * P[i] + t * t * fin)
        ini = fin
    return out


def smax(a, b, k): return -smin(-a, -b, k)


LETRA = {'S': [[.8, .2, .54, .08, .24, .18, .24, .4, .52, .5, .8, .62, .78, .84, .46, .93, .18, .78]], 'P': [[.24, .92, .24, .1, .66, .12, .82, .32, .66, .54, .24, .56]],
         'O': [[.5, .08, .2, .22, .14, .5, .22, .8, .5, .92, .78, .8, .86, .5, .8, .22, .5, .08]], 'K': [[.16, .06, .16, .94], [.86, .06, .28, .52], [.42, .44, .90, .94]], 'Y': [[.14, .1, .5, .5, .86, .1], [.5, .5, .5, .92]]}


def letra(ch, r):
    segs = []
    for T in LETRA[ch]:
        q = [(T[i] - .5, .92 - T[i + 1], 0) for i in range(0, len(T), 2)]
        if ch != 'K': q = curva(q)
        segs.append(polycapsule(q, [r] * len(q), .05))
    return sunion(.07, *segs) if len(segs) > 1 else segs[0]


def gotas(rng, xs, z, y0, l0, l1, r0, r1, k=.05):
    """Escurridos: hilos que cuelgan de y0 y acaban en gota."""
    fs = []
    for x in xs:
        y = y0(x) if callable(y0) else y0; L = l0 + rng.random() * (l1 - l0); r = r0 + rng.random() * (r1 - r0)
        fs.append(sunion(.04, capsule((x, y, z), (x, y - L, z), r * 1.05, r * .80), sphere((x, y - L, z), r * 1.12)))
    return sunion(k, *fs)


def panteon():
    M = {'gato': gato()}; rng = np.random.default_rng(12)
    # ── arco de portal: abre hacia +Z; hueco de 1.5 de ancho, alto 1.95
    def linea(P):  # distancia a la herradura (piernas + medio aro), en el plano XY
        x, y = np.abs(P[:, 0]), P[:, 1] - .92
        return np.where(y > 0, np.abs(np.hypot(x, y) - .90), np.abs(x - .90))
    def arco(g=0.0, zz=.30, r=.07):
        def f(P):
            d2 = linea(P) - (.165 + g); z = np.abs(P[:, 2]) - (zz + g)
            q = np.maximum(d2 + r, 0) ** 2 + np.maximum(z + r, 0) ** 2
            return np.maximum(np.sqrt(q) + np.minimum(np.maximum(d2 + r, z + r), 0) - r, -P[:, 1])
        return f
    base = arco()
    def piedra(P):
        an = np.arctan2(P[:, 1] - .92, np.abs(P[:, 0])); s = np.where(P[:, 1] > .92, .92 + an * .90, P[:, 1])
        j = np.abs(((s + .16) / .335) % 1 - .5) * .335
        return base(P) + .026 * np.exp(-(j / .022) ** 2)
    zoc = union(*[rbox((sx * .90, .07, 0), (.25, .085, .38), .04) for sx in (-1, 1)])
    cu = union(piedra, zoc); M['arco/cuerpo'] = esc(cu, (-1.3, -.02, -.5), (1.3, 2.1, .5), .032, 1300, '#ffffff', .62).ao(cu, .8)
    band = lambda x: max(1.47, .92 + np.sqrt(max(.0, .90 ** 2 - x * x)))
    xs = [-.98, -.80, -.62, -.40, -.18, .05, .27, .50, .70, .88, 1.0]
    dr = gotas(rng, xs, .33, band, .20, .62, .050, .075, .07); dr2 = gotas(rng, [-.55, -.2, .15, .5], -.33, band, .15, .4, .05, .07, .07)
    capa = sinter(.10, arco(.050, .31, .09), lambda P: 1.42 + .10 * np.sin(P[:, 0] * 9) + .05 * np.sin(P[:, 0] * 17 + 1) - P[:, 1])
    pin = sunion(.06, capa, dr, dr2); M['arco/pintura'] = esc(pin, (-1.4, .1, -.55), (1.4, 2.2, .55), .030, 1300, '#ffffff', .13).ao(union(cu, pin), .35)
    cue = mirror(polycapsule([(.42, 1.72, 0), (.56, 1.98, 0), (.60, 2.18, .02), (.52, 2.38, .04)], [.150, .118, .078, .020], .05))
    cue = (lambda g: lambda P: g(P) - .010 * np.sin(np.clip((P[:, 1] - 1.8) * 62, 0, 40)))(cue)
    M['arco/cuernos'] = esc(cue, (-.8, 1.6, -.3), (.8, 2.5, .3), .026, 360, '#ffffff', .3)
    # ── árbol retorcido (alto ~2.3, base 0.6)
    tw = [(0, 0, 0), (.05, .35, .04), (-.06, .72, -.02), (.04, 1.05, .05), (0, 1.30, 0)]
    ram = [([(0, 1.05, .0), (.30, 1.45, .10), (.62, 1.62, .16), (.86, 1.86, .10), (.80, 2.06, .02), (.66, 1.98, .02)], [.17, .115, .085, .060, .045, .030]),
           ([(0, 1.1, 0), (-.28, 1.52, -.02), (-.62, 1.78, .06), (-.92, 1.72, .14), (-.98, 1.52, .18), (-.86, 1.44, .18)], [.18, .12, .088, .062, .046, .030]),
           ([(0, 1.2, 0), (.06, 1.62, -.16), (-.08, 1.98, -.26), (.08, 2.26, -.28), (.24, 2.22, -.24), (.20, 2.10, -.22)], [.18, .125, .090, .065, .046, .030]),
           ([(.02, .95, .05), (.12, 1.28, .38), (-.06, 1.52, .62), (-.26, 1.50, .72), (-.28, 1.38, .70)], [.15, .092, .066, .046, .030]),
           ([(.55, 1.58, .14), (.62, 1.86, -.14), (.52, 2.10, -.26)], [.062, .046, .026]), ([(-.5, 1.70, .02), (-.55, 1.98, -.18), (-.70, 2.14, -.22)], [.062, .046, .026])]
    raiz = [polycapsule([(0, .25, 0), (np.cos(a) * .32, .10, np.sin(a) * .32), (np.cos(a + .3) * .60, .02, np.sin(a + .3) * .60)], [.20, .13, .06], .06) for a in (0.2, 1.4, 2.7, 3.9, 5.2)]
    tr = sunion(.12, polycapsule(tw, [.36, .27, .23, .22, .19], .10), *raiz, *[polycapsule(p, r, .05) for p, r in ram])
    def corteza(P):
        a = np.arctan2(P[:, 2], P[:, 0]); k = smooth(1.5, .9, P[:, 1])
        return tr(P) + .016 * np.sin(a * 6 + P[:, 1] * 7) * k
    ar = lambda P: np.maximum(corteza(P), -P[:, 1]); m = esc(ar, (-1.2, -.02, -.8), (1.2, 2.5, 1.0), .026, 2100, '#ffffff', .55).ao(ar, .7)
    M['arbol'] = m
    # ── techo a dos aguas y su pintura derretida (frente en +Z; ancho 3.6, alto 1.35, fondo 1.9)
    def agua(g, zz, r):
        n1 = np.array([1.25, 1.75]) / np.hypot(1.25, 1.75)
        def f(P):
            x, y, z = np.abs(P[:, 0]), P[:, 1], np.abs(P[:, 2])
            up = x * n1[0] + (y - 1.28) * n1[1] - g; lo = -(x * n1[0] + (y - .98) * n1[1]); fin = x - 1.80 - g
            q = np.maximum.reduce([up, lo - g * .3, fin, z - zz - g]); k = [up + r, lo - g * .3 + r, fin + r, z - zz - g + r]
            return np.where(q > -r, np.sqrt(sum(np.maximum(v, 0) ** 2 for v in k)) - r, q)
        return f
    te0 = agua(0, .95, .06)
    te = lambda P: te0(P) - .030 * ((np.abs(P[:, 0]) * 3.2) % 1) * (np.abs(P[:, 2]) < .93)
    M['casa/techo'] = esc(te, (-2, -.3, -1.1), (2, 1.5, 1.1), .050, 420, '#ffffff', .5)
    pend = lambda x: 1.22 - abs(x) * .714
    xs = [-1.72, -1.46, -1.20, -.93, -.66, -.38, -.10, .20, .47, .74, 1.02, 1.30, 1.56, 1.76]
    dg = gotas(rng, xs, .98, pend, .16, .62, .070, .105, .09)
    lim = lambda P: np.abs(P[:, 0]) - (.92 + .26 * np.sin(P[:, 2] * 6.3 + np.sign(P[:, 0]) * 1.1) + .14 * np.sin(P[:, 2] * 13 + 2))
    co = sinter(.05, sinter(.05, agua(.060, .97, .10), lambda P: (lambda w: -(P[:, 1] - w))(1.10 - np.abs(P[:, 0]) * .714 + .05 * np.sin(P[:, 0] * 7))), lambda P: smin(lim(P), .70 - P[:, 2], .12))
    pt = sunion(.08, co, dg); M['casa/pintura'] = esc(pt, (-2.1, -.8, -1.2), (2.1, 1.6, 1.25), .050, 1500, '#ffffff', .13).ao(union(te, pt), .4)
    # ── tira de escurridos (2 m): para bardas, bardita y orillas
    xs = [-.92, -.71, -.47, -.24, 0, .25, .46, .70, .92]
    ti = sunion(.07, rbox((0, 0, 0), (1.02, .055, .085), .05), gotas(rng, xs, .035, 0, .10, .46, .050, .074, .07))
    M['goteo'] = esc(ti, (-1.1, -.6, -.2), (1.1, .1, .2), .036, 380, '#ffffff', .13)
    # ── letras globo «SPOOKY» (alto 1 cada una) y su contorno de grafiti
    x = 0; fr = []; fo = []
    for i, ch in enumerate('SPOOKY'):
        g = [.07, -.05, .06, -.04, .05, -.06][i]; dy = [0, .05, -.03, .04, -.02, .05][i]; f = letra(ch, .165)
        a = esc(f, (-.8, -.4, -.3), (.8, 1.3, .3), .019, 760, '#ffffff', .13); a.ao(f, .5); a.transform((x, dy, 0), (0, 0, g)); fr.append(a)
        f2 = (lambda h: lambda P: h(P * [1, 1, 0]) + 0)(letra(ch, .285)); f3 = lambda P, h=f2: smax(h(P), np.abs(P[:, 2]) - .06, .05)
        b = esc(f3, (-.9, -.5, -.15), (.9, 1.4, .15), .040, 200, '#ffffff', .5); b.transform((x, dy, -.14), (0, 0, g)); fo.append(b)
        x += .90 if ch in 'SPOO' else .88
    for m in fr + fo: m.v[:, 0] -= (x - .88) / 2
    M['letras/frente'] = merge(*fr); M['letras/fondo'] = merge(*fo)
    # ── nube, corazón, calabaza con cuernitos y vela
    nu = sunion(.16, *[ellipsoid(c, r) for c, r in [((0, .28, 0), (.46, .36, .26)), ((-.52, .20, 0), (.36, .26, .22)), ((.50, .22, .02), (.40, .28, .22)), ((-.98, .10, 0), (.26, .16, .16)), ((1.0, .10, 0), (.28, .17, .16)), ((.18, .14, .10), (.6, .16, .22))]])
    nu2 = lambda P: np.maximum(nu(P), -.0 - P[:, 1]); M['nube'] = esc(nu2, (-1.4, -.05, -.4), (1.4, .8, .4), .030, 560, '#ffffff', .7)
    def cora(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        return smin(ellipsoid((.20, .17, 0), (.245, .235, .17))(np.stack([x, y, z], 1)), xf(ellipsoid((0, 0, 0), (.150, .36, .15)), (.135, -.055, 0), (0, 0, -.62))(np.stack([x, y, z], 1)), .10)
    M['corazon'] = esc(cora, (-.6, -.6, -.3), (.6, .6, .3), .030, 300, '#ffffff', .15)
    def cala(P):
        a = np.arctan2(P[:, 2], P[:, 0]); return ellipsoid((0, .27, 0), (.36, .275, .36))(P) + .020 * (1 - np.abs(np.cos(a * 4))) ** 1.5 - .008
    cb = lambda P: np.maximum(cala(P), -P[:, 1]); ta = polycapsule([(0, .50, 0), (.02, .60, .0), (.09, .68, .02)], [.055, .045, .035], .03)
    ca = esc(cb, (-.45, -.02, -.45), (.45, .65, .45), .032, 480, '#ffffff', .34).ao(cb, .6); ct = esc(ta, (-.1, .4, -.1), (.2, .8, .1), .014, 160, '#5fd6a4', .5)
    M['calabaza'] = merge(ca, ct)
    ve = sunion(.03, cil((0, .22, 0), .085, .22, .03), gotas(rng, [-.05, .03, .065], .06, .40, .10, .26, .022, .032, .03), ellipsoid((0, .02, 0), (.14, .04, .14)))
    vv = lambda P: np.maximum(ve(P), -P[:, 1]); M['vela'] = esc(vv, (-.2, -.02, -.2), (.2, .5, .2), .017, 260, '#ffffff', .4)
    pack(os.path.join(OUT, 'arena_panteon'), M, {})


# ══ CAFÉ LA CAFEÍNA ══════════════════════════════════════════
def cafe():
    M = {}; rng = np.random.default_rng(5); TAU = np.pi * 2
    # ── tazón (radio con asa 1.1, alto 1.5) y su plato
    R = lambda y: .70 + .16 * smooth(.02, .85, y)
    fuera = lambda P: smax(rho(P) - R(P[:, 1]), np.abs(P[:, 1] - .80) - .70, .10)
    dentro = lambda P: smax(rho(P) - (R(P[:, 1]) - .105), .55 - P[:, 1], .10)
    asa = lambda P: np.hypot(np.hypot((P[:, 0] - .80) * 1.25, (P[:, 1] - .84) * .92) - .34, P[:, 2] * .72) - .082
    asa2 = lambda P: smax(asa(P), .74 - P[:, 0], .02)
    tz = lambda P: smax(smin(fuera(P), asa2(P), .07), -dentro(P), .035)
    M['taza/cuerpo'] = esc(tz, (-1, .0, -1), (1.3, 1.6, 1), .036, 2600, '#ffffff', .16).ao(tz, .7)
    M['taza/chica'] = esc(tz, (-1, .0, -1), (1.3, 1.6, 1), .075, 560, '#ffffff', .16).ao(tz, .7)
    pl = lambda P: smax(np.abs(P[:, 1] - (.055 + .10 * smooth(.62, 1.08, rho(P)))) - .034, rho(P) - 1.08, .04)
    M['taza/plato'] = esc(pl, (-1.2, -.02, -1.2), (1.2, .25, 1.2), .040, 760, '#ffffff', .18).ao(union(pl, fuera), .8)
    # ── dona (radio 1, alto .62): masa y glaseado que escurre
    ma = lambda P: np.hypot(np.hypot(P[:, 0], P[:, 2]) - .64, (P[:, 1] - .31) * 1.12) - .345
    mm = lambda P: ma(P) + .022 * np.exp(-((P[:, 1] - .30) / .05) ** 2)
    M['dona/masa'] = esc(mm, (-1.1, -.1, -1.1), (1.1, .75, 1.1), .042, 900, '#ffffff', .62).ao(mm, .5)
    def borde(P):
        an = np.arctan2(P[:, 2], P[:, 0]); r = rho(P); w = .055 * np.sin(an * 5 + .6) + .05 * np.sin(an * 9 + 2) + .03 * np.sin(an * 14)
        return np.where(r > .64, .33 + w, .40 + w * .6) - P[:, 1]
    gl = lambda P: smax(ma(P) - .045, borde(P), .07); M['dona/glaseado'] = esc(gl, (-1.2, .05, -1.2), (1.2, .85, 1.2), .038, 1300, '#ffffff', .13).ao(union(mm, gl), .3)
    # ── concha (pan dulce): bollo y pasta de azúcar con surcos
    bo = lambda P: smax(ellipsoid((0, .16, 0), (1, .56, 1))(P), -P[:, 1], .10); M['concha/pan'] = esc(bo, (-1.1, -.05, -1.1), (1.1, .8, 1.1), .050, 520, '#ffffff', .7).ao(bo, .5)
    def surco(P):
        x, z = P[:, 0], P[:, 2] - .95; an = np.arctan2(x, -z); k = np.abs(((an / .30) + .5) % 1 - .5) * .30 * np.hypot(x, z)
        an2 = np.arctan2(P[:, 2], x); return np.exp(-(k / .030) ** 2)
    pa = lambda P: smax(ellipsoid((0, .16, 0), (1.03, .615, 1.03))(P), .30 + .02 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 11) - P[:, 1], .05) + .040 * surco(P)
    M['concha/pasta'] = esc(pa, (-1.1, .2, -1.1), (1.1, .85, 1.1), .042, 1200, '#ffffff', .75).ao(pa, .9)
    # ── grano de café gordo (largo 1)
    gr = lambda P: ellipsoid((0, .24, 0), (.50, .25, .36))(P) + .060 * np.exp(-((P[:, 2] - .055 * np.sin(P[:, 0] * 6.5)) / .032) ** 2) * (P[:, 1] > .2)
    g2 = lambda P: smax(gr(P), .02 - P[:, 1], .05); M['grano'] = esc(g2, (-.6, -.05, -.45), (.6, .6, .45), .028, 520, '#ffffff', .34).ao(g2, 1)
    # ── raja de canela (largo 2, dos rollitos; la espiral de la punta se dibuja)
    ca = lambda P: sunion(.03, rcyl((0, .19, -.155), .185, 1.0, .03, 0), rcyl((0, .19, .155), .185, 1.0, .03, 0))(P) + .035 * np.exp(-(P[:, 2] / .035) ** 2) + .008 * np.sin(np.arctan2(P[:, 1] - .19, np.abs(P[:, 2]) - .155) * 7 + P[:, 0] * 1.5)
    M['canela'] = esc(ca, (-1.1, -.05, -.45), (1.1, .45, .45), .042, 520, '#ffffff', .8).ao(ca, 1)
    # ── cuchara (largo 5)
    cu = sunion(.10, lambda P: smax(ellipsoid((-1.85, .20, 0), (.72, .20, .48))(P), -ellipsoid((-1.85, .34, 0), (.63, .24, .40))(P), .03), lambda P: xf(superell((.75, .16, 0), (1.85, .055, .11), 3), (0, 0, 0), (0, 0, 0))(P), ellipsoid((2.35, .16, 0), (.36, .065, .20)))
    M['cuchara'] = esc(cu, (-2.7, -.05, -.55), (2.8, .5, .55), .036, 1100, '#ffffff', .2)
    # ── copete de espuma / crema
    es = sunion(.10, *[sphere((np.cos(a) * r, .10 + .05 * (i % 3), np.sin(a) * r * .8), .20 + .06 * (i % 2)) for i, (a, r) in enumerate([(0, 0), (.4, .34), (1.5, .36), (2.6, .38), (3.8, .33), (5.0, .36)])])
    es2 = lambda P: np.maximum(es(P), -P[:, 1]); M['espuma'] = esc(es2, (-.8, -.02, -.8), (.8, .6, .8), .055, 300, '#ffffff', .7).ao(es2, .5)
    # ── jarra de vidrio (la que sirve): vidrio aparte, asa y collar
    vr = lambda y: .50 - .20 * smooth(.45, .95, y) + .07 * smooth(1.0, 1.18, y) - .06 * smooth(.16, .0, y)
    ja = lambda P: smax(smax(rho(P) - vr(P[:, 1]), np.abs(P[:, 1] - .59) - .59, .05), -smax(rho(P) - vr(P[:, 1]) + .045, .05 - P[:, 1], .05), .01)
    pico = lambda P: smin(ja(P), smax(xf(ellipsoid((0, 0, 0), (.17, .11, .12)), (-.36, 1.12, 0), (0, 0, .5))(P), -(rho(P) - .29), .03), .04)
    M['jarra/vidrio'] = esc(pico, (-.7, -.02, -.7), (.7, 1.3, .7), .034, 1100, '#ffffff', .05)
    jl = lambda P: smax(rho(P) - vr(P[:, 1]) + .06, np.abs(P[:, 1] - .40) - .33, .04); M['jarra/cafe'] = esc(jl, (-.6, 0, -.6), (.6, .9, .6), .045, 300, '#ffffff', .1)
    jc = union(lambda P: smax(np.abs(rho(P) - .345) - .035, np.abs(P[:, 1] - .98) - .075, .02), polycapsule([(.34, .98, 0), (.62, 1.04, 0), (.80, .92, 0), (.82, .60, 0), (.72, .32, 0), (.52, .22, 0)], [.06, .065, .07, .07, .06, .05], .05))
    M['jarra/asa'] = esc(jc, (-.5, .1, -.5), (1.0, 1.2, .5), .032, 620, '#ffffff', .25)
    # ── MÁQUINA DE ESPRESSO (ancho 5, alto 3.7, frente a +Z)
    cuerpo = sunion(.12, superell((0, 2.45, -.15), (2.45, .82, .98), 5), superell((-2.12, 1.25, -.25), (.30, 1.28, .82), 5), superell((2.12, 1.25, -.25), (.30, 1.28, .82), 5), superell((0, 1.35, -.80), (2.2, 1.1, .28), 6))
    cc = lambda P: smax(cuerpo(P), .10 - P[:, 1], .05); m = esc(cc, (-2.7, 0, -1.4), (2.7, 3.5, 1.1), .062, 2000, '#ffffff', .22).ao(cc, .9); M['maquina/cuerpo'] = m
    base = superell((0, .22, .10), (2.62, .24, 1.05), 6); rej = lambda P: smax(base(P), -rbox((0, .52, .25), (1.72, .16, .72), .04)(P), .03)
    patas = union(*[rcyl((x, .03, z), .16, .06, .02) for x in (-2.2, 2.2) for z in (-.6, .8)])
    grupos = []; negros = []
    for x in (-.95, .95):
        grupos += [rcyl((x, 1.66, .42), .36, .16, .05), rcyl((x, 1.44, .42), .30, .10, .03), capsule((x, 1.36, .42), (x, 1.24, .42), .20, .14), capsule((x - .10, 1.16, .46), (x - .12, 1.06, .50), .05, .042), capsule((x + .10, 1.16, .46), (x + .12, 1.06, .50), .05, .042)]
        negros += [capsule((x, 1.36, .66), (x, 1.30, 1.36), .080, .115)]
    vara = [polycapsule([(s * 1.86, 1.95, .62), (s * 1.92, 1.80, .98), (s * 1.82, 1.2, 1.05), (s * 1.74, .78, .98)], [.055, .05, .045, .035], .03) for s in (-1, 1)]
    perillas = [rcyl((x, 2.42, .86), .20, .10, .04, 2) for x in (-1.7, 1.7)]
    riel = [polycapsule([(-2.2, 3.56, .60), (2.2, 3.56, .60)], [.05, .05]), polycapsule([(-2.2, 3.56, -.9), (2.2, 3.56, -.9)], [.05, .05])] + [capsule((s * 2.2, 3.56, -.9), (s * 2.2, 3.56, .6), .05) for s in (-1, 1)] + [capsule((x, 3.2, .60), (x, 3.56, .60), .042) for x in (-2.2, -.75, .75, 2.2)]
    cr = union(rej, patas, *grupos, *vara, *riel, rbox((0, 2.62, .80), (1.28, .05, .06), .03)); m = esc(cr, (-2.8, 0, -1.3), (2.8, 3.7, 1.5), .050, 3600, '#ffffff', .2).ao(union(cr, cc), .8); M['maquina/cromo'] = m
    ng = union(*negros, *perillas, capsule((-1.74, .86, .98), (-1.75, 1.0, 1.0), .06), capsule((1.74, .86, .98), (1.75, 1.0, 1.0), .06)); M['maquina/negro'] = esc(ng, (-2.4, .4, .3), (2.4, 2.9, 1.7), .044, 560, '#ffffff', .35)
    pack(os.path.join(OUT, 'arena_cafe'), M, {})


if __name__ == '__main__':
    que = sys.argv[1:] or ['estudio', 'panteon', 'cafe']
    for q in que: globals()[q]()
