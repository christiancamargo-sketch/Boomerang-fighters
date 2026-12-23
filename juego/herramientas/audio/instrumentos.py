"""
GORRAZO · instrumentos. Cada función regresa una nota o un golpe ya con carácter de muestra
grabada: capas, saturación, cuarto y pequeñas variaciones controladas por `rng`.
"""
import numpy as np
import scipy.signal as sg
from dsp import *  # noqa: F401,F403

# ── Percusión ─────────────────────────────────────────────────

def bombo(rng, vel=1.0, tono=50, largo=0.32, golpe=1.0, mugre=0.6):
    """Bombo de boom bap: cuerpo con caída de tono + golpe de pecho + clic del parche."""
    d = largo + 0.12
    t = eje(d)
    f = tono + (tono * 2.6) * np.exp(-t / 0.017) + 260 * golpe * np.exp(-t / 0.0035)
    cuerpo = seno(f) * np.minimum(1, t / 0.0008) * np.exp(-np.maximum(0, t - 0.03) / (largo * 0.42))
    pecho = seno(105 + 60 * np.exp(-t / 0.02)) * np.exp(-t / 0.045) * 0.5
    clic = pa(ruido(t.size, rng), 1400) * np.exp(-t / 0.0028) * 0.55 + reson(ruido(t.size, rng), 3400, 1.5) * np.exp(-t / 0.006) * 0.35
    aire = pbanda(ruido(t.size, rng), 180, 900) * np.exp(-t / 0.05) * 0.16
    x = cuerpo + pecho + clic * golpe + aire
    x = satura(x, 1.9)
    if mugre:
        x = crujido(x, 12, 26040, mugre)
    x = eq_campana(x, 320, -3.5, 1.0)
    return orillas(pico(x, vel), 0.0002, 0.03)


def bombo808(rng, f=45, dur=0.6, vel=1.0, caida=0.35, drive=2.4):
    """808 con armónicos: que se entienda en la bocina de un celular."""
    d = dur + 0.06
    t = eje(d)
    fr = f * (1 + 1.6 * np.exp(-t / 0.012) + 0.05 * np.exp(-t / 0.08))
    a = np.exp(-t / caida) * np.minimum(1, t / 0.001)
    x = seno(fr) * a
    y = satura(x, drive, 0.18) * 0.8
    arm = satura(pbanda(satura(x, 5, 0.3), 90, 900), 1.5) * 0.35 * a
    clic = pa(ruido(t.size, rng), 1800) * np.exp(-t / 0.002) * 0.25
    return orillas(pico(y + arm + clic, vel), 0.0003, 0.05)


def tarola(rng, vel=1.0, tono=182, cola=0.15, chasquido=1.0, cuarto=0.3, mugre=0.5):
    """Tarola en capas: dos modos del parche, bordonero, chasquido y un cuarto chico."""
    d = 0.42
    t = eje(d)
    f1 = tono * (1 + 0.35 * np.exp(-t / 0.008))
    parche = seno(f1) * np.exp(-t / 0.055) + 0.55 * seno(f1 * 1.79) * np.exp(-t / 0.035)
    n = ruido(t.size, rng)
    bordon = pa(n, 1500, 1) * (0.75 * np.exp(-t / 0.028) + 0.42 * np.exp(-t / cola))
    bordon = eq_campana(bordon, 5200, 3, 0.8)
    bordon = eq_campana(bordon, 3400, -2, 1.5)
    crack = pbanda(ruido(t.size, rng), 1800, 7500) * np.exp(-t / 0.0035) * 1.3 * chasquido
    x = parche * 0.85 + bordon * 0.95 + crack
    x = satura(x, 1.7)
    if mugre:
        x = crujido(x, 12, 26040, mugre)
    if cuarto:
        k = muestras(0.16)
        ir = ruido(k, rng) * np.exp(-np.arange(k) / SR / 0.04)
        ir = pbanda(ir, 300, 6000, 1)
        r = conv(x, ir / np.sqrt(np.sum(ir**2)))[: x.size]
        x = x + cuarto * r
    x = pa(x, 110, 2)
    # el golpe suave pierde brillo, como en un tambor de verdad
    x = pb(x, 4500 + 11000 * vel**1.5, 1)
    return orillas(pico(x, vel), 0.0002, 0.04)


def aplauso(rng, vel=1.0, cola=0.11):
    d = 0.35
    t = eje(d)
    x = np.zeros(t.size)
    for k, g in zip([0, 0.009, 0.0185, 0.029], [0.6, 0.7, 0.75, 1]):
        k += rng.uniform(0, 0.002)
        tau = 0.0045 if g < 1 else cola * 0.5
        e = np.where(t >= k, np.exp(-(t - k) / tau), 0)
        x += pbanda(ruido(t.size, rng), 750, 5200, 1) * e * g
    x = eq_campana(x, 1250, 4, 1.4)
    return orillas(pico(satura(x, 1.4), vel), 0.0002, 0.03)


def aro(rng, vel=1.0, f=1720):
    t = eje(0.09)
    x = seno(f, 0.09) * np.exp(-t / 0.010) + 0.6 * seno(f * 0.27, 0.09) * np.exp(-t / 0.012) + pa(ruido(t.size, rng), 2500) * np.exp(-t / 0.002) * 0.5
    return orillas(pico(satura(x, 1.6), vel), 0.0002, 0.01)


_METAL = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0]


def platillo(rng, vel=1.0, cola=0.035, abierto=False, tono=1.0):
    """Contratiempo: seis osciladores inarmónicos + ruido. Más fuerza = más brillo."""
    tau = 0.17 if abierto else cola
    d = 0.42 if abierto else max(0.1, cola * 3.2)
    t = eje(d)
    m = sum(pulso(f * tono * 1.62 * (1 + rng.uniform(-0.004, 0.004)), d, 0.5, rng.random()) for f in _METAL) / 6
    m = pa(m, 6800, 3)
    n = pa(ruido(t.size, rng), 7600, 2)
    x = m * 0.9 + n * 0.75
    e = np.exp(-t / tau) * 0.8 + np.exp(-t / 0.004) * 0.35
    x = pb(x * e, 9000 + 6500 * vel, 1)
    return orillas(pico(x, vel), 0.0002, 0.02 if not abierto else 0.08)


def crash(rng, vel=1.0, dur=1.6):
    t = eje(dur)
    m = sum(pulso(f * k * (1 + rng.uniform(-0.01, 0.01)), dur, 0.5, rng.random()) for f in _METAL for k in (1.31, 2.17, 3.03)) / 14
    x = pa(m, 3200, 2) * 0.8 + pa(ruido(t.size, rng), 4500, 1) * 0.8
    x = svf(x, 5000 + 11000 * np.exp(-t / 0.35), 0.6)
    e = 0.65 * np.exp(-t / (dur * 0.26)) + 0.5 * np.exp(-t / 0.05)
    der = np.roll(x, muestras(0.0007)) * 0.7 + pa(ruido(t.size, rng), 5000, 1) * 0.35
    return orillas(pico(np.stack([x, der]) * e, vel), 0.0005, 0.2)


def maraca(rng, vel=1.0, tau=0.028):
    t = eje(0.12)
    e = np.minimum(1, t / 0.006) * np.exp(-np.maximum(0, t - 0.008) / tau)
    x = pbanda(ruido(t.size, rng), 4200, 11500) * e
    return orillas(pico(x, vel), 0.0005, 0.02)


def guiro(rng, vel=1.0, largo=0.13, dientes=17, sube=True, tono=1.0):
    """Güira/guacharaca: el trinche pasa por los dientes; cada diente es un clic con dos resonancias."""
    d = largo + 0.05
    n = muestras(d)
    x = np.zeros(n)
    u = np.linspace(0, 1, dientes)
    pos = u**0.86 if sube else u**1.12
    for i, p in enumerate(pos):
        k = muestras(p * largo + rng.uniform(0, 0.0012))
        m = muestras(0.006)
        g = (0.55 + 0.45 * np.sin(np.pi * min(1, (i + 2) / dientes))) * rng.uniform(0.75, 1)
        r = ruido(m, rng) * np.exp(-np.arange(m) / SR / 0.0013) * g
        x[k : k + m] += r[: max(0, n - k)]
    y = reson(x, 3300 * tono, 2.2) + 0.8 * reson(x, 5600 * tono, 3) + 0.5 * reson(x, 8200 * tono, 3) + 0.25 * pa(x, 5000)
    y = pa(y, 1800)
    return orillas(pico(y, vel), 0.0005, 0.02)


def conga(rng, tipo='abierta', f=205, vel=1.0):
    """abierta, seca (quinto apagado), palma (slap), bajo."""
    d = {'abierta': 0.42, 'seca': 0.12, 'palma': 0.16, 'bajo': 0.3}[tipo]
    t = eje(d)
    if tipo == 'abierta':
        fr = f * (1 + 0.06 * np.exp(-t / 0.02))
        x = seno(fr) * np.exp(-t / 0.13) + 0.42 * seno(fr * 1.51) * np.exp(-t / 0.05) + 0.25 * seno(fr * 2.24) * np.exp(-t / 0.03)
        x += pbanda(ruido(t.size, rng), 700, 4200) * np.exp(-t / 0.004) * 0.5
    elif tipo == 'seca':
        x = seno(f * 1.08, d) * np.exp(-t / 0.022) + 0.4 * seno(f * 2.1, d) * np.exp(-t / 0.012) + pbanda(ruido(t.size, rng), 900, 3500) * np.exp(-t / 0.004) * 0.4
    elif tipo == 'palma':
        x = 0.4 * seno(f * 1.2, d) * np.exp(-t / 0.03) + pbanda(ruido(t.size, rng), 1300, 5200) * np.exp(-t / 0.014) * 1.3 + 0.5 * seno(f * 4.6, d) * np.exp(-t / 0.018)
    else:
        x = seno(f * 0.48 * (1 + 0.2 * np.exp(-t / 0.02))) * np.exp(-t / 0.08) + pb(ruido(t.size, rng), 700) * np.exp(-t / 0.01) * 0.5
    return orillas(pico(satura(x, 1.3), vel), 0.0004, 0.03)


def campana(rng, vel=1.0, f=562, tau=0.07):
    """Campana de cumbia (cencerro)."""
    d = 0.3
    t = eje(d)
    x = pulso(f, d, 0.5) * 0.6 + pulso(f * 1.504, d, 0.5) * 0.6
    x = reson(x, f * 1.504, 2.2) + 0.5 * reson(x, f * 3.1, 3)
    x = x * (np.exp(-t / tau) * 0.8 + 0.6 * np.exp(-t / 0.006))
    return orillas(pico(pa(x, 420), vel), 0.0003, 0.05)


def tambora(rng, f=66, vel=1.0, cola=0.28, mazo=1.0):
    """Tambor grande de parche (surdo / tambora / huéhuetl según f)."""
    d = cola * 2.4
    t = eje(d)
    fr = f * (1 + 0.45 * np.exp(-t / 0.025))
    x = seno(fr) * np.exp(-t / cola) + 0.5 * seno(fr * 1.59) * np.exp(-t / (cola * 0.4)) + 0.3 * seno(fr * 2.14) * np.exp(-t / (cola * 0.25))
    x += pbanda(ruido(t.size, rng), 150, 1600) * np.exp(-t / 0.018) * 0.55 * mazo + pa(ruido(t.size, rng), 2200) * np.exp(-t / 0.003) * 0.2 * mazo
    return orillas(pico(satura(x, 1.8), vel), 0.0004, 0.06)


def teponaztli(rng, f, vel=1.0):
    """Tambor de madera con lengüetas: casi marimba, más hueco."""
    d = 0.4
    t = eje(d)
    x = seno(f, d) * np.exp(-t / 0.085) + 0.35 * seno(f * 2.76, d) * np.exp(-t / 0.03) + 0.18 * seno(f * 5.4, d) * np.exp(-t / 0.012)
    x += pbanda(ruido(t.size, rng), 500, 3000) * np.exp(-t / 0.004) * 0.6
    return orillas(pico(satura(x, 1.4), vel), 0.0004, 0.05)


def ayoyotes(rng, vel=1.0, granos=26, largo=0.12):
    """Sonaja de cascabeles de semilla (danza)."""
    n = muestras(largo + 0.08)
    x = np.zeros(n)
    for _ in range(granos):
        k = muestras(abs(rng.normal(0.012, largo * 0.33)))
        m = muestras(0.02)
        if k + m >= n:
            continue
        f = rng.uniform(2300, 5200)
        t = np.arange(m) / SR
        x[k : k + m] += np.sin(TAU * f * t) * np.exp(-t / 0.0035) * rng.uniform(0.2, 1)
    return orillas(pico(x, vel), 0.0005, 0.03)


def tic(rng, vel=1.0, f=2600):
    """Tic de reloj."""
    t = eje(0.05)
    x = seno(f, 0.05) * np.exp(-t / 0.0035) + 0.6 * seno(f * 1.62, 0.05) * np.exp(-t / 0.002) + pa(ruido(t.size, rng), 4000) * np.exp(-t / 0.0012) * 0.5
    return orillas(pico(x, vel), 0.0002, 0.01)


# ── Bajos ─────────────────────────────────────────────────────

def bajo(rng, m, dur, vel=1.0, dedo=0.6):
    """Bajo eléctrico: cuerda modelada + refuerzo de la fundamental, con dedo o púa."""
    f = float(midi_hz(m))
    d = dur + 0.12
    x = cuerda(f, d, rng, t60=1.9, bril=0.34 + 0.3 * vel * dedo, pua=0.19, dureza=900 + 2600 * vel)
    t = eje(d)
    sub = seno(f, d) * np.exp(-t / 0.7) * np.minimum(1, t / 0.004)
    x = pb(x, 2300, 1) * 0.75 + sub[: x.size] * 0.62
    x = satura(x, 1.7, 0.12)
    e = np.where(t < dur, 1.0, np.exp(-(t - dur) / 0.022))
    return orillas(pico(pa(x * e, 32), vel), 0.0008, 0.02)


def bajo_sinte(rng, m, dur, vel=1.0, corte=420, env=1500, res=1.6, decae=0.14):
    """Bajo de sierra + cuadrada por filtro de escalera."""
    f = float(midi_hz(m))
    d = dur + 0.08
    t = eje(d)
    x = 0.55 * sierra(f, d, rng.random()) + 0.45 * pulso(f * 1.003, d, 0.46, rng.random()) + 0.5 * seno(f, d)
    y = escalera(x * 0.6, corte + env * vel * np.exp(-t / decae), res, 1.3)
    y = y + 0.35 * seno(f, d) * 0.6
    e = adsr(dur, 0.003, 0.12, 0.8, 0.07)
    return orillas(pico(satura(ajusta(e, y.size) * y, 1.6, 0.1), vel), 0.0008, 0.015)


def tuba(rng, m, dur, vel=1.0):
    """Tuba de banda: soplido, labio y campana."""
    f = float(midi_hz(m))
    d = dur + 0.1
    t = eje(d)
    fr = f * (1 - 0.03 * np.exp(-t / 0.02)) * (1 + 0.0025 * np.sin(TAU * 5.1 * t) * np.minimum(1, t / 0.4))
    x = sierra(fr, fase=rng.random())
    e = adsr(dur, 0.018, 0.12, 0.72, 0.08)
    e = ajusta(e, x.size)
    x = svf(x, 130 + f * 5.5 * e**1.5 * (0.6 + 0.6 * vel), 0.9)
    x = x + 0.5 * seno(fr)
    x = eq_campana(x, 240, 3, 1.1) * e + pbanda(ruido(t.size, rng), 200, 900) * np.exp(-t / 0.02) * 0.1
    return orillas(pico(satura(x, 1.7, 0.1), vel), 0.001, 0.02)


# ── Teclas ────────────────────────────────────────────────────

def rhodes(rng, m, dur, vel=0.7):
    """Piano eléctrico por FM: barra (1:1) + diapasón brillante (14:1) + respiración del pastilla."""
    f = float(midi_hz(m))
    d = dur + 0.35
    t = eje(d)
    k = np.clip((84 - m) / 40, 0.25, 1.2)
    ind = (0.25 + 1.5 * vel**1.6) * k * np.exp(-t / (0.35 + 0.5 * k))
    a = np.exp(-t / (0.7 + 1.3 * k))
    cuerpo = np.sin(TAU * f * t + ind * np.sin(TAU * f * t))
    det = np.sin(TAU * f * 1.0015 * t + 0.6 * ind * np.sin(TAU * f * 1.0015 * t + 0.4))
    dia = np.sin(TAU * f * t + (0.09 + 0.35 * vel**2) * np.exp(-t / 0.05) * np.sin(TAU * f * 14.0 * t)) if f * 15 < SR / 2 else 0 * t
    x = (0.65 * cuerpo + 0.35 * det + 0.35 * dia * np.exp(-t / 0.35)) * a
    golpe = pbanda(ruido(t.size, rng), 150, 700) * np.exp(-t / 0.008) * 0.12 * vel
    x = satura(x + golpe, 1 + 0.9 * vel, 0.15)
    e = np.where(t < dur, 1.0, np.exp(-(t - dur) / 0.07))
    return orillas(x * e * vel * np.minimum(1, t / 0.0015), 0.0005, 0.02)


def organo(rng, m, dur, vel=0.7, barras=(0.8, 0.5, 0.7, 0.25, 0.1, 0.15), sucio=1.0):
    """Órgano de barras; con `barras` planas suena a elevador."""
    f = float(midi_hz(m))
    d = dur + 0.03
    t = eje(d)
    rel = [0.5, 1.5, 1, 2, 3, 4]
    x = sum(g * np.sin(TAU * f * r * t + rng.uniform(0, 6)) for g, r in zip(barras, rel) if f * r < 9000)
    x = x / sum(barras) + pa(ruido(t.size, rng), 2500) * np.exp(-t / 0.0025) * 0.08 * sucio
    e = ajusta(adsr(dur, 0.006, 0.02, 0.95, 0.03), t.size)
    return orillas(satura(x, 0.6 + sucio * 0.8) * e * vel, 0.001, 0.008)


def marimba(rng, m, dur=0.5, vel=0.8, dura=0.5):
    f = float(midi_hz(m))
    d = 0.7 * np.clip(330 / f, 0.35, 1.5)
    t = eje(d)
    tau = 0.23 * np.clip(330 / f, 0.35, 1.5)
    x = np.sin(TAU * f * t) * np.exp(-t / tau)
    x += (0.22 + 0.25 * vel) * np.sin(TAU * f * 3.93 * t) * np.exp(-t / (tau * 0.22))
    x += 0.12 * dura * np.sin(TAU * f * 9.4 * t) * np.exp(-t / (tau * 0.08)) * (f * 9.4 < 15000)
    x += pbanda(ruido(t.size, rng), 500, 3500) * np.exp(-t / 0.0035) * 0.35 * dura
    # tela de la marimba chiapaneca: zumbido leve
    z = np.maximum(0, np.sin(TAU * f * t)) ** 6 * np.sin(TAU * f * 6 * t) * np.exp(-t / (tau * 0.6)) * 0.10
    return orillas(satura(x + z, 1.1) * vel, 0.0006, 0.04)


def vibra(rng, m, dur=0.8, vel=0.7, trem=5.2):
    f = float(midi_hz(m))
    d = dur + 0.5
    t = eje(d)
    x = np.sin(TAU * f * t) * np.exp(-t / 0.75) + 0.28 * np.sin(TAU * f * 4 * t) * np.exp(-t / 0.18) + 0.08 * np.sin(TAU * f * 10 * t) * np.exp(-t / 0.05) * (f * 10 < 16000)
    x *= 1 + 0.22 * np.sin(TAU * trem * t)
    e = np.where(t < dur, 1.0, np.exp(-(t - dur) / 0.12))
    return orillas(x * e * vel, 0.0008, 0.05)


# ── Cuerdas pulsadas ──────────────────────────────────────────

def _caja(x, tam=1.0):
    """Resonancias de la caja de una guitarra."""
    y = 0.62 * x
    for f, q, g in [(108, 9, 0.28), (205, 10, 0.32), (395, 9, 0.22), (620, 7, 0.16), (1150, 4, 0.18), (2300, 3, 0.16)]:
        y += g * reson(x, f * tam, q)
    return y


def requinto(rng, m, dur, vel=0.8, brillo=0.6, suelta=0.09, doble=False):
    """Requinto de nylon: cuerda modelada + caja + uña."""
    f = float(midi_hz(m))
    d = dur + 0.25
    t = eje(d)
    x = cuerda(f, d, rng, t60=1.35 * np.clip(330 / f, 0.5, 1.4), bril=0.5 + 0.28 * brillo * vel, pua=0.11, dureza=1800 + 5200 * vel * brillo)
    if doble:  # bajo sexto / doce cuerdas: segunda cuerda apenas desafinada
        y = cuerda(f * 2 ** (rng.uniform(5, 8) / 1200), d, rng, t60=1.2, bril=0.62, pua=0.14, dureza=6000)
        x = 0.6 * x + 0.55 * en(0.004, y)[: x.size]
    x = _caja(x, 1.12)
    una = pbanda(ruido(t.size, rng), 1800, 6000) * np.exp(-t / 0.002) * 0.12 * vel
    x = x + una
    e = np.where(t < dur, 1.0, np.exp(-(t - dur) / suelta))
    return orillas(pico(pa(x, 90) * e, vel), 0.0006, 0.03)


def rasgueo(rng, notas_, dur, vel=0.8, abajo=True, abre=0.016, apagado=False):
    ms = sorted(notas_, reverse=not abajo)
    xs = []
    for i, m in enumerate(ms):
        y = requinto(rng, m, 0.03 if apagado else dur, vel * (0.75 + 0.25 * rng.random()), 0.8, 0.02 if apagado else 0.05)
        xs.append(en(i * abre / max(1, len(ms) - 1) + rng.uniform(0, 0.001), y))
    return suma(*xs) / np.sqrt(len(ms))


# ── Viento y lengüetas ────────────────────────────────────────

def _metal(rng, f, dur, vel, brillo, ataque, vib=1.0, resbala=0.0):
    d = dur + 0.09
    t = eje(d)
    inicio = 1 - (0.035 + resbala) * np.exp(-t / (0.022 + resbala * 0.35))
    v = 1 + vib * 0.006 * np.sin(TAU * (5.3 + rng.uniform(-0.3, 0.3)) * t + rng.uniform(0, 6)) * np.clip((t - 0.16) / 0.25, 0, 1)
    fr = f * inicio * v * (1 + rng.uniform(-0.0025, 0.0025))
    e = ajusta(adsr(dur, ataque, 0.09, 0.78, 0.075, 2.5), t.size)
    x = 0.8 * sierra(fr, fase=rng.random()) + 0.25 * pulso(fr, ancho=0.22, fase=rng.random())
    # el metal abre los armónicos con el soplido
    c = f * (1.1 + brillo * (3.2 + 7 * vel) * e**1.7 * (0.72 + 0.55 * np.exp(-t / 0.055)))
    x = svf(x, np.minimum(c, 11000), 0.85)
    return x * e + pbanda(ruido(t.size, rng), 1200, 5000) * np.exp(-t / 0.018) * 0.03


def trompeta(rng, m, dur, vel=0.85, seccion=2, vib=1.0, resbala=0.0, sordina=False):
    """Trompetas de barrio: sección con pequeñas diferencias de afinación, ataque y vibrato."""
    f = float(midi_hz(m))
    xs = []
    for i in range(seccion):
        x = _metal(rng, f * 2 ** (rng.uniform(-6, 6) / 1200), dur, vel, 1.0, 0.014 + rng.uniform(0, 0.008), vib, resbala)
        xs.append(paneo(en(rng.uniform(0, 0.010), x), (i / max(1, seccion - 1) - 0.5) * 0.7 if seccion > 1 else 0))
    x = suma(*xs) / np.sqrt(seccion)
    x = eq_campana(x, 1250, 3.0, 1.1)
    x = eq_campana(x, 3300, -2.0, 1.0)
    if sordina:
        x = pa(x, 520, 1)
        x = eq_campana(x, 1700, 7, 2.2)
        x = pb(x, 5200, 2)
    x = pa(x, 160, 2)
    return orillas(satura(x * 0.8, 1.35) * vel, 0.001, 0.015)


def trombon(rng, m, dur, vel=0.85, seccion=2, resbala=0.0):
    f = float(midi_hz(m))
    xs = [paneo(en(rng.uniform(0, 0.012), _metal(rng, f * 2 ** (rng.uniform(-7, 7) / 1200), dur, vel, 1.35, 0.02, 0.5, resbala)), (i - (seccion - 1) / 2) * 0.35) for i in range(seccion)]
    x = suma(*xs) / np.sqrt(seccion)
    x = eq_campana(x, 520, 2.5, 1.0)
    x = pb(pa(x, 75, 2), 6500, 1)
    return orillas(satura(x * 0.9, 1.6, 0.08) * vel, 0.001, 0.02)


def acordeon(rng, m, dur, vel=0.8, musette=7.0, registro=(1.0, 0.0, 0.35)):
    """Lengüetas: dos por nota apenas desafinadas (+octava), fuelle y botón."""
    f = float(midi_hz(m))
    d = dur + 0.045
    t = eje(d)
    fuelle = 1 + 0.035 * np.sin(TAU * 5.6 * t + rng.uniform(0, 6)) * np.clip(t / 0.25, 0, 1)
    def lengua(ff, w):
        fr = ff * (1 - 0.012 * np.exp(-t / 0.014))
        return pulso(fr, ancho=w, fase=rng.random())
    c = musette / 2 / 1200
    x = registro[0] * (0.55 * lengua(f * 2**c, 0.21) + 0.55 * lengua(f * 2**-c, 0.24))
    if registro[1]:
        x = x + registro[1] * lengua(f / 2, 0.2)
    if registro[2]:
        x = x + registro[2] * lengua(f * 2 * 2 ** (2.0 / 1200), 0.28)
    x = pb(x, 5200, 2)
    x = eq_campana(eq_campana(x, 880, 3.5, 1.2), 2400, 2.5, 1.4)
    x = pa(x, 170, 2)
    e = ajusta(adsr(dur, 0.014, 0.07, 0.82, 0.04, 2), t.size)
    boton = pbanda(ruido(t.size, rng), 900, 4500) * np.exp(-t / 0.003) * 0.12
    return orillas(satura((x * e * fuelle) * 0.5, 1.2) * vel + boton * vel, 0.0008, 0.01)


def flauta(rng, m, dur, vel=0.8, aire=0.25, vib=1.0, resbala=0.0, desde=None):
    """Ocarina / flauta de carrizo: senoide con soplido, ataque de aire y vibrato que llega tarde."""
    f = float(midi_hz(m))
    d = dur + 0.07
    t = eje(d)
    fr = np.full(t.size, f)
    if desde is not None:
        fr = f * (float(midi_hz(desde)) / f) ** np.exp(-t / 0.028)
    fr = fr * (1 + vib * 0.008 * np.sin(TAU * 5.4 * t) * np.clip((t - 0.12) / 0.2, 0, 1) - (0.03 + resbala) * np.exp(-t / 0.018))
    x = seno(fr) + 0.16 * seno(fr * 2, fase=0.7) + 0.09 * seno(fr * 3) + 0.03 * seno(fr * 4)
    n = ruido(t.size, rng)
    s = svf(n, np.clip(fr * 1.0, 100, 12000), 6, 'banda') * 1.2 + pbanda(n, 2200, 7000) * 0.28
    e = ajusta(adsr(dur, 0.022, 0.08, 0.86, 0.06, 2), t.size)
    chif = pbanda(ruido(t.size, rng), 1200, 6000) * np.exp(-t / 0.014) * 0.35
    return orillas((x * 0.75 + s * aire * 2) * e * vel + chif * aire * vel, 0.001, 0.015)


def frase(rng, notas_, forma='sierra', corte=2600, env=1800, res=1.2, drive=1.4, glide=0.03, vib=0.5, decae=0.2, det=7, sub=0.0, sost=0.8):
    """Voz monofónica con portamento. notas_ = [(t, dur, midi, vel, liga)…] en segundos, ordenadas."""
    fin = max(t + d for t, d, *_ in notas_) + 0.15
    n = muestras(fin)
    fr = np.zeros(n)
    amp = np.zeros(n)
    cor = np.zeros(n)
    f_ant = None
    for k, (t0, d, m, v, liga) in enumerate(notas_):
        i = muestras(t0)
        j = muestras(notas_[k + 1][0]) if k + 1 < len(notas_) else n
        tt = np.arange(j - i) / SR
        f = float(midi_hz(m))
        g = glide * (2.2 if liga else 1.0)
        if f_ant is None or not (liga or glide > 0.02):
            fr[i:j] = f
        else:
            fr[i:j] = f * (f_ant / f) ** np.exp(-tt / (g / 2.5))
        fr[i:j] *= 1 + vib * 0.006 * np.sin(TAU * 5.5 * tt) * np.clip((tt - 0.14) / 0.2, 0, 1)
        if k == 0:
            fr[:i] = f
        f_ant = f
        e = ajusta(adsr(d, 0.004, 0.1, sost, 0.05), j - i) * v
        if liga and i > 0:
            e = np.maximum(e, amp[i - 1] * np.exp(-tt / 0.01))
        amp[i:j] = e
        cor[i:j] = corte + env * v * np.exp(-tt / decae)
    fr = np.maximum(fr, 20)
    c = det / 2 / 1200
    if forma == 'sierra':
        x = 0.5 * sierra(fr * 2**c, fase=rng.random()) + 0.5 * sierra(fr * 2**-c, fase=rng.random())
    elif forma == 'pulso':
        x = 0.6 * pulso(fr * 2**c, ancho=0.36, fase=rng.random()) + 0.4 * pulso(fr * 2**-c, ancho=0.5, fase=rng.random())
    else:
        x = triangulo(fr) + 0.2 * pulso(fr, ancho=0.5)
    if sub:
        x = x + sub * seno(fr / 2)
    y = escalera(x * 0.6, cor, res, drive)
    amp = pb(amp, 180, 1)
    return orillas(y * amp * 1.3, 0.001, 0.03)


def colchon(rng, ms, dur, vel=0.6, corte=900, abre=900, formas=3, det=11, ataque=0.25, suelta=0.4):
    """Colchón de sierras desafinadas, filtro lento, estéreo."""
    d = dur + suelta
    t = eje(d)
    L = np.zeros((2, t.size))
    for m in ms:
        f = float(midi_hz(m))
        for i in range(formas):
            c = (i / max(1, formas - 1) - 0.5) * det / 600
            p = (i / max(1, formas - 1) - 0.5) * 1.6
            L += paneo(sierra(f * 2 ** (c * rng.uniform(0.8, 1.2)), d, rng.random()), np.clip(p, -1, 1))
    L /= np.sqrt(len(ms) * formas)
    fc = corte + abre * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5
    L = svf(L, fc, 0.8)
    e = ajusta(adsr(dur, ataque, 0.2, 0.9, suelta, 2), t.size)
    return orillas(pa(L, 130, 1) * e * vel * 0.5, 0.002, 0.03)


# ── Voz por formantes ─────────────────────────────────────────
# F1..F4 (Hz) de vocales en español, voz media.
VOCALES = {
    'a': (760, 1330, 2550, 3500), 'e': (470, 1880, 2560, 3500), 'i': (300, 2250, 2950, 3600),
    'o': (480, 900, 2450, 3300), 'u': (330, 760, 2300, 3200), 'm': (260, 1050, 2200, 3200),
    'x': (520, 1450, 2450, 3400),
}


def voz(rng, f0, vocales, escala=1.0, aire=0.08, aspereza=0.0, brillo=1.0, amp=None, q=9.0, subarm=0.0):
    """
    f0: curva (Hz por muestra). vocales: [(t_rel 0..1, 'a')…] y se interpola entre formantes.
    escala: tamaño del tracto (1.25 = chiquito, 0.8 = grandote). aspereza: gruñido.
    """
    n = f0.size
    j = pb(rng.standard_normal(n), 30, 1)
    j = j / (np.std(j) + 1e-9)
    f = f0 * (1 + 0.006 * j + aspereza * 0.05 * pb(rng.standard_normal(n), 140, 1) * 8)
    ph = np.cumsum(f) / SR
    # pulso glotal: sierra suavizada + algo de pulso angosto
    g = pb(sierra(f), 3200 * brillo, 1) * 0.8 + 0.25 * pulso(f, ancho=0.12)
    if subarm:
        g = g * (1 + subarm * np.sign(np.sin(np.pi * ph)))
    if aspereza:
        g = g * (1 + aspereza * 0.9 * np.sin(TAU * 0.5 * ph + 0.5 * j)) + aspereza * 0.25 * ruido(n, rng)
    g = g + aire * ruido(n, rng) * (0.6 + 0.4 * np.sin(TAU * ph))
    u = np.linspace(0, 1, n)
    xs = [p for p, _ in vocales]
    y = np.zeros(n)
    for k, (gan, qq) in enumerate([(1.0, 0.75), (0.72, 1.0), (0.38, 1.3), (0.2, 1.5)]):
        fk = np.exp(np.interp(u, xs, [np.log(VOCALES[v][k] * escala) for _, v in vocales]))
        fk = np.clip(fk, 120, 15000)
        y += (1 if k % 2 == 0 else -1) * gan * svf(g, fk, q * qq * 0.8, 'banda')
    y += 0.08 * pb(g, 500, 1)
    if amp is not None:
        y = y * amp
    return y


def grito(rng, m=55, dur=0.2, vocales=((0, 'e'), (1, 'i')), gente=7, vel=0.9, caida=0.8):
    """¡Hey! de barrio: varias gargantas a la vez."""
    out = []
    for i in range(gente):
        d = dur * rng.uniform(0.85, 1.15)
        t = eje(d + 0.06)
        f = float(midi_hz(m + rng.choice([0, 0, 0, 12, -5]) + rng.uniform(-0.7, 0.7)))
        fr = f * (1 + 0.12 * np.sin(np.pi * np.clip(t / d, 0, 1)) - (1 - caida) * np.clip(t / d, 0, 1) ** 2)
        e = ajusta(adsr(d, 0.02, 0.05, 0.85, 0.06), t.size)
        x = voz(rng, fr, vocales, rng.uniform(0.92, 1.12), 0.2, 0.35, 1.3, e, 7)
        out.append(paneo(en(rng.uniform(0, 0.022), x), rng.uniform(-0.8, 0.8)))
    x = suma(*out)
    return orillas(pico(satura(pa(x, 220) * 0.5, 1.8), vel), 0.001, 0.03)


# ── Tornamesa ─────────────────────────────────────────────────

def rayon(rng, patron, fuente=None, vel=0.8):
    """
    Scratch: se lee una grabación propia hacia adelante y hacia atrás.
    patron = [(dur, desde, hasta, abierto)…]; desde/hasta en 0..1 de la fuente.
    """
    if fuente is None:
        d = 0.42
        t = eje(d)
        f = 210 * (1 + 0.25 * np.sin(np.pi * t / d))
        fuente = voz(rng, f, [(0, 'u'), (0.25, 'a'), (0.6, 'a'), (1, 'e')], 1.0, 0.5, 0.2, 1.4) + 0.5 * pbanda(ruido(t.size, rng), 900, 5000)
        fuente = pico(satura(fuente * 0.7, 2.2))
    n = fuente.size
    partes = []
    for dur, a, b, abierto in patron:
        m = muestras(dur)
        u = np.linspace(0, 1, m)
        p = a + (b - a) * (0.5 - 0.5 * np.cos(np.pi * u))
        pos = p * (n - 2)
        i = pos.astype(int)
        y = fuente[i] * (1 - (pos - i)) + fuente[i + 1] * (pos - i)
        v = np.abs(np.gradient(pos))
        y = y * np.clip(v * 1.4, 0, 1)
        partes.append(orillas(y, 0.002, 0.003) * abierto)
    x = np.concatenate(partes)
    x = pbanda(x, 260, 7000, 1)
    return orillas(pico(x, vel), 0.001, 0.005)


def subida(rng, dur, f1=300, f2=9000, vel=0.6, tono=True):
    """Riser: ruido que abre + tono que sube."""
    t = eje(dur)
    u = t / dur
    n = np.stack([ruido(t.size, rng), ruido(t.size, rng)])
    fc = f1 * (f2 / f1) ** u
    x = svf(n, fc, 2.2, 'banda') * 0.9
    if tono:
        s = sierra(110 * 2 ** (u * 2.0)) * 0.2 + sierra(110.7 * 2 ** (u * 2.0)) * 0.2
        x = x + svf(s, fc * 0.7, 1.2)
    return orillas(pico(x * u**1.6, vel), 0.01, 0.006)


def chiflido(rng, pts, dur, vel=0.7, aire=0.12):
    """Chiflido con los labios. pts = [(t, midi)…]."""
    t = eje(dur)
    m = np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
    m = pb(np.concatenate([np.full(2000, m[0]), m]), 28, 1)[2000:]
    fr = midi_hz(m) * (1 + 0.004 * np.sin(TAU * 6 * t))
    n = ruido(t.size, rng)
    x = seno(fr) + 0.05 * seno(fr * 2) + svf(n, fr, 9, 'banda') * aire * 4
    e = adsr(max(0.02, dur - 0.05), 0.018, 0.05, 0.9, 0.05)
    return orillas(x * ajusta(e, x.size) * vel, 0.002, 0.012)


def zampona(rng, ms, paso, vel=0.7, aire=0.35):
    """Silbato de afilador: escala rápida de carrizos (sonido de la calle)."""
    out = []
    for i, m in enumerate(ms):
        out.append(en(i * paso, flauta(rng, m, paso * (1.0 if i < len(ms) - 1 else 3.5), vel, aire, 0.6)))
    return suma(*out)
