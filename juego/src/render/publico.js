// ─────────────────────────────────────────────────────────────
// PÚBLICO: juguetitos en las orillas de cada escenario.
// Todos se dibujan en UNA llamada (más su sombra y sus letreritos) y todo su
// movimiento vive en la tarjeta de video: aquí solo se cambian unos números.
//   · siguen la acción con la mirada      · brincan en oleada desde el gorrazo
//   · se agachan con los sustos           · hacen la ola al cerrar ronda y avientan gorras al ganar
// Cada arena puede dar sus lugares en `dec.publico` (lista de { x, y, z, a, e }) o usar las filas de FILAS.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { vestir } from './materiales.js';
import { azar } from './taller.js';

// filas: [x0, z0, x1, z1, y] · se reparten solas; las de costados y frente dejan libres letreros y plantas
const FILAS = {
  callejon: [[-10.9, 9.12, -1.0, 9.12, .2], [1.0, 9.12, 10.9, 9.12, .2], [-10.4, 9.74, 10.4, 9.74, .2], [-14.35, -4.6, -14.35, .8, -.02], [14.35, -4.6, 14.35, 3.6, -.02]],
  azotea: [[-14.05, -1.6, -14.05, 7.4, 0], [14.05, -3.6, 14.05, 7.4, 0]],
  popup: [[-12.2, 9.0, -4.9, 9.0, -.16], [4.9, 9.0, 12.2, 9.0, -.16], [-11.8, 9.62, -4.9, 9.62, -.16], [4.9, 9.62, 11.8, 9.62, -.16]],
  museo: [[-12.2, 9.42, -3.7, 9.42, -.32], [3.7, 9.42, 12.2, 9.42, -.32]],
  estudio: [[-12.6, 9.06, -4.3, 9.06, -.02], [4.3, 9.06, 12.6, 9.06, -.02], [-12.2, 9.66, -4.6, 9.66, -.02], [4.6, 9.66, 12.2, 9.66, -.02], [-14.3, 1.2, -14.3, 6.4, -.02], [14.3, 1.2, 14.3, 6.4, -.02]],
  panteon: [[-8.9, 9.06, -4.8, 9.06, 0], [4.8, 9.06, 8.7, 9.06, 0], [-9.0, 9.66, -4.8, 9.66, 0], [4.8, 9.66, 9.0, 9.66, 0], [-14.2, 3.9, -14.2, 7.2, 0], [14.2, 3.4, 14.2, 7.2, 0], [-14.3, -4.4, -14.3, -1.6, 0], [14.3, -4.4, 14.3, -1.6, 0]],
  cafe: [[6.4, 9.2, 9.6, 9.2, -.02], [-13.4, 9.2, -11.6, 9.2, -.02], [-14.6, .2, -14.6, 2.8, -.02], [14.6, 1.2, 14.6, 4.6, -.02], [-14.7, -3.2, -14.7, -1.0, -.02]],
  fabrica: [[-12.0, 9.15, 12.0, 9.15, -.07], [-11.6, 9.75, 11.6, 9.75, -.07]],
  rodeo: [[-6.6, 9.5, 6.6, 9.5, 0]],
};
const PIEL = ['#ffe3c2', '#e9b588', '#b97c55', '#ff9fbe', '#93d2f5', '#c6a8f7', '#f6efe2', '#8f8a9c', '#ffcf5e', '#8ed9b0', '#f39a63', '#6b4a3a'];
const ROPA = ['#17171b', '#f4f1e8', '#cc1111', '#3a68c9', '#ff6fa8', '#1fa79a', '#8a62e0', '#ff9a3c', '#5b6b52', '#c9c2b4'];
const GRITOS = [['¡DALE!', '#ccff00', '#0b0b0d'], ['¡ESA!', '#f6f4ee', '#cc1111'], ['¡ÓRALE!', '#ff7ab4', '#0b0b0d'], ['¡GORRAZO!', '#0b0b0d', '#ccff00'], ['¡ÉCHALE!', '#ffd23f', '#0b0b0d'], ['¡ZAZ!', '#cc1111', '#f6f4ee'], ['¡TÍRALE!', '#8fe3ff', '#0b0b0d'], ['¡OTRA!', '#f6f4ee', '#0b0b0d']];
const SUSTO = { hotBoom: 1, gore: 1, press: .55, laser: .6, bossPhase: 1, bossRoar: .9 };

// ── Un juguetito: cabeza grandota, orejas, gorra, bracitos y pies. aP = (paleta, hueso, oclusión) ──
let GEO = {};
function geoJuguete(fino) {
  if (GEO[fino]) return GEO[fino].clone();
  const P = [], N = [], A = [], I = [];
  const elip = (c, r, nu, nv, pal, hueso, { v0 = 0, v1 = 1, oc = 1, giro = 0 } = {}) => {
    const b = P.length / 3; for (let j = 0; j <= nv; j++) { const v = (v0 + (v1 - v0) * j / nv) * Math.PI; for (let i = 0; i <= nu; i++) { const u = i / nu * Math.PI * 2, x = Math.sin(v) * Math.sin(u), y = Math.cos(v), z = Math.sin(v) * Math.cos(u); let px = x * r[0], py = y * r[1], pz = z * r[2], nx = x / r[0], ny = y / r[1], nz = z / r[2]; if (giro) { const s = Math.sin(giro), k = Math.cos(giro);[px, py] = [px * k - py * s, px * s + py * k];[nx, ny] = [nx * k - ny * s, nx * s + ny * k]; } const l = Math.hypot(nx, ny, nz) || 1; P.push(c[0] + px, c[1] + py, c[2] + pz); N.push(nx / l, ny / l, nz / l); A.push(pal, hueso, oc * (.72 + .28 * Math.max(0, Math.min(1, (y + 1) * .8)))); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, d = a + nu + 1; if (j > 0 || v0 > 0) I.push(a, d, a + 1); if (j < nv - 1 || v1 < 1) I.push(a + 1, d, d + 1); }
  };
  const k = fino ? 1 : 0; const R = (a, b) => (k ? a : b);
  elip([0, .265, 0], [.165, .215, .145], R(12, 6), R(7, 4), 1, 0, { oc: .95 }); // cuerpo
  for (const s of [-1, 1]) { elip([s * .085, .055, .035], [.072, .058, .105], 5, 3, 5, 6, { oc: .8 }); elip([s * .205, .27, .02], [.052, .125, .056], R(8, 5), R(5, 3), 1, s < 0 ? 2 : 3, { giro: s * .42 }); elip([s * .262, .165, .03], [.052, .05, .052], R(8, 5), R(5, 3), 0, s < 0 ? 2 : 3); elip([s * .19, .835, -.02], [.088, .092, .05], R(10, 5), R(6, 3), 0, s < 0 ? 5 : 7); }
  elip([0, .625, 0], [.278, .25, .252], R(20, 9), R(11, 5), 0, 1); // cabeza (en la fiesta del final se ve de cerca: con pocos lados se notaba el polígono)
  elip([0, .555, .205], [.118, .082, .075], R(10, 5), R(5, 3), 4, 1, { oc: 1.1 }); // hociquito
  elip([0, .592, .272], [.034, .025, .02], 5, 2, 3, 1); // nariz
  for (const s of [-1, 1]) elip([s * .108, .658, .224], [.031, .046, .022], 5, 3, 3, 8); // ojos
  elip([0, .652, -.006], [.292, .262, .270], R(20, 9), R(6, 2), 2, 4, { v1: .5, oc: 1.05 }); // gorra
  { const b = P.length / 3, n = R(10, 4); for (const [cara, y] of [[1, .668], [-1, .650]]) for (let i = 0; i <= n; i++) { const a = (i / n - .5) * Math.PI * .92, x = Math.sin(a), z = Math.cos(a); P.push(x * .272, y, z * .235, x * .235, y - .012 - x * x * .03, .19 + z * .235); N.push(0, cara, .12, 0, cara, .25); A.push(2, 4, cara > 0 ? .92 : .5, 2, 4, cara > 0 ? 1 : .55); } const f = (n + 1) * 2; for (let i = 0; i < n; i++) { const a = b + i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); const d = a + f; I.push(d, d + 2, d + 1, d + 2, d + 3, d + 1); } }
  elip([0, 1.10, .04], [.40, .26, .40], R(10, 8), 2, 2, 9, { v1: .5, oc: 1.05 }); elip([.12, .82, .06], [.016, .30, .016], 4, 2, 3, 9); // paraguas (solo cuando llueve)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); GEO[fino] = g; return g.clone();
}

const COMUN = /* glsl */`
attribute vec4 iPos, iV, iFin;
uniform float uT, uPara, uInv, uFiesta, uAnimo; uniform vec2 uMira; uniform vec4 uB[3], uSu; uniform vec2 uOla;
mat2 g2(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
// lugar de cada quien; al ganar, los de iFin.w = 1 se meten a la cancha brincando
vec4 lugar(out float va) { float k = smoothstep(iV.y * .35, iV.y * .35 + .65, uInv) * iFin.w; va = sin(k * 3.14159); return vec4(mix(iPos.xz, iFin.xy, k), mix(iPos.y, 0., k) + va * .9, mix(iPos.w, iFin.z, k)).xzyw; }
// x: brinco · y: brazos arriba · z: agachado
vec3 porra() {
  float f = iV.y, g = iV.z, br = 0., ar = 0.;
  for (int k = 0; k < 3; k++) { float t = uB[k].z - distance(iPos.xz, uB[k].xy) * .034 - f * .16; if (t > 0. && uB[k].w > 0.) { float e = exp(-t * 1.45) * uB[k].w * g; br += abs(sin(t * 7.4)) * e; ar = max(ar, min(1., e * 2.4) * smoothstep(0., .13, t)); } }
  float w = uT * (5.6 + f * 1.8) + f * 6.28; br += uAnimo * abs(sin(w * .6)) * .16 * g;
  br = max(br, uFiesta * abs(sin(w)) * .62 * g); ar = max(ar, uFiesta * (.84 + .16 * sin(w * 2.)) * step(.22, fract(f * 7.3)));
  if (uOla.y > 0.) { float q = fract(atan(iPos.z, iPos.x) / 6.28318 + 1. - uOla.x), o = smoothstep(.80, .93, q) * (1. - smoothstep(.95, 1., q)) * uOla.y; br = max(br * (1. - uOla.y * .6), o * .72); ar = max(ar * (1. - uOla.y * .6), o); }
  float t = uSu.z - distance(iPos.xz, uSu.xy) * .02 - f * .07, z = uSu.w * smoothstep(0., .09, t) * (1. - smoothstep(.55, .98, t));
  return vec3(br * (1. - z), ar * (1. - z), z);
}`;
const MUNECO = /* glsl */`
attribute vec3 aP; attribute vec3 iPiel, iRopa; attribute vec4 iGorra; varying vec3 vCol; vec3 jP;
void juguete(inout vec3 p, inout vec3 n) {
  float va; vec4 lu = lugar(va); vec3 m = porra(); float f = iV.y, h = aP.y, tipo = iV.w, sq = m.z;
  if (h == 5. || h == 7.) { // orejas: redonda, picuda, larga o ninguna
    vec3 c = vec3(h == 5. ? -.19 : .19, .835, -.02), q = p - c; float s = sign(c.x);
    if (tipo > 2.5) q *= 0.; else if (tipo > 1.5) { q *= vec3(.72, 2.35, .8); q.y += .13; q.xy = g2(s * (.10 + .10 * sin(uT * 1.7 + f * 9.) + m.x * .5)) * q.xy; } else if (tipo > .5) { q.y = q.y * 1.35 + .02; q.xz *= 1. - .85 * clamp(q.y / .13 + .15, 0., 1.); q.xy = g2(s * .22) * q.xy; }
    p = c + q;
  }
  if (h == 9.) { float q = uPara * step(.55, fract(f * 5.3)); if (p.y > .95) p.y -= .05 * abs(sin(atan(p.x, p.z) * 4.)) * smoothstep(1.3, 1.1, p.y); p = p.y < .6 ? p : p + vec3(0., .16 * m.y, 0.); p.xy = g2(.12 * sin(uT * 1.3 + f * 9.) + .16 * m.y * sin(uT * 6. + f * 6.)) * p.xy; if (q < .5) p = vec3(0., .3, 0.); }
  if (h == 8.) { float pa = fract(uT * (.21 + f * .09) + f * 7.); p.y = mix(p.y, .650, .88 * step(.965, pa) + .55 * sq); }
  if (h == 4.) {
    if (iGorra.w < -.5) { p.xz = -p.xz; n.xz = -n.xz; } p *= step(.5, abs(iGorra.w)); if (iGorra.w == 0.) p = vec3(0., .62, 0.);
    float c = fract(uT * .52 + f * 3.); float v = uFiesta * step(.45, f) * step(.5, abs(iGorra.w)); p -= vec3(0., .70, 0.); p.yz = g2(-6.28318 * c * v) * p.yz; n.yz = g2(-6.28318 * c * v) * n.yz; p.y += .70 + v * 5.2 * c * (1. - c);
  }
  if (h == 1. || h == 4. || h == 5. || h == 7. || h == 8.) { // cabeza: voltea a la acción
    vec2 d = uMira - lu.xz; float a = atan(d.x, d.y) - lu.w; a = mod(a + 3.14159, 6.28318) - 3.14159; a = clamp(a, -1.1, 1.1) * .72 + sin(uT * .8 + f * 20.) * .10;
    vec3 q = p - vec3(0., .42, 0.); q.xz = g2(a) * q.xz; n.xz = g2(a) * n.xz; float la = sin(uT * 1.3 + f * 12.) * .06 + sin(uT * 9. + f * 6.) * .10 * m.y, ci = sq * .42 - m.y * .16; q.xy = g2(la) * q.xy; n.xy = g2(la) * n.xy; q.yz = g2(-ci) * q.yz; n.yz = g2(-ci) * n.yz; p = q + vec3(0., .42 - sq * .10, 0.);
  }
  if (h == 2. || h == 3.) { float s = h == 2. ? -1. : 1.; vec3 c = vec3(s * .15, .385, 0.); float a = s * (mix(.0, 2.35 + .34 * sin(uT * 11. + f * 6.28 + s), m.y) + sq * 1.7 + .10 * sin(uT * 2.1 + f * 9. + s)); vec3 q = p - c; q.xy = g2(-a) * q.xy; n.xy = g2(-a) * n.xy; q.z += sq * .10; p = q + c; }
  float sy = 1. - .30 * sq + .018 * sin(uT * 2.3 + f * 6.28) + min(.10, m.x * .12), sx = 1. / sqrt(sy); p *= vec3(sx, sy, sx); n = normalize(n / vec3(sx, sy, sx));
  p.xy = g2(sin(uT * 1.1 + f * 15.) * .035) * p.xy; p.y += m.x * .62; p *= iV.x;
  float a = lu.w; p.xz = g2(a) * p.xz; n.xz = g2(a) * n.xz; p += lu.xyz;
  float c = aP.x; vCol = (c < .5 ? iPiel : c < 1.5 ? iRopa : c < 2.5 ? iGorra.rgb : c < 3.5 ? vec3(.012, .011, .016) : c < 4.5 ? mix(iPiel, vec3(1., .96, .90), .62) : mix(iRopa * .5, vec3(.80), .55)) * aP.z;
}`;

export class Publico {
  constructor({ id, def, q, luz, lugares, lluvia }) {
    this.raiz = new THREE.Group(); this.raiz.name = 'publico'; this.n = 0; const r = azar(id.length * 7 + id.charCodeAt(0)), dens = q.id === 'baja' ? .55 : q.id === 'media' ? .85 : 1, L = [];
    if (lugares) for (const l of lugares) { if (r() < dens) L.push(l); }
    for (const [x0, z0, x1, z1, y] of FILAS[id] || []) { const la = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(la / .74)); for (let i = 0; i < n; i++) { if (r() > dens * .90) continue; const k = (i + .5 + (r() - .5) * .42) / n, x = x0 + (x1 - x0) * k + (r() - .5) * .10, z = z0 + (z1 - z0) * k + (r() - .5) * .16; L.push({ x, y, z, a: Math.atan2(-x * .55, -z) + (r() - .5) * .5 }); } }
    this.n = L.length; if (!L.length) return; const n = L.length, pos = new Float32Array(n * 4), val = new Float32Array(n * 4), fin = this.fin4 = new Float32Array(n * 4), piel = new Float32Array(n * 3), ropa = new Float32Array(n * 3), gorra = new Float32Array(n * 4), c = new THREE.Color(), velo = new THREE.Color(luz.niebla?.color || luz.fondo.at(-1)), pon = (A, i, hex, k) => { c.set(hex).lerp(velo, .26).multiplyScalar(.86); A.set([c.r, c.g, c.b], i * k); };
    const tel = []; L.forEach((l, i) => {
      const f = r(), t = r(); pos.set([l.x, l.y, l.z, l.a], i * 4); val.set([(l.e || 1) * (.86 + r() * .26), f, .62 + r() * .5, t < .32 ? 0 : t < .58 ? 1 : t < .74 ? 2 : 3], i * 4);
      pon(piel, i, PIEL[r() * PIEL.length | 0], 3); pon(ropa, i, ROPA[r() * ROPA.length | 0], 3); pon(gorra, i, r() < .22 ? '#ccff00' : ROPA[r() * ROPA.length | 0], 4); gorra[i * 4 + 3] = t >= .74 || r() < .52 ? (r() < .22 ? -1 : 1) : 0; if (i % 9 === 4) tel.push(i);
    });
    const u = this.u = { uT: { value: 0 }, uPara: { value: lluvia ? 1 : 0 }, uInv: { value: 0 }, uFiesta: { value: 0 }, uAnimo: { value: 0 }, uMira: { value: new THREE.Vector2() }, uB: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 99, 0)) }, uSu: { value: new THREE.Vector4(0, 0, 99, 0) }, uOla: { value: new THREE.Vector2() } };
    const at = { iPos: [pos, 4], iV: [val, 4], iFin: [fin, 4], iPiel: [piel, 3], iRopa: [ropa, 3], iGorra: [gorra, 4] }, copia = (base, cuales, idx) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); for (const k of cuales) { const [A, m] = at[k], B = idx ? Float32Array.from(idx.flatMap((i) => [...A.subarray(i * m, i * m + m)])) : A; g.setAttribute(k, new THREE.InstancedBufferAttribute(B, m)); } g.instanceCount = idx ? idx.length : n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40); return g; };
    const mete = (mat, clave, corta) => { const antes = mat.onBeforeCompile; mat.onBeforeCompile = (s, ...x) => { antes?.call(mat, s, ...x); Object.assign(s.uniforms, u); corta(s); }; mat.customProgramCacheKey = () => clave; return mat; };
    // muñequitos
    const g = copia(geoJuguete(q.id === 'alta' ? 1 : 0), ['iPos', 'iV', 'iFin', 'iPiel', 'iRopa', 'iGorra']), mat = this.mat = mete(vestir(new THREE.MeshStandardMaterial({ roughness: .52, envMapIntensity: .85, side: THREE.DoubleSide, shadowSide: THREE.FrontSide }), { tinte: false, rim: .42 }), 'publico', (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMUN}\n${MUNECO}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; jP = position; juguete(jP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = jP;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vCol;');
    });
    const m = this.malla = new THREE.Mesh(g, mat); m.name = 'publico'; m.frustumCulled = false; m.receiveShadow = q.sombra > 0; m.castShadow = q.id === 'alta';
    m.customDepthMaterial = this.prof = mete(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'publicoS', (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMUN}\n${MUNECO}`).replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 nn = vec3(0., 1., 0.); juguete(transformed, nn);'); }); this.raiz.add(m);
    // sombrita de contacto
    const pl = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), gs = copia(pl, ['iPos', 'iV', 'iFin']), ms = this.matS = mete(new THREE.MeshBasicMaterial({ color: 0x05030c, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 'publicoP', (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMUN}\nvarying vec3 vS;`).replace('#include <begin_vertex>', 'float va; vec4 lu = lugar(va); vec3 mm = porra(); mm.x += va * 1.4; float ak = 1. - min(.6, mm.x * .7); vS = vec3(position.xz * 2., ak); vec3 transformed = position * iV.x * (.62 + .20 * mm.x) + vec3(lu.x, lu.y - va * .9 + .012, lu.z + .02);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vS;').replace('#include <color_fragment>', 'diffuseColor.a = .52 * vS.z * smoothstep(1., .15, length(vS.xy));'); });
    const so = new THREE.Mesh(gs, ms); so.frustumCulled = false; so.renderOrder = 1; this.raiz.add(so);
    // letreritos
    const idx = tel.filter((_, i) => q.id !== 'baja' || i % 2 === 0); if (idx.length) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const x = cv.getContext('2d'); GRITOS.forEach(([tx, fo, ti], i) => { const X = (i % 2) * 256, Y = (i >> 1) * 128; x.fillStyle = fo; x.fillRect(X, Y, 256, 128); x.strokeStyle = ti; x.lineWidth = 7; x.strokeRect(X + 10, Y + 10, 236, 108); x.font = 'italic 900 92px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ti; x.fillText(tx, X + 128, Y + 69, 212); });
      const tx = this.tex = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const b = new THREE.BoxGeometry(.66, .33, .02), p = new THREE.BoxGeometry(.03, .62, .03); const P = [], N = [], U = [], I = []; for (const [k, bg, y] of [[0, b, 0], [1, p, -.42]]) { const o = P.length / 3, a = bg.attributes; for (let i = 0; i < a.position.count; i++) { P.push(a.position.getX(i), a.position.getY(i) + y, a.position.getZ(i)); N.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); const plano = !k && Math.abs(a.normal.getZ(i)) > .5; U.push(plano ? a.uv.getX(i) : .5, plano ? a.uv.getY(i) : k ? 9 : .06); } for (const i of bg.index.array) I.push(o + i); b.dispose(); }
      p.dispose(); const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gb.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); gb.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); gb.setIndex(I); const gl = copia(gb, ['iPos', 'iV', 'iFin'], idx); gl.setAttribute('iK', new THREE.InstancedBufferAttribute(Float32Array.from(idx, (_, i) => (i * 5 + 3) % 8), 1));
      const ml = this.matL = mete(vestir(new THREE.MeshStandardMaterial({ map: tx, roughness: .8, envMapIntensity: .6 }), { tinte: false, rim: 0 }), 'publicoL', (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMUN}\nattribute float iK; varying float vPalo;`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvPalo = step(5., uv.y); vMapUv = vPalo > .5 ? vec2(.5) : vec2((mod(iK, 2.) + uv.x) * .5, 1. - (floor(iK * .5) + 1. - uv.y) * .25);')
          .replace('#include <begin_vertex>', 'float va; vec4 lu = lugar(va); vec3 mm = porra(); vec3 transformed = position; float al = max(mm.y, .25 * uAnimo); transformed.xy = g2(.10 * sin(uT * 1.4 + iV.y * 9.) + .22 * mm.y * sin(uT * 8. + iV.y * 6.)) * transformed.xy; transformed.y += mix(.98, 1.34, al) + mm.x * .62 - mm.z * .45; transformed.x += iPos.x < 0. ? -.27 : .27; transformed.z += .16; transformed = transformed * iV.x + lu.xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPalo;').replace('#include <color_fragment>', '#include <color_fragment>\nif (vPalo > .5) diffuseColor.rgb = vec3(.55, .36, .18);');
      });
      const le = new THREE.Mesh(gl, ml); le.frustumCulled = false; this.raiz.add(le); this.tel = idx.map((i) => L[i]);
    }
    this.def = def; this.idx = idx; this.L = L; this.k = 0; this.fiesta = 0; this.olaT = 0; this.olaN = 0; this.mx = 0; this.mz = 0;
  }
  /** Brinco que sale de (x, z) y corre por las filas. */
  brinca(x, z, k = 1) { if (!this.n) return; const b = this.u.uB.value[this.k = (this.k + 1) % 3]; b.set(x, z, 0, k); }
  susto(x, z, k = 1) { if (this.n) this.u.uSu.value.set(x, z, 0, k); }
  ola(vueltas = 1) { this.olaT = 0; this.olaN = vueltas; }
  evento(e, S) {
    if (!this.n) return; const p = S.players?.[e.v ?? e.i]; const x = e.x ?? p?.x ?? 0, z = e.z ?? p?.z ?? 0;
    switch (e.e) {
      case 'ko': this.brinca(x, z, .95); break; case 'foeKo': this.brinca(x, z, .45); break; case 'bossKo': this.brinca(x, z, 1.2); this.ola(2); break;
      case 'hit': case 'deflect': case 'catch': this.brinca(x, z, .26); break; case 'goldTake': case 'dropLand': this.brinca(x, z, .55); break; case 'clank': this.brinca(x, z, .2); break;
      case 'goal': this.brinca(x, z, 1.25); this.ola(e.fin ? 2 : 1); break; case 'save': this.brinca(x, z, .8); break; case 'ballBounce': if (e.what === 'poste' && e.v > 5) this.brinca(x, z, .7); break; case 'kick': if (e.fuerte) this.brinca(x, z, .4); break;
      case 'roundEnd': this.ola(1); break; case 'matchEnd': { this.fin = true; this.ola(1); const g = S.players?.[e.winner]; if (g) this.invade(g.x, g.z, S); break; }
      case 'press': if (e.st === 'down') this.susto(x, z, SUSTO.press); break; case 'laser': if (e.st === 'on') this.susto(0, z, SUSTO.laser); break; case 'gore': if (e.st === 'crash' || e.st === 'run') this.susto(x, z, 1); break;
      default: if (SUSTO[e.e]) this.susto(x, z, SUSTO[e.e]);
    }
  }
  /** Corren a rodear a quien ganó: se acomodan en abanico atrás y a los lados (según de dónde mire la cámara: `giro`), sin caer en huecos ni encimarse con cajas ni jugadores. */
  invade(x, z, S) {
    const D = this.def, sg = Math.sin(this.giro || 0), cg = Math.cos(this.giro || 0), W = D.w / 2 - .5, H = D.d / 2 - .5, F = this.fin4, puestos = [], cabe = (a, b) => Math.abs(a) < W && Math.abs(b) < H && !(D.corner && Math.abs(a) > D.w / 2 - D.corner && Math.abs(b) > D.d / 2 - D.corner) && !D.voids.some((v) => Math.abs(a - v.x) < v.w / 2 + .35 && Math.abs(b - v.z) < v.d / 2 + .35) && !D.obstacles.some((o) => Math.abs(a - o.x) < (o.r || o.w / 2) + .32 && Math.abs(b - o.z) < (o.r || o.d / 2) + .32) && !(S.players || []).some((p) => p.alive && Math.hypot(a - p.x, b - p.z) < .95);
    for (const [r, n] of [[1.65, 9], [2.45, 13], [3.25, 16], [4.05, 18]]) for (let i = 0; i < n; i++) { const g = Math.PI * (-.12 + 1.24 * (i + (r > 2 && r < 3 ? .5 : .25)) / n), u = Math.cos(g) * r * 1.12, w = .1 - Math.sin(g) * r * .92, a = x + u * cg + w * sg, b = z - u * sg + w * cg; if (cabe(a, b)) puestos.push([a, b]); }
    F.fill(0); const libres = this.L.map((l, i) => i).sort((a, b) => Math.hypot(this.L[a].x - x, this.L[a].z - z) - Math.hypot(this.L[b].x - x, this.L[b].z - z)); for (const [a, b] of puestos.slice(0, Math.min(34, libres.length * .6 | 0))) { const i = libres.shift(); F.set([a, b, Math.atan2(x + 1.6 * sg - a, z + 1.6 * cg - b), 1], i * 4); }
    for (const o of this.raiz.children) { const at = o.geometry.attributes.iFin; if (at.array !== F) this.idx.forEach((i, k) => at.array.set(F.subarray(i * 4, i * 4 + 4), k * 4)); at.needsUpdate = true; } this.inv = 0; this.dentro = true;
  }
  ronda() { this.dentro = false; this.u && (this.u.uInv.value = 0); this.fin = false; this.brinca(0, 0, .35); }
  update(dt, t, S, evs) {
    if (!this.n) return; const u = this.u; u.uT.value = (u.uT.value + dt) % 3600; for (const e of evs || []) this.evento(e, S);
    for (const b of u.uB.value) b.z = Math.min(99, b.z + dt); u.uSu.value.z = Math.min(99, u.uSu.value.z + dt);
    // ¿dónde está lo bueno? donde haya más gente viva, y con más peso quien carga el tiro
    let x = 0, z = 0, w = 0; for (const p of S.players || []) if (p.alive && !p.benched) { const k = 1 + (p.charge || 0) * 2 + (p.gold ? 2 : 0); x += p.x * k; z += p.z * k; w += k; } if (S.boss) { x += S.boss.x * 5; z += S.boss.z * 5; w += 5; } if (S.ball) { x += S.ball.x * 9; z += S.ball.z * 9; w += 9; } if (w) { x /= w; z /= w; } const q = 1 - Math.exp(-3 * dt); this.mx += (x - this.mx) * q; this.mz += (z - this.mz) * q; u.uMira.value.set(this.mx, this.mz);
    const fin = this.fin && S.phase === 'matchEnd', tenso = S.phase === 'play' && (S.sudden || S.hot || S.boss) ? 1 : 0; if (this.fin && S.phase !== 'matchEnd') this.fin = false;
    if (this.olaN > 0) { this.olaT += dt / 1.7; if (this.olaT >= this.olaN + .25) this.olaN = 0; } u.uOla.value.set(this.olaT % 1, this.olaN > 0 ? Math.min(1, this.olaT * 6, (this.olaN + .25 - this.olaT) * 6) : 0);
    if (this.dentro) u.uInv.value = Math.min(1, u.uInv.value + Math.max(0, dt) / 1.25); const suave = 1 - Math.exp(-4 * dt); this.fiesta += ((fin && u.uInv.value > .3 ? 1 : 0) - this.fiesta) * suave; u.uFiesta.value = this.fiesta; u.uAnimo.value += ((tenso ? .8 : S.phase === 'countdown' ? .5 : .12) - u.uAnimo.value) * suave;
  }
  dispose() { this.raiz.removeFromParent(); for (const o of this.raiz.children) o.geometry.dispose(); for (const m of [this.mat, this.prof, this.matS, this.matL, this.tex]) m?.dispose(); }
}
