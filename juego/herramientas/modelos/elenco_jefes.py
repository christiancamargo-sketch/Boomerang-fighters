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
    F.pieza('ala', lambda P: np.maximum(sunion(.03, xf(superell((0, 0, 0), (.40, .045, .80), 2.2), (.80, 2.42, -1.02), (.16, .70, .30)), capsule((.22, 2.20, -.45), (.5, 2.24, -.7), .035))(P), -9 + 0 * P[:, 0]), 'alaL', '#d3c4ff', .25, 300, res=54, espejo='alaR')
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
    h = F.hueso; RED, CRO, LAT, NEG, CRE = '#d8222f', '#dde2ea', '#f2b437', '#1c1a1f', '#fff4df'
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
    F.pieza('remaches', union(*[sphere((np.sin(a) * .80, 2.52, np.cos(a) * .80), .055) for a in np.linspace(0, 2 * np.pi, 9)[:-1]]), 'cupula', LAT, .18, 340, res=70)
    F.pieza('dentro', rcyl((0, 2.12, 0), .92, .05, .02), 'torso', '#3a1405', .3, 160, res=44)
    # manómetros-ojo
    for q, sg in (('L', 1), ('R', -1)): h('mano' + q, 'torso', .44 * sg, 1.98, .90); h('aguja' + q, 'mano' + q, .44 * sg, 1.98, .90); h('parp' + q, 'mano' + q, .44 * sg, 1.98, .90)
    og = lambda f: xf(f, (.44, 1.98, .90), (-.24, .20, 0))
    F.pieza('bisel', og(sunion(.02, torus((0, 0, .11), .355, .062, 2), rcyl((0, 0, -.02), .365, .14, .04, 2))), 'manoL', LAT, .16, 460, res=46, espejo='manoR')
    F.pieza('caratula', og(rcyl((0, 0, .06), .335, .06, .02, 2)), 'manoL', '#fffaf0', .3, 160, res=40, espejo='manoR')
    F.pieza('pupila', og(sunion(.02, ellipsoid((0, 0, .145), (.145, .145, .045)), capsule((0, .02, .14), (0, .29, .13), .034, .012))), 'agujaL', NEG, .08, 260, res=40, espejo='agujaR')
    F.pieza('brillo', og(union(ellipsoid((.05, .055, .182), (.045, .045, .015)), ellipsoid((-.045, -.05, .180), (.022, .022, .014)))), 'manoL', '#ffffff', .2, 120, res=34, espejo='manoR', ao=0)
    F.pieza('parpado', og(sinter(.012, ellipsoid((0, 0, .08), (.375, .375, .20)), lambda P: np.maximum(np.maximum(-P[:, 1], -(ellipsoid((0, 0, .08), (.345, .345, .172))(P))), .07 - P[:, 2]))), 'parpL', CRO, .12, 320, res=50, espejo='parpR')
    d = V(.20 * .97, .24, .95)
    F.calca('caratula', None, 'manoL', V(.44, 1.98, .90) + d / np.linalg.norm(d) * .127, d, .64, .64, 'manometro', espejo='manoR')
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
    F.pieza('cinta', lambda P: np.maximum(grow(tz, .012)(P), np.abs(P[:, 1] - 2.88) - .035), 'sombrero', NEON, .3, 260, res=46)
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
