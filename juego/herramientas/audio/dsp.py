"""
GORRAZO · caja de herramientas de audio (todo se sintetiza aquí, sin muestras ajenas).

Convenciones
- SR = 44100 por dentro. Mono = arreglo (N,). Estéreo = arreglo (2, N).
- Los loops se trabajan en un arreglo CIRCULAR: lo que se sale por el final entra por el
  principio. Los efectos con memoria se corren dos vueltas y se guarda la segunda, así la
  costura del loop queda continua por construcción.
"""
import json
import os
import subprocess
import numpy as np
import scipy.signal as sg
from numba import njit

SR = 44100
TAU = 2 * np.pi


def db(x):
    return 10 ** (x / 20)


def a_db(x):
    return 20 * np.log10(np.maximum(x, 1e-12))


def midi_hz(m):
    return 440.0 * 2 ** ((np.asarray(m, dtype=float) - 69) / 12)


_NOTAS = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}


def nota(s):
    """'c4' -> 60, 'eb5', 'f#3'…"""
    s = s.strip().lower()
    n = _NOTAS[s[0]]
    i = 1
    while s[i] in '#b' and not s[i].isdigit():
        n += 1 if s[i] == '#' else -1
        i += 1
    return n + 12 * (int(s[i:]) + 1)


def muestras(t):
    return int(round(t * SR))


def eje(dur):
    return np.arange(muestras(dur)) / SR


def estereo(x):
    return np.stack([x, x]) if x.ndim == 1 else x


def paneo(x, p):
    """Ley de potencia constante. p de -1 a 1."""
    if x.ndim == 2:
        a = (p + 1) * np.pi / 4
        return np.stack([x[0] * np.cos(a) * np.sqrt(2), x[1] * np.sin(a) * np.sqrt(2)]) if p else x
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])


def ajusta(x, n):
    """Corta o rellena con ceros a n muestras."""
    if x.shape[-1] >= n:
        return x[..., :n]
    pad = [(0, 0)] * (x.ndim - 1) + [(0, n - x.shape[-1])]
    return np.pad(x, pad)


def suma(*xs):
    n = max(x.shape[-1] for x in xs)
    est = any(x.ndim == 2 for x in xs)
    out = np.zeros((2, n) if est else n)
    for x in xs:
        x = estereo(x) if est else x
        out[..., : x.shape[-1]] += x
    return out


def en(t, x):
    """Retrasa x t segundos."""
    k = muestras(t)
    return np.concatenate([np.zeros(x.shape[:-1] + (k,)), x], axis=-1)


def pico(x, a=1.0):
    m = np.max(np.abs(x)) if x.size else 0
    return x * (a / m) if m > 0 else x


def orillas(x, ini=0.0005, fin=0.004):
    """Fundidos cortos para que nada truene al empezar o terminar."""
    x = x.copy()
    a, b = max(1, muestras(ini)), max(1, muestras(fin))
    a, b = min(a, x.shape[-1]), min(b, x.shape[-1])
    x[..., :a] *= np.linspace(0, 1, a, endpoint=False)
    x[..., -b:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, b))
    return x


# ── Envolventes ───────────────────────────────────────────────
def exp_dec(dur, tau, ataque=0.0005):
    t = eje(dur)
    return np.minimum(1, t / max(ataque, 1e-5)) * np.exp(-t / tau)


def adsr(dur, a=0.005, d=0.1, s=0.7, r=0.08, curva=3.0):
    """dur = tiempo de tecla; la cola r se agrega después."""
    n, na, nd, nr = muestras(dur + r), muestras(a), muestras(d), muestras(r)
    k = max(1, muestras(dur))
    e = np.full(n, s, dtype=float)
    ta = np.arange(max(na, 1)) / max(na, 1)
    e[: min(n, len(ta))] = (1 - np.exp(-curva * ta))[:n] / (1 - np.exp(-curva))
    if nd > 0 and na < n:
        td = np.arange(nd) / nd
        dec = s + (1 - s) * (np.exp(-curva * td) - np.exp(-curva)) / (1 - np.exp(-curva))
        m = min(nd, n - na)
        e[na : na + m] = dec[:m]
    v = e[min(k, n - 1)]
    tr = np.arange(n - k) / max(1, nr)
    e[k:] = v * (np.exp(-curva * 1.4 * tr) - np.exp(-curva * 1.4)) / (1 - np.exp(-curva * 1.4))
    return np.maximum(e, 0)


def puntos(dur, pts, exponencial=False):
    """Curva por puntos [(t, v)…]; exponencial interpola en log (para frecuencias)."""
    t = eje(dur)
    x = [p[0] for p in pts]
    y = np.array([p[1] for p in pts], dtype=float)
    if exponencial:
        return np.exp(np.interp(t, x, np.log(y)))
    return np.interp(t, x, y)


# ── Osciladores ───────────────────────────────────────────────
def seno(f, dur=None, fase=0.0):
    f = np.full(muestras(dur), float(f)) if np.isscalar(f) else np.asarray(f, dtype=float)
    ph = np.cumsum(f) / SR
    return np.sin(TAU * (ph - f[0] / SR) + fase)


@njit(cache=True, fastmath=True)
def _blep(t, dt):
    if t < dt:
        t /= dt
        return t + t - t * t - 1.0
    if t > 1.0 - dt:
        t = (t - 1.0) / dt
        return t * t + t + t + 1.0
    return 0.0


@njit(cache=True, fastmath=True)
def _osc(f, sr, forma, ancho, ph0):
    n = f.shape[0]
    y = np.empty(n)
    ph = ph0 % 1.0
    for i in range(n):
        dt = min(f[i] / sr, 0.49)
        if forma == 0:  # sierra
            v = 2.0 * ph - 1.0 - _blep(ph, dt)
        else:  # pulso
            v = 1.0 if ph < ancho[i] else -1.0
            v += _blep(ph, dt)
            q = ph - ancho[i]
            if q < 0:
                q += 1.0
            v -= _blep(q, dt)
            v -= 2.0 * ancho[i] - 1.0
        y[i] = v
        ph += dt
        if ph >= 1.0:
            ph -= 1.0
    return y


def _farr(f, dur):
    return np.full(muestras(dur), float(f)) if np.isscalar(f) else np.asarray(f, dtype=float)


def sierra(f, dur=None, fase=0.0):
    f = _farr(f, dur)
    return _osc(f, SR, 0, f, fase)


def pulso(f, dur=None, ancho=0.5, fase=0.0):
    f = _farr(f, dur)
    w = np.full(f.shape[0], float(ancho)) if np.isscalar(ancho) else np.asarray(ancho, dtype=float)
    return _osc(f, SR, 1, w, fase)


def triangulo(f, dur=None, fase=0.0):
    f = _farr(f, dur)
    ph = (np.cumsum(f) / SR + fase) % 1.0
    # suma corta de armónicos: sin alias en el rango que usamos
    return 8 / np.pi**2 * sum((-1) ** k * np.sin(TAU * (2 * k + 1) * ph) / (2 * k + 1) ** 2 for k in range(5))


def ruido(n, rng, color='blanco'):
    x = rng.standard_normal(n)
    if color == 'blanco':
        return x * 0.33
    if color == 'rosa':
        X = np.fft.rfft(x)
        f = np.maximum(np.arange(X.size), 1)
        y = np.fft.irfft(X / np.sqrt(f), n)
        return y / (np.std(y) + 1e-12) * 0.33
    if color == 'cafe':
        y = sg.lfilter([1], [1, -0.995], x)
        return y / (np.std(y) + 1e-12) * 0.33
    raise ValueError(color)


# ── Filtros ───────────────────────────────────────────────────
def _w(f):
    return min(max(f, 5.0) / (SR / 2), 0.99)


def pb(x, f, orden=2):
    return sg.sosfilt(sg.butter(orden, _w(f), 'low', output='sos'), x, axis=-1)


def pa(x, f, orden=2):
    return sg.sosfilt(sg.butter(orden, _w(f), 'high', output='sos'), x, axis=-1)


def pbanda(x, f1, f2, orden=2):
    return sg.sosfilt(sg.butter(orden, [_w(f1), _w(f2)], 'band', output='sos'), x, axis=-1)


def reson(x, f, q=5.0):
    """Paso-banda de pico unitario."""
    b, a = sg.iirpeak(_w(f), q)
    return sg.lfilter(b, a, x, axis=-1)


def eq_campana(x, f, g, q=1.0):
    A = 10 ** (g / 40)
    w = TAU * f / SR
    al = np.sin(w) / (2 * q)
    b = np.array([1 + al * A, -2 * np.cos(w), 1 - al * A])
    a = np.array([1 + al / A, -2 * np.cos(w), 1 - al / A])
    return sg.lfilter(b / a[0], a / a[0], x, axis=-1)


def eq_repisa(x, f, g, alta=True, S=0.8):
    A = 10 ** (g / 40)
    w = TAU * f / SR
    c, s = np.cos(w), np.sin(w)
    al = s / 2 * np.sqrt((A + 1 / A) * (1 / S - 1) + 2)
    r = 2 * np.sqrt(A) * al
    k = -1 if alta else 1
    b = np.array([A * ((A + 1) - k * (A - 1) * c + r), 2 * k * A * ((A - 1) - k * (A + 1) * c), A * ((A + 1) - k * (A - 1) * c - r)])
    a = np.array([(A + 1) + k * (A - 1) * c + r, -2 * k * ((A - 1) + k * (A + 1) * c), (A + 1) + k * (A - 1) * c - r])
    return sg.lfilter(b / a[0], a / a[0], x, axis=-1)


@njit(cache=True, fastmath=True)
def _svf(x, g, k, modo):
    n = x.shape[0]
    y = np.empty(n)
    s1 = 0.0
    s2 = 0.0
    for i in range(n):
        gi = g[i]
        ki = k[i]
        a1 = 1.0 / (1.0 + gi * (gi + ki))
        a2 = gi * a1
        a3 = gi * a2
        v3 = x[i] - s2
        v1 = a1 * s1 + a2 * v3
        v2 = s2 + a2 * s1 + a3 * v3
        s1 = 2.0 * v1 - s1
        s2 = 2.0 * v2 - s2
        if modo == 0:
            y[i] = v2
        elif modo == 1:
            y[i] = v1 * ki
        elif modo == 2:
            y[i] = x[i] - ki * v1 - v2
        else:
            y[i] = v1
    return y


def svf(x, fc, q=0.707, modo='pb'):
    """Filtro de estado variable con corte y Q por muestra. modo: pb, banda, pa."""
    n = x.shape[-1]
    fc = np.full(n, float(fc)) if np.isscalar(fc) else ajusta(np.asarray(fc, dtype=float), n)
    q = np.full(n, float(q)) if np.isscalar(q) else np.asarray(q, dtype=float)
    fc = np.where(fc <= 0, 20.0, fc)
    g = np.tan(np.pi * np.clip(fc, 15, SR * 0.45) / SR)
    m = {'pb': 0, 'banda': 1, 'pa': 2}[modo]
    if x.ndim == 2:
        return np.stack([_svf(c.copy(), g, 1 / q, m) for c in x])
    return _svf(np.ascontiguousarray(x, dtype=float), g, 1 / q, m)


@njit(cache=True, fastmath=True)
def _escalera(x, g, res, drive):
    """Filtro tipo escalera (4 polos) con saturación en la entrada y retro de medio paso."""
    n = x.shape[0]
    y = np.empty(n)
    a = b = c = d = 0.0
    prev = 0.0
    for i in range(n):
        gi = g[i] / (1.0 + g[i])
        fb = res[i] * 0.5 * (d + prev)
        prev = d
        u = np.tanh(drive * (x[i] - fb))
        a += gi * (u - a)
        b += gi * (np.tanh(a) - b)
        c += gi * (np.tanh(b) - c)
        d += gi * (np.tanh(c) - d)
        y[i] = d
    return y


def escalera(x, fc, res=1.0, drive=1.0):
    n = x.shape[-1]
    # doble muestreo para que el filtro aguante cortes altos
    x2 = sg.resample_poly(x, 2, 1)
    fc = np.full(n, float(fc)) if np.isscalar(fc) else ajusta(np.asarray(fc, dtype=float), n)
    res = np.full(n, float(res)) if np.isscalar(res) else np.asarray(res, dtype=float)
    g = np.tan(np.pi * np.clip(np.repeat(fc, 2), 20, SR * 0.8) / (2 * SR))
    y = _escalera(x2, g, np.repeat(res, 2), drive)
    return sg.resample_poly(y, 1, 2)[:n]


@njit(cache=True, fastmath=True)
def _cuerda(exc, n, per, rho, bril, disp):
    """Karplus-Strong con retardo fraccionario (pasa-todo) y pérdida de agudos en el lazo."""
    N = int(per - 0.5)
    fr = per - 0.5 - N
    C = (1 - fr) / (1 + fr)
    buf = np.zeros(N + 2)
    y = np.empty(n)
    lp = 0.0
    ap_x = 0.0
    ap_y = 0.0
    dx = 0.0
    dy = 0.0
    p = 0
    m = exc.shape[0]
    for i in range(n):
        s = buf[p]
        lp = bril * s + (1 - bril) * lp
        v = rho * lp
        # dispersión leve (rigidez)
        w = disp * v + dx - disp * dy
        dx = v
        dy = w
        z = C * w + ap_x - C * ap_y
        ap_x = w
        ap_y = z
        e = exc[i] if i < m else 0.0
        o = z + e
        y[i] = o
        buf[p] = o
        p += 1
        if p >= N:
            p = 0
    return y


def cuerda(f, dur, rng, t60=2.0, bril=0.55, pua=0.13, dureza=5000, disp=0.0):
    """Cuerda pulsada. bril 0..1 (1 = no pierde agudos), pua = posición de la púa."""
    n = muestras(dur)
    per = SR / f
    # retardo de fase del filtro de lazo y de la dispersión a la frecuencia f
    w = TAU * f / SR
    H = bril / (1 - (1 - bril) * np.exp(-1j * w))
    D = (disp + np.exp(-1j * w)) / (1 + disp * np.exp(-1j * w))  # con disp = 0 es una muestra de retardo
    ret = -np.angle(H * D) / w
    per_n = max(4.0, per - ret + 0.5)
    rho = 10 ** (-3 * (per / SR) / t60) / abs(H)
    rho = min(rho, 0.99999)
    k = int(per) + 1
    exc = rng.standard_normal(k + 64)
    exc = pb(exc, dureza, 2)
    exc *= np.hanning(exc.size) ** 0.3
    exc -= exc.mean()
    d = max(1, int(per * pua))
    ex = np.concatenate([exc, np.zeros(d)])
    ex[d:] -= 0.95 * exc
    y = _cuerda(ex, n, per_n, rho, bril, disp)
    return pico(y)


# ── Saturación, bits, cinta ───────────────────────────────────
def satura(x, g=1.5, sesgo=0.0):
    """tanh con sobremuestreo x4 (sin alias) y ganancia compensada."""
    y = sg.resample_poly(x, 4, 1, axis=-1)
    y = np.tanh(g * y + sesgo) - np.tanh(sesgo)
    y = sg.resample_poly(y, 1, 4, axis=-1)[..., : x.shape[-1]]
    return y / np.tanh(g)


def recorta_suave(x, techo=1.0, rodilla=0.7):
    """Recorte suave: lineal hasta rodilla*techo y curva arriba."""
    y = sg.resample_poly(x, 4, 1, axis=-1) / techo
    a = np.abs(y)
    k = rodilla
    z = np.where(a <= k, a, k + (1 - k) * np.tanh((a - k) / (1 - k)))
    return sg.resample_poly(np.sign(y) * z * techo, 1, 4, axis=-1)[..., : x.shape[-1]]


def crujido(x, bits=12, sr=26040, mezcla=1.0):
    """Sabor a caja de ritmos vieja: menos bits y menos muestreo."""
    n = x.shape[-1]
    paso = SR / sr
    idx = np.minimum((np.floor(np.arange(n) / paso) * paso).astype(int), n - 1)
    q = 2.0 ** (bits - 1)
    y = np.round(x[..., idx] * q) / q
    return x * (1 - mezcla) + pb(y, min(sr * 0.48, 16000), 4) * mezcla


# ── Dinámica ──────────────────────────────────────────────────
@njit(cache=True, fastmath=True)
def _comp(nivel, umbral, ratio, rodilla, at, rl):
    n = nivel.shape[0]
    g = np.empty(n)
    e = 0.0
    for i in range(n):
        d = nivel[i] - umbral
        if d <= -rodilla / 2:
            r = 0.0
        elif d < rodilla / 2:
            r = (1 / ratio - 1) * (d + rodilla / 2) ** 2 / (2 * rodilla)
        else:
            r = (1 / ratio - 1) * d
        c = at if r < e else rl
        e = c * e + (1 - c) * r
        g[i] = e
    return g


def comprime(x, umbral=-18, ratio=3, ataque=0.01, relaj=0.12, rodilla=6, lateral=None, maquillaje=0.0, pa_lateral=None):
    s = x if lateral is None else lateral
    if pa_lateral:
        s = pa(s, pa_lateral)
    n = np.max(np.abs(s), axis=0) if s.ndim == 2 else np.abs(s)
    g = _comp(a_db(n), umbral, ratio, rodilla, np.exp(-1 / (ataque * SR)), np.exp(-1 / (relaj * SR)))
    return x * db(g + maquillaje)


@njit(cache=True, fastmath=True)
def _min_mov(x, w):
    """mínimo móvil causal de ventana w"""
    n = x.shape[0]
    y = np.empty(n)
    dq = np.empty(n, dtype=np.int64)
    h = 0
    t = 0
    for i in range(n):
        while t > h and x[dq[t - 1]] >= x[i]:
            t -= 1
        dq[t] = i
        t += 1
        if dq[h] <= i - w:
            h += 1
        y[i] = x[dq[h]]
    return y


@njit(cache=True, fastmath=True)
def _suelta(g, c):
    y = np.empty(g.shape[0])
    e = 1.0
    for i in range(g.shape[0]):
        e = g[i] if g[i] < e else c * e + (1 - c) * g[i]
        y[i] = e
    return y


def limita(x, techo=-1.5, vista=0.003, relaj=0.08):
    """Limitador con vista adelantada y pico real (detecta a x4)."""
    y = estereo(x) if x.ndim == 1 else x
    n = y.shape[-1]
    up = np.max(np.abs(sg.resample_poly(y, 4, 1, axis=-1)), axis=0)[: 4 * n].reshape(n, 4).max(axis=1)
    t = db(techo)
    g = np.minimum(1.0, t / np.maximum(up, 1e-9))
    w = muestras(vista)
    g = _min_mov(np.concatenate([g, np.ones(w)]), 2 * w + 1)
    g = _suelta(g, np.exp(-1 / (relaj * SR)))
    k = np.hanning(w + 2)[1:-1]
    g = np.convolve(g, k / k.sum(), 'full')
    of = w // 2 + w // 2
    g = g[of : of + n] if g.size >= of + n else ajusta(g, n)
    r = y * np.minimum(g, 1.0)
    return r[0] if x.ndim == 1 else r


# ── Cosas circulares (para loops) ─────────────────────────────
def circular(f, x, vueltas=2):
    """Corre f sobre x repetido y regresa la última vuelta: estado estable = costura limpia."""
    n = x.shape[-1]
    y = f(np.concatenate([x] * vueltas, axis=-1))
    return y[..., n * (vueltas - 1) : n * vueltas]


def conv_circular(x, ir):
    n = x.shape[-1]
    m = ir.shape[-1]
    r = np.zeros(ir.shape[:-1] + (n,))
    for i in range(0, m, n):
        t = ir[..., i : i + n]
        r[..., : t.shape[-1]] += t
    return np.fft.irfft(np.fft.rfft(x, axis=-1) * np.fft.rfft(r, axis=-1), n, axis=-1)


def conv(x, ir):
    if x.ndim == 1 and ir.ndim == 2:
        x = np.stack([x, x])
    return sg.fftconvolve(x, ir, axes=-1)


def eco_circular(x, t, retro=0.45, corte=3500, pingpong=True, n=8, grave=250):
    """Eco a tiempo en un loop. x estéreo."""
    k = muestras(t)
    out = np.zeros_like(x)
    m = x.mean(axis=0)
    y = np.stack([m, m]) if pingpong else x.copy()
    for i in range(1, n + 1):
        y = circular(lambda z: pa(pb(z, corte, 1), grave, 1), y) * (retro if i > 1 else 1)
        r = np.roll(y, k * i, axis=-1)
        if pingpong:
            r = r * np.array([[1.0], [0.25]]) if i % 2 else r * np.array([[0.25], [1.0]])
        out += r
    return out


def impulso(rng, t60=1.4, predelay=0.012, brillo=0.45, graves=1.1, tempranas=10, ancho=1.0, largo=None, pa_f=180, pb_f=9000):
    """Impulso de sala propio: ruido por bandas, cada banda con su decaimiento, más reflexiones tempranas."""
    n = muestras(largo or t60 * 1.15)
    t = np.arange(n) / SR
    bandas = [(60, 250, graves), (250, 1000, 1.0), (1000, 3500, 0.5 + 0.5 * brillo), (3500, 12000, 0.2 + 0.6 * brillo)]
    out = np.zeros((2, n))
    base = rng.standard_normal((3, n))
    for f1, f2, k in bandas:
        for c in range(2):
            r = base[2] * (1 - ancho) + base[c] * ancho
            out[c] += pbanda(r, f1, f2, 1) * np.exp(-6.91 * t / (t60 * k))
    out *= np.minimum(1, t / 0.008)  # la cola nace suave
    for _ in range(tempranas):
        d = rng.uniform(0.004, 0.05)
        for c in range(2):
            i = muestras(d + rng.uniform(0, 0.0015))
            if i < n:
                out[c, i] += rng.choice([-1, 1]) * 2.2 * np.exp(-d * 28) * rng.uniform(0.5, 1)
    out = pa(pb(out, pb_f, 1), pa_f, 1)
    out = np.concatenate([np.zeros((2, muestras(predelay))), out], axis=-1)
    e = np.sqrt(np.sum(out**2) / 2)
    return out / e


def cinta_circular(x, prof=0.0012, vueltas=(3, 23), deriva=None):
    """Lloro y flutter de cinta; las modulaciones caben enteras en el loop."""
    n = x.shape[-1]
    t = np.arange(n) / n
    mod = 0.75 * np.sin(TAU * vueltas[0] * t) + 0.25 * np.sin(TAU * vueltas[1] * t + 1.0)
    pos = np.arange(n) + prof * SR * mod
    if deriva is not None:
        pos = pos + deriva
    i = np.floor(pos).astype(int)
    fr = pos - i
    def leer(c):
        a, b, cc, d = (c[(i + k) % n] for k in (-1, 0, 1, 2))
        # interpolación cúbica
        return b + 0.5 * fr * (cc - a + fr * (2 * a - 5 * b + 4 * cc - d + fr * (3 * (b - cc) + d - a)))
    return np.stack([leer(c) for c in x]) if x.ndim == 2 else leer(x)


def coro_circular(x, prof=0.0025, base=0.012, vueltas=(9, 11), mezcla=0.5):
    n = x.shape[-1]
    t = np.arange(n) / n
    x = estereo(x)
    y = np.empty_like(x)
    for c in range(2):
        pos = np.arange(n) - SR * (base + prof * np.sin(TAU * vueltas[c] * t + c * np.pi / 2))
        i = np.floor(pos).astype(int)
        fr = pos - i
        y[c] = x[c][i % n] * (1 - fr) + x[c][(i + 1) % n] * fr
    return x * (1 - mezcla * 0.4) + y * mezcla


def ancho(x, k):
    m, s = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2
    return np.stack([m + s * k, m - s * k])


def mono_graves(x, f=140):
    """Los graves al centro (mejor en bocinas de celular y en MP3)."""
    m, s = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2
    s = circular(lambda z: pa(z, f, 2), s)
    return np.stack([m + s, m - s])


# ── Sonoridad (BS.1770) y espectro ────────────────────────────
def _k(x, sr=SR):
    def q(f0, G, Q, tipo):
        K = np.tan(np.pi * f0 / sr)
        if tipo == 'repisa':
            Vh = 10 ** (G / 20)
            Vb = Vh**0.4996667741545416
            a0 = 1 + K / Q + K * K
            b = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0]
        else:
            a0 = 1 + K / Q + K * K
            b = [1.0, -2.0, 1.0]
        a = [1.0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
        return b, a
    b, a = q(1681.974450955533, 3.999843853973347, 0.7071752369554196, 'repisa')
    y = sg.lfilter(b, a, x, axis=-1)
    b, a = q(38.13547087602444, 0, 0.5003270373238773, 'pa')
    return sg.lfilter(b, a, y, axis=-1)


def lufs(x, sr=SR):
    """Integrada con compuertas. Señales cortas: un solo bloque."""
    y = _k(estereo(x), sr)
    b, h = int(0.4 * sr), int(0.1 * sr)
    n = y.shape[-1]
    if n < b:
        y = ajusta(y, b)
        n = b
    c = np.concatenate([np.zeros((2, 1)), np.cumsum(y**2, axis=-1)], axis=-1)
    i = np.arange(0, n - b + 1, h)
    z = (c[:, i + b] - c[:, i]) / b
    e = z.sum(axis=0)
    l = -0.691 + 10 * np.log10(np.maximum(e, 1e-12))
    m = l > -70
    if not m.any():
        return -70.0
    u = -0.691 + 10 * np.log10(e[m].mean()) - 10
    m &= l > u
    return -0.691 + 10 * np.log10(e[m].mean())


def pico_real(x):
    return a_db(np.max(np.abs(sg.resample_poly(x, 4, 1, axis=-1))))


TERCIOS = np.array([31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
                    2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500])


def tercios(x, sr=SR):
    """Nivel por tercio de octava (dB); ruido rosa = plano."""
    x = estereo(x)
    n = x.shape[-1]
    P = np.zeros(n // 2 + 1)
    for c in x:
        P += np.abs(np.fft.rfft(c)) ** 2
    f = np.fft.rfftfreq(n, 1 / sr)
    r = []
    for fc in TERCIOS:
        m = (f >= fc * 2 ** (-1 / 6)) & (f < fc * 2 ** (1 / 6))
        r.append(10 * np.log10(P[m].sum() / n**2 + 1e-20))
    return np.array(r)


# Curva de referencia propia para la mezcla (nivel por tercio, relativo a 100 Hz).
REF = np.interp(np.log2(TERCIOS),
                np.log2([31.5, 45, 60, 100, 200, 400, 1000, 2500, 5000, 8000, 12500]),
                [-7, -0.5, 1.5, 0, -3.5, -6.5, -8.5, -11, -14, -17, -22])


def iguala(x, fuerza=0.5, tope=4.0, ref=None):
    """EQ de fase lineal que acerca el espectro a la referencia, sin pasarse de ±tope dB. Circular."""
    ref = REF if ref is None else ref
    T = tercios(x)
    d = ref - T
    d -= np.average(d, weights=np.interp(TERCIOS, [30, 80, 5000, 12500], [0.2, 1, 1, 0.3]))
    d = np.convolve(np.pad(d, 2, 'edge'), [0.1, 0.2, 0.4, 0.2, 0.1], 'valid')
    g = np.clip(d * fuerza, -tope, tope)
    n = x.shape[-1]
    f = np.fft.rfftfreq(n, 1 / SR)
    G = db(np.interp(np.log2(np.maximum(f, 1)), np.log2(TERCIOS), g))
    return np.fft.irfft(np.fft.rfft(x, axis=-1) * G, n, axis=-1), g


# ── Archivos ──────────────────────────────────────────────────
def guarda_wav(ruta, x, sr=SR):
    import soundfile as sf
    sf.write(ruta, x.T if x.ndim == 2 else x, sr, subtype='FLOAT')


def codifica_mp3(wav, mp3, kbps=72, sr=32000, mono=False, calidad=0):
    """MP3: es lo único que decodifican TODOS (Safari iOS, Chrome, Firefox y Chromium sin códecs)."""
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', wav,
           '-af', f'aresample={sr}:resampler=soxr:precision=28', '-ac', '1' if mono else '2',
           '-c:a', 'libmp3lame', '-abr', '1', '-b:a', f'{kbps}k', '-compression_level', str(calidad),
           '-map_metadata', '-1', '-id3v2_version', '0', '-write_xing', '1', mp3]
    subprocess.run(cmd, check=True)


def decodifica(ruta, sr=SR, mono=False):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', ruta, '-f', 'f32le', '-ar', str(sr),
                        '-ac', '1' if mono else '2', '-'], check=True, capture_output=True)
    x = np.frombuffer(p.stdout, dtype=np.float32).astype(float)
    return x if mono else x.reshape(-1, 2).T


AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.normpath(os.path.join(AQUI, '..', '..', 'recursos', 'audio'))
MANIFIESTO = os.path.join(SALIDA, 'manifiesto.json')


def actualiza_manifiesto(seccion, datos, orden=None):
    """
    Cada script escribe solo su parte. Con `orden`, datos es {nombre: entrada} y se mezcla con lo que
    ya había (así se puede rehacer una sola pista, o varias en paralelo: hay candado).
    """
    import fcntl
    os.makedirs(SALIDA, exist_ok=True)
    with open(os.path.join(SALIDA, '.candado'), 'w') as c:
        fcntl.flock(c, fcntl.LOCK_EX)
        m = {'version': 1}
        if os.path.exists(MANIFIESTO):
            with open(MANIFIESTO, encoding='utf-8') as f:
                m = json.load(f)
        if orden:
            v = {e['name']: e for e in m.get(seccion, [])}
            v.update(datos)
            datos = [v[k] for k in orden if k in v]
        m[seccion] = datos
        with open(MANIFIESTO, 'w', encoding='utf-8') as f:
            json.dump(m, f, ensure_ascii=False, separators=(',', ':'))
            f.write('\n')
    try:
        os.remove(os.path.join(SALIDA, '.candado'))
    except OSError:
        pass
