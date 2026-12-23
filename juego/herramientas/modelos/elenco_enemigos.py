"""ENEMIGOS GENERIK: mal copiados, baratos y simpáticos."""
from elenco_base import *

PLAST, PLAST2, CARTON, CARTON2 = '#d3cab8', '#a59e90', '#c4b697', '#d8ccb0'
OSC, GRIS, ROJO, NEON = '#4b4944', '#7f7b74', '#cf4b38', '#ccff00'


@figura
def comun(F):
    """Piezas compartidas: ojo de vinil con párpado (radio .1, mira a +Z)."""
    F.hueso('root', None, 0, 0, 0)
    e = lambda k: dict(lim=(V(-.13, -.13, -.13) , V(.13, .13, .13)), ao=0, inst=[('root', 0)])
    F.pieza('ojo', sphere((0, 0, 0), .1), 'root', '#fbf9f2', .10, 330, paso=.0085, **e(0))
    disco = lambda r, g, cx=0, cy=0: sinter(.003, sphere((0, 0, 0), .1 + g), lambda P: np.maximum(np.hypot(P[:, 0] - cx, P[:, 1] - cy) - r, .02 - P[:, 2]))
    F.pieza('iris', disco(.072, .0022), 'root', '#ffffff', .12, 200, paso=.005, **e(0))
    F.pieza('pupila', disco(.050, .0044), 'root', '#0d0b10', .08, 170, paso=.0045, **e(0))
    F.pieza('brillo', union(disco(.019, .0070, .026, .030), disco(.009, .0070, -.024, -.022)), 'root', '#ffffff', .15, 130, paso=.0032, **e(0))
    # párpado: media cáscara de arriba; girada sobre X cierra el ojo
    F.pieza('parpado', sinter(.006, sphere((0, 0, 0), .1105), lambda P: np.maximum(-P[:, 1], .1025 - np.linalg.norm(P, axis=1))), 'root', '#ffffff', .4, 330, paso=.0065, **e(0))

    # mano de guante: cuelga hacia -Y, pulgar al frente (+Z), palma hacia -X. Mide ~.42
    O = dict(inst=[('root', 0)], ao=.7)
    F.pieza('guante', sunion(.035, ellipsoid((0, -.15, 0), (.085, .14, .135)), *[capsule((0, -.20, z * .8), (-.035, -.385, z * 1.15), .062, .056) for z in (-.095, 0, .095)], capsule((0, -.12, .10), (-.03, -.215, .225), .058, .05)), 'root', '#ffffff', .5, 460, res=44, grupo='g', **O)
    F.pieza('puno', sunion(.03, superell((0, -.165, 0), (.125, .135, .145), 3), *[capsule((-.045, -.225, z), (-.125, -.13, z), .056) for z in (-.092, 0, .092)], capsule((-.02, -.10, .125), (-.115, -.175, .10), .052)), 'root', '#ffffff', .5, 460, res=44, grupo='p', **O)


def tenis(x, z=.06, y=0, w=.125, l=.19):
    a = superell((x, .088 + y, z), (w, .088, l), 2.7)
    return lambda P: np.maximum(sunion(.03, a, ellipsoid((x, .13 + y, z - .07), (w * .82, .10, l * .52)))(P), .004 + y - P[:, 1])


def suela(x, z=.06, w=.125, l=.19):
    return lambda P: np.maximum(superell((x, .02, z), (w * 1.09, .05, l * 1.07), 3.2)(P), np.maximum(-P[:, 1], P[:, 1] - .046))


def pierna(F, x, y, col, tenc, r=.105, z=0, l=.19, w=.125, suel='#d8d2c4'):
    F.hueso('piernaL', 'cadera', x, y, z); F.hueso('piernaR', 'cadera', -x, y, z)
    F.pieza('pierna', capsule((x, y, z), (x * 1.04, .15, z), r, r * .92), 'piernaL', col, .6, 200, res=30, espejo='piernaR')
    F.pieza('tenis', tenis(x * 1.06, z + .06, 0, w, l), 'piernaL', tenc, .45, 260, res=34, espejo='piernaR')
    F.pieza('suela', suela(x * 1.06, z + .06, w, l), 'piernaL', suel, .6, 130, res=34, espejo='piernaR')


@figura
def copia(F):
    h = F.hueso
    h('root', None, 0, 0, 0); h('cadera', 'root', 0, .42, 0); h('pecho', 'cadera', 0, .56, 0); h('cabeza', 'pecho', 0, .90, 0)
    h('brazoL', 'pecho', .29, .84, 0); h('brazoR', 'pecho', -.29, .84, 0); h('llave', 'pecho', 0, .70, -.27); h('etiq', 'cabeza', .50, 1.34, 0); h('gorra', 'cabeza', 0, 1.475, -.02)
    # cabeza: más ancha de un lado y con la rebaba del molde barato
    base = sunion(.14, superell((0, 1.29, 0), (.50, .40, .43), 2.9), ellipsoid((.24, 1.10, .14), (.25, .18, .26)), ellipsoid((-.20, 1.06, .12), (.20, .13, .22)))
    cab = lambda P: base(P) - .013 * np.exp(-(P[:, 2] / .013) ** 2)
    F.pieza('cabeza', cab, 'cabeza', PLAST, .42, 1500, paso=.0145)
    F.pieza('oreja', sunion(.02, sphere((-.51, 1.27, -.02), .085), sphere((-.55, 1.29, -.02), .05)), 'cabeza', PLAST, .42, 150, res=24)
    # playera sin gracia, con bastilla
    tr = superell((0, .70, 0), (.30, .26, .225), 2.7)
    F.pieza('playera', lambda P: np.maximum(sunion(.05, tr, mirror(capsule((.24, .84, 0), (.35, .74, .01), .10, .125)))(P), .475 - P[:, 1]), 'pecho', '#8b8883', .85, 620)
    F.pieza('cuello', torus((0, .935, .0), .135, .026), 'pecho', '#6f6c68', .85, 150, res=34)
    F.pieza('pantalon', superell((0, .445, 0), (.265, .12, .195), 2.7), 'cadera', '#5b5853', .8, 170, res=34)
    F.pieza('brazo', sunion(.03, capsule((.30, .82, 0), (.475, .575, .02), .066, .060), ellipsoid((.495, .53, .03), (.095, .105, .095)), capsule((.45, .54, .07), (.44, .50, .11), .034)), 'brazoL', PLAST, .42, 300, res=40, espejo='brazoR')
    pierna(F, .145, .40, '#5b5853', '#3d3b38')
    # llave de cuerda
    F.pieza('llave', sunion(.025, rcyl((0, .70, -.32), .045, .12, .01, 2), mirror(torus((.160, .70, -.46), .115, .044, 2)), sphere((0, .70, -.46), .066)), 'llave', '#9fb0bf', .2, 520, res=44)
    F.pieza('hilo', capsule((.49, 1.36, 0), (.60, 1.215, .05), .0085), 'etiq', '#f4efe2', .8, 40, res=20)
    eq = lambda P: np.maximum(rbox((.615, 1.06, .055), (.105, .165, .012), .01)(P), (np.abs(P[:, 0] - .615) + (P[:, 1] - 1.06) - .20) * .7)
    F.pieza('etiqueta', eq, 'etiq', '#f7f3e8', .7, 120, res=30)
    F.calca('etiqueta', None, 'etiq', (.615, 1.045, .067), (0, 0, 1), .18, .25, 'colgante')
    F.calca('cara', base, 'cabeza', (.012, 1.225, .3), (0, .10, 1), .88, .535, 'cara_copia', 12, 7, off=.005, cara=True)
    F.calca('pecho', tr, 'pecho', (0, .70, .2), (0, 0, 1), .34, .24, 'barras_pecho', 6, 3)


@figura
def caja(F):
    h = F.hueso
    h('root', None, 0, 0, 0); h('cadera', 'root', 0, .42, 0); h('caja', 'cadera', 0, .44, 0)
    X, Y, Z, T = .57, .88, .50, 1.32
    h('tapaF', 'caja', 0, T, Z - .01); h('tapaB', 'caja', 0, T, -Z + .01); h('tapaL', 'caja', X - .01, T, 0); h('tapaR', 'caja', -X + .01, T, 0); h('ojos', 'caja', 0, 1.06, .46)
    out = rbox((0, Y, 0), (X, .44, Z), .035); inn = rbox((0, Y + .07, 0), (X - .035, .44, Z - .035), .02)
    ran = prisma(caja2(0, 1.06, .34, .125, .124), Z, .10, .01)
    cj = ssub(.010, lambda P: np.maximum(out(P), -inn(P)), ran)
    F.pieza('caja', cj, 'caja', CARTON, .82, 1000, paso=.0165, tinte=[lambda P: (smooth(.012, -.004, inn(P) - .012) * (P[:, 1] > .5), srgb('#5a4f40'))])
    F.pieza('fondo', rbox((0, .98, .40), (.50, .30, .012), .01), 'caja', '#15131a', .9, 24, res=30, ao=0)
    F.pieza('ojos', mirror(ellipsoid((.155, 1.065, .47), (.092, .112, .055))), 'ojos', '#fffbe9', .2, 320, res=44, luz=1)
    F.pieza('pupilas', mirror(ellipsoid((.142, 1.055, .505), (.040, .056, .030))), 'ojos', '#15131a', .1, 160, res=44, ao=0)
    fl = lambda c, hh: rbox(c, hh, .014)
    F.pieza('tapaF', fl((0, T, Z + .135), (X - .03, .017, .145)), 'tapaF', CARTON2, .85, 90, res=40)
    F.pieza('tapaB', fl((0, T, -Z - .135), (X - .03, .017, .145)), 'tapaB', CARTON2, .85, 90, res=40)
    F.pieza('tapaL', fl((X + .16, T, 0), (.17, .017, Z - .03)), 'tapaL', CARTON2, .85, 90, res=40, espejo='tapaR')
    cin = lambda P: np.maximum(np.maximum(grow(out, .006)(P), -grow(out, -.02)(P)), np.maximum(np.abs(P[:, 0]) - .075, np.where(P[:, 2] > 0, P[:, 1] - .40, P[:, 1] - 1.6)))
    F.pieza('cinta', lambda P: np.maximum(cin(P), P[:, 1] - 1.31), 'caja', '#a39a86', .35, 180, paso=.02)
    pierna(F, .25, .46, OSC, '#5c5952', r=.10, l=.21, w=.14)
    F.calca('boca', None, 'caja', (0, .755, Z + .005), (0, 0, 1), .70, .30, 'boca_caja', cara=True)
    F.calca('lado', None, 'caja', (X + .005, .84, 0), (1, 0, 0), .60, .50, 'fragil', espejo='caja')
    F.calca('atras', None, 'caja', (0, .94, -Z - .008), (0, 0, -1), .78, .42, 'envio')


@figura
def rociador(F):
    h = F.hueso
    h('root', None, 0, 0, 0); h('cadera', 'root', 0, .40, 0); h('cuerpo', 'cadera', 0, .42, 0); h('cabeza', 'cuerpo', 0, 1.20, 0); h('gatillo', 'cabeza', 0, 1.40, .17)
    bot = sunion(.10, superell((0, .74, 0), (.43, .37, .33), 3.4), cono((0, 1.10, 0), .24, .12, .09, .03))
    F.pieza('botella', bot, 'cuerpo', '#e2dccd', .28, 700, res=60)
    # agua gris que se ve por la franja del costado
    F.pieza('franja', mirror(lambda P: np.maximum(grow(bot, .006)(P), np.maximum(-grow(bot, -.02)(P), np.maximum(np.abs(P[:, 2]) - .05, np.maximum(P[:, 1] - .98, .50 - P[:, 1]))))), 'cuerpo', '#6f7480', .1, 260, paso=.017)
    ang = lambda P: np.arctan2(P[:, 2], P[:, 0])
    F.pieza('rosca', lambda P: rcyl((0, 1.22, 0), .175, .075, .02)(P) + .010 * np.cos(ang(P) * 18), 'cabeza', '#6b6862', .4, 420, paso=.0135)
    cab = sunion(.05, rbox((0, 1.43, -.03), (.145, .125, .27), .07), rbox((0, 1.455, .27), (.092, .080, .16), .045), sphere((0, 1.42, -.26), .11))
    F.pieza('cabeza', cab, 'cabeza', '#8d929b', .3, 560, res=56)
    F.pieza('punta', ssub(.008, rcyl((0, 1.455, .465), .085, .055, .02, 2), rcyl((0, 1.455, .52), .034, .05, .01, 2)), 'cabeza', ROJO, .32, 300, res=34)
    F.pieza('gatillo', xf(spline([(0, 0, 0), (0, -.10, .10), (0, -.24, .13), (0, -.33, .22)], [.052, .054, .048, .042], .01, 5), (0, 1.375, .20), (0, 0, 0)), 'gatillo', ROJO, .32, 260, res=40)
    F.ojos('cabeza', .168, 1.63, .09, .165, iris='#7fa3b8', parp='#8d929b')
    pierna(F, .155, .44, OSC, '#5c5952', r=.066, l=.22, w=.135)
    F.calca('frente', bot, 'cuerpo', (0, .73, .2), (0, 0, 1), .60, .52, 'quitacolor', 8, 4, off=.007)
    F.calca('atras', bot, 'cuerpo', (0, .73, -.2), (0, 0, -1), .46, .34, 'envio', 8, 4, off=.007)


@figura
def escudo(F):
    h = F.hueso
    h('root', None, 0, 0, 0); h('cadera', 'root', 0, .38, -.12); h('cuerpo', 'cadera', 0, .42, -.12); h('cabeza', 'cuerpo', 0, 1.12, -.14)
    h('brazoL', 'cuerpo', .30, .94, -.06); h('brazoR', 'cuerpo', -.30, .94, -.06); h('escudo', 'cuerpo', 0, .92, .46); h('blanco', 'cuerpo', 0, .86, -.44)
    curva = lambda P: P + V(0, .06, 0) + np.stack([0 * P[:, 0], 0 * P[:, 0], .20 * P[:, 0] ** 2], 1)
    tag2 = lambda x, y: np.maximum(caja2(0, .85, .76, .77, .06)(x, y), (np.abs(x) + y - 1.98) * .7071)
    tag = lambda P: ssub(.012, prisma(tag2, .52, .048, .032), rcyl((0, 1.44, .52), .072, .1, .005, 2))(curva(P))
    F.pieza('escudo', tag, 'escudo', '#efe9db', .5, 900, paso=.019)
    F.pieza('ojal', lambda P: torus((0, 1.44, .52), .092, .050, 2)(curva(P)), 'escudo', '#9fb0bf', .2, 260, res=40)
    F.pieza('cordon', spline([(.0, 1.42, .50), (.12, 1.55, .54), (.30, 1.62, .56), (.44, 1.52, .58), (.36, 1.38, .60), (.16, 1.40, .60), (0, 1.44, .56)], [.024] * 7, 0, 5), 'escudo', ROJO, .8, 280, res=44)
    F.pieza('agarre', mirror(rbox((.36, .94, .40), (.05, .13, .05), .03)), 'escudo', OSC, .6, 160, res=40)
    F.pieza('cuerpo', superell((0, .74, -.14), (.345, .36, .30), 2.4), 'cuerpo', '#8b8883', .7, 380, res=44)
    F.pieza('cinto', lambda P: np.maximum(grow(superell((0, .74, -.14), (.345, .36, .30), 2.4), .012)(P), np.abs(P[:, 1] - .60) - .045), 'cuerpo', OSC, .6, 200, res=44)
    cab = superell((0, 1.42, -.12), (.41, .33, .37), 2.7)
    F.pieza('cabeza', cab, 'cabeza', PLAST, .42, 520, res=54)
    ang = lambda P: np.arctan2(P[:, 2] + .13, P[:, 0])
    F.pieza('tapa', lambda P: rcyl((0, 1.735, -.13), .385, .095, .035)(P) + .012 * np.cos(ang(P) * 20) * smooth(.30, .36, np.hypot(P[:, 0], P[:, 2] + .13)), 'cabeza', '#8d929b', .28, 720, paso=.017)
    F.ojos('cabeza', .165, 1.535, .185, .132, iris='#c98a3a', parp=PLAST)
    F.pieza('brazo', sunion(.03, capsule((.30, .94, -.06), (.44, .90, .24), .075, .068), sphere((.38, .94, .37), .105)), 'brazoL', PLAST, .42, 240, res=38, espejo='brazoR')
    pierna(F, .16, .40, GRIS, '#5c5952', z=-.12)
    # el punto débil: un cojín-diana color neón en la espalda
    d = V(0, .34, -.94); d /= np.linalg.norm(d); c = V(0, .88, -.46)
    bl = xf(lambda P: superell((0, 0, 0), (.31, .31, .085), 2.3)(P), c, (np.arcsin(d[1]), np.pi, 0))
    F.pieza('blanco', bl, 'blanco', NEON, .4, 360, res=44, luz=1)
    F.calca('blanco', bl, 'blanco', c, d, .415, .415, 'diana_espalda', 6, 6, lejos=.4, off=.009)
    F.calca('frente', tag, 'escudo', (0, .665, .5), (0, 0, 1), 1.30, 1.13, 'etiqueta_gigante', 10, 6, off=.007)


@figura
def dron(F):
    h = F.hueso
    h('root', None, 0, 0, 0); h('cuerpo', 'root', 0, 0, 0); h('sello', 'cuerpo', 0, -.20, 0)
    RX, RZ, RY = .56, .46, .10
    for i, (a, b) in enumerate([(1, 1), (-1, 1), (1, -1), (-1, -1)]): h(f'rotor{i + 1}', 'cuerpo', a * RX, RY + .085, b * RZ)
    cu = superell((0, .02, 0), (.38, .235, .36), 2.6)
    F.pieza('cuerpo', cu, 'cuerpo', PLAST, .4, 520, res=54)
    F.pieza('faja', lambda P: np.maximum(grow(cu, .010)(P), np.abs(P[:, 1] + .055) - .030), 'cuerpo', '#8d929b', .3, 260, res=54)
    qs = lambda f: (lambda P: f(np.stack([np.abs(P[:, 0]), P[:, 1], np.abs(P[:, 2])], 1)))
    F.pieza('patas', qs(sunion(.03, capsule((.20, .0, .16), (RX, RY - .02, RZ), .052, .042), rcyl((RX, RY, RZ), .085, .075, .02))), 'cuerpo', OSC, .45, 520, res=70)
    F.pieza('aros', qs(union(torus((RX, RY + .085, RZ), .275, .024), capsule((RX - .27, RY + .08, RZ), (RX + .27, RY + .08, RZ), .012), )), 'cuerpo', '#8d929b', .35, 1000, res=90)
    asp = lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - .225, np.abs(P[:, 2]) - .042 * (1 - .25 * np.abs(P[:, 0]) / .225)), np.abs(P[:, 1] - .30 * P[:, 2] * np.sign(P[:, 0])) - .008) - .004
    F.pieza('aspa', union(asp, sphere((0, .005, 0), .034)), 'root', '#3a3936', .3, 200, res=56, inst=[(f'rotor{i}', i * .7) for i in (1, 2, 3, 4)], ao=.3)
    F.pieza('cuello', rcyl((0, -.27, 0), .085, .13, .02), 'sello', '#8fa0ae', .2, 200, res=28)
    F.pieza('taco', cono((0, -.44, 0), .33, .27, .085, .035), 'sello', '#8a6a4c', .5, 420, res=44)
    F.pieza('goma', rcyl((0, -.545, 0), .315, .035, .015), 'sello', ROJO, .7, 260, res=44)
    F.pieza('antena', capsule((.16, .20, -.18), (.24, .46, -.25), .014, .010), 'cuerpo', OSC, .4, 60, res=26)
    F.pieza('foco', sphere((.245, .475, -.255), .042), 'cuerpo', '#ff4a36', .2, 120, res=16, luz=1)
    F.ojos('cuerpo', 0, .10, .275, .175, iris=ROJO, parp='#8d929b', uno=True, bajo=True)
    F.calca('arriba', cu, 'cuerpo', (0, .2, -.10), (0, 1, 0), .46, .27, 'envio', 6, 5, up=(0, 0, -1), lejos=.6)
