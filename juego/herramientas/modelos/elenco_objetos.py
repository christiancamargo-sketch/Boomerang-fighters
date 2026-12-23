"""OBJETOS DE NIVEL: lo que se rompe, se cuida o se recoge. INKCAP = color, neón limón y negro."""
from elenco_base import *

NEON, NEGRO, HUESO, MAG, CIA, AMA = '#ccff00', '#17161b', '#fffaf0', '#ff2f87', '#16c4e4', '#ffd21f'
TILT = -.72                                                                              # la diana mira a la cámara de juego


@figura
def blanco(F):
    """Diana INKCAP sobre un resorte. La violeta solo se tumba de banda."""
    h = F.hueso; h('root', None, 0, 0, 0); h('res1', 'root', 0, .14, 0); h('res2', 'res1', 0, .38, 0); h('cara', 'res2', 0, .92, .02); h('dn', 'cara', 0, .92, .02); h('db', 'cara', 0, .92, .02)
    F.pieza('base', sunion(.03, cono((0, .07, 0), .40, .30, .07, .04), rcyl((0, .15, 0), .19, .05, .03)), 'root', NEGRO, .3, 240, res=44)
    F.pieza('aro', torus((0, .055, 0), .385, .035), 'root', '#23261a', .3, 260, res=60, luz=2)
    esp = lambda y0, y1, n: polycapsule([(np.cos(t) * .125, y0 + (y1 - y0) * t / (n * 2 * np.pi), np.sin(t) * .125) for t in np.linspace(0, n * 2 * np.pi, int(n * 10) + 1)], [.032] * (int(n * 10) + 1))
    F.pieza('resorte1', esp(.18, .42, 1.8), 'res1', '#d5dbe4', .12, 260, res=54, ao=.4); F.pieza('resorte2', esp(.42, .74, 2.4), 'res2', '#d5dbe4', .12, 320, res=54, ao=.4)
    g = lambda f: xf(f, (0, .92, .02), (TILT, 0, 0))
    F.pieza('respaldo', g(sunion(.03, rcyl((0, 0, -.06), .50, .045, .04, 2), rcyl((0, 0, -.13), .16, .05, .03, 2))), 'cara', NEGRO, .3, 260, res=54)
    F.suelta('disco', xf(sunion(.03, rcyl((0, 0, .02), .54, .055, .05, 2), torus((0, 0, .035), .50, .055, 2)), (0, 0, 0), (TILT, 0, 0)), '#ffffff', .3, 1250, res=72)
    F.ref('blanco/disco', 'dn', color=NEON, luz=1); F.ref('blanco/disco', 'db', color='#8b4dff', luz=1)
    d = V(0, np.sin(-TILT), np.cos(TILT)); c = V(0, .92, .02) + d * .080
    F.calca('dn', None, 'dn', c, d, .86, .86, 'diana_inkcap'); F.calca('db', None, 'db', c, d, .90, .90, 'diana_banda')


@figura
def muneco(F):
    """Monito porfiado de tela: cae, rebota y se vuelve a parar."""
    h = F.hueso; TEL, PAR = '#e9c48f', '#d99a55'
    h('root', None, 0, 0, 0); h('cuerpo', 'root', 0, .30, 0); h('cabeza', 'cuerpo', 0, .96, 0); h('brL', 'cuerpo', .40, .78, 0); h('brR', 'cuerpo', -.40, .78, 0); h('tuza', 'cabeza', 0, 1.62, 0)
    for n in ('pn', 'pz', 'pv'): h(n, 'cuerpo', 0, .56, .42)
    F.pieza('base', lambda P: np.maximum(ellipsoid((0, .32, 0), (.50, .33, .50))(P), P[:, 1] - .34), 'cuerpo', '#2b3a8f', .25, 320, res=46)
    F.pieza('aro', torus((0, .345, 0), .485, .040), 'cuerpo', NEON, .3, 260, res=60)
    cu = sunion(.05, ellipsoid((0, .60, 0), (.46, .42, .43)), sphere((0, .86, 0), .30)); F.pieza('torso', lambda P: np.maximum(cu(P), .33 - P[:, 1]), 'cuerpo', TEL, .9, 420, res=50)
    ca = ellipsoid((0, 1.24, 0), (.42, .37, .40)); F.pieza('cabeza', ca, 'cabeza', TEL, .9, 460, res=48)
    F.pieza('cuello', torus((0, .92, 0), .235, .055), 'cuerpo', '#e23b4e', .6, 220, res=44)
    F.pieza('brazo', sunion(.03, capsule((.38, .78, 0), (.60, .62, .05), .11, .13), sphere((.62, .60, .06), .145)), 'brL', PAR, .9, 200, res=36, espejo='brR')
    F.pieza('oreja', mirror(ellipsoid((.40, 1.28, 0), (.07, .11, .10))), 'cabeza', PAR, .9, 160, res=44)
    F.pieza('tuza', sunion(.02, *[capsule((0, 1.58, 0), (np.sin(a) * .14, 1.80, np.cos(a) * .14), .045, .030) for a in np.linspace(0, 2 * np.pi, 6)[:-1]], sphere((0, 1.60, 0), .07)), 'tuza', '#e23b4e', .8, 260, res=44)
    F.calca('cara', ca, 'cabeza', (0, 1.25, .3), (0, .10, 1), .66, .46, 'cara_trapo', 8, 6, cara=True)
    for n, k in (('pn', 'diana_inkcap'), ('pz', 'pecho_zaz'), ('pv', 'pecho_vacio')): F.calca(n, cu, n, (0, .60, .3), (0, .18, 1), .54, .54, k, 7, 7, off=.012)
    F.pieza('parche', lambda P: np.maximum(np.maximum(grow(cu, .012)(P), -P[:, 2] * 0 + np.hypot(P[:, 0], P[:, 1] - .60) - .305), .05 - P[:, 2]), 'cuerpo', HUESO, .8, 200, res=46, ao=0)


@figura
def gota(F):
    F.hueso('root', None, 0, 0, 0); F.hueso('g', 'root', 0, .42, 0)
    f = sunion(.10, sphere((0, .40, 0), .27), cono((0, .72, 0), .20, .02, .20, .02)); F.pieza('gota', f, 'g', '#ffffff', .06, 420, res=48, ao=0, luz=1)
    F.pieza('brillo', xf(ellipsoid((0, 0, 0), (.050, .085, .02)), (-.13, .50, .215), (-.30, -.5, .35)), 'g', '#ffffff', .1, 80, res=24, ao=0, luz=2)
    F.pieza('ojos', mirror(ellipsoid((.085, .385, .250), (.034, .052, .024))), 'g', '#1a1822', .1, 120, res=34, ao=0)
    F.pieza('sonrisa', spline([(-.045, .315, .262), (0, .290, .268), (.045, .315, .262)], [.012] * 3, 0, 4), 'g', '#1a1822', .2, 80, res=26, ao=0)


@figura
def marca(F):
    h = F.hueso; h('root', None, 0, 0, 0); h('aro', 'root', 0, .05, 0); h('flecha', 'root', 0, 1.55, 0)
    an = lambda P: np.arctan2(P[:, 2], P[:, 0])
    F.pieza('aro', lambda P: np.maximum(anillo((0, .05, 0), .98, .04, .075, .03)(P), .10 - np.abs(np.sin(an(P) * 3))), 'aro', NEON, .3, 420, res=70, luz=1, ao=0)
    F.pieza('puntas', union(*[xf(cono((0, 0, 0), .13, .01, .10, .015), (np.cos(a) * .72, .05, np.sin(a) * .72), (0, -a, np.pi / 2)) for a in np.arange(3) * 2 * np.pi / 3 + np.pi / 6]), 'aro', NEON, .3, 200, res=60, luz=1, ao=0)
    fl = sunion(.02, prisma(caja2(0, 1.62, .13, .25, .03), 0, .10, .04), prisma(lambda x, y: np.maximum((np.abs(x) + (1.42 - y) * .95 - .36) * .72, y - 1.43), 0, .10, .04))
    def flecha(P): return prisma(lambda x, y: np.minimum(caja2(0, 1.68, .13, .24, .03)(x, y), np.maximum((np.abs(x) - (y - 1.02) * .95) * .72, y - 1.46)), 0, .10, .04)(P)
    F.pieza('flecha', flecha, 'flecha', NEON, .25, 260, res=50, luz=1, ao=0); F.pieza('sombra', lambda P: np.maximum(grow(flecha, .045)(P), np.abs(P[:, 2]) - .07), 'flecha', NEGRO, .4, 260, res=54, ao=0)


@figura
def tinta(F):
    """El frasco de Tinta Madre: está viva, y le preocupa lo que le vayan a hacer."""
    h = F.hueso; LAT = '#f2b437'
    h('root', None, 0, 0, 0); h('frasco', 'root', 0, .30, 0); h('nivel', 'frasco', 0, .40, 0); h('ola', 'frasco', 0, 1.60, 0); h('corcho', 'frasco', 0, 2.08, 0); h('etiq', 'frasco', 0, .92, .74); h('etiq2', 'frasco', 0, .92, -.74); h('collar', 'frasco', 0, 1.86, 0)
    F.pieza('pedestal', sunion(.03, rcyl((0, .10, 0), .84, .10, .05), rcyl((0, .25, 0), .70, .07, .04)), 'root', NEGRO, .3, 360, res=54)
    F.pieza('aro', torus((0, .205, 0), .80, .040), 'root', NEON, .3, 320, res=64, luz=2)
    ga = [srgb(MAG), srgb('#8b4dff'), srgb(CIA)]; mezcla = lambda P: (smooth(.0, 1.0, (P[:, 1] - .4) / 1.2 + .16 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 2 + P[:, 1] * 3.4)))
    F.pieza('tinta', sinter(.05, superell((0, 1.02, 0), (.665, .70, .665), 3.2), lambda P: P[:, 1] - 1.60), 'nivel', MAG, .1, 700, res=48, ao=0, luz=1, tinte=[lambda P: (smooth(.25, .55, mezcla(P)), ga[1]), lambda P: (smooth(.60, .92, mezcla(P)), ga[2])])
    F.pieza('ola', lambda P: rcyl((0, 1.60, 0), .655, .035, .03)(P) - .03 * np.sin(P[:, 0] * 7) * np.sin(P[:, 2] * 6), 'ola', '#5fe6ff', .06, 260, res=48, ao=0, luz=1)
    F.pieza('cuello', sunion(.02, torus((0, 1.90, 0), .40, .055), torus((0, 1.80, 0), .42, .03)), 'collar', LAT, .16, 420, res=54, ao=.4)
    F.pieza('corcho', sunion(.03, cono((0, 2.02, 0), .34, .39, .13, .04), rcyl((0, 2.16, 0), .42, .04, .03)), 'corcho', '#c98f55', .85, 300, res=44)
    F.ojos('ola', .20, 1.74, .36, .150, iris=NEON, parp='#5fe6ff')
    vid = sunion(.07, superell((0, 1.02, 0), (.76, .78, .76), 3.2), rcyl((0, 1.78, 0), .40, .16, .05)); F.suelta('vidrio', vid, '#ffffff', .05, 620, res=50)
    F.calca('etiq', vid, 'etiq', (0, .92, .5), (0, 0, 1), .94, .52, 'et_tinta', 10, 4, off=.014); F.calca('etiq2', vid, 'etiq2', (0, .92, -.5), (0, 0, -1), .94, .52, 'et_tinta', 10, 4, off=.014)


@figura
def carrito(F):
    """El carrito del drop: paletas no, gorras sí. Sus faros se asustan. Frente = +Z."""
    h = F.hueso; LAT = '#e8edf3'
    h('root', None, 0, 0, 0); h('caja', 'root', 0, .40, 0); h('tapa', 'caja', 0, 1.06, -.10); h('sombri', 'caja', 0, 1.0, -.46); h('lona', 'sombri', 0, 2.32, -.46); h('timbre', 'caja', .44, 1.10, .50)
    cu = superell((0, .74, .02), (.62, .36, .78), 5); F.pieza('cuerpo', cu, 'caja', MAG, .16, 620, res=54)
    F.pieza('franja', lambda P: np.maximum(grow(cu, .016)(P), np.abs(P[:, 1] - .60) - .075), 'caja', NEON, .3, 300, res=54, ao=.4)
    F.pieza('chasis', sunion(.04, rbox((0, .36, 0), (.50, .06, .70), .04), rcyl((0, .34, -.32), .05, .66, .02, 0)), 'caja', NEGRO, .4, 240, res=54)
    F.pieza('borde', rbox((0, 1.09, 0), (.64, .045, .80), .04), 'caja', LAT, .14, 260, res=54)
    F.pieza('defensa', spline([(-.52, .50, .72), (-.34, .48, .86), (.34, .48, .86), (.52, .50, .72)], [.05, .06, .06, .05], 0, 5), 'caja', LAT, .14, 220, res=48)
    F.pieza('manubrio', spline([(-.40, .86, -.74), (-.40, 1.12, -1.04), (.40, 1.12, -1.04), (.40, .86, -.74)], [.045] * 4, 0, 5), 'caja', LAT, .14, 260, res=54)
    F.ojos('caja', .27, .84, .76, .165, iris=CIA, parp='#c91e66')
    F.pieza('aro_faro', mirror(xf(torus((0, 0, 0), .178, .030, 2), (.27, .84, .765), (0, 0, 0))), 'caja', LAT, .12, 320, res=60)
    F.calca('lado', cu, 'caja', (.5, .82, -.05), (1, 0, 0), .92, .30, 'logo_neon', 6, 3, espejo='caja'); F.calca('frente', None, 'caja', (0, .60, .835), (0, 0, 1), .30, .10, 'placa_drop')
    # cajas del drop apiladas (una sola caja repetida): se van perdiendo con los golpes
    F.suelta('cajita', rbox((0, 0, 0), (.225, .20, .20), .022), '#ffffff', .85, 420, res=34); F.suelta('cinta', rbox((0, 0, 0), (.048, .211, .211), .016), NEON, .4, 300, res=40)
    for i, (x, y, z, e, a, col) in enumerate(((-.245, 1.325, .28, 1, .2, '#c98f55'), (.245, 1.325, .22, 1, -.15, '#d9a066'), (-.02, 1.71, .24, .95, .4, '#c98f55'))): h(f'cj{i}', 'caja', x, y, z); F.ref('carrito/cajita', f'cj{i}', e, col, ry=a); F.ref('carrito/cinta', f'cj{i}', e, ry=a)
    # sombrilla
    F.pieza('poste', rcyl((0, 1.66, -.46), .038, .72, .02), 'sombri', LAT, .14, 160, res=60)
    R, H = .92, np.pi / 8; an = lambda P: np.arctan2(P[:, 0], P[:, 2])                  # un gajo inflado, ocho veces
    def gajo(P): a = np.clip(an(P) / H, -1.2, 1.2); q = P / (1 + .035 * np.cos(a * np.pi / 2))[:, None]; return np.maximum(np.maximum(np.maximum(ellipsoid((0, -.24, 0), (R, .46, R))(q), -ellipsoid((0, -.30, 0), (R * .955, .46, R * .955))(q)), np.abs(P[:, 0]) * np.cos(H) - P[:, 2] * np.sin(H) - .004), -.17 - .055 * np.cos(a * np.pi / 2) - P[:, 1])
    F.suelta('gajo', gajo, '#ffffff', .5, 560, res=44)
    for k in range(8): F.ref('carrito/gajo', 'lona', color=NEGRO if k % 2 else NEON, ry=k * np.pi / 4)
    F.pieza('punta', sphere((0, 2.56, -.46), .07), 'lona', MAG, .2, 80, res=20)
    F.pieza('timbre', sunion(.01, sphere((.44, 1.17, .50), .085), rcyl((.44, 1.26, .50), .025, .03, .01)), 'timbre', '#f2b437', .1, 120, res=28)
    ru = []
    for i, (x, y, z) in enumerate(((.62, .34, -.32), (-.62, .34, -.32), (0, .20, .52))): h(f'ru{i}', 'root', x, y, z)
    ry = lambda P: np.arctan2(P[:, 1], P[:, 2]); F.pieza('rueda', sunion(.01, rcyl((0, 0, 0), .10, .075, .03, 0), torus((0, 0, 0), .285, .055, 0), *[capsule((0, np.cos(a) * .26, np.sin(a) * .26), (0, -np.cos(a) * .26, -np.sin(a) * .26), .028) for a in np.arange(3) * np.pi / 3]), 'root', '#ffffff', .4, 520, res=50, inst=[('ru0', 0), ('ru1', 0)], grupo='r', tinte=lambda P: (smooth(.250, .258, np.hypot(P[:, 1], P[:, 2])), srgb('#26242c')))
    F.pieza('rueda2', sunion(.01, rcyl((0, 0, 0), .20, .07, .04, 0), rcyl((0, 0, 0), .08, .09, .02, 0)), 'root', '#26242c', .5, 160, res=34, inst=[('ru2', 0)], grupo='s')
