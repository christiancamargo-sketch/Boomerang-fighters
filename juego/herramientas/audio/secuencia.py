"""
GORRAZO · secuenciador y mezcla. Una Pista es un loop circular con buses; la mezcla fija el nivel
de cada bus por SONORIDAD medida (LUFS), no a ojo, y masteriza a −14 LUFS.
"""
import numpy as np
from instrumentos import *  # noqa: F401,F403

VEL = {'X': 1.0, 'x': 0.8, 'o': 0.62, '-': 0.36, ',': 0.24}


def lee(texto):
    """
    'g4:2 c5:2 r:1 c4+eb4+g4:4! d5:1, /e5:2' -> [(paso, dur, [midi…], vel, liga)…]
    ! = acento, , = suave, ' = corto, / al principio = ligada (portamento)
    """
    out, p = [], 0.0
    for tok in texto.split():
        if tok == '|':
            assert abs(p % 16) < 1e-6 or abs(p % 12) < 1e-6, f'compás mal contado antes de | en {texto!r}: {p}'
            continue
        liga = tok.startswith('/')
        tok = tok.lstrip('/')
        v, corto = 0.8, 1.0
        while tok[-1] in "!,'":
            if tok[-1] == '!':
                v = 1.0
            elif tok[-1] == ',':
                v = 0.55
            else:
                corto = 0.45
            tok = tok[:-1]
        n, d = tok.split(':')
        d = float(d)
        if n != 'r':
            out.append((p, d * corto, [nota(k) for k in n.split('+')], v, liga))
        p += d
    return out, p


class Pista:
    def __init__(s, nombre, bpm, compases, pasos=16, swing=0.5, semilla=1, tono='c'):
        s.nombre, s.pasos, s.compases, s.swing, s.tono = nombre, pasos, compases, swing, tono
        # duración redonda (múltiplo de 0.01 s): entera en 32000, 44100 y 48000 Hz
        s.dur = round(compases * 4 * 60 / bpm * 100) / 100
        s.bpm = compases * 4 * 60 / s.dur
        s.n = int(round(s.dur * SR))
        s.comp = s.dur / compases
        s.paso = s.comp / pasos
        s.rng = np.random.default_rng(semilla)
        s.buses, s.kit, s.golpes, s.notas = {}, {}, {}, []

    # tiempo en segundos de un compás (desde 1) y paso (desde 0), con swing de semicorchea
    def t(s, compas, paso=0.0):
        base = np.floor(paso / 2) * 2
        fr = paso - base
        w = 2 * s.swing if s.pasos == 16 else 1.0
        fr = fr * w if fr <= 1 else w + (fr - 1) * (2 - w)
        return (compas - 1) * s.comp + (base + fr) * s.paso

    def bus(s, b):
        if b not in s.buses:
            s.buses[b] = np.zeros((2, s.n))
        return s.buses[b]

    def pon(s, b, x, t, g=1.0, p=0.0):
        x = paneo(x, p) if x.ndim == 1 else (paneo(x, p) if p else x)
        y = s.bus(b)
        i = int(round(t * SR)) % s.n
        m = x.shape[-1]
        k = 0
        while k < m:
            c = min(m - k, s.n - i)
            y[:, i : i + c] += g * x[:, k : k + c]
            k += c
            i = 0

    # ── batería ──
    def pieza(s, nombre, fn, variantes=3, **kw):
        """Registra un golpe con variantes; se cachea por fuerza."""
        s.kit[nombre] = (fn, variantes, kw, {})

    def golpe(s, b, nombre, t, v=0.8, p=0.0, g=1.0):
        fn, nv, kw, mem = s.kit[nombre]
        q = max(0.15, round(v * 8) / 8)
        k = (q, int(s.rng.integers(nv)))
        if k not in mem:
            mem[k] = fn(np.random.default_rng([hash_estable(nombre), int(q * 8), k[1]]), vel=q, **kw)
        s.pon(b, mem[k], t, g * v / q, p)
        s.golpes.setdefault(nombre, []).append(t % s.dur)

    def ritmo(s, b, nombre, patron, compases, g=1.0, p=0.0, hum=0.0025, mueve=0.0):
        """patron: cadena de `pasos` caracteres por compás (varios compases = lista cíclica)."""
        ps = [patron] if isinstance(patron, str) else patron
        for i, c in enumerate(compases):
            pt = ps[i % len(ps)].replace('|', '').replace(' ', '')
            assert len(pt) == s.pasos, (nombre, pt, len(pt))
            for k, ch in enumerate(pt):
                if ch == '.':
                    continue
                v = VEL[ch] * s.rng.uniform(0.92, 1.04)
                s.golpe(b, nombre, s.t(c, k) + s.rng.normal(0, hum) * (k > 0) + mueve, min(v, 1.0), p, g)

    # ── notas ──
    def canta(s, b, fn, texto, compas, g=1.0, p=0.0, v=1.0, octava=0, hum=0.003, corta=0.96, tras=0, mueve=0.0, apunta=True, **kw):
        ns, largo = lee(texto)
        assert abs(largo % s.pasos) < 1e-6, f'{s.nombre}/{b}: {largo} pasos no llenan compases: {texto!r}'
        for q, d, ms, vel, _ in ns:
            c, r = divmod(q, s.pasos)
            t0 = s.t(compas + int(c), r)
            c2, r2 = divmod(q + d, s.pasos)
            t1 = s.t(compas + int(c2), r2)
            vv = float(np.clip(vel * v * s.rng.uniform(0.93, 1.05), 0.1, 1.0))
            for k, m in enumerate(ms):
                x = fn(s.rng, m + 12 * octava + tras, (t1 - t0) * corta, vel=vv, **kw)
                s.pon(b, x, t0 + abs(s.rng.normal(0, hum)) + mueve, g / np.sqrt(len(ms)), p)
                if apunta:
                    s.notas.append((b, t0 % s.dur, t1 - t0, m + 12 * octava + tras))
        return largo

    def frasea(s, b, texto, compas, g=1.0, p=0.0, v=1.0, octava=0, corta=0.92, **kw):
        """Línea monofónica continua (sintes con portamento)."""
        ns, _ = lee(texto)
        lin = []
        t00 = s.t(compas)
        for q, d, ms, vel, liga in ns:
            c, r = divmod(q, s.pasos)
            t0 = s.t(compas + int(c), r)
            c2, r2 = divmod(q + d, s.pasos)
            t1 = s.t(compas + int(c2), r2)
            lin.append((t0 - t00, (t1 - t0) * corta, ms[0] + 12 * octava, min(1.0, vel * v), liga))
            s.notas.append((b, t0 % s.dur, t1 - t0, ms[0] + 12 * octava))
        s.pon(b, frase(s.rng, lin, **kw), t00, g, p)

    # ── automatización ──
    def curva(s, pts, log=False):
        """pts = [(compás, valor)…] -> arreglo de n (compás 1 = inicio)."""
        x = [(c - 1) * s.comp for c, _ in pts]
        y = np.array([v for _, v in pts], float)
        t = np.arange(s.n) / SR
        return np.exp(np.interp(t, x, np.log(y))) if log else np.interp(t, x, y)

    def volumen(s, b, pts):
        s.buses[b] = s.bus(b) * pb(db(s.curva(pts)), 40, 1)

    def filtra(s, b, pts, q=0.8, modo='pb'):
        fc = s.curva(pts, True)
        s.buses[b] = circular(lambda z: svf(z, np.tile(fc, 2), q, modo), s.bus(b))

    def agacha(s, nombre, prof=6.0, suelta=0.16, ataque=0.004):
        """Envolvente de sidechain a partir de los golpes de una pieza."""
        g = np.zeros(s.n)
        m = muestras(suelta * 3)
        t = np.arange(m) / SR
        f = np.minimum(1, t / ataque) * np.exp(-np.maximum(0, t - 0.02) / (suelta * 0.55))
        for t0 in s.golpes.get(nombre, []):
            i = np.arange(m) + int(t0 * SR)
            np.maximum.at(g, i % s.n, f)
        return db(-prof * g)


def hash_estable(s):
    h = 2166136261
    for c in s.encode():
        h = ((h ^ c) * 16777619) & 0xFFFFFFFF
    return h


def mezcla(s, cfg, sala=None, eco=None, bombo='bombo', maestro=None, objetivo=-14.0, techo=-1.6, detalle=False):
    """
    cfg[bus] = dict(n=nivel relativo en LU, pa, pb, eq=[(f,g,q)], rev=dB, eco=dB, agacha=dB, comp=(umbral, ratio), sat, ancho)
    """
    mae = dict(iguala=0.45, tope=4.0, comp=(-16, 2.0), cinta=1.25, brillo=0.0)
    mae.update(maestro or {})
    rng = np.random.default_rng(777)
    ir = impulso(rng, **(sala or {}))
    seco = np.zeros((2, s.n))
    env_r = np.zeros((2, s.n))
    env_e = np.zeros((2, s.n))
    niveles = {}
    for b, x in s.buses.items():
        c = cfg[b]
        if c.get('pa'):
            x = circular(lambda z: pa(z, c['pa'], 2), x)
        if c.get('pb'):
            x = circular(lambda z: pb(z, c['pb'], 2), x)
        for f, g, q in c.get('eq', []):
            x = circular(lambda z: eq_campana(z, f, g, q), x)
        x = x * db(-16 - lufs(x))
        if c.get('sat'):
            x = satura(x * 1.0, c['sat'])
        if c.get('comp'):
            u, r = c['comp']
            x = circular(lambda z: comprime(z, u, r, 0.012, 0.13), x)
        if 'ancho' in c:
            x = ancho(x, c['ancho'])
        x = x * db(-18 + c['n'] - lufs(x))
        if c.get('agacha'):
            x = x * s.agacha(bombo, c['agacha'], c.get('suelta', 0.16))
        niveles[b] = c['n']
        seco += x
        if c.get('rev') is not None:
            env_r += x * db(c['rev'])
        if c.get('eco') is not None:
            env_e += x * db(c['eco'])
    if eco:
        e = eco_circular(env_e, eco['pasos'] * s.paso, eco.get('retro', 0.45), eco.get('corte', 3200), True, 7)
        seco += e
        env_r += e * 0.35
    rev = conv_circular(env_r, ir)
    rev = circular(lambda z: eq_campana(pa(z, 220, 1), 350, -3, 0.8), rev)
    if bombo in s.golpes:
        rev = rev * s.agacha(bombo, 3.0, 0.14)
    m = seco + rev
    return maestriza(m, mae, objetivo, techo, detalle)


def maestriza(m, mae, objetivo=-14.0, techo=-1.6, detalle=False, circ=True):
    C = circular if circ else (lambda f, x, v=2: f(x))
    m = C(lambda z: pa(z, 30, 2), m)
    if circ:
        m = mono_graves(ancho(m, 1.3), 130)
    if mae.get('iguala'):
        m, g = iguala(m, mae['iguala'], mae.get('tope', 4.0))
        if detalle:
            print('   EQ maestro (dB):', ' '.join(f'{int(f)}:{v:+.1f}' for f, v in list(zip(TERCIOS, g))[::3]))
    m = m * db(-16 - lufs(m))
    u, r = mae.get('comp', (-16, 2.0))
    m = C(lambda z: comprime(z, u, r, 0.02, 0.16, 8, pa_lateral=90), m)
    m = m * db(-14 - lufs(m))
    if mae.get('cinta'):
        m = satura(m * 0.9, mae['cinta']) / 0.9
    if mae.get('brillo'):
        m = C(lambda z: eq_repisa(z, 7500, mae['brillo']), m)
    m = m * db(objetivo - lufs(m))
    for _ in range(4):
        y = recorta_suave(m, db(techo + 1.2), 0.8)
        y = C(lambda z: limita(z, techo), y)
        e = objetivo - lufs(y)
        if abs(e) < 0.08:
            break
        m = m * db(e)
    if detalle:
        print(f'   maestro: {lufs(y):.2f} LUFS, {pico_real(y):.2f} dBTP')
    return y
