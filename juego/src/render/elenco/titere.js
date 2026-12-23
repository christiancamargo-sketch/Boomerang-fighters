// ─────────────────────────────────────────────────────────────
// TÍTERE: todo enemigo, jefe u objeto del elenco es UNA malla con huesos
// rígidos (una llamada de dibujo) + UNA malla de calcas (letreros y caras).
// Aquí vive lo común: armar la malla desde el pack, luces por grupo, mezcla
// suave entre actos, resortes, cinemática inversa y los despojos al caer.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { openPack } from '../modelos.js';
import { PACK_OBJ } from '../fx.js';
import { vinil, vestir } from '../materiales.js';
import { atlasCalcas, acomoda, RECT } from './calcas.js';
import eH from '../../../recursos/modelos/elenco.json';
import eB from '../../../recursos/modelos/elenco.bin';

export const PACK_E = openPack(eH, eB);
export const TAU = Math.PI * 2, PI = Math.PI;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const suave = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, sale = (t) => 1 - (1 - clamp(t)) ** 3, entraF = (t) => clamp(t) ** 3, rebote = (t) => { t = clamp(t); return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; };
export const angDif = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
export const onda = (t, hz, f = 0) => Math.sin((t * hz + f) * TAU);
/** Curva por claves: kf(u, 0,0, .3,-1, .5,1.2, 1,0). Entre claves va suave; si la clave es [t, v, 'sale'|'entra'|'recta'] usa esa forma. */
export function kf(u, ...k) {
  if (u <= k[0]) return k[1];
  for (let i = 2; i < k.length; i += 2) if (u <= k[i]) { const a = (u - k[i - 2]) / Math.max(1e-5, k[i] - k[i - 2]); return lerp(k[i - 1], k[i + 1], a * a * (3 - 2 * a)); }
  return k[k.length - 1];
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), ABAJO = new THREE.Vector3(0, -1, 0);

// ── Material: vinil con hasta 4 grupos de luz propia ─────────
export function vinilLuz() {
  const m = vinil(), antes = m.onBeforeCompile, L = Array.from({ length: 5 }, () => new THREE.Color(0, 0, 0)), V = m.userData.vul = { value: 0 }; m.userData.luz = L;
  m.onBeforeCompile = (s) => {
    antes(s); s.uniforms.uLuz = { value: L }; s.uniforms.uVul = V;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float luz; varying float vLuz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLuz = luz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLuz; uniform vec3 uLuz[5]; uniform float uVul;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ int q = int(vLuz + .5); if (q > 0) totalEmissiveRadiance += uLuz[q]; totalEmissiveRadiance += vec3(.55, 1., .0) * pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 3.) * uVul; }');
  };
  m.customProgramCacheKey = () => 'vinilLuz'; return m;
}
export const matCalca = (o = {}) => vestir(new THREE.MeshStandardMaterial({ map: atlasCalcas(), transparent: true, roughness: .5, metalness: 0, envMapIntensity: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o }), { tinte: false, rim: .2 });

// ── Armado de geometrías (se comparten entre todos los iguales) ─
const geos = new Map(), _c = new THREE.Color();
const defDe = (id) => { const E = PACK_E.head.elenco[id]; if (!E) throw new Error(`figura desconocida: ${id}`); return E; };
export const hay = (id) => !!PACK_E.head.elenco[id];
/** Junta piezas {m, b, x, l, s, ry, t, c, r, z} en una geometría con piel. uv: rectángulo del atlas por pieza (calcas). */
function junta(id, lista, calca) {
  const E = defDe(id), I = Object.fromEntries(E.h.map((h, i) => [h[0], i])), R = lista.map((p) => PACK_E.raw(p.m)), n = R.reduce((a, r) => a + r.n, 0), ni = R.reduce((a, r) => a + r.idx.length, 0);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), jnt = new Uint8Array(n * 4), wgt = new Uint8Array(n * 4), idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), tin = calca ? null : new Uint8Array(n * 4), luz = calca ? null : new Float32Array(n), uv = calca ? new Float32Array(n * 2) : null, tramos = [];
  let o = 0, io = 0; if (calca) acomoda(); // sin el acomodo, la primera figura salía con el atlas entero pegado
  lista.forEach((p, k) => {
    const r = R[k], h = E.h[I[p.b]], s = p.s || 1, sx = p.x ? -1 : 1, c = Math.cos(p.ry || 0), q = Math.sin(p.ry || 0), T = p.l ? [h[2], h[3], h[4]] : [0, 0, 0]; if (!h) throw new Error(`hueso ${p.b} no existe en ${id}`);
    for (let i = 0; i < r.n; i++) {
      const x = r.pos[i * 3] * s * sx, y = r.pos[i * 3 + 1] * s, z = r.pos[i * 3 + 2] * s, a = (o + i) * 3, b = (o + i) * 4, nx = r.nor[i * 4] * sx, nz = r.nor[i * 4 + 2];
      pos[a] = x * c + z * q + T[0]; pos[a + 1] = y + T[1]; pos[a + 2] = -x * q + z * c + T[2]; nor[b] = nx * c + nz * q; nor[b + 1] = r.nor[i * 4 + 1]; nor[b + 2] = -nx * q + nz * c;
      if (r.jnt && p.j) { for (let w = 0; w < 4; w++) { jnt[b + w] = I[p.j[r.jnt[i * 4 + w]]] ?? 0; wgt[b + w] = r.wgt[i * 4 + w]; } } else { jnt[b] = I[p.b]; wgt[b] = 255; }
    }
    if (tin) { tin.set(r.tin, o * 4); if (p.c) { _c.set(p.c); const K = [Math.sqrt(_c.r), Math.sqrt(_c.g), Math.sqrt(_c.b)]; for (let i = 0; i < r.n; i++) for (let w = 0; w < 3; w++) tin[(o + i) * 4 + w] = r.tin[i * 4 + w] * K[w]; } if (p.r != null) for (let i = 0; i < r.n; i++) tin[(o + i) * 4 + 3] = p.r * 255; if (p.z) luz.fill(p.z, o, o + r.n); }
    if (uv) { const Q = RECT[p.k]; if (!Q) console.warn('calca sin dibujo:', p.k); const [X, Y, W, H] = Q || [0, 0, 1, 1]; for (let i = 0; i < r.n; i++) { const u = r.uv[i * 2]; uv[(o + i) * 2] = X + (p.x ? 1 - u : u) * W; uv[(o + i) * 2 + 1] = Y + r.uv[i * 2 + 1] * H; } tramos.push({ k: p.k, cara: p.cara, i: o, n: r.n }); }
    for (let i = 0; i < r.idx.length; i += 3) { idx[io + i] = r.idx[i] + o; idx[io + i + 1] = r.idx[i + (p.x ? 2 : 1)] + o; idx[io + i + 2] = r.idx[i + (p.x ? 1 : 2)] + o; }
    o += r.n; io += r.idx.length;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(jnt, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4, true));
  if (tin) { g.setAttribute('tinte', new THREE.BufferAttribute(tin, 4, true)); g.setAttribute('luz', new THREE.BufferAttribute(luz, 1)); } if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.userData.tramos = tramos; return g;
}
export function geoFigura(id, calca = false) { const k = `${id}:${calca}`; if (!geos.has(k)) { const E = defDe(id), L = calca ? E.c : E.p; geos.set(k, L.length ? junta(id, L, calca) : null); } return geos.get(k); }
/** Geometría suelta (sin huesos), para instancias: gotas, hojas, tazas… piezas = nombres o {m, c, r}; «objetos/x» sale del pack común. */
export function geoSuelta(piezas) { const L = [].concat(piezas), k = 's:' + JSON.stringify(L); if (!geos.has(k)) { const comun = (typeof L[0] === 'string' ? L[0] : L[0].m).startsWith('objetos/'), P = comun ? PACK_OBJ : PACK_E; geos.set(k, P.geometry(L.map((p) => { const o = typeof p === 'string' ? { m: p } : p; return { name: comun ? o.m.slice(8) : o.m, color: o.c ? new THREE.Color(o.c) : undefined, rough: o.r }; }))); } return geos.get(k); }

// ── El títere ────────────────────────────────────────────────
export class Titere {
  /** def/geo/mat: para figuras hechas en código (La Calcomanía) en lugar de venir del pack. */
  constructor(id, { sombra = true, def, geo, mat } = {}) {
    const E = def || defDe(id); this.id = id; this.root = new THREE.Group(); this.eje = new THREE.Group(); this.root.add(this.eje);
    this.b = {}; this.lista = E.h.map(([n]) => { const b = new THREE.Bone(); b.name = n; this.b[n] = b; return b; }); const rest = E.h.map((h) => new THREE.Vector3(h[2], h[3], h[4]));
    this.p0 = E.h.map(([n, p], i) => { const b = this.lista[i]; if (p) { const j = E.h.findIndex((h) => h[0] === p); this.b[p].add(b); b.position.copy(rest[i]).sub(rest[j]); } else { this.eje.add(b); b.position.copy(rest[i]); } return b.position.clone(); });
    this.I = Object.fromEntries(E.h.map((h, i) => [h[0], i])); this.rest = rest; this.eje.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.lista, rest.map((v) => new THREE.Matrix4().makeTranslation(-v.x, -v.y, -v.z)));
    const sk = (g, m, s) => { const o = new THREE.SkinnedMesh(g, m); o.bind(this.skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = s; o.receiveShadow = true; this.eje.add(o); return o; };
    this.cuerpo = sk(geo || geoFigura(id), mat || vinilLuz(), sombra); const gc = geo ? null : geoFigura(id, true);
    if (gc) { const conCara = gc.userData.tramos.some((t) => t.cara); this.gc = conCara ? gc.clone() : gc; if (conCara) { this.gc.setAttribute('uv', gc.attributes.uv.clone()); this.gc.userData = gc.userData; this.uv0 = gc.attributes.uv.array; } this.calcas = sk(this.gc, matCalca(), false); this.calcas.renderOrder = 1; }
    this.luz = this.cuerpo.material.userData.luz || []; this.matAjeno = !!mat; this.e = -1; this.foto = this.lista.map((b) => ({ p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() })); this.mez = 1; this.mezDur = .12; this.sq = 1; this.sqv = 0; this.sqx = 1; this.fl = 0; this.R = {}; this.t = Math.random() * 20; this.despojos = null;
  }
  get mats() { return this.calcas ? [this.cuerpo.material, this.calcas.material] : [this.cuerpo.material]; }
  destello(v, c) { for (const m of this.mats) { m.userData.u.uFlash.value = v; if (c) m.userData.u.uFlashColor.value.set(c); } }
  /** Contorno limón: «ahora sí le duele». */
  vul(v) { const V = this.cuerpo.material.userData.vul; if (V) V.value = v; }
  gris(v) { for (const m of this.mats) m.userData.u.uGris.value = v; }
  /** Cambia la celda de expresión de las calcas marcadas como cara (4 columnas × 2 filas). */
  expr(e) { if (e === this.e || !this.uv0) return; this.e = e; const a = this.gc.attributes.uv, u = a.array; for (const t of this.gc.userData.tramos) if (t.cara) { const [, , W, H] = RECT[t.k]; for (let i = t.i; i < t.i + t.n; i++) { u[i * 2] = this.uv0[i * 2] + (e % 4) * W; u[i * 2 + 1] = this.uv0[i * 2 + 1] + Math.floor(e / 4) * H; } } a.needsUpdate = true; }
  /** Congela la pose de ahora para mezclar hacia la que sigue. */
  corta(dur = .12) { this.lista.forEach((b, i) => { const f = this.foto[i]; f.p.copy(b.position); f.q.copy(b.quaternion); f.s.copy(b.scale); }); this.mez = 0; this.mezDur = dur; }
  empieza() { for (let i = 0; i < this.lista.length; i++) { const b = this.lista[i]; b.position.copy(this.p0[i]); b.rotation.set(0, 0, 0); b.scale.set(1, 1, 1); } this.eje.position.set(0, 0, 0); this.eje.rotation.set(0, 0, 0); }
  termina(dt) {
    if (this.mez < 1) { this.mez = Math.min(1, this.mez + dt / this.mezDur); const k = suave(this.mez); this.lista.forEach((b, i) => { const f = this.foto[i]; b.position.lerpVectors(f.p, b.position, k); b.quaternion.slerpQuaternions(f.q, _q.copy(b.quaternion), k); b.scale.lerpVectors(f.s, b.scale, k); }); }
    this.sqv += ((1 - this.sq) * 330 - this.sqv * 15) * dt; this.sq += this.sqv * dt; const q = clamp(this.sq * this.sqx, .35, 1.7), r = 1 / Math.sqrt(q); this.eje.scale.set(r, q, r);
    this.fl = Math.max(0, this.fl - dt * 7);
  }
  sacude(v) { this.sqv += v; }
  /** Resorte con nombre: sigue a `obj` con rebote. */
  muelle(n, obj, k = 160, d = 11, dt = 1 / 60) { const r = this.R[n] ??= { x: obj, v: 0 }; dt = Math.min(dt, .033); r.v += ((obj - r.x) * k - r.v * d) * dt; r.x += r.v * dt; return r.x; }
  empuja(n, v) { (this.R[n] ??= { x: 0, v: 0 }).v += v; }
  oculta(...n) { for (const k of n) this.b[k].scale.setScalar(.0001); }
  /** Punto de un hueso en coordenadas del mundo. */
  mundo(n, x = 0, y = 0, z = 0, out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return this.b[n].localToWorld(out.set(x, y, z)); }

  /**
   * Cinemática inversa de dos huesos que en reposo cuelgan hacia abajo.
   * a, c = nombres; T = punta deseada y codo = hacia dónde dobla, ambos en coordenadas del eje.
   */
  ik(a, c, T, codo, L1, L2) {
    const A = this.b[a], C = this.b[c]; A.parent.updateWorldMatrix(true, false); _m.copy(this.eje.matrixWorld).invert().multiply(A.parent.matrixWorld);
    const S = _v.copy(A.position).applyMatrix4(_m), D = _w.copy(T).sub(S), d = clamp(D.length(), Math.abs(L1 - L2) + .02, L1 + L2 - .002); D.normalize();
    const ca = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), P = new THREE.Vector3().copy(codo).sub(S); P.addScaledVector(D, -P.dot(D)).normalize();
    const u1 = new THREE.Vector3().copy(D).multiplyScalar(ca).addScaledVector(P, Math.sqrt(1 - ca * ca)), K = new THREE.Vector3().copy(S).addScaledVector(u1, L1), u2 = new THREE.Vector3().copy(S).addScaledVector(D, d).sub(K).normalize();
    _q2.setFromRotationMatrix(_m).invert(); const qa = new THREE.Quaternion().setFromUnitVectors(ABAJO, u1), qc = new THREE.Quaternion().setFromUnitVectors(ABAJO, u2);
    A.quaternion.copy(_q2).multiply(qa); C.quaternion.copy(qa).invert().multiply(qc); return K;
  }

  // ── Despojos: los huesos elegidos salen volando y rebotan ──
  desarma(L, dx = 0, dz = 0, f = 1) {
    const c = Math.cos(-this.root.rotation.y), s = Math.sin(-this.root.rotation.y), n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n, lx = ux * c + uz * s, lz = -ux * s + uz * c, R = () => Math.random() - .5; this.eje.updateMatrixWorld(true); const inv = _m.copy(this.eje.matrixWorld).invert().clone();
    this.despojos = { t: 0, v: L.map(([h, piso, arr = 5, giro = 12]) => { const b = this.b[h], M = new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(); M.decompose(p, q, e); return { b, piso, p, q, e, v: new THREE.Vector3((lx * 4.5 + R() * 3.4) * f, (arr + Math.random() * 1.8) * f, (lz * 4.5 + R() * 3.4) * f), w: new THREE.Vector3(R() * giro, R() * giro, R() * giro) }; }) };
    for (const o of this.despojos.v) { this.eje.add(o.b); } this.eje.scale.set(1, 1, 1);
  }
  /** Avanza los despojos; true cuando ya se fueron. dur = cuándo empiezan a encogerse. */
  cae(dt, dur = 1) {
    const D = this.despojos; if (!D) return true; D.t += dt; const e = 1 - suave((D.t - dur) / .28);
    for (const o of D.v) { o.v.y -= 21 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < o.piso && o.v.y < 0) { o.p.y = o.piso; o.v.y *= -.45; o.v.x *= .68; o.v.z *= .68; o.w.multiplyScalar(.55); if (Math.abs(o.v.y) < .7) { o.v.y = 0; o.w.multiplyScalar(.2); } } const w = o.w.length(); if (w > .01) o.q.premultiply(_q.setFromAxisAngle(_v.copy(o.w).divideScalar(w), w * dt)); o.b.position.copy(o.p); o.b.quaternion.copy(o.q); o.b.scale.copy(o.e).multiplyScalar(Math.max(e, .0001)); }
    return D.t > dur + .3;
  }
  dispose() { if (!this.matAjeno) for (const m of this.mats) m.dispose(); if (this.gc && this.uv0) this.gc.dispose(); this.skeleton.dispose(); this.root.removeFromParent(); }
}

// ── Lluvia: cosas que caen o vuelan (una sola llamada de dibujo) ─
const _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export class Lluvia {
  /** fn(o, k, salida) coloca cada pieza: k = 0..1 de su vida; salida = {p, e, s}. */
  constructor(mundo, geo, max = 16, mat = null) { this.w = mundo; this.m = mat || vinil(); this.malla = new THREE.InstancedMesh(geo, this.m, max); this.malla.frustumCulled = false; this.malla.castShadow = true; this.malla.count = 0; this.v = []; this.max = max; mundo.escena.add(this.malla); }
  pon(o) { if (this.v.length >= this.max) this.v.shift(); this.v.push({ t: 0, dur: 1, s: 1, ...o }); }
  update(dt) {
    let n = 0; for (let i = this.v.length - 1; i >= 0; i--) { const o = this.v[i]; o.t += dt; if (o.t >= o.dur) { this.v.splice(i, 1); o.fin?.(o); } }
    for (const o of this.v) { if (o.t < 0) continue; _p.set(o.x || 0, 0, o.z || 0); _e.set(0, 0, 0, 'XYZ'); _s.set(o.s, o.s, o.s); o.fn(o, o.t / o.dur, _p, _e, _s); _m.compose(_p, _q.setFromEuler(_e), _s); this.malla.setMatrixAt(n, _m); if (o.c) { this.malla.setColorAt(n, _c.set(o.c)); if (!this.conColor) { this.conColor = true; this.m.needsUpdate = true; } } n++; }
    this.malla.count = n; this.malla.visible = n > 0; if (n) { this.malla.instanceMatrix.needsUpdate = true; if (this.malla.instanceColor) this.malla.instanceColor.needsUpdate = true; }
  }
  limpia() { this.v.length = 0; }
  dispose() { this.malla.removeFromParent(); this.malla.dispose(); this.m.dispose(); }
}
