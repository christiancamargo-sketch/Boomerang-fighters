#!/usr/bin/env python3
"""
GORRAZO · música original. Regenera todo:
    python3 musica.py                 (todas las pistas + remates)
    python3 musica.py menu jefe       (solo esas)
    python3 musica.py --wav CARPETA   (además deja los WAV maestros ahí)

Idea que une todo: el motivo GO-RRA-ZO = quinta, tónica, tercera (sol-do-mi♭ en do menor).
Cada pista lo dice a su manera; la de GENERIK es el tema del menú copiado sin swing, sin color
y en mayor de elevador: la copia contra lo original.
"""
import json
import os
import sys
import tempfile
import time
import numpy as np
from secuencia import *  # noqa: F401,F403

PRE = 0.25   # segundos de cola del loop antes del inicio (absorbe el retardo del decodificador)
POST = 0.35  # segundos del principio repetidos después del final


def bateria(s, tono=50, largo=0.3, tarola_=dict(), hat=dict(), mugre=0.6):
    s.pieza('bombo', bombo, 3, tono=tono, largo=largo, mugre=mugre)
    s.pieza('tarola', tarola, 4, **tarola_)
    s.pieza('aplauso', aplauso, 3)
    s.pieza('aro', aro, 3)
    s.pieza('hat', platillo, 5, **hat)
    s.pieza('hatab', platillo, 3, abierto=True)
    s.pieza('crash', crash, 2)
    s.pieza('maraca', maraca, 5)
    s.pieza('guiroL', guiro, 4, largo=0.135, dientes=17)
    s.pieza('guiroC', guiro, 5, largo=0.042, dientes=6, sube=False)
    s.pieza('congaA', conga, 3, tipo='abierta', f=196)
    s.pieza('congaB', conga, 3, tipo='abierta', f=262)
    s.pieza('congaS', conga, 4, tipo='seca', f=262)
    s.pieza('congaP', conga, 3, tipo='palma', f=262)
    s.pieza('congaG', conga, 2, tipo='bajo', f=196)
    s.pieza('campana', campana, 3)


def guira(s, b, compases, g=1.0, p=0.35):
    """La guacharaca: larga en el tiempo, dos cortas detrás."""
    s.ritmo(b, 'guiroL', 'x...x...x...x...', compases, g, p)
    s.ritmo(b, 'guiroC', '..o-..o-..o-..o-', compases, g, p)


def polvo(s, b='polvo', n=9, g=1.0):
    """Polvo de vinilo: clics escasos + soplido muy abajo. Mono para no gastar bits."""
    r = np.random.default_rng(hash_estable(s.nombre))
    x = np.zeros(s.n)
    for _ in range(int(s.dur * n)):
        k = int(r.integers(s.n - 200))
        m = int(r.integers(12, 60))
        x[k : k + m] += r.normal() * np.exp(-np.arange(m) / (m / 4)) * r.choice([0.2, 0.35, 1.0], p=[0.6, 0.33, 0.07])
    x = circular(lambda z: pbanda(z, 700, 6500, 1), x) + 0.006 * circular(lambda z: pb(z, 5000, 1), ruido(s.n, r))
    s.bus(b)[:] += g * x


def redoble(s, b, compas, desde, hasta, nombre='tarola', v0=0.3, v1=0.95, cada=1.0, p=0.0):
    k = desde
    while k < hasta - 1e-6:
        u = (k - desde) / max(1e-6, hasta - desde)
        s.golpe(b, nombre, s.t(compas, k), v0 + (v1 - v0) * u, p)
        k += cada


BABY = [(.10, 0, .55, 1), (.09, .55, .05, 1)]
CHIRP = [(.07, .05, .5, 1), (.03, .5, .5, 0), (.07, .5, .05, 1), (.03, .05, .05, 0)]


def rayones(s, b, compas, lista, g=1.0, p=-0.25):
    """lista = [(paso, [(dur_en_pasos, desde, hasta, abierto)…])…]"""
    for paso, pat in lista:
        s.pon(b, rayon(s.rng, [(d * s.paso, a, z, o) for d, a, z, o in pat]), s.t(compas, paso), g, p)


R_WIKI = [(1, 0, .5, 1), (1, .5, .1, 1), (.5, .1, .6, 1), (.5, .6, .2, 1), (1, .2, .9, 1)]
R_CORTO = [(1, 0, .6, 1), (1, .6, 0, 1)]
R_TRES = [(.66, 0, .5, 1), (.66, .5, .1, 1), (.68, .1, .7, 1)]


# ═══════════════ MENÚ ═══════════════
def menu():
    """88 bpm, do menor. Boom bap de cabeceo; requinto con el motivo, acordeón que contesta, trompetas en el puente."""
    s = Pista('menu', 88, 20, swing=0.575, semilla=11, tono='do menor')
    bateria(s, tono=49, largo=0.27, tarola_=dict(tono=186, cola=0.13))
    todo = range(1, 21)
    K = ['X......xX.x.....', 'X..o...xX.x...o.', 'X......xX.x.....', 'X..o..x..Xx....o']
    S = ['....X.......X...', '....X..,....X..,', '....X.......X...', '....X..,.,..X.,-']
    s.ritmo('bombo', 'bombo', K, [c for c in todo if c != 20])
    s.ritmo('bombo', 'bombo', 'X......xX.......', [20])
    s.ritmo('tarola', 'tarola', S, [c for c in todo if c != 20], mueve=0.006)
    s.ritmo('tarola', 'aplauso', '....x.......x...', range(9, 17), g=0.45)
    s.ritmo('tarola', 'tarola', '....X.......X.xx', [20], mueve=0.006)
    s.ritmo('hats', 'hat', ['x.o.x.o.x.o.x.oo', 'x.o.x.oox.o.x.o.'], list(range(1, 9)) + list(range(13, 21)), p=0.22)
    s.ritmo('hats', 'hat', 'x-o-x-o-x-o-x-o-', range(9, 13), p=0.22)
    s.ritmo('hats', 'hatab', '..............o.', [4, 8, 12, 16], p=0.22)
    s.ritmo('hats', 'crash', 'o...............', [1, 9, 13], g=0.8, p=-0.2)
    s.ritmo('perc', 'maraca', '-,x,-,x,-,x,-,x,', range(5, 21), g=0.7, p=-0.45)
    s.ritmo('perc', 'congaS', '..-...-...-...-.', list(range(5, 9)) + list(range(13, 17)), g=0.6, p=0.4)
    s.ritmo('perc', 'congaB', ['..........o.o...', '......o.......oo'], list(range(5, 9)) + list(range(13, 17)), g=0.8, p=0.4)
    s.ritmo('perc', 'congaA', ['.............o.o', '........o.......'], list(range(5, 9)) + list(range(13, 17)), g=0.8, p=0.4)
    guira(s, 'guiro', range(13, 17), 1.0, 0.3)

    # armonía: i9 | iv9 ♭VII13 | ♭IIImaj9 ♭VImaj9 | iiø V7♭9
    acordes = ('bb3+c4+eb4+g4:5 r:2 bb3+c4+eb4+g4:2, r:5 g3+bb3+eb4:2, '
               'ab3+c4+eb4:5 r:3 ab3+c4+d4+f4:4 r:2 ab3+c4+d4+f4:2, '
               'g3+bb3+d4+f4:5 r:3 g3+bb3+c4+eb4:4 r:2 g3+bb3+c4+eb4:2, '
               'ab3+c4+d4+f4:5 r:3 ab3+b3+d4+f4:5 r:1 ab3+b3+d4+f4:2,')
    for c in (1, 5, 13, 17):
        s.canta('teclas', rhodes, acordes, c, v=0.78)
    s.canta('teclas', rhodes,
            'ab3+c4+eb4+bb4:7 c4+eb4+bb4:1, r:4 bb3+c4+eb4:4, ab3+c4+d4+f4:7 ab3+c4+d4:1, r:4 ab3+d4+f4:4, '
            'bb3+c4+eb4+g4:7 bb3+eb4+g4:1, r:4 bb3+c4+g4:4, ab3+b3+d4+f4:7 ab3+b3+d4+f4:1, r:2 ab3+b3+d4+f4:6', 9, v=0.72)

    linea = ('c2:5! r:1 c2:2 r:2 g1:2 c2:2 eb2:2 | f2:5! r:1 f2:1 r:1 bb1:4! ab1:2 bb1:2 | '
             'eb2:5! r:1 eb2:1 r:1 ab1:4! c2:2 eb2:2 | d2:4! r:2 ab1:2 g1:4! g1:2 b1:2')
    for c in (1, 5, 13):
        s.canta('bajo', bajo, linea, c, dedo=0.7)
    s.canta('bajo', bajo, 'ab1:5! r:1 ab1:2 r:2 eb2:2 c2:2 ab1:2 | bb1:5! r:1 bb1:2 r:2 f2:2 d2:2 bb1:2 | '
                          'c2:5! r:1 c2:2 r:2 g1:2 bb1:2 ab1:2 | g1:5! r:1 g1:2 r:2 d2:2 f2:2 g2:2', 9, dedo=0.7)
    s.canta('bajo', bajo, "c2:3! c2:1, r:2 eb2:2 f2:1 gb2:1 g2:2 bb1:2 c2:2 | c2:3! c2:1, r:2 g1:2 bb1:2 g1:2 bb1:2 b1:2 | "
                          'c2:3! c2:1, r:2 eb2:2 f2:1 gb2:1 g2:2 bb2:2 c3:2 | d2:4! r:2 ab1:2 g1:4! g1:2 b1:2', 17, dedo=0.8)

    # EL TEMA (requinto): GO-RRA-ZO…
    t1 = 'g4:2 c5:2 eb5:3! d5:1 c5:2 g4:2 bb4:4'
    t2 = 'r:2 g4:1, ab4:1 c5:2 eb5:2 d5:3! c5:1 bb4:2 ab4:2'
    t3 = 'g4:2 bb4:2 d5:3! c5:1 bb4:2 g4:2 c5:4'
    t4 = 'r:2 c5:1, d5:1 f5:2 d5:2 b4:3! ab4:1 g4:4'
    s.canta('tema', requinto, ' | '.join([t1, t2, t3, t4]), 1, p=-0.18, brillo=0.8)
    s.canta('tema', requinto, f'{t1} | r:16 | {t3} | r:16', 5, p=-0.18, brillo=0.8)
    s.canta('tema', requinto, f'{t1} | {t2} | {t3} | {t4}', 13, p=-0.18, brillo=0.85)
    s.canta('tema', requinto, 'c4:2, eb4:2, ab4:2, c5:2, eb5:2, c5:2, ab4:2, eb4:2, | d4:2, f4:2, bb4:2, d5:2, f5:2, d5:2, bb4:2, f4:2, | '
                              'g4:2, bb4:2, c5:2, eb5:2, g5:2, eb5:2, c5:2, bb4:2, | r:16', 9, g=0.6, p=-0.3, brillo=0.6)
    # respuesta del acordeón
    s.canta('acordeon', acordeon, "r:2 ab4:2 c5:2 eb5:2 f5:3! eb5:1 d5:2 bb4:2 | r:16 | r:2 f4:2 ab4:2 c5:2 d5:3! c5:1 b4:2 d5:2", 6, p=0.3)
    # puente: trompetas en terceras
    s.canta('metales', trompeta, 'eb5:6! c5:2 ab4:4 c5:4 | d5:6! bb4:2 g4:4 bb4:4 | c5:6! d5:2 eb5:4 g5:4 | f5:4! d5:4 b4:4 g4:2 r:2', 9, p=0.08)
    s.canta('metales', trompeta, 'c5:6! ab4:2 eb4:4 ab4:4 | bb4:6! g4:2 d4:4 g4:4 | g4:6! bb4:2 c5:4 eb5:4 | d5:4! b4:4 g4:4 d4:2 r:2', 9, g=0.8, p=-0.12)
    # el tema con sordina en terceras
    s.canta('sordina', trompeta, 'eb4:2 g4:2 c5:3! bb4:1 g4:2 eb4:2 g4:4 | r:2 eb4:1, f4:1 ab4:2 c5:2 bb4:3! ab4:1 g4:2 f4:2 | '
                                 'd4:2 g4:2 bb4:3! ab4:1 g4:2 d4:2 g4:4 | r:2 ab4:1, b4:1 d5:2 b4:2 g4:3! f4:1 d4:4', 13, p=0.25, seccion=1, sordina=True)
    # quiebre: tornamesa y silbato de afilador
    rayones(s, 'rayon', 12, [(12, R_WIKI)])
    rayones(s, 'rayon', 17, [(4, R_CORTO), (6, R_TRES), (12, R_WIKI)])
    rayones(s, 'rayon', 18, [(3, R_CORTO), (7, R_CORTO), (10, R_TRES), (13, R_TRES)])
    rayones(s, 'rayon', 19, [(4, R_CORTO), (6, R_TRES), (12, R_WIKI)])
    s.pon('afilador', zampona(s.rng, [nota(k) for k in 'g5 ab5 b5 c6 d6 eb6 f6 g6'.split()], s.paso * 0.5, 0.7), s.t(20, 2), 1, 0.4)
    polvo(s)
    s.filtra('teclas', [(1, 5200), (16.9, 5200), (17, 1100), (19, 1500), (20.9, 5200), (21, 5200)])
    s.buses['teclas'] = s.buses['teclas'] * (1 + 0.16 * np.sin(TAU * 40 * np.arange(s.n) / s.n) * np.array([[1], [-1]]))
    s.buses['tema'] = cinta_circular(s.buses['tema'], 0.0006, (17, 83))
    s.volumen('bajo', [(1, 0), (21, 0)])
    return s, mezcla(s, {
        'bombo': dict(n=-7.5, eq=[(60, 1.5, 0.8)]), 'tarola': dict(n=-8, rev=-15), 'hats': dict(n=-19, pa=5000), 'perc': dict(n=-19, rev=-14, pa=180),
        'guiro': dict(n=-21, rev=-16, pa=1500), 'bajo': dict(n=-7.5, comp=(-20, 3), agacha=4, sat=1.4, eq=[(260, -3, 0.9), (900, 2, 1.0)]),
        'teclas': dict(n=-13, pa=170, eq=[(330, -3, 0.9)], rev=-13, agacha=2.0), 'tema': dict(n=-7.5, pa=170, rev=-10, eco=-13, eq=[(420, -2, 1)]),
        'acordeon': dict(n=-9.5, pa=220, rev=-11, eco=-14), 'metales': dict(n=-9.5, rev=-9, eco=-18), 'sordina': dict(n=-13, rev=-10, eco=-15),
        'rayon': dict(n=-12, rev=-16, eco=-14, eq=[(3200, -3, 1)]), 'afilador': dict(n=-15, rev=-6, eco=-9), 'polvo': dict(n=-34),
    }, sala=dict(t60=1.3, brillo=0.35), eco=dict(pasos=3, retro=0.4, corte=2600), maestro=dict(cinta=1.35, iguala=0.6))


# ═══════════════ BATALLA A ═══════════════
def batalla_a():
    """104 bpm, la menor. Cumbia sonidera con bombo electro: acordeón, trompetas en terceras, sinte con portamento."""
    s = Pista('batalla_a', 104, 24, swing=0.525, semilla=22, tono='la menor')
    bateria(s, tono=52, largo=0.2, tarola_=dict(tono=205, cola=0.10, cuarto=0.2), mugre=0.35)
    todo = range(1, 25)
    s.ritmo('bombo', 'bombo', 'X...x...X...x...', list(range(1, 17)) + list(range(21, 24)))
    s.ritmo('bombo', 'bombo', ['X.....x...x.....', 'X.....x...x...x.'], range(17, 21))
    s.ritmo('bombo', 'bombo', 'X...x...X.X.X...', [24])
    s.ritmo('tarola', 'tarola', ['....x..-....x...', '....x..-....x.-o'], range(1, 24))
    s.ritmo('tarola', 'aplauso', '....x.......x...', range(9, 24), g=0.7)
    redoble(s, 'tarola', 24, 4, 16, 'tarola', 0.3, 0.95)
    redoble(s, 'tarola', 16, 12, 16, 'tarola', 0.4, 0.9)
    guira(s, 'guiro', todo, 1.0, 0.32)
    s.ritmo('hats', 'hatab', '..o...o...o...o.', list(range(9, 17)) + list(range(21, 25)), p=-0.25)
    s.ritmo('hats', 'hat', '-,x,-,x,-,x,-,x,', todo, g=0.7, p=-0.25)
    s.ritmo('hats', 'crash', 'x...............', [1, 9, 17, 21], g=1.0, p=0.2)
    s.ritmo('perc', 'congaS', '-...-..--...-..-', todo, g=0.55, p=-0.4)
    s.ritmo('perc', 'congaP', '....o.......o...', todo, g=0.8, p=-0.4)
    s.ritmo('perc', 'congaB', ['..........x.....', '..o.......x...o.'], todo, g=0.9, p=-0.4)
    s.ritmo('perc', 'congaA', ['..............xx', '.......o......x.'], todo, g=0.9, p=-0.4)
    s.ritmo('perc', 'campana', 'x...o...x...o...', list(range(9, 21)), g=0.5, p=0.5)

    # bajo de cumbia: tónica larga, tercera y quinta contestan
    def tumba(r, t3, t5):
        return f"{r}:5! r:3 {t3}:3 r:1 {t5}:3 r:1"
    A = [tumba('a1', 'c2', 'e2'), tumba('a1', 'e2', 'c2'), tumba('e1', 'g#1', 'b1'), "a1:5! r:3 e2:3 r:1 a1:1 r:1 g#1:1 r:1"]
    A2 = A[:3] + ["a1:5! r:3 e2:2 r:2 a1:2 e1:2"]
    for c in (1, 5, 21):
        s.canta('bajo', bajo_sinte, ' | '.join(A if c == 1 else A2), c, corte=300, env=1300, res=1.3)
    B = [('f1', 'a1', 'c2'), ('g1', 'b1', 'd2'), ('c2', 'e2', 'g1'), ('a1', 'c2', 'e2'), ('f1', 'a1', 'c2'), ('g1', 'b1', 'd2'), ('e1', 'g#1', 'b1'), ('e1', 'b1', 'g#1')]
    s.canta('bajo', bajo_sinte, ' | '.join(f"{r}:3! r:1 {r}:1, r:3 {a}:3 r:1 {b}:3 r:1" for r, a, b in B), 9, corte=300, env=1500, res=1.3)
    riff = "a1:2! r:1 a1:1 c2:2 d2:2 e2:3! d2:1 c2:2 g1:2 | a1:2! r:1 a1:1 c2:2 d2:2 e2:1 g2:1 e2:2 d2:2 c2:2"
    s.canta('bajo', bajo_sinte, riff + ' | ' + riff, 17, corte=380, env=2000, res=2.0)

    # contratiempo (el "chun-ta" de la cumbia)
    def chun(ac):
        return ' '.join(f"r:2 {ac}:1' r:1" for _ in range(4))
    Am, E7, F, G, C = 'a3+c4+e4', 'g#3+d4+e4', 'a3+c4+f4', 'b3+d4+g4', 'g3+c4+e4'
    for c in (1, 5, 21):
        s.canta('chun', organo, ' | '.join(chun(x) for x in (Am, Am, E7, Am)), c, p=0.15, v=0.9)
    s.canta('chun', organo, ' | '.join(chun(x) for x in (F, G, C, Am, F, G, E7, E7)), 9, p=0.15, v=0.9)

    # tema A
    a1 = "e5:2 e5:2 d5:2 e5:4! c5:2 a4:4"
    a2 = "r:2 a4:2 c5:2 e5:2 g5:2! f5:2 e5:4"
    a3 = "d5:2 d5:2 c5:2 d5:4! b4:2 g#4:4"
    a4 = "r:2 g#4:2 b4:2 d5:2 c5:2! b4:2 a4:4"
    a4b = "r:2 g#4:2 b4:2 g#4:2 a4:3! e4:1 a4:2 r:2"
    s.canta('acordeon', acordeon, ' | '.join([a1, a2, a3, a4, a1, a2, a3, a4b]), 1, p=-0.12)
    s.canta('acordeon', acordeon, ' | '.join([a1, a2, a3, a4b]), 21, p=-0.12)
    t = ["c5:2 c5:2 b4:2 c5:4! a4:2 e4:4", "r:2 e4:2 a4:2 c5:2 e5:2! d5:2 c5:4", "b4:2 b4:2 a4:2 b4:4! g#4:2 e4:4", "r:2 e4:2 g#4:2 e4:2 e4:3! c4:1 e4:2 r:2"]
    s.canta('metales', trompeta, ' | '.join(t), 5, g=0.8, p=0.25)
    s.canta('metales', trompeta, ' | '.join(t), 21, g=0.8, p=0.25)
    # tema B: tresillo y motivo hacia arriba
    s.canta('metales', trompeta, "c5:3! c5:3 a4:2 c5:4 f5:4! | d5:3! d5:3 b4:2 d5:4 g5:4! | e5:3! e5:3 c5:2 e5:4 g5:4! | e5:6! d5:2 c5:4 a4:4 | "
                                 "c5:3! c5:3 a4:2 c5:4 f5:4! | d5:3! d5:3 b4:2 d5:4 g5:4! | g#5:3! g#5:3 e5:2 b4:4 g#4:4 | r:16", 9, p=0.1)
    s.canta('metales', trompeta, "a4:3! a4:3 f4:2 a4:4 c5:4! | b4:3! b4:3 g4:2 b4:4 d5:4! | c5:3! c5:3 g4:2 c5:4 e5:4! | c5:6! b4:2 a4:4 e4:4 | "
                                 "a4:3! a4:3 f4:2 a4:4 c5:4! | b4:3! b4:3 g4:2 b4:4 d5:4! | e5:3! e5:3 b4:2 g#4:4 e4:4 | r:16", 9, g=0.8, p=-0.2)
    # el sinte contesta con portamento
    kw = dict(forma='pulso', corte=1500, env=2600, res=1.5, glide=0.045, vib=1.0)
    s.frasea('sinte', "r:8 e5:1 g5:1 /a5:4 g5:2", 12, p=-0.2, **kw)
    s.frasea('sinte', "r:2 b4:2 c5:2 d5:2 e5:2 f5:2 e5:2 d5:2", 16, p=-0.2, **kw)
    s.frasea('sinte', "r:8 a5:1 g5:1 e5:2 d5:1 e5:1 c5:2 | r:16 | r:8 e5:1 g5:1 a5:2 /c6:3 a5:1 | r:16", 17, p=-0.2, **kw)
    s.frasea('sinte', "r:16 | r:10 e5:1 g5:1 /a5:4 | r:16", 1, p=0.35, g=0.7, **kw)
    rayones(s, 'rayon', 18, [(4, R_CORTO), (6, R_TRES), (8, R_CORTO), (10, R_TRES), (12, R_WIKI)])
    rayones(s, 'rayon', 20, [(0, R_TRES), (2, R_TRES), (4, R_CORTO), (6, R_CORTO), (8, R_WIKI)])
    s.pon('fx', subida(s.rng, s.comp, 500, 9000), s.t(20), 1.0)
    s.pon('fx', subida(s.rng, s.comp / 2, 700, 9000), s.t(8, 8), 0.7)
    for c in (17, 19):
        s.pon('voces', grito(s.rng, 57, 0.17), s.t(c, 4), 1.0)
    s.pon('voces', grito(s.rng, 57, 0.17), s.t(20, 12), 1.0)
    return s, mezcla(s, {
        'bombo': dict(n=-7.5, eq=[(62, 1.5, 0.9)]), 'tarola': dict(n=-10.5, rev=-14), 'guiro': dict(n=-15.5, pa=1600, rev=-18), 'hats': dict(n=-19.5, pa=5500),
        'perc': dict(n=-14, pa=130, rev=-14, eq=[(300, -2, 1)]), 'bajo': dict(n=-7.5, agacha=6, comp=(-20, 3), sat=1.5, eq=[(240, -2.5, 0.9), (800, 2, 1)]),
        'chun': dict(n=-14, pa=260, rev=-16, agacha=2), 'acordeon': dict(n=-7.0, pa=240, rev=-13, eco=-15, eq=[(3200, -1.5, 1)]),
        'metales': dict(n=-7.8, rev=-12, eco=-20), 'sinte': dict(n=-10, pa=250, rev=-13, eco=-9, eq=[(3000, -2, 1)]), 'rayon': dict(n=-11.5, rev=-18, eco=-15),
        'fx': dict(n=-17, rev=-10, pa=300), 'voces': dict(n=-12.5, rev=-8, eco=-12),
    }, sala=dict(t60=1.0, brillo=0.5, predelay=0.008), eco=dict(pasos=3, retro=0.42, corte=3400), maestro=dict(cinta=1.4, iguala=0.6, comp=(-17, 2.2)))


# ═══════════════ BATALLA B ═══════════════
def batalla_b():
    """96 bpm, re menor. Boom bap rápido: riff de bajo, metales de barrio, rayones y un tramo a doble tiempo."""
    s = Pista('batalla_b', 96, 20, swing=0.55, semilla=33, tono='re menor')
    bateria(s, tono=53, largo=0.2, tarola_=dict(tono=198, cola=0.12, chasquido=1.2))
    norm = [c for c in range(1, 21) if c not in (13, 14, 15, 16)]
    s.ritmo('bombo', 'bombo', ['X.x....x..X..x..', 'X.x....x..x.X...', 'X.x....x..X..x..', 'X.x..x....x.X.x.'], norm)
    s.ritmo('bombo', 'bombo', ['X.....X.X.....x.', 'X.....X.X..x....'], range(13, 17))
    s.ritmo('tarola', 'tarola', ['....X..-.-..X..-', '....X..-.-..X-.o'], [c for c in norm if c != 20], mueve=0.004)
    s.ritmo('tarola', 'tarola', ['..X...X-..X...X.', '..X...X-..X-..Xo'], range(13, 17))
    s.ritmo('tarola', 'tarola', '....X..-.-......', [20])
    redoble(s, 'tarola', 20, 10, 16, 'tarola', 0.35, 1.0)
    s.ritmo('tarola', 'aplauso', '....x.......x...', list(range(5, 9)) + list(range(17, 20)), g=0.55)
    s.ritmo('hats', 'hat', ['x-o-x-o-x-o-x-o-', 'x-o-x-oox-o-x-o-'], range(1, 21), p=0.25)
    s.ritmo('hats', 'hatab', ['................', '......o.........', '................', '..............o.'], range(1, 21), p=0.25)
    s.ritmo('hats', 'crash', 'x...............', [1, 5, 9, 13, 17], p=-0.2)
    s.ritmo('perc', 'maraca', 'o,-,o,-,o,-,o,-,', list(range(5, 21)), g=0.7, p=-0.5)
    s.ritmo('perc', 'campana', 'x..x..x...x.x...', [9, 10, 11, 12, 17, 18, 19, 20], g=0.5, p=-0.4)
    s.ritmo('perc', 'congaB', '...o..o......o..', range(13, 21), g=0.8, p=0.45)
    s.ritmo('perc', 'congaA', '..........o.o..o', range(13, 21), g=0.8, p=0.45)

    r1 = 'd2:2! r:1 d2:1 f2:2 g2:1 ab2:1 g2:2! f2:2 d2:2 c2:2'
    r2 = 'd2:2! r:1 d2:1 f2:2 g2:2 a2:2 c3:2 a2:1 g2:1 f2:2'
    r3 = 'd2:2! r:1 d2:1 f2:2 g2:1 ab2:1 g2:2! f2:2 a1:2 c2:2'
    for c in (1, 5, 17):
        s.canta('bajo', bajo, f'{r1} | {r2} | {r1} | {r3}', c, dedo=0.95)
        s.frasea('mugre', f'{r1} | {r2} | {r1} | {r3}', c, forma='sierra', corte=500, env=1700, res=1.8, drive=2.4, glide=0.02, vib=0)
    s.canta('bajo', bajo, 'bb1:3! r:1 bb1:2 d2:2 f2:2 d2:2 ab2:2 f2:2 | a1:3! r:1 a1:2 c#2:2 e2:2 c#2:2 g2:2 e2:2 | '
                          'd2:3! r:1 d2:2 f2:2 a2:2 f2:2 d2:2 c2:2 | a1:3! r:1 a1:2 e2:2 g2:2 e2:2 c#2:2 a1:2', 9, dedo=0.85)
    r4 = 'd2:2! d2:2 r:2 d2:1 f2:1 d2:2! c2:2 a1:2 c2:2'
    s.canta('bajo', bajo, f'{r4} | {r4} | {r4} | bb1:2! bb1:2 r:2 bb1:2 a1:2! a1:2 c2:2 c#2:2', 13, dedo=0.95)
    # guitarra rasgada tapada (doble tiempo) y teclas
    s.canta('teclas', rhodes, 'r:4 c4+e4+f4+a4:2 r:5 c4+f4+a4:1, r:4 | r:4 c4+e4+f4+a4:2 r:4 b3+d4+f4+a4:2, r:4 | '
                              'r:4 c4+e4+f4+a4:2 r:5 c4+f4+a4:1, r:4 | r:4 c4+e4+f4+a4:2 r:2 g3+c#4+f4+bb4:6 r:2', 1, v=0.85)
    s.canta('teclas', rhodes, 'd4+f4+ab4+c5:6 r:4 d4+f4+ab4:2 r:4 | c#4+e4+g4+bb4:6 r:4 c#4+g4+bb4:2 r:4 | '
                              'c4+e4+f4+a4:6 r:4 c4+f4+a4:2 r:4 | c#4+e4+g4+bb4:6 r:4 c#4+f4+bb4:4 r:2', 9, v=0.8)
    for c in range(13, 17):
        for k in (2, 6, 10, 14):
            ac = [nota(z) for z in ('d4 f4 a4 c5' if c < 16 or k < 8 else 'c#4 e4 g4 bb4').split()]
            s.pon('guitarra', rasgueo(s.rng, ac, 0.05, 0.9, True, 0.01, True), s.t(c, k), 1.0, -0.35)
            s.pon('guitarra', rasgueo(s.rng, ac, 0.03, 0.55, False, 0.008, True), s.t(c, k + 1), 0.7, -0.35)

    # golpes de metales y gancho
    def seccion(txt, c, g=1.0):
        s.canta('metales', trompeta, txt, c, g=g, p=0.12)
        s.canta('metales', trombon, txt, c, g=g * 0.75, octava=-1, p=-0.18)
    golpe_ = "r:4 d5+f5+a5:1! r:1 d5+f5+a5:2! r:8"
    s.canta('metales', trompeta, f"{golpe_} | r:16 | {golpe_} | r:2 a4:2 d5:2 f5:4! d5:2 r:4", 1, g=0.9)
    s.canta('metales', trombon, "r:4 a3:1! r:1 a3:2! r:8 | r:16 | r:4 a3:1! r:1 a3:2! r:8 | r:2 a3:2 d4:2 f4:4! d4:2 r:4", 1, g=0.8)
    h1 = "r:2 a4:2 d5:2 f5:4! e5:1 d5:1 c5:2 a4:2"
    h2 = "r:2 g4:1 a4:1 c5:2 d5:6! r:4"
    h3 = "r:2 a4:2 d5:2 f5:4! g5:1 f5:1 d5:2 c5:2"
    h4 = "a4:2 g#4:1 a4:1 c5:2 d5:6! r:4"
    seccion(f'{h1} | {h2} | {h3} | {h4}', 5)
    seccion(f'{h1} | {h2} | {h3} | {h4}', 17)
    s.canta('metales', trompeta, "r:2 f4:2 a4:2 d5:4! c5:1 a4:1 a4:2 f4:2 | r:2 e4:1 f4:1 a4:2 a4:6! r:4 | r:2 f4:2 a4:2 d5:4! e5:1 d5:1 a4:2 a4:2 | f4:2 e4:1 f4:1 a4:2 a4:6! r:4", 17, g=0.6, p=0.4)
    # puente: requinto doble
    s.canta('tema', requinto, 'f5:4! d5:2 bb4:2 ab4:4 bb4:2 d5:2 | e5:4! c#5:2 a4:2 g4:4 a4:2 c#5:2 | d5:2 e5:2 f5:4! a5:4 g5:2 f5:2 | e5:3! f5:1 e5:2 c#5:2 a4:4 r:4', 9, p=-0.15, doble=True, brillo=0.9)
    s.canta('tema', requinto, 'd5:4 bb4:2 f4:2 f4:4 f4:2 bb4:2 | c#5:4 a4:2 e4:2 e4:4 e4:2 a4:2 | a4:2 c5:2 d5:4 f5:4 e5:2 d5:2 | c#5:3 d5:1 c#5:2 a4:2 e4:4 r:4', 9, g=0.7, p=0.3, brillo=0.8)
    # tornamesa
    rayones(s, 'rayon', 2, [(8, R_CORTO), (10, R_TRES), (12, R_WIKI)])
    rayones(s, 'rayon', 4, [(12, R_WIKI)])
    rayones(s, 'rayon', 13, [(0, R_CORTO), (4, R_TRES), (6, R_TRES), (12, R_WIKI)])
    rayones(s, 'rayon', 14, [(2, R_CORTO), (6, R_CORTO), (8, R_TRES), (10, R_TRES), (12, R_TRES), (14, R_TRES)])
    rayones(s, 'rayon', 15, [(0, R_CORTO), (4, R_TRES), (6, R_TRES), (12, R_WIKI)])
    rayones(s, 'rayon', 16, [(0, R_WIKI), (4, R_WIKI)])
    s.pon('fx', subida(s.rng, s.comp, 400, 9000), s.t(16), 1.0)
    for c, k in ((13, 8), (15, 8), (16, 12)):
        s.pon('voces', grito(s.rng, 55, 0.16), s.t(c, k), 1.0)
    polvo(s, n=6)
    return s, mezcla(s, {
        'bombo': dict(n=-7.5, eq=[(64, 1.5, 0.9)]), 'tarola': dict(n=-7.8, rev=-16), 'hats': dict(n=-18, pa=5200), 'perc': dict(n=-18, pa=200, rev=-15),
        'bajo': dict(n=-8, comp=(-20, 3.5), agacha=4, sat=1.5, eq=[(250, -3, 0.9), (1000, 2, 1)]), 'mugre': dict(n=-14, pa=140, pb=4000, agacha=3, eq=[(300, -3, 1)]),
        'teclas': dict(n=-14.5, pa=220, rev=-14, sat=1.5), 'guitarra': dict(n=-14, pa=350, rev=-16), 'metales': dict(n=-7, rev=-12, eco=-19, eq=[(3300, -1.5, 1)]),
        'tema': dict(n=-8, pa=220, rev=-12, eco=-13), 'rayon': dict(n=-9.5, rev=-18, eco=-16), 'fx': dict(n=-17, rev=-10, pa=300),
        'voces': dict(n=-12, rev=-9, eco=-14), 'polvo': dict(n=-36),
    }, sala=dict(t60=0.9, brillo=0.45, predelay=0.006), eco=dict(pasos=3, retro=0.35, corte=3000), maestro=dict(cinta=1.5, iguala=0.6, comp=(-17, 2.4)))


# ═══════════════ BATALLA C ═══════════════
def batalla_c():
    """130 bpm en tresillos (12 por compás), mi menor. Tribal guarachero: tamboras, teponaztli, ocarina y marimba."""
    s = Pista('batalla_c', 130, 28, pasos=12, semilla=44, tono='mi menor')
    bateria(s, tono=54, largo=0.17, tarola_=dict(tono=220, cola=0.08, cuarto=0.2), mugre=0.2)
    s.pieza('tambora', tambora, 3, f=74, cola=0.2)
    s.pieza('tamborota', tambora, 2, f=58, cola=0.34)
    s.pieza('ayoyotes', ayoyotes, 5)
    s.pieza('tepoA', teponaztli, 3, f=float(midi_hz(nota('e4'))))
    s.pieza('tepoB', teponaztli, 3, f=float(midi_hz(nota('b4'))))
    s.pieza('tepoC', teponaztli, 3, f=float(midi_hz(nota('g4'))))
    todo = range(1, 29)
    fuerte = [c for c in todo if c not in (13, 14, 15, 16)]
    s.ritmo('bombo', 'bombo', 'X..X..X..X..', [c for c in fuerte if c != 28])
    s.ritmo('bombo', 'bombo', 'X..X..X..X.X', [28])
    s.ritmo('tamb', 'tambora', ['x.ox.ox.xx.o', 'x.ox.oxxxx.o'], [c for c in todo if c != 16], g=0.9, p=-0.15)
    s.ritmo('tamb', 'tamborota', ['X.......x...', 'X...x...x...'], todo, g=1.0, p=0.1)
    s.ritmo('tarola', 'aplauso', '...x.....x..', list(range(5, 13)) + list(range(17, 29)), g=1.0)
    s.ritmo('tarola', 'tarola', '...o.-...o.-', list(range(17, 28)), g=0.8)
    redoble(s, 'tarola', 28, 6, 12, 'tarola', 0.35, 0.95)
    s.ritmo('hats', 'hat', 'o.xo.xo.xo.x', todo, g=0.9, p=0.3)
    s.ritmo('hats', 'hatab', '..o..o..o..o', list(range(9, 13)) + list(range(17, 29)), g=0.7, p=0.3)
    s.ritmo('hats', 'crash', 'x...........', [1, 5, 9, 17, 25], p=-0.25)
    s.ritmo('sonaja', 'ayoyotes', 'x..o..x..o..', todo, p=0.45)
    s.ritmo('perc', 'congaP', ['..x..x..x..x', '..x..x..xx.x'], todo, g=0.8, p=-0.45)
    s.ritmo('perc', 'congaB', ['x..x.o......', 'x..x.ox..x..'], todo, g=0.9, p=-0.45)
    s.ritmo('perc', 'congaA', ['......xo.xo.', '.......o..o.'], todo, g=0.9, p=-0.45)
    s.ritmo('tepo', 'tepoA', ['x.x...x.x...', 'x.x..xx.x..x'], list(range(1, 5)) + list(range(13, 17)) + list(range(21, 29)), p=0.25)
    s.ritmo('tepo', 'tepoB', ['...x.x...x.x', '...x.....xx.'], list(range(1, 5)) + list(range(13, 17)) + list(range(21, 29)), p=0.35)
    s.ritmo('tepo', 'tepoC', ['.....x.x...x', '.x.......x..'], range(13, 17), p=0.05)

    Em = 'e1:2! e1:1 r:2 e1:1 g1:2! a1:1 g1:2 d1:1'
    C_ = 'c2:2! c2:1 r:2 c2:1 g1:2! c2:1 g1:2 e1:1'
    B_ = 'b1:2! b1:1 r:2 b1:1 f#1:2! a1:1 b1:2 d#1:1'
    D_ = 'd2:2! d2:1 r:2 d2:1 a1:2! d2:1 a1:2 f#1:1'
    A_ = 'a1:2! a1:1 r:2 a1:1 e1:2! a1:1 g1:2 f#1:1'
    ciclo = f'{Em} | {Em} | {C_} | {B_}'
    for c in (1, 5, 17, 21, 25):
        s.canta('bajo', bajo_sinte, ciclo, c, corte=330, env=1500, res=1.5, decae=0.09)
    s.canta('bajo', bajo_sinte, f'{C_} | {D_} | {Em} | {Em}', 9, corte=330, env=1500, res=1.5, decae=0.09)
    s.canta('bajo', bajo_sinte, 'e1:3! r:9 | e1:3! r:3 g1:2 a1:1 r:3 | e1:3! r:9 | b1:3! r:3 b1:2! b1:1 b1:1 b1:1 b1:1', 13, corte=250, env=900, res=1.2)

    f1 = 'b4:1 e5:1 g5:1! g5:2 g5:1 a5:2! g5:1 e5:3'
    f2 = 'b4:1 e5:1 g5:1! f#5:2 e5:1 d5:2! e5:1 b4:3'
    f3 = 'c5:1 e5:1 g5:1! g5:2 g5:1 a5:2! b5:1 g5:3'
    f4 = 'a5:1 g5:1 f#5:1! a5:2 g5:1 f#5:2! d#5:1 b4:3'
    gancho = f'{f1} | {f2} | {f3} | {f4}'
    for c, g in ((1, 1), (5, 1), (17, 1), (21, 1), (25, 1)):
        s.canta('ocarina', flauta, gancho, c, g=g, p=0.1, aire=0.2, vib=0.7, resbala=0.02)
    kw = dict(forma='pulso', corte=1700, env=3000, res=1.4, glide=0.03, vib=0.6, decae=0.12)
    s.frasea('sinte', gancho, 17, p=-0.15, **kw)
    s.frasea('sinte', gancho, 21, p=-0.15, **kw)
    baja3 = 'g4:1 b4:1 e5:1! e5:2 e5:1 f#5:2! e5:1 b4:3 | g4:1 b4:1 e5:1! d5:2 b4:1 a4:2! b4:1 g4:3 | e4:1 g4:1 e5:1! e5:2 e5:1 f#5:2! g5:1 e5:3 | f#5:1 e5:1 d#5:1! f#5:2 e5:1 d#5:2! a4:1 f#4:3'
    s.canta('metales', trompeta, baja3, 25, p=0.3)
    # marimba en tresillos
    def arp(a, b, c, d):
        return f'{a}:1 {b}:1, {c}:1, {d}:1 {c}:1, {b}:1, ' * 2
    mar = f"{arp('e4', 'g4', 'b4', 'e5')}| {arp('d4', 'g4', 'b4', 'd5')}| {arp('c4', 'e4', 'g4', 'c5')}| {arp('b3', 'd#4', 'f#4', 'a4')}"
    for c in (5, 17, 21, 25):
        s.canta('marimba', marimba, mar, c, p=-0.35, octava=1, v=0.8)
    # puente: trombones y gritos
    puente = "c4+e4+g4:2! c4+e4+g4:1 r:2 c4+e4+g4:1 r:2 c4+e4+g4:1! d4:1 e4:1 f#4:1 | d4+f#4+a4:2! d4+f#4+a4:1 r:2 d4+f#4+a4:1 r:2 d4+f#4+a4:1! e4:1 f#4:1 g4:1 | " \
             "e4+g4+b4:2! e4+g4+b4:1 r:2 e4+g4+b4:1 r:2 e4+g4+b4:4! | r:3 b3:1 e4:1 g4:1! g4:2 f#4:1 e4:3"
    s.canta('metales', trombon, puente, 9, p=-0.1)
    s.canta('metales', trompeta, "r:12 | r:12 | r:6 b4:1 e5:1 g5:4! | r:12", 9, p=0.3)
    for c in (9, 10, 11):
        s.pon('voces', grito(s.rng, 57, 0.15), s.t(c, 9), 1.0)
    for c, k in ((13, 6), (14, 6), (15, 6), (16, 0), (16, 3), (16, 6), (16, 9)):
        s.pon('voces', grito(s.rng, 57, 0.15), s.t(c, k), 1.0)
    s.pon('fx', subida(s.rng, 2 * s.comp, 300, 10000), s.t(15), 1.0)
    s.pon('fx', subida(s.rng, s.comp, 500, 9000), s.t(4), 0.6)
    s.pon('fx', zampona(s.rng, [nota(k) for k in 'e5 f#5 g5 a5 b5 d6 e6'.split()], s.paso * 0.9, 0.8), s.t(12, 3), 0.8, 0.4)
    return s, mezcla(s, {
        'bombo': dict(n=-7.5, eq=[(60, 1.5, 0.9)]), 'tamb': dict(n=-10.5, rev=-14, eq=[(260, -2.5, 0.9)], agacha=3), 'tarola': dict(n=-12.5, rev=-14), 'hats': dict(n=-20, pa=5500),
        'sonaja': dict(n=-19, pa=1500, rev=-14), 'perc': dict(n=-13, pa=140, rev=-15), 'tepo': dict(n=-14, pa=200, rev=-11, eco=-16),
        'bajo': dict(n=-8, comp=(-20, 3), agacha=7, suelta=0.12, sat=1.5, eq=[(250, -2.5, 0.9), (800, 2, 1)]), 'ocarina': dict(n=-9, pa=300, rev=-10, eco=-12, eq=[(780, -3, 0.9), (2600, 4, 0.8)]),
        'sinte': dict(n=-11, pa=300, rev=-14, eco=-14), 'marimba': dict(n=-13, pa=220, rev=-11), 'metales': dict(n=-8.5, rev=-12, eco=-20),
        'voces': dict(n=-11, rev=-8, eco=-12), 'fx': dict(n=-16, rev=-9, pa=300),
    }, sala=dict(t60=1.2, brillo=0.5, predelay=0.01), eco=dict(pasos=2, retro=0.4, corte=3200), maestro=dict(cinta=1.4, iguala=0.6, comp=(-17, 2.2)))


# ═══════════════ TENSIÓN ═══════════════
def tension():
    """140 bpm, pedal de la. Reloj, latido y sinte; entra por fundido encima de cualquier batalla (la, re y mi comparten el la)."""
    s = Pista('tension', 140, 24, semilla=55, tono='la (pedal)')
    bateria(s, tono=50, largo=0.2, tarola_=dict(tono=210, cola=0.09), mugre=0.3)
    s.pieza('tambora', tambora, 3, f=62, cola=0.3)
    s.pieza('ticA', tic, 2, f=2500)
    s.pieza('ticB', tic, 2, f=1900)
    todo = range(1, 25)
    s.ritmo('bombo', 'bombo', ['X..x....X..x....'], range(1, 9))
    s.ritmo('bombo', 'bombo', ['X...X...X...X...'], range(9, 24))
    s.ritmo('bombo', 'bombo', 'X...X...X.X.XXXX', [24])
    s.ritmo('reloj', 'ticA', 'x.......x.......', todo, p=-0.3)
    s.ritmo('reloj', 'ticB', '....x.......x...', todo, p=0.3)
    s.ritmo('hats', 'hat', ['x-o-x-o-x-o-x-o-', 'x-o-x-o-x-o-xooo'], range(5, 25), p=0.15)
    s.ritmo('tamb', 'tambora', ['X.....x...x.....', 'X.....x...x.x.xx'], todo)
    s.ritmo('tarola', 'tarola', '....x.......x...', range(9, 25))
    for c, a, b in ((8, 0.25, 0.8), (16, 0.25, 0.85), (23, 0.2, 0.5), (24, 0.5, 1.0)):
        redoble(s, 'redoble', c, 0, 16, 'tarola', a, b, 1.0 if c != 24 else 0.5, -0.1)
    s.ritmo('hats', 'crash', 'x...............', [1, 9, 17], p=0.2)
    o1 = "a1:1! a1:1, a2:1 a1:1, a1:1 g2:1 a1:1, a1:1, a1:1! a1:1, eb2:1 a1:1, d2:1 a1:1, bb1:1 a1:1,"
    o2 = "a1:1! a1:1, a2:1 a1:1, a1:1 g2:1 a1:1, a1:1, a1:1! a1:1, f2:1 a1:1, e2:1 a1:1, eb2:1 d2:1"
    s.canta('bajo', bajo_sinte, ' | '.join([o1, o2] * 12), 1, corte=260, env=1300, res=2.4, decae=0.07, corta=0.8)
    s.filtra('bajo', [(1, 900), (8.9, 2200), (9, 1400), (16.9, 3500), (17, 2500), (24.8, 5000), (25, 900)])
    # cuerdas en racimo que suben
    for c, ms in ((1, 'a3 e4 bb4'), (5, 'a3 f4 b4'), (9, 'a3 e4 g4 c5'), (13, 'a3 f4 g#4 d5'), (17, 'a3 f#4 c5 eb5'), (21, 'a3 g#4 d5 f5')):
        s.pon('cuerdas', colchon(s.rng, [nota(k) for k in ms.split()], 4 * s.comp, 0.7, 500, 2000, 3, 14, 0.8, 0.15), s.t(c), 1.0)
    # latido de volumen a corcheas
    k = np.arange(s.n) / s.n * 24 * 8
    s.buses['cuerdas'] = s.buses['cuerdas'] * (0.45 + 0.55 * np.exp(-3.0 * (k % 1.0)))
    s.canta('metales', trombon, "a2+e3:14! r:2 | r:16 | bb2+f3:14! r:2 | r:16 | a2+e3:14! r:2 | r:16 | c3+g3:8! b2+f#3:8! | bb2+e3:14! r:2", 1)
    m = "e4:2' a4:2' c5:4! r:8 | r:16 | e4:2' a4:2' c5:4! b4:2 bb4:6 | r:16 | "
    m2 = "e5:2' a5:2' c6:4! r:8 | r:4 a4:1' a4:1' bb4:2 a4:8! | e5:2' a5:2' c6:4! b5:2 bb5:6 | r:4 g#4:1' g#4:1' b4:2 d5:8!"
    s.canta('trompeta', trompeta, m + m2 + ' | ' + m2.replace('c6', 'c6'), 9, p=0.15)
    s.canta('trompeta', trompeta, "a4:3! a4:3 a4:2 bb4:3! bb4:3 bb4:2 | b4:3! b4:3 b4:2 c5:3! c5:3 c5:2 | c#5:3! c#5:3 c#5:2 d5:3! d5:3 d5:2 | d#5:3! d#5:3 d#5:2 e5:2! e5:2 e5:2 e5:2", 21, p=0.15, g=0.9)
    s.pon('fx', subida(s.rng, 4 * s.comp, 250, 9000), s.t(5), 0.7)
    s.pon('fx', subida(s.rng, 4 * s.comp, 250, 9000), s.t(13), 0.8)
    s.pon('fx', subida(s.rng, 4 * s.comp, 250, 11000), s.t(21), 1.0)
    return s, mezcla(s, {
        'bombo': dict(n=-7.5), 'reloj': dict(n=-15, rev=-12, eco=-14), 'hats': dict(n=-19, pa=5200), 'tamb': dict(n=-11, rev=-12, eq=[(250, -2, 1)]), 'tarola': dict(n=-11, rev=-13),
        'redoble': dict(n=-14, rev=-12, pa=200), 'bajo': dict(n=-8, comp=(-20, 3), agacha=6, suelta=0.1, sat=1.7, eq=[(260, -2, 1), (900, 2, 1)]),
        'cuerdas': dict(n=-12, pa=260, rev=-9, eq=[(3200, -2, 1)]), 'metales': dict(n=-10.5, rev=-9), 'trompeta': dict(n=-8.5, rev=-10, eco=-15), 'fx': dict(n=-15, rev=-12, pa=300),
    }, sala=dict(t60=1.5, brillo=0.45), eco=dict(pasos=3, retro=0.4, corte=3000), maestro=dict(cinta=1.5, iguala=0.6, comp=(-17, 2.4)))


# ═══════════════ HISTORIA ═══════════════
def historia():
    """76 bpm, re menor -> fa mayor. Cálida y misteriosa: requinto en arpegio, teclas, marimba, carrizo. Deja lugar a los diálogos."""
    s = Pista('historia', 76, 16, swing=0.54, semilla=66, tono='re menor / fa mayor')
    bateria(s, tono=48, largo=0.24, tarola_=dict(tono=180, cola=0.1, chasquido=0.5))
    def arp(*n):
        return ' '.join(f"{k}:2{'!' if i == 0 else ('' if i in (3, 4) else ',')}" for i, k in enumerate(n))
    ar = [('d3', 'a3', 'd4', 'e4', 'a4', 'f4', 'd4', 'a3'), ('bb2', 'f3', 'a3', 'd4', 'f4', 'd4', 'a3', 'f3'), ('g2', 'd3', 'bb3', 'd4', 'a4', 'f4', 'd4', 'bb3'), ('a2', 'g3', 'c#4', 'f4', 'a4', 'f4', 'c#4', 'g3'),
          ('d3', 'a3', 'd4', 'e4', 'a4', 'f4', 'd4', 'a3'), ('c3', 'g3', 'c4', 'e4', 'a4', 'g4', 'e4', 'c4'), ('bb2', 'f3', 'a3', 'd4', 'f4', 'd4', 'a3', 'f3'), ('a2', 'e3', 'g3', 'd4', 'e4', 'c#4', 'g3', 'e3'),
          ('f2', 'c3', 'a3', 'e4', 'g4', 'e4', 'c4', 'a3'), ('e2', 'c3', 'g3', 'c4', 'e4', 'c4', 'g3', 'c3'), ('d3', 'a3', 'c4', 'f4', 'a4', 'f4', 'c4', 'a3'), ('g2', 'd3', 'bb3', 'f4', 'e4', 'c4', 'bb3', 'g3'),
          ('f2', 'c3', 'a3', 'e4', 'g4', 'e4', 'c4', 'a3'), ('bb2', 'f3', 'a3', 'd4', 'f4', 'd4', 'a3', 'f3'), ('e2', 'bb2', 'g3', 'd4', 'g4', 'd4', 'bb3', 'g3'), ('a2', 'g3', 'c#4', 'e4', 'bb4', 'e4', 'c#4', 'g3')]
    s.canta('requinto', requinto, ' | '.join(arp(*a) for a in ar), 1, p=-0.2, brillo=0.5, corta=1.8, hum=0.006)
    ac = ['f3+a3+c4', 'd3+f3+a3+c4', 'f3+bb3+d4', 'g3+c#4+f4', 'f3+a3+c4', 'e3+g3+a3+d4', 'd3+f3+a3+c4', 'g3+c#4+e4', 'e3+g3+a3+c4', 'e3+g3+c4+d4', 'f3+a3+c4', 'f3+bb3+d4', 'e3+g3+a3+c4', 'd3+f3+a3+c4', 'd3+g3+bb3', 'g3+bb3+c#4+e4']
    s.canta('teclas', rhodes, ' | '.join(f'{a}:15 r:1' for a in ac), 1, v=0.62, octava=0)
    for i, a in enumerate(ac):
        s.pon('colchon', colchon(s.rng, [nota(k) + 12 for k in a.split('+')], s.comp, 0.6, 500, 500, 3, 9, 0.9, 0.9), s.t(i + 1), 1.0)
    s.canta('flauta', flauta, 'a4:4 d5:4 f5:6 e5:2 | d5:11 r:5 | g4:4 bb4:4 d5:6 c5:2 | a4:11 r:5', 1, p=0.25, aire=0.32, v=0.85)
    s.canta('flauta', flauta, 'c5:4 e5:4 a5:6 g5:2 | f5:6 d5:2 f5:3 r:5 | e5:4 d5:4 bb4:6 d5:2 | c#5:11 r:5', 13, p=0.25, aire=0.32, v=0.85)
    s.canta('marimba', marimba, 'r:8 a4:2 d5:2 f5:4 | r:8 g5:2, e5:2 c5:4 | r:8 f5:2 d5:2 a4:4 | r:8 e5:2, c#5:2 a4:4 | '
                                'c5:2 e5:2 a5:4 g5:2, e5:2 c5:4 | r:4 e5:4 g5:4 e5:4, | a4:2 d5:2 f5:4 e5:2, d5:2 a4:4 | r:4 d5:4 e5:4 c5:4,', 5, p=0.05)
    s.canta('bajo', bajo, 'd2:10! r:2 a1:4, | bb1:10! r:2 f1:4, | g1:10! r:2 d2:4, | a1:10! r:2 e1:4, | d2:7! r:1 d2:2, r:2 a1:4 | c2:7! r:1 c2:2, r:2 g1:4 | bb1:7! r:1 bb1:2, r:2 f1:4 | a1:7! r:1 a1:2, r:2 e1:4 | '
                          'f1:7! r:1 f1:2, r:2 c2:4 | e1:7! r:1 e1:2, r:2 g1:4 | d2:7! r:1 d2:2, r:2 a1:4 | g1:7! r:1 c2:7! r:1 | f1:7! r:1 f1:2, r:2 c2:4 | bb1:7! r:1 bb1:2, r:2 f1:4 | e1:7! r:1 e1:2, r:2 bb1:4 | a1:8! a1:4, c#2:4', 1, dedo=0.35)
    s.ritmo('bat', 'bombo', ['x.........o.....', 'x......-..o.....'], range(5, 17))
    s.ritmo('bat', 'aro', ['....o.......o...', '....o.......o..-'], range(5, 17), g=0.7, p=0.1)
    s.ritmo('sonaja', 'maraca', '-.o.-.o.-.o.-.o.', range(5, 17), p=0.4)
    s.pieza('ayoyotes', ayoyotes, 4)
    s.ritmo('sonaja', 'ayoyotes', 'o...............', [1, 3, 9, 13], g=0.9, p=-0.4)
    polvo(s, n=12)
    s.buses['requinto'] = cinta_circular(s.buses['requinto'], 0.0009, (11, 61))
    s.buses['teclas'] = coro_circular(s.buses['teclas'], 0.0018, 0.011, (7, 9), 0.5)
    return s, mezcla(s, {
        'requinto': dict(n=-7.5, pa=90, rev=-9, eq=[(210, -2.5, 0.8), (420, -1.5, 1)]), 'teclas': dict(n=-12.5, pa=160, rev=-10, eq=[(330, -3, 0.9)]), 'colchon': dict(n=-17, pa=300, rev=-8, ancho=1.3),
        'flauta': dict(n=-9.5, pa=300, rev=-6, eco=-12), 'marimba': dict(n=-10.5, pa=200, rev=-8, eco=-12), 'bajo': dict(n=-8.0, comp=(-20, 3), eq=[(118, 9, 1.1), (260, -2, 1)], sat=2.2),
        'bat': dict(n=-11.5, rev=-13), 'sonaja': dict(n=-21, rev=-10), 'polvo': dict(n=-31),
    }, sala=dict(t60=2.2, brillo=0.35, predelay=0.022), eco=dict(pasos=4, retro=0.35, corte=2400), maestro=dict(cinta=1.2, iguala=0.75, tope=7, comp=(-15, 1.7)))


# ═══════════════ JEFE ═══════════════
def jefe():
    """140 bpm a medio tiempo, mi frigio dominante. Tuba + 808 en tresillo 3-3-2, tamboras, coro y metales pesados."""
    s = Pista('jefe', 140, 32, semilla=77, tono='mi frigio dominante')
    bateria(s, tono=47, largo=0.3, tarola_=dict(tono=176, cola=0.2, chasquido=1.2, cuarto=0.5), mugre=0.3)
    s.pieza('tambora', tambora, 3, f=70, cola=0.26)
    s.pieza('tamborota', tambora, 2, f=52, cola=0.45, mazo=1.4)
    s.pieza('campana', campana, 2, f=430, tau=0.12)
    todo = range(1, 33)
    s.ritmo('bombo', 'bombo', ['X..X..X..X..X.X.', 'X..X..X.....X...'], [c for c in todo if not 13 <= c <= 16])
    s.ritmo('tarola', 'tarola', ['........X.......', '........X......o'], list(range(5, 13)) + list(range(17, 33)))
    s.ritmo('tarola', 'aplauso', '........X.......', list(range(5, 13)) + list(range(17, 33)), g=0.6)
    s.ritmo('tarola', 'tarola', '....X.......X...', range(21, 25), g=0.8)
    s.ritmo('hats', 'hat', ['x-o-x-o-x-o-x-o-', 'x-o-x-oox-o-xooo'], list(range(5, 13)) + list(range(17, 33)), p=0.2)
    for c in (6, 8, 10, 12, 18, 20, 26, 28, 30, 32):
        for k in range(6):
            s.golpe('hats', 'hat', s.t(c, 12 + k * 4 / 6), 0.35 + 0.1 * k, 0.2)
    s.ritmo('hats', 'crash', 'X...............', [1, 5, 9, 17, 21, 25, 29], p=-0.2)
    s.ritmo('tamb', 'tamborota', ['X.......x.......', 'X.......x...x.x.'], todo, p=0.1)
    s.ritmo('tamb', 'tambora', ['x..x..x.x..x..x.', 'x..x..x.x.xxx.xx'], list(range(1, 5)) + list(range(13, 17)) + list(range(25, 33)), p=-0.2, g=0.8)
    s.ritmo('perc', 'campana', 'x..x..x.x..x..x.', list(range(9, 13)) + list(range(29, 33)), g=0.7, p=0.4)
    redoble(s, 'tarola', 16, 8, 16, 'tarola', 0.35, 1.0)
    redoble(s, 'tamb', 32, 8, 16, 'tambora', 0.5, 1.0)

    r1 = 'e1:3! e1:3 f1:2 e1:3! g#1:3 f1:2'
    r2 = 'e1:3! e1:3 f1:2 b1:2! a1:2 g#1:2 f1:2'
    rb = {'a': 'a1:3! a1:3 c2:2 a1:3! e1:3 g#1:2', 'f': 'f1:3! f1:3 a1:2 f1:3! c2:3 a1:2', 'd': 'd2:3! d2:3 f2:2 d2:3! a1:3 c2:2', 'e': 'e1:3! e1:3 g#1:2 b1:3! g#1:3 f1:2'}
    def bajos(txt, c):
        s.canta('tuba', tuba, txt, c, octava=1, corta=0.85)
        ns, _ = lee(txt)
        for q, d, ms, v, _ in ns:
            k, r = divmod(q, 16)
            if r in (0, 3, 6, 8, 11) or d >= 2:
                s.pon('sub', bombo808(s.rng, float(midi_hz(ms[0])) if ms[0] >= 28 else float(midi_hz(ms[0] + 12)), d * s.paso * 0.95, v, 0.3), s.t(c + int(k), r))
        lin = ' '.join(t if t == '|' else t for t in txt.split())
        s.frasea('sierra', lin, c, octava=1, forma='sierra', corte=700, env=2400, res=1.6, drive=3.0, glide=0.015, vib=0, det=14)
    for c in (1, 3, 5, 7, 9, 11, 25, 27, 29, 31):
        bajos(f'{r1} | {r2}', c)
    bajos(' | '.join(rb[k] for k in 'aaffddee'), 17)
    bajos('e1:3! r:13 | e1:3! e1:3 f1:2 r:8 | e1:3! r:13 | f1:3! f1:3 g#1:2 r:8', 13)

    # tema: motivo B–E–G#
    t1 = 'b3:3! e4:3 g#4:2 f4:6! e4:2 | d4:3! e4:3 f4:2 e4:7! r:1 | b3:3! e4:3 g#4:2 a4:6! g#4:2 | f4:4! d4:4 e4:7! r:1'
    s.canta('metales', trombon, t1, 5, seccion=3)
    s.canta('metales', trombon, t1, 25, seccion=3)
    s.canta('metales', trompeta, t1, 9, octava=1, seccion=3, g=0.9)
    s.canta('metales', trombon, t1, 9, seccion=2, g=0.8)
    s.canta('metales', trompeta, t1, 29, octava=1, seccion=3, g=0.9)
    s.canta('metales', trombon, t1, 29, seccion=2, g=0.8)
    s.canta('trompeta', trompeta, 'r:8 e5:1 f5:1 e5:1 d5:1 e5:4! | r:16 | r:8 g#5:1 a5:1 g#5:1 f5:1 e5:4! | r:16', 26, p=0.3)
    # coro oscuro
    def coro(ms, c, comps, vocal='o', g=1.0):
        d = comps * s.comp * 0.98
        out = []
        for m in ms:
            for k in range(2):
                n = muestras(d)
                f = midi_hz(m) * (1 + 0.004 * np.sin(TAU * (4.6 + 0.4 * k) * np.arange(n) / SR + k)) * 2 ** (s.rng.uniform(-7, 7) / 1200)
                e = ajusta(adsr(d - 0.35, 0.12, 0.2, 0.9, 0.3), n)
                out.append(paneo(voz(s.rng, f, [(0, vocal), (0.7, 'a'), (1, vocal)], 0.92, 0.12, 0, 1.0, e, 8), s.rng.uniform(-0.7, 0.7)))
        s.pon('coro', suma(*out) / np.sqrt(len(out)), s.t(c), g)
    for i, ac in enumerate(['a3 c4 e4', 'a3 c4 f4', 'a3 d4 f4', 'g#3 d4 e4']):
        coro([nota(k) for k in ac.split()], 17 + 2 * i, 2)
    for c, ac in ((5, 'e3 b3'), (7, 'e3 b3'), (9, 'e3 b3 e4'), (11, 'f3 a3 d4'), (29, 'e3 b3 e4'), (31, 'f3 a3 d4')):
        coro([nota(k) for k in ac.split()], c, 2, 'u', 0.6)
    s.canta('trompeta', trompeta, 'e5:10! d5:2 c5:4 | b4:4 c5:4 a4:7 r:1 | c5:10! b4:2 a4:4 | c5:4 d5:4 f5:7! r:1 | f5:10! e5:2 d5:4 | a4:4 d5:4 f5:7! r:1 | e5:10! f5:2 g#5:4 | b5:6! g#5:2 e5:7 r:1', 17, p=0.1, seccion=3)
    for c, k in ((13, 8), (14, 12), (15, 8), (16, 0), (16, 4)):
        s.pon('voces', grito(s.rng, 50, 0.2, ((0, 'o'), (1, 'a')), 9), s.t(c, k), 1.0)
    s.pon('fx', subida(s.rng, 2 * s.comp, 200, 9000), s.t(15), 1.0)
    s.pon('fx', subida(s.rng, 2 * s.comp, 200, 8000), s.t(23), 0.7)
    s.pon('fx', subida(s.rng, s.comp, 300, 8000), s.t(4), 0.6)
    return s, mezcla(s, {
        'bombo': dict(n=-8, eq=[(300, -2, 1)]), 'tarola': dict(n=-8.5, rev=-11), 'hats': dict(n=-18.5, pa=5200), 'tamb': dict(n=-11, rev=-11, eq=[(240, -3, 0.9)], agacha=2), 'perc': dict(n=-19, rev=-12, pa=400),
        'tuba': dict(n=-11, comp=(-20, 3), agacha=3, eq=[(240, -2.5, 0.9)]), 'sub': dict(n=-10.5, pb=2500, agacha=4, suelta=0.1), 'sierra': dict(n=-12.5, pa=170, pb=5000, eq=[(320, -3, 0.9)], agacha=3),
        'metales': dict(n=-7, rev=-11, eq=[(330, -2, 0.9), (3300, -1.5, 1)]), 'trompeta': dict(n=-8, rev=-10, eco=-16), 'coro': dict(n=-11.5, pa=200, rev=-7, eq=[(350, -2, 0.9)]),
        'voces': dict(n=-10.5, rev=-8, eco=-14), 'fx': dict(n=-15, rev=-10, pa=250),
    }, sala=dict(t60=1.8, brillo=0.4, predelay=0.015), eco=dict(pasos=3, retro=0.35, corte=2600), maestro=dict(cinta=1.7, iguala=0.6, comp=(-17, 2.6)))


# ═══════════════ GENÉRICO ═══════════════
def generico():
    """112 bpm, do mayor. El tema del menú copiado: órgano de elevador, sin swing; la máquina lo mastica y lo echa a perder."""
    s = Pista('generico', 112, 20, swing=0.5, semilla=88, tono='do mayor (copia)')
    bateria(s, tono=46, largo=0.22, mugre=0.8)
    s.pieza('prensa', tambora, 2, f=48, cola=0.22, mazo=1.8)
    s.pieza('ticA', tic, 2, f=3100)
    s.pieza('fierro', campana, 3, f=311, tau=0.09)
    todo = range(1, 21)
    h = dict(hum=0.0)
    s.ritmo('caja', 'aro', ['x..x..x...x..x..'], range(1, 9), g=0.7, **h)
    s.ritmo('caja', 'maraca', 'x-o-x-o-x-o-x-o-', range(1, 9), g=0.6, **h)
    s.ritmo('caja', 'aro', ['x..x..x...x..x..'], range(17, 21), g=0.7, **h)
    s.ritmo('maquina', 'prensa', ['X...............', 'X.......x.......'], range(1, 9), g=0.7, **h)
    s.ritmo('maquina', 'prensa', ['X...x...X...x...', 'X...x...X...x.x.'], range(9, 21), **h)
    s.ritmo('maquina', 'fierro', ['....x.......x...', '....x.......x..o'], todo, g=0.8, p=0.35, **h)
    s.ritmo('engrane', 'ticA', 'xooooooxoooxoooo', todo, p=-0.4, **h)
    s.ritmo('engrane', 'hat', '..x...x...x...x.', range(9, 21), g=0.8, p=0.3, **h)
    s.ritmo('maquina', 'tarola', '....X.......X...', range(9, 17), g=0.7, **h)
    # zumbido eléctrico de la nave (60 Hz afinado a la vuelta del loop)
    k = round(60 * s.dur) / s.dur
    t = np.arange(s.n) / SR
    s.bus('zumbido')[:] += sum(np.sin(TAU * k * j * t + j) / j**0.8 for j in (1, 2, 3, 5, 7, 10)) * 0.3 * (1 + 0.3 * np.sin(TAU * 20 * t / s.dur))
    # la copia: mismo contorno que el tema del menú, en mayor y cuadrado
    copia = ('g4:2 c5:2 e5:3 d5:1 c5:2 g4:2 b4:4 | r:2 g4:1 a4:1 c5:2 e5:2 d5:3 c5:1 b4:2 a4:2 | '
             'g4:2 b4:2 d5:3 c5:1 b4:2 g4:2 c5:4 | r:2 c5:1 d5:1 f5:2 d5:2 b4:3 a4:1 g4:4')
    acs = 'e3+g3+b3:4 r:2 e3+g3+b3:2 r:2 e3+g3+b3:2 r:4 | e3+a3+c4:4 r:2 e3+a3+c4:2 f3+g3+b3:4 r:4 | d3+g3+b3:4 r:2 d3+g3+b3:2 e3+g3+c4:4 r:4 | f3+a3+c4:4 r:2 f3+a3+c4:2 f3+g3+b3:4 r:4'
    bj = 'c2:4 r:2 c2:2 g1:4 r:2 g1:2 | f1:4 r:2 c2:2 g1:4 r:2 d2:2 | e2:4 r:2 b1:2 a1:4 r:2 e2:2 | d2:4 r:2 a1:2 g1:4 r:2 g1:2'
    fijo = dict(hum=0.0)
    for c in (1, 5, 17):
        s.canta('elevador', organo, copia, c, p=-0.1, sucio=0.3, corta=0.8, **fijo)
        s.canta('elevador', vibra, acs, c, g=0.55, p=0.25, octava=1, **fijo)
        s.canta('elevador', bajo, bj, c, g=0.8, dedo=0.2, **fijo)
    # echado a perder: la misma copia en menor y con notas que no van
    mala = ('g4:2 c5:2 eb5:3 d5:1 c5:2 gb4:2 b4:4 | r:2 g4:1 ab4:1 c5:2 e5:2 eb5:3 c5:1 b4:2 ab4:2 | '
            'g4:2 b4:2 d5:3 db5:1 bb4:2 g4:2 c5:4 | r:2 c5:1 d5:1 f5:2 d5:2 b4:3 bb4:1 gb4:4')
    s.canta('roto', organo, mala, 9, sucio=1.8, corta=0.8, **fijo)
    s.canta('roto', organo, mala, 13, sucio=1.8, corta=0.8, octava=-1, **fijo)
    s.canta('roto', vibra, acs.replace('e3', 'eb3').replace('b3', 'bb3'), 9, g=0.6, octava=1, **fijo)
    # bajo de la máquina
    mq = 'c1:1! c1:1 r:1 c1:1 r:1 c1:1 c1:2! gb1:1! gb1:1 r:1 gb1:1 f1:2 eb1:2'
    s.canta('motor', bajo_sinte, ' | '.join([mq] * 8), 9, octava=1, corte=350, env=1300, res=2.2, decae=0.06, corta=0.8, **fijo)
    mq2 = 'c1:1! c1:1 r:1 c1:1 r:1 c1:1 c1:2! g1:1! g1:1 r:1 g1:1 c1:2 c1:2'
    s.canta('motor', bajo_sinte, ' | '.join([mq2] * 4), 17, octava=1, corte=250, env=700, res=1.6, decae=0.05, corta=0.7, g=0.6, **fijo)
    s.canta('sirena', trombon, 'r:16 | r:8 c3+gb3:8! | r:16 | r:8 db3+g3:8!', 13, seccion=2)
    # ── corrupción ──
    lim = s.buses['elevador']
    lim = circular(lambda z: pb(pa(z, 240, 2), 4200, 2), lim)   # bocinita de techo
    lim = satura(pico(lim) * 0.9, 1.4)
    llora = cinta_circular(lim, 0.0035, (7, 40))
    w = pb(s.curva([(1, 0), (3.9, 0), (4, 1), (4.5, 0), (7, 0), (8, 1), (9, 1), (17, 1), (18, 0.3), (19.4, 0), (19.5, 1), (20.9, 1), (21, 0)]), 20, 1)
    s.buses['elevador'] = lim * (1 - w) + crujido(llora, 7, 9000, 1.0) * w
    rot = pico(cinta_circular(s.buses['roto'], 0.006, (5, 61)))
    rot = satura(crujido(rot, 5, 7000, 0.85), 2.2)
    # se traba: repite rebanadas de semicorchea
    def traba(x, compas, paso, largo, veces):
        a = int(s.t(compas, paso) * SR)
        m = int(largo * s.paso * SR)
        pz = orillas(x[:, a : a + m], 0.002, 0.004)
        for i in range(veces):
            x[:, a + i * m : a + (i + 1) * m] = pz
    for c, k, l, v in ((10, 8, 1, 8), (12, 4, 2, 4), (14, 8, 0.5, 16), (16, 0, 1, 12)):
        traba(rot, c, k, l, v)
    traba(s.buses['elevador'], 4, 12, 1, 4)
    traba(s.buses['elevador'], 8, 8, 1, 8)
    traba(s.buses['elevador'], 20, 12, 0.5, 8)
    s.buses['roto'] = rot
    s.volumen('zumbido', [(1, 0), (9, 4), (17, 4), (21, 0)])
    return s, mezcla(s, {
        'caja': dict(n=-16, pb=7000), 'maquina': dict(n=-9.5, rev=-9, eq=[(260, -2, 1)]), 'engrane': dict(n=-18.5, rev=-14), 'zumbido': dict(n=-24, pb=1200),
        'elevador': dict(n=-7.5, rev=-13, eq=[(480, -3, 0.9), (2400, 3, 0.8)]), 'roto': dict(n=-10, rev=-13, eco=-15, pa=200), 'motor': dict(n=-9, sat=1.6, comp=(-20, 3), eq=[(280, -2, 1)]), 'sirena': dict(n=-12, rev=-6),
    }, sala=dict(t60=2.0, brillo=0.3, predelay=0.02, graves=0.9), eco=dict(pasos=3, retro=0.4, corte=1800), bombo='prensa', maestro=dict(cinta=1.3, iguala=0.55, tope=5, comp=(-16, 2.0)))


# ═══════════════ RESULTADOS ═══════════════
def resultados():
    """98 bpm, fa mayor. Cumbia de victoria: trompetas en terceras, acordeón que contesta, palmas."""
    s = Pista('resultados', 98, 20, swing=0.54, semilla=99, tono='fa mayor')
    bateria(s, tono=51, largo=0.22, tarola_=dict(tono=200, cola=0.11))
    todo = range(1, 21)
    s.ritmo('bombo', 'bombo', ['X.....x.X.....x.', 'X.....x.X...x...'], todo)
    s.ritmo('tarola', 'tarola', ['....x.......x..-', '....x..-....x.o.'], [c for c in todo if c not in (12, 20)])
    s.ritmo('tarola', 'aplauso', '....x.......x...', todo, g=0.75)
    for c in (12, 20):
        redoble(s, 'tarola', c, 8, 16, 'tarola', 0.35, 0.95)
    guira(s, 'guiro', todo, 1.0, 0.3)
    s.ritmo('hats', 'hatab', '..o...o...o...o.', todo, g=0.7, p=-0.25)
    s.ritmo('hats', 'crash', 'x...............', [1, 9, 13], p=0.2)
    s.ritmo('perc', 'congaP', '....o.......o...', todo, g=0.7, p=-0.4)
    s.ritmo('perc', 'congaB', ['..o.......x.....', '..o..o....x...o.'], todo, g=0.9, p=-0.4)
    s.ritmo('perc', 'congaA', ['..............xx', '.......o......xx'], todo, g=0.9, p=-0.4)
    s.ritmo('perc', 'campana', 'x...o...x...o...', list(range(9, 13)) + list(range(17, 21)), g=0.45, p=0.5)
    def tumba(r, a, b):
        return f'{r}:5! r:3 {a}:3 r:1 {b}:3 r:1'
    A = [('f1', 'a1', 'c2'), ('bb1', 'd2', 'f1'), ('c2', 'e2', 'g1'), ('f1', 'c2', 'a1')]
    A2 = [('f1', 'a1', 'c2'), ('d2', 'a1', 'f1'), ('g1', 'bb1', 'c2'), ('f1', 'c2', 'f1')]
    B = [('bb1', 'd2', 'f1'), ('c2', 'e2', 'g1'), ('a1', 'c2', 'e2'), ('d2', 'a1', 'c2')]
    B2 = [('bb1', 'd2', 'f1'), ('b1', 'd2', 'g1'), ('c2', 'g1', 'c2'), ('c2', 'g1', 'e1')]
    for c, q in ((1, A), (5, A2), (9, B), (13, B2), (17, A)):
        s.canta('bajo', bajo, ' | '.join(tumba(*x) for x in q), c, dedo=0.7)
        s.canta('tuba', tuba, ' | '.join(tumba(*x) for x in q), c, g=0.7)
    ch = {'F': 'a3+c4+f4', 'Bb': 'bb3+d4+f4', 'C7': 'bb3+c4+e4', 'Dm': 'a3+d4+f4', 'Gm': 'bb3+d4+g4', 'Am': 'a3+c4+e4', 'Bo': 'b3+d4+f4+ab4'}
    def chun(n):
        return ' '.join(f"r:2 {ch[n]}:1' r:1" for _ in range(4))
    for c, q in ((1, ('F', 'Bb', 'C7', 'F')), (5, ('F', 'Dm', 'Gm', 'F')), (9, ('Bb', 'C7', 'Am', 'Dm')), (13, ('Bb', 'Bo', 'F', 'C7')), (17, ('F', 'Bb', 'C7', 'F'))):
        s.canta('chun', organo, ' | '.join(chun(x) for x in q), c, p=0.2, v=0.9)
        s.canta('guitarra', requinto, ' | '.join(chun(x) for x in q), c, p=-0.35, v=0.8, doble=True)
    t1 = 'c5:2 f5:2 a5:4! g5:2 f5:2 c5:4 | d5:2 f5:2 bb5:4! a5:2 g5:2 f5:4 | e5:2 g5:2 bb5:4! a5:2 g5:2 e5:4 | f5:3! f5:1 a5:2 g5:2 f5:4 r:4'
    t2 = 'a4:2 c5:2 f5:4! e5:2 d5:2 a4:4 | bb4:2 d5:2 g5:4! f5:2 e5:2 d5:4 | c5:2 e5:2 g5:4! f5:2 e5:2 c5:4 | c5:3! c5:1 f5:2 e5:2 c5:4 r:4'
    for c in (1, 17):
        s.canta('metales', trompeta, t1, c, p=0.12)
        s.canta('metales', trompeta, t2, c, p=-0.15, g=0.8)
    s.canta('acordeon', acordeon, "r:12 c5:1 f5:1 a5:1 c6:1! | r:16 | r:16 | r:12 a5:1 g5:1 f5:1 e5:1 | "
                                  "a5:2 a5:2 g5:2 a5:4! f5:2 c5:4 | r:2 d5:2 f5:2 a5:2 d6:3! c6:1 a5:4 | bb5:2 a5:2 g5:2 bb5:4! g5:2 e5:4 | r:2 e5:2 g5:2 bb5:2 a5:3! g5:1 f5:4", 1, p=-0.1)
    s.canta('metales', trompeta, 'd5:6! f5:2 bb5:8 | c5:6! e5:2 g5:8 | c5:6! e5:2 a5:6 g5:2 | f5:6! e5:2 d5:8', 9, p=0.12)
    s.canta('metales', trompeta, 'bb4:6! d5:2 f5:8 | g4:6! c5:2 e5:8 | a4:6! c5:2 e5:6 e5:2 | a4:6! a4:2 a4:8', 9, p=-0.15, g=0.8)
    s.canta('acordeon', acordeon, "r:8 f5:1 g5:1 a5:1 bb5:1 d6:4! | r:8 e5:1 f5:1 g5:1 a5:1 c6:4! | r:8 c5:1 e5:1 a5:1 b5:1 c6:4! | r:8 a5:1 g5:1 f5:1 e5:1 d5:4!", 9, p=-0.1)
    s.canta('metales', trompeta, 'd5:3! d5:3 bb4:2 d5:4 f5:4! | d5:3! d5:3 b4:2 d5:4 ab5:4! | c5:3! c5:3 a4:2 c5:4 f5:4! | e5:2! e5:2 g5:2 bb5:6! r:4', 13, p=0.12)
    s.canta('metales', trompeta, 'bb4:3! bb4:3 f4:2 bb4:4 d5:4! | b4:3! b4:3 g4:2 b4:4 f5:4! | a4:3! a4:3 f4:2 a4:4 c5:4! | c5:2! c5:2 e5:2 g5:6! r:4', 13, p=-0.15, g=0.8)
    for c, k in ((4, 12), (8, 12), (16, 12), (20, 12)):
        s.pon('voces', grito(s.rng, 60, 0.2, ((0, 'e'), (1, 'i')), 9), s.t(c, k), 1.0)
    polvo(s, n=5)
    return s, mezcla(s, {
        'bombo': dict(n=-8, eq=[(62, 1.5, 0.9)]), 'tarola': dict(n=-9.5, rev=-13), 'guiro': dict(n=-16, pa=1600, rev=-18), 'hats': dict(n=-21, pa=5500), 'perc': dict(n=-14, pa=130, rev=-14),
        'bajo': dict(n=-8, agacha=5, comp=(-20, 3), sat=1.4, eq=[(250, -3, 0.9), (900, 2, 1)]), 'tuba': dict(n=-14, pa=60, agacha=3), 'chun': dict(n=-16, pa=260, rev=-15), 'guitarra': dict(n=-15, pa=260, rev=-15),
        'metales': dict(n=-7, rev=-11, eco=-20, eq=[(3300, -1.5, 1)]), 'acordeon': dict(n=-9, pa=260, rev=-13, eco=-16), 'voces': dict(n=-13, rev=-8), 'polvo': dict(n=-36),
    }, sala=dict(t60=1.2, brillo=0.5), eco=dict(pasos=3, retro=0.35, corte=3200), maestro=dict(cinta=1.35, iguala=0.6, comp=(-17, 2.2)))


PISTAS = dict(menu=menu, batalla_a=batalla_a, batalla_b=batalla_b, batalla_c=batalla_c, tension=tension, historia=historia, jefe=jefe, generico=generico, resultados=resultados)
KBPS = dict(menu=80, batalla_a=72, batalla_b=72, batalla_c=72, tension=56, historia=72, jefe=72, generico=56, resultados=72)


def exporta(nombre, s, x, carpeta_wav=None):
    """[cola][loop][principio]: con eso el punto de loop no depende del retardo de cada decodificador."""
    pre, post = muestras(PRE), muestras(POST)
    ruta = os.path.join(SALIDA, f'mus_{nombre}.mp3')
    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(carpeta_wav or tmp, f'{nombre}.wav')
        if carpeta_wav:
            with open(os.path.join(carpeta_wav, f'{nombre}.json'), 'w') as f:
                json.dump(dict(notas=s.notas, comp=s.comp, compases=s.compases, dur=s.dur), f)
        techo = -1.6
        for _ in range(4):
            guarda_wav(w, np.concatenate([x[:, -pre:], x, x[:, :post]], axis=-1))
            codifica_mp3(w, ruta, KBPS.get(nombre, 72))
            p = pico_real(decodifica(ruta))
            if p <= -1.15:
                break
            # el códec se pasa de pico: se limita otro poco y se vuelve a codificar
            techo -= max(0.4, p + 1.3)
            x = circular(lambda z: limita(z, techo), x)
    return dict(name=nombre, file=f'mus_{nombre}.mp3', type='music', loopStart=round(PRE, 4), loopEnd=round(PRE + s.dur, 4), gain=1,
                bpm=round(s.bpm, 4), beats=s.compases * 4, key=s.tono)


def main():
    args = sys.argv[1:]
    wav = None
    if '--wav' in args:
        i = args.index('--wav')
        wav = args[i + 1]
        del args[i : i + 2]
        os.makedirs(wav, exist_ok=True)
    os.makedirs(SALIDA, exist_ok=True)
    nuevas = {}
    from remates import REMATES, haz_remate
    lista = args or list(PISTAS) + list(REMATES)
    for n in lista:
        t = time.time()
        if n in PISTAS:
            s, x = PISTAS[n]()
            nuevas[n] = exporta(n, s, x, wav)
            print(f'{n:12s} {s.dur:6.2f} s  {s.bpm:7.3f} bpm  {lufs(x):6.2f} LUFS  {pico_real(x):6.2f} dBTP  {os.path.getsize(os.path.join(SALIDA, "mus_" + n + ".mp3")) / 1024:6.0f} KB  ({time.time() - t:.0f} s)', flush=True)
        else:
            nuevas[n] = haz_remate(n, wav)
    actualiza_manifiesto('music', nuevas, [*PISTAS, *REMATES])


if __name__ == '__main__':
    main()
