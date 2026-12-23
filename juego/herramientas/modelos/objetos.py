"""Objetos del juego: latas de técnica, caja DROP, bomba-lata, taza trofeo, tintero de la Tinta Madre, plumón."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
V = lambda *a: np.array(a, float)
OUT = os.path.join(os.path.dirname(__file__), '../../recursos/modelos')
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def cil(c, r, h, k=.02): return rcyl(c, r, h, k)

def main():
    M = {}
    # ── lata de aerosol: cuerpo (se pinta), domo y válvula. Alto 0.62
    body = lambda P: np.maximum(np.hypot(np.hypot(P[:, 0], P[:, 2]), 0) - .165, np.abs(P[:, 1] - .22) - .20) - .012
    rim = union(torus((0, .02, 0), .165, .016), torus((0, .425, 0), .165, .016))
    dome = lambda P: np.maximum(ellipsoid((0, .425, 0), (.158, .105, .158))(P), .425 - P[:, 1])
    b = sculpt(body, (-.22, -.03, -.22), (.22, .46, .22), step=.013, tris=560, color='#ffffff', rough=.22)
    r = sculpt(rim, (-.22, -.02, -.22), (.22, .46, .22), step=.010, tris=900, color='#d8dce4', rough=.2)
    d = sculpt(union(dome, cil((0, .54, 0), .052, .03, .012)), (-.2, .40, -.2), (.2, .60, .2), step=.010, tris=460, color='#c9ced8', rough=.24)
    n = sculpt(sunion(.012, cil((0, .595, 0), .050, .045, .016), sphere((0, .625, .046), .017)), (-.1, .52, -.1), (.1, .68, .1), step=.0065, tris=360, color='#ffffff', rough=.4)
    M['lata/cuerpo'] = b; M['lata/metal'] = merge(r, d); M['lata/boton'] = n
    # ── caja DROP INKCAP: cartón grueso con tapa y cinta. 0.9 m
    cx = rbox((0, .36, 0), (.42, .34, .42), .035); lid = rbox((0, .70, 0), (.455, .085, .455), .03)
    k = sculpt(cx, (-.55, -.02, -.55), (.55, .80, .55), step=.022, tris=420, color='#16161a', rough=.55)
    l = sculpt(lid, (-.55, .55, -.55), (.55, .85, .55), step=.020, tris=460, color='#1e1e23', rough=.5)
    t = sculpt(union(rbox((0, .36, 0), (.075, .348, .428), .01), rbox((0, .70, 0), (.080, .092, .463), .012)), (-.2, -.02, -.55), (.2, .85, .55), step=.016, tris=360, color='#ccff00', rough=.4)
    M['drop/caja'] = k; M['drop/tapa'] = l; M['drop/cinta'] = t
    # ── bomba: lata a presión con mecha (Lata Caliente)
    bd = sculpt(sunion(.03, sphere((0, .30, 0), .27), cil((0, .57, 0), .085, .05, .02)), (-.34, 0, -.34), (.34, .70, .34), step=.016, tris=900, color='#26262c', rough=.22)
    ba = sculpt(lambda P: np.maximum(sphere((0, .30, 0), .277)(P), np.abs(P[:, 1] - .30) - .055), (-.34, .2, -.34), (.34, .4, .34), step=.012, tris=640, color='#ff3b24', rough=.3)
    mc = sculpt(polycapsule([(0, .60, 0), (.01, .68, .0), (.07, .75, .02), (.15, .76, .03)], [.020] * 4), (-.08, .55, -.08), (.22, .84, .12), step=.009, tris=220, color='#e9dcc0', rough=.95)
    M['bomba'] = merge(bd, ba, mc)
    # ── taza trofeo INKCAP
    cup_o = lambda P: np.maximum(np.hypot(P[:, 0], P[:, 2]) - (.30 + .015 * smooth(.0, .7, P[:, 1])), np.abs(P[:, 1] - .36) - .34) - .015
    cup_i = lambda P: np.maximum(np.hypot(P[:, 0], P[:, 2]) - .255, .09 - P[:, 1])
    asa = lambda P: np.hypot(np.hypot((P[:, 0] - .30), (P[:, 1] - .36) * .86) - .185, P[:, 2] * .8) - .045
    def taza(P): return np.maximum(sunion(.04, cup_o, lambda P: np.maximum(asa(P), .22 - P[:, 0]))(P), -cup_i(P))
    m = sculpt(taza, (-.36, -.02, -.36), (.62, .78, .36), step=.014, tris=3200, color='#ffffff', rough=.16)
    M['taza'] = m
    # ── frasco de Tinta Madre: gota de vidrio con corcho, y la gota de adentro aparte
    fr = lambda P: ellipsoid((0, .30, 0), (.27, .28, .27))(P)
    cu = sunion(.05, fr, cil((0, .60, 0), .085, .10, .02), torus((0, .69, 0), .088, .024))
    M['frasco/vidrio'] = sculpt(lambda P: np.maximum(cu(P), .02 - P[:, 1]), (-.34, -.02, -.34), (.34, .80, .34), step=.016, tris=1300, color='#ffffff', rough=.06)
    M['frasco/tinta'] = sculpt(lambda P: np.maximum(ellipsoid((0, .29, 0), (.235, .245, .235))(P), P[:, 1] - .36), (-.3, 0, -.3), (.3, .45, .3), step=.016, tris=700, color='#ffffff', rough=.1)
    M['frasco/corcho'] = sculpt(cil((0, .77, 0), .075, .075, .018), (-.1, .65, -.1), (.1, .90, .1), step=.011, tris=220, color='#c79a63', rough=.9)
    # ── plumón: el arma de Lienzo y el final de la historia
    pl = union(cil((0, .30, 0), .070, .28, .02))
    ta = cil((0, .70, 0), .076, .13, .024); clip = rbox((0, .69, .088), (.016, .10, .012), .008)
    pu = union(cil((0, .0, 0), .040, .035, .01), lambda P: np.maximum(np.hypot(P[:, 0], P[:, 2]) - .018, np.abs(P[:, 1] + .055) - .03))
    M['plumon'] = merge(sculpt(pl, (-.1, 0, -.1), (.1, .62, .1), step=.012, tris=260, color='#17171a', rough=.3), sculpt(union(ta, clip), (-.1, .5, -.1), (.1, .90, .12), step=.010, tris=420, color='#ccff00', rough=.3), sculpt(pu, (-.06, -.1, -.06), (.06, .05, .06), step=.007, tris=220, color='#2a2a30', rough=.6))
    # ── casquillo de aplausos: gota de tinta (salpicadura 3D) y estrella
    M['gota'] = sculpt(sphere((0, 0, 0), .1), (-.12, -.12, -.12), (.12, .12, .12), step=.024, tris=120, color='#ffffff', rough=.12)
    ang = lambda P: np.arctan2(P[:, 0], P[:, 1])
    def star(P):
        a = (ang(P) + np.pi / 5) % (2 * np.pi / 5) - np.pi / 5; r = np.hypot(P[:, 0], P[:, 1]); x = r * np.abs(np.sin(a)); y = r * np.cos(a)
        d = (y - .30) * np.cos(np.deg2rad(54)) + (x) * np.sin(np.deg2rad(54)) + .001
        d2 = (y * .588 + x * .809) - .176
        return np.maximum(d2, np.abs(P[:, 2]) - .05 + r * .10) - .02
    M['estrella'] = sculpt(star, (-.4, -.4, -.12), (.4, .4, .12), step=.016, tris=460, color='#ffffff', rough=.25)
    pack(os.path.join(OUT, 'objetos'), M, {})
if __name__ == '__main__': main()
