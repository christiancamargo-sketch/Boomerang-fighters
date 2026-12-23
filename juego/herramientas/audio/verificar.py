#!/usr/bin/env python3
"""
GORRAZO · verificación por medición (nadie escucha: se mide y se mira).
    python3 verificar.py CARPETA                 revisa todo lo empacado y deja PNG + tabla en CARPETA
    python3 verificar.py CARPETA --notas WAVDIR  además busca choques de armonía en las notas exportadas por musica.py --wav
Sale con código 1 si algo no cumple.
"""
import json
import os
import re
import subprocess
import sys
import numpy as np
import scipy.signal as sg
from dsp import *  # noqa: F401,F403

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402

FALLAS = []


def falla(msg):
    FALLAS.append(msg)
    print('   ✗', msg)


def espectro_ax(a, x, fmax=16000, nf=2048, piso=-125, tope=-35):
    a.specgram(x + 1e-9, NFFT=nf, Fs=SR, noverlap=int(nf * 0.75), cmap='magma', vmin=piso, vmax=tope)
    a.set_yscale('symlog', linthresh=200)
    a.set_ylim(35, fmax)


def hoja(items, ruta, cols=8, fmax=16000):
    n = len(items)
    rows = (n + cols - 1) // cols
    fig, ax = plt.subplots(rows * 2, cols, figsize=(cols * 2.3, rows * 2.4), squeeze=False, gridspec_kw=dict(height_ratios=[1, 1.5] * rows))
    for a in ax.flat:
        a.axis('off')
    for i, (nm, x) in enumerate(items):
        r, c = divmod(i, cols)
        m = x if x.ndim == 1 else x.mean(0)
        a = ax[r * 2][c]
        a.plot(np.arange(m.size) / SR, m, lw=0.4)
        a.set_ylim(-1, 1)
        a.set_xlim(0, m.size / SR)
        a.set_title(f'{nm} {m.size / SR:.2f}s', fontsize=7, pad=1)
        espectro_ax(ax[r * 2 + 1][c], m, fmax, 512 if m.size > 1500 else 128, -140, -45)
    plt.tight_layout(pad=0.3)
    plt.savefig(ruta, dpi=75)
    plt.close()


def ebur(ruta):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', ruta, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    f = p[p.rindex('Summary:'):]
    g = lambda k: float(re.search(k + r':\s+(-?[\d.]+|-inf)', f).group(1))
    return g('I'), g('LRA'), g('Peak')


def flujo(x, salto=441):
    f, t, S = sg.stft(x, SR, nperseg=1024, noverlap=1024 - salto, padded=False)
    M = np.log1p(1000 * np.abs(S))
    return np.maximum(0, np.diff(M, axis=1)).sum(axis=0), SR / salto


def tempo(x, esperado):
    o, fs = flujo(x)
    o = o - np.convolve(o, np.ones(50) / 50, 'same')
    ac = sg.fftconvolve(o, o[::-1])[o.size - 1:]
    r = {}
    for m in (0.5, 2 / 3, 1, 1.5, 2, 3, 4):
        b = esperado * m
        k = 60 / b * fs
        w = np.arange(int(k * 0.93), int(k * 1.07) + 2)
        r[m] = (60 * fs / (w[np.argmax(ac[w])]), ac[w].max() / ac[0])
    return r[1]


CROMA = 'C C# D Eb E F F# G Ab A Bb B'.split()


def croma(x, a=0, b=None):
    y = x[a:b]
    f, t, S = sg.stft(y, SR, nperseg=8192, noverlap=4096)
    P = np.abs(S) ** 2
    m = (f > 190) & (f < 2200)
    pc = (np.round(12 * np.log2(f[m] / 440) + 69).astype(int)) % 12
    C = np.zeros((12, P.shape[1]))
    for k in range(12):
        C[k] = P[m][pc == k].sum(axis=0)
    return C / (C.max(axis=0) + 1e-12)


def revisa_musica(m, carpeta):
    ruta = os.path.join(SALIDA, m['file'])
    x = decodifica(ruta)
    I, lra, tp = ebur(ruta)
    if m['type'] == 'stinger':
        dc = abs(x.mean(axis=1)).max()
        a = np.abs(x).max(axis=0)
        ini = np.argmax(a > a.max() * 0.05) / SR
        print(f"{m['name']:13s} {x.shape[1] / SR:6.2f} s  I {I:6.1f}  pico {tp:5.1f}  inicio {ini * 1000:4.0f} ms  {os.path.getsize(ruta) / 1024:4.0f} KB")
        if tp > -1.05:
            falla(f"{m['name']}: pico real {tp}")
        if dc > 0.002:
            falla(f"{m['name']}: DC {dc:.4f}")
        return x
    a, b = int(round(m['loopStart'] * SR)), int(round(m['loopEnd'] * SR))
    L = b - a
    loop = x[:, a:b]
    mono = loop.mean(axis=0)
    # costura: lo que suena al dar la vuelta contra lo que sonaría si el archivo siguiera derecho
    w = int(0.05 * SR)
    ref = x[:, b - w : b + w]
    vuelta = np.concatenate([x[:, b - w : b], x[:, a : a + w]], axis=1)
    err = a_db(np.sqrt(np.mean((ref - vuelta) ** 2)) / (np.sqrt(np.mean(ref**2)) + 1e-9))
    d = np.abs(np.diff(vuelta, axis=1)).max(axis=0)
    salto = d[w - 1] / (np.percentile(d, 99.5) + 1e-9)
    bpm, fuerza = tempo(mono, m['bpm'])
    ll = [lufs(loop[:, i : i + int(3 * SR)]) for i in range(0, L - int(3 * SR), int(SR))]
    corr = np.corrcoef(loop)[0, 1]
    graves = pb(loop, 120)
    cg = np.corrcoef(graves)[0, 1]
    T = tercios(loop)
    dif = T - REF
    dif -= np.average(dif, weights=np.interp(TERCIOS, [30, 80, 5000, 12500], [0.2, 1, 1, 0.3]))
    print(f"{m['name']:13s} {L / SR:6.2f} s  I {I:6.1f}  LRA {lra:4.1f}  pico {tp:5.1f}  DC {abs(loop.mean(axis=1)).max():.4f}  costura {err:6.1f} dB salto x{salto:.2f}  "
          f"tempo {bpm:6.1f}/{m['bpm']:.1f} ({fuerza:.2f})  corr {corr:.2f}/{cg:.2f}  corto {min(ll):.1f}..{max(ll):.1f}  {os.path.getsize(ruta) / 1024:4.0f} KB")
    print('              vs ref:', ' '.join(f'{int(f)}:{v:+.0f}' for f, v in zip(TERCIOS, dif)))
    if not -15.2 <= I <= -13.2:
        falla(f"{m['name']}: {I} LUFS")
    if tp > -1.0:
        falla(f"{m['name']}: pico real {tp} dBTP")
    if err > -13:  # lo que queda es ruido de códec: el mismo pasaje cae en otra trama del MP3
        falla(f"{m['name']}: costura {err:.1f} dB")
    if salto > 1.6:
        falla(f"{m['name']}: salto en la costura x{salto:.2f}")
    if abs(bpm - m['bpm']) > 1.5:
        falla(f"{m['name']}: tempo medido {bpm:.1f}")
    if min(ll) < -24:
        falla(f"{m['name']}: hueco de volumen {min(ll):.1f}")
    if cg < 0.85:
        falla(f"{m['name']}: graves fuera de fase {cg:.2f}")
    if np.abs(dif[3:24]).max() > 7:
        k = 3 + np.argmax(np.abs(dif[3:24]))
        falla(f"{m['name']}: balance en {TERCIOS[k]} Hz {dif[k]:+.1f} dB")

    comp = m['beats'] // 4
    fig, ax = plt.subplots(5, 1, figsize=(17, 15), gridspec_kw=dict(height_ratios=[1, 3, 1.5, 1.4, 1]))
    t = np.arange(L) / SR
    ax[0].plot(t[::20], loop[0][::20], lw=0.3)
    ax[0].plot(t[::20], loop[1][::20] * 0 + 0, lw=0.2)
    ax[0].set_xlim(0, L / SR)
    ax[0].set_ylim(-1, 1)
    ax[0].set_title(f"{m['name']}  {m['bpm']:.1f} bpm  {m['key']}")
    espectro_ax(ax[1], mono, 16000, 4096, -130, -40)
    ax[1].set_xlim(0, L / SR)
    C = croma(mono)
    ax[2].imshow(C, aspect='auto', origin='lower', extent=[0, L / SR, -0.5, 11.5], cmap='magma')
    ax[2].set_yticks(range(12), CROMA, fontsize=7)
    for q in ax[:3]:
        for k in range(comp + 1):
            q.axvline(k * L / SR / comp, color='c', lw=0.3 if k % 4 else 0.9, alpha=0.8)
    h = int(0.1 * SR)
    st = [lufs(np.roll(loop, -i, axis=1)[:, : int(0.8 * SR)]) for i in range(0, L - h, 4 * h)]
    ax[3].plot(np.arange(len(st)) * 0.4 + 0.4, st)
    ax[3].set_ylim(-26, -6)
    ax[3].set_xlim(0, L / SR)
    ax[3].grid(alpha=0.3)
    ax[4].bar(range(len(TERCIOS)), dif)
    ax[4].set_xticks(range(len(TERCIOS)), [f'{int(v)}' for v in TERCIOS], fontsize=7)
    ax[4].set_ylim(-9, 9)
    ax[4].grid(alpha=0.3)
    plt.tight_layout(pad=0.5)
    plt.savefig(os.path.join(carpeta, f"mus_{m['name']}.png"), dpi=70)
    plt.close()
    return x


def rebana(sp):
    """Corta el sprite ya decodificado, corrigiendo el retardo con el clic (igual que el motor)."""
    x = decodifica(os.path.join(SALIDA, sp['file']), mono=True)
    k = np.argmax(np.abs(x[: int((sp['click'] + 0.1) * SR)])) / SR
    corr = k - sp['click']
    out = {}
    for s in sp['sounds']:
        out[s['name']] = [x[int(round((o + corr) * SR)) : int(round((o + corr + d) * SR))] for o, d in s['v']]
    return out, corr, x


def lufs_100(x):
    y = estereo(ajusta(x, max(x.shape[-1], muestras(0.1))))
    from dsp import _k
    y = _k(y)
    m = muestras(0.1)
    c = np.concatenate([[0], np.cumsum((y**2).sum(axis=0))])
    return -0.691 + 10 * np.log10(np.max(c[m:] - c[:-m]) / m + 1e-12)


def revisa_sprites(man, carpeta):
    todo = {}
    for sp in man['sprites']:
        r, corr, x = rebana(sp)
        print(f"\n{sp['name']}: retardo del decodificador {corr * 1000:+.1f} ms, {x.size / SR:.1f} s, {os.path.getsize(os.path.join(SALIDA, sp['file'])) / 1024:.0f} KB")
        for s in sp['sounds']:
            fila = []
            for i, y in enumerate(r[s['name']]):
                a = np.abs(y)
                e = np.sqrt(np.convolve(y**2, np.ones(44) / 44, 'same'))
                lim = e.max() * 0.25
                ini = np.argmax(a > a.max() * 0.10) / SR * 1000
                at = np.argmax(e > lim) / SR * 1000
                X = np.abs(np.fft.rfft(y * np.hanning(y.size))) ** 2
                f = np.fft.rfftfreq(y.size, 1 / SR)
                cen = (X * f).sum() / X.sum()
                cel = lufs_100(y) - lufs_100(pa(y, 350, 4))
                fila.append((y.size / SR, ini, at, a.max(), abs(y.mean()), cen, lufs_100(y), cel))
                if cel > 8 and not s.get('loop'):
                    falla(f"{s['name']}[{i}]: en bocina de celular pierde {cel:.1f} dB")
                if ini > 10 and not s.get('loop'):
                    falla(f"{s['name']}[{i}]: arranca a {ini:.0f} ms")
                if a.max() > 1.0:
                    falla(f"{s['name']}[{i}]: pico {a.max():.2f}")
                if abs(y.mean()) > 0.01:
                    falla(f"{s['name']}[{i}]: DC {y.mean():.3f}")
                if a.max() < 0.1:
                    falla(f"{s['name']}[{i}]: casi mudo ({a.max():.2f})")
                if s.get('loop'):
                    v = np.concatenate([y[-400:], y[:400]])
                    dd = np.abs(np.diff(v))
                    if dd[399] > 2.0 * np.percentile(dd, 99):
                        falla(f"{s['name']}: costura del loop x{dd[399] / np.percentile(dd, 99):.1f}")
            q = np.array(fila)
            print(f"  {s['name']:20s} x{len(fila)}  {q[:, 0].mean():5.2f} s  ini {q[:, 1].max():4.1f} ms  25% {q[:, 2].max():5.1f} ms  pico {q[:, 3].max():.2f}  centro {q[:, 5].mean():6.0f} Hz  L100 {q[:, 6].mean():6.1f}  cel -{q[:, 7].mean():4.1f}  gain {a_db(s['gain']):+.0f} dB -> {q[:, 6].mean() + a_db(s['gain']):6.1f}")
            todo[s['name']] = (r[s['name']], s['gain'])
        if sp['name'] != 'voces':
            hoja([(f'{n}{i}', y) for n, v in r.items() for i, y in enumerate(v[:1])], os.path.join(carpeta, f"{sp['name']}.png"))
        else:
            hoja([(f'{n}{i}', y) for n, v in r.items() for i, y in enumerate(v[:2])], os.path.join(carpeta, f"{sp['name']}.png"), fmax=10000)
    return todo


def enmascara(fx_, musica, g_mus, g_fx=1.0):
    """¿Se oyen los sonidos clave encima de la música y entre ellos? Compara por tercio de octava los 80 ms más fuertes."""
    def nivel(x, g):
        m = muestras(0.08)
        c = np.concatenate([[0], np.cumsum(x**2)])
        i = int(np.argmax(c[m:] - c[:-m])) if x.size > m else 0
        return tercios(ajusta(x[i : i + m] * np.hanning(min(m, x.size - i)), m) * g)
    print('\nEnmascaramiento (bandas de 100 Hz a 10 kHz donde el efecto queda ≥ 0 dB sobre el percentil 75 de la música):')
    b = (TERCIOS >= 100) & (TERCIOS <= 10000)
    for pista in musica:
        x = musica[pista].mean(axis=0)
        m = muestras(0.08)
        r = np.random.default_rng(1)
        N = np.array([tercios(x[i : i + m] * np.hanning(m) * g_mus) for i in r.integers(0, x.size - m, 80)])
        p75 = np.percentile(N, 75, axis=0)
        fila = []
        for n in ('ko', 'ko_final', 'catch', 'throw', 'throw_fuerte', 'clank', 'dash', 'hit', 'recall', 'bounce_muro'):
            v, g = fx_[n]
            k = np.mean([(nivel(y, g * g_fx) - p75)[b] >= 0 for y in v])
            fila.append(f'{n} {k * 100:.0f}%')
            if n in ('ko', 'ko_final', 'catch', 'clank', 'hit') and k < 0.3:
                falla(f'{n} se pierde en {pista} ({k * 100:.0f}% de bandas)')
        print(f'  {pista:10s}', '  '.join(fila))
    # entre ellos: forma espectral parecida = se confunden
    ns = ['ko', 'catch', 'throw', 'dash', 'hit', 'clank', 'bounce_muro', 'bounce_metal', 'foe_ko', 'recall']
    V = {n: np.mean([nivel(y, 1.0) for y in fx_[n][0]], axis=0)[b] for n in ns}
    print('  parecido espectral (1 = igual):')
    for i, p in enumerate(ns):
        print('   ', f'{p:13s}', ' '.join(f'{np.corrcoef(V[p], V[q])[0, 1]:+.2f}' for q in ns[: i + 1]))


def choques(carpeta):
    """Busca segundas menores sostenidas entre líneas (nota contra nota) en la partitura exportada."""
    print('\nChoques de armonía (semitono entre voces que se enciman más de 0.12 s):')
    for f in sorted(os.listdir(carpeta)):
        if not f.endswith('.json'):
            continue
        with open(os.path.join(carpeta, f)) as h:
            d = json.load(h)
        N = sorted([(t, min(du, 3), int(m), b) for b, t, du, m in d['notas']])
        malos = {}
        for i, (t, du, m, b) in enumerate(N):
            for t2, du2, m2, b2 in N[i + 1 :]:
                if t2 >= t + du:
                    break
                enc = min(t + du, t2 + du2) - t2
                iv = abs(m - m2)
                if enc > 0.12 and iv % 12 in (1, 11) and iv < 26 and b != b2:
                    comp = int(t2 / d['comp']) + 1
                    malos.setdefault(comp, []).append(f'{b}:{CROMA[m % 12]}{m // 12 - 1}/{b2}:{CROMA[m2 % 12]}{m2 // 12 - 1}({enc:.2f}s)')
        tot = sum(len(v) for v in malos.values())
        print(f"  {f[:-5]:12s} {tot} de {len(N)} notas")
        for c, v in sorted(malos.items()):
            print(f'     compás {c}:', ', '.join(v[:7]), '…' if len(v) > 7 else '')


def main():
    carpeta = sys.argv[1]
    os.makedirs(carpeta, exist_ok=True)
    solo = [a for a in sys.argv[2:] if not a.startswith('--') and a != (sys.argv[sys.argv.index('--notas') + 1] if '--notas' in sys.argv else None)]
    with open(MANIFIESTO, encoding='utf-8') as f:
        man = json.load(f)
    mus = {}
    for m in man['music']:
        if solo and m['name'] not in solo:
            continue
        x = revisa_musica(m, carpeta)
        if m['type'] == 'music':
            mus[m['name']] = x
    if '--notas' in sys.argv:
        choques(sys.argv[sys.argv.index('--notas') + 1])
    if not solo:
        todo = revisa_sprites(man, carpeta)
        enmascara(todo, {k: v for k, v in mus.items() if k.startswith('batalla') or k in ('jefe', 'tension')}, 0.49 * 1.05, 0.81 * 1.55)  # los niveles de fábrica del motor
        tot = sum(os.path.getsize(os.path.join(SALIDA, f)) for f in os.listdir(SALIDA) if f.endswith('.mp3'))
        print(f'\nTotal de audio: {tot / 1e6:.2f} MB')
        if tot > 6e6:
            falla(f'presupuesto: {tot / 1e6:.2f} MB')
    print('\n' + ('TODO BIEN' if not FALLAS else f'{len(FALLAS)} FALLAS:\n  ' + '\n  '.join(FALLAS)))
    sys.exit(1 if FALLAS else 0)


if __name__ == '__main__':
    main()
