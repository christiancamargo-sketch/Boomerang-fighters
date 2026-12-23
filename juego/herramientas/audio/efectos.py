#!/usr/bin/env python3
"""
GORRAZO · efectos de sonido. Regenera los "sprites" (varios sonidos en un archivo):
    python3 efectos.py            -> fx_juego.mp3, fx_ui.mp3, fx_jefes.mp3 y su parte del manifiesto
    python3 efectos.py ui voces   -> solo esos sprites (ui, juego, jefes, voces)
    python3 efectos.py --hoja X   -> además dibuja hojas de contacto en la carpeta X

Cada sonido se arma por capas (transitorio + cuerpo + textura + cola) y se guarda normalizado;
el volumen de juego vive en `gain` del manifiesto, así se puede afinar sin volver a codificar.
Al principio de cada sprite hay un clic de referencia: el motor lo busca al decodificar y con eso
corrige el retardo del MP3 (cambia entre navegadores).
"""
import os
import sys
import tempfile
import numpy as np
from secuencia import *  # noqa: F401,F403

CLIC = 0.10     # posición del clic de referencia
HUECO = 0.07    # silencio entre sonidos

# ── ladrillos ─────────────────────────────────────────────────

def soplo(r, dur, pts, q=1.6, forma=0.35, aleteo=0, prof=0.6, brillo=0.15):
    """Paso de aire: ruido por banda móvil. forma = dónde está el pico (0..1). aleteo = vueltas de gorra por segundo."""
    t = eje(dur)
    u = t / dur
    fc = puntos(dur, [(p * dur, f) for p, f in pts], True)
    n = ruido(t.size, r)
    x = svf(n, fc, q, 'banda') + brillo * svf(n, np.minimum(fc * 2.6, 15000), 1.0, 'banda')
    e = np.where(u < forma, (u / forma) ** 1.3, ((1 - u) / (1 - forma)) ** 1.8)
    if aleteo:
        a = puntos(dur, aleteo, False) if isinstance(aleteo, list) else np.full(t.size, float(aleteo))
        ph = np.cumsum(a) / SR
        e = e * (1 - prof + prof * (0.5 + 0.5 * np.cos(TAU * ph)) ** 1.5)
    return x * e


def golpe_grave(f1, f2, dur, tau=None, caida=0.03, g=1.8):
    t = eje(dur)
    x = seno(f2 + (f1 - f2) * np.exp(-t / caida)) * np.minimum(1, t / 0.0008) * np.exp(-t / (tau or dur * 0.3))
    return satura(x, g)


def chasquido(r, f1, f2, tau, dur=None, g=1.0):
    dur = dur or tau * 7
    t = eje(dur)
    return pbanda(ruido(t.size, r), f1, f2, 1) * np.exp(-t / tau) * g


def modos(r, dur, lista, desv=0.0):
    """Suma de modos amortiguados [(f, tau, g)…]: metal, madera, vidrio."""
    t = eje(dur)
    return sum(g * np.sin(TAU * f * (1 + r.uniform(-desv, desv)) * t + r.uniform(0, 1)) * np.exp(-t / tau) for f, tau, g in lista if f < 17000)


def burbujas(r, dur, n, f=(350, 1500), tau=(0.008, 0.03), forma=1.5, sube=1.8):
    """Gotas y burbujas: chirridos cortos que suben."""
    out = np.zeros(muestras(dur + 0.08))
    for _ in range(n):
        t0 = dur * r.random() ** forma
        f0 = np.exp(r.uniform(np.log(f[0]), np.log(f[1])))
        tu = r.uniform(*tau)
        t = eje(tu * 5)
        x = seno(f0 * (1 + (sube - 1) * t / (tu * 5))) * np.exp(-t / tu) * np.minimum(1, t / 0.0015)
        i = muestras(t0)
        m = min(x.size, out.size - i)
        out[i : i + m] += x[:m] * r.uniform(0.25, 1)
    return out


def salpicadura(r, dur=0.45, peso=1.0):
    """Tinta que revienta: masa húmeda con resonancia que barre + gotas."""
    t = eje(dur)
    n = ruido(t.size, r)
    fc = 260 + 2600 * np.exp(-t / 0.035) + 500 * np.sin(TAU * 13 * t + 1) * np.exp(-t / 0.12)
    masa = svf(n, fc, 2.4, 'pb') * (np.exp(-t / 0.05) + 0.35 * np.exp(-t / 0.16))
    agua = svf(n, 900 + 1500 * np.exp(-t / 0.06) + 350 * np.sin(TAU * 21 * t), 4.5, 'banda') * np.exp(-t / 0.10) * 0.9
    lodo = svf(ruido(t.size, r), 420 + 250 * np.sin(TAU * 9 * t), 5, 'banda') * np.exp(-t / 0.13) * 1.2 * peso
    gotas = burbujas(r, dur * 0.9, 26, (450, 2600), (0.004, 0.018), 1.7)[: t.size]
    return masa * 1.2 + agua + lodo + ajusta(gotas, t.size) * 0.35


def balin(r, golpes_, g=1.0, tono=1.0):
    """El balín que mezcla dentro de la lata. golpes_ = [(t, fuerza)…]"""
    fin = max(t for t, _ in golpes_) + 0.12
    out = np.zeros(muestras(fin))
    for t0, v in golpes_:
        f = tono * r.uniform(0.96, 1.05)
        x = modos(r, 0.09, [(1840 * f, 0.010, 0.8), (2960 * f, 0.012, 1.0), (4420 * f, 0.008, 0.8), (6350 * f, 0.006, 0.55), (8900 * f, 0.004, 0.35), (720 * f, 0.006, 0.7)], 0.01)
        x = x + chasquido(r, 2500, 9000, 0.0015, 0.09, 0.8)
        i = muestras(t0)
        m = min(x.size, out.size - i)
        out[i : i + m] += x[:m] * v
    return out * g


def agita(r, veces=3, paso=0.105):
    gs = []
    for k in range(veces):
        for j, (d, v) in enumerate([(0, 1.0), (0.021, 0.45), (0.036, 0.28)]):
            gs.append((k * paso + d + abs(r.normal(0, 0.004)) * (k + j > 0), v * r.uniform(0.75, 1.0)))
    return balin(r, gs)


def aerosol(r, dur, ataque=0.006, boquilla=1.0):
    """Psssst: ruido apretado de boquilla con turbulencia."""
    t = eje(dur)
    n = ruido(t.size, r)
    turb = 1 + 0.25 * pb(r.standard_normal(t.size), 45, 1) * 12
    x = pbanda(n, 2600 * boquilla, 12500, 1) + 0.6 * reson(n, 5200 * boquilla, 2.0) + 0.25 * reson(n, 1450 * boquilla, 2.0)
    e = np.minimum(1, t / ataque) * np.minimum(1, (dur - t) / min(0.05, dur * 0.4))
    v = chasquido(r, 900, 6000, 0.002, dur, 0.9)
    return x * e * turb * 0.7 + v


def sala_corta(r, x, g=0.25, t60=0.35, brillo=0.4, largo=None, pre=0.004):
    """Aire alrededor del golpe (mono)."""
    ir = impulso(r, t60, pre, brillo, ancho=0, pa_f=250)[0]
    y = conv(x, ir)
    n = x.size + muestras(largo if largo is not None else t60 * 0.7)
    return ajusta(x, n) + g * ajusta(y, n) * 1.0


def arpegio(r, fn, notas_, paso, dur, v=0.8, **kw):
    return suma(*[en(i * paso, fn(r, nota(n), dur, vel=v, **kw)) for i, n in enumerate(notas_)])


def campanita(r, m, dur=0.5, vel=0.8, brillo=1.0):
    """Timbre limpio de interfaz: dos parciales FM, corto."""
    f = float(midi_hz(m))
    t = eje(dur)
    x = np.sin(TAU * f * t + 1.2 * brillo * vel * np.exp(-t / 0.03) * np.sin(TAU * f * 3.01 * t)) * np.exp(-t / (dur * 0.22))
    x += 0.25 * np.sin(TAU * f * 2 * t) * np.exp(-t / (dur * 0.12))
    return x * vel * np.minimum(1, t / 0.0012)


def tela(r, dur=0.07, v=1.0):
    t = eje(dur)
    e = np.minimum(1, t / 0.002) * np.exp(-t / (dur * 0.3)) * (1 + 0.5 * pb(r.standard_normal(t.size), 90, 1) * 6)
    return pbanda(ruido(t.size, r), 700, 4200, 1) * e * v


# ── JUEGO ─────────────────────────────────────────────────────
FX = {}   # nombre -> (grupo, fn(r, i), variantes, gain dB, opciones)


def fx(nombre, grupo='juego', n=1, g=0.0, **op):
    def d(f):
        FX[nombre] = (grupo, f, n, g, op)
        return f
    return d


@fx('throw', n=3, g=-7)
def _(r, i):
    k = [1, 1.09, 0.93][i]
    return suma(tela(r, 0.05, 0.9), soplo(r, 0.24, [(0, 500 * k), (0.3, 1900 * k), (1, 700 * k)], 1.5, 0.25, [(0, 34), (0.24, 22)], 0.65) * 1.7, golpe_grave(240, 130, 0.05, 0.015) * 0.35)


@fx('throw_fuerte', n=3, g=-4)
def _(r, i):
    k = [1, 1.07, 0.94][i]
    t = eje(0.42)
    zum = seno(puntos(0.42, [(0, 190 * k), (0.06, 330 * k), (0.42, 210 * k)], True)) * np.exp(-t / 0.12) * 0.35
    return suma(chasquido(r, 900, 6500, 0.007, 0.05, 1.2), golpe_grave(170, 58, 0.22, 0.06) * 0.9, zum,
                soplo(r, 0.42, [(0, 420 * k), (0.18, 3000 * k), (1, 600 * k)], 1.3, 0.18, [(0, 46), (0.42, 24)], 0.6, 0.35) * 2.1)


@fx('giro', g=-17, loop=True)
def _(r, i):
    # vuelo de la gorra: 12 vueltas exactas en el loop
    d = 0.6
    n = muestras(d)
    t = np.arange(n) / SR
    x = circular(lambda z: svf(z, 950 + 350 * np.sin(TAU * 20 * np.arange(z.size) / SR), 2.2, 'banda'), ruido(n, r), 3)
    a = (0.5 + 0.5 * np.cos(TAU * 20 * t)) ** 2
    return x * (0.25 + 0.75 * a) + 0.10 * np.sin(TAU * 220 * t) * a


@fx('catch', n=4, g=-3.5)
def _(r, i):
    k = [1, 1.06, 0.95, 1.12][i]
    palma = golpe_grave(330 * k, 175 * k, 0.09, 0.022, 0.008) * 0.6
    chas = suma(chasquido(r, 1900 * k, 7800, 0.007, 0.06, 2.6), modos(r, 0.05, [(1950 * k, 0.007, 0.5), (3150 * k, 0.005, 0.35)]))
    tono = ajusta(marimba(r, nota('e5'), 0.16, 0.8) * 0.55, muestras(0.16)) + ajusta(campanita(r, nota('e6'), 0.16, 0.42), muestras(0.16))  # la notita que dice "ya la tienes"
    return sala_corta(r, suma(palma, chas, en(0.012, tela(r, 0.09, 0.7)), en(0.006, tono)), 0.16, 0.16)


@fx('catch_perfecto', n=2, g=-2)
def _(r, i):
    base = FX['catch'][1](r, i)
    br = arpegio(r, campanita, ['a5', 'e6', 'a6', 'c#7'] if i == 0 else ['a5', 'e6', 'b6', 'e7'], 0.028, 0.55, 0.42)
    aire = en(0.02, soplo(r, 0.35, [(0, 3000), (0.4, 9000), (1, 11000)], 1.2, 0.2) * 0.35)
    return sala_corta(r, suma(base * 1.1, en(0.018, br), aire), 0.22, 0.5, 0.7)


@fx('bounce_muro', n=3, g=-8)
def _(r, i):
    k = [1, 1.1, 0.9][i]
    return sala_corta(r, suma(golpe_grave(300 * k, 150 * k, 0.07, 0.018, 0.006) * 0.9, chasquido(r, 450, 2100, 0.006, 0.05, 1.3), en(0.012, chasquido(r, 900, 3200, 0.012, 0.06, 0.2))), 0.2, 0.18)


@fx('bounce_metal', n=3, g=-8.5)
def _(r, i):
    k = [1, 1.13, 0.89][i]
    m = modos(r, 0.42, [(612 * k, 0.07, 0.8), (1015 * k, 0.09, 0.8), (1730 * k, 0.06, 0.7), (2480 * k, 0.05, 0.6), (3870 * k, 0.03, 0.4), (5600 * k, 0.018, 0.3)], 0.01)
    return suma(m * 0.55, chasquido(r, 1500, 9000, 0.003, 0.03, 1.1), golpe_grave(220, 120, 0.06, 0.02) * 0.6)


@fx('bounce_madera', n=3, g=-7.5)
def _(r, i):
    k = [1, 1.08, 0.92][i]
    m = modos(r, 0.16, [(385 * k, 0.026, 1.0), (890 * k, 0.018, 0.7), (1540 * k, 0.010, 0.45), (2600 * k, 0.006, 0.25)], 0.015)
    return sala_corta(r, suma(m * 0.8, chasquido(r, 900, 4500, 0.003, 0.03, 0.8)), 0.15, 0.15)


@fx('clank', n=3, g=-4)
def _(r, i):
    k = [1, 1.07, 0.94][i]
    a = modos(r, 0.4, [(1180 * k, 0.05, 0.7), (1890 * k, 0.07, 0.9), (2810 * k, 0.06, 0.8), (4230 * k, 0.04, 0.55), (6120 * k, 0.025, 0.4), (8800 * k, 0.015, 0.25)], 0.012)
    b = en(0.017, modos(r, 0.36, [(1390 * k, 0.05, 0.5), (2230 * k, 0.05, 0.6), (3520 * k, 0.04, 0.4), (5100 * k, 0.02, 0.3)], 0.012))
    chispa = en(0.01, chasquido(r, 5000, 13000, 0.035, 0.2, 0.35))
    return sala_corta(r, suma(a * 0.5, b * 0.45, chasquido(r, 1200, 9000, 0.004, 0.03, 1.4), golpe_grave(260, 110, 0.10, 0.03) * 0.9, chispa), 0.18, 0.3, 0.7)


@fx('deflect', n=2, g=-2.5)
def _(r, i):
    k = [1, 1.08][i]
    pok = modos(r, 0.14, [(560 * k, 0.03, 1.0), (1270 * k, 0.02, 0.6), (2350 * k, 0.012, 0.4)])
    t = eje(0.32)
    zing = seno(puntos(0.32, [(0, 900 * k), (0.32, 2700 * k)], True)) * np.exp(-t / 0.09) * 0.22 * (1 + 0.4 * np.sin(TAU * 38 * t))
    return sala_corta(r, suma(pok * 0.9, chasquido(r, 900, 8000, 0.006, 0.05, 1.5), golpe_grave(240, 85, 0.14, 0.04) * 1.1, en(0.015, zing),
                              en(0.01, soplo(r, 0.3, [(0, 900), (0.5, 4200), (1, 2200)], 1.4, 0.3, 40, 0.6) * 1.2)), 0.18, 0.28, 0.6)


@fx('recall', n=2, g=-9)
def _(r, i):
    # chiflido de "¡vente!": dos sílabas
    k = [0, 1.5][i]
    a = chiflido(r, [(0, 86 + k), (0.05, 93 + k), (0.09, 95 + k)], 0.10, 0.75, 0.10)
    b = chiflido(r, [(0, 88 + k), (0.05, 98 + k), (0.13, 91 + k)], 0.15, 0.8, 0.10)
    return suma(a, en(0.115, b), en(0.02, soplo(r, 0.26, [(0, 2600), (1, 700)], 1.6, 0.75, 30, 0.6) * 0.5), chasquido(r, 2500, 7000, 0.002, 0.012, 0.2))


@fx('dash', n=3, g=-7)
def _(r, i):
    k = [1, 1.1, 0.92][i]
    t = eje(0.07)
    rech = seno(puntos(0.07, [(0, 1500 * k), (0.03, 2150 * k), (0.07, 1750 * k)], True)) * np.exp(-t / 0.018) * 0.13
    return suma(chasquido(r, 300, 2400, 0.012, 0.08, 1.3), golpe_grave(190, 80, 0.09, 0.025) * 0.7, en(0.004, rech), soplo(r, 0.24, [(0, 700 * k), (0.2, 2200 * k), (1, 380 * k)], 1.0, 0.16) * 1.9)


def _paso(r, f1, f2, tau, cuerpo, fc):
    return suma(chasquido(r, f1, f2, tau, tau * 7 + 0.01, 1.0), golpe_grave(fc * 1.7, fc, 0.05, 0.012, 0.006) * cuerpo)


@fx('paso_concreto', n=4, g=-21)
def _(r, i):
    return _paso(r, 700, 3600, 0.007 + 0.001 * i, 0.5, 120 + 8 * i)


@fx('paso_madera', n=4, g=-20)
def _(r, i):
    return suma(_paso(r, 400, 2200, 0.006, 0.6, 140 + 9 * i), modos(r, 0.08, [(310 + 14 * i, 0.016, 0.5), (640 + 20 * i, 0.009, 0.25)]))


@fx('paso_tierra', n=4, g=-20)
def _(r, i):
    x = np.zeros(muestras(0.09))
    for _ in range(14):
        k = muestras(abs(r.normal(0.012, 0.018)))
        m = 90
        if k + m < x.size:
            x[k : k + m] += ruido(m, r) * np.exp(-np.arange(m) / 22) * r.uniform(0.3, 1)
    return suma(chasquido(r, 400, 2500, 0.003, 0.02, 0.6), pbanda(x, 900, 6500, 1), golpe_grave(150, 80, 0.05, 0.012) * 0.4)


@fx('paso_metal', n=3, g=-21)
def _(r, i):
    return suma(_paso(r, 700, 4000, 0.005, 0.4, 130), modos(r, 0.14, [(520 + 30 * i, 0.03, 0.35), (1130 + 50 * i, 0.025, 0.25), (2050, 0.015, 0.15)], 0.01))


@fx('swing', n=3, g=-9)
def _(r, i):
    k = [1, 1.12, 0.9][i]
    return suma(tela(r, 0.03, 0.4), soplo(r, 0.16, [(0, 700 * k), (0.4, 2600 * k), (1, 900 * k)], 1.8, 0.35) * 2)


@fx('hit', n=3, g=-3)
def _(r, i):
    k = [1, 1.08, 0.93][i]
    return sala_corta(r, suma(golpe_grave(290 * k, 82 * k, 0.15, 0.04, 0.012) * 1.1, chasquido(r, 700, 5500, 0.010, 0.08, 1.5), en(0.003, tela(r, 0.08, 0.8))), 0.14, 0.18)


@fx('shove', n=2, g=-5)
def _(r, i):
    k = [1, 1.08][i]
    return suma(golpe_grave(200 * k, 90 * k, 0.16, 0.045) * 1.0, chasquido(r, 300, 2600, 0.018, 0.12, 1.1), tela(r, 0.12, 0.8), en(0.01, soplo(r, 0.28, [(0, 420), (0.25, 1500), (1, 380)], 1.0, 0.2) * 1.5))


@fx('hurt', n=2, g=-8)
def _(r, i):
    return suma(chasquido(r, 500, 3500, 0.012, 0.09, 1.0), golpe_grave(220, 110, 0.1, 0.03) * 0.8)


@fx('ko', n=4, g=0)
def _(r, i):
    k = [1, 1.07, 0.93, 1.14][i]
    puno = suma(chasquido(r, 600, 7500, 0.006, 0.05, 1.9), golpe_grave(360 * k, 70 * k, 0.30, 0.075, 0.018, 2.4) * 1.5)
    sp = en(0.012, salpicadura(r, 0.50, 1.3) * 2.0)
    x = satura(suma(puno, sp, en(0.09, burbujas(r, 0.4, 16, (500, 2400), (0.005, 0.018), 1.2) * 0.4)) * 0.7, 1.9)
    return sala_corta(r, x, 0.16, 0.35, 0.4, 0.12)


@fx('ko_final', n=2, g=2)
def _(r, i):
    # el último KO: golpe de cine, sub que cae, tinta por todos lados
    t = eje(1.7)
    sub = seno(34 + 62 * np.exp(-t / 0.10)) * np.exp(-t / 0.42) * np.minimum(1, t / 0.002)
    sub = satura(sub, 2.6, 0.12) * 1.1
    a = suma(chasquido(r, 400, 9000, 0.010, 0.1, 2.4), golpe_grave(420, 60, 0.4, 0.10, 0.02, 3) * 1.5)
    sp = en(0.01, salpicadura(r, 0.8, 1.5) * 2.0)
    gotas = en(0.25, burbujas(r, 0.9, 34, (500, 2600), (0.005, 0.02), 1.2) * 0.4)
    metal = modos(r, 1.5, [(98, 0.35, 0.5), (147, 0.3, 0.4), (233, 0.25, 0.25), (415, 0.18, 0.15)], 0.01) * 0.6
    x = satura(suma(a, sub, sp, gotas, metal) * 0.62, 2.0)
    return sala_corta(r, x, 0.34, 1.5, 0.45, 0.4)


@fx('fall', n=2, g=-5)
def _(r, i):
    d = 0.78
    k = [1, 1.12][i]
    t = eje(d)
    f = puntos(d, [(0, 1500 * k), (0.06, 1650 * k), (d, 210 * k)], True)
    x = seno(f * (1 + 0.012 * np.sin(TAU * 7 * t))) * 0.5 + 0.12 * seno(f * 2)
    x = x * np.minimum(1, t / 0.004) * (1 - t / d) ** 0.8
    aire = soplo(r, d, [(0, 2600), (1, 300)], 1.4, 0.15) * 0.7
    return suma(x, aire, en(0.80, golpe_grave(110, 48, 0.16, 0.05) * 0.55), en(0.80, chasquido(r, 200, 900, 0.02, 0.12, 0.5)))


@fx('cap_ground', n=3, g=-12)
def _(r, i):
    k = [1, 1.1, 0.92][i]
    return suma(_paso(r, 600, 3500, 0.007, 0.6, 170 * k), en(0.055, _paso(r, 800, 4000, 0.005, 0.3, 190 * k) * 0.45), en(0.095, tela(r, 0.05, 0.25)))


@fx('respawn', n=2, g=-8)
def _(r, i):
    b = burbujas(r, 0.22, 12, (500, 1700), (0.006, 0.016), 0.8, 2.2) * 0.5
    t = eje(0.3)
    pop = seno(puntos(0.3, [(0, 260), (0.1, 760 + 120 * i), (0.3, 620)], True)) * np.exp(-t / 0.07) * np.minimum(1, t / 0.002) * 0.6
    return suma(pop, b, chasquido(r, 1500, 6000, 0.003, 0.02, 0.6), en(0.06, campanita(r, nota('a5') + 12 * i, 0.4, 0.35)))


# ── técnicas ──

def _maquina_coser(r, dur, cad=(26, 40), g=1.0):
    out = np.zeros(muestras(dur + 0.03))
    t0 = 0.0
    while t0 < dur:
        u = t0 / dur
        x = suma(chasquido(r, 1500, 7000, 0.0028, 0.02, 1.0), golpe_grave(420, 230, 0.02, 0.006) * 0.6)
        i = muestras(t0)
        m = min(x.size, out.size - i)
        out[i : i + m] += x[:m] * r.uniform(0.8, 1)
        t0 += 1 / (cad[0] + (cad[1] - cad[0]) * u)
    return out * g


@fx('shield_up', g=-5)
def _(r, i):
    return sala_corta(r, suma(_maquina_coser(r, 0.26, (22, 46), 0.7), en(0.24, golpe_grave(260, 130, 0.1, 0.03) * 0.8), en(0.25, arpegio(r, campanita, ['e5', 'b5', 'e6'], 0.022, 0.6, 0.55))), 0.2, 0.45, 0.6)


@fx('shield_break', n=2, g=-3)
def _(r, i):
    # costura que revienta: rasgón + botones
    d = 0.26
    t = eje(d)
    dien = np.zeros(t.size)
    p = 0.0
    while p < d:
        k = muestras(p)
        m = min(140, t.size - k)
        dien[k : k + m] += ruido(m, r) * np.exp(-np.arange(m) / 40)
        p += r.uniform(0.003, 0.008)
    rasg = svf(dien, puntos(d, [(0, 1500), (d, 4600)], True), 0.9, 'banda') * 2.4
    bot = suma(*[en(0.10 + 0.05 * k + r.uniform(0, 0.02), modos(r, 0.06, [(1700 + 400 * k, 0.008, 0.4), (3300, 0.005, 0.2)])) for k in range(3)])
    t2 = eje(0.35)
    resorte = seno(puntos(0.35, [(0, 520 + 60 * i), (0.35, 190)], True) * (1 + 0.05 * np.sin(TAU * 24 * t2))) * np.exp(-t2 / 0.1) * 0.4
    return sala_corta(r, suma(chasquido(r, 700, 8000, 0.008, 0.05, 1.7), golpe_grave(320, 95, 0.18, 0.05) * 1.1, rasg, bot, resorte), 0.18, 0.3)


@fx('can_spawn', g=-9)
def _(r, i):
    return sala_corta(r, suma(agita(r, 2, 0.12) * 0.8, en(0.22, campanita(r, nota('e6'), 0.35, 0.3))), 0.18, 0.4, 0.6)


@fx('can_take', n=2, g=-5)
def _(r, i):
    return sala_corta(r, suma(agita(r, 3, 0.075) * 0.9, en(0.2, aerosol(r, 0.16) * 0.6), en(0.10, arpegio(r, campanita, ['a5', 'c#6', 'e6'] if i == 0 else ['a5', 'd6', 'f#6'], 0.05, 0.4, 0.4))), 0.14, 0.35, 0.6)


@fx('pow_serigrafia', g=-5)
def _(r, i):
    # tres pasadas de rasero
    xs = []
    for k in range(3):
        xs.append(en(k * 0.105, suma(soplo(r, 0.12, [(0, 900 * 1.12**k), (0.6, 2600 * 1.12**k), (1, 3600 * 1.12**k)], 2.2, 0.55) * 1.6, chasquido(r, 700, 4000, 0.005, 0.03, 0.8),
                                       en(0.085, golpe_grave(260 * 1.12**k, 150, 0.06, 0.018) * 0.9), en(0.085, campanita(r, nota('a5') + [0, 4, 7][k], 0.25, 0.4)))))
    return sala_corta(r, suma(*xs), 0.14, 0.3)


@fx('pow_tatuaje', g=-6)
def _(r, i):
    d = 0.5
    t = eje(d)
    f = puntos(d, [(0, 95), (0.08, 128), (0.4, 134), (d, 90)], True)
    z = satura(pulso(f, ancho=0.3) * 0.5 + 0.4 * sierra(f * 1.01), 2.2)
    z = eq_campana(pbanda(z, 180, 5200, 1), 2300, 6, 1.2) * np.minimum(1, t / 0.006) * np.minimum(1, (d - t) / 0.05) * (0.8 + 0.2 * np.sin(TAU * 31 * t))
    fija = suma(en(0.30, campanita(r, nota('e6'), 0.12, 0.5)), en(0.38, campanita(r, nota('e6'), 0.12, 0.5)), en(0.46, campanita(r, nota('b6'), 0.35, 0.6)))
    return sala_corta(r, suma(z * 0.8, chasquido(r, 1200, 6000, 0.004, 0.03, 0.8), fija * 0.8), 0.12, 0.3)


@fx('pow_tinta', g=-4)
def _(r, i):
    t = eje(0.55)
    glu = seno(puntos(0.55, [(0, 130), (0.07, 300), (0.16, 170), (0.26, 380), (0.40, 200), (0.55, 260)], True)) * np.exp(-t / 0.22) * np.minimum(1, t / 0.003) * 0.8
    return sala_corta(r, suma(glu, salpicadura(r, 0.35) * 0.55, burbujas(r, 0.45, 18, (300, 1100), (0.01, 0.03), 0.9) * 0.45, chasquido(r, 400, 3000, 0.006, 0.04, 0.8)), 0.15, 0.3)


@fx('pow_grafiti', g=-5)
def _(r, i):
    return sala_corta(r, suma(agita(r, 2, 0.085) * 0.8, en(0.17, aerosol(r, 0.34)), en(0.17, soplo(r, 0.34, [(0, 1800), (1, 5200)], 1.2, 0.5) * 0.8), en(0.44, campanita(r, nota('e6'), 0.3, 0.4))), 0.12, 0.3)


@fx('pow_bordado', g=-5)
def _(r, i):
    return sala_corta(r, suma(_maquina_coser(r, 0.34, (30, 30), 0.8), en(0.30, arpegio(r, campanita, ['a5', 'e6', 'a6'], 0.03, 0.55, 0.5)), en(0.31, tela(r, 0.12, 0.6))), 0.16, 0.4, 0.6)


@fx('pow_sticker', g=-4)
def _(r, i):
    d = 0.24
    t = eje(d)
    desp = svf(ruido(t.size, r) * (np.sin(TAU * np.cumsum(puntos(d, [(0, 60), (d, 190)])) / SR) > 0.2), puntos(d, [(0, 1100), (d, 4300)], True), 1.4, 'banda') * 2.0
    desp *= np.minimum(1, t / 0.005) * np.minimum(1, (d - t) / 0.02)
    t2 = eje(0.42)
    boing = seno(puntos(0.42, [(0, 120), (0.09, 330), (0.42, 250)], True) * (1 + 0.10 * np.sin(TAU * 17 * t2) * np.exp(-t2 / 0.16))) * np.exp(-t2 / 0.15) * 0.9
    return sala_corta(r, suma(chasquido(r, 1500, 8000, 0.003, 0.02, 0.8), desp, en(0.22, satura(boing, 1.6)), en(0.23, chasquido(r, 700, 5000, 0.009, 0.07, 1.3))), 0.14, 0.3)


@fx('puddle', n=2, g=-7)
def _(r, i):
    return suma(salpicadura(r, 0.42, 0.9) * 0.9, burbujas(r, 0.4, 14, (320, 1300), (0.008, 0.024), 1.0) * 0.5, golpe_grave(190, 90, 0.12, 0.035) * 0.6)


@fx('tag_wall', g=-6)
def _(r, i):
    # tres trazos de aerosol
    return suma(aerosol(r, 0.17), en(0.19, aerosol(r, 0.12, boquilla=1.12) * 0.85), en(0.33, aerosol(r, 0.24, boquilla=0.92)), en(0.33, golpe_grave(150, 80, 0.14, 0.05) * 0.5))


@fx('paint_ko', n=2, g=-2)
def _(r, i):
    return sala_corta(r, satura(suma(salpicadura(r, 0.7, 1.6) * 1.2, golpe_grave(260, 62, 0.3, 0.08) * 1.1, en(0.12, burbujas(r, 0.6, 30, (420, 2200), (0.006, 0.02), 1.3) * 0.4)) * 0.8, 1.6), 0.18, 0.4)


# ── arenas ──

@fx('drop_warn', g=-6)
def _(r, i):
    out = []
    for k in range(3):
        t = eje(0.27)
        f = puntos(0.27, [(0, 620), (0.13, 930), (0.27, 700)], True)
        x = satura(pulso(f, ancho=0.4) * 0.6 + 0.4 * sierra(f * 1.007), 1.8)
        x = eq_campana(pbanda(x, 380, 4200, 1), 1500, 5, 1.2)
        out.append(en(k * 0.29, x * np.minimum(1, t / 0.004) * np.minimum(1, (0.27 - t) / 0.03)))
    return sala_corta(r, suma(*out), 0.25, 0.6, 0.4, 0.3)


@fx('drop_land', n=2, g=0)
def _(r, i):
    cr = modos(r, 0.5, [(142, 0.06, 1.0), (305, 0.045, 0.8), (560, 0.035, 0.6), (930, 0.025, 0.45), (1720, 0.015, 0.3)], 0.05)
    ast = np.zeros(muestras(0.6))
    for _ in range(26):
        t0 = 0.02 + 0.5 * r.random() ** 2
        x = modos(r, 0.05, [(r.uniform(500, 2600), r.uniform(0.004, 0.012), 1.0)]) + chasquido(r, 1200, 7000, 0.003, 0.05, 0.6)
        k = muestras(t0)
        m = min(x.size, ast.size - k)
        ast[k : k + m] += x[:m] * r.uniform(0.15, 0.6) * (1 - t0)
    x = satura(suma(golpe_grave(230, 42, 0.5, 0.13, 0.03, 2.6) * 1.5, chasquido(r, 250, 7500, 0.018, 0.14, 2.0), cr * 0.8, ast * 0.7) * 0.7, 1.9)
    return sala_corta(r, x, 0.25, 0.6, 0.4)


@fx('laser', g=-7)
def _(r, i):
    d = 0.4
    t = eje(d)
    f = puntos(d, [(0, 2600), (0.05, 900), (d, 260)], True)
    x = satura(sierra(f) * 0.5 + 0.5 * pulso(f * 1.5, ancho=0.3), 1.8)
    x = svf(x, f * 3.2, 1.6) * np.exp(-t / 0.12)
    return suma(x * 0.8, chasquido(r, 2500, 11000, 0.006, 0.05, 1.0), golpe_grave(160, 60, 0.16, 0.05) * 0.6)


@fx('laser_loop', g=-19, loop=True)
def _(r, i):
    d = 0.5
    t = eje(d)
    x = satura(sum(np.sin(TAU * f * t + p) for f, p in ((110, 0), (220, 1), (332, 2), (440, 1.5), (882, 0.4))) * 0.4, 2.2)
    return x * (0.75 + 0.25 * np.sin(TAU * 14 * t)) + 0.15 * circular(lambda z: pa(z, 4000), ruido(t.size, r))


@fx('portal', n=2, g=-5)
def _(r, i):
    d = 0.62
    t = eje(d)
    up = i == 1
    f = puntos(d, [(0, 180), (0.2, 640), (d, 1300)] if up else [(0, 1300), (0.3, 420), (d, 150)], True)
    x = sum(seno(f * k * (1 + 0.02 * np.sin(TAU * (6 + k) * t + k))) / k for k in (1, 1.5, 2.01, 3.02)) * 0.4
    aire = soplo(r, d, [(0, 500), (0.5, 3000), (1, 900)] if up else [(0, 3200), (0.5, 900), (1, 350)], 3.0, 0.4, 16, 0.4) * 1.4
    e = np.minimum(1, t / 0.004) * np.minimum(1, (d - t) / 0.25)
    return sala_corta(r, suma(x * e, aire, chasquido(r, 200, 1800, 0.02, 0.12, 0.9), golpe_grave(130, 52, 0.22, 0.07) * 0.9), 0.35, 0.9, 0.5)


@fx('cafe', n=2, g=-6)
def _(r, i):
    d = 0.7
    t = eje(d)
    chorro = svf(ruido(t.size, r), 700 + 400 * np.sin(TAU * 11 * t) + 900 * t / d, 2.0, 'banda') * np.minimum(1, t / 0.01) * np.exp(-t / 0.35) * 1.3
    return suma(chorro, salpicadura(r, 0.4, 0.6) * 0.7, burbujas(r, 0.6, 26, (380, 1700), (0.006, 0.02), 0.9) * 0.45)


@fx('vapor', n=2, g=-9)
def _(r, i):
    d = 0.75
    t = eje(d)
    n = ruido(t.size, r)
    x = pa(n, 3200, 1) * 0.8 + svf(n, puntos(d, [(0, 2500), (0.2, 6200 + 500 * i), (d, 3800)], True), 3, 'banda')
    return x * np.minimum(1, t / 0.007) * np.exp(-t / 0.28)


@fx('cabra_galope', g=-3)
def _(r, i):
    # galope de tres tiempos que se acerca
    out = []
    t0 = 0.0
    k = 0
    while t0 < 1.25:
        u = t0 / 1.25
        for j, (d, v) in enumerate([(0, 0.7), (0.085, 0.8), (0.165, 1.0)]):
            casco = suma(golpe_grave(210 + 25 * j, 78, 0.10, 0.026) * 1.0, chasquido(r, 400, 3200, 0.006, 0.05, 0.9), modos(r, 0.06, [(640 + 60 * j, 0.010, 0.3)]))
            out.append(en(t0 + d + (0 if k == 0 and j == 0 else r.uniform(0, 0.006)), casco * v * (0.45 + 0.55 * u)))
        t0 += 0.31 - 0.03 * u
        k += 1
    return sala_corta(r, suma(*out), 0.18, 0.4)


def _balido(r, f, dur, asp=0.25, esc=1.0, tr=10.5, vv=((0, 'e'), (0.2, 'a'), (1, 'e'))):
    t = eje(dur)
    fr = puntos(dur, [(0, f * 0.86), (0.05, f * 1.06), (dur * 0.6, f), (dur, f * 0.8)], True) * (1 + 0.05 * np.sin(TAU * tr * t))
    a = np.minimum(1, t / 0.008) * np.minimum(1, (dur - t) / 0.09) * (0.55 + 0.45 * np.sin(TAU * tr * t + 1.2)) ** 0.8
    return voz(r, fr, vv, esc, 0.12, asp, 1.5, np.nan_to_num(a), 8)


@fx('cabra_balido', n=2, g=-4)
def _(r, i):
    x = _balido(r, [300, 255][i], [0.62, 0.8][i])
    return sala_corta(r, suma(satura(pico(x) * 0.9, 1.8), chasquido(r, 700, 3000, 0.004, 0.03, 0.3)), 0.2, 0.5)


@fx('cabra_choque', g=0)
def _(r, i):
    m = modos(r, 0.9, [(118, 0.14, 1.0), (243, 0.16, 0.7), (415, 0.12, 0.55), (760, 0.10, 0.4), (1290, 0.07, 0.35), (2210, 0.05, 0.25)], 0.02)
    return sala_corta(r, satura(suma(golpe_grave(260, 45, 0.45, 0.11, 0.025, 2.6) * 1.4, chasquido(r, 300, 8000, 0.012, 0.1, 2.0), m * 0.7) * 0.7, 1.9), 0.3, 0.8)


@fx('banda_loop', g=-23, loop=True)
def _(r, i):
    d = 0.8
    n = muestras(d)
    t = np.arange(n) / SR
    x = circular(lambda z: pbanda(z, 70, 420, 1), ruido(n, r), 3) * (1 + 0.3 * np.sin(TAU * 5 * t))
    for k in range(8):
        c = suma(chasquido(r, 1200, 4500, 0.004, 0.03, 0.35), golpe_grave(240, 150, 0.03, 0.01) * 0.3)
        a = muestras(k * 0.1)
        x[a : a + c.size] += c[: n - a]
    return x + 0.12 * np.sin(TAU * 100 * t)


@fx('prensa_aviso', g=-10)
def _(r, i):
    x = [en(k * 0.24, satura(pulso(740, 0.1, 0.4), 1.4) * adsr(0.08, 0.003, 0.02, 0.8, 0.02)) for k in range(4)]
    return suma(pbanda(suma(*x), 400, 4000, 1), soplo(r, 0.95, [(0, 500), (1, 1700)], 2.2, 0.9) * 0.6)


@fx('press', n=2, g=-1)
def _(r, i):
    k = [1, 0.94][i]
    m = modos(r, 0.7, [(88 * k, 0.12, 1.0), (176 * k, 0.12, 0.6), (344 * k, 0.09, 0.5), (820 * k, 0.07, 0.35), (1530 * k, 0.05, 0.3), (2760 * k, 0.03, 0.2)], 0.01)
    return sala_corta(r, suma(satura(suma(golpe_grave(200, 46, 0.35, 0.09, 0.02, 2.6) * 1.4, chasquido(r, 350, 7000, 0.010, 0.08, 1.8), m * 0.8) * 0.7, 1.8), en(0.16, FX['vapor'][1](r, 0) * 0.28)), 0.22, 0.6)


@fx('barra', g=-9)
def _(r, i):
    # la barra del estudio/museo que cambia de sentido
    return sala_corta(r, suma(modos(r, 0.4, [(233, 0.08, 0.8), (466, 0.07, 0.5), (1108, 0.04, 0.35)]), soplo(r, 0.5, [(0, 300), (0.5, 900), (1, 300)], 2, 0.4) * 1.2, chasquido(r, 800, 4000, 0.005, 0.03, 0.7)), 0.2, 0.5)


@fx('tele', g=-10)
def _(r, i):
    t = eje(0.34)
    x = seno(puntos(0.34, [(0, 440), (0.34, 880)], True)) * np.minimum(1, t / 0.004) * np.minimum(1, (0.34 - t) / 0.05) * 0.5
    return suma(x + 0.4 * satura(x, 3), chasquido(r, 1500, 5000, 0.003, 0.02, 0.5), en(0.17, campanita(r, nota('a5'), 0.2, 0.3)))


# ── avisos y detalles de la partida ──

@fx('can_gone', g=-14)
def _(r, i):
    return suma(aerosol(r, 0.22) * 0.8, soplo(r, 0.25, [(0, 2400), (1, 500)], 1.4, 0.15) * 1.2)


@fx('combo', g=-6)
def _(r, i):
    return sala_corta(r, suma(arpegio(r, campanita, ['a5', 'c#6', 'e6', 'a6'], 0.045, 0.45, 0.5), aplauso(r, 0.6), en(0.135, marimba(r, nota('a5'), 0.3, 0.8))), 0.18, 0.4, 0.6)


@fx('marcado', g=-7)
def _(r, i):
    t = eje(0.12)
    z = satura(pulso(130, 0.12, 0.3), 2.0) * np.minimum(1, (0.12 - t) / 0.03)
    return suma(pbanda(z, 250, 5000, 1) * 0.7, chasquido(r, 1500, 7000, 0.003, 0.02, 0.9), en(0.06, campanita(r, nota('b6'), 0.14, 0.6)), en(0.14, campanita(r, nota('b6'), 0.25, 0.6)))


@fx('poder_perdido', g=-9)
def _(r, i):
    t = eje(0.4)
    x = seno(puntos(0.4, [(0, 700), (0.4, 170)], True) * (1 + 0.04 * np.sin(TAU * 13 * t))) * np.exp(-t / 0.15) * np.minimum(1, t / 0.002) * 0.7
    return suma(x, chasquido(r, 800, 4000, 0.006, 0.04, 0.8), soplo(r, 0.35, [(0, 3000), (1, 400)], 1.5, 0.1) * 0.8)


@fx('oops', g=-8)
def _(r, i):
    # se sacó solito: resbalón de trombón
    x = trombon(r, nota('d#3'), 0.34, 0.7, 1).mean(0)
    t = eje(0.42)
    y = seno(puntos(0.42, [(0, 330), (0.10, 420), (0.42, 105)], True)) * np.exp(-t / 0.18) * np.minimum(1, t / 0.003) * 0.7
    return suma(y, x[: muestras(0.4)] * np.linspace(1, 0, muestras(0.4)) * 0.3, chasquido(r, 900, 4000, 0.004, 0.03, 0.6))


@fx('puntada', g=-6)
def _(r, i):
    # se va una puntada: hilo que se jala y tijeretazo
    t = eje(0.14)
    hilo = svf(ruido(t.size, r), puntos(0.14, [(0, 1200), (0.14, 5200)], True), 2.5, 'banda') * np.minimum(1, t / 0.004) * 1.4
    return sala_corta(r, suma(chasquido(r, 1200, 7000, 0.003, 0.02, 0.9), hilo, en(0.13, modos(r, 0.12, [(3100, 0.012, 0.7), (4700, 0.010, 0.6), (7300, 0.006, 0.4)]) + chasquido(r, 2500, 11000, 0.004, 0.12, 1.2)),
                              en(0.16, marimba(r, nota('a4'), 0.3, 0.7)), en(0.26, marimba(r, nota('f4'), 0.4, 0.7))), 0.16, 0.35)


@fx('prop_roto', n=2, g=-4)
def _(r, i):
    k = [1, 1.13][i]
    cr = modos(r, 0.22, [(260 * k, 0.03, 1.0), (590 * k, 0.022, 0.7), (1130 * k, 0.014, 0.5), (2150 * k, 0.008, 0.3)], 0.04)
    ast = suma(*[en(0.03 + 0.25 * r.random() ** 1.5, (modos(r, 0.04, [(r.uniform(700, 2800), 0.007, 1.0)]) + chasquido(r, 1500, 7000, 0.003, 0.04, 0.6)) * r.uniform(0.2, 0.6)) for _ in range(12)])
    return sala_corta(r, satura(suma(golpe_grave(240 * k, 80, 0.2, 0.05) * 1.0, chasquido(r, 500, 7000, 0.010, 0.08, 1.8), cr * 0.8, ast * 0.6) * 0.8, 1.6), 0.16, 0.3)


@fx('no_aplica', g=-12)
def _(r, i):
    return suma(modos(r, 0.1, [(210, 0.02, 1.0), (430, 0.012, 0.5)]), en(0.09, modos(r, 0.1, [(180, 0.02, 1.0), (380, 0.012, 0.5)])), chasquido(r, 600, 2800, 0.004, 0.03, 0.6))


@fx('gota', n=3, g=-7)
def _(r, i):
    # recoger tinta: gota + campanita que sube con la cuenta (el motor cambia el tono)
    t = eje(0.12)
    g = seno(puntos(0.12, [(0, 420), (0.05, 1250 + 90 * i), (0.12, 1500)], True)) * np.exp(-t / 0.03) * np.minimum(1, t / 0.0015)
    return suma(g, chasquido(r, 2000, 7000, 0.002, 0.012, 0.4), en(0.045, campanita(r, nota('e6'), 0.35, 0.5)))


@fx('robo', g=-5)
def _(r, i):
    return sala_corta(r, suma(soplo(r, 0.3, [(0, 4200), (0.5, 1500), (1, 600)], 1.6, 0.3) * 1.8, tela(r, 0.1, 1.0), en(0.10, arpegio(r, campanita, ['e6', 'd#6', 'd6', 'c#6'], 0.05, 0.25, 0.45)), chasquido(r, 900, 5000, 0.005, 0.04, 1.0)), 0.14, 0.3)


@fx('impacto', n=3, g=-3)
def _(r, i):
    # el golpe de un ataque avisado llega al piso
    k = [1, 1.1, 0.92][i]
    return sala_corta(r, satura(suma(golpe_grave(260 * k, 62 * k, 0.24, 0.06, 0.02, 2.2) * 1.2, chasquido(r, 350, 5500, 0.014, 0.1, 1.7), en(0.03, tela(r, 0.12, 0.5))) * 0.8, 1.6), 0.2, 0.4)


@fx('chorro_aviso', n=2, g=-10)
def _(r, i):
    d = 0.8
    t = eje(d)
    x = svf(ruido(t.size, r), puntos(d, [(0, 700), (d, 3600 + 400 * i)], True), 3.5, 'banda') * np.interp(t, [0, 0.01, 0.6, d], [0, 0.5, 1, 0]) * 1.3
    return suma(x, burbujas(r, 0.7, 16, (240, 800), (0.01, 0.03), 0.7) * 0.6, chasquido(r, 600, 2500, 0.006, 0.04, 0.6))


@fx('laser_aviso', g=-9)
def _(r, i):
    d = 0.7
    t = eje(d)
    f = puntos(d, [(0, 220), (d, 1320)], True)
    x = satura(sierra(f) * 0.4 + 0.4 * pulso(f * 1.01, ancho=0.3), 1.5)
    x = svf(x, f * 2.5, 2.0) * (0.55 + 0.45 * sg.square(TAU * (9 * t + 9 * t**2))) * np.minimum(1, t / 0.004) * np.minimum(1, (d - t) / 0.05)
    return suma(x * 0.7, chasquido(r, 1500, 6000, 0.003, 0.02, 0.5))


# ── Gorra Dorada y Lata Caliente ──

@fx('gold_take', g=-4)
def _(r, i):
    b = arpegio(r, campanita, ['a5', 'c#6', 'e6', 'a6', 'c#7', 'e7'], 0.042, 0.8, 0.5)
    br = en(0.0, soplo(r, 0.7, [(0, 5000), (0.5, 9500), (1, 12000)], 1.2, 0.25) * 0.4)
    met = suma(*[x.mean(0) for x in (trompeta(r, nota(k), 0.28, 0.8, 1) for k in ('a4', 'c#5', 'e5'))]) * 0.35
    return sala_corta(r, suma(FX['catch'][1](r, 0) * 0.7, b, br, en(0.05, met)), 0.28, 0.9, 0.7)


@fx('gold_lose', g=-6)
def _(r, i):
    b = arpegio(r, campanita, ['e6', 'c6', 'a5', 'e5'], 0.06, 0.45, 0.5)
    return sala_corta(r, suma(FX['clank'][1](r, 1)[: muestras(0.25)] * 0.5, b), 0.2, 0.5)


@fx('gold_tick', n=2, g=-15)
def _(r, i):
    return suma(campanita(r, nota('e6') + 5 * i, 0.22, 0.6, 1.4), chasquido(r, 3000, 9000, 0.002, 0.012, 0.3))


@fx('hot_tick', n=2, g=-9)
def _(r, i):
    return suma(tic(r, 1.0, 1750 + 420 * i), modos(r, 0.07, [(880 * (1 + 0.33 * i), 0.012, 0.6)]), chasquido(r, 3500, 11000, 0.012, 0.06, 0.3))


@fx('hot_pass', n=2, g=-5)
def _(r, i):
    return suma(agita(r, 1) * 0.7, FX['catch'][1](r, i) * 0.8, soplo(r, 0.3, [(0, 700), (0.4, 3400), (1, 1500)], 1.2, 0.25) * 1.2, chasquido(r, 5000, 12000, 0.04, 0.22, 0.4))


@fx('hot_boom', g=2)
def _(r, i):
    d = 1.5
    t = eje(d)
    n = ruido(t.size, r)
    ex = svf(n, 180 + 7500 * np.exp(-t / 0.07), 0.8, 'pb') * (np.exp(-t / 0.12) + 0.4 * np.exp(-t / 0.45)) * 2.0
    esq = suma(*[en(0.12 + 0.8 * r.random() ** 1.5, modos(r, 0.12, [(r.uniform(1400, 5200), 0.02, 0.5), (r.uniform(2500, 7000), 0.012, 0.3)]) * r.uniform(0.15, 0.6)) for _ in range(12)])
    x = satura(suma(chasquido(r, 300, 9000, 0.010, 0.1, 2.4), golpe_grave(190, 34, 0.9, 0.24, 0.05, 2.8) * 1.6, ex, esq * 0.4) * 0.62, 2.2)
    return sala_corta(r, x, 0.3, 1.4, 0.4, 0.3)


# ── ronda ──

@fx('cuenta', g=-5)
def _(r, i):
    return sala_corta(r, suma(marimba(r, nota('a4'), 0.4, 0.9), marimba(r, nota('a5'), 0.3, 0.5), aplauso(r, 0.5), golpe_grave(170, 74, 0.2, 0.06) * 0.8), 0.18, 0.4)


@fx('ya', g=-1)
def _(r, i):
    ya = grito(r, 60, 0.36, ((0, 'i'), (0.16, 'a'), (1, 'a')), 10, 0.9, 0.85).mean(0)
    met = suma(*[trompeta(r, nota(k), 0.42, 1.0, 2).mean(0) for k in ('a4', 'c#5', 'e5', 'a5')]) * 0.5
    return sala_corta(r, suma(met, ya * 1.1, golpe_grave(220, 50, 0.35, 0.1) * 1.1, aplauso(r, 0.8), crash(r, 0.5, 1.0).mean(0) * 0.7), 0.22, 0.7, 0.5)


@fx('sudden', g=-3)
def _(r, i):
    d = 1.35
    t = eje(d)
    f = np.where((t % 0.45) < 0.225, 440.0, 554.4)
    f = pb(np.concatenate([np.full(1000, f[0]), f]), 60, 1)[1000:]
    x = satura(0.5 * sierra(f) + 0.5 * pulso(f * 1.005, ancho=0.3) + 0.4 * sierra(f / 2), 2.5)
    x = eq_campana(pbanda(x, 260, 4300, 1), 1300, 5, 1.0) * np.minimum(1, t / 0.005) * np.minimum(1, (d - t) / 0.12)
    return sala_corta(r, suma(x * 0.75, golpe_grave(150, 42, 0.6, 0.18) * 1.2, chasquido(r, 400, 5000, 0.01, 0.08, 0.8)), 0.3, 1.0)


@fx('round_end', g=-4)
def _(r, i):
    return sala_corta(r, suma(campana(r, 0.9, 540, 0.25), en(0.16, campana(r, 0.9, 540, 0.3)), golpe_grave(190, 70, 0.2, 0.06) * 0.7), 0.3, 0.7)


@fx('wave', g=-5)
def _(r, i):
    return sala_corta(r, suma(trombon(r, nota('a2'), 0.5, 0.95, 2).mean(0), trombon(r, nota('e3'), 0.5, 0.95, 2).mean(0) * 0.8, tambora(r, 60, 1.0), en(0.17, tambora(r, 60, 0.8)), en(0.34, tambora(r, 60, 1.0))), 0.25, 0.8)


@fx('objective', n=1, g=-7)
def _(r, i):
    return sala_corta(r, suma(marimba(r, nota('a5'), 0.3, 0.8), en(0.07, marimba(r, nota('e6'), 0.3, 0.9)), chasquido(r, 2000, 7000, 0.003, 0.02, 0.4)), 0.2, 0.4)


# ── público ──

def _bola(r, dur, gente, m, vv, curva, desfase=0.12, asp=0.1, aire=0.2):
    out = np.zeros(muestras(dur + 0.4))
    for _ in range(gente):
        d = dur * r.uniform(0.75, 1.05)
        t = eje(d)
        f = float(midi_hz(m + r.choice([0, 0, 12, 7, -5]) + r.normal(0, 1.4)))
        fr = f * np.interp(t / d, [p for p, _ in curva], [2 ** (q / 12) for _, q in curva]) * (1 + 0.01 * np.sin(TAU * r.uniform(4, 6.5) * t + r.uniform(0, 6)))
        e = np.minimum(1, t / r.uniform(0.02, 0.08)) * np.minimum(1, (d - t) / (d * 0.4))
        x = voz(r, fr, vv, r.uniform(0.86, 1.2), aire, asp, 1.2, e, 7)
        k = muestras(r.uniform(0, desfase))
        out[k : k + x.size] += x * r.uniform(0.4, 1)
    return out


@fx('crowd_ooh', n=2, g=-8)
def _(r, i):
    x = _bola(r, 0.95, 20, 56 + 2 * i, [(0, 'u'), (0.4, 'o'), (1, 'u')], [(0, -1), (0.25, 2.5), (1, -3)], 0.05)
    jadeo = chasquido(r, 500, 3000, 0.05, 0.3, 1.8)  # el jalón de aire del público
    return sala_corta(r, suma(pa(x, 160), jadeo), 0.35, 1.0, 0.4)


@fx('crowd_cheer', n=2, g=-7)
def _(r, i):
    x = _bola(r, 1.7, 26, 60 + i, [(0, 'e'), (0.3, 'a'), (1, 'e')], [(0, -2), (0.2, 3), (0.7, 2), (1, -2)], 0.22, 0.25, 0.35)
    pal = np.zeros(muestras(2.0))
    for _ in range(70):
        a = aplauso(r, r.uniform(0.2, 0.6), 0.05)
        k = muestras(r.uniform(0.0, 1.55))
        m = min(a.size, pal.size - k)
        pal[k : k + m] += a[:m]
    ch = en(0.3, chiflido(r, [(0, 84), (0.12, 95), (0.25, 93), (0.45, 86)], 0.5, 0.5, 0.1))
    pal[: muestras(0.06)] += ajusta(chasquido(r, 700, 5000, 0.02, 0.06, 2.2), muestras(0.06))  # la primera palma marca la entrada
    return sala_corta(r, suma(pico(x), pico(pal) * 0.45, ch * 0.35) * np.linspace(1, 0.35, muestras(2.1))[: max(x.size, pal.size)][: suma(x, pal, ch).size], 0.3, 1.0, 0.5, 0.3)


@fx('crowd_clap', g=-9)
def _(r, i):
    pal = np.zeros(muestras(1.9))
    for k in range(120):
        a = aplauso(r, r.uniform(0.25, 0.8), 0.04)
        p = muestras(0.0 if k < 3 else 1.6 * r.random() ** 1.2)
        m = min(a.size, pal.size - p)
        pal[p : p + m] += a[:m] * (1 - 0.6 * p / pal.size)
    return sala_corta(r, pal, 0.25, 0.8, 0.5)


# ── enemigos ──

@fx('foe_spawn', n=2, g=-9)
def _(r, i):
    x = crujido(satura(pulso(puntos(0.22, [(0, 140 + 20 * i), (0.22, 420)], True), ancho=0.4), 1.4) * exp_dec(0.22, 0.09), 6, 9000)
    return suma(pb(x, 3500), chasquido(r, 700, 4000, 0.006, 0.05, 0.9), golpe_grave(180, 95, 0.1, 0.03) * 0.8)


@fx('foe_ko', n=4, g=-3)
def _(r, i):
    # caja de cartón / plástico hueco que truena, sin tinta: son copias
    k = [1, 1.12, 0.9, 1.22][i]
    t = eje(0.2)
    pop = seno(puntos(0.2, [(0, 900 * k), (0.035, 260 * k), (0.2, 180 * k)], True)) * np.exp(-t / 0.045) * 1.1
    return sala_corta(r, suma(pop, chasquido(r, 600, 6500, 0.009, 0.08, 1.7), en(0.03, tela(r, 0.12, 0.7)), en(0.05, burbujas(r, 0.18, 6, (700, 2000), (0.004, 0.01)) * 0.4)), 0.16, 0.25)


@fx('foe_lanza', n=2, g=-12)
def _(r, i):
    return suma(chasquido(r, 700, 3500, 0.005, 0.03, 0.8), soplo(r, 0.2, [(0, 500), (0.4, 1300 + 200 * i), (1, 600)], 2.0, 0.3, 26, 0.6) * 1.6)


@fx('dron_loop', g=-22, loop=True)
def _(r, i):
    d = 0.5
    t = eje(d)
    x = sum(satura(np.sin(TAU * f * t + p), 2.0) for f, p in ((148, 0), (152, 1), (296, 2)))
    return x * 0.4 * (0.8 + 0.2 * np.sin(TAU * 22 * t)) + 0.25 * circular(lambda z: pbanda(z, 1500, 5000), ruido(t.size, r)) * (0.6 + 0.4 * np.sin(TAU * 30 * t))


# ── INTERFAZ ──────────────────────────────────────────────────

@fx('ui_move', 'ui', n=3, g=-16)
def _(r, i):
    k = [1, 1.06, 0.95][i]
    return suma(modos(r, 0.05, [(1250 * k, 0.007, 0.7), (2600 * k, 0.004, 0.35)]), chasquido(r, 1800, 6500, 0.002, 0.015, 0.7))


@fx('ui_accept', 'ui', g=-9)
def _(r, i):
    return sala_corta(r, suma(golpe_grave(260, 140, 0.07, 0.02) * 0.8, chasquido(r, 900, 6000, 0.005, 0.04, 1.0), marimba(r, nota('c5'), 0.3, 0.6), en(0.055, marimba(r, nota('g5'), 0.35, 0.8)), en(0.055, campanita(r, nota('g6'), 0.3, 0.2))), 0.14, 0.3, 0.5)


@fx('ui_back', 'ui', g=-11)
def _(r, i):
    return sala_corta(r, suma(chasquido(r, 700, 4000, 0.004, 0.03, 0.8), marimba(r, nota('g4'), 0.25, 0.7), en(0.05, marimba(r, nota('c4'), 0.3, 0.8))), 0.1, 0.2)


@fx('ui_tab', 'ui', n=2, g=-12)
def _(r, i):
    return suma(soplo(r, 0.13, [(0, 1500), (0.5, 4200 + 600 * i), (1, 2600)], 1.6, 0.3) * 1.1, chasquido(r, 1500, 7000, 0.003, 0.02, 0.9), en(0.02, marimba(r, nota('eb5') + 2 * i, 0.2, 0.45)))


@fx('ui_on', 'ui', g=-11)
def _(r, i):
    return suma(chasquido(r, 1500, 8000, 0.002, 0.015, 0.9), modos(r, 0.05, [(900, 0.008, 0.6)]), en(0.035, campanita(r, nota('g5'), 0.2, 0.55)))


@fx('ui_off', 'ui', g=-12)
def _(r, i):
    return suma(chasquido(r, 1200, 6000, 0.002, 0.015, 0.9), modos(r, 0.05, [(620, 0.010, 0.7)]), en(0.035, campanita(r, nota('c5'), 0.18, 0.45)))


@fx('ui_error', 'ui', g=-9)
def _(r, i):
    a = lambda m: satura(pulso(float(midi_hz(m)), 0.11, 0.4) * adsr(0.09, 0.003, 0.03, 0.7, 0.02), 1.5)
    return suma(pb(a(nota('eb4')), 2200), en(0.12, pb(a(nota('d4')), 2000)), golpe_grave(150, 90, 0.1, 0.03) * 0.7, en(0.12, golpe_grave(140, 80, 0.1, 0.03) * 0.7))


@fx('ui_coins', 'ui', n=2, g=-10)
def _(r, i):
    out = []
    for k in range(3 + i):
        f = r.uniform(0.96, 1.06) * 1.05**k
        out.append(en(k * 0.055 + r.uniform(0, 0.008) * (k > 0), modos(r, 0.28, [(2140 * f, 0.05, 0.6), (3370 * f, 0.045, 0.6), (5230 * f, 0.03, 0.4), (7900 * f, 0.015, 0.25)]) + chasquido(r, 3000, 10000, 0.0015, 0.28, 0.5)))
    return suma(*out)


@fx('ui_buy', 'ui', g=-6)
def _(r, i):
    # caja registradora de tianguis: monedas, cajón y acorde
    return sala_corta(r, suma(FX['ui_coins'][1](r, 1) * 0.6, en(0.02, golpe_grave(240, 110, 0.1, 0.03)), en(0.16, arpegio(r, campanita, ['c6', 'eb6', 'g6', 'c7'], 0.04, 0.6, 0.5)), en(0.16, marimba(r, nota('c5'), 0.4, 0.8)), en(0.30, chasquido(r, 500, 3500, 0.01, 0.07, 0.7))), 0.2, 0.5, 0.6)


@fx('ui_equip', 'ui', g=-7)
def _(r, i):
    # tela + broche de la gorra
    return sala_corta(r, suma(tela(r, 0.12, 1.0), en(0.09, chasquido(r, 1800, 9000, 0.002, 0.02, 1.4)), en(0.09, modos(r, 0.05, [(2350, 0.006, 0.6), (1100, 0.008, 0.6)])), en(0.10, golpe_grave(230, 130, 0.07, 0.02) * 0.8), en(0.12, campanita(r, nota('c6'), 0.35, 0.35))), 0.12, 0.25)


@fx('ui_unlock', 'ui', g=-4)
def _(r, i):
    a = arpegio(r, campanita, ['g5', 'c6', 'eb6', 'g6', 'c7'], 0.065, 0.9, 0.5)
    b = suma(*[trompeta(r, nota(k), 0.55, 0.85, 2).mean(0) for k in ('c5', 'eb5', 'g5')]) * 0.4
    return sala_corta(r, suma(agita(r, 2, 0.09) * 0.5, en(0.12, aerosol(r, 0.18) * 0.35), en(0.05, a), en(0.30, b), en(0.30, golpe_grave(200, 65, 0.3, 0.08) * 0.8), en(0.3, soplo(r, 0.8, [(0, 6000), (1, 11000)], 1.0, 0.1) * 0.3)), 0.25, 0.9, 0.6)


@fx('stamp', 'ui', n=2, g=-2)
def _(r, i):
    # el sello: madera + goma + papel + mesa
    return sala_corta(r, suma(golpe_grave(300, 78, 0.2, 0.05, 0.012, 2.4) * 1.3, chasquido(r, 500, 6000, 0.007, 0.05, 1.6), modos(r, 0.12, [(330 + 12 * i, 0.02, 0.6), (780, 0.012, 0.35)]), en(0.10, tela(r, 0.06, 0.3)), en(0.012, chasquido(r, 2500, 9000, 0.02, 0.09, 0.25))), 0.2, 0.35)


@fx('page', 'ui', n=3, g=-9)
def _(r, i):
    d = 0.32
    t = eje(d)
    e = (0.5 + 0.5 * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.7) * np.minimum(1, t / 0.004) * np.minimum(1, (d - t) / 0.08) * (1 + 0.9 * pb(r.standard_normal(t.size), 40, 1) * 12)
    x = svf(ruido(t.size, r), puntos(d, [(0, 1500), (0.12, 3800 + 400 * i), (d, 2000)], True), 1.0, 'banda') * e
    return suma(x * 1.6, chasquido(r, 1500, 6000, 0.004, 0.03, 0.8), en(d - 0.05, chasquido(r, 700, 4500, 0.008, 0.06, 0.9)))


@fx('ui_type', 'ui', n=3, g=-22)
def _(r, i):
    return suma(chasquido(r, 1500, 7000, 0.0018, 0.012, 1.0), modos(r, 0.02, [(1500 + 160 * i, 0.003, 0.5)]))


@fx('spray', 'ui', n=2, g=-9)
def _(r, i):
    return suma(aerosol(r, 0.34 + 0.12 * i), golpe_grave(160, 100, 0.05, 0.02) * 0.2)


@fx('shake', 'ui', n=2, g=-9)
def _(r, i):
    return sala_corta(r, agita(r, 4, 0.10 + 0.01 * i), 0.12, 0.25)


@fx('whistle', 'ui', g=-10)
def _(r, i):
    # chiflido de barrio, dos notas (saludo): adorno de menú y emotes
    return sala_corta(r, suma(chiflido(r, [(0, 80), (0.08, 91), (0.20, 92)], 0.22, 0.8), en(0.27, chiflido(r, [(0, 92), (0.10, 90), (0.34, 79)], 0.36, 0.8)), chasquido(r, 2500, 6000, 0.002, 0.01, 0.2)), 0.2, 0.5)


# ── JEFES ─────────────────────────────────────────────────────

def _rugido(r, f, dur, esc=0.75, asp=0.6, sub=0.4, vv=((0, 'o'), (0.35, 'a'), (1, 'o')), curva=((0, 0.7), (0.15, 1.25), (0.6, 1.0), (1, 0.65))):
    t = eje(dur)
    fr = f * np.interp(t / dur, [c for c, _ in curva], [v for _, v in curva])
    e = np.minimum(1, t / 0.012) * np.minimum(1, (dur - t) / (dur * 0.35)) * (1 + 0.25 * np.sin(TAU * 23 * t))
    x = voz(r, fr, vv, esc, 0.35, asp, 1.6, e, 6, sub)
    y = voz(r, fr * 0.5, vv, esc * 0.85, 0.2, asp, 1.2, e, 6, sub)
    return satura(pico(x + 0.7 * y) * 0.9, 2.6)


@fx('borrabardas_ruge', 'jefes', g=-2)
def _(r, i):
    # rodillo que rechina + pintura espesa
    d = 1.25
    t = eje(d)
    rech = seno(puntos(d, [(0, 620), (0.3, 980), (0.7, 760), (d, 540)], True) * (1 + 0.03 * np.sin(TAU * 27 * t))) * 0.25 * np.exp(-((t - 0.45) / 0.35) ** 2)
    rodar = pbanda(ruido(t.size, r), 90, 700, 1) * (0.6 + 0.4 * np.sin(TAU * 11 * t)) * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.4) * 1.3
    return sala_corta(r, suma(_rugido(r, 78, d, 0.72) * 0.9, satura(rech, 3) * 0.5, rodar, en(0.1, burbujas(r, 0.9, 20, (180, 600), (0.015, 0.04), 1.0) * 0.4), golpe_grave(160, 48, 0.3, 0.08)), 0.3, 1.1)


@fx('borrabardas_golpe', 'jefes', n=2, g=0)
def _(r, i):
    return sala_corta(r, satura(suma(golpe_grave(210, 44, 0.45, 0.12, 0.03, 2.6) * 1.4, chasquido(r, 250, 4500, 0.02, 0.15, 1.6), salpicadura(r, 0.6, 2.0) * 0.8) * 0.75, 1.7), 0.25, 0.7)


@fx('zumbona_ruge', 'jefes', g=-3)
def _(r, i):
    d = 1.15
    t = eje(d)
    f = puntos(d, [(0, 60), (0.12, 118), (0.4, 104), (0.55, 150), (0.8, 124), (d, 58)], True)
    x = satura(pulso(f, ancho=0.28) + 0.7 * sierra(f * 1.013) + 0.4 * pulso(f * 2.02, ancho=0.4), 2.8)
    x = eq_campana(eq_campana(pbanda(x, 90, 5500, 1), 900, 5, 1.2), 2500, 5, 1.6)
    e = np.minimum(1, t / 0.01) * np.minimum(1, (d - t) / 0.25) * (0.7 + 0.3 * sg.square(TAU * 37 * t))
    patas = suma(*[en(0.05 + k * 0.055 + r.uniform(0, 0.01), modos(r, 0.05, [(2300 + 300 * (k % 3), 0.006, 0.6), (4100, 0.004, 0.4)])) for k in range(14)])
    return sala_corta(r, suma(x * e * 0.8, patas * 0.4, golpe_grave(150, 55, 0.25, 0.07) * 0.9), 0.22, 0.7)


@fx('zumbona_pica', 'jefes', n=2, g=-3)
def _(r, i):
    d = 0.3
    t = eje(d)
    z = satura(pulso(puntos(d, [(0, 190 + 20 * i), (d, 120)], True), ancho=0.25), 2.5) * np.exp(-t / 0.09)
    return sala_corta(r, suma(pbanda(z, 200, 6000, 1) * 0.8, chasquido(r, 1500, 9000, 0.005, 0.04, 1.6), golpe_grave(260, 80, 0.14, 0.04) * 1.1, modos(r, 0.2, [(2900, 0.03, 0.4), (4700, 0.02, 0.3)])), 0.15, 0.3)


@fx('calaca_ruge', 'jefes', g=-3)
def _(r, i):
    # carcajada hueca + huesos
    out = []
    for k in range(5):
        d = 0.15
        t = eje(d)
        f = 170 * (1 - 0.05 * k) * (1 + 0.25 * np.exp(-t / 0.03))
        x = voz(r, f, [(0, 'x'), (0.3, 'a'), (1, 'o')], 0.9, 0.35, 0.45, 1.5, np.minimum(1, t / 0.006) * np.exp(-t / 0.07), 6, 0.3)
        out.append(en(k * 0.17, pico(x) * (1 - 0.08 * k)))
    hue = [en(0.04 + k * 0.05 + r.uniform(0, 0.02), modos(r, 0.08, [(r.uniform(900, 1700), 0.012, 0.8), (r.uniform(2400, 3600), 0.007, 0.4)])) for k in range(18)]
    return sala_corta(r, suma(satura(suma(*out), 2.0), suma(*hue) * 0.4, golpe_grave(140, 52, 0.25, 0.08) * 0.8), 0.4, 1.3)


@fx('calaca_pega', 'jefes', n=2, g=-3)
def _(r, i):
    return sala_corta(r, suma(FX['pow_sticker'][1](r, 0)[: muestras(0.24)] * 0.9, en(0.2, chasquido(r, 500, 6000, 0.012, 0.09, 1.8)), en(0.2, golpe_grave(260 + 30 * i, 80, 0.2, 0.05) * 1.2)), 0.2, 0.4)


@fx('espresso_ruge', 'jefes', g=-2)
def _(r, i):
    # presión que sube, silbato y soltada
    d = 1.4
    t = eje(d)
    pres = svf(ruido(t.size, r), puntos(d, [(0, 500), (0.7, 5200), (0.85, 7000), (d, 2500)], True), 1.6, 'banda') * np.interp(t, [0, 0.02, 0.7, 0.8, d], [0, 0.35, 0.9, 1.4, 0]) * 1.4
    silb = seno(puntos(d, [(0, 900), (0.7, 2300), (0.8, 2550), (d, 1500)], True) * (1 + 0.012 * np.sin(TAU * 16 * t))) * np.interp(t, [0, 0.35, 0.7, 0.95, d], [0, 0.0, 0.35, 0.25, 0])
    hierv = burbujas(r, 0.9, 40, (160, 700), (0.012, 0.035), 0.8) * 0.5
    return sala_corta(r, suma(pres, silb, hierv, _rugido(r, 92, 1.1, 0.8, 0.5) * 0.6, golpe_grave(150, 50, 0.3, 0.08) * 0.9), 0.25, 0.8)


@fx('espresso_tiro', 'jefes', n=2, g=-3)
def _(r, i):
    return sala_corta(r, suma(golpe_grave(330 + 30 * i, 90, 0.2, 0.05, 0.02) * 1.3, chasquido(r, 500, 7000, 0.01, 0.08, 1.5), FX['vapor'][1](r, i)[: muestras(0.4)] * 0.45, en(0.05, salpicadura(r, 0.3, 0.7) * 0.5)), 0.18, 0.4)


@fx('cabra_ruge', 'jefes', g=-2)
def _(r, i):
    d = 1.2
    x = _balido(r, 168, d, 0.5, 0.86, 8.5)
    y = _balido(r, 84, d, 0.7, 0.72, 8.5)
    buf = en(0.0, chasquido(r, 250, 2600, 0.05, 0.3, 1.0))
    return sala_corta(r, suma(satura(pico(x) + 0.7 * pico(y), 2.4), buf, golpe_grave(160, 50, 0.3, 0.08)), 0.3, 1.0)


@fx('copiadora_ruge', 'jefes', g=-3)
def _(r, i):
    # escáner que va y viene + cabezal + motor
    d = 1.3
    t = eje(d)
    f = puntos(d, [(0, 220), (0.45, 740), (0.6, 700), (1.05, 260), (d, 200)], True)
    mot = satura(pulso(f, ancho=0.3) * 0.5 + 0.5 * sierra(f * 0.5), 2.0)
    mot = crujido(eq_campana(pbanda(mot, 150, 4500, 1), 1700, 5, 1.3), 7, 13000) * np.minimum(1, t / 0.01) * np.minimum(1, (d - t) / 0.2)
    cab = suma(*[en(0.08 * k, suma(chasquido(r, 900, 5000, 0.006, 0.05, 0.9), modos(r, 0.05, [(520 if k % 2 else 660, 0.012, 0.8)]))) for k in range(14)])
    return sala_corta(r, suma(mot * 0.6, cab * 0.6, golpe_grave(150, 46, 0.35, 0.1) * 1.1, _rugido(r, 66, 1.1, 0.7, 0.7) * 0.45), 0.25, 0.8)


@fx('copiadora_imprime', 'jefes', n=2, g=-5)
def _(r, i):
    x = [en(k * 0.07, suma(soplo(r, 0.065, [(0, 1400), (0.5, 3000), (1, 1800)], 2.0, 0.5) * 1.6, modos(r, 0.03, [(880 if (k + i) % 2 else 1175, 0.008, 0.6)]), chasquido(r, 900, 4000, 0.003, 0.02, 0.7))) for k in range(6)]
    return sala_corta(r, suma(*x, en(0.42, golpe_grave(240, 110, 0.12, 0.035)), en(0.42, chasquido(r, 700, 5000, 0.008, 0.05, 1.2))), 0.12, 0.3)


@fx('generico_ruge', 'jefes', g=-2)
def _(r, i):
    # carcajada de megáfono
    out = []
    for k in range(4):
        d = 0.2
        t = eje(d)
        f = 98 * [1.15, 1.05, 1.0, 0.85][k] * (1 + 0.2 * np.exp(-t / 0.04))
        x = voz(r, f, [(0, 'x'), (0.25, 'a'), (1, 'a')], 0.8, 0.25, 0.35, 1.5, np.minimum(1, t / 0.006) * np.exp(-t / 0.12), 7, 0.2)
        out.append(en(k * 0.235, pico(x)))
    x = suma(*out)
    meg = satura(eq_campana(pbanda(x, 420, 3400, 2), 1500, 6, 1.2), 3.0)
    return sala_corta(r, suma(x * 0.7, meg * 0.7, golpe_grave(140, 44, 0.35, 0.1), en(0.02, modos(r, 0.5, [(1950, 0.12, 0.12)]))), 0.35, 1.1)


@fx('generico_golpe', 'jefes', n=2, g=0)
def _(r, i):
    # sello gigante: ¡PUM! GENERIK
    return sala_corta(r, satura(suma(FX['stamp'][1](r, i) * 1.0, golpe_grave(190, 40, 0.5, 0.14, 0.03, 2.8) * 1.5, chasquido(r, 250, 6000, 0.015, 0.12, 1.4), modos(r, 0.5, [(131, 0.1, 0.8), (262, 0.08, 0.4), (611, 0.05, 0.3)])) * 0.7, 1.8), 0.28, 0.8)


@fx('boss_hit', 'jefes', n=3, g=-1)
def _(r, i):
    k = [1, 1.07, 0.93][i]
    m = modos(r, 0.4, [(196 * k, 0.09, 0.8), (392 * k, 0.07, 0.5), (880 * k, 0.05, 0.4), (1710 * k, 0.03, 0.3)], 0.01)
    return sala_corta(r, satura(suma(golpe_grave(320 * k, 58, 0.35, 0.09, 0.018, 2.6) * 1.4, chasquido(r, 500, 8000, 0.009, 0.07, 2.0), m * 0.6, en(0.01, salpicadura(r, 0.3, 0.8) * 0.5)) * 0.75, 1.8), 0.2, 0.45)


@fx('boss_block', 'jefes', n=2, g=-6)
def _(r, i):
    return sala_corta(r, suma(FX['bounce_metal'][1](r, i) * 0.9, golpe_grave(160, 80, 0.12, 0.035) * 0.8), 0.2, 0.35)


@fx('boss_stun', 'jefes', g=-5)
def _(r, i):
    # pajaritos: campanitas que dan vueltas
    d = 1.1
    t = eje(d)
    giro_ = suma(*[en(0.06 + k * 0.12, campanita(r, nota(n), 0.3, 0.45)) for k, n in enumerate(['e6', 'a6', 'f#6', 'b6', 'e6', 'a6', 'f#6', 'b6'])])
    bo = seno(puntos(d, [(0, 420), (d, 200)], True) * (1 + 0.12 * np.sin(TAU * 6 * t))) * np.exp(-t / 0.4) * 0.35 * np.minimum(1, t / 0.004)
    return sala_corta(r, suma(FX['hit'][1](r, 0) * 0.9, giro_ * np.linspace(1, 0.3, giro_.size), bo), 0.25, 0.6, 0.6)


@fx('boss_phase', 'jefes', g=0)
def _(r, i):
    # truena de una vez y luego respira hacia adentro: viene la siguiente fase
    imp = suma(golpe_grave(200, 38, 0.8, 0.22, 0.04, 2.8) * 1.4, chasquido(r, 300, 8000, 0.014, 0.12, 1.8), suma(*[trombon(r, nota(k), 0.6, 1.0, 2).mean(0) for k in ('e2', 'b2', 'f3')]) * 0.7)
    s_ = subida(r, 0.75, 300, 7000, 0.7).mean(0)
    return sala_corta(r, suma(imp, en(0.45, s_ * 0.5), en(1.2, chasquido(r, 400, 5000, 0.01, 0.08, 0.8))), 0.3, 1.0)


@fx('boss_ko', 'jefes', g=2)
def _(r, i):
    expl = suma(*[en(t0, FX['hot_boom'][1](r, 0)[: muestras(0.9)] * v) for t0, v in ((0, 0.6), (0.28, 0.6), (0.52, 0.7), (0.85, 1.2))])
    tinta_ = en(0.85, salpicadura(r, 1.1, 1.8) * 1.0)
    return sala_corta(r, satura(suma(expl, tinta_, en(0.85, golpe_grave(170, 32, 1.2, 0.35, 0.05, 2.8) * 1.2)) * 0.7, 1.6), 0.3, 1.6, 0.45, 0.4)


# ── empaque ───────────────────────────────────────────────────

ARCHIVOS = {'juego': ('fx_juego', 56, 44100), 'ui': ('fx_ui', 64, 44100), 'jefes': ('fx_jefes', 56, 44100), 'voces': ('voces', 40, 32000)}


def en_celular(x):
    """Cuánto volumen pierde un sonido en una bocina que no da graves (dB)."""
    return lufs_momento(x) - lufs_momento(pa(x, 350, 4))


def para_celular(x, tope=4.0):
    """Si el golpe vive solo en los graves, le agrega armónicos hasta que se entienda en un celular."""
    if en_celular(x) <= tope:
        return x
    y = pico(pbanda(x, 55, 320, 1))
    arm = pbanda(satura(y * 1.6, 3.5, 0.25), 330, 2400, 1)
    arm = arm * np.max(np.abs(x))
    for k in np.arange(0.15, 2.6, 0.15):
        z = x + k * arm
        if en_celular(z) <= tope:
            break
    return z


def termina(x, op, loud=-13.0):
    """Quita aire inicial, DC y normaliza por sonoridad momentánea con techo de pico."""
    x = np.asarray(x, dtype=float)
    if x.ndim == 2:
        x = x.mean(0)
    if op.get('loop'):
        x = circular(lambda z: pa(z, 35), x, 3)
    else:
        x = pa(x, 28, 2)
        a = np.abs(x)
        umb = a.max() * db(op.get('corte', -34))
        i0 = max(0, int(np.argmax(a > umb)) - muestras(0.001))
        x = x[i0:]
        # recorta la cola inaudible
        e = np.convolve(np.abs(x), np.ones(400) / 400, 'same')
        j = np.nonzero(e > e.max() * db(-46))[0]
        x = x[: min(x.size, j[-1] + muestras(0.03))]
        x = orillas(x, 0.0004, min(0.03, x.size / SR * 0.25))
        x = para_celular(x)
    l = lufs_momento(x)
    x = x * db(loud - l)
    p = np.max(np.abs(sg.resample_poly(x, 4, 1)))
    techo = db(-1.5)
    if p > techo:
        # primero se recorta suave un poco (pega más), luego se baja
        x = recorta_suave(x, max(techo, p * db(-4)), 0.75)
        p = np.max(np.abs(sg.resample_poly(x, 4, 1)))
        if p > techo:
            x = x * techo / p
    return x


def lufs_momento(x):
    """Sonoridad de la ventana de 100 ms más fuerte (los efectos son más cortos que un bloque de 400)."""
    from dsp import _k
    y = _k(estereo(ajusta(x, max(x.shape[-1], muestras(0.1)))))
    m = muestras(0.1)
    c = np.concatenate([[0], np.cumsum((y**2).sum(axis=0) / 2)])
    return -0.691 + 10 * np.log10(np.max(c[m:] - c[:-m]) / m * 2 + 1e-12)


def clic_ref():
    n = muestras(0.0012)
    return np.hanning(n) * 0.9


def arma_sprite(items):
    """items = [(nombre, i, x, gain, op)…] -> audio, entradas del manifiesto"""
    c = clic_ref()
    partes = [np.zeros(muestras(CLIC) - c.size // 2), c, np.zeros(muestras(0.12))]
    pos = sum(p.size for p in partes)
    man = {}
    for nom, i, x, g, op in items:
        e = man.setdefault(nom, {'name': nom, 'v': [], 'gain': round(float(db(g)), 3)})
        if op.get('loop'):
            m = muestras(0.06)
            y = np.concatenate([x[-m:], x, x[:m]])
            y = orillas(y, 0.002, 0.002)
            e['v'].append([round((pos + m) / SR, 5), round(x.size / SR, 5)])
            e['loop'] = 1
        else:
            y = x
            e['v'].append([round(pos / SR, 5), round(x.size / SR, 5)])
        for k in ('cap', 'pri', 'minGap'):
            if k in op:
                e[k] = op[k]
        partes += [y, np.zeros(muestras(HUECO))]
        pos += y.size + muestras(HUECO)
    return np.concatenate(partes), list(man.values())


def semilla(nombre, i):
    return np.random.default_rng([hash_estable(nombre), i])


def genera(grupo):
    items = []
    for nom, (gr, f, n, g, op) in FX.items():
        if gr != grupo:
            continue
        for i in range(n):
            items.append((nom, i, termina(f(semilla(nom, i), i), op), g, op))
    return items


def empaca(grupo, items):
    base, kbps, sr = ARCHIVOS[grupo]
    x, man = arma_sprite(items)
    ruta = os.path.join(SALIDA, base + '.mp3')
    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, 'a.wav')
        guarda_wav(w, x)
        codifica_mp3(w, ruta, kbps, sr, mono=True)
    print(f'{base:9s} {len(man):3d} sonidos, {sum(len(m["v"]) for m in man):3d} variantes, {x.size / SR:6.1f} s, {os.path.getsize(ruta) / 1024:5.0f} KB', flush=True)
    return dict(name=base, file=base + '.mp3', type='sprite', click=CLIC, sounds=man)


def main():
    from voces import genera_voces, QUIEN
    os.makedirs(SALIDA, exist_ok=True)
    sprites = {}
    solo = [a for a in sys.argv[1:] if a in ARCHIVOS] or list(ARCHIVOS)
    for g in solo:
        it = genera(g) if g != 'voces' else genera_voces()
        sprites[ARCHIVOS[g][0]] = empaca(g, it)
        if g == 'voces':
            sprites['voces']['quien'] = {c: q['vel'] for c, q in QUIEN.items()}  # sílabas por segundo
        if '--hoja' in sys.argv:
            import verificar
            verificar.hoja([(f'{n}{i}', x) for n, i, x, *_ in it], os.path.join(sys.argv[sys.argv.index('--hoja') + 1], f'fx_{g}.png'))
    actualiza_manifiesto('sprites', sprites, ['fx_ui', 'fx_juego', 'fx_jefes', 'voces'])


if __name__ == '__main__':
    main()
