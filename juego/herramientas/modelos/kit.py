"""
KIT DE ESCULTURA PARA GORRAZO
Formas suaves tipo juguete de vinil hechas con campos de distancia (SDF):
se define la forma con funciones, se convierte en malla, se simplifica y se
vuelve a pegar a la superficie exacta. Las normales salen de la fórmula, así
que el brillo se ve perfecto aunque la malla tenga pocos triángulos.

Coordenadas del juego: X a la derecha del muñeco visto de espaldas, Y arriba,
Z hacia el frente (la cara mira a +Z). Unidades: metros.
"""
import json
import math
import os
import struct
import numpy as np
from skimage import measure
import fast_simplification

V = lambda *a: np.array(a, dtype=np.float64)


# ── Primitivas (reciben P: N×3, regresan N) ───────────────────
def sphere(c, r):
    c = np.asarray(c, float)
    return lambda P: np.linalg.norm(P - c, axis=1) - r


def ellipsoid(c, r):
    c = np.asarray(c, float); r = np.asarray(r, float)
    def f(P):
        Q = P - c
        k0 = np.linalg.norm(Q / r, axis=1)
        k1 = np.linalg.norm(Q / (r * r), axis=1)
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)
    return f


def superell(c, r, n=2.6):
    """Elipsoide 'cuadradito' (n=2 redondo, n>2 más caja)."""
    c = np.asarray(c, float); r = np.asarray(r, float)
    def f(P):
        Q = np.abs(P - c) / r
        S = np.sum(Q ** n, axis=1)
        k = np.maximum(S, 1e-12) ** (1.0 / n)
        g = np.linalg.norm((Q ** (n - 1)) / r, axis=1) * np.maximum(k, 1e-9) ** (1 - n)
        return (k - 1.0) / np.maximum(g, 1e-9)
    return f


def capsule(a, b, ra, rb=None):
    """Cápsula con radios distintos en cada punta."""
    a = np.asarray(a, float); b = np.asarray(b, float); rb = ra if rb is None else rb
    ab = b - a; L2 = float(ab @ ab)
    def f(P):
        t = np.clip(((P - a) @ ab) / L2, 0, 1)
        return np.linalg.norm(P - (a + t[:, None] * ab), axis=1) - (ra + (rb - ra) * t)
    return f


def polycapsule(pts, rs, k=0.0):
    """Tubo que pasa por varios puntos (colas, orejas, agallas)."""
    fs = [capsule(pts[i], pts[i + 1], rs[i], rs[i + 1]) for i in range(len(pts) - 1)]
    return union(*fs) if k == 0 else sunion(k, *fs)


def rbox(c, h, r):
    c = np.asarray(c, float); h = np.asarray(h, float) - r
    def f(P):
        Q = np.abs(P - c) - h
        return np.linalg.norm(np.maximum(Q, 0), axis=1) + np.minimum(np.max(Q, axis=1), 0) - r
    return f


def rcyl(c, rad, half, r=0.01, axis=1):
    """Cilindro de cantos redondos."""
    c = np.asarray(c, float); o = [i for i in range(3) if i != axis]
    def f(P):
        Q = P - c
        d = np.linalg.norm(Q[:, o], axis=1) - (rad - r)
        h = np.abs(Q[:, axis]) - (half - r)
        return np.minimum(np.maximum(d, h), 0) + np.hypot(np.maximum(d, 0), np.maximum(h, 0)) - r
    return f


def torus(c, R, r, axis=1):
    c = np.asarray(c, float); o = [i for i in range(3) if i != axis]
    def f(P):
        Q = P - c
        return np.hypot(np.linalg.norm(Q[:, o], axis=1) - R, Q[:, axis]) - r
    return f


def halfspace(n, d):
    """Queda lo que cumple n·p <= d."""
    n = np.asarray(n, float); n = n / np.linalg.norm(n)
    return lambda P: P @ n - d


# ── Operaciones ───────────────────────────────────────────────
def union(*fs):
    return lambda P: np.min([f(P) for f in fs], axis=0)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6.0


def sunion(k, *fs):
    def f(P):
        d = fs[0](P)
        for g in fs[1:]:
            d = smin(d, g(P), k)
        return d
    return f


def ssub(k, a, b):
    """a menos b, con canto suave."""
    return lambda P: -smin(-a(P), b(P), k)


def sinter(k, a, b):
    return lambda P: -smin(-a(P), -b(P), k)


def inter(a, b):
    return lambda P: np.maximum(a(P), b(P))


def grow(a, d):
    return lambda P: a(P) - d


def shell(a, t):
    return lambda P: np.abs(a(P)) - t


def rot(ax, ay, az):
    cx, sx = math.cos(ax), math.sin(ax); cy, sy = math.cos(ay), math.sin(ay); cz, sz = math.cos(az), math.sin(az)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def xf(f, pos=(0, 0, 0), r=(0, 0, 0), s=1.0):
    """Mueve/gira/escala una forma definida en su propio origen."""
    R = rot(*r); pos = np.asarray(pos, float)
    return lambda P: f(((P - pos) @ R) / s) * s


def mirror(f):
    """Simetría izquierda/derecha."""
    def g(P):
        Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0])
        return f(Q)
    return g


def displace(f, fn):
    return lambda P: f(P) + fn(P)


# ── Color ─────────────────────────────────────────────────────
def srgb(h):
    """'#rrggbb' → lineal 0..1"""
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# ── Malla ─────────────────────────────────────────────────────
class Mesh:
    """verts, faces, normals, color (lineal RGB), rough (0..1), uv, joints, weights"""

    def __init__(self, v, f, n=None, color=None, rough=0.4, uv=None):
        self.v = np.asarray(v, float); self.f = np.asarray(f, int)
        self.n = np.asarray(n, float) if n is not None else flat_smooth_normals(self.v, self.f)
        N = len(self.v)
        self.color = np.ones((N, 3)) if color is None else np.broadcast_to(np.asarray(color, float), (N, 3)).copy()
        self.rough = np.full(N, float(rough)) if np.isscalar(rough) else np.asarray(rough, float)
        self.uv = np.zeros((N, 2)) if uv is None else np.asarray(uv, float)
        self.joints = np.zeros((N, 4), int); self.weights = np.zeros((N, 4)); self.weights[:, 0] = 1

    def ao(self, scene, k=1.0, steps=((0.02, 1.0), (0.05, 0.8), (0.1, 0.55), (0.18, 0.32), (0.3, 0.18)), lo=0.35):
        """Sombra de contacto horneada: mide qué tan encerrado está cada punto."""
        occ = np.zeros(len(self.v))
        for h, w in steps:
            occ += w * np.clip((h - scene(self.v + self.n * h)) / h, 0, 1.5)
        a = np.clip(1.0 - k * occ * 0.42, lo, 1)
        self.color *= a[:, None]
        return self

    def bone(self, j):
        self.joints[:] = 0; self.joints[:, 0] = j; self.weights[:] = 0; self.weights[:, 0] = 1
        return self

    def skin(self, pairs):
        """pairs: [(hueso, función P→peso)]; se quedan los 4 mayores y se normaliza."""
        W = np.stack([np.maximum(fn(self.v), 0) for _, fn in pairs], 1)
        idx = np.argsort(-W, axis=1)[:, :4]
        w = np.take_along_axis(W, idx, 1); s = w.sum(1, keepdims=True); s[s == 0] = 1
        w = w / s
        J = np.array([b for b, _ in pairs])[idx]
        n = idx.shape[1]
        self.joints[:] = 0; self.weights[:] = 0
        self.joints[:, :n] = J; self.weights[:, :n] = w
        return self

    def tint(self, fn):
        """fn(P) → (máscara 0..1, color)"""
        m, c = fn(self.v)
        self.color = self.color * (1 - m[:, None]) + np.asarray(c)[None, :] * m[:, None]
        return self

    def transform(self, pos=(0, 0, 0), r=(0, 0, 0), s=1.0):
        R = rot(*r); self.v = (self.v * s) @ R.T + np.asarray(pos, float); self.n = self.n @ R.T
        return self

    def flipx(self):
        m = Mesh(self.v * [-1, 1, 1], self.f[:, ::-1], self.n * [-1, 1, 1], self.color.copy(), self.rough.copy(), self.uv.copy())
        m.joints = self.joints.copy(); m.weights = self.weights.copy()
        return m


def flat_smooth_normals(v, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n = np.zeros_like(v)
    for i in range(3):
        np.add.at(n, f[:, i], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def merge(*ms):
    ms = [m for m in ms if m is not None]
    out = Mesh(np.concatenate([m.v for m in ms]), np.concatenate([m.f + o for m, o in zip(ms, np.cumsum([0] + [len(m.v) for m in ms[:-1]]))]),
               np.concatenate([m.n for m in ms]))
    out.color = np.concatenate([m.color for m in ms]); out.rough = np.concatenate([m.rough for m in ms])
    out.uv = np.concatenate([m.uv for m in ms]); out.joints = np.concatenate([m.joints for m in ms]); out.weights = np.concatenate([m.weights for m in ms])
    return out


def grad(f, P, e=1e-3):
    G = np.zeros_like(P)
    for i in range(3):
        d = np.zeros(3); d[i] = e
        G[:, i] = f(P + d) - f(P - d)
    return G / (2 * e)


def sculpt(f, lo, hi, step=0.014, tris=2000, color='#ffffff', rough=0.4, sharp=1e-3):
    """Convierte un SDF en malla: marching cubes → simplificar → repegar → normales exactas."""
    lo = np.asarray(lo, float); hi = np.asarray(hi, float)
    dims = np.ceil((hi - lo) / step).astype(int) + 1
    axes = [lo[i] + np.arange(dims[i]) * step for i in range(3)]
    X = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
    vals = np.concatenate([f(X[i:i + 400000]) for i in range(0, len(X), 400000)]).reshape(dims)
    if vals.min() > 0 or vals.max() < 0:
        raise ValueError('la forma no cruza la caja')
    # tapa los bordes para que la malla siempre cierre
    v, fc, _, _ = measure.marching_cubes(vals, 0.0, spacing=(step,) * 3, gradient_direction='ascent')
    v = v + lo
    if tris and len(fc) > tris:
        v, fc = fast_simplification.simplify(v.astype(np.float32), fc.astype(np.int32), target_count=int(tris), agg=3)
        v = v.astype(float)
    for _ in range(4):
        g = grad(f, v, sharp); d = f(v)
        g2 = np.maximum((g * g).sum(1), 0.05)
        v = v - np.clip(d / g2, -step, step)[:, None] * g
    n = grad(f, v, sharp); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    # quita triángulos degenerados y asegura la orientación hacia afuera
    a = np.cross(v[fc[:, 1]] - v[fc[:, 0]], v[fc[:, 2]] - v[fc[:, 0]])
    ok = np.linalg.norm(a, axis=1) > 1e-10
    fc, a = fc[ok], a[ok]
    flip = (a * (n[fc[:, 0]] + n[fc[:, 1]] + n[fc[:, 2]])).sum(1) < 0
    fc[flip] = fc[flip][:, ::-1]
    return Mesh(v, fc, n, srgb(color) if isinstance(color, str) else color, rough)


def grid_surface(fn, nu, nv, color='#ffffff', rough=0.8, closed_u=False, flip=False):
    """Superficie paramétrica fn(u,v)→N×3 con u,v en 0..1; UV = (u,v)."""
    u = np.linspace(0, 1, nu + 1); v = np.linspace(0, 1, nv + 1)
    U, W = np.meshgrid(u, v, indexing='ij')
    P = fn(U.ravel(), W.ravel())
    e = 1e-4
    du = fn(np.clip(U.ravel() + e, 0, 1) if not closed_u else (U.ravel() + e), W.ravel()) - fn(np.clip(U.ravel() - e, 0, 1) if not closed_u else (U.ravel() - e), W.ravel())
    dv = fn(U.ravel(), np.clip(W.ravel() + e, 0, 1)) - fn(U.ravel(), np.clip(W.ravel() - e, 0, 1))
    n = np.cross(du, dv); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    idx = lambda i, j: i * (nv + 1) + j
    F = []
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)
            F += [[a, b, c], [a, c, d]]
    F = np.array(F)
    if flip:
        F = F[:, ::-1]; n = -n
    return Mesh(P, F, n, srgb(color) if isinstance(color, str) else color, rough, np.stack([U.ravel(), W.ravel()], 1))


def raycast(f, o, d, tmax=2.0, it=80):
    """Marcha rayos hasta la superficie; o, d: N×3. Regresa t (nan si no pega)."""
    t = np.zeros(len(o))
    for _ in range(it):
        t += f(o + d * t[:, None]) * 0.8
    bad = np.abs(f(o + d * t[:, None])) > 0.004
    t[bad | (t > tmax)] = np.nan
    return t


# ── Exportar (formato propio, compacto, se lee directo en JS) ─
def pack(path, meshes, extra=None):
    """meshes: {nombre: Mesh}. Escribe path.json + path.bin (posiciones en int16, normales int8…)."""
    head = {'v': 1, 'meshes': {}, **(extra or {})}; blob = bytearray()
    def put(arr):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(arr.tobytes()); return o
    for name, m in meshes.items():
        lo = m.v.min(0); size = np.maximum(m.v.max(0) - lo, 1e-6)
        q = np.round((m.v - lo) / size * 65535).astype(np.uint16)
        n8 = np.clip(np.round(m.n * 127), -127, 127).astype(np.int8)
        # color en gamma 2 (raíz) para no perder los tonos oscuros; alfa = rugosidad
        col = np.clip(np.round(np.sqrt(np.clip(m.color, 0, 1)) * 255), 0, 255).astype(np.uint8)
        ro = np.clip(np.round(m.rough * 255), 0, 255).astype(np.uint8)
        e = {'n': len(m.v), 'lo': [round(float(x), 5) for x in lo], 'size': [round(float(x), 5) for x in size]}
        e['pos'] = put(q)
        e['nor'] = put(np.concatenate([n8, np.zeros((len(n8), 1), np.int8)], 1))
        e['col'] = put(np.concatenate([col, ro[:, None]], 1))
        if np.abs(m.uv).max() > 0:
            uvlo = m.uv.min(0); uvs = np.maximum(m.uv.max(0) - uvlo, 1e-6)
            e['uv'] = put(np.round((m.uv - uvlo) / uvs * 65535).astype(np.uint16)); e['uvlo'] = [float(x) for x in uvlo]; e['uvs'] = [float(x) for x in uvs]
        if m.joints.max() > 0 or m.weights[:, 1:].max() > 0:
            w = np.round(m.weights * 255).astype(int); w[:, 0] += 255 - w.sum(1)
            e['jnt'] = put(m.joints.astype(np.uint8)); e['wgt'] = put(np.clip(w, 0, 255).astype(np.uint8))
        e['ni'] = int(m.f.size)
        e['idx'] = put(m.f.astype(np.uint16) if len(m.v) < 65536 else m.f.astype(np.uint32))
        if len(m.v) >= 65536: e['i32'] = 1
        head['meshes'][name] = e
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + '.json', 'w') as h: json.dump(head, h, separators=(',', ':'), ensure_ascii=False)
    with open(path + '.bin', 'wb') as h: h.write(blob)
    tris = sum(len(m.f) for m in meshes.values())
    print(f'{os.path.basename(path)}: {len(meshes)} mallas, {tris} triángulos, {len(blob) / 1024:.0f} KB')
