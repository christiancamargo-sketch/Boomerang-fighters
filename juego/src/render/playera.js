// ─────────────────────────────────────────────────────────────
// PLAYERA por código: la tela se teje fila por fila (bajo → sisa → cuello, y
// cada manga desde su sisa), así el dobladillo, los puños y el cuello salen
// parejos y el estampado no se estira. La forma sale de un volumen suave
// (torso + mangas) al que la malla se acomoda; se modela con los brazos ya
// colgando y luego se «desacomoda» al reposo del esqueleto.
// Lienzo (ver telas.js): v 0–.75 frente | espalda en metros reales,
// .77–.965 manga desenrollada, .975–1 color del cuello.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

const { abs, min, max, hypot, sqrt, sin, cos, atan2, PI, sign } = Math;
const lerp = (a, b, t) => a + (b - a) * t, pasa = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k / 6; };

const CUELGA = -.36, HX = .265, HY = .695;                 // giro del brazo en reposo (BRAZO − .10 en muneco.js) y su articulación
const NX = 2.5, CZ = .005, al = (a) => a * a * sqrt(a);      // al(a) = a ** NX, tres veces más rápido
// Dos cortes, los de la tienda: regular (180 g) y oversize (250 g: hombro caído, manga al codo, más holgada). Y cada uno en dos versiones:
//   puesta   → la que traen los muñecos: a su cuerpo de juguete y con el largo hasta la cadera (el pantalón empieza en .48)
//   catalogo → la prenda sola (tienda, vestidor y ganchos), en metros reales: más larga que ancha
// w, d: medio ancho y medio fondo · hom: cuánto cierran los hombros · bajo: orilla · sisa: donde empieza la manga
// mx, my, ang, ml, r0, r1: arranque, caída, largo y radios de la manga · cr, cz: cuello
const CORTES = {
  puesta: { w: .302, d: .234, hom: .135, bajo: .282, sisa: .592, mx: .232, my: .700, ang: -.68, ml: .218, r0: .094, r1: .119, cr: .131, cz: .012 },
  'puesta-oversize': { w: .318, d: .246, hom: .140, bajo: .262, sisa: .570, mx: .244, my: .684, ang: -.70, ml: .250, r0: .100, r1: .126, cr: .131, cz: .012 },
  catalogo: { w: .258, d: .148, hom: .238, bajo: .122, sisa: .558, mx: .194, my: .704, ang: -.80, ml: .205, r0: .077, r1: .094, cr: .096, cz: .030, suelta: true },
  'catalogo-oversize': { w: .290, d: .160, hom: .232, bajo: .082, sisa: .510, mx: .224, my: .672, ang: -.92, ml: .276, r0: .084, r1: .104, cr: .098, cz: .030, suelta: true },
};
/** El corte de una prenda del catálogo de ropa. uso: 'puesta' o 'catalogo'. */
export const corteDe = (p, uso = 'puesta') => (p?.corte === 'oversize' ? `${uso}-oversize` : uso);
export const TECHO = .83, CUERPO_V = .75, MANGA_V = [.77, .965], MANGA_L = .27; // la manga con su puño mide MANGA_L en el lienzo
const listos = new Map();
/** Volumen y medidas de un corte. lado: un cuarto de contorno (lo que ocupa media cara en el lienzo) · alto: metros de tela que caben en el lienzo. */
export function molde(corte = 'puesta') {
  if (listos.has(corte)) return listos.get(corte); const C = CORTES[corte], AX = cos(C.ang), AY = sin(C.ang);
  const baja = (y) => min(1, max(0, (y - C.bajo) / (.80 - C.bajo))), ancho = (y) => C.w + .006 - .014 * baja(y) - C.hom * pasa(.72, 1, y), fondo = (y) => C.d + .004 - .012 * baja(y) - C.d * .37 * pasa(.76, 1, y);
  const torso = (x, y, z) => { if (y !== uy) { uy = y; uw = ancho(y); ud = fondo(y); } const w = uw, d = ud, q = al(abs(x) / w) + al(abs(z - CZ) / d); return -smin(-(q ** (1 / NX) - 1) * min(w, d), -(y - .815), .10); };
  let uy = NaN, uw = 0, ud = 0; const manga = (x, y, z) => { const X = abs(x) - C.mx, Y = y - C.my, t = min(1, max(0, (X * AX + Y * AY) / C.ml)); const a = X - AX * C.ml * t, b = Y - AY * C.ml * t, c = z - .004; return sqrt(a * a + b * b + c * c) - lerp(C.r0, C.r1, t); };
  let lado = 0, px = 0, pz = fondo(.5); for (let i = 1; i <= 400; i++) { const a = PI / 2 * (1 - i / 400), x = ancho(.5) * cos(a) ** (2 / NX), z = fondo(.5) * max(0, sin(a)) ** (2 / NX); lado += hypot(x - px, z - pz); px = x; pz = z; }
  const M = { ...C, AX, AY, ancho, fondo, tela: (x, y, z) => smin(torso(x, y, z), manga(x, y, z), .055), basta: C.bajo + .040, lado, alto: TECHO - C.bajo + .007 }; listos.set(corte, M); return M;
}
const cabeza = (x, y, z) => { const a = abs(x) / .47, b = abs(y - 1.18) / .40, c = abs(z) / .43; return ((al(a) + al(b) + al(c)) ** (1 / NX) - 1) * .40; };

/** Caída: ondas del bajo, tirones de la axila y una arruga floja en la panza. Casi nada donde va el estampado. */
function pliegues(x, y, z, C) {
  const th = atan2(z, x), ax = abs(x), bajo = pasa(C.bajo + .27, C.bajo + .02, y), lib = 1 - .6 * pasa(.20, .10, ax) * pasa(.05, .12, abs(z));
  let f = (.0085 * bajo * cos(th * 6 + .5) + .0042 * bajo * sin(th * 10 + 1.1)) * lib;
  const ex = exp2(ax - C.w + .020, y - C.sisa + .017, .0075); f += .0085 * ex * sin((ax * .95 - y) * 40 + sign(z) * .5 + sign(x) * .4);
  f += .0050 * exp2(ax - C.w + .070, y - lerp(C.bajo, C.sisa, .5), .010) * sin((ax * .55 + y) * 46 + sign(x * z) * .8);
  f -= .0040 * pasa(.70, .55, y) * pasa(C.bajo + .05, C.bajo + .15, y) * max(0, cos(th * 2)) ** 2; // el costado se mete un poco
  return f;
}
const exp2 = (a, b, k) => Math.exp(-(a * a + b * b) / k);

export function creaPlayera(lod = 0, corte = 'puesta') {
  const Q = molde(corte), { AX, AY, ancho, fondo, tela, bajo: BAJO, basta: BASTA, sisa: SISA, mx: SX, my: SY, ml: LARGO, r0: RM0, r1: RM1, cr: CUELLO, cz: CUELLOZ, lado: LADO, alto: ALTO } = Q;
  const N = lod ? 32 : 64, c = N / 16, r0 = lod ? 4 : 8, RA = lod ? 4 : 8, RC = lod ? 2 : 4, K = lod ? 3 : 6, P = 2 * (2 * c + RA), r1 = r0 + RA, R = r1 + RC;
  const X = [], Y = [], Z = [], WL = [], WR = [], TI = []; const pt = (x, y, z) => { X.push(x); Y.push(y); Z.push(z); WL.push(0); WR.push(0); TI.push(1); return X.length - 1; };
  // ── 1. Puntos de arranque ──
  const B = []; for (let r = 0; r <= R; r++) { const F = []; for (let i = 0; i < N; i++) {
    const a = i / N * 2 * PI, lado = i <= c || i >= N - c ? 0 : abs(i - N / 2) <= c ? 1 : -1; if (lado >= 0 && r > r0 && r < r1 && (lado ? abs(i - N / 2) < c : min(i, N - i) < c)) { F.push(-1); continue; }
    const t = r <= r0 ? 0 : (r - r0) / (R - r0), k = 1 - cos(t * PI / 2), y = r === 0 ? BAJO : r === 1 ? BASTA : r <= r0 ? lerp(BASTA, SISA, (r - 1) / (r0 - 1)) : SISA + (.807 - SISA) * sin(t * PI / 2);
    const w = ancho(y), d = fondo(y), cx = sign(cos(a)) * abs(cos(a)) ** (2 / NX) * w, cz = sign(sin(a)) * abs(sin(a)) ** (2 / NX) * d + CZ;
    F.push(pt(lerp(cx, CUELLO * cos(a), k), y, lerp(cz, CUELLO * sin(a) + CUELLOZ, k)));
  } B.push(F); }
  const M = [1, -1].map((s) => { // anillos de manga; el primero es la sisa y comparte puntos con el torso
    const col = (j) => (s > 0 ? (j + N) % N : N / 2 - j), L = []; for (let j = -c; j < c; j++) L.push(B[r0][col(j)]); for (let r = r0; r < r1; r++) L.push(B[r][col(c)]); for (let j = c; j > -c; j--) L.push(B[r1][col(j)]); for (let r = r1; r > r0; r--) L.push(B[r][col(-c)]);
    const G = [L]; for (let k = 1; k <= K; k++) { const A = []; for (let l = 0; l < P; l++) { const a = -PI * .75 + 2 * PI * l / P, t = LARGO * (.25 + .75 * k / K), ra = lerp(RM0, RM1, t / LARGO); A.push(pt(s * (SX + AX * t - AY * ra * sin(a)), SY + AY * t + AX * ra * sin(a), .004 + ra * cos(a))); } G.push(A); } return G;
  });
  // ── 2. Se acomoda: cada punto busca el centro de sus vecinos y regresa a la superficie ──
  const n = X.length, V = Array.from({ length: n }, () => new Set()), une = (a, b) => { if (a >= 0 && b >= 0) { V[a].add(b); V[b].add(a); } };
  B.forEach((F, r) => F.forEach((p, i) => { une(p, F[(i + 1) % N]); if (r < R) une(p, B[r + 1][i]); })); M.forEach((G) => G.forEach((A, k) => A.forEach((p, l) => { une(p, A[(l + 1) % P]); if (k < K) une(p, G[k + 1][l]); })));
  const fijo = new Map(); B[0].forEach((p) => fijo.set(p, 1)); B[1].forEach((p) => fijo.set(p, 2)); B[R].forEach((p) => fijo.set(p, 3)); M.forEach((G) => G[K].forEach((p) => fijo.set(p, 4)));
  const costura = new Set(), medio = new Set(); B.forEach((F) => { for (const i of [0, N / 2]) if (F[i] >= 0) costura.add(F[i]); for (const i of [N / 4, N * .75]) medio.add(F[i]); });
  const E = 1e-3, g = [0, 0, 0], grad = (x, y, z) => { g[0] = tela(x + E, y, z) - tela(x - E, y, z); g[1] = tela(x, y + E, z) - tela(x, y - E, z); g[2] = tela(x, y, z + E) - tela(x, y, z - E); const q = hypot(g[0], g[1], g[2]) || 1; g[0] /= q; g[1] /= q; g[2] /= q; return q / (2 * E); };
  const nx = new Float64Array(n), ny = new Float64Array(n), nz = new Float64Array(n), vec = V.map((s) => [...s]);
  const ata = (p) => { const f = fijo.get(p); if (f === 1) Y[p] = BAJO; else if (f === 2) Y[p] = BASTA; else if (f === 4) { const s = sign(X[p]), q = LARGO - ((abs(X[p]) - SX) * AX + (Y[p] - SY) * AY); X[p] += s * AX * q; Y[p] += AY * q; } if (costura.has(p)) Z[p] = CZ; if (medio.has(p)) X[p] = 0; };
  for (let it = 0, IT = lod ? 26 : 34; it < IT; it++) {
    for (let p = 0; p < n; p++) { if (fijo.get(p) === 3) continue; let a = 0, b = 0, d = 0; for (const q of vec[p]) { a += X[q]; b += Y[q]; d += Z[q]; } const m = vec[p].length; nx[p] = lerp(X[p], a / m, .7); ny[p] = lerp(Y[p], b / m, .7); nz[p] = lerp(Z[p], d / m, .7); }
    for (let p = 0; p < n; p++) { if (fijo.get(p) === 3) { if (!it) { for (let j = 0; j < 6; j++) Y[p] -= tela(X[p], Y[p], Z[p]) * .9; } continue; } X[p] = nx[p]; Y[p] = ny[p]; Z[p] = nz[p]; ata(p); const f = tela(X[p], Y[p], Z[p]), q = max(.5, grad(X[p], Y[p], Z[p])), h = max(-.03, min(.03, f / q)); X[p] -= g[0] * h; Y[p] -= g[1] * h; Z[p] -= g[2] * h; ata(p); }
  }
  // ── 3. Pliegues, y quién mueve a quién ──
  const base = []; for (let p = 0; p < n; p++) { grad(X[p], Y[p], Z[p]); nx[p] = g[0]; ny[p] = g[1]; nz[p] = g[2]; base[p] = pliegues(X[p], Y[p], Z[p], Q) * (fijo.get(p) === 3 ? 0 : 1); }
  M.forEach((G, s) => G.forEach((A, k) => { if (k) A.forEach((p, l) => { const a = 2 * PI * l / P, t = k / K; base[p] = .0050 * sin(a * 3 + (s ? 1.4 : .2)) * pasa(.1, .8, t) + .0045 * sin(t * 9 + cos(a) * 1.6) * (1 - t) * pasa(.2, -.9, sin(a - PI * .75)); }); A.forEach((p) => { (s ? WR : WL)[p] = k ? lerp(.14, 1, pasa(0, .62, k / K)) : .10; }); }));
  for (let p = 0; p < n; p++) { X[p] += nx[p] * base[p]; Y[p] += ny[p] * base[p] * (fijo.has(p) ? 0 : 1); Z[p] += nz[p] * base[p]; }

  // ── 4. Caras con su lugar en el lienzo ──
  const C = [], cara = (a, b, d, e, ua, ub, ud, ue) => { C.push([a, b, d, ua, ub, ud], [a, d, e, ua, ud, ue]); };
  const L3 = (a, b) => hypot(X[a] - X[b], Y[a] - Y[b], Z[a] - Z[b]);
  const vY = (y) => CUERPO_V * (TECHO - y) / ALTO;
  // metros reales a lo largo de cada fila, contados desde el centro del pecho o de la espalda
  const S = B.map((F, r) => { const o = [new Float64Array(N), new Float64Array(N)]; for (const [e, m] of [[0, N / 4], [1, N * .75]]) for (const d of [1, -1]) { let s = 0; for (let j = 1; j <= N / 4; j++) { const i = (m + d * j + N) % N, a = F[(m + d * (j - 1) + N) % N], b = F[i]; if (a < 0 || b < 0) break; s += L3(a, b); o[e][i] = -d * s; } } return o; });
  const alto = []; for (let i = 0; i < N; i++) { alto[i] = []; let s = 0; for (let r = 0; r <= R; r++) { const p = B[r][i]; if (p < 0) { alto[i][r] = .70; continue; } if (r && B[r - 1][i] >= 0 && Y[p] > .70) { const q = B[r - 1][i], l = L3(p, q); s += Y[q] < .70 ? l * (Y[p] - .70) / max(1e-4, Y[p] - Y[q]) : l; } alto[i][r] = Y[p] <= .70 ? Y[p] : .70 + .125 * (1 - Math.exp(-s / .125)); } }
  const uv = (r, i, e, y) => [(.5 + max(-.5, min(.5, S[r][e][i] / (2 * LADO)))) * .5 + .5 * e, max(.004, vY(y ?? alto[i][r]))];
  const anillo = (f) => (lod ? f.filter((q) => !q[3]) : f); // en la versión ligera se saltan las filas marcadas
  for (let r = 1; r < R; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, q = [B[r][i], B[r][j], B[r + 1][j], B[r + 1][i]]; if (q.some((v) => v < 0)) continue; const en = r >= r0 && r < r1; if (en && (min(i, N - i) < c && min(j, N - j) <= c && (i < c || i >= N - c) || (i >= N / 2 - c && i < N / 2 + c))) continue; const e = i < N / 2 ? 0 : 1; cara(q[0], q[3], q[2], q[1], uv(r, i, e), uv(r + 1, i, e), uv(r + 1, j, e), uv(r, j, e)); }
  // dobladillo: ranura de la costura, tira doblada, canto redondo y vuelta por dentro
  const PERFIL = anillo([[.0010, -.0022, .72], [.0045, .0026, .97], [.010, .0044, 1, 1], [.026, .0044, 1], [.036, .0032, .97, 1], [.0415, -.0018, .80], [.0425, -.0080, .60, 1], [.040, -.0140, .42], [.020, -.0165, .30], [-.075, -.0360, .20]]); // el forro se mete hacia adentro: si sube recto, los pliegues lo dejan asomarse como astillas negras
  { let ant = B[1], vAnt = BASTA; for (const [d, sale, ti] of PERFIL) { const A = B[1].map((p, i) => { const q = B[0][i], t = d / .040, h = hypot(nx[p], nz[p]) || 1, x = lerp(X[p], X[q], min(1.1, t)) + nx[p] / h * sale, z = lerp(Z[p], Z[q], min(1.1, t)) + nz[p] / h * sale, k = pt(x, BASTA - d, z); TI[k] = ti; return k; }), y = max(BAJO - .004, sale < -.01 ? BAJO : BASTA - d);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, e = i < N / 2 ? 0 : 1; cara(A[i], ant[i], ant[j], A[j], uv(1, i, e, y), uv(1, i, e, vAnt), uv(1, j, e, vAnt), uv(1, j, e, y)); } ant = A; vAnt = y; } }
  // mangas: costura de la sisa, tela y puño
  const vM = (d) => lerp(MANGA_V[0], MANGA_V[1], min(1, d / MANGA_L));
  M.forEach((G, s) => {
    const W = s ? WR : WL, sg = s ? -1 : 1, U = (l) => { const u = l / P; return s ? 1 - u : u; }, tira = (A, D, va, vd) => { for (let l = 0; l < P; l++) { const a = (l + c) % P, b = (l + c + 1) % P; if (!s) cara(A[a], D[a], D[b], A[b], [U(l), va], [U(l), vd], [U(l + 1), vd], [U(l + 1), va]); else cara(A[a], A[b], D[b], D[a], [U(l), va], [U(l + 1), va], [U(l + 1), vd], [U(l), vd]); } };
    const eje = [sg * AX, AY]; let ant = G[0], dA = 0; const mete = (Q, sale, corre, ti, w) => Q.map((p, l) => { const k = pt(X[p] + nx[p] * sale + eje[0] * corre, Y[p] + ny[p] * sale + eje[1] * corre, Z[p] + nz[p] * sale); TI[k] = ti; W[k] = w ?? W[p]; return k; });
    G[0].forEach((p) => { TI[p] = .80; }); if (!lod) { const A = mete(G[0], .0016, .0075, .97); tira(ant, A, vM(0), vM(.007)); ant = A; dA = .007; }
    let d = 0; for (let k = 1; k <= K; k++) { d += G[k].reduce((q, p, l) => q + L3(p, G[k - 1][l]), 0) / P; tira(ant, G[k], vM(dA), vM(d)); ant = G[k]; dA = d; }
    // el puño abre parejo: sale en ángulo recto al eje de la manga
    const q0 = G[K]; q0.forEach((p) => { const a = nx[p] * eje[0] + ny[p] * eje[1]; nx[p] -= eje[0] * a; ny[p] -= eje[1] * a; const h = hypot(nx[p], ny[p], nz[p]) || 1; nx[p] /= h; ny[p] /= h; nz[p] /= h; });
    for (const [q, sale, ti] of PERFIL) { const A = mete(q0, sale * .92, q * (q < 0 ? .60 : .80), ti, 1), v = sale < -.01 ? d + .032 : d + q * .80; tira(ant, A, vM(dA), vM(v)); ant = A; dA = v; }
  });
  // cuello acanalado: tira de cardigán que sube desde el borde y se mete tantito
  { const Nc = lod ? 24 : 84, Pc = lod ? [[.006, -.006], [.008, .008], [-.004, .022], [-.016, .014], [-.017, -.03]] : [[.0065, -.007], [.0095, .002], [.0070, .013], [.0010, .0215], [-.0075, .0235], [-.0145, .018], [-.0165, .006], [-.017, -.035]]; let ant = null;
    for (const [dr, dy] of Pc) { const A = []; for (let i = 0; i < Nc; i++) { const a = i / Nc * 2 * PI, k = lod ? 0 : (i % 2 ? .0011 : -.0011), rr = CUELLO + dr + k, x = rr * cos(a), z = rr * sin(a) + CUELLOZ; let y = .80; for (let j = 0; j < 5; j++) y -= tela(CUELLO * cos(a), y, CUELLO * sin(a) + CUELLOZ) * .9; const p = pt(x, y + dy, z); TI[p] = (dr < -.012 ? .5 : 1) * (lod || i % 2 ? 1 : .88); A.push(p); } if (ant) for (let i = 0; i < Nc; i++) { const j = (i + 1) % Nc, u = [.5, .9885]; cara(ant[i], A[i], A[j], ant[j], u, u, u, u); } ant = A; } }

  // ── 5. Normales sobre puntos soldados, sombra de contacto y regreso al reposo del esqueleto ──
  const m = X.length, na = new Float64Array(m * 3); for (const [a, b, d] of C) { const ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z[b] - Z[a], vx = X[d] - X[a], vy = Y[d] - Y[a], vz = Z[d] - Z[a], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const p of [a, b, d]) { na[p * 3] += x; na[p * 3 + 1] += y; na[p * 3 + 2] += z; } }
  const co = cos(CUELGA), si = sin(CUELGA), pos = [], nor = [], tin = [], uvs = [], jnt = [], wgt = [], idx = [], ya = new Map(), luz = new Float32Array(m);
  for (let p = 0; p < m; p++) { const h = hypot(na[p * 3], na[p * 3 + 1], na[p * 3 + 2]) || 1; for (let k = 0; k < 3; k++) na[p * 3 + k] /= h; let o = 0; for (const [q, w] of [[.035, .34], [.08, .36], [.15, .30]]) { const x = X[p] + na[p * 3] * q, y = Y[p] + na[p * 3 + 1] * q, z = Z[p] + na[p * 3 + 2] * q; o += w * max(0, 1 - min(tela(x, y, z), Q.suelta ? 1 : cabeza(x, y, z)) / q); } luz[p] = TI[p] * (1 - .62 * min(1, o)); }
  const saca = (p, u) => { const k = `${p}|${u[0].toFixed(5)}|${u[1].toFixed(5)}`; if (ya.has(k)) return ya.get(k); const i = ya.size; ya.set(k, i); let x = X[p], y = Y[p], a = na[p * 3], b = na[p * 3 + 1]; const d = na[p * 3 + 2];
    for (const [w, s] of [[WL[p], 1], [WR[p], -1]]) if (w > 0 && !Q.suelta) { const A = 1 - w + w * co, D = w * si * s, q = A * A + D * D, X0 = x - s * HX, Y0 = y - HY; x = (A * X0 + D * Y0) / q + s * HX; y = (A * Y0 - D * X0) / q + HY; const a0 = a; a = (A * a + D * b) / q; b = (A * b - D * a0) / q; }
    const h = hypot(a, b, d) || 1, l = sqrt(luz[p]) * 255, w = max(WL[p], WR[p]), wa = Math.round(w * 255), wh = Math.min(255 - wa, Math.round((1 - w) * pasa(.56, .42, Y[p]) * 255)); // la suma nunca pasa de 255: si pasa, el byte da la vuelta y el punto sale volando
    pos.push(x, y, Z[p]); nor.push(a / h * 32767, b / h * 32767, d / h * 32767); tin.push(l, l, l, 224); uvs.push(u[0], u[1]); // el faldón acompaña a las piernas para que no lo atraviesen al correr
    if (wa < 2 && Y[p] < .44) { const tot = Math.round(255 * .24 * pasa(.44, BAJO + .01, Y[p])), iz = Math.round(tot * pasa(-.11, .11, X[p])), ca = Math.round((255 - tot) * wh / 255); jnt.push(6, 1, 2, 7); wgt.push(iz, ca, 255 - tot - ca, tot - iz); return i; }
    jnt.push(WL[p] >= WR[p] ? 4 : 5, 1, 2, 0); wgt.push(wa, wh, 255 - wa - wh, 0); return i; };
  for (const [a, b, d, ua, ub, ud] of C) idx.push(saca(a, ua), saca(b, ub), saca(d, ud));
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(nor), 3, true)); G.setAttribute('tinte', new THREE.BufferAttribute(new Uint8Array(tin), 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2)); if (!Q.suelta) { G.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(jnt), 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(wgt), 4, true)); } G.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); G.computeBoundingSphere(); return G;
}
