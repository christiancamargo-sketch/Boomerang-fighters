"""
LA CREW: 12 muñecos de vinil.
Genera recursos/modelos/personajes.{json,bin}. Correr:  /opt/bl/venv/bin/python personajes.py
Cuerpo compartido (brazos, pantalón, tenis, playera) + cabeza propia de cada personaje.
"""
import os
import sys
import numpy as np
from kit import *

LOD = 1.0
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'recursos', 'modelos')

# ── Esqueleto (posición de cada hueso en reposo) ──────────────
BONES = ['root', 'hips', 'chest', 'head', 'armL', 'armR', 'legL', 'legR', 'footL', 'footR', 'earL', 'earR', 'tail1', 'tail2', 'handL', 'handR']
B = {n: i for i, n in enumerate(BONES)}
PARENT = [-1, 0, 1, 2, 2, 2, 1, 1, 6, 7, 3, 3, 1, 12, 4, 5]
REST = {
    'root': (0, 0, 0), 'hips': (0, .40, 0), 'chest': (0, .54, 0), 'head': (0, .80, 0),
    'armL': (.265, .695, 0), 'armR': (-.265, .695, 0), 'legL': (.125, .38, 0), 'legR': (-.125, .38, 0),
    'footL': (.135, .14, 0), 'footR': (-.135, .14, 0), 'earL': (.4, 1.4, 0), 'earR': (-.4, 1.4, 0),
    'tail1': (0, .42, -.2), 'tail2': (0, .5, -.42), 'handL': (.541, .545, .022), 'handR': (-.541, .545, .022),
}
SH, HA = V(.262, .690, 0), V(.541, .545, .022)    # hombro y mano: brazo abierto para que la manga no se funda con el torso
AX = (HA - SH) / np.linalg.norm(HA - SH)          # eje del brazo

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ── Cuerpo ────────────────────────────────────────────────────
def torso_outer(P):
    """Volumen de la playera: caída recta 'oversize', un poco más ancha abajo."""
    y = P[:, 1]
    t = np.clip((y - .34) / (.80 - .34), 0, 1)
    w = .305 - .012 * t - .135 * smooth(.72, 1.0, t)
    d = .232 - .010 * t - .085 * smooth(.76, 1.0, t)
    n = 2.5
    q = (np.abs(P[:, 0]) / w) ** n + (np.abs(P[:, 2] - .005) / d) ** n
    side = (q ** (1 / n) - 1) * np.minimum(w, d)
    top = y - .815
    return -smin(-side, -top, .10)

def sleeve(P):
    Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0])
    return capsule(SH + V(-.030, .006, 0), SH + AX * .20, .098, .122)(Q)

def folds(P):
    """Caída de la tela: ondas anchas abajo y dos pliegues suaves en la axila."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); th = np.arctan2(z, x)
    hem = smooth(.60, .36, y)
    f = -.0075 * hem * np.cos(th * 6 + .5) - .0035 * hem * np.sin(th * 10 + 1.1)
    arm = np.exp(-((ax - .300) ** 2 + (y - .600) ** 2) / .0060)
    f += .0050 * arm * np.sin((ax * .95 - y) * 44 + np.sign(z) * .5)
    return f

shirt_vol = sunion(.045, torso_outer, sleeve)

def smax(a, b, k):
    return -smin(-a, -b, k)

def shirt_sdf(P):
    vol = shirt_vol(P) + folds(P)
    ax = np.abs(P[:, 0]); Q = P.copy(); Q[:, 0] = ax
    along = (Q - SH) @ AX
    out = vol - .0030 * (smooth(.398, .392, P[:, 1]) * (ax < .33) + smooth(.170, .175, along) * (ax > .30))
    d = smax(out, -(vol + .024), .010)
    d = smax(d, .350 - P[:, 1], .012)
    # el corte de la manga solo aplica del lado del brazo
    d = smax(d, along - .212 - 9 * np.clip(.27 - ax, 0, None), .012)
    neck = np.sqrt(P[:, 0] ** 2 + (P[:, 2] - .01) ** 2) - .118
    return smax(d, -np.maximum(neck, .70 - P[:, 1]), .008)

def build_shirt():
    m = sculpt(shirt_sdf, (-.62, .33, -.28), (.62, .88, .29), step=.0078, tris=int(8200 * LOD), rough=.88)
    # UV: mitad izquierda = frente, mitad derecha = espalda. El estampado vive en |x| < 0.28
    fn = (m.n[m.f[:, 0]] + m.n[m.f[:, 1]] + m.n[m.f[:, 2]])
    cen = m.v[m.f].mean(1)
    # la cara interior de la tela se mapea con su lado (delante/atrás)
    front = cen[:, 2] > .005
    vs, fs, off = [], [], 0
    parts = []
    for side, mask in ((0, front), (1, ~front)):
        f = m.f[mask]; used, inv = np.unique(f, return_inverse=True)
        p = Mesh(m.v[used], inv.reshape(-1, 3), m.n[used], m.color[used], m.rough[used])
        x = p.v[:, 0] * (1 if side == 0 else -1)
        ax = np.abs(x); lim = .28
        ux = np.where(ax < lim, ax / lim * .41, .41 + (ax - lim) / (.60 - lim) * .08) * np.sign(x)
        # al ver la playera de frente, +x del muñeco queda a la DERECHA de la imagen
        p.uv = np.stack([(.5 + ux) * .5 + .5 * side, np.clip((.83 - p.v[:, 1]) / (.83 - .345), 0, 1)], 1)
        parts.append(p)
    m = merge(*parts)
    dark = np.where((m.n * (m.v - V(0, .58, 0)) * [1, .2, 1]).sum(1) < -.01, .38, 1.0)  # adentro de la tela, en sombra
    m.color *= dark[:, None]
    return m

def arm_weight(P, s):
    """Solo la manga sigue al brazo: el costado del torso nunca."""
    Q = P * [s, 1, 1]; a = (Q - SH) @ AX
    return smooth(-.004, .070, torso_outer(Q)) * smooth(-.05, .05, a) * (Q[:, 0] > .12)

def skin_shirt(m):
    aL, aR = arm_weight(m.v, 1), arm_weight(m.v, -1)
    y = m.v[:, 1]; low = smooth(.56, .38, y)
    m.skin([(B['armL'], lambda P: aL), (B['armR'], lambda P: aR),
            (B['chest'], lambda P: (1 - aL - aR) * (1 - low)), (B['hips'], lambda P: (1 - aL - aR) * low)])
    return m

def collar_sdf(P):
    Q = P.copy()
    y0 = .792 - .035 * np.clip(Q[:, 2] / .12, -.3, 1)
    d = np.hypot(np.sqrt((Q[:, 0] / 1.06) ** 2 + (Q[:, 2] - .01) ** 2) - .128, (Q[:, 1] - y0) * .82)
    return d - .021

def build_body():
    out = {}
    # manos + antebrazos (un lado y se refleja)
    wrist = HA - AX * .07
    hand = sunion(.03, sphere(HA + V(.005, -.012, .0), .088), ellipsoid(HA + V(.0, -.045, .005), (.078, .075, .082)),
                  capsule(HA + V(-.035, .0, .045), HA + V(-.052, -.030, .092), .036, .034))
    arm = sunion(.03, capsule(SH + AX * .04, wrist, .070, .058), hand)
    a = sculpt(arm, (.18, .38, -.14), (.68, .80, .17), step=.011, tris=int(1000 * LOD), rough=.34)
    a.skin([(B['armL'], lambda P: 1 - smooth(.20, .27, (P - SH) @ AX)), (B['handL'], lambda P: smooth(.20, .27, (P - SH) @ AX))])
    b = a.flipx(); b.joints = np.where(b.joints == B['armL'], B['armR'], np.where(b.joints == B['handL'], B['handR'], b.joints))
    out['brazos'] = merge(a, b)

    # pantalón: cadera + dos piernas anchas con bastilla
    legs = mirror(sunion(.03, capsule((.128, .33, 0), (.140, .175, .004), .122, .128)))
    hip = superell((0, .375, 0), (.262, .10, .195), 2.6)
    pants = sunion(.05, hip, legs)
    def pants_sdf(P):
        x, y, z = P.T
        w = .004 * np.sin(y * 95 + np.sign(x) * z * 14) * smooth(.30, .17, y)
        hem = -.006 * smooth(.158, .150, y)
        return np.maximum(pants(P) + w + hem, .118 - y)
    p = sculpt(pants_sdf, (-.31, .10, -.24), (.31, .50, .24), step=.0125, tris=int(1700 * LOD), rough=.9)
    p.skin([(B['legL'], lambda P: smooth(-.03, .03, P[:, 0]) * smooth(.40, .30, P[:, 1])), (B['legR'], lambda P: smooth(.03, -.03, P[:, 0]) * smooth(.40, .30, P[:, 1])),
            (B['hips'], lambda P: smooth(.30, .40, P[:, 1]))])
    out['pantalon'] = p

    # tenis: suela gruesa, puntera, lengüeta, agujetas
    fx = .142
    def shoe_vol(P):
        toe = ellipsoid((fx, .078, .125), (.092, .066, .110))
        heel = ellipsoid((fx, .095, -.035), (.080, .082, .085))
        ankle = capsule((fx, .10, -.02), (fx, .155, -.03), .072, .070)
        return sunion(.05, toe, heel, ankle)(P)
    upper = lambda P: np.maximum(np.maximum(shoe_vol(P), .038 - P[:, 1]), P[:, 1] - .172)
    def sole(P):
        x, y, z = P.T
        # huella de tenis: más ancha adelante
        w = .094 + .012 * smooth(-.05, .12, z); zc, L = .038, .178
        q = ((np.abs(x - fx) / w) ** 2.6 + (np.abs(z - zc) / L) ** 2.6) ** (1 / 2.6) - 1
        d = q * w; h = np.abs(y - .030) - .030
        r = .016
        return np.minimum(np.maximum(d + r, h + r), 0) + np.hypot(np.maximum(d + r, 0), np.maximum(h + r, 0)) - r
    lo, hi = (.02, -.01, -.17), (.27, .19, .24)
    U = sculpt(upper, lo, hi, step=.0095, tris=int(620 * LOD), rough=.55)
    S = sculpt(sole, lo, hi, step=.0095, tris=int(420 * LOD), rough=.5)
    toecap = sculpt(lambda P: np.maximum(np.maximum(shoe_vol(P) - .008, .15 - P[:, 2]), .035 - P[:, 1]), lo, hi, step=.0095, tris=int(240 * LOD), rough=.45)
    laces = union(*[capsule((fx - .042, .128 + i * .013, .082 - i * .030), (fx + .042, .128 + i * .013, .082 - i * .030), .0095) for i in range(3)])
    L = sculpt(laces, lo, hi, step=.006, tris=int(220 * LOD), rough=.8)
    for nm, m in (('tenis', U), ('suela', S), ('puntera', merge(toecap, L))):
        m.bone(B['footL']); r = m.flipx(); r.bone(B['footR']); out[nm] = merge(m, r)

    shirt = skin_shirt(build_shirt()); out['playera'] = shirt
    c = sculpt(collar_sdf, (-.18, .70, -.16), (.18, .85, .18), step=.0095, tris=int(700 * LOD), rough=.9)
    # acanalado del cuello
    ang = np.arctan2(c.v[:, 2] - .01, c.v[:, 0]); c.color *= (.86 + .14 * np.cos(ang * 46))[:, None]
    c.skin([(B['chest'], lambda P: np.ones(len(P)))]); out['cuello'] = c
    scene = union(torso_outer, sleeve, arm, mirror(arm), pants, mirror(shoe_vol), mirror(sole), superell((0, 1.18, 0), (.47, .40, .43), 2.5))
    for k in out:
        if k != 'playera': out[k].ao(scene, .9)
        else: out[k].ao(union(superell((0, 1.18, 0), (.47, .40, .43), 2.5), mirror(arm)), .55)
    return out, scene

# ── Cabezas ───────────────────────────────────────────────────
HC = V(0, 1.19, 0)
CHEEK = lambda k=1.0, y=1.045: mirror(ellipsoid((.205, y, .20), (.235 * k, .20 * k, .22 * k)))

def head_round(w=.485, h=.415, d=.445, n=2.45, cheek=1.0, k=.14):
    core = superell(HC, (w, h, d), n)
    return sunion(k, core, CHEEK(cheek)) if cheek else core

def face_patch(headsdf, yaw=.92, up=.50, dn=.70, nu=26, nv=20, off=.0042):
    """Calca de la cara: rejilla pegada a la superficie de la cabeza."""
    C = V(0, 1.16, 0)
    U, W = np.meshgrid(np.linspace(-1, 1, nu + 1), np.linspace(-1, 1, nv + 1), indexing='ij')
    # tangentes iguales → los dibujos no se deforman al centro
    a = U.ravel() * yaw; b = np.where(W.ravel() > 0, W.ravel() * up, W.ravel() * dn)
    D = np.stack([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)], 1)
    t = raycast(lambda P: -headsdf(P), np.repeat(C[None], len(D), 0), D)   # se marcha desde adentro
    P = C + D * t[:, None]; n = grad(headsdf, P); n /= np.linalg.norm(n, axis=1, keepdims=True)
    idx = lambda i, j: i * (nv + 1) + j
    F = []
    for i in range(nu):
        for j in range(nv):
            q = [idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)]
            F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    F = np.array(F); g = np.cross(P[F[0][1]] - P[F[0][0]], P[F[0][2]] - P[F[0][0]])
    if g @ n[F[0][0]] < 0: F = F[:, ::-1]
    m = Mesh(P + n * off, np.array(F), n, None, .3, np.stack([(U.ravel() + 1) / 2, (1 - W.ravel()) / 2], 1))
    m.bone(B['head'])
    return m

def cinta(f, altura, alto, color, sale=.011, n=72, frente=.27):
    """Tirante que rodea la cabeza: tira con canto redondo pegada a la superficie, sin escalones. frente: ángulo donde se mete atrás de la mascarilla."""
    th = np.linspace(frente, 2 * np.pi - frente, max(int(n * LOD ** .5), 20)); D = np.stack([np.sin(th), 0 * th, np.cos(th)], 1)
    perfil = [(-1, -.35), (-1, .55), (-.82, 1), (.82, 1), (1, .55), (1, -.35)] if LOD == 1 else [(-1, -.35), (-.9, 1), (.9, 1), (1, -.35)]
    filas = []
    for u, s in perfil:
        y = np.full(len(th), 1.0); P = None
        for _ in range(4):   # la altura depende de dónde cae el punto
            C = np.stack([0 * th, y, 0 * th], 1); t = raycast(lambda Q: -f(Q), C, D); P = C + D * t[:, None]; y = altura(P[:, 0], P[:, 2]) + u * alto
        filas.append(P + D * (sale * s))
    V_ = np.stack(filas, 1); K = len(perfil); F = []
    for i in range(len(th) - 1):
        for k in range(K - 1):
            a, b, c, d = i * K + k, i * K + k + 1, (i + 1) * K + k + 1, (i + 1) * K + k; F += [[a, d, c], [a, c, b]]
    F = np.array(F); P = V_.reshape(-1, 3); nf = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    if (nf * (P[F[:, 0]] - V(0, 1, 0))).sum() < 0: F = F[:, ::-1]; nf = -nf
    N = np.zeros_like(P); [np.add.at(N, F[:, k], nf) for k in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    m = Mesh(P, F, N, srgb(color), .8); return m.bone(B['head'])

LO, HI = (-.72, .66, -.72), (.72, 1.78, .72)
def part(f, color, rough=.34, tris=700, step=.0125, lo=LO, hi=HI, bone='head'):
    return sculpt(f, lo, hi, step=step, tris=max(int(tris * LOD), 40), color=color, rough=rough).bone(B[bone])

def bbox(c, r):
    c = np.asarray(c, float); r = np.broadcast_to(np.asarray(r, float), 3)
    return dict(lo=c - r, hi=c + r)

def two(m, bl='earL', br='earR'):
    """Duplica una pieza del lado izquierdo al derecho con sus huesos."""
    m.bone(B[bl]); r = m.flipx(); r.bone(B[br]); return merge(m, r)

def spline(pts, rs, k=.02, n=5):
    """Tubo por una curva suave (Catmull-Rom)."""
    p = np.array(pts, float); r = np.array(rs, float); Q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); R = np.r_[r[0], r, r[-1]]; A, B2 = [], []
    for i in range(1, len(Q) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            f = lambda a, b, c, d: .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
            A.append(f(*Q[i - 1:i + 3])); B2.append(max(.004, f(*R[i - 1:i + 3])))
    A.append(p[-1]); B2.append(r[-1])
    return polycapsule(A, B2, 0 if k == 0 else k)

CREW = {}
def crew(fn): CREW[fn.__name__] = fn; return fn

@crew
def lienzo():
    h = head_round(.485, .41, .445, 2.6, 1.0)
    skin = '#f4efe4'
    ear = sunion(.05, ellipsoid((.485, 1.20, -.02), (.075, .10, .085)))
    H = part(sunion(.03, h, mirror(ear)), skin, .42, 2600)
    # costura de lona en la nuca + mechón de yeso arriba (se ve sin gorra)
    tuft = part(sunion(.05, capsule((0, 1.55, 0), (.03, 1.66, .02), .075, .045), capsule((.03, 1.66, .02), (.10, 1.70, .05), .045, .022)), skin, .42, 340, .011, **bbox((.03, 1.62, .02), .18))
    # lápiz detrás de la oreja
    a, b = V(.545, 1.315, .26), V(.50, 1.30, -.30); d = (b - a) / np.linalg.norm(b - a)
    bb = bbox((.52, 1.30, -.02), (.12, .10, .42))
    body = part(lambda P: capsule(a + d * .09, b - d * .07, .030)(P), '#ffc21a', .35, 260, .009, **bb)
    tip = part(capsule(a + d * .02, a + d * .10, .008, .029), '#e9c79a', .6, 120, .007, **bb)
    lead = part(capsule(a, a + d * .025, .007, .012), '#1b1b1f', .4, 60, .005, **bb)
    ring = part(capsule(b - d * .075, b - d * .045, .032), '#c9ccd2', .22, 110, .008, **bb)
    rub = part(capsule(b - d * .035, b - d * .015, .031), '#ff7f9f', .7, 110, .008, **bb)
    return dict(head=h, parts=[H, tuft, body, tip, lead, ring, rub], skin=skin, pants='#e9e4d6', shoe='#ffffff', sole='#d9d4c6', toe='#ccff00', face='lienzo')

@crew
def osote():
    skin = '#8d5a36'; cream = '#ecc9a0'
    base = head_round(.50, .415, .45, 2.4, 1.12)
    muzzle = ellipsoid((0, 1.055, .40), (.185, .135, .125))
    h = sunion(.05, base, muzzle)
    H = part(base, skin, .5, 2500)
    M = part(sinter(.012, grow(muzzle, .004), lambda P: -(P[:, 2] - .30)), cream, .5, 420, .011, **bbox((0, 1.05, .42), .24))
    e = ellipsoid((.435, 1.46, -.03), (.145, .145, .085))
    ear = part(ssub(.02, e, ellipsoid((.445, 1.465, .055), (.088, .088, .05))), skin, .5, 420, .0115, **bbox((.44, 1.46, 0), .19))
    inn = part(ellipsoid((.442, 1.462, .012), (.092, .092, .048)), cream, .55, 180, .011, **bbox((.44, 1.46, 0), .13))
    # respirador de grafitero, colgado abajo del hocico
    bb = bbox((0, .99, .50), (.32, .17, .24))
    mask = part(sunion(.03, ellipsoid((0, .985, .475), (.135, .095, .085)), mirror(capsule((.06, .985, .50), (.15, .97, .505), .045))), '#2d3038', .45, 460, .011, **bb)
    filt = part(mirror(xf(rcyl((0, 0, 0), .075, .036, .014, 2), (.175, .965, .53), (0, .55, 0))), '#ff6a13', .4, 420, .0095, **bb)
    cap_ = part(mirror(xf(rcyl((0, 0, 0), .050, .012, .006, 2), (.198, .965, .567), (0, .55, 0))), '#17181c', .5, 240, .0085, **bb)
    valve = part(xf(rcyl((0, 0, 0), .040, .018, .010, 2), (0, .975, .562)), '#d7dbe2', .3, 160, .0085, **bb)
    strap = cinta(base, lambda x, z: 1.000 + (.42 - z) * .10, .021, '#17181c')
    tail = part(sphere((0, .300, -.262), .062), skin, .5, 160, .012, bone='tail1', **bbox((0, .300, -.262), .10))   # abajo del estampado
    return dict(head=h, parts=[H, M, two(ear), two(inn), mask, filt, cap_, valve, strap, tail], skin=skin, pants='#2f4a3a', shoe='#ff6a13', sole='#f6f1e6', toe='#f6f1e6', face='osote', ear=(.40, 1.36, -.03), tail=(0, .42, -.2))

@crew
def michi():
    skin = '#3a3350'; pink = '#ff8fb8'
    base = head_round(.50, .40, .44, 2.35, 1.05)
    muz = mirror(ellipsoid((.055, 1.055, .425), (.075, .055, .055)))
    h = sunion(.05, base, muz)
    H = part(h, skin, .3, 2600)
    e = xf(sunion(.03, capsule((0, 0, 0), (0, .20, 0), .135, .028)), (.375, 1.41, -.02), (0, 0, -.52)); e = xf(e, s=1.0)
    flat = lambda P: np.maximum(e(P), np.abs(P[:, 2] + .02) - .060)
    ear = part(ssub(.02, sinter(.03, e, lambda P: np.abs(P[:, 2] + .02) - .062), xf(capsule((0, .02, 0), (0, .165, 0), .082, .012), (.385, 1.415, .055), (0, 0, -.52))), skin, .3, 460, .011, **bbox((.44, 1.5, 0), .24))
    inn = part(sinter(.01, xf(capsule((0, .02, 0), (0, .165, 0), .086, .016), (.383, 1.413, .0), (0, 0, -.52)), lambda P: np.abs(P[:, 2] - .004) - .02), pink, .45, 220, .0095, **bbox((.44, 1.5, 0), .22))
    ring = part(xf(torus((0, 0, 0), .040, .0105, 2), (.545, 1.475, .0), (0, .5, 0)), '#ffc93c', .16, 300, .0065, **bbox((.545, 1.475, 0), .07))
    ring.bone(B['earL'])
    pts = [(0, .43, -.22), (0, .40, -.36), (.03, .47, -.47), (.06, .60, -.49), (.05, .72, -.44), (.0, .80, -.45)]
    t = spline(pts, [.050, .048, .046, .045, .046, .050], 0, 5)
    tail = part(t, skin, .3, 620, .012, **bbox((.02, .6, -.38), (.16, .30, .24)))
    tail.skin([(B['tail1'], lambda P: 1 - smooth(-.36, -.46, P[:, 2])), (B['tail2'], lambda P: smooth(-.36, -.46, P[:, 2]))])
    tp = part(sphere((0, .81, -.45), .056), pink, .35, 160, .011, bone='tail2', **bbox((0, .81, -.45), .08))
    return dict(head=h, parts=[H, two(ear), two(inn), ring, tail, tp], skin=skin, pants='#1d1b26', shoe='#7a5cff', sole='#f4f1ff', toe='#f4f1ff', face='michi', ear=(.36, 1.40, -.02), tail=(0, .43, -.2), tail2=(0, .44, -.42))

@crew
def gotita():
    skin = '#1746d1'
    base = head_round(.485, .41, .445, 2.2, 1.05)
    # chorreones de tinta alrededor de la mandíbula
    rng = np.random.default_rng(4); drips = []
    for i, a in enumerate(np.linspace(-np.pi * .82, np.pi * .82, 9)):
        ax = a + np.pi if False else a
        r = .345; L = [.10, .16, .07, .14, .05, .13, .09, .17, .08][i]
        x, z = np.sin(ax + np.pi) * r * 1.05, np.cos(ax + np.pi) * r * .95
        y0 = .90; drips.append(capsule((x, y0, z), (x * 1.02, y0 - L, z * 1.02), .056, .043))
    tip = sunion(.07, capsule((0, 1.50, 0), (-.02, 1.68, -.02), .13, .045), capsule((-.02, 1.68, -.02), (-.09, 1.76, -.03), .045, .018))
    h = sunion(.06, base, *drips)
    H = part(sunion(.09, h, tip), skin, .10, 3200)
    dot = part(mirror(ellipsoid((.40, 1.33, .17), (.035, .05, .03))), '#7fb0ff', .08, 90, .009, **bbox((0, 1.33, .17), (.46, .09, .08)))
    tail = part(sunion(.03, capsule((0, .29, -.20), (0, .31, -.32), .058, .070), capsule((0, .31, -.32), (0, .42, -.37), .070, .016)), skin, .10, 260, .011, bone='tail1', **bbox((0, .345, -.3), (.12, .16, .2)))
    return dict(head=h, parts=[H, dot, tail], skin=skin, pants='#0d1f5c', shoe='#0b0b0d', sole='#7fd4ff', toe='#7fd4ff', face='gotita', tail=(0, .42, -.2))

@crew
def seri():
    skin = '#ff5fa2'; cy = '#29d3ff'; wh = '#fff4f7'
    base = head_round(.48, .41, .44, 2.35, 1.1)
    muz = sunion(.03, mirror(ellipsoid((.055, 1.045, .43), (.08, .062, .05))))
    h = sunion(.05, base, muz)
    H = part(base, skin, .36, 2500)
    M = part(sinter(.01, grow(muz, .004), lambda P: -(P[:, 2] - .33)), wh, .4, 300, .0105, **bbox((0, 1.045, .43), .18))
    teeth = part(rbox((0, .968, .452), (.045, .042, .018), .012), '#ffffff', .2, 160, .0075, **bbox((0, .97, .45), .08))
    # orejas largas: la izquierda parada, la derecha doblada
    lp = [(.30, 1.42, -.10), (.41, 1.60, -.12), (.47, 1.80, -.13), (.48, 1.98, -.12)]
    rp = [(-.30, 1.42, -.10), (-.43, 1.58, -.12), (-.56, 1.68, -.11), (-.70, 1.62, -.05), (-.75, 1.46, .0)]
    big = dict(lo=(-.95, 1.25, -.30), hi=(.70, 2.15, .15))
    fl = lambda f, zc: (lambda P: f(np.stack([P[:, 0], P[:, 1], zc + (P[:, 2] - zc) * 1.75], 1)) * .75)
    L = spline(lp, [.085, .112, .112, .065], 0, 7); R = spline(rp, [.085, .110, .110, .108, .070], 0, 7)
    eL = part(fl(L, -.12), skin, .36, 560, .0135, **big); eR = part(fl(R, -.09), skin, .36, 620, .0135, **big)
    iL = part(fl(spline([(p[0], p[1], p[2] + .038) for p in lp], [.04, .066, .066, .030], 0, 7), -.075), cy, .4, 260, .012, **big)
    iR = part(fl(spline([(p[0], p[1], p[2] + .038) for p in rp], [.04, .064, .066, .062, .032], 0, 7), -.045), cy, .4, 300, .012, **big)
    eL.bone(B['earL']); iL.bone(B['earL']); eR.bone(B['earR']); iR.bone(B['earR'])
    tail = part(sunion(.03, sphere((0, .305, -.275), .074), sphere((.034, .336, -.300), .044), sphere((-.040, .294, -.316), .044)), wh, .6, 260, .012, bone='tail1', **bbox((0, .305, -.28), .13))
    return dict(head=h, parts=[H, M, teeth, eL, eR, iL, iR, tail], skin=skin, pants='#28313f', shoe='#29d3ff', sole='#ffffff', toe='#ff5fa2', face='seri', ear=(.32, 1.42, -.1), tail=(0, .42, -.2))

@crew
def zurci():
    skin = '#d99b3d'; pat = '#7a4bd6'; red = '#e23d4f'
    base = head_round(.49, .41, .44, 2.7, .95)
    # parche morado en media cabeza (con relieve) y puntadas gruesas
    H = part(base, skin, .85, 2500)
    side = lambda P: -(P[:, 0] - .10 - .05 * np.sin(P[:, 1] * 6)) if False else (-(P[:, 0]) + .13 + .05 * np.sin(P[:, 1] * 7))
    patch = part(inter(inter(grow(base, .010), lambda P: -grow(base, -.02)(P)), side), pat, .85, 1300, .0115)
    st = []
    for y in np.linspace(.90, 1.50, 8):
        x = .13 + .05 * np.sin(y * 7)
        for zdir in (1, -1):
            o = V(x, y, 0); d = V(0, 0, zdir)
            t = raycast(lambda P: -base(P), o[None], d[None])[0]
            if np.isnan(t): continue
            p = o + d * t; st.append(capsule(p + V(-.045, .012, 0), p + V(.045, -.012, 0), .0125))
    S = part(union(*st), '#fff3d6', .8, 900, .0085, lo=(-.02, .84, -.52), hi=(.30, 1.56, .54))
    e = ellipsoid((.455, 1.42, -.02), (.12, .14, .07)); ear = part(e, pat, .85, 260, .012, **bbox((.455, 1.42, -.02), .17))
    er = part(ellipsoid((-.455, 1.42, -.02), (.12, .14, .07)), skin, .85, 260, .012, **bbox((-.455, 1.42, -.02), .17))
    ear.bone(B['earL']); er.bone(B['earR'])
    # ojo de botón (izquierdo del muñeco)
    bt = xf(ssub(.006, rcyl((0, 0, 0), .098, .020, .012, 2), union(*[rcyl((sx * .026, sy * .026, 0), .0125, .08, .003, 2) for sx in (-1, 1) for sy in (-1, 1)])), (.195, 1.165, .437), (-.02, .40, 0))
    btn = part(bt, '#111216', .22, 700, .007, **bbox((.195, 1.165, .437), .13))
    rim = part(xf(torus((0, 0, .016), .085, .011, 2), (.195, 1.165, .437), (-.02, .40, 0)), '#2c2e36', .22, 420, .007, **bbox((.195, 1.165, .437), .13))
    yarn = [polycapsule([(x, 1.52, z), (x * 1.5, 1.66 + .03 * k, z * 1.4), (x * 2.4, 1.63, z * 1.7)], [.032, .030, .024], .01) for k, (x, z) in enumerate([(.05, .06), (-.06, .04), (.02, -.08), (-.03, .12), (.08, -.02)])]
    Y = part(sunion(.008, *yarn), red, .85, 520, .0105, **bbox((0, 1.6, 0), (.3, .18, .3)))
    return dict(head=grow(base, .010), parts=[H, patch, S, ear, er, btn, rim, Y], skin=skin, pants='#3f2a6b', shoe='#e23d4f', sole='#fff3d6', toe='#fff3d6', face='zurci', ear=(.40, 1.34, -.02))

@crew
def pegote():
    skin = '#f0432a'; horn = '#ffd9a0'
    base = head_round(.485, .405, .44, 2.3, 1.12)
    nose = ellipsoid((0, 1.105, .455), (.045, .036, .05))
    h = sunion(.04, base, nose)
    H = part(h, skin, .26, 2600)
    hp = [(.30, 1.44, .10), (.39, 1.56, .11), (.40, 1.70, .08), (.34, 1.80, .05)]
    hn = part(spline(hp, [.080, .062, .040, .010], 0, 7), horn, .3, 380, .011, **bbox((.36, 1.60, .08), (.17, .27, .13)))
    hn.bone(B['head']); hr = hn.flipx(); hr.bone(B['head'])
    e = xf(capsule((0, 0, 0), (0, .24, 0), .095, .012), (.44, 1.19, -.03), (0, 0, -1.28)); e2 = lambda P: np.maximum(e(P), np.abs(P[:, 2] + .03) - .05)
    ear = part(sinter(.025, e, lambda P: np.abs(P[:, 2] + .03) - .052), skin, .26, 320, .011, **bbox((.56, 1.22, -.03), .22))
    inn = part(sinter(.01, xf(capsule((0, 0, 0), (0, .20, 0), .062, .008), (.45, 1.192, -.005), (0, 0, -1.28)), lambda P: np.abs(P[:, 2] - .015) - .012), '#8e1710', .5, 150, .009, **bbox((.56, 1.22, 0), .2))
    pts = [(0, .43, -.22), (0, .38, -.38), (0, .47, -.52), (0, .62, -.56), (.0, .74, -.52)]
    t = part(spline(pts, [.036, .032, .030, .028, .026], 0, 5), skin, .26, 460, .0105, **bbox((0, .56, -.4), (.1, .26, .24)))
    t.skin([(B['tail1'], lambda P: 1 - smooth(-.40, -.52, P[:, 2])), (B['tail2'], lambda P: smooth(-.40, -.52, P[:, 2]))])
    arrow = part(sinter(.015, xf(capsule((0, 0, 0), (0, .15, 0), .10, .008), (0, .73, -.525), (.25, 0, 0)), lambda P: np.abs(P[:, 2] + .525 - (P[:, 1] - .73) * .25) - .026), '#1a0f12', .3, 240, .0095, bone='tail2', **bbox((0, .78, -.5), .16))
    return dict(head=h, parts=[H, hn, hr, two(ear), two(inn), t, arrow], skin=skin, pants='#23181b', shoe='#ffd21f', sole='#fff4dd', toe='#fff4dd', face='pegote', ear=(.44, 1.19, -.03), tail=(0, .43, -.2), tail2=(0, .44, -.48))

@crew
def axo():
    skin = '#ffb4c6'; gill = '#ff3d78'
    base = superell((0, 1.165, 0), (.525, .385, .44), 2.35)
    h = sunion(.14, base, mirror(ellipsoid((.24, 1.04, .20), (.26, .19, .21))))
    H = part(h, skin, .24, 2600)
    G = []
    for k, (a, L, y) in enumerate([(.62, .30, 1.37), (.16, .34, 1.22), (-.30, .26, 1.08)]):
        d = V(np.cos(a), np.sin(a), -.22); d /= np.linalg.norm(d)
        up = np.cross(d, V(0, 0, 1)); up /= np.linalg.norm(up)
        o = V(.46, y, -.05); bend = up * .05
        stem = spline([o, o + d * L * .5 + bend * .3, o + d * L + bend * 1.6], [.056, .050, .034], 0, 5); fr = []
        for s in np.linspace(.30, 1.0, 4):
            for q in (1, -1):
                p = o + d * L * s + bend * s * s; fr.append(capsule(p, p + up * q * (.085 - .030 * s) + d * .035, .036, .030))
        G.append(sunion(.030, stem, *fr))
    g = part(union(*G), gill, .3, 1500, .0105, lo=(.38, .84, -.32), hi=(.94, 1.72, .12))
    pts = [(0, .42, -.20), (0, .40, -.38), (.02, .44, -.56), (.03, .50, -.68)]
    tail = polycapsule(pts, [.085, .070, .048, .018], .04)
    fin = lambda P: np.maximum(ellipsoid((.01, .47, -.46), (.10, .125, .24))(P), np.abs(P[:, 0] - .01 - (-.2 - P[:, 2]) * .03) - .016)
    T = part(sunion(.03, tail, fin), skin, .24, 620, .0115, **bbox((0, .46, -.42), (.14, .2, .32)))
    T.skin([(B['tail1'], lambda P: 1 - smooth(-.36, -.50, P[:, 2])), (B['tail2'], lambda P: smooth(-.36, -.50, P[:, 2]))])
    return dict(head=h, parts=[H, two(g), T], skin=skin, pants='#146b6b', shoe='#ff3d78', sole='#ffffff', toe='#ffffff', face='axo', ear=(.47, 1.22, -.06), tail=(0, .42, -.2), tail2=(0, .42, -.44))

@crew
def cabrito():
    skin = '#35343d'; horn = '#ff9a1f'; pur = '#8c4fd0'
    base = head_round(.455, .405, .43, 2.3, .9)
    muz = sunion(.06, ellipsoid((0, 1.03, .39), (.165, .135, .155)))
    h = sunion(.09, base, muz)
    H = part(h, skin, .5, 2700)
    hp = [(.22, 1.46, .05), (.34, 1.62, .0), (.50, 1.72, -.10), (.64, 1.70, -.24), (.66, 1.58, -.34)]
    hb = spline(hp, [.090, .080, .063, .042, .010], 0, 8)
    P0 = np.array(hp)
    def ridges(P):
        # anillos del cuerno
        d = np.linalg.norm(P - V(.20, 1.40, .10), axis=1)
        return -.0055 * np.abs(np.sin(d * 46)) + .003
    hn = part(displace(hb, ridges), horn, .34, 900, .0105, lo=(.08, 1.30, -.46), hi=(.80, 1.90, .20)); hr = hn.flipx()
    e = xf(ellipsoid((0, 0, 0), (.165, .070, .045)), (.545, 1.235, -.04), (.2, .25, -.28)); ear = part(e, skin, .5, 260, .0115, **bbox((.545, 1.235, -.04), .2))
    inn = part(xf(ellipsoid((0, 0, 0), (.125, .044, .030)), (.553, 1.232, -.012), (.2, .25, -.28)), pur, .5, 160, .0095, **bbox((.55, 1.235, 0), .16))
    beard = part(sunion(.02, capsule((0, .925, .40), (0, .80, .43), .062, .012), capsule((.03, .925, .39), (.045, .84, .42), .045, .010), capsule((-.03, .925, .39), (-.045, .84, .42), .045, .010)), '#1d1c22', .7, 300, .0105, **bbox((0, .87, .41), .16))
    tail = part(sunion(.02, capsule((0, .44, -.21), (0, .52, -.30), .05, .02), capsule((0, .43, -.21), (.03, .49, -.32), .04, .012)), '#1d1c22', .7, 200, .011, bone='tail1', **bbox((0, .47, -.25), .16))
    return dict(head=h, parts=[H, hn, hr, two(ear), two(inn), beard, tail], skin=skin, pants='#6d1220', shoe='#ff9a1f', sole='#f3ead8', toe='#1d1c22', face='cabrito', ear=(.44, 1.25, -.04), tail=(0, .43, -.2))

@crew
def calaca():
    skin = '#f1ead9'; mag = '#ff2f87'; flor = '#ff9d1c'
    core = superell((0, 1.235, -.01), (.485, .375, .44), 2.3)
    jaw = superell((0, .955, .085), (.275, .135, .275), 2.8)
    cheek = mirror(ellipsoid((.30, 1.055, .20), (.145, .09, .17)))
    h0 = sunion(.09, core, jaw, cheek)
    temple = mirror(ellipsoid((.52, 1.10, -.02), (.10, .10, .16)))
    h = ssub(.06, h0, temple)
    H = part(h, skin, .38, 2800)
    # flor de cempasúchil del lado izquierdo
    c = V(.435, 1.345, .16); n = V(.86, .22, .46); n /= np.linalg.norm(n); u = np.cross(V(0, 1, 0), n); u /= np.linalg.norm(u); w = np.cross(n, u)
    pet = []
    for r, k, z, s in ((.088, 9, .0, .042), (.058, 7, .026, .036), (.028, 4, .046, .030)):
        for i in range(k):
            a = 2 * np.pi * i / k + r * 9; p = c + (u * np.cos(a) + w * np.sin(a)) * r + n * z
            pet.append(ellipsoid(p, (s, s, s)))
    F = part(sunion(.008, *pet), flor, .6, 1100, .0085, **bbox(c + n * .02, .17))
    leaf = part(sunion(.01, *[capsule(c - n * .012 + (u * np.cos(a) + w * np.sin(a)) * .07, c - n * .02 + (u * np.cos(a) + w * np.sin(a)) * .165, .034, .010) for a in (.7, 2.4, 4.0)]), '#2f9e44', .5, 320, .0095, **bbox(c, .21))
    # trenzas neón
    
    beads = sunion(.012, *[sphere(p, r) for p, r in [((.42, 1.13, -.20), .062), ((.465, 1.035, -.20), .064), ((.488, .94, -.185), .062), ((.488, .85, -.165), .056), ((.480, .77, -.145), .044)]])
    T = part(beads, mag, .45, 620, .0105, **bbox((.47, .95, -.17), (.12, .28, .12)))
    tie = part(torus((.483, .81, -.155), .040, .016, 1), '#ccff00', .35, 160, .008, **bbox((.483, .81, -.155), .07))
    return dict(head=h, parts=[H, F, leaf, two(T), two(tie)], skin=skin, pants='#20151d', shoe='#ff2f87', sole='#ffffff', toe='#ccff00', face='calaca', ear=(.42, 1.16, -.2))

@crew
def espiral():
    skin = '#3ccf91'; dark = '#0f6f57'; pur = '#b06bff'
    core = superell((0, 1.265, -.01), (.52, .40, .455), 2.15)
    chin = ellipsoid((0, .985, .12), (.26, .20, .25))
    h = sunion(.16, core, chin)
    H = part(h, skin, .2, 2700)
    st = polycapsule([(.33, 1.46, -.06), (.45, 1.62, -.08), (.50, 1.78, -.05)], [.036, .028, .022], .02)
    an = part(st, skin, .2, 260, .010, **bbox((.42, 1.62, -.06), (.17, .24, .12)))
    ball = part(sphere((.505, 1.83, -.045), .068), pur, .1, 220, .011, **bbox((.505, 1.83, -.045), .1))
    fins = part(mirror(sinter(.02, ellipsoid((.545, 1.17, -.08), (.13, .11, .16)), lambda P: np.abs(P[:, 1] - 1.17 - (np.abs(P[:, 0]) - .5) * .35) - .024)), pur, .3, 360, .010, lo=(-.70, 1.02, -.27), hi=(.70, 1.32, .1))
    tail = part(polycapsule([(0, .43, -.21), (0, .42, -.36), (0, .50, -.46), (0, .58, -.42), (0, .55, -.36)], [.055, .046, .038, .030, .020], .02), skin, .2, 420, .0105, bone='tail1', **bbox((0, .48, -.33), (.09, .16, .2)))
    return dict(head=h, parts=[H, two(an), two(ball), fins, tail], skin=skin, pants='#2b1650', shoe='#b06bff', sole='#d8fff0', toe='#d8fff0', face='espiral', ear=(.34, 1.47, -.06), tail=(0, .42, -.2))

@crew
def generico():
    skin = '#b7b4ab'; tape = '#8d8a80'
    h = rbox((0, 1.185, 0), (.455, .385, .415), .055)
    H = part(h, skin, .82, 1500, .0125)
    # solapas de caja abiertas arriba y cinta
    flap = part(union(xf(rbox((0, 0, 0), (.40, .012, .13), .010), (0, 1.60, .47), (-.65, 0, 0)), xf(rbox((0, 0, 0), (.40, .012, .13), .010), (0, 1.60, -.47), (.65, 0, 0))), '#a5a298', .85, 420, .0095, lo=(-.5, 1.44, -.66), hi=(.5, 1.76, .66))
    tp = part(inter(inter(grow(h, .007), lambda P: -grow(h, -.02)(P)), lambda P: np.maximum(np.abs(P[:, 0]) - .055, .95 - P[:, 1] if False else -(P[:, 1] - 1.42) if False else np.where(P[:, 2] > 0, 1.52 - P[:, 1], 1.02 - P[:, 1]))), tape, .4, 500, .0095)
    tie = part(sunion(.008, rbox((0, .755, .262), (.036, .030, .026), .012), xf(rbox((0, 0, 0), (.046, .115, .014), .010), (0, .625, .262), (-.03, 0, 0))), '#3b3b3f', .7, 360, .0085, bone='chest', lo=(-.09, .47, .19), hi=(.09, .82, .33))
    return dict(head=h, parts=[H, flap, tp], extra={'corbata': tie}, skin=skin, pants='#55544f', shoe='#2c2c2e', sole='#8d8a80', toe='#6d6b64', face='generico')

# ── Armado ────────────────────────────────────────────────────
def main(only=None, lod=1.0, nombre='personajes'):
    global LOD
    LOD = lod
    body, bscene = build_body()
    meshes = {f'cuerpo/{k}': m for k, m in body.items()}
    meta = {}
    for name, fn in CREW.items():
        if only and name not in only: continue
        c = fn(); h = c['head']
        scene = union(h, torso_outer, sleeve)
        m = merge(*c['parts']).ao(scene, .85)
        meshes[f'{name}/cabeza'] = m
        for k, x in c.get('extra', {}).items(): meshes[f'{name}/{k}'] = x.ao(scene, .85)   # piezas que el juego pone o quita según la ropa
        meshes[f'{name}/cara'] = face_patch(h) if lod == 1 else face_patch(h, nu=14, nv=11)
        # altura de la cabeza en la línea de la gorra, para que asiente bien
        t = raycast(lambda P: -h(P), np.array([[0, 1.36, 0.]] * 4), np.array([[1., 0, 0], [0, 0, 1.], [0, 1, 0], [0, 0, -1.]]))
        meta[name] = {k: c[k] for k in ('skin', 'pants', 'shoe', 'sole', 'toe', 'face')}
        for k in ('ear', 'tail', 'tail2'):
            if k in c: meta[name][k] = [round(float(x), 4) for x in c[k]]
        meta[name]['fit'] = [round(float(x), 4) for x in t]
        print(name, len(m.f), 'tri', meta[name]['fit'])
    pack(os.path.join(OUT, nombre), meshes, {'bones': BONES, 'parent': PARENT, 'rest': [list(REST[b]) for b in BONES], 'crew': meta})

if __name__ == '__main__':
    main(sys.argv[1:] or None)
    main(sys.argv[1:] or None, .30, 'personajes_lod')
