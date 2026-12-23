"""
Fábrica GENERIK: prensa hidráulica, rodillo de trituradora, tapa del tanque, válvula, tablero, gorra gris y utilería.
Uso: /opt/bl/venv/bin/python herramientas/modelos/arena_fabrica.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
from arena_rodeo import esc, pinta, smooth
OUT = os.path.join(os.path.dirname(__file__), '../../recursos/modelos')
GRIS, GRISO, AMA, NEG, CRO, BEI, ROJ = '#a9a498', '#5d5a55', '#ffc21a', '#26252a', '#c9ccd2', '#d8cfbb', '#d8321f'


def prensa():
    """Cabezal: la cara que golpea queda en y=0; mide 2.1 × 2.1."""
    S = {}
    plancha = rbox((0, .17, 0), (1.05, .17, 1.05), .055); cuerpo = rbox((0, .74, 0), (.86, .44, .86), .11); hombro = rbox((0, 1.25, 0), (.60, .14, .60), .07)
    nerv = lambda P: np.min([rbox((s * .87, .70, x), (.055, .34, .05), .02)(P) for s in (-1, 1) for x in (-.45, 0, .45)] + [rbox((x, .70, s * .87), (.05, .34, .055), .02)(P) for s in (-1, 1) for x in (-.45, .45)], 0)
    f = sunion(.05, sunion(.04, plancha, cuerpo), hombro, nerv); m = esc(f, (-1.2, -.05, -1.2), (1.2, 1.5, 1.2), .026, 2600, GRIS, .42); m.ao(f, .8); pinta(m, lambda P: smooth(.345, .325, P[:, 1]), NEG, .4); S['prensa'] = m
    esq = lambda P: np.min([rcyl((sx * .80, .40, sz * .80), .135, .10, .03)(P) for sx in (-1, 1) for sz in (-1, 1)], 0); S['prensa_tuercas'] = esc(esq, (-1.1, .2, -1.1), (1.1, .6, 1.1), .022, 900, AMA, .35)
    # dientes de goma abajo: deja huella
    piston = lambda P: sunion(.02, rcyl((0, 1.55, 0), .38, .20, .04), rcyl((0, 1.80, 0), .43, .06, .02))(P); S['prensa_collar'] = esc(piston, (-.5, 1.3, -.5), (.5, 1.9, .5), .022, 700, AMA, .3)
    return S


def piezas():
    S = {}
    # rodillo dentado (eje en X, largo 1.86) — cuatro discos de colmillos alternados
    def rod(P):
        r = np.hypot(P[:, 1], P[:, 2]); a = np.arctan2(P[:, 2], P[:, 1]); d = np.maximum(r - .20, np.abs(P[:, 0]) - .92)
        for i, x in enumerate(np.linspace(-.78, .78, 7)):
            b = ((a + i * .52) / (2 * np.pi) * 7) % 1; R = .29 + .17 * (b ** 1.3) ; d = np.minimum(d, np.maximum((r - R) * .62, np.abs(P[:, 0] - x) - .062) - .012)
        return d
    m = esc(rod, (-1.0, -.52, -.52), (1.0, .52, .52), .017, 3600, '#b7b9c0', .34); r = np.hypot(m.v[:, 1], m.v[:, 2]); m.color *= (.42 + .58 * smooth(.20, .40, r))[:, None]; S['rodillo'] = m
    # tapa del tanque: domo con brida y tornillos (eje en X, mira a +X)
    dom = inter(ellipsoid((0, 0, 0), (.62, 1.30, 1.30)), halfspace((-1, 0, 0), 0)); bri = rcyl((-.02, 0, 0), 1.44, .11, .04, axis=0); tor = lambda P: np.min([rcyl((.12, np.cos(a) * 1.35, np.sin(a) * 1.35), .062, .05, .015, axis=0)(P) for a in np.linspace(0, 2 * np.pi, 17)[:-1]], 0)
    f = sunion(.04, dom, bri); f2 = union(f, tor); m = esc(f2, (-.3, -1.6, -1.6), (.8, 1.6, 1.6), .030, 2400, GRIS, .38); m.ao(f2, .7); pinta(m, lambda P: smooth(.01, -.01, tor(P)), AMA, .3); S['tapa'] = m
    aro = lambda P: sunion(.02, torus((0, 0, 0), 1.36, .075, axis=0), rcyl((0, 0, 0), 1.38, .05, .02, axis=0))(P); hol = rcyl((0, 0, 0), 1.29, .4, .01, axis=0); S['cincho'] = esc(ssub(.01, aro, hol), (-.2, -1.6, -1.6), (.2, 1.6, 1.6), .024, 900, AMA, .34)
    # válvula de volante
    vol = sunion(.02, torus((0, 0, 0), .20, .030, axis=2), *[capsule((0, 0, 0), (.20 * np.cos(a), .20 * np.sin(a), 0), .018) for a in np.linspace(0, 2 * np.pi, 6)[:-1]], sphere((0, 0, .01), .05)); S['valvula'] = esc(vol, (-.3, -.3, -.1), (.3, .3, .1), .011, 800, ROJ, .35)
    man = sunion(.015, rcyl((0, 0, 0), .15, .05, .02, axis=2), rcyl((0, -.18, -.01), .035, .07, .01)); S['manometro'] = esc(man, (-.2, -.3, -.1), (.2, .2, .1), .012, 420, '#ffffff', .35)
    # tablero de control (1.3 × 1.0 × 0.7, inclinado hacia el frente)
    incl = halfspace((0, 1, .42), .552); caja = rbox((0, .40, 0), (.63, .40, .48), .05); tb = ssub(.03, inter(caja, incl), rbox((0, .07, .50), (.52, .07, .06), .02)); m = esc(tb, (-.75, -.05, -.6), (.75, .9, .6), .018, 900, BEI, .5); m.v[:, 1] = np.maximum(m.v[:, 1], 0); m.ao(tb, .5); pinta(m, lambda P: smooth(.145, .125, P[:, 1]), GRISO, .6); S['tablero'] = m
    # la gorra GENERIK: idéntica, plana, sin gracia
    cop = inter(superell((0, 0, 0), (.46, .42, .50), 2.3), halfspace((0, -1, 0), 0)); vis = inter(superell((0, .03, .52), (.41, .024, .50), 2.5), halfspace((0, 0, -1), -.28)); bot = sphere((0, .425, 0), .045)
    ang = lambda P: np.abs(((np.arctan2(P[:, 0], P[:, 2]) / (np.pi / 3)) + 100.0) % 1 - .5) * (np.pi / 3) * np.hypot(P[:, 0], P[:, 2])  # distancia a la costura de cada gajo
    cos = lambda P: smooth(.034, .012, np.where(P[:, 1] > .05, ang(P), 1)) * smooth(.52, .47, np.abs(P[:, 2]))
    cop2 = lambda P: cop(P) + .016 * cos(P); g = sunion(.012, cop2, vis, bot); m = esc(g, (-.6, -.03, -.6), (.6, .5, 1.1), .0165, 1180, '#b9b3a7', .85); m.ao(g, .5); pinta(m, lambda P: cos(P) * .8, '#6f6a62', .9); pinta(m, lambda P: smooth(.50, .53, P[:, 2]) * smooth(.09, .06, P[:, 1]), '#8b857b', .85); pinta(m, lambda P: smooth(.41, .425, P[:, 1]), '#6f6a62', .8); S['gorra'] = m
    # lámpara industrial (campana, foco aparte), garrafón y silla de oficina no: archivero ya va en caja
    cam = ssub(.01, sunion(.05, inter(ellipsoid((0, .0, 0), (.40, .36, .40)), halfspace((0, -1, 0), 0)), rcyl((0, .40, 0), .09, .10, .03)), inter(ellipsoid((0, -.02, 0), (.36, .31, .36)), halfspace((0, -1, 0), .05))); m = esc(cam, (-.5, -.05, -.5), (.5, .6, .5), .018, 900, '#6e7a72', .4); pinta(m, lambda P: smooth(.0, -.012, ellipsoid((0, -.02, 0), (.372, .322, .372))(P)), '#fff0c8', .5); S['lampara'] = m
    # maniquí de oficina: el empleado del mes (cabeza lisa sin cara, traje gris y corbata)
    tr = sunion(.06, superell((0, .32, 0), (.34, .34, .23), 2.6), mirror(capsule((.30, .52, 0), (.42, .16, .06), .10, .085))); cb = superell((0, .98, .01), (.32, .30, .29), 2.35); m = merge(esc(tr, (-.6, -.05, -.35), (.6, .75, .35), .022, 700, '#77736c', .7), esc(cb, (-.4, .6, -.4), (.4, 1.35, .4), .024, 420, '#e4ddcc', .35), esc(sunion(.01, ellipsoid((0, .44, .245), (.045, .16, .025)), ellipsoid((0, .63, .235), (.05, .035, .03))), (-.1, .2, .15), (.1, .7, .3), .012, 140, '#4c4a48', .5)); S['nadie'] = m
    # garrafón de agua
    gar = sunion(.03, rcyl((0, .95, 0), .20, .22, .07), rcyl((0, .70, 0), .09, .06, .02)); S['garrafon'] = esc(gar, (-.3, .6, -.3), (.3, 1.25, .3), .018, 420, '#a8c4cc', .12)
    return S


if __name__ == '__main__':
    T = {**prensa(), **piezas()}
    for k, m in T.items(): print(f'{k:16s} {len(m.f):6d} tris  y {m.v[:,1].min():.2f}..{m.v[:,1].max():.2f}  x {m.v[:,0].min():.2f}..{m.v[:,0].max():.2f}  z {m.v[:,2].min():.2f}..{m.v[:,2].max():.2f}')
    pack(os.path.join(OUT, 'arena_fabrica'), T); print(os.path.getsize(os.path.join(OUT, 'arena_fabrica.bin')) // 1024, 'KB', sum(len(m.f) for m in T.values()), 'tris')
