"""
LA GORRA: snapback de copa alta y visera plana, como las de la tienda INKCAP.
  gorra/copa+visera  → una sola malla con UV de atlas (ver ATLAS)
  gorra/logo         → «INKCAP» en bordado 3D (puff), sacado del logo real
Origen: centro del aro de la copa. Frente = +Z.
Atlas (proporción 2:1): copa arriba (u = ángulo, v = del botón a la base),
abajo a la izquierda la visera por encima, a la derecha la visera por debajo.
"""
import os
import numpy as np
import cv2
from kit import *

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'recursos', 'modelos')
LOGO = os.path.join(os.path.dirname(__file__), '..', '..', 'recursos', 'marca', 'logo-inkcap.png')
RX, RY, RZ = .505, .415, .482          # medio ancho, alto y medio fondo de la copa
ATLAS = {'copa': [0, 0, 1, .5625], 'visera': [0, .578, .5, 1], 'bajo': [.508, .578, 1, 1], 'liso': [.504, .8]}
BX, BZ0, BZ1 = .50, .10, .90           # rango de la visera en el atlas

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def crown_vol(P):
    # frente más vertical (paneles con estructura), nuca más caída
    Q = P.copy(); front = smooth(-.1, .35, P[:, 2])
    n = 2.35 + .75 * front
    X, Y, Z = np.abs(Q[:, 0]) / RX, np.maximum(Q[:, 1], -.02) / RY, np.abs(Q[:, 2]) / RZ
    k = (X ** 2.15 + Z ** 2.15) ** (1 / 2.15)
    r = (k ** n + np.abs(Y) ** n) ** (1 / n)
    return (r - 1) * .40

def crown(P):
    d = crown_vol(P)
    ang = np.arctan2(P[:, 0], P[:, 2])
    # costuras de los 6 paneles
    seam = np.min([np.abs(np.arctan2(np.sin(ang - a), np.cos(ang - a))) for a in np.array([0, 60, 120, 180, 240, 300]) * np.pi / 180], axis=0)
    R = np.hypot(P[:, 0], P[:, 2])
    d = d + .0035 * np.exp(-((seam * R) / .012) ** 2)
    d = np.maximum(d, -(d + .022))
    d = np.maximum(d, -P[:, 1])
    # abertura de atrás (media luna)
    hole = ellipsoid((0, .012, -.50), (.150, .135, .20))
    return -smin(-d, hole(P), .012)

def strap(P):
    d = np.abs(crown_vol(P) + .010) - .009
    return np.maximum(np.maximum(d, np.abs(P[:, 1] - .030) - .026), np.maximum(np.abs(P[:, 0]) - .175, P[:, 2]))

def brim2d(x, z):
    # contorno plano y ancho de esquinas redondas
    q = np.stack([np.abs(x) - (.425 - .23), np.abs(z - .36) - (.48 - .23)], 1)
    d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .23
    inner = (np.hypot(x / (RX - .03), z / (RZ - .03)) - 1) * .45
    return np.maximum(np.maximum(d, -inner), .02 - z)

BEND = .20
def brim(P):
    x, y, z = P.T
    yy = y + BEND * x * x - .012
    d2 = brim2d(x, z); h = np.abs(yy) - .0135; r = .012
    return np.minimum(np.maximum(d2 + r, h + r), 0) + np.hypot(np.maximum(d2 + r, 0), np.maximum(h + r, 0)) - r

def uv_crown(m):
    u = np.arctan2(m.v[:, 0], m.v[:, 2]) / (2 * np.pi) + .5
    phi = np.arctan2(m.v[:, 1] / RY, np.hypot(m.v[:, 0] / RX, m.v[:, 2] / RZ)) / (np.pi / 2)
    m.uv = np.stack([u, 1 - np.clip(phi, 0, 1)], 1)
    # corta la costura de atrás duplicando vértices
    U = m.uv[m.f][:, :, 0]; bad = U.max(1) - U.min(1) > .5
    f = m.f.copy(); nv, nn, nc, nr, nu = [], [], [], [], []; mp = {}; N = len(m.v)
    for fi in np.where(bad)[0]:
        for k in range(3):
            i = f[fi, k]
            if m.uv[i, 0] < .5:
                if i not in mp:
                    mp[i] = N + len(nv); nv.append(m.v[i]); nn.append(m.n[i]); nc.append(m.color[i]); nr.append(m.rough[i]); nu.append([m.uv[i, 0] + 1, m.uv[i, 1]])
                f[fi, k] = mp[i]
    if nv:
        o = Mesh(np.concatenate([m.v, nv]), f, np.concatenate([m.n, nn]), np.concatenate([m.color, nc]), np.concatenate([m.rough, nr]), np.concatenate([m.uv, nu])); return o
    return m

def to_atlas(m, r):
    m.uv = np.stack([r[0] + m.uv[:, 0] * (r[2] - r[0]), r[1] + m.uv[:, 1] * (r[3] - r[1])], 1); return m

def solid(m):
    m.uv = np.repeat(np.array([ATLAS['liso']]), len(m.v), 0); return m

def logo_field():
    """Distancia con signo (en metros, dentro negativo) al contorno del logo, ya centrado."""
    im = cv2.imread(LOGO, cv2.IMREAD_UNCHANGED); a = im[:, :, 3] if im.shape[2] == 4 else im[:, :, 0]
    ys, xs = np.where(a > 128); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    pad = 40; W = 900; H = int(a.shape[0] * W / a.shape[1])
    a = cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA); a = cv2.copyMakeBorder(a, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
    b = (a > 127).astype(np.uint8)
    d = cv2.distanceTransform(1 - b, cv2.DIST_L2, 5) - cv2.distanceTransform(b, cv2.DIST_L2, 5)
    return cv2.GaussianBlur(d.astype(np.float32), (0, 0), 1.6), W, H, pad

def flat_logo(width, thick, step, tris, puff=.6, back=0.0):
    """Logo en plano XY con grosor en Z; 'puff' = qué tan abombado (0 = placa)."""
    F, W, H, pad = logo_field(); s = width / W; hh = H * s
    from scipy.ndimage import map_coordinates
    def f(P):
        px = P[:, 0] / s + W / 2 + pad; py = H / 2 - P[:, 1] / s + pad
        d = map_coordinates(F, [py, px], order=1, mode='nearest') * s
        # alto del bordado: sube rápido desde la orilla y se aplana
        h = thick * (1 - puff + puff * np.sqrt(np.clip(-d / (thick * 1.5), 0, 1)))
        r = np.minimum(thick * .35, .006)
        a, b = d + r, np.maximum(P[:, 2] - h, back - P[:, 2]) + r
        return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - r
    m = sculpt(f, (-width / 2 - .03, -hh / 2 - .03, back - .02), (width / 2 + .03, hh / 2 + .03, thick + .02), step=step, tris=tris, rough=.62, sharp=1.5e-3)
    return m, hh

def wrap_on_crown(m, y0, off=0.0):
    """Curva el logo plano sobre el frente de la copa."""
    def place(P):
        a = P[:, 0] / .47                       # ángulo desde el frente
        D = np.stack([np.sin(a), np.zeros(len(a)), np.cos(a)], 1)
        y = P[:, 1] + y0
        o = np.stack([np.zeros(len(a)), y, np.zeros(len(a))], 1)
        t = raycast(lambda Q: -crown_vol(Q), o, D, it=140)
        S = o + D * t[:, None]; n = grad(crown_vol, S); n /= np.linalg.norm(n, axis=1, keepdims=True)
        return S + n * (P[:, 2:3] + off)
    e = 1e-3; A = place(m.v)
    J = [(place(m.v + e * np.eye(3)[i]) - place(m.v - e * np.eye(3)[i])) / (2 * e) for i in range(3)]
    J = np.stack(J, 2); n = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), m.n)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    return Mesh(A, m.f, n, m.color, m.rough)

def build(lod):
    k = {0: 1.0, 1: .42}[lod]
    c = sculpt(crown, (-.56, -.03, -.54), (.56, .46, .54), step=.0115, tris=int(3600 * k), rough=.9)
    inside = (crown_vol(c.v) < -.012)
    c.color[inside] = srgb('#1c1c20'); c.color[inside & (c.v[:, 1] < .055)] = srgb('#0e0e11')
    c = to_atlas(uv_crown(c), ATLAS['copa'])
    c.uv[crown_vol(c.v) < -.012] = ATLAS['liso']
    b = sculpt(brim, (-.50, -.12, .0), (.50, .06, .90), step=.0105, tris=int(1100 * k), rough=.88)
    # separa arriba y abajo para que cada cara tenga su dibujo
    fy = b.n[b.f][:, :, 1].mean(1); parts = []
    for top in (True, False):
        f = b.f[(fy > 0) == top]; used, inv = np.unique(f, return_inverse=True)
        p = Mesh(b.v[used], inv.reshape(-1, 3), b.n[used], b.color[used], b.rough[used])
        p.uv = np.stack([(p.v[:, 0] + BX) / (2 * BX), (p.v[:, 2] - BZ0) / (BZ1 - BZ0)], 1)
        parts.append(to_atlas(p, ATLAS['visera'] if top else ATLAS['bajo']))
    btn = sculpt(ellipsoid((0, RY + .002, 0), (.036, .020, .036)), (-.05, .38, -.05), (.05, .46, .05), step=.008, tris=int(160 * k), rough=.85)
    btn.uv = np.repeat(np.array([[.5, .004]]), len(btn.v), 0)
    st = sculpt(strap, (-.20, -.01, -.56), (.20, .07, -.30), step=.009, tris=int(260 * k), rough=.45)
    st.uv = np.repeat(np.array([[.5, .50]]), len(st.v), 0); st.color *= .8
    scene = union(lambda P: np.maximum(crown_vol(P), -P[:, 1]), brim)
    for m in (c, *parts, btn): m.ao(scene, .7, lo=.5)
    return merge(c, *parts, btn, st)

def main():
    out = {'gorra': build(0), 'gorra_lod': build(1)}
    for nm, st, tr in (('logo', .0068, 2600), ('logo_lod', .012, 700)):
        f, hh = flat_logo(.66, .034, st, tr)
        g = wrap_on_crown(f, .185, -.004); g.uv = np.repeat(np.array([ATLAS['liso']]), len(g.v), 0)
        # puntadas: raya fina en la rugosidad/claro del hilo
        g.color *= (.93 + .07 * np.sin(g.v[:, 1:2] * 900)); out[nm] = g
    # logo plano para letreros, taza y trofeos (1 m de ancho)
    f, hh = flat_logo(1.0, .07, .010, 3000, puff=.0, back=0.0); f.uv[:] = 0; out['letrero'] = f
    pack(os.path.join(OUT, 'gorra'), out, {'atlas': ATLAS, 'visera': [BX, BZ0, BZ1], 'dims': [RX, RY, RZ], 'logoAlto': hh})

if __name__ == '__main__': main()
