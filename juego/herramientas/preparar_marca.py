#!/usr/bin/env python3
"""
ESTAMPADOS Y MARCA INKCAP para el juego 1.0.
Baja las fotos de producto de www.inkcap.com.mx, recorta el estampado, le
quita la tela (deja solo la tinta, con transparencia) y empareja la luz.

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt /opt/bl/venv/bin/python preparar_marca.py

Salida: recursos/marca/artistas/*.webp  → NO se sube a git (repositorio público;
falta la licencia digital de cada artista). Son provisionales: lo ideal es el
archivo original de cada quien.
"""
import os
import ssl
import urllib.request
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'recursos', 'marca', 'artistas')
CACHE = os.environ.get('INKCAP_CACHE', '/tmp/inkcap-fotos')
SITE = 'https://www.inkcap.com.mx/productos/'

# id, foto, recorte (x0,y0,x1,y1), tipo de tela, giro en grados, ancho de salida
PIEZAS = [
    ('cafeina', '1793240191_inkcap-jotch-6.webp', (150, 450, 600, 1105), 'blanca', 1.5, 640),
    ('mandala', '1784099119_6a57312fbb36a_alien1-inkcap.webp', None, 'a mano', 0, 0),
    ('cabra', '1775092983_1774480030-69c46a9e3d011-whatsapp-image-2026-02-21-at-142205.webp', (318, 318, 900, 950), 'negra', 0, 640),
    ('spooky', '1790092262_spooky5.webp', None, 'a mano', 0, 0),
    ('spooky-tag', '1788492198_6a9a39a6bf6b7_spooky4.webp', (310, 715, 690, 930), 'lila', 11, 512),
]


def get(name):
    os.makedirs(CACHE, exist_ok=True); p = os.path.join(CACHE, name)
    if not os.path.exists(p):
        rq = urllib.request.Request(SITE + name, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(rq, context=ssl.create_default_context()) as r, open(p, 'wb') as h: h.write(r.read())
    return cv2.imread(p)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def fabric_estimate(img, mask):
    """Color local de la tela: promedio borroso solo de los pixeles que son tela."""
    m = mask.astype(np.float32); f = img.astype(np.float32); s = max(img.shape[:2]) / 9
    num = cv2.GaussianBlur(f * m[..., None], (0, 0), s); den = cv2.GaussianBlur(m, (0, 0), s)
    g = (f * m[..., None]).sum((0, 1)) / max(m.sum(), 1)
    w = np.clip(den / .05, 0, 1)[..., None]
    return num / np.maximum(den, 1e-4)[..., None] * w + g * (1 - w)


def matte(bgr, kind):
    im = bgr.astype(np.float32); lab = cv2.cvtColor((im / 255).astype(np.float32), cv2.COLOR_BGR2LAB)
    hsv = cv2.cvtColor((im / 255).astype(np.float32), cv2.COLOR_BGR2HSV); sat, val = hsv[..., 1], hsv[..., 2]
    chroma = np.hypot(lab[..., 1], lab[..., 2])
    if kind == 'blanca':
        fab = (sat < .13) & (val > .62); F = fabric_estimate(im, fab)
        flat = np.clip(im / F * 250, 0, 255)
        l2 = cv2.cvtColor((flat / 255).astype(np.float32), cv2.COLOR_BGR2LAB); c2 = np.hypot(l2[..., 1], l2[..., 2])
        a = np.maximum(ss(9, 24, c2), ss(90, 70, l2[..., 0])); out = flat
    elif kind == 'negra':
        k = np.max(im, 2); a = ss(40, 74, k); a = np.maximum(a, ss(.35, .6, sat) * ss(34, 56, k)); out = np.clip((im - 14) * 1.12, 0, 255)
    else:  # lila
        fab = (lab[..., 1] > 14) & (lab[..., 1] < 38) & (lab[..., 2] < -4) & (lab[..., 0] > 38) & (lab[..., 0] < 70); F = fabric_estimate(im, fab)
        T = np.array([188, 128, 196], np.float32); flat = np.clip(im / np.maximum(F, 1) * T, 0, 255)
        l2 = cv2.cvtColor((flat / 255).astype(np.float32), cv2.COLOR_BGR2LAB); t = cv2.cvtColor((T / 255)[None, None], cv2.COLOR_BGR2LAB)[0, 0]
        d = np.sqrt(((l2[..., 0] - t[0]) * .55) ** 2 + (l2[..., 1] - t[1]) ** 2 + (l2[..., 2] - t[2]) ** 2)
        a = ss(11, 25, d); out = flat
    return out, a


def sat_of(bgr):
    return cv2.cvtColor((bgr.clip(0, 255) / 255).astype(np.float32), cv2.COLOR_BGR2HSV)[..., 1]


# ── Recortes con la silueta trazada a mano ────────────────────
# La tela de estas dos fotos hace sombras tan oscuras como la tinta: por color solo no se separan.
PETALOS = [(568, 138), (700, 172), (780, 245), (850, 185), (990, 142), (1060, 240), (1097, 345), (1200, 345), (1330, 395), (1325, 540), (1287, 650), (1380, 700),
           (1455, 815), (1380, 920), (1275, 975), (1300, 1080), (1303, 1228), (1200, 1262), (1105, 1255), (1080, 1360), (1010, 1468), (880, 1425), (798, 1345), (720, 1425),
           (608, 1472), (530, 1360), (498, 1250), (400, 1255), (285, 1225), (282, 1080), (312, 965), (210, 925), (130, 822), (205, 695), (288, 645), (240, 540),
           (230, 392), (350, 345), (462, 340), (490, 240)]
CAPUCHA = [(250, 812), (205, 775), (190, 750), (194, 715), (212, 688), (200, 650), (205, 630), (228, 605), (212, 580), (198, 540), (193, 480), (196, 400),
           (205, 375), (228, 340), (250, 310), (262, 290), (268, 268), (276, 264), (286, 285), (300, 274), (340, 266), (380, 270), (402, 278), (410, 262),
           (418, 265), (424, 292), (445, 311), (467, 334), (483, 357), (489, 385), (492, 410), (493, 450), (491, 500), (487, 543), (472, 578), (482, 590),
           (480, 610), (462, 640), (475, 660), (480, 690), (470, 725), (458, 740), (430, 745), (330, 800)]
LETRERO = [(232, 832), (236, 818), (268, 806), (300, 808), (330, 796), (350, 772), (385, 748), (420, 748), (446, 732), (480, 730), (494, 745), (496, 775),
           (490, 800), (478, 815), (440, 830), (400, 850), (360, 868), (340, 880), (306, 905), (280, 900), (262, 880), (258, 850)]


def elipse(n): return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


def mayor(m):
    cs, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    z = np.zeros(m.shape, np.uint8); cv2.drawContours(z, [max(cs, key=cv2.contourArea)], -1, 1, -1); return z


def poligono(H, p, k=1, g=0):
    z = np.zeros(H, np.uint8); cv2.fillPoly(z, [np.array(p) * k], 1)
    if g: z = (cv2.dilate if g > 0 else cv2.erode)(z, elipse(2 * abs(g) + 1))
    return z


def mandala(foto):
    im = cv2.resize(foto[130:945, 110:920], None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4)
    lab = cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), 1.5).astype(np.float32) / 255, cv2.COLOR_BGR2LAB); l, c = lab[..., 0], np.hypot(lab[..., 1], lab[..., 2])
    H = l.shape; yy, xx = np.mgrid[0:H[0], 0:H[1]]; r = np.hypot(xx - 780, yy - 800)
    P = poligono(H, PETALOS); cerca = cv2.distanceTransform(1 - P, cv2.DIST_L2, 5) < 26
    W = mayor(cv2.morphologyEx(((P > 0) | ((l > 72) & (c < 14) & (r < 690) & cerca)).astype(np.uint8), cv2.MORPH_OPEN, elipse(9)))   # hasta la línea blanca de afuera
    d = cv2.distanceTransform(1 - W, cv2.DIST_L2, 5); ang = np.degrees(np.arctan2(yy - 800, xx - 787)); u = ang % 36; junta = np.minimum(np.abs(u - 18), 36 - np.abs(u - 18))
    limpia = (np.abs(ang + 18) > 14) & (np.abs(ang - 126) > 14)     # en esas dos juntas la tela está en sombra: se queda sin hojita
    m = ((d < 27) & (l < 40)) | (W > 0) | ((junta < 8) & limpia & (l < 13) & (d < 27 + (8 - junta) * 12))
    m = mayor(cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, elipse(7)))
    # empareja la luz con lo blanco del propio estampado
    f = im.astype(np.float32); v = f.max(2); b = ((l > 60) & (c < 16) & (r < 690)).astype(np.float32); g = (v * b).sum() / b.sum()
    luz = (cv2.GaussianBlur(v * b, (0, 0), 60) + g * 2e-3) / (cv2.GaussianBlur(b, (0, 0), 60) + 2e-3)
    return np.clip((np.clip(f * np.clip(244 / luz, .9, 1.7)[..., None], 0, 255) - 20) * 1.1, 0, 255), ss(.35, .75, cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.6))


def spooky(foto):
    im = cv2.resize(foto[400:1200, 200:760], (1400, 2000), interpolation=cv2.INTER_LANCZOS4); H = im.shape[:2]
    B, G, R = cv2.split(cv2.GaussianBlur(im, (0, 0), 1.8).astype(np.float32)); V = np.maximum(np.maximum(R, G), B)
    gc = np.full(H, cv2.GC_BGD, np.uint8); gc[poligono(H, CAPUCHA, 2, 14) > 0] = cv2.GC_PR_BGD; gc[poligono(H, CAPUCHA, 2) > 0] = cv2.GC_PR_FGD; gc[poligono(H, CAPUCHA, 2, -14) > 0] = cv2.GC_FGD
    cv2.grabCut(im, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    ella = mayor(cv2.morphologyEx(((gc == 1) | (gc == 3)).astype(np.uint8), cv2.MORPH_OPEN, elipse(9))); ella = mayor(np.maximum(ella, poligono(H, CAPUCHA, 2, -3)))
    ella = ss(.3, .75, cv2.GaussianBlur(ella.astype(np.float32), (0, 0), 2))
    y, x = np.mgrid[0:H[0], 0:H[1]] / 2
    # rosa del aerosol: el rojo muy por encima del azul (la tela los trae parejos aunque le dé sombra)
    q = (R - B) / np.maximum(V, 1); fino = (y < 320) | ((y < 450) & (x > 520)); rosa = np.where(fino, ss(.035, .13, q), ss(.10, .24, q)) * ss(90, 130, R)
    blanco = ss(.80, .90, G / np.maximum(np.maximum(R, B), 1)) * ss(165, 200, V)
    zona = (x > 62) & (x < 578) & (y > 112) & (y < 935) & ~((x > 520) & (y > 700)) & ~((x < 150) & (y > 860)) & ~((x > 524) & (y > 540)) & ~((x > 500) & (y > 588) & (y < 612))
    zl = poligono(H, LETRERO, 2, 26); zl[(y > 815) & (x > 225) & (x < 520) & (y < 940)] = 1
    k = np.maximum(rosa, blanco * (zl > 0)); lleno = cv2.morphologyEx(((k * (zl > 0)) > .4).astype(np.uint8), cv2.MORPH_CLOSE, elipse(15)) * poligono(H, LETRERO, 2, -6)
    a = np.maximum(np.maximum(k * zona, ella), cv2.GaussianBlur(lleno.astype(np.float32), (0, 0), 1.5))
    _, lb, st, _ = cv2.connectedComponentsWithStats((a > .35).astype(np.uint8), connectivity=8)
    a[(lb > 0) & np.isin(lb, np.where(st[:, 4] < 40)[0])] = 0
    M = cv2.getRotationMatrix2D((H[1] / 2, H[0] / 2), -7, 1); gira = lambda i: cv2.warpAffine(i, M, H[::-1], flags=cv2.INTER_LINEAR)
    return np.clip(gira(im.astype(np.float32) * a[..., None]) / np.maximum(gira(a.astype(np.float32)), 1e-3)[..., None], 0, 255), gira(a.astype(np.float32))


A_MANO = {'mandala': (mandala, 760), 'spooky': (spooky, 640)}


def guarda(id_, rgb, a, W=0):
    ys, xs = np.where(a > .3); p = 6; Y0, Y1, X0, X1 = max(ys.min() - p, 0), ys.max() + p, max(xs.min() - p, 0), xs.max() + p
    bgra = np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8)[Y0:Y1, X0:X1]
    if W and bgra.shape[1] > W: bgra = cv2.resize(bgra, None, fx=W / bgra.shape[1], fy=W / bgra.shape[1], interpolation=cv2.INTER_AREA)
    # nitidez ligera
    bl = cv2.GaussianBlur(bgra[..., :3], (0, 0), 1.6); bgra[..., :3] = cv2.addWeighted(bgra[..., :3], 1.45, bl, -.45, 0)
    cv2.imwrite(os.path.join(OUT, id_ + '.webp'), bgra, [cv2.IMWRITE_WEBP_QUALITY, 86]); print(id_, bgra.shape, os.path.getsize(os.path.join(OUT, id_ + '.webp')) // 1024, 'KB')



def main():
    os.makedirs(OUT, exist_ok=True)
    for id_, foto, box, kind, ang, W in PIEZAS:
        im = get(foto)
        if id_ in A_MANO: f, ancho = A_MANO[id_]; guarda(id_, *f(im), ancho); continue
        x0, y0, x1, y1 = box; c = ((x0 + x1) / 2, (y0 + y1) / 2)
        if ang: im = cv2.warpAffine(im, cv2.getRotationMatrix2D(c, ang, 1), im.shape[1::-1], flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        cr = im[y0:y1, x0:x1]; s = W / cr.shape[1]
        cr = cv2.resize(cr, None, fx=s, fy=s, interpolation=cv2.INTER_LANCZOS4); cr = cv2.bilateralFilter(cr, 7, 22, 5)
        rgb, a = matte(cr, kind)
        # quita motas sueltas pegadas a la orilla del recorte
        n, lb, st, _ = cv2.connectedComponentsWithStats((a > .35).astype(np.uint8), connectivity=8)
        for i in range(1, n):
            x, y, w, h, ar = st[i]
            edge = x <= 1 or y <= 1 or x + w >= a.shape[1] - 1 or y + h >= a.shape[0] - 1
            if ar < 26 or (edge and ar < a.size * .2): a[lb == i] = 0
        if id_ == 'spooky-tag': a = np.where(cv2.GaussianBlur((sat_of(rgb) > .62).astype(np.float32), (0, 0), 7) > .12, a, 0)
        guarda(id_, rgb, a)


if __name__ == '__main__': main()
