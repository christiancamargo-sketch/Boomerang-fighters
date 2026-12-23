"""JEFES: grandes, de silueta única. Frente = +Z, metros reales. Brazos y patas cuelgan en -Y (cinemática inversa)."""
from elenco_base import *

NEON, NEGRO, ROJO = '#ccff00', '#17161b', '#cf4b38'
rng = np.random.default_rng


def ruido(P, s, k=1.0):
    """Ondulado suave barato, −1..1."""
    a = P * s
    return (np.sin(a[:, 0] * 1.7 + 1.3 * np.sin(a[:, 1] * 1.1 + k)) + np.sin(a[:, 1] * 1.9 + 1.7 * np.sin(a[:, 2] * 1.3 + 2 * k)) + np.sin(a[:, 2] * 1.6 + 1.1 * np.sin(a[:, 0] * 1.4 + 3 * k))) / 3


def brazo(F, x, y, z, L1, L2, r, col, padre='cuerpo', rough=.5, anillos=0, r2=None, tris=260):
    """Brazo de manguera: hueso hombro → codo → mano, colgando."""
    F.hueso('hombroL', padre, x, y, z); F.hueso('codoL', 'hombroL', x, y - L1, z); F.hueso('manoL', 'codoL', x, y - L1 - L2, z)
    F.hueso('hombroR', padre, -x, y, z); F.hueso('codoR', 'hombroR', -x, y - L1, z); F.hueso('manoR', 'codoR', -x, y - L1 - L2, z)
    r2 = r2 or r * .92; on = (lambda f: (lambda P: f(P) - .012 * np.cos(P[:, 1] * anillos))) if anillos else (lambda f: f)
    F.pieza('brazo1', on(capsule((x, y, z), (x, y - L1, z), r, (r + r2) / 2)), 'hombroL', col, rough, tris, res=46, espejo='hombroR')
    F.pieza('brazo2', on(capsule((x, y - L1, z), (x, y - L1 - L2, z), (r + r2) / 2, r2)), 'codoL', col, rough, tris, res=46, espejo='codoR')


@figura
def borrabardas(F):
    h = F.hueso; AMB, MET, GOM = '#ffb21a', '#a9aeb8', '#34343b'
    h('root', None, 0, 0, 0); h('cadera', 'root', 0, .72, 0); h('cuerpo', 'cadera', 0, .74, 0); h('tapa', 'cuerpo', 0, 2.40, -1.06); h('asa', 'cuerpo', 0, 2.04, 0)
    h('rodillo', 'root', 0, 1.34, 1.06); h('cilindro', 'rodillo', 0, .44, 1.40); h('chorro2', 'cuerpo', 0, 2.30, 0); h('chorro3', 'cuerpo', 0, 2.30, 0)
    out = cono((0, 1.52, 0), .84, 1.10, .80, .07); hue = cono((0, 1.78, 0), .80, 1.03, .72, .04); rad = lambda y: .84 + (y - .72) / 1.6 * .26
    rib = lambda P: -.028 * (np.exp(-((P[:, 1] - 2.02) / .035) ** 2) + np.exp(-((P[:, 1] - .98) / .035) ** 2))
    F.pieza('cubeta', lambda P: np.maximum(sunion(.03, lambda Q: out(Q) + rib(Q), torus((0, 2.30, 0), 1.105, .062))(P), -hue(P)), 'cuerpo', MET, .26, 1100, res=60)
    F.pieza('pintura', lambda P: superell((0, 2.13, 0), (1.03, .10, 1.03), 2.3)(P) + .022 * np.sin(P[:, 0] * 5 + 1) * np.sin(P[:, 2] * 4.4), 'cuerpo', '#99a0ac', .16, 320, res=44)
    def chorros(L, g=.085, arcos=None):
        """Pintura que se desborda: collar sobre el borde (todo o por arcos) + lenguas que escurren."""
        fs = []
        for a, lar, w in L:
            a = np.radians(a); s, c = np.sin(a), np.cos(a); y1 = 2.30; yb = y1 - lar; rb = rad(yb) + .02
            fs.append(polycapsule([(s * 1.10, y1, c * 1.10), (s * (rad(y1 - lar * .45) + .045), y1 - lar * .45, c * (rad(y1 - lar * .45) + .045)), (s * rb, yb, c * rb)], [g * w * 1.45, g * w * .82, g * w * 1.22], .05))
        ang = lambda P: np.degrees(np.arctan2(P[:, 0], P[:, 2]))
        col = lambda P: torus((0, 2.315, 0), 1.10, .098)(P) + .018 * np.sin(np.radians(ang(P)) * 9)
        if arcos: cc = lambda P: np.maximum(col(P), np.minimum.reduce([(np.abs((ang(P) - m + 180) % 360 - 180) - h) * .019 for m, h in arcos]))
        else: cc = col
        return sunion(.09, cc, *fs)
    F.pieza('chorros', chorros([(16, .20, .9), (30, .34, 1), (44, .66, 1.1), (60, .30, 1), (-14, .16, .8), (-36, .44, 1), (-54, .86, 1.15), (100, .5, 1.1), (142, .42, 1), (-118, .62, 1.1), (-146, .36, 1), (168, .15, .8), (-170, .13, .8)]), 'cuerpo', '#99a0ac', .16, 1000, res=66)
    F.pieza('chorro2', chorros([(40, .50, 1.2), (52, .92, 1.25), (66, .60, 1.1), (-100, .5, 1.1), (-86, 1.05, 1.2), (-72, .6, 1.2), (128, .7, 1.1)], .10, [(52, 24), (-86, 25), (128, 9)]), 'chorro2', '#ff2f87', .08, 620, res=66)
    F.pieza('chorro3', chorros([(-32, .52, 1.2), (-46, .98, 1.25), (86, .66, 1.2), (100, 1.0, 1.2), (-132, .84, 1.2), (-120, .5, 1.1), (26, .3, 1.1)], .104, [(-39, 17), (93, 18), (-126, 17), (26, 8)]), 'chorro3', '#16c4e4', .08, 620, res=66)
    # tapa: gorra y ceja a la vez
    tp = sunion(.03, rcyl((0, 2.44, 0), 1.17, .045, .04), anillo((0, 2.38, 0), 1.14, .085, .045, .03), torus((0, 2.49, 0), .84, .035), cono((0, 2.50, 0), .46, .38, .055, .04))
    F.pieza('tapa', tp, 'tapa', AMB, .34, 900, res=66)
    F.calca('tapa', tp, 'tapa', (0, 2.6, .0), (0, 1, 0), 1.50, 1.50, 'tapa_borra', 8, 8, up=(0, 0, -1), lejos=.8)
    F.pieza('bisagra', rcyl((0, 2.36, -1.12), .085, .26, .03, 0), 'cuerpo', GOM, .5, 120, res=30)
    F.ojos('cuerpo', .41, 2.44, .50, .36, iris='#f59a00', parp='#a3a9b4')
    # el asa hace de sonrisa
    A = [(1.20, 2.04, 0), (1.16, 1.60, .52), (.78, 1.16, .92), (.32, .99, 1.09), (-.32, .99, 1.09), (-.78, 1.16, .92), (-1.16, 1.60, .52), (-1.20, 2.04, 0)]
    F.pieza('asa', spline(A, [.036] * 8, 0, 5), 'asa', '#e9edf2', .15, 380, res=70)
    F.pieza('mango_asa', spline([(.42, 1.0, 1.06), (0, .965, 1.12), (-.42, 1.0, 1.06)], [.085, .095, .085], 0, 5), 'asa', AMB, .4, 200, res=44)
    F.pieza('pernos', mirror(rcyl((1.14, 2.04, 0), .12, .09, .03, 0)), 'cuerpo', GOM, .4, 240, res=70)
    F.calca('frente', out, 'cuerpo', (0, 1.60, .9), (0, -.13, 1), 1.34, .66, 'et_borra', 10, 4)
    # espalda: el sticker INKCAP que alguien le pegó (punto débil)
    F.hueso('blanco', 'cuerpo', 0, 1.55, -1.0)
    bl = lambda P: np.maximum(np.maximum(grow(out, .055)(P), P[:, 2]), np.hypot(P[:, 0], P[:, 1] - 1.55) - .60)
    F.pieza('blanco', bl, 'blanco', NEON, .4, 420, res=44, luz=1)
    F.calca('blanco', bl, 'blanco', (0, 1.55, -1.0), (0, 0, -1), 1.08, 1.08, 'diana_inkcap', 12, 8, off=.02)
    brazo(F, 1.10, 1.92, .06, .80, .76, .155, GOM, anillos=58, tris=340); F.pieza('hombro', sphere((1.08, 1.94, .06), .23), 'cuerpo', AMB, .35, 200, res=30, espejo='cuerpo')
    F.ref('comun/puno', 'manoL', 1.75, AMB); F.ref('comun/puno', 'manoR', 1.75, AMB, x=1)
    h('piernaL', 'cadera', .44, .80, 0); h('piernaR', 'cadera', -.44, .80, 0)
    F.pieza('pierna', capsule((.44, .80, 0), (.46, .30, 0), .19, .17), 'piernaL', GOM, .5, 160, res=30, espejo='piernaR')
    F.pieza('bota', lambda P: np.maximum(sunion(.06, superell((.47, .17, .12), (.27, .19, .40), 2.6), rcyl((.46, .34, -.02), .235, .10, .05))(P), .07 - P[:, 1]), 'piernaL', AMB, .4, 320, res=40, espejo='piernaR')
    F.pieza('suela', lambda P: np.maximum(superell((.47, .05, .12), (.295, .10, .43), 3)(P), np.maximum(-P[:, 1], P[:, 1] - .085)), 'piernaL', GOM, .7, 140, res=36, espejo='piernaR')
    # el rodillo
    F.pieza('mango', sunion(.02, capsule((0, 1.92, .74), (0, 1.02, 1.27), .098, .085), sphere((0, 1.94, .73), .125)), 'rodillo', AMB, .35, 260, res=44)
    F.pieza('varilla', spline([(0, 1.06, 1.25), (0, .93, 1.44), (.22, .92, 1.62), (1.0, .92, 1.62), (1.34, .86, 1.58), (1.40, .56, 1.46), (1.34, .44, 1.40), (1.1, .44, 1.40)], [.05] * 8, 0, 5), 'rodillo', '#e9edf2', .15, 460, res=70)
    an = lambda P: np.arctan2(P[:, 1] - .44, P[:, 2] - 1.40)
    cil = lambda P: rcyl((0, .44, 1.40), .40, 1.17, .10, 0)(P) - .020 * np.sin(P[:, 0] * 17 + 1.5 * np.sin(an(P) * 3)) * np.sin(an(P) * 9 + P[:, 0] * 2)
    moj = lambda P: smooth(-.12, .12, np.sin(an(P) * 1 + .8 * np.sin(P[:, 0] * 2.7)) + .35 * np.sin(P[:, 0] * 6.1 + an(P) * 2))
    F.pieza('cilindro', cil, 'cilindro', '#ece6d8', .85, 1500, paso=.030, tinte=lambda P: (moj(P), srgb('#99a0ac')), lim=(V(-1.25, -.06, .9), V(1.25, .94, 1.9)))
    F.pieza('topes', mirror(rcyl((1.19, .44, 1.40), .25, .05, .03, 0)), 'cilindro', AMB, .35, 260, res=70)


def mapa(f, m):
    return lambda P: f(m(P))


@figura
def zumbona(F):
    """Máquina de tatuar con patas: bobinas-ojos, tubo de mosquito y la panza llena de tinta."""
    h = F.hueso; CIR, COB, LAT, ACE, TUR, ROSA = '#6b2f86', '#d9773a', '#f2b437', '#c9d0da', '#16b8b0', '#ff2f87'
    h('root', None, 0, 0, 0); h('cuerpo', 'root', 0, 1.62, 0); h('ceja', 'cuerpo', 0, 2.26, .10); h('tornillo', 'cuerpo', 0, 2.40, .15)
    h('tubo', 'cuerpo', 0, 1.42, .92); h('aguja', 'tubo', 0, .62, 1.13); h('magnum', 'tubo', 0, .62, 1.13); h('tanque', 'cuerpo', 0, 1.80, -.42); h('alaL', 'cuerpo', .22, 2.18, -.45); h('alaR', 'cuerpo', -.22, 2.18, -.45)
    # chasis gordo
    ch = sunion(.12, rbox((0, 1.36, .22), (.74, .13, .72), .12), rbox((0, 1.80, -.30), (.60, .52, .17), .15), mirror(capsule((.62, 1.42, -.2), (.60, 1.45, .75), .15)))
    F.pieza('chasis', ch, 'cuerpo', CIR, .24, 1000, res=60)
    ang = lambda P: np.arctan2(P[:, 1] - 1.80, np.abs(P[:, 0]) - .43)
    F.pieza('bobinas', mirror(lambda P: rcyl((.43, 1.80, .36), .355, .44, .03, 2)(P) - .016 * np.cos(P[:, 2] * 62)), 'cuerpo', COB, .2, 1300, res=74, luz=2, ao=1)
    F.pieza('rondanas', mirror(union(rcyl((.43, 1.80, .80), .425, .055, .035, 2), rcyl((.43, 1.80, -.07), .425, .045, .035, 2))), 'cuerpo', '#26202d', .4, 620, res=74)
    F.pieza('aros', mirror(torus((.43, 1.80, .845), .335, .036, 2)), 'cuerpo', LAT, .16, 420, res=74)
    F.ojos('cuerpo', .43, 1.80, .66, .315, iris=TUR, parp=CIR)
    # barra-ceja con resorte
    F.pieza('ceja', sunion(.03, rbox((0, 2.30, .62), (.86, .085, .20), .07), rbox((0, 2.30, .22), (.20, .055, .34), .04)), 'ceja', ACE, .16, 420, res=54)
    F.pieza('poste', sunion(.05, rbox((0, 2.42, -.26), (.17, .28, .13), .08), rbox((0, 2.66, .02), (.15, .10, .40), .08)), 'cuerpo', CIR, .24, 380, res=44)
    F.pieza('tornillo', sunion(.015, rcyl((0, 2.64, .28), .062, .26, .02), rcyl((0, 2.92, .28), .16, .07, .03)), 'tornillo', LAT, .18, 300, res=40)
    F.pieza('prensa', sunion(.04, rcyl((0, 1.40, .96), .235, .16, .05), rbox((0, 1.38, .72), (.17, .12, .24), .06)), 'cuerpo', CIR, .24, 320, res=40)
    F.pieza('mariposa', mirror(sunion(.02, capsule((.22, 1.40, .98), (.36, 1.40, 1.0), .045), ellipsoid((.43, 1.44, 1.01), (.085, .125, .045)))), 'cuerpo', LAT, .18, 260, res=60)
    # tubo: agarre de goma y punta de acero (pico de mosquito), esculpido vertical y luego inclinado
    incl = lambda f: xf(f, (0, 1.42, .92), (-.26, 0, 0))
    F.pieza('grip', incl(lambda P: sunion(.02, rcyl((0, -.36, 0), .175, .34, .05), torus((0, -.06, 0), .165, .05), torus((0, -.66, 0), .165, .05))(P) - .010 * np.cos(P[:, 1] * 52)), 'tubo', TUR, .55, 700, res=56)
    F.pieza('punta', incl(cono((0, -.86, 0), .055, .125, .20, .015)), 'tubo', ACE, .14, 200, res=34)
    F.pieza('aguja', incl(capsule((0, -1.02, 0), (0, -1.42, 0), .030, .006)), 'aguja', '#f3f6fa', .1, 90, res=40)
    F.pieza('agujas', incl(union(*[capsule((x, -1.0, z), (x * 1.5, -1.36, z * 1.5), .026, .006) for x, z in ((.075, 0), (-.075, 0), (0, .075), (0, -.075))])), 'magnum', '#f3f6fa', .1, 200, res=44)
    # panza-tanque: tinta que brilla entre bandas
    tq = ellipsoid((0, 1.98, -1.12), (.66, .60, .84))
    ban = lambda P: smooth(.05, .02, np.abs(((P[:, 2] + 1.12) / .36 + 50.5) % 1 - .5) - .16)
    F.pieza('tanque', tq, 'tanque', '#54123c', .08, 700, res=54, luz=1)
    F.pieza('bandas', lambda P: np.maximum(grow(tq, .030)(P), np.abs(((P[:, 2] + 1.12) / .42 + 50.5) % 1 - .5) * .42 - .085), 'tanque', CIR, .24, 1000, res=66)
    F.pieza('tapon', sunion(.03, rcyl((0, 2.02, -1.95), .20, .10, .04, 2), rcyl((0, 1.98, -.36), .26, .12, .04, 2)), 'tanque', LAT, .18, 320, res=60)
    F.pieza('ala', lambda P: np.maximum(sunion(.03, xf(xf(prisma(lambda x, y: (np.hypot(x / .42, y / .80) - 1) * .42, 0, .042, .035), (0, 0, 0), (np.pi / 2, 0, 0)), (.80, 2.42, -1.02), (.16, .70, .30)), capsule((.22, 2.20, -.45), (.5, 2.24, -.7), .035))(P), -9 + 0 * P[:, 0]), 'alaL', '#d3c4ff', .25, 300, res=54, espejo='alaR')
    F.calca('placa', tq, 'tanque', (0, 2.5, -1.12), (0, 1, -.1), .78, .30, 'placa_zumb', 7, 4, up=(0, 0, -1), lejos=.6, off=.036)
    # cola de cable con clavija
    p = 'tanque'; z = -2.0
    for i in range(5): h(f'cola{i}', p, 0, 1.96 - i * .02, z); p = f'cola{i}'; z -= .40
    F.pieza('cable', capsule((0, 0, .02), (0, 0, -.42), .072), 'root', '#26202d', .4, 110, res=30, inst=[(f'cola{i}', 0) for i in range(4)], grupo='cable')
    F.pieza('clavija', sunion(.03, rbox((0, 0, -.20), (.17, .11, .17), .06), rcyl((0, 0, -.02), .10, .06, .02, 2)), 'root', LAT, .3, 200, res=34, inst=[('cola4', 0)], grupo='clav')
    F.pieza('patitas', mirror(rbox((.085, 0, -.47), (.022, .055, .13), .015)), 'root', ACE, .15, 80, res=40, inst=[('cola4', 0)], grupo='clav')
    # seis patas (cinemática inversa): fémur ciruela, tibia de acero
    fe, ti = [], []
    for i, (zz, zc) in enumerate(((.62, 0), (.08, 0), (-.46, 0))):
        for q, sg in (('L', 1), ('R', -1)):
            h(f'fem{q}{i}', 'cuerpo', sg * .66, 1.40, zz); h(f'tib{q}{i}', f'fem{q}{i}', sg * .66, 1.40 - 1.05, zz); fe.append((f'fem{q}{i}', 0)); ti.append((f'tib{q}{i}', 0))
    F.pieza('femur', sunion(.04, capsule((0, 0, 0), (0, -1.05, 0), .15, .105), sphere((0, 0, 0), .19)), 'root', CIR, .24, 260, res=44, inst=fe, grupo='fem')
    F.pieza('rodilla', sunion(.02, sphere((0, 0, 0), .165), rcyl((0, 0, 0), .10, .19, .03, 0)), 'root', LAT, .18, 180, res=30, inst=ti, grupo='rod')
    F.pieza('tibia', sunion(.03, capsule((0, -.05, 0), (0, -1.46, 0), .118, .070), capsule((0, -1.42, 0), (0, -1.48, 0), .118)), 'root', ACE, .16, 220, res=50, inst=ti, grupo='tib')
    F.suelta('dardo', sunion(.02, capsule((0, .30, 0), (0, -.55, 0), .045, .008), sphere((0, .36, 0), .13), *[rbox((sx * .09, .58, sz * .09), (.075 if sx else .014, .10, .075 if sz else .014), .01) for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1))]), ROSA, .2, 320, res=60, tinte=lambda P: (smooth(.24, .20, P[:, 1]), srgb('#eef2f7')))


@figura
def espresso(F):
    """Don Espresso: cafetera de las de antes, con bigote de espuma, manómetros por ojos y taza por bombín."""
    h = F.hueso; RED, CRO, LAT, NEG, CRE = '#d8222f', '#b4bfce', '#f2b437', '#1c1a1f', '#fff4df'
    h('root', None, 0, 0, 0); h('base', 'root', 0, 0, 0); h('torso', 'root', 0, .55, 0); h('sombrero', 'torso', 0, 2.72, -.05); h('cupula', 'torso', 0, 2.24, 0)
    h('bigL', 'torso', .04, 1.42, 1.20); h('bigR', 'torso', -.04, 1.42, 1.20); h('nariz', 'torso', 0, 1.66, 1.0); h('quijada', 'torso', 0, 1.12, 1.02)
    # base giratoria con patas de bola
    F.pieza('base', sunion(.03, rcyl((0, .32, 0), 1.30, .12, .08), rcyl((0, .50, 0), 1.10, .08, .05)), 'base', CRO, .12, 620, res=60)
    F.pieza('zocalo', rcyl((0, .32, 0), 1.335, .045, .03), 'base', RED, .2, 320, res=60)
    F.pieza('patas', union(*[sphere((np.sin(a) * 1.0, .14, np.cos(a) * 1.0), .15) for a in np.radians([60, 180, 300])]), 'base', LAT, .18, 360, res=60)
    # caldera
    cal = sunion(.06, superell((0, 1.40, 0), (1.06, .84, 1.06), 4.2), rcyl((0, 1.34, 0), 1.04, .72, .20))
    F.pieza('caldera', cal, 'torso', RED, .17, 1000, res=60, luz=4, ao=1)
    F.pieza('cinchos', union(torus((0, .68, 0), 1.06, .065), torus((0, 2.10, 0), 1.05, .070)), 'torso', CRO, .1, 520, res=60)
    dom = lambda P: np.maximum(ellipsoid((0, 2.20, 0), (1.02, .56, 1.02))(P), 2.17 - P[:, 1])
    F.pieza('cupula', dom, 'cupula', CRO, .10, 520, res=54)
    F.pieza('remaches', union(*[sphere((np.sin(a) * .80, 2.52, np.cos(a) * .80), .062) for a in np.linspace(0, 2 * np.pi, 9)[:-1]]), 'cupula', LAT, .18, 340, res=70)
    F.pieza('dentro', rcyl((0, 2.12, 0), .92, .05, .02), 'torso', '#3a1405', .3, 160, res=44)
    # manómetros-ojo
    for q, sg in (('L', 1), ('R', -1)): h('reloj' + q, 'torso', .44 * sg, 1.98, .90); h('aguja' + q, 'reloj' + q, .44 * sg, 1.98, .90); h('parp' + q, 'reloj' + q, .44 * sg, 1.98, .90)
    LO = dict(lim=(V(-.05, 1.45, .55), V(.95, 2.5, 1.4)))
    og = lambda f: xf(f, (.44, 1.98, .90), (-.24, .20, 0))
    F.pieza('bisel', og(sunion(.02, torus((0, 0, .11), .355, .062, 2), rcyl((0, 0, -.02), .365, .14, .04, 2))), 'relojL', LAT, .16, 460, res=46, espejo='relojR')
    F.pieza('caratula', og(rcyl((0, 0, .06), .335, .06, .02, 2)), 'relojL', '#fffaf0', .3, 160, res=40, espejo='relojR')
    F.pieza('pupila', og(sunion(.02, ellipsoid((0, 0, .145), (.145, .145, .045)), capsule((0, .02, .14), (0, .29, .13), .034, .012))), 'agujaL', NEG, .08, 260, paso=.014, espejo='agujaR', ao=0, **LO)
    F.pieza('brillo', og(union(ellipsoid((.05, .055, .182), (.045, .045, .015)), ellipsoid((-.045, -.05, .180), (.022, .022, .014)))), 'relojL', '#ffffff', .2, 120, paso=.008, espejo='relojR', ao=0, lim=(V(.25, 1.8, 1.0), V(.65, 2.2, 1.25)))
    F.pieza('parpado', og(sinter(.012, ellipsoid((0, 0, .08), (.375, .375, .20)), lambda P: np.maximum(np.maximum(-P[:, 1], -(ellipsoid((0, 0, .08), (.345, .345, .172))(P))), .07 - P[:, 2]))), 'parpL', RED, .2, 320, paso=.016, espejo='parpR', **LO)
    d = V(.20 * .97, .24, .95)
    F.calca('caratula', None, 'relojL', V(.44, 1.98, .90) + d / np.linalg.norm(d) * .127, d, .64, .64, 'manometro', espejo='relojR')
    # nariz = portafiltro; bigote de espuma
    F.pieza('grupo', sunion(.03, rcyl((0, 1.66, 1.04), .255, .13, .05, 2), rcyl((0, 1.66, 1.20), .19, .07, .03, 2)), 'nariz', CRO, .1, 360, res=40)
    F.pieza('mango', sunion(.03, xf(cono((0, .24, 0), .085, .150, .26, .07), (0, 1.66, 1.22), (np.pi / 2 - .12, 0, 0)), sphere((0, 1.70, 1.72), .155)), 'nariz', NEG, .3, 300, res=40)
    big = sunion(.05, spline([(.02, 1.42, 1.22), (.26, 1.36, 1.24), (.54, 1.34, 1.14), (.84, 1.44, .96), (1.02, 1.64, .84), (.98, 1.78, .86), (.88, 1.74, .92)], [.14, .20, .205, .165, .115, .08, .055], 0, 4), *[sphere(c, r) for c, r in (((.20, 1.30, 1.28), .12), ((.42, 1.42, 1.28), .13), ((.62, 1.27, 1.18), .11), ((.74, 1.45, 1.10), .11))])
    F.pieza('bigote', big, 'bigL', '#ffffff', .75, 760, res=50, espejo='bigR')
    # boca con quijada
    F.pieza('boca', superell((0, 1.06, .985), (.40, .20, .10), 3.4), 'torso', '#3a0b12', .3, 160, res=34, ao=0)
    F.pieza('dientes', union(*[rbox((x, 1.17, 1.075), (.055, .060, .03), .02) for x in (-.18, -.06, .06, .18)]), 'torso', CRE, .3, 200, res=40)
    F.pieza('quijada', sunion(.03, spline([(-.44, 1.10, .98), (-.34, .91, 1.07), (0, .86, 1.11), (.34, .91, 1.07), (.44, 1.10, .98)], [.055, .075, .085, .075, .055], 0, 5), superell((0, .86, 1.06), (.30, .055, .10), 3)), 'quijada', LAT, .16, 340, res=48)
    # moño
    F.pieza('mono', mirror(sunion(.03, ellipsoid((0, .70, 1.12), (.085, .095, .075)), xf(cono((0, .20, 0), .05, .155, .15, .04), (0, .70, 1.10), (0, 0, -np.pi / 2)))), 'torso', NEG, .35, 300, res=44)
    # taza-bombín con plato
    F.pieza('plato', sunion(.03, rcyl((0, 2.74, -.05), .70, .030, .025), torus((0, 2.775, -.05), .69, .038)), 'sombrero', '#ffffff', .12, 420, res=54)
    tz = sunion(.04, cono((0, 3.06, -.05), .47, .36, .28, .07), torus((0, 2.80, -.05), .46, .045))
    F.pieza('taza', tz, 'sombrero', '#141317', .14, 520, res=46)
    F.pieza('asa', lambda P: np.maximum(torus((.50, 3.06, -.05), .15, .048, 2)(P), .40 - P[:, 0]), 'sombrero', '#141317', .14, 200, res=34)
    F.pieza('cinta', anillo((0, 2.895, -.05), .436, .038, .030, .02), 'sombrero', NEON, .3, 300, res=54)
    F.calca('taza', tz, 'sombrero', (0, 3.09, .3), (0, .12, 1), .56, .24, 'logo_neon', 8, 3, off=.012)
    F.calca('taza_arriba', tz, 'sombrero', (0, 3.3, -.05), (0, 1, 0), .56, .56, 'grano', 4, 4, up=(0, 0, -1), lejos=.5, off=.01)
    F.calca('espalda', cal, 'torso', (0, 1.48, -1), (0, 0, -1), 1.20, .66, 'et_espresso', 10, 4, off=.012)
    # válvulas: tubo fijo + volante que gira y brilla (una luz por válvula)
    ins = []
    for k in range(3):
        a = k * 2 * np.pi / 3; x, z = -np.sin(a) * 1.80, np.cos(a) * 1.80; h(f'valv{k}', 'base', x, .74, z); h(f'rueda{k}', f'valv{k}', x, .74, z); ins.append((f'valv{k}', -a))
        F.ref('espresso/volante', f'rueda{k}', luz=k + 1, ry=-a); F.ref('espresso/eje', f'rueda{k}', ry=-a)
    F.pieza('tubo', sunion(.05, rcyl((0, 0, -.44), .115, .40, .03, 2), rcyl((0, 0, -.12), .17, .07, .03, 2), rcyl((0, 0, -.72), .19, .06, .03, 2), rcyl((0, .16, -.34), .08, .10, .02)), 'root', LAT, .16, 460, res=50, inst=ins, grupo='tubo')
    F.suelta('volante', sunion(.02, torus((0, 0, .04), .315, .070, 2), *[capsule((np.cos(a) * .30, np.sin(a) * .30, .04), (-np.cos(a) * .30, -np.sin(a) * .30, .04), .040) for a in (0, np.pi / 2)]), '#ffffff', .3, 620, res=50)
    F.suelta('eje', sunion(.02, sphere((0, 0, .07), .105), rcyl((0, 0, 0), .06, .10, .02, 2)), LAT, .16, 160, res=30)
    brazo(F, 1.06, 1.52, .12, .62, .60, .105, CRO, 'torso', .12, anillos=64, tris=300); F.pieza('hombro', sphere((1.05, 1.52, .12), .19), 'torso', LAT, .16, 180, res=28, espejo='torso')
    F.ref('comun/guante', 'manoL', 1.45, '#ffffff'); F.ref('comun/guante', 'manoR', 1.45, '#ffffff', x=1)
    F.pieza('punos', torus((1.06, .33, .12), .115, .06), 'manoL', NEG, .4, 160, res=26, espejo='manoR')
    F.suelta('tacita', sunion(.02, lambda P: np.maximum(cono((0, .22, 0), .17, .26, .20, .03)(P), -cono((0, .30, 0), .14, .235, .20, .02)(P)), lambda P: np.maximum(torus((.27, .24, 0), .10, .032, 2)(P), .19 - P[:, 0]), rcyl((0, .30, 0), .20, .02, .01)), '#ffffff', .15, 520, res=50, tinte=lambda P: (np.where((np.hypot(P[:, 0], P[:, 2]) < .215) & (P[:, 1] > .25), 1., 0.), srgb('#5a2c12')))


@figura
def cabra(F):
    """La Cabra Brava: cabra de carrusel que rompió su poste y su cadena. Cuernos naranjas y sarape."""
    h = F.hueso; NEG, MOR, NAR, ORO, LILA = '#40345a', '#5a4a7c', '#ff7a1a', '#f7b92e', '#8b5cf0'
    h('root', None, 0, 0, 0); h('cuerpo', 'root', 0, 1.30, -.20); h('cuello', 'cuerpo', 0, 1.62, .55); h('cabeza', 'cuello', 0, 2.10, .92); h('quijada', 'cabeza', 0, 1.98, 1.28); h('cola', 'cuerpo', 0, 1.62, -1.20); h('poste', 'cuerpo', 0, 1.95, -.32)
    cue = sunion(.16, ellipsoid((0, 1.30, .28), (.70, .66, .66)), ellipsoid((0, 1.28, -.62), (.66, .62, .72)), capsule((0, 1.35, .3), (0, 1.33, -.7), .60))
    F.pieza('cuerpo', cue, 'cuerpo', NEG, .32, 900, res=56)
    F.pieza('cuello', sunion(.08, capsule((0, 1.50, .48), (0, 2.12, .92), .46, .36), ellipsoid((0, 1.52, .72), (.44, .46, .36))), 'cuello', NEG, .32, 420, res=44)
    # cabeza grandota con hocico
    cab = sunion(.10, superell((0, 2.32, 1.10), (.50, .44, .47), 2.4), ellipsoid((0, 2.08, 1.52), (.335, .235, .34)), capsule((0, 2.42, 1.2), (0, 2.22, 1.6), .20))
    F.pieza('cabeza', cab, 'cabeza', NEG, .3, 1000, res=56)
    F.pieza('hocico', lambda P: np.maximum(grow(cab, .016)(P), 1.60 - P[:, 2] + .35 * (P[:, 1] - 2.1)), 'cabeza', MOR, .4, 380, res=40)
    F.pieza('nariz', mirror(ellipsoid((.115, 2.17, 1.845), (.050, .038, .035))), 'cabeza', '#120e18', .2, 120, res=44, ao=0)
    F.pieza('dientes', union(*[rbox((x, 1.935, 1.74), (.050, .065, .045), .025) for x in (-.055, .055)]), 'cabeza', '#fff6e2', .25, 120, res=30)
    F.pieza('quijada', sunion(.04, ellipsoid((0, 1.90, 1.50), (.25, .105, .28)), capsule((0, 1.94, 1.25), (0, 1.90, 1.5), .15)), 'quijada', MOR, .4, 260, res=36)
    F.pieza('barba', sunion(.03, *[polycapsule([(x, 1.86, 1.50), (x * 1.25, 1.66, 1.53), (x * .9, 1.46 + abs(x) * 1.3, 1.62)], [.10, .085, .022], .02) for x in (-.09, 0, .09)]), 'quijada', NAR, .5, 340, res=52)
    F.suelta('pupila', sinter(.004, sphere((0, 0, 0), .1044), lambda P: np.maximum(superell((0, 0, .1), (.056, .021, .2), 3)(P), .02 - P[:, 2])), '#0d0b10', .08, 170, paso=.0045, lim=(V(-.13, -.13, -.13), V(.13, .13, .13)))
    F.ojos('cabeza', .335, 2.42, 1.335, .185, iris='#ffd23f', parp=NEG, pupila='cabra/pupila')
    F.pieza('gema', xf(superell((0, 0, 0), (.115, .150, .07), 2.1), (0, 2.68, 1.42), (-.62, 0, 0)), 'cabeza', '#ff2546', .06, 200, res=30, luz=1)
    F.pieza('engaste', xf(sinter(.01, superell((0, 0, -.02), (.155, .19, .06), 2.1), lambda P: np.maximum(P[:, 2] - .03, -1)), (0, 2.68, 1.42), (-.62, 0, 0)), 'cabeza', ORO, .18, 160, res=30)
    # orejas moradas; en una, el arete de rebaño GENERIK
    for q, sg in (('L', 1), ('R', -1)): h('oreja' + q, 'cabeza', .46 * sg, 2.40, .98)
    F.pieza('oreja', sunion(.03, xf(ellipsoid((.24, 0, 0), (.30, .125, .07)), (.46, 2.40, .98), (.35, .35, -.42)), sphere((.46, 2.40, .98), .10)), 'orejaL', LILA, .4, 260, res=40, espejo='orejaR')
    F.pieza('arete', xf(rbox((0, 0, 0), (.13, .16, .022), .02), (.70, 2.20, 1.04), (0, .25, 0)), 'orejaL', '#ffd23f', .4, 100, res=30)
    F.calca('arete', None, 'orejaL', (.70 + .024 * np.sin(.25), 2.19, 1.04 + .024 * np.cos(.25)), (np.sin(.25), 0, np.cos(.25)), .22, .27, 'arete_cabra')
    # cuernos: dos grandes de carnero y dos de diablito
    an = np.linspace(0, 1, 7); C = [(.24, 2.66, 1.02), (.46, 3.02, .92), (.86, 3.12, .66), (1.13, 2.86, .46), (1.12, 2.50, .52), (.92, 2.34, .74), (.80, 2.42, .92)]
    ck = [.185, .19, .175, .15, .118, .080, .025]; cs = spline(C, ck, .0, 6)
    def anillado(P):
        d = np.stack([np.linalg.norm(P - V(*c), axis=1) for c in C], 1); w = 1 / (d ** 4 + 1e-4); t = (w * an).sum(1) / w.sum(1)
        return cs(P) - .016 * np.sin(t * 62)
    F.pieza('cuerno', anillado, 'cabeza', NAR, .22, 900, res=58, espejo='cabeza', luz=2, ao=1)
    F.pieza('cuernito', mirror(spline([(.11, 2.72, 1.26), (.15, 2.90, 1.27), (.12, 3.04, 1.36)], [.075, .060, .012], 0, 5)), 'cabeza', NAR, .22, 200, res=44, luz=2, ao=1)
    # sarape, montura y poste roto
    COL = ('#ff2f87', '#ffd23f', '#16c4b8', '#fff6e2', '#ff2f87', '#7a3be0', '#ffd23f')
    for i, col in enumerate(COL):                                                      # cada franja es su propia pieza: orilla nítida
        zi = -.32 + (i - 3) * .134
        F.pieza(f'sarape{i}', (lambda zi, i: lambda P: np.maximum(np.maximum(grow(cue, .040 + .010 * (i % 2))(P), -grow(cue, -.02)(P)), np.maximum(np.abs(P[:, 2] - zi) - .070, 1.00 + .05 * np.sin(P[:, 2] * 22) - P[:, 1])))(zi, i), 'cuerpo', col, .85, 230, paso=.026)
    F.pieza('montura', sunion(.06, superell((0, 1.98, -.32), (.36, .085, .40), 2.6), ellipsoid((0, 2.08, -.66), (.30, .17, .09)), ellipsoid((0, 2.08, .02), (.17, .15, .08))), 'cuerpo', '#c2273d', .3, 380, res=44)
    F.pieza('ribete', torus((0, 1.955, -.32), .40, .045), 'cuerpo', ORO, .18, 260, res=44)
    ap = lambda P: np.arctan2(P[:, 2] + .32, P[:, 0])
    F.pieza('poste', lambda P: np.maximum(rcyl((0, 2.62, -.32), .088, .70, .01)(P) - .020 * np.sin(ap(P) * 2 + P[:, 1] * 24), P[:, 1] - 3.20 - .09 * np.sin(ap(P) * 3 + .5)), 'poste', ORO, .14, 620, res=70)
    F.pieza('poste2', lambda P: rcyl((0, .62, -.32), .082, .14, .02)(P) - .018 * np.sin(ap(P) * 2 + P[:, 1] * 24), 'cuerpo', ORO, .14, 160, res=30)
    # patas: dos huesos cada una, pezuña dorada
    for n, z in (('D', .46), ('T', -.84)):
        for q, sg in (('L', 1), ('R', -1)): h(f'mus{n}{q}', 'cuerpo', .43 * sg, 1.10, z); h(f'can{n}{q}', f'mus{n}{q}', .45 * sg, .62, z)
    pat = [(f'mus{n}{q}', 0) for n in 'DT' for q in 'LR']; can = [(f'can{n}{q}', 0) for n in 'DT' for q in 'LR']
    F.pieza('muslo', sunion(.05, capsule((0, .02, 0), (0, -.46, 0), .27, .165), sphere((0, -.46, 0), .17)), 'root', NEG, .32, 260, res=36, inst=pat, grupo='m')
    F.pieza('cana', sunion(.04, capsule((0, 0, 0), (0, -.36, 0), .155, .135), torus((0, -.33, 0), .135, .05)), 'root', MOR, .45, 220, res=34, inst=can, grupo='c')
    F.pieza('pezuna', lambda P: np.maximum(np.maximum(cono((0, -.50, .02), .205, .155, .115, .03)(P), .018 - np.abs(P[:, 0]) - .06 * (P[:, 2] < .02)), -.618 - P[:, 1]), 'root', ORO, .18, 260, res=40, inst=can, grupo='c')
    F.pieza('cola', sunion(.04, capsule((0, 1.62, -1.20), (0, 1.86, -1.42), .10, .13), ellipsoid((0, 1.98, -1.50), (.15, .19, .15))), 'cola', NAR, .5, 240, res=36)
    # collar de cadena con candado de corazón y tramo roto que arrastra
    esl = lambda c, r, R=.105, g=.036: xf(lambda P: torus((0, 0, 0), R, g, 2)(P * [1, .72, 1]) * .8, c, r)
    cad = []
    for i in range(12):
        a = i / 12 * 2 * np.pi; x, y = np.cos(a) * .47, np.sin(a) * .40; cad.append(esl((x, 1.68 + y * .80, .72 - y * .52), (0, 1.2 * (i % 2), a)))
    F.pieza('collar', union(*cad), 'cuello', '#c3ccd8', .14, 1100, res=76, lim=(V(-.75, 1.1, .2), V(.75, 2.25, 1.25)))
    F.pieza('candado', sunion(.03, ellipsoid((.075, 1.30, 1.10), (.115, .115, .075)), ellipsoid((-.075, 1.30, 1.10), (.115, .115, .075)), xf(rbox((0, 0, 0), (.095, .095, .045), .04), (0, 1.21, 1.10), (0, 0, np.pi / 4))), 'cuello', ORO, .16, 260, res=34)
    p = 'cuello'; y = 1.36
    for i in range(5): h(f'cad{i}', p, .50, y, .66); p = f'cad{i}'; y -= .20
    F.pieza('eslabon', esl((0, -.10, 0), (0, 0, 0), .10, .038), 'root', '#c3ccd8', .14, 180, res=34, inst=[(f'cad{i}', (i % 2) * np.pi / 2) for i in range(5)], grupo='e')


@figura
def copiadora(F):
    """La Copiadora: mueble de oficina que muerde. La tapa es la boca, el cristal la lengua de luz."""
    h = F.hueso; BEI, BE2, GRI, OSC, PAP = '#ded3bd', '#b7aa90', '#737a88', '#2b2a35', '#fbf8f0'
    h('root', None, 0, 0, 0); h('cuerpo', 'root', 0, .34, 0); h('tapa', 'cuerpo', 0, 2.12, -.98); h('barra', 'cuerpo', 0, 2.10, 0); h('mancha2', 'tapa', -1.0, 2.40, .8); h('mancha3', 'tapa', 1.15, 2.40, .3)
    h('cajon1', 'cuerpo', 0, 1.24, .9); h('cajon2', 'cuerpo', 0, .72, .9); h('lengua1', 'cuerpo', .10, 2.10, 1.02); h('lengua2', 'lengua1', .10, 1.66, 1.34); h('bola', 'cuerpo', 0, 2.22, .62)
    for q, sg in (('L', 1), ('R', -1)): h('ala' + q, 'cuerpo', 1.32 * sg, 1.50, .02)
    # mueble
    F.pieza('mueble', sunion(.03, rbox((0, .98, -.02), (1.27, .62, .93), .15), rbox((0, 1.52, -.02), (1.33, .10, .99), .07)), 'cuerpo', BEI, .42, 620, res=60, ao=.55)
    F.pieza('zocalo', rbox((0, .40, -.02), (1.32, .11, .98), .08), 'cuerpo', OSC, .6, 260, res=54)
    F.pieza('cajon1', sunion(.02, rbox((0, 1.24, .95), (1.10, .215, .07), .06), rbox((0, 1.36, 1.05), (.36, .050, .06), .045)), 'cajon1', BE2, .42, 340, res=60)
    F.pieza('cajon2', sunion(.02, rbox((0, .74, .95), (1.10, .215, .07), .06), rbox((0, .86, 1.05), (.36, .050, .06), .045)), 'cajon2', BE2, .42, 340, res=60)
    F.pieza('charola', lambda P: np.maximum(rbox((0, 1.22, .42), (1.02, .15, .52), .03)(P), -rbox((0, 1.34, .40), (.94, .17, .44), .03)(P)), 'cajon1', GRI, .5, 300, res=54, ao=.5)
    F.pieza('resma', rbox((0, 1.21, .40), (.90, .10, .42), .02), 'cajon1', PAP, .8, 80, res=40, ao=.5)
    F.calca('placa', None, 'cajon1', (0, 1.175, 1.0225), (0, 0, 1), 1.10, .22, 'placa_copiadora')
    F.calca('cajon2', None, 'cajon2', (0, .675, 1.0225), (0, 0, 1), 1.10, .22, 'cajon_oficio')
    # cama del escáner = mandíbula
    F.pieza('cama', sunion(.03, rbox((0, 1.86, 0), (1.44, .23, 1.06), .12), rbox((0, 1.74, .98), (.70, .09, .16), .07)), 'cuerpo', GRI, .36, 560, res=60)
    F.pieza('fondo', rbox((0, 2.055, .02), (1.30, .05, .93), .04), 'cuerpo', OSC, .3, 200, res=54, ao=.6)
    F.pieza('vidrio', rbox((0, 2.09, .02), (1.13, .035, .77), .03), 'cuerpo', '#1d4350', .06, 160, res=50, luz=1)
    F.pieza('barra', rbox((0, 2.11, .02), (.075, .035, .74), .03), 'barra', '#dffbff', .1, 100, res=50, luz=2)
    # tapa = cabeza
    tap = sunion(.05, rbox((0, 2.31, .02), (1.44, .165, 1.06), .13), rbox((0, 2.50, -.20), (1.02, .15, .62), .13))
    F.pieza('tapa', tap, 'tapa', BEI, .40, 900, res=66)
    # manchas de tinta por fase, escurridas de la tapa al frente
    def mancha(L):
        d2 = sunion(.10, *[sphere(c, r) for c, r in L]); return sinter(.045, grow(tap, .034), d2)
    F.pieza('mancha2', mancha([((-1.05, 2.45, .72), .36), ((-.75, 2.45, .98), .22), ((-1.18, 2.30, 1.08), .16), ((-1.10, 2.12, 1.10), .13), ((-.72, 2.22, 1.10), .13), ((-1.40, 2.4, .40), .20), ((-1.45, 2.25, .36), .11), ((-.98, 2.47, .26), .12)]), 'mancha2', '#ff2f87', .10, 420, res=54, ao=0)
    F.pieza('mancha3', mancha([((1.08, 2.45, .20), .40), ((1.40, 2.42, .50), .24), ((1.45, 2.28, .55), .13), ((1.45, 2.24, .12), .16), ((.80, 2.50, .52), .13), ((1.12, 2.45, .98), .17), ((1.12, 2.27, 1.10), .10), ((.9, 2.6, -.42), .22)]), 'mancha3', '#19b9e8', .10, 420, res=54, ao=0)
    F.pieza('paladar', rbox((0, 2.145, .02), (1.28, .035, .90), .03), 'tapa', PAP, .5, 160, res=50, ao=0, luz=4)
    F.pieza('alimenta', sunion(.02, xf(rbox((0, 0, 0), (.62, .03, .40), .025), (0, 2.80, -.56), (.42, 0, 0)), mirror(xf(rbox((.62, .05, 0), (.035, .08, .40), .03), (0, 2.80, -.56), (.42, 0, 0)))), 'tapa', GRI, .4, 260, res=54)
    F.pieza('hojas_alim', xf(rbox((0, .055, .02), (.50, .035, .40), .02), (0, 2.80, -.56), (.42, .05, 0)), 'tapa', PAP, .8, 80, res=40)
    F.pieza('dientes', union(*[rbox((x, 2.06 + .02 * (i % 2), 1.105), (.140, .130, .055), .06) for i, x in enumerate((-1.20, -.86, -.51, .51, .86, 1.20))]), 'tapa', '#fffdf4', .16, 620, res=110, ao=.5)
    F.pieza('paletas', mirror(rbox((.168, 2.02, 1.115), (.145, .175, .058), .06)), 'tapa', '#fffdf4', .16, 240, res=70, ao=.5)
    F.pieza('colmillos', mirror(xf(cono((0, 0, 0), .115, .045, .14, .04), (.69, 2.06, 1.155), (-.06, 0, 0))), 'cuerpo', '#fffdf4', .16, 200, res=56, ao=.4)
    F.ojos('tapa', .47, 2.66, .60, .30, iris='#19b9d8', parp='#b7aa90')
    F.pieza('cuenca', mirror(sunion(.02, ellipsoid((.47, 2.58, .55), (.35, .24, .30)))), 'tapa', BE2, .42, 300, res=56)
    # tablero de botones
    pl = lambda f: xf(f, (1.02, 1.72, 1.20), (.62, 0, 0))
    F.pieza('tablero', pl(rbox((0, 0, 0), (.40, .055, .20), .05)), 'cuerpo', OSC, .35, 160, res=44)
    F.pieza('verde', pl(rcyl((.25, .065, .02), .085, .035, .02)), 'cuerpo', '#1a4a22', .2, 120, res=26, luz=3)
    F.pieza('botones', pl(union(*[rcyl((x, .06, z), .034, .025, .012) for x, z in ((.06, .10), (-.03, .10), (.06, 0), (-.03, 0))])), 'cuerpo', '#ff5a4a', .3, 160, res=50)
    q = V(0, np.cos(.62), np.sin(.62)); F.calca('pantalla', None, 'cuerpo', V(1.02 - .22, 1.72, 1.20) + q * .062, q, .28, .24, 'pantalla_copia', up=(0, 1, -.2))
    # alas: charolas a los lados; en una se junta el tiraje
    F.pieza('ala', sunion(.02, xf(sunion(.02, rbox((.46, 0, 0), (.44, .032, .58), .03), rbox((.89, .06, 0), (.035, .085, .58), .03)), (1.32, 1.50, .02), (0, 0, .30)), rcyl((1.33, 1.50, .02), .075, .50, .03, 2)), 'alaL', GRI, .4, 340, res=56, espejo='alaR')
    F.pieza('tiraje', union(xf(rbox((.42, .085, .02), (.33, .055, .44), .02), (1.32, 1.50, .02), (0, .05, .30)), xf(rbox((.44, .155, 0), (.33, .02, .44), .012), (1.32, 1.50, .02), (0, -.10, .30))), 'alaL', PAP, .8, 160, res=50)
    u = V(-np.sin(.30), np.cos(.30), 0); F.calca('tiraje', None, 'alaL', V(1.32, 1.50, .02) + V(np.cos(.30), np.sin(.30), 0) * .44 + u * .182, u, .46, .62, 'cara_papel', up=(0, 0, -1))
    # cartuchos de tinta CMYK asomados por atrás
    for i, col in enumerate(('#19b9e8', '#ff2f87', '#ffd21f', '#1a1920')):
        F.pieza(f'cartucho{i}', sunion(.02, rcyl(((i - 1.5) * .50, 1.62, -1.10), .185, .30, .05), rcyl(((i - 1.5) * .50, 1.95, -1.10), .10, .05, .03)), 'cuerpo', col, .14, 170, res=36)
    F.calca('atras', None, 'cuerpo', (0, .96, -.962), (0, 0, -1), 1.30, .60, 'et_copiadora')
    # lengua: una copia que se le quedó de fuera
    F.pieza('lengua1', xf(rbox((0, -.26, 0), (.40, .30, .016), .014), (.10, 2.10, 1.02), (-.62, 0, 0)), 'lengua1', PAP, .75, 90, res=44, ao=0)
    F.pieza('lengua2', xf(rbox((0, -.24, 0), (.40, .28, .016), .014), (.10, 1.66, 1.34), (.10, 0, 0)), 'lengua2', PAP, .75, 90, res=44, ao=0)
    F.calca('lengua', None, 'lengua2', V(.10, 1.66, 1.34) + V(0, -.24 * np.cos(.10), -.24 * np.sin(.10)) + V(0, np.sin(-.10), np.cos(.10)) * .020, (0, np.sin(-.10), np.cos(.10)), .56, .40, 'cara_papel')
    # bola de papel atorado
    F.pieza('bola', lambda P: ellipsoid((0, 2.24, .62), (.62, .30, .46))(P) + .055 * np.abs(ruido(P, 9)) + .03 * np.abs(ruido(P, 17, 2.)), 'bola', PAP, .85, 420, res=54, ao=.8)
    # cable con clavija = cola
    p = 'cuerpo'; pts = [(.55, .62, -.95), (.62, .42, -1.32), (.50, .34, -1.68), (.22, .40, -1.98)]
    for i, c in enumerate(pts): h(f'cola{i}', p, *c); p = f'cola{i}'
    for i in range(3): F.pieza(f'cable{i}', capsule(pts[i], pts[i + 1], .062, .062), f'cola{i}', OSC, .5, 100, res=30)
    F.pieza('clavija', sunion(.03, xf(rbox((0, 0, 0), (.13, .11, .16), .06), (.10, .43, -2.10), (0, .55, 0))), 'cola3', OSC, .4, 160, res=30)
    F.pieza('patitas', xf(mirror(rbox((.06, 0, -.24), (.018, .05, .09), .015)), (.10, .43, -2.10), (0, .55, 0)), 'cola3', '#e8c25a', .15, 80, res=30)
    # rueditas
    ru = []
    for i, (x, z) in enumerate(((1, .70), (-1, .70), (1, -.72), (-1, -.72))): h(f'rued{i}', 'root', x, .17, z); ru.append((f'rued{i}', 0))
    F.pieza('rueda', sunion(.015, rcyl((0, 0, 0), .17, .085, .04, 0), rcyl((0, 0, 0), .075, .115, .02, 0)), 'root', OSC, .5, 200, res=34, inst=ru, grupo='r')
    F.suelta('hoja', lambda P: np.maximum(np.maximum(np.abs(P[:, 1] - .10 * np.cos(P[:, 0] * 3.2) + .05) - .012, np.abs(P[:, 0]) - .33), np.abs(P[:, 2]) - .43), PAP, .8, 160, paso=.014, tinte=lambda P: (np.where((np.abs(P[:, 0]) < .24) & (np.abs(P[:, 2]) < .33), .55 * (np.sin(P[:, 2] * 46) > .2), 0.), srgb('#8d929b')))


@figura
def generico(F):
    """Don Genérico: caja de cartón de traje sobre un sello de goma gigante. Adentro hay un muñeco en blanco que nadie dibujó."""
    h = F.hueso; CAR, CA2, CIN, TRA, TR2, GOM, BLA, NEG = '#b7b4ab', '#a19e94', '#8d8a80', '#474a5a', '#353745', '#cf4b38', '#fffdf6', '#1d1c22'
    h('root', None, 0, 0, 0); h('podio', 'root', 0, 0, 0); h('lift', 'root', 0, 0, 0); h('cadera', 'lift', 0, .50, 0); h('torso', 'cadera', 0, .56, 0); h('saco', 'torso', 0, .95, 0); h('panza', 'cadera', 0, .55, 0); h('cabeza', 'torso', 0, 1.30, 0)
    h('casco', 'cabeza', 0, 1.96, 0); h('trozo', 'cabeza', .45, 2.15, .4); h('entera', 'casco', 0, 1.96, 0); h('rota', 'casco', 0, 1.96, 0); h('pedazo', 'trozo', .45, 2.15, .4); h('hoyo', 'cabeza', 0, 2.1, .3); h('boca', 'casco', 0, 1.52, .74); h('bigote', 'casco', 0, 1.70, .74); h('corbata', 'torso', 0, 1.16, .44); h('gorra', 'torso', -.40, 1.05, .95)
    for q, sg in (('L', 1), ('R', -1)):
        p = 'trozo' if sg > 0 else 'casco'; h('ojo' + q, p, .37 * sg, 2.04, .735); h('pup' + q, p, .37 * sg, 2.04, .765); h('ceja' + q, p, .37 * sg, 2.28, .75); h('hombr' + q, 'torso', .56 * sg, 1.17, 0)
        h('pierna' + q, 'cadera', .27 * sg, .52, 0)
    # caja hueca, abierta arriba; el pedazo de enfrente a la izquierda se arranca en la última fase
    zig = lambda t, f=5.2: np.abs((t * f) % 1 - .5) * .17
    cj = rbox((0, 1.96, 0), (.80, .66, .72), .075); cas = lambda P: np.maximum(cj(P), -rbox((0, 2.10, 0), (.72, .74, .64), .03)(P))
    cor = lambda P: np.maximum(np.maximum(.08 + zig(P[:, 1] + P[:, 2] * .6) - P[:, 0], 1.60 + zig(P[:, 0] + P[:, 2]) - P[:, 1]), -.12 + zig(P[:, 1] * 1.1 + P[:, 0]) - P[:, 2])
    roto = lambda P: (smooth(.040, .012, np.abs(cor(P))) * smooth(-.004, -.022, cj(P)), srgb('#efe6cf'))
    F.pieza('entera', lambda P: np.maximum(cj(P), -rbox((0, 2.66, 0), (.72, .16, .64), .02)(P)), 'entera', CAR, .82, 460, res=60, ao=.5, tinte=lambda P: (smooth(-.03, -.05, cj(P)) * .96, srgb('#2a2521')))
    F.pieza('caja', lambda P: np.maximum(cas(P), .004 - cor(P)), 'rota', CAR, .82, 900, res=84, tinte=roto, ao=.5)
    F.pieza('pedazo', lambda P: np.maximum(cas(P), cor(P) + .004), 'pedazo', CAR, .82, 400, res=66, tinte=roto, ao=.6)
    F.pieza('cinta', lambda P: np.maximum(np.maximum(np.maximum(grow(cj, .010)(P), -grow(cj, -.02)(P)), np.abs(P[:, 0] + .02) - .075), np.maximum(P[:, 1] - 2.60, np.where(P[:, 2] > 0, 2.44 - P[:, 1], 1.86 - P[:, 1]))), 'casco', CIN, .35, 160, res=60, ao=0)
    for n, x, z, hx, hz in (('F', 0, .70, .76, .34), ('B', 0, -.70, .76, .34)):
        h('sol' + n, 'casco', 0, 2.60, z); F.pieza('sol' + n, rbox((0, 2.605, z - np.sign(z) * hz), (hx, .018, hz), .015), 'sol' + n, CA2, .85, 100, res=60, ao=.3); F.pieza('cinta' + n, rbox((-.02, 2.622, z - np.sign(z) * (hz - .01)), (.075, .012, hz + .004), .006), 'sol' + n, CIN, .35, 80, res=60, ao=0)
    for n, sg in (('L', 1), ('R', -1)): h('sol' + n, 'casco', .73 * sg, 2.572, 0)
    F.pieza('solL', rbox((.40, 2.572, 0), (.33, .014, .62), .012), 'solL', CAR, .85, 100, res=54, espejo='solR', ao=.3)
    # cara impresa: ojos de rectángulo con pixel rojo, cejas gruesas, bigote de código de barras
    F.pieza('ojo', rbox((.37, 2.04, .735), (.185, .155, .028), .035), 'ojoL', NEG, .3, 90, res=40, espejo='ojoR', ao=0)
    F.pieza('pup', rbox((.37, 2.04, .765), (.062, .062, .022), .012), 'pupL', '#ff3b30', .3, 60, res=26, espejo='pupR', luz=1)
    F.pieza('ceja', rbox((.37, 2.28, .75), (.225, .050, .040), .03), 'cejaL', NEG, .4, 90, res=44, espejo='cejaR', ao=0)
    F.pieza('boca', rbox((0, 1.52, .735), (.30, .085, .024), .024), 'boca', NEG, .3, 90, res=44, ao=0)
    F.pieza('dientes', union(*[rbox((x, 1.560, .755), (.060, .040, .016), .015) for x in (-.14, 0, .14)]), 'boca', '#fffdf4', .3, 120, res=60, ao=0)
    F.calca('bigote', None, 'bigote', (0, 1.72, .775), (0, 0, 1), .96, .30, 'bigote_barras')
    F.calca('frente', None, 'casco', (-.48, 2.50, .722), (0, 0, 1), .50, .15, 'frente_gen')
    F.calca('nuca', None, 'casco', (0, 1.92, -.722), (0, 0, -1), 1.18, .66, 'et_generico')
    # adentro: el muñeco en blanco
    bl = sunion(.06, superell((0, 1.93, .02), (.60, .56, .58), 2.6), sphere((0, 1.40, 0), .22)); F.pieza('blanco', bl, 'cabeza', BLA, .45, 420, res=46, ao=.25)
    F.calca('blanco', bl, 'cabeza', (0, 1.92, .5), (0, 0, 1), .92, .84, 'cara_blanca', 10, 8, off=.012)
    # traje
    tor = sunion(.05, superell((0, .98, 0), (.56, .36, .40), 3), cono((0, .70, 0), .54, .48, .16, .06)); F.pieza('saco', tor, 'saco', TRA, .7, 620, res=54)
    F.pieza('camisa', lambda P: np.maximum(grow(tor, .014)(P), np.maximum(np.maximum(np.abs(P[:, 0]) - .30 * np.clip((P[:, 1] - .72) / .58, 0, 1), .74 - P[:, 1]), .05 - P[:, 2])), 'saco', '#f4f1ea', .7, 160, res=54)
    lap = lambda P: np.maximum(np.maximum(grow(tor, .040)(P), -grow(tor, -.01)(P)), np.maximum(np.abs(np.abs(P[:, 0]) - .03 - .36 * np.clip((P[:, 1] - .72) / .58, 0, 1)) - .075, np.maximum(.70 - P[:, 1], .02 - P[:, 2])))
    F.pieza('solapas', lap, 'saco', TR2, .45, 360, res=60)
    F.pieza('faldon', lambda P: np.maximum(cono((0, .58, 0), .60, .52, .12, .04)(P), -cono((0, .54, 0), .54, .46, .14, .02)(P)), 'panza', TRA, .7, 260, res=50)
    F.pieza('pelvis', superell((0, .50, 0), (.44, .15, .32), 3), 'panza', TR2, .7, 140, res=36)
    F.pieza('botones', union(*[sphere((.02, y, .42), .036) for y in (.78, .66)]), 'saco', '#e8c25a', .2, 100, res=50, ao=0)
    F.pieza('corbata', sunion(.015, xf(cono((0, 0, 0), .075, .10, .065, .03), (0, 1.17, .455), (0, 0, 0)), xf(prisma(lambda x, y: np.maximum(np.abs(x) - .055 - .055 * np.clip((.0 - y) / .42, 0, 1), np.maximum(y - .02, -y - .46 + np.abs(x) * .9)), 0, .026, .015), (0, 1.12, .465), (-.03, 0, 0))), 'corbata', GOM, .5, 260, res=50, ao=.3)
    F.pieza('hombro_b', mirror(sphere((.56, 1.12, 0), .185)), 'saco', BLA, .45, 180, res=40, ao=.4)
    F.pieza('hombrera', sunion(.03, ellipsoid((.60, 1.17, 0), (.27, .185, .31)), torus((.60, 1.115, 0), .25, .035)), 'hombrL', TRA, .7, 260, res=40, espejo='hombrR')
    F.calca('gafete', None, 'saco', (.335, .955, .437), (.10, 0, 1), .20, .25, 'gafete')
    brazo(F, .66, 1.12, 0, .42, .40, .135, TRA, 'torso', .7, r2=.125, tris=200)
    F.pieza('puno_c', torus((.66, .37, 0), .115, .045), 'manoL', '#f4f1ea', .7, 120, res=26, espejo='manoR')
    F.ref('comun/guante', 'manoL', 1.35, '#c9c5ba'); F.ref('comun/puno', 'manoR', 1.35, '#c9c5ba', x=1)
    F.pieza('pierna', capsule((.27, .50, 0), (.28, .16, 0), .165, .145), 'piernaL', TR2, .7, 120, res=28, espejo='piernaR')
    F.pieza('zapato', lambda P: np.maximum(sunion(.03, superell((.29, .10, .10), (.18, .115, .30), 2.6), superell((.29, .04, .10), (.20, .04, .32), 3))(P), .002 - P[:, 1]), 'piernaL', '#1f1e25', .12, 260, res=40, espejo='piernaR')
    # su gorra gris, que usa de escudo (copa al frente, visera hacia abajo)
    co = ellipsoid((0, 0, 0), (.47, .47, .40)); g0 = V(-.40, 1.05, .95); gx = lambda f: (lambda P: f(P - g0))
    F.pieza('copa', gx(lambda P: np.maximum(np.maximum(co(P), -ellipsoid((0, 0, 0), (.42, .42, .35))(P)), -P[:, 2] - .02)), 'gorra', '#8f939d', .7, 380, res=54, ao=.4)
    F.pieza('costuras', gx(lambda P: np.maximum(np.minimum.reduce([np.hypot(co(P), P[:, 0] * np.sin(a) - P[:, 1] * np.cos(a)) for a in (0, np.pi / 3, 2 * np.pi / 3)]) - .012, -P[:, 2])), 'gorra', '#74787f', .7, 420, res=80, ao=0)
    F.pieza('visera', gx(sunion(.015, lambda P: np.maximum(np.maximum(np.hypot(P[:, 0] / 1.05, (P[:, 1] + .30) / .95) - .48, P[:, 1] + .22), np.abs(P[:, 2] - .04 + .30 * P[:, 0] ** 2 - .05) - .028), torus((0, 0, 0), .455, .030, 2))), 'gorra', '#6f737e', .7, 360, res=60, ao=.4)
    F.pieza('boton', gx(sphere((0, 0, .40), .055)), 'gorra', '#6f737e', .5, 80, res=24, ao=0)
    d = V(0, -.42, 1); F.calca('gorra', gx(co), 'gorra', g0 + V(0, -.16, .3), d, .52, .22, 'parche_generik', 8, 4, off=.014)
    # el podio: sello de goma gigante
    F.pieza('goma', rbox((0, .085, 0), (.94, .085, .76), .04), 'podio', GOM, .6, 160, res=54)
    F.pieza('madera', sunion(.02, rbox((0, .33, 0), (1.0, .175, .82), .07), rbox((0, .53, 0), (.86, .05, .68), .04)), 'podio', '#c08d55', .5, 320, res=56, tinte=lambda P: (.35 * (np.sin(P[:, 1] * 60 + 2 * np.sin(P[:, 0] * 3)) > .3), srgb('#9a6a3a')))
    F.pieza('perillas', mirror(sunion(.02, rcyl((1.04, .33, 0), .09, .06, .03, 0), sphere((1.16, .33, 0), .135))), 'podio', NEG, .25, 260, res=60)
    F.calca('podio', None, 'podio', (0, .33, .823), (0, 0, 1), 1.46, .26, 'placa_podio')
    F.suelta('cacho', lambda P: rbox((0, 0, 0), (.16, .03, .12), .012)(P) + .02 * np.sin(P[:, 0] * 22) * (np.abs(P[:, 1]) < .1), '#ffffff', .8, 80, res=30)
