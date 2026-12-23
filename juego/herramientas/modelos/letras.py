"""Saca del logo real los contornos limpios de cada letra (rectas donde hay rectas) → src/datos/letras.js
Sirve para letras gigantes en 3D con Taller.placa(): cantos nítidos y pocos triángulos."""
import os, json, sys
import numpy as np, cv2
AQUI = os.path.dirname(os.path.abspath(__file__)); LOGO = os.path.join(AQUI, '../../recursos/marca/logo-inkcap.png'); SAL = os.path.join(AQUI, '../../src/datos/letras.js')
a = cv2.imread(LOGO, cv2.IMREAD_UNCHANGED)[:, :, 3]; K = 4
a = cv2.copyMakeBorder(a, 20, 20, 20, 20, cv2.BORDER_CONSTANT); g = cv2.GaussianBlur(cv2.resize(a, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC), (0, 0), K * .9); m = (g > 127).astype(np.uint8)
cs, h = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); h = h[0]; eps = float(sys.argv[1]) if len(sys.argv) > 1 else 1.1
def limpia(p):
    q = [p[0]]
    for v in p[1:]:
        if np.hypot(*(v - q[-1])) < 6.5 * K: q[-1] = (q[-1] + v) / 2
        else: q.append(v)
    if len(q) > 3 and np.hypot(*(q[0] - q[-1])) < 6.5 * K: q[0] = (q[0] + q[-1]) / 2; q.pop()
    q = np.array(q)
    for _ in range(6):                       # endereza lo casi vertical / horizontal
        for i in range(len(q)):
            j = (i + 1) % len(q); d = np.abs(q[i] - q[j])
            for e in (0, 1):
                if d[e] < 3.2 * K and d[1 - e] > 14 * K: q[i, e] = q[j, e] = (q[i, e] + q[j, e]) / 2
    return q
ap = lambda c: limpia(cv2.approxPolyDP(c, eps * K, True)[:, 0, :].astype(float))
ext = [i for i in range(len(cs)) if h[i][3] < 0 and cv2.contourArea(cs[i]) > 900 * K]; todo = np.concatenate([cs[i][:, 0, :] for i in ext]); x0, y0 = todo.min(0); x1, y1 = todo.max(0); W = x1 - x0; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
N = lambda p: [[round((x - cx) / W, 4), round(-(y - cy) / W, 4)] for x, y in p]
L = sorted(({'c': N(ap(cs[i])), 'h': [N(ap(cs[j])) for j in range(len(cs)) if h[j][3] == i and cv2.contourArea(cs[j]) > 60 * K]} for i in ext), key=lambda l: min(p[0] for p in l['c']))
with open(SAL, 'w') as f: f.write('// Contornos del logo INKCAP (los genera herramientas/modelos/letras.py). Ancho total = 1, centrado; y hacia arriba.\nexport const LETRAS = ' + json.dumps(L, separators=(',', ':')) + f';\nexport const LETRAS_ALTO = {round((y1 - y0) / W, 4)};\n')
print(len(L), 'letras', [(len(l['c']), [len(q) for q in l['h']]) for l in L], os.path.getsize(SAL))
im = np.full((400, 1240, 3), 40, np.uint8)
for l in L:
    for p in [l['c'], *l['h']]:
        q = (np.array(p) * [1200, -1200] + [620, 200]).astype(int); cv2.polylines(im, [q], True, (0, 255, 200), 1, cv2.LINE_AA)
        for x, y in q: cv2.circle(im, (int(x), int(y)), 3, (80, 80, 255), -1)
if len(sys.argv) > 2: cv2.imwrite(sys.argv[2], im)
