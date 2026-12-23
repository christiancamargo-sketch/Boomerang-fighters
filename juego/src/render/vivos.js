// ─────────────────────────────────────────────────────────────
// VIVOS: los animalitos y globos que le dan vida a cada cancha.
//   azotea, callejón → palomas que picotean y salen volando cuando llega la bola
//   rodeo → gallinas que corren · fábrica y museo → ratones de cuerda · café → hormigas con su terrón
//   Barrio Spooky → monarcas que se te paran en la gorra si te quedas quieto · estudio → mariposas de neón
//   pop-up → racimos de globos que se mecen con los golpes
// Es puro adorno: no chocan, no tapan y la simulación ni se entera (cada pantalla puede verlos distinto).
// Cada especie es UNA llamada de dibujo (más una de sombritas para las que pisan el suelo).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { vestir } from './materiales.js';

const { sin, cos, abs, max, min, hypot, PI, exp, atan2 } = Math, TAU = PI * 2, R = Math.random, ale = (a, b) => a + R() * (b - a);
const clamp = (v, a, b) => max(a, min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt)), facil = (t) => t * t * (3 - 2 * t);
const gira = (a, b, k, dt) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return a + d * (1 - exp(-k * dt)); };

// ── Modelitos: puras bolitas. parte: 0 cuerpo · 1 ala · 2 cabeza · 3 pata · 4 lo que carga · 5 llave ──
function arma(f) {
  const P = [], N = [], C = [], B = [], I = [], c = new THREE.Color();
  const bola = ([x, y, z], [a, b, d], col, { parte = 0, lado = 0, rough = .7, nu = 9, nv = 6, rx = 0, rz = 0, ry = 0 } = {}) => {
    const o = P.length / 3, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), v = new THREE.Vector3(); c.set(col);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * TAU, w = j / nv * PI, X = sin(w) * sin(u), Y = cos(w), Z = sin(w) * cos(u); v.set(X * a, Y * b, Z * d).applyQuaternion(q); P.push(x + v.x, y + v.y, z + v.z); v.set(X / a, Y / b, Z / d).normalize().applyQuaternion(q); N.push(v.x, v.y, v.z); C.push(Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b), rough); B.push(parte, lado); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = o + j * (nu + 1) + i, r = p + nu + 1; if (j) I.push(p, r, p + 1); if (j < nv - 1) I.push(p + 1, r, r + 1); }
  };
  f(bola); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('tinte', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 2)); g.setIndex(I); return g;
}
const L2 = [-1, 1];
// ala: [x, y] del hombro · cuello: [y, z] · cadera: y
const ESPECIES = {
  paloma: { ala: [.085, .27], cuello: [.32, .10], cadera: .12, esc: 1.25, sombra: .30, colores: ['#ffffff', '#dfe6f4', '#ffeede', '#c9d2e6'], geo: () => arma((b) => {
    b([0, .235, -.01], [.115, .115, .185], '#a9b4c9', { nu: 12, nv: 8, rx: -.16 }); b([0, .215, .06], [.10, .10, .10], '#9b8fb8', { nu: 10 }); b([0, .235, -.215], [.07, .022, .12], '#6f7a94', { rx: .16 });
    b([0, .345, .115], [.062, .085, .06], '#5fae9c', { parte: 2 }); b([0, .435, .135], [.078, .074, .078], '#aeb8cc', { parte: 2, nu: 11, nv: 7 }); b([0, .425, .215], [.020, .018, .045], '#ff9a3c', { parte: 2, nu: 6, nv: 4 }); b([0, .444, .196], [.022, .012, .016], '#f6f4ee', { parte: 2, nu: 5, nv: 3 });
    for (const s of L2) { b([s * .068, .45, .160], [.016, .020, .020], '#17161d', { parte: 2, nu: 6, nv: 4, rough: .15 }); b([s * .235, .27, -.03], [.165, .018, .095], '#c2cbdc', { parte: 1, lado: s, ry: s * .22 }); b([s * .315, .274, -.065], [.085, .014, .075], '#5b6580', { parte: 1, lado: s, ry: s * .35 }); b([s * .045, .06, .02], [.012, .06, .012], '#ff7a5c', { parte: 3, lado: s, nu: 5, nv: 3 }); b([s * .045, .012, .045], [.03, .012, .045], '#ff7a5c', { parte: 3, lado: s, nu: 6, nv: 3 }); } }) },
  gallina: { ala: [.13, .33], cuello: [.40, .12], cadera: .15, esc: 1.35, sombra: .36, colores: ['#ffffff', '#e39a5c', '#ffffff', '#c97a45'], geo: () => arma((b) => {
    b([0, .30, 0], [.165, .155, .195], '#fbf4e6', { nu: 13, nv: 9 }); b([0, .42, -.185], [.06, .12, .075], '#efe2c8', { rx: -.55 }); b([0, .37, -.22], [.045, .10, .06], '#dccaa6', { rx: -.95 });
    b([0, .46, .12], [.078, .115, .078], '#fbf4e6', { parte: 2 }); b([0, .565, .135], [.082, .08, .082], '#fff9ee', { parte: 2, nu: 11, nv: 7 }); b([0, .655, .13], [.020, .045, .062], '#e02424', { parte: 2, nu: 7, nv: 5 }); b([0, .498, .205], [.022, .036, .018], '#e02424', { parte: 2, nu: 6, nv: 4 }); b([0, .555, .225], [.026, .022, .045], '#ffad2e', { parte: 2, nu: 6, nv: 4 });
    for (const s of L2) { b([s * .070, .585, .175], [.015, .020, .018], '#17161d', { parte: 2, nu: 6, nv: 4, rough: .15 }); b([s * .235, .33, -.02], [.12, .025, .105], '#efe2c8', { parte: 1, lado: s }); b([s * .065, .075, .01], [.015, .08, .015], '#ffad2e', { parte: 3, lado: s, nu: 5, nv: 3 }); b([s * .065, .014, .04], [.04, .014, .058], '#ffad2e', { parte: 3, lado: s, nu: 6, nv: 3 }); } }) },
  raton: { ala: [9, 9], cuello: [.14, .10], cadera: .06, esc: 1.5, sombra: .28, colores: ['#ffffff', '#ffd9c8', '#cfe6ff'], geo: () => arma((b) => {
    b([0, .135, -.03], [.115, .115, .175], '#b9bdc9', { nu: 12, nv: 8, rough: .35 }); b([0, .155, .145], [.082, .078, .10], '#c6cad6', { parte: 2, nu: 10, rough: .35 }); b([0, .140, .245], [.022, .020, .020], '#ff6f91', { parte: 2, nu: 6, nv: 4, rough: .3 }); for (let i = 0; i < 4; i++) b([sin(i * 1.1) * .035, .09 + i * .012, -.21 - i * .065], [.015, .015, .056], '#ff8fa8', { nu: 5, nv: 3 });
    b([0, .285, -.06], [.012, .05, .012], '#ffc83d', { parte: 5, nu: 5, nv: 3, rough: .25 }); for (const s of L2) { b([s * .045, .345, -.06], [.042, .036, .012], '#ffc83d', { parte: 5, nu: 8, nv: 5, rough: .25 }); b([s * .075, .235, .115], [.058, .058, .018], '#ff9db3', { parte: 2, nu: 9, nv: 6 }); b([s * .042, .185, .215], [.015, .018, .014], '#17161d', { parte: 2, nu: 6, nv: 4, rough: .15 }); b([s * .095, .045, .03], [.024, .045, .045], '#3b3d49', { parte: 3, lado: s, nu: 7, nv: 4, rough: .3 }); } }) },
  hormiga: { ala: [9, 9], cuello: [.12, .10], cadera: .10, esc: 1.0, sombra: .20, colores: ['#ffffff', '#ffd2b8'], geo: () => arma((b) => {
    b([0, .115, -.125], [.075, .070, .105], '#7a3220', { nu: 9, rough: .28 }); b([0, .105, .005], [.045, .042, .062], '#8f3d26', { nu: 8, nv: 5, rough: .28 }); b([0, .13, .11], [.066, .062, .066], '#8f3d26', { parte: 2, nu: 9, rough: .28 });
    for (const s of L2) { b([s * .038, .150, .160], [.015, .018, .012], '#17161d', { parte: 2, nu: 5, nv: 3, rough: .15 }); b([s * .035, .205, .155], [.007, .045, .007], '#5a2416', { parte: 2, nu: 4, nv: 3, rx: .5, rz: -s * .35 }); for (let i = 0; i < 3; i++) b([s * .085, .062, (i - 1) * .065], [.055, .009, .009], '#5a2416', { parte: 3, lado: i % 2 ? s : -s, nu: 4, nv: 3, rz: s * -.65, ry: s * (1 - i) * .4 }); }
    b([0, .265, .02], [.078, .070, .078], '#ffffff', { parte: 4, nu: 4, nv: 4, ry: PI / 4 }); }) },
  mariposa: { ala: [.012, .0], cuello: [0, 9], cadera: 9, esc: 1.15, colores: ['#ffffff'], geo: () => arma((b) => {
    b([0, 0, 0], [.014, .015, .085], '#1a1420', { nu: 6, nv: 5 }); b([0, .004, .088], [.017, .017, .017], '#1a1420', { nu: 6, nv: 4 });
    for (const s of L2) { b([s * .008, .03, .13], [.003, .003, .045], '#1a1420', { nu: 4, nv: 3, rx: -.5, ry: s * .3 }); b([s * .125, 0, .055], [.125, .006, .088], '#1a1420', { parte: 1, lado: s, ry: s * .5, nu: 12, nv: 8 }); b([s * .118, 0, .052], [.096, .016, .062], '#ff8a1c', { parte: 1, lado: s, ry: s * .5, nu: 10 }); b([s * .092, 0, -.062], [.088, .006, .072], '#1a1420', { parte: 1, lado: s, ry: -s * .45, nu: 10 }); b([s * .086, 0, -.056], [.064, .016, .050], '#ffab35', { parte: 1, lado: s, ry: -s * .45, nu: 9 }); } }) },
  neon: { ala: [.012, .0], cuello: [0, 9], cadera: 9, esc: 1.15, luz: true, colores: ['#38f0ff', '#ff5fc0', '#b8ff3a', '#a98bff'], geo: () => arma((b) => {
    b([0, 0, 0], [.014, .015, .085], '#241a4a', { nu: 6, nv: 5 }); for (const s of L2) { b([s * .125, 0, .055], [.125, .006, .088], '#ffffff', { parte: 1, lado: s, ry: s * .5, nu: 12, nv: 8 }); b([s * .118, 0, .052], [.090, .016, .056], '#33305e', { parte: 1, lado: s, ry: s * .5, nu: 10 }); b([s * .092, 0, -.062], [.088, .006, .072], '#ffffff', { parte: 1, lado: s, ry: -s * .45, nu: 10 }); b([s * .086, 0, -.056], [.058, .016, .044], '#33305e', { parte: 1, lado: s, ry: -s * .45, nu: 9 }); } }) },
  globo: { ala: [9, 9], cuello: [9, 9], cadera: -9, esc: 1, sombra: .34, colores: ['#ccff00', '#ff3f9a', '#21d6ff', '#f6f4ee', '#ffb02e', '#a06bff'], geo: () => arma((b) => { b([0, 2.35, 0], [.36, .43, .36], '#ffffff', { nu: 18, nv: 12, rough: .16 }); b([0, 1.905, 0], [.045, .04, .045], '#dddddd', { nu: 7, nv: 4 }); b([0, .95, 0], [.008, .97, .008], '#8d8a99', { nu: 4, nv: 2 }); }) },
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
let _tx = null; const sombraTx = () => { if (_tx) return _tx; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.5, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (_tx = new THREE.CanvasTexture(c)); };

/** n animalitos de la misma especie. pon(i, x, y, z, rumbo, {incl, ladeo, esc, ala, pico, paso, carga}) */
class Grupo {
  constructor(id, n, raiz) {
    const E = this.E = ESPECIES[id], g = E.geo(), m = E.luz ? vestir(new THREE.MeshBasicMaterial({}), { basico: true, rim: 0 }) : vestir(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .9 }), { rim: .5, barniz: id === 'globo' ? 1 : 0 }), prev = m.onBeforeCompile, k0 = m.customProgramCacheKey();
    this.n = n; this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a); const F = (v) => v.toFixed(4);
    m.onBeforeCompile = (s) => { prev(s); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aB; attribute vec4 iA; vec2 rotV(vec2 v, float a) { float s = sin(a), c = cos(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
      void mueve(inout vec3 p, inout vec3 n) {
        if (aB.x == 1.) { vec2 o = vec2(aB.y * ${F(E.ala[0])}, ${F(E.ala[1])}); p.xy = o + rotV(p.xy - o, aB.y * iA.x); n.xy = rotV(n.xy, aB.y * iA.x); }
        else if (aB.x == 2.) { vec2 o = vec2(${F(E.cuello[0])}, ${F(E.cuello[1])}); p.yz = o + rotV(p.yz - o, iA.y); n.yz = rotV(n.yz, iA.y); }
        else if (aB.x == 3.) { vec2 o = vec2(${F(E.cadera)}, 0.); p.yz = o + rotV(p.yz - o, aB.y * iA.z); }
        else if (aB.x == 4.) p = mix(vec3(0., .2, 0.), p, iA.w);
        else if (aB.x == 5.) { p.xz = vec2(0., -.06) + rotV(p.xz - vec2(0., -.06), iA.w); n.xz = rotV(n.xz, iA.w); } }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vec3 pp = position; mueve(pp, objectNormal); }').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 nn = normal; mueve(transformed, nn); }'); }; m.customProgramCacheKey = () => `${k0}:vivo:${id}`;
    this.malla = new THREE.InstancedMesh(g, m, n); this.malla.frustumCulled = false; this.malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.malla.castShadow = this.malla.receiveShadow = false; for (let i = 0; i < n; i++) this.malla.setColorAt(i, _c.set(E.colores[i % E.colores.length]).multiplyScalar(E.luz ? 1.9 : 1)); raiz.add(this.malla);
    if (E.sombra) { this.som = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: sombraTx(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), n); this.som.frustumCulled = false; this.som.renderOrder = 2; raiz.add(this.som); }
  }
  pon(i, x, y, z, rumbo, { incl = 0, ladeo = 0, esc = 1, ala = 0, pico = 0, paso = 0, carga = 0, piso = 0 } = {}) {
    const e = esc * this.E.esc; _e.set(incl, rumbo, ladeo); _q.setFromEuler(_e); this.malla.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q, _s.set(e, e, e))); this.a.setXYZW(i, ala, pico, paso, carga);
    if (this.som) { const k = esc * this.E.esc * this.E.sombra * clamp(1 - (y - piso) / 3.2, 0, 1); _q.identity(); this.som.setMatrixAt(i, _m.compose(_p.set(x, piso + .022, z), _q, _s.set(k, 1, k * .9))); }
  }
  listo() { this.malla.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; if (this.som) this.som.instanceMatrix.needsUpdate = true; }
}

// ── Quién vive en cada lugar: [especie, comportamiento, cuántos en alta] ──
const VIVE = { azotea: ['paloma', 'aves', 6], callejon: ['paloma', 'aves', 4], rodeo: ['gallina', 'corre', 4], fabrica: ['raton', 'corre', 3], cafe: ['hormiga', 'fila', 14], panteon: ['mariposa', 'revolotea', 12], estudio: ['neon', 'revolotea', 8], popup: ['globo', 'globos', 8], museo: ['raton', 'corre', 2] };
const RUTA = [[-12.4, 7.0], [-12.1, 3.6], [-11.4, -.6], [-10.75, -3.0]]; // del borde de la mesa a la azucarera

export class Vivos {
  constructor({ id, def, q, amb = {}, escena }) {
    this.raiz = new THREE.Group(); this.raiz.name = 'vivos'; this.def = def; this.id = id; this.t = R() * 50; this.L = []; const V = VIVE[id]; escena.add(this.raiz); if (!V) return;
    let n = Math.round(V[2] * (q.id === 'baja' ? .5 : q.id === 'media' ? .75 : 1)); if (V[1] === 'aves') { if (amb.lluvia) n = 0; else if (amb.noche) n = Math.ceil(n / 2); } if (!n) return; // con lluvia, las palomas se guardan
    this.g = new Grupo(V[0], n, this.raiz); this.que = V[1]; this[`_${this.que}0`](n); this[`_${this.que}`](0, null); this.g.listo();
  }
  dentro(x, z, r) { const D = this.def, w = D.w / 2 - r, d = D.d / 2 - r; if (abs(x) > w || abs(z) > d) return false; const c = D.corner || 0; if (c) { const dx = abs(x) - (D.w / 2 - c), dz = abs(z) - (D.d / 2 - c); if (dx > 0 && dz > 0 && hypot(dx, dz) > c - r) return false; } for (const o of (this.bultos ??= [...D.obstacles, ...D.voids])) if (abs(x - o.x) < o.w / 2 + r && abs(z - o.z) < o.d / 2 + r) return false; return true; }
  /** Qué tan lejos queda lo que asusta: jugadores, gorras en el aire, el balón, jefes. */
  miedo(x, z, S) { let m = 99, fx = 0, fz = 0; const v = (o, k) => { const d = hypot(o.x - x, o.z - z) / k; if (d < m) { m = d; fx = x - o.x; fz = z - o.z; } }; if (S) { for (const p of S.players || []) if (p.alive && !p.benched) v(p, 1); for (const c of S.caps || []) if (c.st !== 'ground') v(c, .8); if (S.ball) v(S.ball, 1.1); if (S.boss) v(S.boss, 1.8); for (const f of S.foes || []) v(f, 1); } this.fx = fx; this.fz = fz; return m; }
  lugar(S, lejos, cerca, { x = 0, z = 0, dx = 0, dz = 0, recto = false } = {}) { for (let i = 0; i < 30; i++) { let X, Z; if (cerca) { const a = dx || dz ? atan2(dz, dx) + ale(-1.1, 1.1) * (1 + i / 12) : R() * TAU, r = ale(.45, 1) * cerca; X = x + cos(a) * r; Z = z + sin(a) * r; } else { X = (R() - .5) * (this.def.w - 2); Z = (R() - .5) * (this.def.d - 2); } if (!this.dentro(X, Z, .55) || this.miedo(X, Z, S) < lejos) continue; if (recto) { let ok = true; for (let k = 1; k < 7 && ok; k++) ok = this.dentro(x + (X - x) * k / 7, z + (Z - z) * k / 7, .3); if (!ok) continue; } return [X, Z]; } return null; }

  // Palomas: picotean, dan pasitos y se van volando fuera de cuadro; regresan cuando hay calma.
  _aves0(n) { for (let i = 0; i < n; i++) { const p = this.lugar(null, 0) || [0, 0]; this.L.push({ m: 'piso', x: p[0], y: 0, z: p[1], r: R() * TAU, R: 0, t: 0, pasa: ale(.3, 2), pico: 0, f: R() * 9, esc: ale(.88, 1.08) }); } }
  _aves(dt, S) {
    this.L.forEach((b, i) => {
      b.t += dt; b.pasa -= dt; let ala = -1.42, incl = 0, pico = 0, paso = 0, esc = b.esc;
      if (b.m === 'piso') {
        if (S && (this.miedo(b.x, b.z, S) < 2.1 || b.susto > 0 && b.t > b.susto)) { const h = hypot(this.fx, this.fz) || 1; b.m = 'vuela'; b.t = 0; b.susto = 0; b.vx = (this.fx / h + ale(-.4, .4)) * ale(3.4, 4.6); b.vz = (this.fz / h * .6 - .7) * ale(2.6, 3.6); this.pluma?.(b.x, .35, b.z); }
        if (b.pasa < 0) { if (b.anda) { b.anda = null; b.pasa = ale(.7, 2.6); b.pico = R() < .7 ? 1 : 0; } else { b.anda = this.lugar(S, 2.4, .9, b); b.pasa = b.anda ? hypot(b.anda[0] - b.x, b.anda[1] - b.z) / .75 : .5; b.pico = 0; if (b.anda) b.R = atan2(b.anda[0] - b.x, b.anda[1] - b.z); } }
        if (b.anda) { b.x += sin(b.r) * .75 * dt; b.z += cos(b.r) * .75 * dt; paso = sin(b.t * 15) * .6; pico = sin(b.t * 15) * .16; } else pico = b.pico * max(0, sin(b.t * 6.5 + b.f)) * 1.25 - .04; b.r = gira(b.r, b.R, 9, dt); b.y = 0;
      } else if (b.m === 'vuela') { const k = min(1, b.t / .35); b.x += b.vx * dt * (1 + b.t); b.z += b.vz * dt * (1 + b.t); b.y += (1.6 + 3.4 * k) * dt; b.r = gira(b.r, atan2(b.vx, b.vz), 7, dt); ala = .25 + sin(b.t * 27 + b.f) * .95; incl = -.45; if (b.y > 8 || b.t > 2.6) { b.m = 'fuera'; b.t = 0; b.pasa = ale(6, 13); } }
      else if (b.m === 'fuera') { esc = 0; if (b.pasa < 0) { const p = this.lugar(S, 4.6); if (p) { b.m = 'baja'; b.t = 0; b.X = p[0]; b.Z = p[1]; b.ox = p[0] + ale(5, 8) * (R() < .5 ? -1 : 1); b.oz = p[1] - ale(3, 5); b.pasa = 9; } else b.pasa = 1.5; } }
      else { const k = min(1, b.t / 1.7), q = 1 - (1 - k) * (1 - k); b.x = b.ox + (b.X - b.ox) * q; b.z = b.oz + (b.Z - b.oz) * q; b.y = 7.5 * (1 - k) ** 1.6; b.r = gira(b.r, atan2(b.X - b.ox, b.Z - b.oz), 8, dt); ala = .35 + sin(b.t * (14 + 14 * k) + b.f) * (.35 + .5 * k); incl = -.15 - .45 * k * (1 - k) * 2; if (k >= 1) { b.m = 'piso'; b.t = 0; b.y = 0; b.R = b.r; b.pasa = ale(.5, 1.6); b.pico = 0; } else if (this.miedo(b.X, b.Z, S) < 2) { b.m = 'vuela'; b.t = .2; b.vx = (b.X - b.ox) * .7; b.vz = -3; } }
      this.g.pon(i, b.x, b.y, b.z, b.r, { incl, esc, ala, pico, paso });
    });
  }
  _corre0(n) { this.L = []; this.pasoV = this.id === 'rodeo' ? 3.9 : 4.6; this._aves0(n); }
  // Gallinas y ratones: andan en lo suyo y, si te acercas, pelan gallo.
  _corre(dt, S) {
    const gal = this.id === 'rodeo'; this.L.forEach((b, i) => {
      b.t += dt; b.pasa -= dt; let ala = -1.30, pico = 0, paso = 0, y = 0, incl = 0; const m = S ? this.miedo(b.x, b.z, S) : 99;
      if ((m < 2.2 || b.susto > 0 && b.t > b.susto) && !(b.huye && b.pasa > 0)) { b.susto = 0; const p = this.lugar(S, 2.6, 5.5, { x: b.x, z: b.z, dx: this.fx, dz: this.fz, recto: true }) || this.lugar(null, 0, 3, b); if (p) { if (!b.huye && gal) this.pluma?.(b.x, .4, b.z); b.anda = p; b.huye = true; b.pasa = hypot(p[0] - b.x, p[1] - b.z) / this.pasoV; } }
      if (b.pasa < 0) { b.huye = false; if (b.anda) { b.anda = null; b.pasa = ale(.8, 2.8); b.pico = R() < .75 ? 1 : 0; } else { b.anda = this.lugar(S, 2.6, gal ? 1.3 : 2.6, { x: b.x, z: b.z, recto: true }); b.pasa = b.anda ? hypot(b.anda[0] - b.x, b.anda[1] - b.z) / (gal ? .8 : 2.2) : .5; } }
      if (b.anda) { const v = b.huye ? this.pasoV : gal ? .8 : 2.2, d = hypot(b.anda[0] - b.x, b.anda[1] - b.z); b.R = atan2(b.anda[0] - b.x, b.anda[1] - b.z); if (d > .06) { const s = min(v * dt, d) / d; b.x += (b.anda[0] - b.x) * s; b.z += (b.anda[1] - b.z) * s; } b.f += dt * (b.huye ? 30 : 13); paso = sin(b.f) * (b.huye ? 1.0 : .6); y = abs(sin(b.f)) * (b.huye ? (gal ? .14 : .05) : .015); pico = gal ? sin(b.f) * (b.huye ? .12 : .22) : 0; if (b.huye) { ala = gal ? -.1 + sin(b.f * 1.3) * .75 : ala; incl = gal ? .16 : 0; } } else pico = b.pico * max(0, sin(b.t * (gal ? 7 : 9) + b.f)) * (gal ? 1.25 : .3);
      b.r = gira(b.r, b.R, b.huye ? 16 : 8, dt); this.g.pon(i, b.x, y, b.z, b.r, { esc: b.esc, ala, pico, paso, incl, carga: b.t * (b.huye ? 14 : b.anda ? 6 : 1.2) });
    });
  }
  // Hormigas: van a la azucarera sin nada y regresan con su terrón.
  _fila0(n) { let L = 0; this.seg = RUTA.slice(1).map((p, i) => { const a = RUTA[i], l = hypot(p[0] - a[0], p[1] - a[1]), s = { a, b: p, l, d: L }; L += l; return s; }); this.largo = L; for (let i = 0; i < n; i++) this.L.push({ s: i / n * L * 2 + ale(-.12, .12), ox: 0, oz: 0, r: 0, v: 1, f: R() * 9, esc: ale(.9, 1.15) }); }
  _fila(dt, S) {
    this.L.forEach((b, i) => {
      b.panico = max(0, (b.panico || 0) - dt); b.s = (b.s + dt * .62 * b.v) % (this.largo * 2); const vuelve = b.s > this.largo, s = vuelve ? this.largo * 2 - b.s : b.s, q = this.seg.find((k) => s <= k.d + k.l) || this.seg[this.seg.length - 1], k = (s - q.d) / q.l, ux = (q.b[0] - q.a[0]) / q.l, uz = (q.b[1] - q.a[1]) / q.l, l = vuelve ? -.17 : .17; const x0 = q.a[0] + ux * k * q.l - uz * l + sin(s * 2.1) * .07, z0 = q.a[1] + uz * k * q.l + ux * l;
      const m = S ? this.miedo(x0 + b.ox, z0 + b.oz, S) : 9, e = m < 1.25 ? (1.25 - m) * 1.5 : 0, h = hypot(this.fx, this.fz) || 1; b.ox = damp(b.ox, e ? this.fx / h * e : 0, e ? 9 : 2, dt); b.oz = damp(b.oz, e ? this.fz / h * e : 0, e ? 9 : 2, dt); b.v = damp(b.v, e || b.panico ? 2.6 : 1, 5, dt); b.f += dt * 17 * b.v; const d = vuelve ? -1 : 1; b.r = gira(b.r, atan2(ux * d, uz * d) + (b.panico ? sin(b.f * .4) * .9 : 0), 8, dt); const lim = this.def.w / 2 - .2;
      this.g.pon(i, clamp(x0 + b.ox, -lim, lim), 0, z0 + b.oz, b.r, { esc: b.esc, paso: sin(b.f) * .5, pico: sin(b.f * .5) * .08, carga: vuelve ? 1 : 0 });
    });
  }
  // Mariposas: flotan por los costados y, si alguien se queda quieto, se le paran en la gorra.
  _revolotea0(n) { const D = this.def; for (let i = 0; i < n; i++) { const l = i % 2 ? 1 : -1, k = (i + .5) / n, H = i % 3 ? [l * ale(D.w * .30, D.w * .47), ale(1.3, 2.6), (k - .5) * D.d * .9] : [ale(-.4, .4) * D.w, ale(1.5, 2.7), -D.d / 2 + ale(-.4, 1.2)]; this.L.push({ H, x: H[0], y: H[1], z: H[2], r: 0, f: R() * 20, v: ale(.7, 1.2), esc: ale(.9, 1.35), busca: ale(3, 9) }); } this.quieto = new Map(); }
  _revolotea(dt, S) {
    if (S) for (const p of S.players || []) { const v = hypot(p.vx || 0, p.vz || 0); this.quieto.set(p.i, p.alive && !p.benched && v < .35 && !p.charging && !(p.stun > 0) ? (this.quieto.get(p.i) || 0) + dt : 0); }
    this.L.forEach((b, i) => {
      const t = this.t * b.v + b.f; let X = b.H[0] + sin(t * .61) * 1.5 + sin(t * 1.7) * .35, Y = b.H[1] + sin(t * 1.13) * .45 + sin(t * 4.1) * .08, Z = b.H[2] + cos(t * .47) * 1.5, k = 1.6, pos = false; b.busca -= dt;
      if (b.en != null) { const p = S?.players?.[b.en]; if (!p || !(this.quieto.get(p.i) > 0)) { b.en = null; b.busca = ale(5, 11); b.y += .1; } else { X = p.x; Z = p.z - .02; Y = 2.44; pos = hypot(b.x - X, b.z - Z) < .16 && abs(b.y - Y) < .14; k = 3.2; } }
      else if (b.busca < 0) { b.busca = 1.2; const p = (S?.players || []).find((q) => (this.quieto.get(q.i) || 0) > 1.8 && !this.L.some((o) => o.en === S.players.indexOf(q)) && hypot(q.x - b.x, q.z - b.z) < 9); if (p) b.en = S.players.indexOf(p); }
      if (b.ex) { X += b.ex[0]; Y += 1.1; Z += b.ex[1]; b.ex[2] -= dt; k = 3; if (b.ex[2] < 0) b.ex = null; }
      const x = b.x, z = b.z; b.x = damp(b.x, X, k, dt); b.y = damp(b.y, Y, k, dt); b.z = damp(b.z, Z, k, dt); if (hypot(b.x - x, b.z - z) > .002) b.r = gira(b.r, atan2(b.x - x, b.z - z), 5, dt);
      this.g.pon(i, b.x, b.y, b.z, b.r, { esc: b.esc * 1.35, ala: pos ? .65 + sin(this.t * 3 + b.f) * .55 : .32 + sin(this.t * 21 * b.v + b.f) * .95, incl: pos ? 0 : -.18 });
    });
  }
  // Globos: amarrados por racimos; se mecen solos y los empujan los golpes.
  _globos0(n) { const D = this.def, P = [[-D.w / 2 + .1, -D.d / 2 - .1], [D.w / 2 - .1, -D.d / 2 - .1], [-3.75, -D.d / 2 - .35], [3.75, -D.d / 2 - .35]]; for (let i = 0; i < n; i++) { const p = P[i % 4], a = i * 2.4; this.L.push({ x: p[0] + cos(a) * .10, z: p[1] + sin(a) * .06, ix: cos(a) * .15, iz: sin(a) * .10, a: 0, b: 0, va: 0, vb: 0, f: i * 1.7, esc: .82 + (i % 3) * .09 }); } }
  _globos(dt) { this.L.forEach((b, i) => { const oa = b.iz + sin(this.t * .8 + b.f) * .05, ob = -b.ix + cos(this.t * .63 + b.f) * .05; b.va += ((oa - b.a) * 15 - b.va * 1.7) * dt; b.vb += ((ob - b.b) * 15 - b.vb * 1.7) * dt; b.a += b.va * dt; b.b += b.vb * dt; this.g.pon(i, b.x, sin(this.t * 1.1 + b.f) * .03, b.z, 0, { incl: b.a, ladeo: b.b, esc: b.esc }); }); }

  evento(e) {
    const f = { ko: 5.5, bossKo: 12, foeKo: 3.5, hotBoom: 7, gore: 7, press: 4, hit: 2.8, clank: 3, wall: 2.2, goal: 14, dropLand: 5 }[e.e]; if (!f || e.x == null) return;
    for (const b of this.L) { const X = b.x ?? 0, Z = b.z ?? 0, d = hypot(X - e.x, Z - e.z), k = 1 - d / f; if (this.que === 'globos') { const q = max(0, 1 - d / (f * 2.2)) * 1.6; if (q) { b.va += (Z - e.z) / (d || 1) * q; b.vb -= (X - e.x) / (d || 1) * q; } } else if (k > 0) { if (this.que === 'fila') { b.panico = 1.6; } else if (this.que === 'revolotea') { b.en = null; b.ex = [(X - e.x) / (d || 1) * 1.8, (Z - e.z) / (d || 1) * 1.8, 1.3]; } else if (!(b.susto > 0)) { b.susto = b.t + .02 + d * .05; } } }
    if (this.que === 'fila' && f > 3) for (const b of this.L) if (!b.panico && R() < .4) b.panico = .8;
  }
  update(dt, S, evs, fx) {
    if (!this.g) return; this.t += dt; this.pluma = fx ? (x, y, z) => { for (let i = 0; i < 3; i++) fx.part.pon({ tipo: 0, x: x + (R() - .5) * .3, y, z: z + (R() - .5) * .3, vx: (R() - .5) * 1.6, vy: 1.1 + R() * .8, vz: (R() - .5) * 1.6, s0: .075, s1: .05, vida: 1 + R() * .6, color: '#ffffff', al: .9, rot: R() * 6, vr: (R() - .5) * 6, fr: 2.6 }); } : null;
    for (const e of evs || []) this.evento(e); this[`_${this.que}`](dt, S); this.g.listo();
  }
  dispose() { this.raiz.removeFromParent(); this.raiz.traverse((o) => { if (o.isInstancedMesh) { o.geometry.dispose(); o.material.dispose(); o.dispose(); } }); }
}
