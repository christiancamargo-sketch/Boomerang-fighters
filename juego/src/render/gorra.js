// ─────────────────────────────────────────────────────────────
// LA GORRA por código: copa de seis paneles con ribete, media luna de atrás,
// broche con sus botoncitos, visera de canto redondo y botón. Mismo molde y
// mismo atlas que herramientas/modelos/gorra.py (ahí nace el logo bordado),
// pero con la malla pareja: sin orillas despostilladas.
// Entrega lo mismo que Pack.raw(): { n, pos, nor, tin, uv, idx }.
// Origen: centro del aro de la copa. Frente = +Z.
// ─────────────────────────────────────────────────────────────
const { abs, min, max, hypot, sqrt, sin, cos, atan2, asin, PI, round } = Math;
const lerp = (a, b, t) => a + (b - a) * t, pasa = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RX = .505, RY = .415, RZ = .482, LISO = [.504, .8], LUNA = .325, LUNA_Y = .150; // media luna: medio ángulo y alto

const copa = (x, y, z) => { const n = 2.35 + .75 * pasa(-.1, .35, z), k = ((abs(x) / RX) ** 2.15 + (abs(z) / RZ) ** 2.15) ** (1 / 2.15); return ((k ** n + (abs(max(y, -.02)) / RY) ** n) ** (1 / n) - 1) * .40; };
const sobre = (dx, dy, dz) => { let a = .2, b = .8; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (copa(dx * m, dy * m, dz * m) > 0) b = m; else a = m; } return (a + b) / 2; }; // dónde cruza un rayo desde el centro
const EB = .425, ZF = .84, RE = .23, alturaV = (x) => .012 - .20 * x * x;
const visera = (x, y, z) => { const qx = abs(x) - (EB - RE), qz = abs(z - .36) - (.48 - RE), d = hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - RE; return max(max(d, .15 - z), abs(y - alturaV(x)) - .0135); };

export function creaGorra(lod = 0) {
  const P = [], T = [], C = [], pt = (x, y, z, t = 1) => { P.push([x, y, z]); T.push(t); return P.length - 1; }; // T: número = tela (oscurece), arreglo = color propio
  const cara = (a, b, d, e, ua, ub, ud, ue) => { C.push([a, b, d, ua, ub, ud], [a, d, e, ua, ud, ue]); };
  const uvC = (x, y, z, a) => [a / (2 * PI) + .5, .5625 * min(.998, max(.004, 1 - atan2(max(0, y) / RY, hypot(x / RX, z / RZ)) / (PI / 2)))];

  // ── Copa: columnas de atrás (−π) a atrás (π), más juntas en la media luna y en las costuras ──
  const M = lod ? [3, 3, 5, 5] : [7, 6, 10, 10], g = .030, mitad = []; for (let i = 0; i <= M[0]; i++) mitad.push(LUNA * sin(i / M[0] * PI / 2));
  const tramo = (a, b, n) => { const A = lod ? a : a + g, B = lod ? b : b - g; if (!lod) mitad.push(A); for (let i = lod ? 1 : 1; i < n; i++) mitad.push(lerp(A, B, i / n)); if (!lod) mitad.push(B); mitad.push(b); };
  { const n = M[1], b = PI / 3, B = lod ? b : b - g; for (let i = 1; i < n; i++) mitad.push(lerp(LUNA, B, i / n)); if (!lod) mitad.push(B); mitad.push(b); } tramo(PI / 3, 2 * PI / 3, M[2]); tramo(2 * PI / 3, PI, M[3]);
  const ang = [...mitad.map((b) => -PI + b), ...mitad.slice(0, -1).reverse().map((b) => PI - b)], N = ang.length, F = lod ? 8 : 15;
  const punto = (a, phi) => { const dx = sin(a) * cos(phi) * RX, dy = sin(phi) * RY, dz = cos(a) * cos(phi) * RZ, t = 1 / hypot(dx, dy, dz), r = sobre(dx * t, dy * t, dz * t); return [dx * t * r, dy * t * r, dz * t * r]; };
  const phiDe = (a, y) => { if (y <= .0005) return 0; let lo = 0, hi = PI / 2; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (punto(a, m)[1] > y) hi = m; else lo = m; } return (lo + hi) / 2; };
  const costura = (a) => { const d = abs(((a / (PI / 3)) % 1 + 1.5) % 1 - .5) * PI / 3; return d; };
  const filas = [], orilla = ang.map((a) => { const b = PI - abs(a); return phiDe(a, b < LUNA ? LUNA_Y * sqrt(max(0, 1 - (b / LUNA) ** 2)) : 0); });
  for (let f = 0; f <= F; f++) filas.push(ang.map((a, i) => { const t = f / F, phi = lerp(1.525, orilla[i], t ** .82), p = punto(a, phi), q = lod ? 0 : -.0042 * Math.exp(-(((costura(a) * hypot(p[0], p[2])) / .0085) ** 2)) + .0030 * sin(3 * a) ** 2 * pasa(1.48, 1.0, phi) * pasa(0, .2, t), h = hypot(...p) || 1; const k = 1 + q / h; return pt(p[0] * k, p[1] * k, p[2] * k); }));
  const U = (p, i) => uvC(P[p][0], P[p][1], P[p][2], ang[i]);
  // ribete: sigue la orilla (aro y media luna) y da la vuelta hacia adentro, donde va el tafilete
  const E = filas[F], nS = (p) => { const e = 1e-3, [x, y, z] = P[p], a = copa(x + e, y, z) - copa(x - e, y, z), b = y < .004 ? 0 : copa(x, y + e, z) - copa(x, y - e, z), c = copa(x, y, z + e) - copa(x, y, z - e), h = hypot(a, b, c) || 1; return [a / h, b / h, c / h]; };
  const norO = E.map(nS), cae = E.map((p, i) => { const a = P[E[(i - 1 + N - 1) % (N - 1)]], b = P[E[(i + 1) % (N - 1)]], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = norO[i], c = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], h = hypot(...c) || 1; return c.map((v) => -v / h); });
  if (cae[(N / 2) | 0][1] > 0) cae.forEach((c) => { c[0] *= -1; c[1] *= -1; c[2] *= -1; });
  const borde = E.map((p) => [...P[p]]); E.forEach((p, i) => { for (let k = 0; k < 3; k++) P[p][k] -= cae[i][k] * .0165; }); // la tela llega hasta donde empieza el ribete
  for (let f = 0; f < F; f++) for (let i = 0; i < N - 1; i++) { const a = filas[f][i], b = filas[f + 1][i], d = filas[f + 1][i + 1], e = filas[f][i + 1]; cara(a, b, d, e, U(a, i), U(b, i), U(d, i + 1), U(e, i + 1)); }
  const TAF = [.010, .010, .012], FORRO = [.022, .022, .026];
  const PER = (lod ? [[-.004, .0030, .92], [.002, -.004, .62], [-.006, -.015, TAF], [-.070, -.019, TAF]] : [[-.0150, .0030, .96], [-.0100, .0042, .97], [-.0050, .0040, .96], [.0008, .0015, .80], [.0014, -.0060, .55], [-.0030, -.0130, TAF], [-.0300, -.0165, TAF], [-.0600, -.0190, TAF]]);
  let ant = E; for (const [d, s, t] of PER) { const A = E.map((p, i) => { const [x, y, z] = borde[i], n = norO[i], c = cae[i]; return pt(x + c[0] * d + n[0] * s, max(-.002, y + c[1] * d + n[1] * s), z + c[2] * d + n[2] * s, t); }), liso = Array.isArray(t); for (let i = 0; i < N - 1; i++) { const u = liso ? LISO : U(E[i], i), v = liso ? LISO : U(E[i + 1], i + 1); cara(ant[i], A[i], A[i + 1], ant[i + 1], u, u, v, v); } ant = A; }
  for (const t of lod ? [.55, 0] : [.78, .5, .2, 0]) { const A = ang.map((a, i) => { const p = punto(a, lerp(1.5, max(orilla[i], .16), t)), h = hypot(...p), k = 1 - .021 / h; return pt(p[0] * k, p[1] * k, p[2] * k, FORRO); }); for (let i = 0; i < N - 1; i++) cara(ant[i], A[i], A[i + 1], ant[i + 1], LISO, LISO, LISO, LISO); ant = A; }

  // ── Visera: del aro de la copa al contorno de esquinas redondas ──
  { const rx = RX - .035, rz = RZ - .035, A0 = asin(EB / rx) - .001, z0 = rz * cos(A0), rec = ZF - RE - z0, arc = RE * PI / 2, fr = 2 * (EB - RE), tot = 2 * rec + 2 * arc + fr;
    const fuera = (s) => { const d = s > .5 ? 1 : -1; let q = (s > .5 ? 1 - s : s) * tot; let x, z, nx, nz; if (q < rec) { x = EB; z = z0 + q; nx = 1; nz = 0; } else if (q < rec + arc) { const a = (q - rec) / RE; nx = cos(a); nz = sin(a); x = EB - RE + RE * nx; z = ZF - RE + RE * nz; } else { x = EB - RE - (q - rec - arc); z = ZF; nx = 0; nz = 1; } return [d * x, z, d * nx, nz]; };
    const S = [0], pon = (l, n) => { const a = S[S.length - 1]; for (let i = 1; i <= n; i++) S.push(a + l * i / n / tot); }, [a1, a2, a3] = lod ? [2, 3, 4] : [6, 9, 10]; pon(rec, a1); pon(arc, a2); pon(fr, a3); pon(arc, a2); pon(rec, a1); S[S.length - 1] = 1; const W = S.length - 1, O = S.map(fuera), D = S.map((s) => { const a = lerp(-A0, A0, s); return [rx * sin(a), rz * cos(a)]; });
    const uvV = (x, z, abajo) => (abajo ? [.508 + (x + .5) * .492, .578 + (z - .10) / .80 * .422] : [(x + .5) * .5, .578 + (z - .10) / .80 * .422]);
    const FV = lod ? [[0, 0, 1], [.5, 0, 1], [1, -.012, 1], [1, 0, .2], [1, -.004, -.8], [1, -.012, -1], [.5, 0, -1], [0, 0, -1]] : [[0, 0, 1], [.25, 0, 1], [.5, 0, 1], [.75, 0, 1], [1, -.030, 1], [1, -.012, .99], [1, -.0045, .82], [1, -.0006, .38], [1, 0, 0], [1, -.0006, -.38], [1, -.0045, -.82], [1, -.012, -.99], [.6, 0, -1], [0, 0, -1]];
    let v = null; FV.forEach(([t, inn, h], f) => { const A = S.map((_, i) => { const m = inn * min(1, abs((O[i][0] - D[i][0]) * O[i][2] + (O[i][1] - D[i][1]) * O[i][3]) / .16), ox = O[i][0] + O[i][2] * m, oz = O[i][1] + O[i][3] * m, x = lerp(D[i][0], ox, t), z = lerp(D[i][1], oz, t); return pt(x, alturaV(x) + h * .0135, z, h < 0 ? .92 : 1); });
      if (v) { const ab = h < -.9, q = (p) => uvV(P[p][0], P[p][2], ab); for (let i = 0; i < W; i++) cara(v[i], A[i], A[i + 1], v[i + 1], q(v[i]), q(A[i]), q(A[i + 1]), q(v[i + 1])); } v = A; }); }

  // ── Botón ──
  { const n = lod ? 8 : 16, y = RY - .004, u = [.5, .004]; let v = null; for (const [r, h, t] of lod ? [[.040, 0, .8], [.030, .014, 1], [.001, .020, 1]] : [[.0415, -.002, .72], [.0405, .006, .95], [.034, .0135, 1], [.020, .0185, 1], [.001, .0205, 1]]) { const A = Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI; return pt(r * sin(a), y + h, r * cos(a), t); }); if (v) for (let i = 0; i < n; i++) { const j = (i + 1) % n; cara(v[i], v[j], A[j], A[i], u, u, u, u); } v = A; } }

  // ── Broche de atrás: dos tiras encimadas con sus botoncitos ──
  { const u = [.25, .66], tira = (b0, b1, dentro, y0, y1, n, t) => { let v = null; const SEC = [[y0 + .003, 0], [y0, .003], [y0 + .003, .006], [y1 - .003, .006], [y1, .003], [y1 - .003, 0]]; for (let i = 0; i <= n; i++) { const b = lerp(b0, b1, i / n), a = PI - b, p = punto(a, .02), h = hypot(p[0], p[2]), A = SEC.map(([y, o]) => { const k = 1 - (dentro + .006 - o) / h; return pt(p[0] * k, y, p[2] * k, t * (o < .001 ? .6 : 1)); }); if (v) for (let j = 0; j < 6; j++) { const m = (j + 1) % 6; cara(v[j], v[m], A[m], A[j], u, u, u, u); } v = A; } };
    tira(-.40, lod ? .40 : .16, .012, .004, .052, lod ? 5 : 10, .86); if (!lod) tira(-.13, .40, .0055, .006, .050, 9, .95);
    if (!lod) for (let k = 0; k < 6; k++) { const b = -.085 + k * .066, p = punto(PI - b, .02), h = hypot(p[0], p[2]), n = [p[0] / h, 0, p[2] / h], c = 1 - .0055 / h, q = 8; let v = null; for (const [r, o, t] of [[.0095, 0, .5], [.0088, .0035, .9], [.0055, .0052, 1], [.0004, .0052, 1]]) { const A = Array.from({ length: q }, (_, i) => { const a = i / q * 2 * PI, s = r * cos(a); return pt(p[0] * c + n[0] * o - n[2] * s, .028 + r * sin(a), p[2] * c + n[2] * o + n[0] * s, t); }); if (v) for (let i = 0; i < q; i++) { const j = (i + 1) % q; cara(v[j], v[i], A[i], A[j], u, u, u, u); } v = A; } } }

  // ── Normales (los puntos de la nuca se sueldan), sombra de contacto y vértices finales ──
  const m = P.length, rep = new Int32Array(m), lugar = new Map(); for (let i = 0; i < m; i++) { const k = P[i].map((v) => round(v * 2e4)).join(); if (!lugar.has(k)) lugar.set(k, i); rep[i] = lugar.get(k); }
  const na = new Float64Array(m * 3); for (const [a, b, d] of C) { const A = P[a], B = P[b], D = P[d], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const p of [rep[a], rep[b], rep[d]]) { na[p * 3] += x; na[p * 3 + 1] += y; na[p * 3 + 2] += z; } }
  const pos = [], nor = [], tin = [], uv = [], idx = [], ya = new Map(), escena = (x, y, z) => min(max(copa(x, y, z), -y), visera(x, y, z));
  const saca = (p, u) => { const k = `${p}|${u[0].toFixed(5)}|${u[1].toFixed(5)}`; if (ya.has(k)) return ya.get(k); const i = ya.size; ya.set(k, i); const r = rep[p], h = hypot(na[r * 3], na[r * 3 + 1], na[r * 3 + 2]) || 1, nx = na[r * 3] / h, ny = na[r * 3 + 1] / h, nz = na[r * 3 + 2] / h, [x, y, z] = P[p]; let o = 0; if (!Array.isArray(T[p])) for (const [q, w] of [[.03, .4], [.07, .35], [.13, .25]]) o += w * max(0, 1 - max(0, escena(x + nx * q, y + ny * q, z + nz * q)) / q); const l = 1 - .50 * min(1, max(0, o - .06) * 1.25), c = Array.isArray(T[p]) ? T[p] : [T[p] * l, T[p] * l, T[p] * l];
    pos.push(x, y, z); nor.push(round(nx * 127), round(ny * 127), round(nz * 127), 0); tin.push(...c.map((v) => round(255 * sqrt(v))), 228); uv.push(u[0], u[1]); return i; };
  for (const [a, b, d, ua, ub, ud] of C) { if (rep[a] === rep[b] || rep[b] === rep[d] || rep[a] === rep[d]) continue; idx.push(saca(a, ua), saca(b, ub), saca(d, ud)); }
  return { n: pos.length / 3, pos: new Float32Array(pos), nor: new Int8Array(nor), tin: new Uint8Array(tin), uv: new Float32Array(uv), idx: new Uint16Array(idx), jnt: null, wgt: null };
}
