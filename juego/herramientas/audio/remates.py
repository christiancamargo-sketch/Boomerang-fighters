"""
GORRAZO · remates musicales (no hacen loop): entrada del logo, victoria, derrota, ronda, sello, nivel y capítulo.
Se corren desde musica.py. Todos dicen el motivo GO-RRA-ZO (quinta, tónica, tercera).
"""
import os
import tempfile
import numpy as np
from secuencia import *  # noqa: F401,F403


def _lienzo(nombre, bpm, dur, semilla):
    s = Pista(nombre, bpm, int(np.ceil((dur + 1.2) / (240 / bpm))), swing=0.5, semilla=semilla)
    s.pieza('bombo', bombo, 2, tono=48, largo=0.34)
    s.pieza('tarola', tarola, 4)
    s.pieza('aplauso', aplauso, 3)
    s.pieza('tambora', tambora, 3, f=62, cola=0.3)
    s.pieza('crash', crash, 2)
    s.pieza('guiroL', guiro, 2)
    s.pieza('guiroC', guiro, 2, largo=0.042, dientes=6)
    return s


def intro():
    """Balín, aerosol y ¡GO-RRA-ZO! con metales, 808 y rayón."""
    import efectos as e
    s = _lienzo('intro', 100, 3.0, 5)
    r = s.rng
    s.pon('lata', e.agita(r, 3, 0.115), 0.0, 1.0, -0.2)
    s.pon('lata', e.aerosol(r, 0.42), 0.42, 0.55, 0.25)
    s.pon('rayon', rayon(r, [(.09, 0, .6, 1), (.08, .6, .1, 1), (.1, .1, .9, 1)]), 0.62, 0.8, -0.3)
    for t0, ns, d in ((0.90, 'g3 g4 b4', 0.12), (1.08, 'g3 c5 d5', 0.12), (1.26, 'c4 g4 c5 eb5', 0.95)):
        for k in ns.split():
            s.pon('metales', trompeta(r, nota(k), d, 1.0, 2, resbala=0.02 if d > 0.5 else 0), t0, 0.6)
    s.pon('metales', trombon(r, nota('c3'), 1.0, 1.0, 2), 1.26, 0.9)
    for t0, f in ((0.90, 49), (1.08, 49), (1.26, 32.7)):
        s.pon('sub', bombo808(r, f if f > 40 else 65.4, 0.14 if f > 40 else 1.1, 1.0, 0.1 if f > 40 else 0.5), t0)
        s.golpe('bat', 'bombo', t0, 1.0)
        s.golpe('bat', 'aplauso', t0, 0.8 if f > 40 else 1.0)
    s.golpe('bat', 'tarola', 1.26, 1.0)
    s.golpe('bat', 'crash', 1.26, 0.9)
    s.pon('brillo', suma(*[en(0.03 * i, e.campanita(r, nota(k), 0.9, 0.5)) for i, k in enumerate('g5 c6 eb6 g6'.split())]), 1.28)
    cfg = {'lata': dict(n=-7, rev=-14), 'rayon': dict(n=-10, rev=-16), 'metales': dict(n=-4, rev=-9), 'sub': dict(n=-7), 'bat': dict(n=-5, rev=-13), 'brillo': dict(n=-14, rev=-8)}
    return s, cfg, dict(t60=1.4, brillo=0.5), 3.0


def victoria():
    s = _lienzo('victoria', 104, 4.2, 6)
    s.canta('metales', trompeta, "c5:1' c5:1' c5:1' r:1 f5:2 a5:2 c6:6! r:2 | r:2 a5:2 c6:2! r:26", 1, p=0.12)
    s.canta('metales', trompeta, "a4:1' a4:1' a4:1' r:1 c5:2 f5:2 a5:6! r:2 | r:2 f5:2 a5:2! r:26", 1, p=-0.15, g=0.85)
    s.canta('metales', trombon, "f3:3 r:1 f3:2 f3:2 bb3:4! c4:4 | r:2 c4:2 f3:3! r:25", 1, g=0.8)
    s.canta('bajo', bajo, "f1:4 f1:2 a1:2 bb1:4 c2:4 | r:2 c2:2 f1:6! r:22", 1, dedo=0.8)
    s.canta('acordeon', acordeon, "r:8 c6:1 d6:1 c6:1 a5:1 c6:1 d6:1 e6:2 | r:2 c6:2 f6:3! r:25", 1, p=0.3)
    s.ritmo('bat', 'bombo', 'X...x.x.X...x...', [1])
    s.ritmo('bat', 'tarola', 'x.xx..x.X..xx.xx', [1])
    s.ritmo('bat', 'bombo', 'x...X...........', [2])
    s.ritmo('bat', 'tarola', '..xxX...........', [2])
    s.ritmo('bat', 'aplauso', '....X...........', [2])
    s.ritmo('bat', 'crash', 'X...X...........', [2])
    s.ritmo('perc', 'guiroL', 'x...x...x...x...', [1])
    s.ritmo('perc', 'guiroC', '..xx..xx..xx..xx', [1])
    s.pon('voces', grito(s.rng, 60, 0.3, ((0, 'e'), (1, 'i')), 12), s.t(2, 4))
    import efectos as e
    s.pon('publico', e.termina(e.FX['crowd_cheer'][1](s.rng, 0), {}), s.t(2, 4), 1.0)
    cfg = {'metales': dict(n=-4, rev=-10), 'bajo': dict(n=-8), 'acordeon': dict(n=-9, rev=-12), 'bat': dict(n=-5.5, rev=-13), 'perc': dict(n=-14), 'voces': dict(n=-9, rev=-9), 'publico': dict(n=-12, rev=-12)}
    return s, cfg, dict(t60=1.3, brillo=0.5), 4.4


def derrota():
    """El motivo al revés, con sordina, y el tocadiscos que se detiene."""
    s = _lienzo('derrota', 84, 3.4, 7)
    s.canta('metales', trompeta, "eb5:3 c5:3 g4:2 ab4:2 g4:2 gb4:2 f4:2 | eb4:8! r:24", 1, seccion=1, sordina=True, resbala=0.02)
    s.canta('metales', trombon, "c4:3 ab3:3 eb3:2 f3:2 eb3:2 d3:2 db3:2 | c3:8! r:24", 1, g=0.8, seccion=1)
    s.canta('teclas', rhodes, "ab3+c4+eb4+g4:8 f3+ab3+c4+d4:4 f3+ab3+b3+eb4:4 | eb3+g3+bb3+d4:9 r:23", 1, v=0.7)
    s.canta('bajo', bajo, "ab1:6 r:2 d2:4 g1:4 | c2:9! r:23", 1, dedo=0.5)
    s.ritmo('bat', 'bombo', 'X.....x...x.....', [1])
    s.ritmo('bat', 'tarola', '....o.......o...', [1])
    s.ritmo('bat', 'bombo', 'X...............', [2])
    # frenada de cinta en el último acorde
    for b, x in s.buses.items():
        a = int(s.t(2, 3) * SR)
        m = muestras(0.75)
        u = np.arange(m) / m
        pos = a + SR * 0.75 * (u - u**2 / 2)
        for c in range(2):
            y = np.interp(pos, np.arange(s.n), x[c])
            x[c, a : a + m] = y * (1 - u**4)
            x[c, a + m :] = 0
    cfg = {'metales': dict(n=-5, rev=-9), 'teclas': dict(n=-9, rev=-12), 'bajo': dict(n=-7), 'bat': dict(n=-8, rev=-12)}
    return s, cfg, dict(t60=1.6, brillo=0.3), 3.9


def ronda_ganada():
    s = _lienzo('ronda_ganada', 112, 1.7, 8)
    s.canta('metales', trompeta, "e4:1' a4:1' c#5:2 e5:4! r:24", 1, p=0.1)
    s.canta('metales', trompeta, "c#4:1' e4:1' a4:2 c#5:4! r:24", 1, p=-0.15, g=0.85)
    s.canta('metales', trombon, "a2:1' a2:1' e3:2 a3:4! r:24", 1, g=0.8)
    s.ritmo('bat', 'bombo', 'X.x.X...........', [1])
    s.ritmo('bat', 'tarola', '.x.xX...........', [1])
    s.ritmo('bat', 'aplauso', '....X...........', [1])
    s.ritmo('bat', 'crash', '....x...........', [1])
    cfg = {'metales': dict(n=-3.5, rev=-10), 'bat': dict(n=-5, rev=-13)}
    return s, cfg, dict(t60=1.0, brillo=0.5), 1.9


def sello():
    import efectos as e
    s = _lienzo('sello', 100, 1.4, 9)
    s.pon('golpe', e.FX['stamp'][1](s.rng, 0), 0.0)
    s.pon('sub', golpe_808(s.rng), 0.0)
    for i, k in enumerate('g5 c6 eb6 g6'.split()):
        s.pon('brillo', e.campanita(s.rng, nota(k), 0.9, 0.7), 0.09 + 0.045 * i, 1, -0.4 + 0.27 * i)
        s.pon('brillo', marimba(s.rng, nota(k) - 12, 0.4, 0.7), 0.09 + 0.045 * i, 0.8, 0.3 - 0.2 * i)
    cfg = {'golpe': dict(n=-4, rev=-14), 'sub': dict(n=-10), 'brillo': dict(n=-8, rev=-8)}
    return s, cfg, dict(t60=1.2, brillo=0.7), 1.5


def golpe_808(r):
    return bombo808(r, 65.4, 0.35, 1.0, 0.16)


def subir_nivel():
    import efectos as e
    s = _lienzo('subir_nivel', 120, 2.4, 10)
    for i, k in enumerate('g4 c5 e5 g5 c6 e6 g6'.split()):
        s.pon('brillo', marimba(s.rng, nota(k), 0.4, 0.8), 0.062 * i, 1, -0.5 + 0.16 * i)
        s.pon('brillo', e.campanita(s.rng, nota(k) + 12, 0.5, 0.4), 0.062 * i, 0.8, 0.5 - 0.16 * i)
    s.pon('fx', subida(s.rng, 0.45, 600, 9000, 0.7), 0.0)
    for k in 'c5 e5 g5'.split():
        s.pon('metales', trompeta(s.rng, nota(k), 0.75, 1.0, 2), 0.47, 0.7)
    s.pon('metales', trombon(s.rng, nota('c3'), 0.75, 0.9, 2), 0.47, 0.8)
    s.golpe('bat', 'bombo', 0.47, 1.0)
    s.golpe('bat', 'aplauso', 0.47, 1.0)
    s.golpe('bat', 'crash', 0.47, 0.8)
    s.pon('fx2', chiflido(s.rng, [(0, 82), (0.1, 96), (0.24, 94), (0.42, 101)], 0.45, 0.6), 0.75, 0.7, 0.3)
    cfg = {'brillo': dict(n=-6, rev=-10), 'fx': dict(n=-14), 'metales': dict(n=-5, rev=-10), 'bat': dict(n=-6, rev=-12), 'fx2': dict(n=-14, rev=-8)}
    return s, cfg, dict(t60=1.2, brillo=0.6), 2.5


def capitulo():
    """Se abre una página: tambora, acorde que flota y el motivo en carrizo."""
    import efectos as e
    s = _lienzo('capitulo', 76, 4.0, 12)
    s.pon('papel', e.termina(e.FX['page'][1](s.rng, 1), {}), 0.0, 1, -0.2)
    for t0, v in ((0.28, 1.0), (0.46, 0.6)):
        s.golpe('bat', 'tambora', t0, v)
    s.pon('colchon', colchon(s.rng, [nota(k) for k in 'd3 a3 e4 f4'.split()], 2.6, 0.7, 500, 1400, 3, 10, 0.5, 0.9), 0.28)
    s.pon('requinto', rasgueo(s.rng, [nota(k) for k in 'd3 a3 e4 f4 a4'.split()], 2.0, 0.8, True, 0.11), 0.30, 1, -0.2)
    for t0, k, d in ((0.95, 'a4', 0.36), (1.32, 'd5', 0.36), (1.70, 'f5', 1.3)):
        s.pon('flauta', flauta(s.rng, nota(k), d, 0.85, 0.3), t0, 1, 0.2)
        s.pon('marimba', marimba(s.rng, nota(k), 0.5, 0.7), t0, 1, -0.1)
    cfg = {'papel': dict(n=-12, rev=-14), 'bat': dict(n=-7, rev=-8), 'colchon': dict(n=-11, rev=-8), 'requinto': dict(n=-7, rev=-8), 'flauta': dict(n=-7, rev=-6), 'marimba': dict(n=-12, rev=-8)}
    return s, cfg, dict(t60=2.4, brillo=0.4, predelay=0.02), 4.1


REMATES = dict(intro=intro, victoria=victoria, derrota=derrota, ronda_ganada=ronda_ganada, sello=sello, subir_nivel=subir_nivel, capitulo=capitulo)


def haz_remate(n, carpeta_wav=None):
    s, cfg, sala, dur = REMATES[n]()
    x = mezcla(s, cfg, sala=sala, maestro=dict(cinta=1.4, iguala=0.0, comp=(-15, 1.8)), objetivo=-13.5, techo=-1.8)
    m = muestras(dur)
    x = ajusta(x, m)
    f = muestras(min(0.6, dur * 0.25))
    x[:, -f:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, f))
    ruta = os.path.join(SALIDA, f'rem_{n}.mp3')
    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(carpeta_wav or tmp, f'rem_{n}.wav')
        techo = -1.8
        for _ in range(4):
            guarda_wav(w, x)
            codifica_mp3(w, ruta, 80, 44100)
            p = pico_real(decodifica(ruta))
            if p <= -1.2:
                break
            techo -= max(0.4, p + 1.4)  # el códec se pasa de pico: se limita otro poco
            x = limita(x, techo)
    print(f'{n:12s} {dur:6.2f} s  {lufs(x):6.2f} LUFS  {pico_real(x):6.2f} dBTP  {os.path.getsize(ruta) / 1024:6.0f} KB', flush=True)
    return dict(name=n, file=f'rem_{n}.mp3', type='stinger', loopStart=0, loopEnd=0, dur=round(dur, 3), gain=1)
