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
    ('mandala', '1784099119_6a57312fbb36a_alien1-inkcap.webp', (150, 170, 880, 905), 'gris', 0, 720),
    ('cabra', '1775092983_1774480030-69c46a9e3d011-whatsapp-image-2026-02-21-at-142205.webp', (318, 318, 900, 950), 'negra', 0, 640),
    ('spooky', '1790092262_spooky5.webp', (255, 455, 690, 1150), 'lila', -7, 640),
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
    elif kind == 'gris':
        fab = (chroma < 9) & (lab[..., 0] > 30) & (lab[..., 0] < 52); F = fabric_estimate(im, fab)
        g = F.mean(2, keepdims=True); flat = np.clip(im / g * 96, 0, 255)
        l2 = cv2.cvtColor((flat / 255).astype(np.float32), cv2.COLOR_BGR2LAB); L0 = 41
        a = np.maximum.reduce([ss(9, 18, np.abs(l2[..., 0] - L0)), ss(9, 18, np.hypot(l2[..., 1], l2[..., 2]))])
        # todo lo de adentro de la silueta es tinta
        m = (a > .5).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); c = max(cs, key=cv2.contourArea)
        z = np.zeros_like(m); cv2.drawContours(z, [c], -1, 1, -1); a = cv2.GaussianBlur(z.astype(np.float32), (0, 0), 1.1)
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; r = np.hypot(xx - a.shape[1] * .487, yy - a.shape[0] * .490) / a.shape[1]
        a *= (r < .468)
        out = np.clip((flat - 22) * 1.28, 0, 255)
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


def main():
    os.makedirs(OUT, exist_ok=True)
    for id_, foto, box, kind, ang, W in PIEZAS:
        im = get(foto); x0, y0, x1, y1 = box; c = ((x0 + x1) / 2, (y0 + y1) / 2)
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
        if id_ == 'spooky':   # pliegues de tela fuera del dibujo
            h, w = a.shape; yy, xx = np.mgrid[0:h, 0:w]; yy = yy / h; xx = xx / w
            a[(xx > .80) & (yy > .60)] = 0; a[(xx > .90) & (yy > .30)] = 0; a[(xx < .20) & (yy > .72)] = 0; a[(xx > .84) & (yy < .06)] = 0; a[(xx < .235) & (yy > .84)] = 0; a[(xx > .725) & (yy > .60) & (yy < .80)] = 0
        if id_ == 'spooky-tag': a = np.where(cv2.GaussianBlur((sat_of(rgb) > .62).astype(np.float32), (0, 0), 7) > .12, a, 0)
        ys, xs = np.where(a > .3); p = 6; Y0, Y1, X0, X1 = max(ys.min() - p, 0), ys.max() + p, max(xs.min() - p, 0), xs.max() + p
        bgra = np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8)[Y0:Y1, X0:X1]
        # nitidez ligera
        bl = cv2.GaussianBlur(bgra[..., :3], (0, 0), 1.6); bgra[..., :3] = cv2.addWeighted(bgra[..., :3], 1.45, bl, -.45, 0)
        cv2.imwrite(os.path.join(OUT, id_ + '.webp'), bgra, [cv2.IMWRITE_WEBP_QUALITY, 86]); print(id_, bgra.shape, os.path.getsize(os.path.join(OUT, id_ + '.webp')) // 1024, 'KB')


if __name__ == '__main__': main()
