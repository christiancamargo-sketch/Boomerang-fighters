// ─────────────────────────────────────────────────────────────
// TALLER: caja de herramientas para construir escenarios.
// Todo lo que se agrega se junta en muy pocas mallas (una por acabado),
// así una arena con cientos de piezas cuesta ~10 llamadas de dibujo.
//
//   t.caja(w,h,d,{ pos:[x,y,z], color:'#...', r:.06, rot:[x,y,z], rough:.5, mat:'vinil' })
//   t.cil(rAbajo, rArriba, alto, {...})     cilindro con cantos suaves
//   t.torno([[r,y],...], {...})             revolución (jarrones, focos, tazas)
//   t.placa([[x,y],...], grosor, {...})     silueta extruida con bisel (de pie, mirando a +Z)
//   t.tubo([[x,y,z],...], radio, {...})     cable, tubería, neón
//   t.bola(r, {...})   t.modelo(pack, nombre, {...})
//   t.pinta(w,h,(ctx,W,H)=>{...}, {...})    lámina dibujada en canvas (cartel, grafiti, etiqueta)
//   t.halo(x,y,z,r,color,{...})             resplandor aditivo (charcos de luz, focos)
//   const g = t.grupo('puerta', (t2)=>{...}) pieza aparte para animar
//
// pos: centro en x,z y BASE en y (salvo bola, pinta y halo: centro).
// Acabados (mat): vinil · mate · brillo · metal · luz (se enciende, fuerza:n) · vidrio
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { vestir } from './materiales.js';

const V3 = THREE.Vector3, _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new V3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
const lin = new Map(); const color = (h) => { const k = typeof h === 'number' ? h : String(h); if (!lin.has(k)) lin.set(k, new THREE.Color(h)); return lin.get(k); };
const ACABADO = { vinil: .42, mate: .9, brillo: .14, metal: .32, luz: 1, vidrio: .06 };

// ── Geometrías base: normales «planas en las caras, curvas en el canto» ──
function geoCaja(w, h, d, r) {
  r = Math.min(r, w * .49, h * .49, d * .49); const P = [], N = [], F = [], X = w / 2, Y = h / 2, Z = d / 2, id = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (const a of [0, 1, 2]) {
    id[`${sx}${sy}${sz}${a}`] = P.length / 3; const p = [sx * (X - r), sy * (Y - r) + Y, sz * (Z - r)]; p[a] += [sx, sy, sz][a] * r; P.push(...p); const n = [0, 0, 0]; n[a] = [sx, sy, sz][a]; N.push(...n);
  }
  const q = (a, b, c, e) => { F.push([a, b, c], [a, c, e]); }, I = (x, y, z, a) => id[`${x}${y}${z}${a}`];
  for (const s of [-1, 1]) { q(I(s, -1, -1, 0), I(s, 1, -1, 0), I(s, 1, 1, 0), I(s, -1, 1, 0)); q(I(-1, s, -1, 1), I(-1, s, 1, 1), I(1, s, 1, 1), I(1, s, -1, 1)); q(I(-1, -1, s, 2), I(1, -1, s, 2), I(1, 1, s, 2), I(-1, 1, s, 2)); }
  if (r <= 0) return orienta(P, N, F); // sin bisel: 12 triángulos en vez de 44
  for (const a of [-1, 1]) for (const b of [-1, 1]) { q(I(-1, a, b, 1), I(1, a, b, 1), I(1, a, b, 2), I(-1, a, b, 2)); q(I(a, -1, b, 0), I(a, 1, b, 0), I(a, 1, b, 2), I(a, -1, b, 2)); q(I(a, b, -1, 0), I(a, b, 1, 0), I(a, b, 1, 1), I(a, b, -1, 1)); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) F.push([I(x, y, z, 0), I(x, y, z, 1), I(x, y, z, 2)]);
  return orienta(P, N, F);
}
function orienta(P, N, F) { // voltea caras para que coincidan con la normal
  const I = []; const a = new V3(), b = new V3(), c = new V3(), n = new V3();
  for (const [i, j, k] of F) { a.fromArray(P, i * 3); b.fromArray(P, j * 3).sub(a); c.fromArray(P, k * 3).sub(a); b.cross(c); n.set(N[i * 3] + N[j * 3] + N[k * 3], N[i * 3 + 1] + N[j * 3 + 1] + N[k * 3 + 1], N[i * 3 + 2] + N[j * 3 + 2] + N[k * 3 + 2]); if (b.dot(n) >= 0) I.push(i, j, k); else I.push(i, k, j); }
  return { P, N, I };
}
/** Perfil [[r,y,duro?]...] de abajo hacia arriba. Los cantos se biselan solos. */
function geoTorno(perfil, seg, bisel = 0) {
  let pts = perfil.map((p) => [p[0], p[1]]);
  if (bisel > 0) { const out = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), k1 = Math.min(bisel, d1 * .45) / (d1 || 1), k2 = Math.min(bisel, d2 * .45) / (d2 || 1); out.push([b[0] + (a[0] - b[0]) * k1, b[1] + (a[1] - b[1]) * k1], [b[0] + (c[0] - b[0]) * k2, b[1] + (c[1] - b[1]) * k2]); } out.push(pts.at(-1)); pts = out; }
  const P = [], N = [], F = [], nor = [];
  // normal por tramo; los puntos de un tramo largo comparten la normal del tramo (canto curvo)
  const seGN = []; for (let i = 0; i < pts.length - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1; seGN.push([dy / l, -dx / l, l]); }
  for (let i = 0; i < pts.length; i++) { const a = seGN[i - 1], b = seGN[i]; if (!a) nor.push(b); else if (!b) nor.push(a); else if (bisel > 0) nor.push(a[2] > b[2] ? a : b); else { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; nor.push([x / l, y / l]); } }
  for (let i = 0; i < pts.length; i++) for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); P.push(pts[i][0] * c, pts[i][1], pts[i][0] * s); N.push(nor[i][0] * c, nor[i][1], nor[i][0] * s); }
  const w = seg + 1; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * w + j; if (pts[i][0] > 1e-5) F.push([a, a + 1, a + w + 1]); if (pts[i + 1][0] > 1e-5) F.push([a, a + w + 1, a + w]); }
  return orienta(P, N, F);
}
function geoPlaca(pts, h, r, huecos = []) {
  const P = [], N = [], F = [], Z = h / 2, cont = [pts, ...huecos].map((c, k) => { let q = c.map((p) => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(q) === (k === 0)) q = q.reverse(); return q; });
  const off = cont.map((c) => { const n = c.length; return c.map((p, i) => { const a = c[(i + n - 1) % n], b = c[(i + 1) % n], e1 = p.clone().sub(a).normalize(), e2 = b.clone().sub(p).normalize(), n1 = new THREE.Vector2(e1.y, -e1.x), n2 = new THREE.Vector2(e2.y, -e2.x), m = n1.clone().add(n2), l = m.length() || 1; m.divideScalar(l); const k = Math.min(1 / Math.max(.35, m.dot(n1)), 2); return { n1, n2, m, dentro: p.clone().addScaledVector(m, -r * k) }; }); });
  const tri = THREE.ShapeUtils.triangulateShape(off[0].map((o) => o.dentro), off.slice(1).map((c) => c.map((o) => o.dentro)));
  for (const s of [1, -1]) { const base = P.length / 3; off.forEach((c) => c.forEach((o) => { P.push(o.dentro.x, o.dentro.y, s * Z); N.push(0, 0, s); })); tri.forEach((t) => F.push(t.map((i) => i + base))); }
  cont.forEach((c, k) => { const n = c.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = off[k][i], B = off[k][j], nn = A.n2, b = P.length / 3; const duroA = A.n1.dot(A.n2) < .75, duroB = B.n1.dot(B.n2) < .75, na = duroA ? nn : A.m, nb = duroB ? nn : B.m;
    for (const [p, o, q] of [[c[i], A, na], [c[j], B, nb]]) for (const [zz, inn, nz] of [[Z, 1, 1], [Z - r, 0, 0], [-Z + r, 0, 0], [-Z, 1, -1]]) { const v = inn ? o.dentro : p; P.push(v.x, v.y, zz); N.push(...(nz ? [0, 0, nz] : [q.x, q.y, 0])); }
    for (let e = 0; e < 3; e++) F.push([b + e, b + e + 1, b + e + 5], [b + e, b + e + 5, b + e + 4]); } });
  return orienta(P, N, F);
}
function geoTubo(pts, r, seg, suave) {
  const curva = pts.length > 2 && suave ? new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))) : null, n = curva ? Math.max(8, pts.length * 7) : pts.length - 1; let c = curva;
  if (!c) { c = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) c.add(new THREE.LineCurve3(new V3(...pts[i]), new V3(...pts[i + 1]))); }
  const g = new THREE.TubeGeometry(c, Math.max(n, pts.length > 2 && !suave ? (pts.length - 1) * 4 : 1), r, seg, false); const o = { P: [...g.attributes.position.array], N: [...g.attributes.normal.array], I: [...g.index.array] };
  for (const p of [pts[0], pts.at(-1)]) { const s = new THREE.SphereGeometry(r, seg, 5), b = o.P.length / 3; for (let i = 0; i < s.attributes.position.count; i++) { o.P.push(s.attributes.position.getX(i) + p[0], s.attributes.position.getY(i) + p[1], s.attributes.position.getZ(i) + p[2]); o.N.push(s.attributes.normal.getX(i), s.attributes.normal.getY(i), s.attributes.normal.getZ(i)); } for (const i of s.index.array) o.I.push(i + b); s.dispose(); }
  g.dispose(); return o;
}

// ── Bolsa de vértices por acabado ────────────────────────────
class Bolsa { constructor() { this.P = []; this.N = []; this.C = []; this.U = []; this.I = []; } }

export class Taller {
  constructor(opts = {}) { this.o = { atlas: 2048, sombra: true, ...opts }; this.bolsas = new Map(); this.grupos = []; this.raiz = new THREE.Group(); this.padre = opts.padre || null; this.desecha = []; this.cv = this.padre ? this.padre.cv : null; this.est = this.padre ? this.padre.est : { x: 0, y: 0, h: 0, usado: false }; }
  get jefe() { return this.padre ? this.padre.jefe : this; }

  _bolsa(k) { if (!this.bolsas.has(k)) this.bolsas.set(k, new Bolsa()); return this.bolsas.get(k); }
  _matriz(o) { const p = o.pos || [0, 0, 0], r = o.rot || [0, 0, 0], e = o.esc ?? 1; _e.set(r[0], r[1], r[2], 'YXZ'); return _m.compose(_p.set(...p), _q.setFromEuler(_e), Array.isArray(e) ? _s.set(...e) : _s.setScalar(e)); }

  _mete(g, o, uv) {
    const mat = o.mat || 'vinil', k = mat === 'luz' ? `luz:${o.fuerza ?? 1.6}` : mat, B = this._bolsa(o.sinSombra ? `${k}|s` : k), M = this._matriz(o), b = B.P.length / 3, c = color(o.color ?? '#ffffff'), c2 = o.color2 ? color(o.color2) : null, ro = o.rough ?? ACABADO[mat] ?? .5; _n.getNormalMatrix(M);
    const n = g.P.length / 3; let y0 = 1e9, y1 = -1e9; if (c2) for (let i = 0; i < n; i++) { y0 = Math.min(y0, g.P[i * 3 + 1]); y1 = Math.max(y1, g.P[i * 3 + 1]); }
    const ao = o.ao ?? (this.o.ao ?? 1), flip = M.determinant() < 0;
    for (let i = 0; i < n; i++) {
      const ly = g.P[i * 3 + 1]; _v.fromArray(g.P, i * 3).applyMatrix4(M); B.P.push(_v.x, _v.y, _v.z); const wy = _v.y; _v.fromArray(g.N, i * 3).applyMatrix3(_n).normalize(); B.N.push(_v.x, _v.y, _v.z);
      let r = c.r, gg = c.g, bb = c.b; if (c2) { const t = (ly - y0) / (y1 - y0 || 1); r += (c2.r - r) * t; gg += (c2.g - gg) * t; bb += (c2.b - bb) * t; }
      let q = 1; if (mat !== 'luz' && ao) { const h = Math.min(1, Math.max(0, wy / .55)); q = 1 - ao * .38 * (1 - h) * (1 - h) * (1 - Math.max(0, _v.y)); if (_v.y < -.3) q *= 1 - .35 * ao; }
      if (g.K) q *= g.K[i]; B.C.push(Math.sqrt(r * q), Math.sqrt(gg * q), Math.sqrt(bb * q), ro); if (uv || g.U) { const u = uv || g.U; B.U.push(u[i * 2], u[i * 2 + 1]); } else B.U.push(0, 0);
    }
    for (let i = 0; i < g.I.length; i += 3) flip ? B.I.push(g.I[i] + b, g.I[i + 2] + b, g.I[i + 1] + b) : B.I.push(g.I[i] + b, g.I[i + 1] + b, g.I[i + 2] + b);
    return this;
  }

  caja(w, h, d, o = {}) { return this._mete(geoCaja(w, h, d, o.r ?? Math.min(.06, w * .2, h * .2, d * .2)), o); }
  cil(r0, r1, h, o = {}) { const b = Math.min(o.r ?? .05, h * .3, Math.max(r0, r1) * .5); return this._mete(geoTorno([[0, 0], [r0, 0], [r1, h], [0, h]], o.seg ?? 24, b), o); }
  torno(p, o = {}) { return this._mete(geoTorno(p, o.seg ?? 28, o.r ?? 0), o); }
  placa(pts, grosor, o = {}) { return this._mete(geoPlaca(pts, grosor, Math.min(o.r ?? .03, grosor * .45), o.huecos), o); }
  /** Placa acostada en el piso (pts en x,z). pos y = base. */
  losa(pts, alto, o = {}) { const g = geoPlaca(pts.map(([x, z]) => [x, -z]), alto, Math.min(o.r ?? .03, alto * .45), (o.huecos || []).map((c) => c.map(([x, z]) => [x, -z]))); for (let i = 0; i < g.P.length; i += 3) { const y = g.P[i + 1], z = g.P[i + 2]; g.P[i + 1] = z + alto / 2; g.P[i + 2] = -y; const ny = g.N[i + 1], nz = g.N[i + 2]; g.N[i + 1] = nz; g.N[i + 2] = -ny; } return this._mete(g, o); }
  tubo(pts, r, o = {}) { return this._mete(geoTubo(pts, r, o.seg ?? 7, o.suave ?? true), o); }
  bola(r, o = {}) { const s = new THREE.SphereGeometry(r, o.seg ?? 20, Math.max(6, Math.round((o.seg ?? 20) * .6))); this._mete({ P: [...s.attributes.position.array], N: [...s.attributes.normal.array], I: [...s.index.array] }, o); s.dispose(); return this; }
  geo(g, o = {}) { const n = g.attributes.normal || (g.computeVertexNormals(), g.attributes.normal); return this._mete({ P: [...g.attributes.position.array], N: [...n.array], I: g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()] }, o); }
  /** Pieza de un Pack esculpido (respeta su color, AO y rugosidad; `color` lo multiplica). canto: cuánto se apagan las caras que no miran al frente (letreros de neón legibles). */
  modelo(pack, nombre, o = {}) { const r = pack.raw(nombre), P = [...r.pos], N = [], K = []; for (let i = 0; i < r.n; i++) N.push(r.nor[i * 4] / 127, r.nor[i * 4 + 1] / 127, r.nor[i * 4 + 2] / 127); const B = this._bolsa(o.sinSombra ? `${o.mat || 'vinil'}|s` : (o.mat || 'vinil')), b = B.C.length; this._mete({ P, N, I: r.idx }, { ao: 0, ...o }); const c = color(o.color ?? '#ffffff'), q = [Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b)]; for (let i = 0; i < r.n; i++) { let k = 1; if (o.canto != null) { const z = Math.min(1, Math.max(0, (N[i * 3 + 2] - .62) / .33)); k = Math.sqrt(o.canto + (1 - o.canto) * z * z); } for (let a = 0; a < 3; a++) B.C[b + i * 4 + a] = r.tin[i * 4 + a] / 255 * q[a] * k; B.C[b + i * 4 + 3] = o.rough ?? r.tin[i * 4 + 3] / 255; } return this; }

  // ── Atlas de dibujos ──
  _reserva(w, h) { const J = this.jefe, A = J.o.atlas, E = J.est; if (!J.cv) { J.cv = document.createElement('canvas'); J.cv.width = J.cv.height = A; J.ctx = J.cv.getContext('2d'); } w = Math.min(Math.ceil(w), A - 8); h = Math.min(Math.ceil(h), A - 8); if (E.x + w + 6 > A) { E.x = 0; E.y += E.h + 6; E.h = 0; } if (E.y + h > A) { console.warn('atlas lleno', w, h); return null; } const r = { x: E.x + 3, y: E.y + 3, w: w - 2, h: h - 2 }; E.x += w + 6; E.h = Math.max(E.h, h); return r; }
  /** Dibuja una vez y regresa la «estampa» para usarla cuantas veces quieras con t.estampa(). */
  dibujo(w, h, fn, { px = 110 } = {}) { const J = this.jefe, k = px * (J.o.escala ?? 1), r = this._reserva(w * k, h * k); if (!r) return null; const c = J.ctx; c.save(); c.beginPath(); c.rect(r.x - 1, r.y - 1, r.w + 2, r.h + 2); c.clip(); c.translate(r.x, r.y); c.scale(r.w / w / 100, r.h / h / 100); fn(c, w * 100, h * 100); c.restore(); const A = J.o.atlas; return { w, h, u0: r.x / A, v0: r.y / A, u1: (r.x + r.w) / A, v1: (r.y + r.h) / A }; }
  /** Lámina plana mirando a +Z, centrada en pos. o: rot, color, luz:true (se enciende), piso:true (acostada), rough */
  estampa(e, o = {}) {
    if (!e) return this; const w = (o.w ?? e.w) / 2, h = (o.h ?? e.h) / 2; let P, N; if (o.piso) { P = [-w, 0, -h, w, 0, -h, w, 0, h, -w, 0, h]; N = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]; } else { P = [-w, h, 0, w, h, 0, w, -h, 0, -w, -h, 0]; N = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]; }
    return this._mete({ P, N, I: o.piso ? [0, 2, 1, 0, 3, 2] : [0, 2, 1, 0, 3, 2] }, { ao: 0, ...o, mat: o.luz ? `estampaLuz:${o.fuerza ?? 1.5}` : 'estampa', rough: o.rough ?? .75 }, [e.u0, e.v0, e.u1, e.v0, e.u1, e.v1, e.u0, e.v1]);
  }
  pinta(w, h, fn, o = {}) { return this.estampa(this.dibujo(w, h, fn, o), o); }
  /** Resplandor suave aditivo. o.piso: acostado; si no, mira a la cámara fija (inclinado). */
  halo(x, y, z, r, col, o = {}) { const J = this.jefe; J._halo ??= this.dibujo(1.2, 1.2, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(.6, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }, { px: 160 }); const e = J._halo, s = o.esc || [1, 1], w = r * s[0], h = r * s[1]; const P = o.piso ? [-w, 0, -h, w, 0, -h, w, 0, h, -w, 0, h] : [-w, h, 0, w, h, 0, w, -h, 0, -w, -h, 0]; return this._mete({ P, N: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], I: [0, 2, 1, 0, 3, 2] }, { pos: [x, y, z], rot: o.piso ? [0, o.giro || 0, 0] : (o.rot || [-.75, 0, 0]), color: col, mat: `halo:${o.fuerza ?? .6}`, ao: 0 }, [e.u0, e.v0, e.u1, e.v0, e.u1, e.v1, e.u0, e.v1]); }

  /** Pieza aparte (para animarla). Regresa un THREE.Group; su contenido también se junta. */
  grupo(nombre, fn, o = {}) { const t = new Taller({ ...this.o, padre: this, ...o }); fn(t); const g = t.raiz; g.name = nombre; if (o.pos) g.position.set(...o.pos); if (o.rot) g.rotation.set(...o.rot); this.grupos.push(t); this.raiz.add(g); return g; }

  _material(k) {
    const J = this.jefe; J.mats ??= new Map(); if (J.mats.has(k)) return J.mats.get(k); const [tipo, f] = k.split(':'), F = Number(f || 1); let m;
    const atlas = () => { if (!J.atlasTx) { J.atlasTx = new THREE.CanvasTexture(J.cv); J.atlasTx.colorSpace = THREE.SRGBColorSpace; J.atlasTx.flipY = false; J.atlasTx.anisotropy = 8; J.atlasTx.generateMipmaps = true; } return J.atlasTx; };
    if (tipo === 'luz') m = vestir(new THREE.MeshBasicMaterial({ color: new THREE.Color(F, F, F) }), { rim: 0, basico: true });
    else if (tipo === 'estampa') m = vestir(new THREE.MeshStandardMaterial({ map: atlas(), roughness: 1, transparent: true, alphaTest: .01, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: .7 }), { rim: 0 });
    else if (tipo === 'estampaLuz') m = vestir(new THREE.MeshBasicMaterial({ map: atlas(), color: new THREE.Color(F, F, F), transparent: true, alphaTest: .01, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { rim: 0, basico: true });
    else if (tipo === 'halo') m = vestir(new THREE.MeshBasicMaterial({ map: atlas(), color: new THREE.Color(F, F, F), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { rim: 0, basico: true });
    else m = vestir(new THREE.MeshStandardMaterial({ roughness: 1, metalness: tipo === 'metal' ? .92 : 0, envMapIntensity: tipo === 'metal' ? 1.15 : tipo === 'mate' ? .55 : .9, ...(tipo === 'vidrio' ? { transparent: true, opacity: .28, depthWrite: false } : {}) }), { rim: tipo === 'mate' ? .12 : .22 });
    J.mats.set(k, m); return m;
  }

  /** Cierra todo y regresa el grupo listo para la escena. */
  listo() {
    for (const g of this.grupos) g.listo();
    for (const [k, B] of this.bolsas) {
      if (!B.I.length) continue; const [mk, s] = k.split('|'), g = new THREE.BufferGeometry(), n = B.P.length / 3, N = new Int8Array(n * 4), C = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) { N[i * 4 + a] = B.N[i * 3 + a] * 127; C[i * 4 + a] = Math.min(255, B.C[i * 4 + a] * 255); } C[i * 4 + 3] = B.C[i * 4 + 3] * 255; }
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('tinte', new THREE.BufferAttribute(C, 4, true)); if (/^(estampa|halo)/.test(mk)) g.setAttribute('uv', new THREE.Float32BufferAttribute(B.U, 2)); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(B.I, 1) : new THREE.Uint16BufferAttribute(B.I, 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this._material(mk)), solido = /^(vinil|mate|brillo|metal)/.test(mk); m.castShadow = solido && !s && this.o.sombra !== false; m.receiveShadow = solido || mk === 'estampa'; m.name = k; if (mk.startsWith('estampa')) m.renderOrder = 1; if (mk.startsWith('halo')) m.renderOrder = 4; if (mk === 'vidrio') m.renderOrder = 3; m.matrixAutoUpdate = false; m.updateMatrix(); this.raiz.add(m);
    }
    this.bolsas.clear(); if (!this.padre && this.atlasTx) this.atlasTx.needsUpdate = true; return this.raiz;
  }
  dispose() { this.raiz.traverse((o) => o.geometry?.dispose()); for (const m of this.jefe.mats?.values() || []) m.dispose(); this.jefe.atlasTx?.dispose(); this.desecha.forEach((d) => d.dispose()); this.raiz.removeFromParent(); }
}

// ── Pisos ────────────────────────────────────────────────────
export const lienzoDe = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
/** Mapa de normales a partir de un canvas de alturas en gris. */
export function normalesDe(cv, fuerza = 2) {
  const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, o = lienzoDe(w, h), x = o.getContext('2d'), im = x.createImageData(w, h), H = (a, b) => d[(((b + h) % h) * w + ((a + w) % w)) * 4];
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const dx = (H(i - 1, y) - H(i + 1, y)) / 255 * fuerza, dy = (H(i, y - 1) - H(i, y + 1)) / 255 * fuerza, l = Math.hypot(dx, dy, 1), k = (y * w + i) * 4; im.data[k] = (dx / l * .5 + .5) * 255; im.data[k + 1] = (dy / l * .5 + .5) * 255; im.data[k + 2] = (1 / l * .5 + .5) * 255; im.data[k + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(o); t.flipY = false; t.anisotropy = 4; return t;
}

/**
 * Piso de la arena con huecos reales. Dibuja en METROS con origen en el centro (x a la derecha, z hacia abajo).
 * o.color(ctx)  obligatorio · o.rugoso(ctx) gris: negro=espejo, blanco=mate · o.relieve(ctx) gris: alturas
 * o.margen: cuánto piso extra alrededor · o.pozo: { color, fondo, hondo } · o.sombras: 0..1 (sombra de contacto)
 * Regresa { malla, material, textura, ctx, refresca() }
 */
export function pisoArena(t, def, q, o) {
  const mg = o.margen ?? .6, W = def.w + mg * 2, D = def.d + mg * 2, px = q.piso / W, cw = Math.round(W * px), ch = Math.round(D * px);
  const capa = (fn, base) => { const c = lienzoDe(cw, ch), x = c.getContext('2d', { willReadFrequently: false }); x.fillStyle = base; x.fillRect(0, 0, cw, ch); x.setTransform(px, 0, 0, px, cw / 2, ch / 2); fn(x); x.setTransform(1, 0, 0, 1, 0, 0); return c; };
  const cv = capa(o.color, o.base || '#777'), x = cv.getContext('2d');
  // sombras de contacto: se dibuja fuera del canvas y se usa solo la sombra (Safari no tiene ctx.filter)
  const S = o.sombras ?? .55; if (S > 0) { const lejos = cw * 3, sombra = (fn, b, a) => { x.save(); x.shadowColor = `rgba(8,8,18,${a * S})`; x.shadowBlur = b * px; x.shadowOffsetX = lejos; x.fillStyle = '#000'; x.setTransform(px, 0, 0, px, cw / 2 - lejos, ch / 2); x.beginPath(); fn(x); x.fill(); x.restore(); };
    const obs = (g) => (c) => { for (const b of def.obstacles) { if (b.r) { c.moveTo(b.x + b.r + g, b.z); c.arc(b.x, b.z, b.r + g, 0, 7); } else c.rect(b.x - b.w / 2 - g, b.z - b.d / 2 - g, b.w + 2 * g, b.d + 2 * g); } }; sombra(obs(.05), .35, 1); sombra(obs(.12), 1.3, .8);
    const hw = def.w / 2, hd = def.d / 2, R = def.corner || .01; const marco = (g) => (c) => { c.rect(-W, -D, W * 2, D * 2); const a = hw + g, b = hd + g; c.moveTo(-a + R, -b); c.arcTo(-a, -b, -a, 0, R); c.arcTo(-a, b, 0, b, R); c.arcTo(a, b, a, 0, R); c.arcTo(a, -b, 0, -b, R); c.closePath(); }; if (o.muros !== false) { sombra(marco(.02), .5, .8); sombra(marco(.1), 2.2, .55); } }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8;
  const mat = vestir(new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? .85, metalness: 0, envMapIntensity: o.reflejo ?? .6 }), { tinte: false, rim: 0, piso: true });
  if (o.rugoso) { const r = new THREE.CanvasTexture(capa(o.rugoso, '#d8d8d8')); r.flipY = false; mat.roughnessMap = r; mat.roughness = 1; t.desecha.push(r); }
  if (o.relieve && q.relieve) { const c = capa(o.relieve, '#808080'), n = normalesDe(c, o.fuerzaRelieve ?? 2); mat.normalMap = n; mat.normalScale.set(1, 1); t.desecha.push(n); }
  const f = new THREE.Shape(); const hw = W / 2, hd = D / 2; f.moveTo(-hw, -hd); f.lineTo(hw, -hd); f.lineTo(hw, hd); f.lineTo(-hw, hd); f.closePath();
  for (const v of def.voids) { const h = new THREE.Path(); if (v.r || v.redondo) { h.absarc(v.x, v.z, v.r || Math.min(v.w, v.d) / 2, 0, Math.PI * 2, true); } else { const a = v.w / 2, b = v.d / 2; h.moveTo(v.x - a, v.z - b); h.lineTo(v.x - a, v.z + b); h.lineTo(v.x + a, v.z + b); h.lineTo(v.x + a, v.z - b); h.closePath(); } f.holes.push(h); }
  const g = new THREE.ShapeGeometry(f, 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getY(i); p.setXYZ(i, X, 0, Z); uv.setXY(i, X / W + .5, Z / D + .5); g.attributes.normal.setXYZ(i, 0, 1, 0); } const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const k = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = k; }
  const malla = new THREE.Mesh(g, mat); malla.receiveShadow = true; malla.name = 'piso'; t.raiz.add(malla); t.desecha.push(map, mat);
  const P = o.pozo || {}, hondo = P.hondo ?? 3; for (const v of def.voids) pozo(t, v, P.color || '#3a3a44', P.fondo || '#050508', hondo);
  return { malla, material: mat, textura: map, canvas: cv, ctx: x, px, refresca() { map.needsUpdate = true; } };
}
/** Paredes interiores de un hueco: se oscurecen hacia el fondo. */
export function pozo(t, v, col, fondo, hondo) {
  const a = v.w / 2, b = v.d / 2, lados = [[[v.x - a, v.z - b], [v.x + a, v.z - b], [0, 1]], [[v.x + a, v.z - b], [v.x + a, v.z + b], [-1, 0]], [[v.x + a, v.z + b], [v.x - a, v.z + b], [0, -1]], [[v.x - a, v.z + b], [v.x - a, v.z - b], [1, 0]]];
  for (const [p, q, n] of lados) { const P = [], N = [], K = [], F = []; for (let i = 0; i <= 4; i++) { const y = -hondo * i / 4, k = [.85, .42, .18, .06, .0][i]; P.push(p[0], y, p[1], q[0], y, q[1]); N.push(n[0], 0, n[1], n[0], 0, n[1]); K.push(k, k); if (i) { const s = i * 2; F.push([s - 2, s - 1, s + 1], [s - 2, s + 1, s]); } } const g = orienta(P, N, F); g.K = K; t._mete(g, { color: col, mat: 'mate', ao: 0, sinSombra: true }); }
  t._mete({ P: [v.x - a, -hondo, v.z - b, v.x + a, -hondo, v.z - b, v.x + a, -hondo, v.z + b, v.x - a, -hondo, v.z + b], N: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], I: [0, 2, 1, 0, 3, 2] }, { color: fondo, mat: 'mate', ao: 0, sinSombra: true });
}
export const azar = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
