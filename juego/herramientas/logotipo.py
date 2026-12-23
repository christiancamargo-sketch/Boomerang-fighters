"""Logotipo GORRAZO con las proporciones del logo de INKCAP: alto 274, asta 88, ranura 23, colita que subraya."""
import os, math
A = os.path.join(os.path.dirname(__file__), '../recursos/ui'); H = 274
def rp(pts):
    """polígono con esquinas redondeadas: (x, y, r)"""
    n = len(pts); d = ''
    for i in range(n):
        x, y, r = (*pts[i], 0)[:3]; px, py = pts[i - 1][:2]; qx, qy = pts[(i + 1) % n][:2]
        a, b = math.hypot(px - x, py - y), math.hypot(qx - x, qy - y); r = min(r, a * .5, b * .5)
        s = (x + (px - x) / a * r, y + (py - y) / a * r); e = (x + (qx - x) / b * r, y + (qy - y) / b * r)
        d += ('L' if d else 'M') + f'{s[0]:.1f} {s[1]:.1f}' + (f'Q{x:.1f} {y:.1f} {e[0]:.1f} {e[1]:.1f}' if r else '')
    return d + 'Z'
mv = lambda P, dx, dy=0: [(p[0] + dx, p[1] + dy, *p[2:]) for p in P]
R, r = 34, 9
G = [[(0, 0, R), (200, 0, R), (200, 112, r), (111, 112, 2), (111, 69, 2), (88, 69, 2), (88, 205, 2), (111, 205, 2), (111, 166, 2), (100, 166, 2), (100, 134, 2), (200, 134, r), (200, 274, R), (0, 274, R)]]
O = [[(0, 0, R), (200, 0, R), (200, 274, R), (0, 274, R)], [(88, 69, 2), (88, 205, 2), (111, 205, 2), (111, 69, 2)]]
RR = [[(0, 0, r), (203, 0, R), (203, 132, 26), (178, 150, 6), (203, 170, 22), (207, 274, r), (119, 274, r), (113, 176, 4), (88, 176, 2), (88, 274, r), (0, 274, r)], [(88, 67, 2), (88, 113, 2), (113, 113, 2), (113, 67, 2)]]
# primera R: la pierna baja y subraya, como la «n» de INKCAP
R1 = [[(0, 0, r), (203, 0, R), (203, 132, 26), (178, 150, 6), (203, 170, 22), (203, 292, 4), (640, 292, 6), (640, 360, 10), (113, 360, 34), (113, 176, 2), (88, 176, 2), (88, 274, r), (0, 274, r)], RR[1]]
AA = [[(0, 0, R), (200, 0, R), (200, 274, r), (111, 274, r), (111, 171, 2), (88, 171, 2), (88, 274, r), (0, 274, r)], [(88, 68, 2), (88, 103, 2), (111, 103, 2), (111, 68, 2)]]
Z = [[(0, 0, r), (200, 0, 26), (200, 104, 20), (104, 205, 2), (200, 205, r), (200, 274, r), (0, 274, 26), (0, 172, 20), (98, 69, 2), (0, 69, r)]]
x, letras, S = 0, [], [(G, 200), (O, 200), (R1, 205), (RR, 207), (AA, 200), (Z, 200), (O, 200)]
for L, w in S: letras.append(''.join(rp(mv(p, x)) for p in L)); x += w + 21
W = x - 21
# gorrita de lado sobre la última O
gx = W - 200
cap = ['M18 0C12 -78 56 -116 108 -118C164 -118 196 -78 197 -24C246 -30 292 -20 306 4C309 14 300 18 288 15C250 5 214 2 180 2L30 2C22 2 18 2 18 0Z', 'M100 -118a13 9 0 0 1 26 0z']
os.makedirs(A, exist_ok=True)
vb = f'-6 -146 {W+116} 514'
open(os.path.join(A, 'gorrazo.svg'), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" fill="currentColor" fill-rule="evenodd">' + ''.join(f'<path class="l l{i}" d="{d}"/>' for i, d in enumerate(letras)) + f'<g class="gorra" transform="translate({gx-14} -10) rotate(-7 100 0)"><path d="{cap[0]}"/><path d="{cap[1]}"/></g></svg>')
print(W, vb)
