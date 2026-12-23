"""
GORRAZO · voces de juguete: los 12 de la crew + narrador, con sílabas sueltas (no son palabras) + risa, dolor y porra.
Todo por síntesis de formantes. La "talla" de la boca, el tono y la aspereza cambian con cada quien.
"""
import numpy as np
from secuencia import *  # noqa: F401,F403

# f0 = tono base (Hz), esc = talla de la boca, vel = sílabas por segundo, sube = entonación
QUIEN = {
    'lienzo':   dict(f0=295, esc=1.20, aire=0.14, asp=0.0, vel=11.5, color='suave', cs='p l m t n b k y'),
    'osote':    dict(f0=118, esc=0.86, aire=0.10, asp=0.10, vel=8.5, color='pecho', cs='b m d g b n r m'),
    'michi':    dict(f0=245, esc=1.10, aire=0.10, asp=0.05, vel=10.5, color='nasal', cs='m n r ñ m r y n'),
    'gotita':   dict(f0=430, esc=1.36, aire=0.06, asp=0.0, vel=13.5, color='burbuja', cs='b p l b d p l g'),
    'seri':     dict(f0=350, esc=1.26, aire=0.10, asp=0.0, vel=14.0, color='claro', cs='t ch p k s t p ch'),
    'zurci':    dict(f0=172, esc=1.02, aire=0.12, asp=0.0, vel=9.5, color='trapo', cs='s d f m z b s n'),
    'pegote':   dict(f0=190, esc=0.97, aire=0.16, asp=0.40, vel=12.0, color='rasposo', cs='r k g ch t r k p'),
    'axo':      dict(f0=385, esc=1.30, aire=0.18, asp=0.0, vel=10.0, color='gargara', cs='l m n b y l m d'),
    'cabrito':  dict(f0=262, esc=1.08, aire=0.10, asp=0.18, vel=9.5, color='balido', cs='b m g b m r b m'),
    'calaca':   dict(f0=325, esc=1.04, aire=0.20, asp=0.05, vel=12.5, color='hueco', cs='k t ch k t k ch t'),
    'espiral':  dict(f0=215, esc=1.14, aire=0.05, asp=0.0, vel=11.0, color='anillo', cs='z l g y z r l d'),
    'generico': dict(f0=100, esc=0.84, aire=0.08, asp=0.12, vel=8.0, color='megafono', cs='g k t b d r p k'),
    'narrador': dict(f0=138, esc=0.95, aire=0.12, asp=0.04, vel=9.5, color='radio', cs='t d m p l n b k'),
}
VOC = 'a e o i a u e o'.split()
LOCUS = {'labial': ('u', 0.8), 'dental': ('e', 1.0), 'velar': ('i', 0.95)}


def _ruidito(r, f1, f2, dur, tau=None, ataque=0.002):
    t = eje(dur)
    e = np.minimum(1, t / ataque) * (np.exp(-t / tau) if tau else np.minimum(1, (dur - t) / 0.01))
    return pbanda(ruido(t.size, r), f1, f2, 1) * e


def tinte(r, x, color, f0):
    t = np.arange(x.size) / SR
    if color == 'anillo':
        x = 0.45 * x + 0.75 * x * np.sin(TAU * (f0 * 0.5) * t)
        k = muestras(0.0042)
        x = x + 0.5 * np.concatenate([np.zeros(k), x[:-k]])
    elif color == 'burbuja':
        g = 1 + 0.45 * np.sin(TAU * 34 * t)
        x = x * g + 0.10 * seno(f0 * (1.6 + 0.8 * np.sin(TAU * 17 * t))) * np.abs(pb(np.abs(x), 60, 1)) * 5
    elif color == 'gargara':
        x = x * (1 + 0.35 * np.sin(TAU * 21 * t)) + 0.4 * pbanda(ruido(x.size, r), 3500, 9000, 1) * pb(np.abs(x), 60, 1)
    elif color == 'megafono':
        x = 0.35 * x + 0.8 * satura(eq_campana(pbanda(x, 450, 3300, 2), 1600, 6, 1.2), 2.6)
    elif color == 'radio':
        x = satura(eq_repisa(pa(x, 120), 2500, 3), 1.6)
    elif color == 'pecho':
        x = satura(eq_campana(x, 190, 4, 1.0), 1.4)
    elif color == 'nasal':
        x = eq_campana(eq_campana(x, 1050, 5, 2), 520, -4, 1.5)
    elif color == 'trapo':  # boca de tela: apagada y tibia
        x = eq_campana(pb(x, 2700, 2), 640, 4, 1.2) + 0.12 * pbanda(ruido(x.size, r), 900, 3500, 1) * pb(np.abs(x), 60, 1) * 3
    elif color == 'balido':
        x = satura(x * (0.62 + 0.38 * np.sin(TAU * 26 * t)), 1.6)
    elif color == 'hueco':  # hueso: peine corto y sin graves
        k = muestras(0.0021)
        x = pa(x, 420, 1)
        x = x + 0.75 * np.concatenate([np.zeros(k), x[:-k]]) - 0.4 * np.concatenate([np.zeros(2 * k), x[: -2 * k]])
    elif color == 'rasposo':
        x = satura(x, 2.2)
    return x


def silaba(r, q, cons, vocal, i, dur=None, caida=None):
    d = dur or r.uniform(0.95, 1.1) / q['vel'] * 1.12
    d = max(0.085, min(d, 0.15))
    f0 = q['f0'] * 2 ** ([0, 2, -1, 3, -2, 1, 4, -3][i % 8] * 0.55 / 12)
    t = eje(d)
    u = t / d
    fr = f0 * (1 + (0.10 if i % 3 else 0.16) * np.sin(np.pi * u) - 0.05 * u) if caida is None else f0 * caida(u)
    tipo = 'labial' if cons in 'pbmf' else ('velar' if cons in ('k', 'g', 'y', 'ch', 'ñ') else 'dental')
    loc = LOCUS[tipo][0]
    amp = np.minimum(1, t / 0.006) * np.minimum(1, (d - t) / 0.028)
    ini = 0.0
    antes = None
    if cons in ('m', 'n', 'ñ'):
        vv = [(0, 'm'), (0.24, 'm'), (0.36, vocal), (1, vocal)]
        amp *= np.interp(u, [0, 0.24, 0.36, 1], [0.45, 0.5, 1, 0.9])
    elif cons in ('p', 't', 'k'):
        ini = 0.012
        antes = {'p': (300, 1800), 't': (2500, 7500), 'k': (1200, 3600)}[cons]
        antes = _ruidito(r, antes[0] * q['esc'], antes[1] * q['esc'], 0.016, 0.004, 0.0006) * 1.1
        vv = [(0, loc), (0.16, vocal), (1, vocal)]
    elif cons in ('s', 'ch', 'z', 'f'):
        ini = 0.032 if cons != 'z' else 0.02
        antes = _ruidito(r, (3800 if cons == 's' else 2300) * q['esc'] ** 0.5, 9500 if cons == 's' else 6500, ini + 0.012, None, 0.004 if cons == 's' else 0.001) * 0.65
        vv = [(0, loc), (0.14, vocal), (1, vocal)]
    elif cons == 'r':
        vv = [(0, 'e'), (0.2, 'e'), (0.32, vocal), (1, vocal)]
        amp *= 1 - 0.75 * np.exp(-((u - 0.17) / 0.055) ** 2)
    else:  # b d g l y
        vv = [(0, loc), (0.26, vocal), (1, vocal)]
        amp *= np.interp(u, [0, 0.10, 0.24, 1], [0.35, 0.5, 1, 0.9])
    x = voz(r, fr, vv, q['esc'], q['aire'], q['asp'], 1.3, amp, 8)
    x = tinte(r, x, q['color'], f0)
    x = pico(x)
    return suma(antes, en(ini, x)) if antes is not None else x


def risa(r, q):
    out = []
    for k in range(4):
        d = 0.115
        t = eje(d)
        f = q['f0'] * 1.25 * (1 - 0.07 * k) * (1 + 0.18 * np.exp(-t / 0.025))
        e = np.minimum(1, t / 0.01) * np.exp(-t / 0.05)
        x = voz(r, f, [(0, 'x'), (0.3, 'a' if q['f0'] < 300 else 'i'), (1, 'a' if q['f0'] < 300 else 'e')], q['esc'], q['aire'] + 0.2, q['asp'], 1.4, e, 7)
        out.append(en(k * 0.135, suma(pico(tinte(r, x, q['color'], q['f0'])), _ruidito(r, 900 * q['esc'], 4200, 0.03, 0.012, 0.002) * 0.35) * (1 - 0.1 * k)))
    return suma(*out)


def dolor(r, q):
    d = 0.30
    t = eje(d)
    f = q['f0'] * puntos(d, [(0, 1.35), (0.05, 1.75), (d, 0.85)], True)
    e = np.minimum(1, t / 0.005) * np.minimum(1, (d - t) / 0.14)
    x = voz(r, f, [(0, 'a'), (0.35, 'a'), (1, 'u')], q['esc'], q['aire'] + 0.1, q['asp'] + 0.12, 1.5, e, 7)
    return pico(tinte(r, x, q['color'], q['f0']))


def porra(r, q):
    out = []
    for k, (t0, d, g) in enumerate(((0, 0.12, 0.8), (0.15, 0.34, 1.0))):
        t = eje(d)
        f = q['f0'] * (puntos(d, [(0, 1.15), (d, 1.35)], True) if k == 0 else puntos(d, [(0, 1.45), (0.10, 1.95), (d, 1.5)], True))
        e = np.minimum(1, t / 0.006) * np.minimum(1, (d - t) / (0.03 if k == 0 else 0.13))
        x = voz(r, f, [(0, 'i'), (0.4, 'u'), (1, 'u')] if k == 0 else [(0, 'u'), (0.2, 'a'), (0.6, 'e'), (1, 'i')], q['esc'], q['aire'], q['asp'], 1.5, e, 8)
        out.append(en(t0, pico(tinte(r, x, q['color'], q['f0'])) * g))
    return suma(*out)


def genera_voces():
    from efectos import termina, semilla
    items = []
    for c, q in QUIEN.items():
        cs = q['cs'].split()
        for i in range(8):
            items.append((f'v_{c}', i, termina(silaba(semilla('v_' + c, i), q, cs[i], VOC[i], i), dict(corte=-22)), -9, {}))
        items.append((f'risa_{c}', 0, termina(risa(semilla('risa' + c, 0), q), dict(corte=-22)), -7, {}))
        items.append((f'dolor_{c}', 0, termina(dolor(semilla('dolor' + c, 0), q), dict(corte=-22)), -7, {}))
        items.append((f'porra_{c}', 0, termina(porra(semilla('porra' + c, 0), q), dict(corte=-22)), -7, {}))
    return items
