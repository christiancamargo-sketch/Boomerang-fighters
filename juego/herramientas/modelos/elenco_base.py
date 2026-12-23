"""
BASE DEL ELENCO: una Figura = huesos + piezas esculpidas + calcas.
Cada pieza es un SDF en coordenadas del modelo ya parado (frente = +Z, metros reales
del juego) y va pegada a UN hueso; el juego junta todo en una sola malla con piel, así
un jefe con 40 piezas animadas cuesta una llamada de dibujo.
"""
import os
import pickle
import numpy as np
from multiprocessing import get_context
from kit import *
import fast_simplification
from skimage import measure

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
CACHE = os.environ.get('ELENCO_CACHE', os.path.join('/tmp', 'gorrazo_elenco'))
_TAREAS = []


def spline(pts, rs, k=0, n=6):
    """Tubo por una curva suave (Catmull-Rom)."""
    p = np.array(pts, float); r = np.array(rs, float); Q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); R = np.r_[r[0], r, r[-1]]; A, B2 = [], []
    for i in range(1, len(Q) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            f = lambda a, b, c, d: .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
            A.append(f(*Q[i - 1:i + 3])); B2.append(max(.004, f(*R[i - 1:i + 3])))
    A.append(p[-1]); B2.append(r[-1])
    return polycapsule(A, B2, k)


def cono(c, r0, r1, h, r=.02, axis=1):
    """Cono truncado de cantos suaves: r0 abajo, r1 arriba, h = media altura."""
    c = np.asarray(c, float); o = [i for i in range(3) if i != axis]
    cs = 2 * h / np.hypot(2 * h, r0 - r1)
    def f(P):
        Q = P - c; t = np.clip((Q[:, axis] + h) / (2 * h), -.2, 1.2)
        d = (np.linalg.norm(Q[:, o], axis=1) - (r0 + (r1 - r0) * t)) * cs + r; y = np.abs(Q[:, axis]) - h + r
        return np.minimum(np.maximum(d, y), 0) + np.hypot(np.maximum(d, 0), np.maximum(y, 0)) - r
    return f


def anillo(c, R, h, e, r=.01, axis=1):
    """Banda: cilindro hueco de radio medio R, media altura h y medio grueso e."""
    c = np.asarray(c, float); o = [i for i in range(3) if i != axis]
    def f(P):
        Q = P - c; d = np.abs(np.linalg.norm(Q[:, o], axis=1) - R) - e + r; y = np.abs(Q[:, axis]) - h + r
        return np.minimum(np.maximum(d, y), 0) + np.hypot(np.maximum(d, 0), np.maximum(y, 0)) - r
    return f


def prisma(d2, z0, h, r=.02):
    """Extruye un campo 2D d2(x, y) a lo largo de Z (centro z0, media altura h) con canto redondo."""
    def f(P):
        d = d2(P[:, 0], P[:, 1]) + r; y = np.abs(P[:, 2] - z0) - h + r
        return np.minimum(np.maximum(d, y), 0) + np.hypot(np.maximum(d, 0), np.maximum(y, 0)) - r
    return f


def caja2(cx, cy, hx, hy, r=0):
    def f(x, y):
        a = np.abs(x - cx) - hx + r; b = np.abs(y - cy) - hy + r
        return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - r
    return f


def limites(f, c=(0, 1.6, 0), R=3.2, paso=.16):
    """Caja que contiene la forma (muestreo grueso y luego fino)."""
    c = np.asarray(c, float)
    for p in (paso, paso * .45):
        lo, hi = c - R, c + R
        ax = [np.arange(lo[i], hi[i] + p, p) for i in range(3)]
        X = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
        d = np.concatenate([f(X[i:i + 300000]) for i in range(0, len(X), 300000)])
        S = X[d < p * .95]
        if len(S) == 0: raise ValueError('forma vacía o fuera de rango')
        lo, hi = S.min(0) - p * .55, S.max(0) + p * .55
        c = (lo + hi) / 2; R = np.max(hi - lo) / 2 + p * .1
        if p < paso: break
        if np.prod((2 * R / (paso * .45)) * np.ones(3)) > 2.2e6: break
    return lo, hi


# Presupuesto: qué tanto se reducen los triángulos pedidos (el pack completo no debe pasar de 900 KB).
PRESUP = dict(borrabardas=.57, zumbona=.61, espresso=.52, cabra=.56, copiadora=.60, generico=.69, copia=.60, escudo=.60, dron=.62, rociador=.66, caja=.68, comun=.9, muneco=.62, tinta=.60, carrito=.64, blanco=.70, marca=.66)


def malla(f, lo, hi, step, tris, color, rough):
    """Como kit.sculpt, pero insiste con la simplificación hasta llegar a los triángulos pedidos."""
    dims = np.ceil((hi - lo) / step).astype(int) + 1; ax = [lo[i] + np.arange(dims[i]) * step for i in range(3)]
    X = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    vals = np.concatenate([f(X[i:i + 400000]) for i in range(0, len(X), 400000)]).reshape(dims)
    if vals.min() > 0 or vals.max() < 0: raise ValueError('la forma no cruza la caja')
    v0, f0, _, _ = measure.marching_cubes(vals, 0.0, spacing=(step,) * 3, gradient_direction='ascent'); v0 = v0 + lo; v, fc = v0, f0
    if len(f0) > tris:
        r = np.random.default_rng(1); v, fc = v0 + r.normal(0, .002 * step, v0.shape), f0                       # una nada de ruido: las caras planas perfectas se atoran al simplificar
        for agg in (3, 5, 7, 7):
            v, fc = fast_simplification.simplify(v.astype(np.float32), fc.astype(np.int32), target_count=int(tris), agg=agg); v = v.astype(float)
            if len(fc) <= tris * 1.05: break
    for _ in range(4):
        g = grad(f, v, 1e-3); d = f(v); v = v - np.clip(d / np.maximum((g * g).sum(1), .05), -step, step)[:, None] * g
    n = grad(f, v, 1e-3); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    a = np.cross(v[fc[:, 1]] - v[fc[:, 0]], v[fc[:, 2]] - v[fc[:, 0]]); ok = np.linalg.norm(a, axis=1) > 1e-10; fc, a = fc[ok], a[ok]
    fl = (a * (n[fc[:, 0]] + n[fc[:, 1]] + n[fc[:, 2]])).sum(1) < 0; fc[fl] = fc[fl][:, ::-1]
    return Mesh(v, fc, n, srgb(color) if isinstance(color, str) else color, rough)


def _haz(i):
    f, res, paso, tris, color, rough, lim = _TAREAS[i]
    lo, hi = lim if lim is not None else limites(f)
    st = paso or max(float(np.max(hi - lo)) / res, .0045)
    return malla(f, lo - st * 2, hi + st * 2, st, tris, color, rough)


class Figura:
    def __init__(s, id):
        s.id = id; s.huesos = []; s.H = {}; s.refs = []; s.calcas = []; s.t = []; s.meta = {}

    def hueso(s, n, padre, *pos):
        s.H[n] = np.array(pos, float); s.huesos.append([n, padre] + [round(float(x), 4) for x in pos]); return s.H[n]

    def pieza(s, n, f, b, color, rough=.4, tris=500, res=54, paso=None, espejo=None, inst=None, ao=None, luz=0, lim=None, tinte=None, grupo=None):
        """espejo: hueso del otro lado. inst: [(hueso, rotY[, escala, espejo])…] → la pieza está esculpida en el origen y se pone en cada hueso."""
        if ao is None: ao = 0 if luz else 1.0                                      # lo que brilla no lleva sombra pintada, salvo que se pida
        s.t.append(dict(n=n, f=f, b=b, color=color, rough=rough, tris=tris, res=res, paso=paso, espejo=espejo, inst=inst, ao=ao, luz=luz, lim=lim, tinte=tinte, grupo=grupo))

    def suelta(s, n, f, color, rough=.4, tris=300, res=44, **k):
        """Malla suelta (proyectiles, hojas…): se esculpe en el origen pero no forma parte del cuerpo."""
        s.pieza(n, f, None, color, rough, tris, res, **{'ao': 0, **k})

    def ref(s, malla, b, esc=1.0, color=None, rough=None, x=0, luz=0, ry=0):
        """Pone una malla común (esculpida en el origen) en un hueso."""
        e = dict(m=malla, b=b, l=1)
        if esc != 1: e['s'] = round(float(esc), 4)
        if color: e['c'] = color
        if rough is not None: e['r'] = rough
        if x: e['x'] = 1
        if luz: e['z'] = luz
        if ry: e['ry'] = round(float(ry), 4)
        s.refs.append(e)

    def ojos(s, padre, x, y, z, r, iris='#ffb12a', parp='#8d8f96', pup=1.0, uno=False, bajo=False, pupila='comun/pupila'):
        """Par de ojos con volumen: huesos ojoL/R (mirada), parpL/R (párpado de arriba) y bajoL/R."""
        for q, sg in ((('L', 1), ('R', -1)) if not uno else (('L', 0 if uno is True else uno),)):
            for h in ('ojo', 'parp') + (('bajo',) if bajo else ()): s.hueso(h + q, padre, x * sg, y, z)
            k = r / .1
            s.ref('comun/ojo', 'ojo' + q, k); s.ref('comun/iris', 'ojo' + q, k, iris); s.ref(pupila, 'ojo' + q, k); s.ref('comun/brillo', 'ojo' + q, k)
            s.ref('comun/parpado', 'parp' + q, k, parp)
            if bajo: s.ref('comun/parpado', 'bajo' + q, k * .985, parp)

    def calca(s, n, f, b, c, d, w, h, k, nu=5, nv=4, up=(0, 1, 0), off=.006, espejo=None, lejos=1.0, inst=None, cara=False):
        """Calca pegada a la superficie f (o plana si f es None), vista desde la dirección d."""
        c = np.asarray(c, float); d = np.asarray(d, float); d /= np.linalg.norm(d); up = np.asarray(up, float)
        x = np.cross(up, d); x /= np.linalg.norm(x); y = np.cross(d, x)
        if f is None: nu = nv = 1
        U, W = np.meshgrid(np.linspace(-1, 1, nu + 1), np.linspace(-1, 1, nv + 1), indexing='ij'); u, v = U.ravel(), W.ravel()
        P = c + np.outer(u * w / 2, x) + np.outer(v * h / 2, y); N = np.repeat(d[None], len(P), 0)
        if f is not None:
            t = raycast(f, P + d * lejos, np.repeat(-d[None], len(P), 0), tmax=lejos * 2 + 1.5, it=140)
            if np.isnan(t).any():
                print('   ojo: calca', n, 'se sale de la forma en', int(np.isnan(t).sum()), 'puntos'); t = np.where(np.isnan(t), np.nanmedian(t), t)
            P = P + d * (lejos - t)[:, None]; N = grad(f, P); N /= np.linalg.norm(N, axis=1, keepdims=True)
        F = []; ix = lambda i, j: i * (nv + 1) + j
        for i in range(nu):
            for j in range(nv): F += [[ix(i, j), ix(i + 1, j), ix(i + 1, j + 1)], [ix(i, j), ix(i + 1, j + 1), ix(i, j + 1)]]
        F = np.array(F); g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        if (g * N[F[:, 0]]).sum() < 0: F = F[:, ::-1]
        m = Mesh(P + N * off, F, N, None, .5, np.stack([(u + 1) / 2, (1 - v) / 2], 1))
        s.calcas.append(dict(n=n, m=m, b=b, k=k, espejo=espejo, inst=inst, cara=cara))

    def esculpe(s, procs=2):
        """Esculpe todo; regresa (mallas, meta)."""
        global _TAREAS
        kp = PRESUP.get(s.id, 1)
        _TAREAS = [(q['f'], q['res'], q['paso'], max(80, int(q['tris'] * kp)), q['color'], q['rough'], q['lim']) for q in s.t]
        with get_context('fork').Pool(procs) as p: M = p.map(_haz, range(len(_TAREAS)), chunksize=1)
        out = {}; pz = []
        fijos = [q['f'] for q in s.t if not q['inst'] and q['b'] and q['ao'] > 0] + [mirror2(q['f']) for q in s.t if q['espejo'] and q['ao'] > 0]
        for q, m in zip(s.t, M):
            if q['ao'] > 0:
                esc = q['f'] if q['b'] is None else union(*fijos) if not q['inst'] else union(*[z['f'] for z in s.t if z['inst'] and z['grupo'] == q['grupo']])
                m.ao(esc, .85 * q['ao'], steps=((.03, 1.0), (.08, .8), (.16, .55), (.30, .32), (.5, .18)), lo=.38)
            if q['tinte']:
                for fn in (q['tinte'] if isinstance(q['tinte'], (list, tuple)) else [q['tinte']]): m.tint(fn)
            k = f"{s.id}/{q['n']}"; out[k] = m
            if q['inst']:
                for it in q['inst']:
                    b, ry, esc, esp = (list(it) + [0, 1, 0][len(it) - 1:])[:4]
                    e = dict(m=k, b=b, l=1)
                    if ry: e['ry'] = round(float(ry), 4)
                    if esc != 1: e['s'] = esc
                    if esp: e['x'] = 1
                    if q['luz']: e['z'] = q['luz']
                    pz.append(e)
            elif q['b'] is None: continue
            else:
                e = dict(m=k, b=q['b'])
                if q['luz']: e['z'] = q['luz']
                pz.append(e)
                if q['espejo']: pz.append({**e, 'b': q['espejo'], 'x': 1})
        cz = []
        for q in s.calcas:
            k = f"{s.id}/c_{q['n']}"; out[k] = q['m']; e = dict(m=k, b=q['b'], k=q['k'])
            if q['cara']: e['cara'] = 1
            if q['inst']: cz += [{**e, 'b': it[0], 'l': 1, 'ry': round(float(it[1]), 4)} for it in q['inst']]
            else:
                cz.append(e)
                if q['espejo']: cz.append({**e, 'b': q['espejo'], 'x': 1})
        meta = dict(h=s.huesos, p=pz + s.refs, c=cz, **s.meta)
        print(f"  {s.id}: {len(out)} mallas, {sum(len(m.f) for m in out.values())} tri únicos")
        return out, meta


def mirror2(f):
    return lambda P: f(P * [-1, 1, 1])


FIGURAS = {}
def figura(fn): FIGURAS[fn.__name__] = fn; return fn


def corre(ids, salida, procs=2):
    """Vuelve a esculpir ids (o todos) y empaca el elenco completo con lo que haya en caché."""
    os.makedirs(CACHE, exist_ok=True)
    for k in (ids or FIGURAS):
        F = Figura(k); FIGURAS[k](F); r = F.esculpe(procs)
        with open(os.path.join(CACHE, k + '.pkl'), 'wb') as h: pickle.dump(r, h)
    M, E = {}, {}
    for k in FIGURAS:
        q = os.path.join(CACHE, k + '.pkl')
        if not os.path.exists(q): print('  (falta esculpir', k, ')'); continue
        with open(q, 'rb') as h: m, e = pickle.load(h)
        M.update(m); E[k] = e
        kb = sum(len(x.v) * 14 + x.f.size * 2 + (len(x.v) * 4 if np.abs(x.uv).max() > 0 else 0) for x in m.values()) / 1024
        print(f'  {k}: {kb:.0f} KB')
    pack(salida, M, {'elenco': E})
    print('  json', round(os.path.getsize(salida + '.json') / 1024), 'KB')
