// ─────────────────────────────────────────────────────────────
// EFECTOS: tinta con volumen, manchas en el piso, humo, chispas, ondas,
// confeti y letreros («¡ZAZ!»). Todo instanciado: ~5 llamadas de dibujo.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { vestir } from './materiales.js';
import { openPack } from './modelos.js';
import oH from '../../recursos/modelos/objetos.json';
import oB from '../../recursos/modelos/objetos.bin';
export const PACK_OBJ = openPack(oH, oB);
const R = Math.random, TAU = Math.PI * 2, _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const COLS = new Map(); const col = (c) => { if (c?.isColor) return c; if (!COLS.has(c)) COLS.set(c, new THREE.Color(c)); return COLS.get(c); };

// ── Manchas de tinta (calcas brillosas) ──────────────────────
let _splat = null;
function atlasManchas() {
  if (_splat) return _splat; const S = 256, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const x = c.getContext('2d'); let s = 91; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let k = 0; k < 8; k++) { x.save(); x.translate((k % 4 + .5) * S, (Math.floor(k / 4) + .5) * S); x.fillStyle = '#fff'; x.beginPath(); const n = 11 + (k % 3) * 2, a0 = r() * TAU, q = []; for (let i = 0; i < n; i++) q.push([i / n * TAU + a0 + (r() - .5) * .22, S * (.20 + r() * .07), S * (.27 + r() * r() * .19)]); q.forEach(([a, i, o], j) => { const [b] = q[(j + 1) % n], bb = j === n - 1 ? b + TAU : b, w = .11 + r() * .05; const P = (an, d) => [Math.cos(an) * d, Math.sin(an) * d]; if (!j) x.moveTo(...P(a - w, i)); x.quadraticCurveTo(...P(a - w * .45, i * 1.12), ...P(a - w * .55, o)); x.quadraticCurveTo(...P(a, o * 1.16), ...P(a + w * .55, o)); x.quadraticCurveTo(...P(a + w * .45, i * 1.12), ...P(a + w, i)); x.quadraticCurveTo(...P((a + bb) / 2, i * .86), ...P(bb - w, q[(j + 1) % n][1])); }); x.fill(); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = S * (.33 + r() * .13), z = S * (.008 + r() * .022); x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d, z, 0, 7); x.fill(); } x.restore(); }
  _splat = new THREE.CanvasTexture(c); _splat.flipY = false; _splat.anisotropy = 4; _relieve = relieve(c); return _splat;
}
let _relieve = null;
/** El bulto de cada mancha, horneado una vez: orilla redonda + lomo suave. RG = pendiente en x y z, B = grueso. */
function relieve(c) {
  const W = c.width / 2, H = c.height / 2, N = W / 4, p = document.createElement('canvas'); p.width = W; p.height = H; const x = p.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, W, H); const im = x.getImageData(0, 0, W, H), cob = new Float32Array(W * H); for (let i = 0; i < cob.length; i++) cob[i] = im.data[i * 4 + 3] / 255;
  const pasa = (a, r, dx, dy) => { const b = new Float32Array(a.length), L = 2 * r + 1; for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { let s = 0; const cx = Math.floor(X / N), cy = Math.floor(y / N); for (let k = -r; k <= r; k++) { const u = X + dx * k, v = y + dy * k; if (u >= cx * N && u < (cx + 1) * N && v >= cy * N && v < (cy + 1) * N) s += a[v * W + u]; } b[y * W + X] = s / L; } return b; }, borra = (a, r) => { for (let k = 0; k < 2; k++) a = pasa(pasa(a, r, 1, 0), r, 0, 1); return a; };
  const f = borra(cob, 2), g = borra(cob, 7), h = f.map((v, i) => v * .45 + v * g[i] * .75), en = (X, y) => h[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, X))], d = im.data;
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const i = (y * W + X) * 4, gx = (en(X + 1, y) - en(X - 1, y)) * 3.2, gy = (en(X, y + 1) - en(X, y - 1)) * 3.2; d[i] = 127.5 - Math.max(-1, Math.min(1, gx)) * 127; d[i + 1] = 127.5 + Math.max(-1, Math.min(1, gy)) * 127; d[i + 2] = Math.min(1, h[y * W + X]) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), W, H); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export class Manchas {
  constructor(max = 110) {
    this.max = max; const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.uvo = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('iuv', this.uvo);
    const m = vestir(new THREE.MeshStandardMaterial({ map: atlasManchas(), roughness: .16, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMapIntensity: 1.1 }), { tinte: false, rim: 0 }), prev = m.onBeforeCompile;
    m.onBeforeCompile = (s) => { prev(s); s.uniforms.rel = { value: _relieve }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iuv; varying float vA; varying vec2 vS; varying vec4 vEj;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvS = (iuv.xy + uv) * vec2(.25, .5); vA = iuv.z; vEj = vec4(normalize(instanceMatrix[0].xz + vec2(1e-6, 0.)), normalize(instanceMatrix[2].xz + vec2(0., 1e-6)));'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA; varying vec2 vS; varying vec4 vEj; uniform sampler2D rel;').replace('#include <map_fragment>', 'float cob = texture2D(map, vS).a; float al = smoothstep(.35, .65, cob); if (al * vA < .01) discard; diffuseColor.a *= al * vA;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 rl = texture2D(rel, vS).rgb; vec2 pe = rl.rg * 2. - 1.; pe = pe.x * vEj.xy + pe.y * vEj.zw; normal = normalize(normal + (viewMatrix * vec4(pe.x, 0., pe.y, 0.)).xyz * 1.15); float cara = dot(pe, vec2(-.5, -.866)); diffuseColor.rgb *= mix(.62, 1.06, smoothstep(.12, .62, rl.b)) * (1. - .22 * smoothstep(.12, .7, -cara)); totalEmissiveRadiance += (diffuseColor.rgb * .35 + .3) * smoothstep(.24, .42, cara) * smoothstep(.26, .46, rl.b); }'); }; m.customProgramCacheKey = () => 'manchas';
    this.malla = new THREE.InstancedMesh(g, m, max); this.malla.frustumCulled = false; this.malla.receiveShadow = true; this.malla.renderOrder = 2; this.malla.count = max; this.malla.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.d = Array.from({ length: max }, () => null); this.i = 0; for (let i = 0; i < max; i++) this._esc(i, null);
  }
  _esc(i, o) { if (!o) { _m.makeScale(0, 0, 0); this.malla.setMatrixAt(i, _m); this.uvo.setZ(i, 0); } else { _m.compose(_p.set(o.x, .012 + (i % 16) * .0006, o.z), _q.setFromEuler(_e.set(0, o.a, 0)), _s.set(o.r * 2.6 * o.k * o.est, 1, o.r * 2.6 * o.k / o.est)); this.malla.setMatrixAt(i, _m); this.uvo.setXYZ(i, o.f % 4, Math.floor(o.f / 4), o.al); this.malla.setColorAt(i, o.c); } this.sucio = true; }
  pon(x, z, r, c, { vida = 14, id = null, crece = .16, al = .96, est = 1, ang = null } = {}) { if (id == null && this.piso && !this.piso(x, z)) return; let i = -1; for (let k = 0; k < this.max; k++) { const j = (this.i + k) % this.max; if (!this.d[j]) { i = j; break; } } if (i < 0) for (let k = 0; k < this.max; k++) { const j = (this.i + k) % this.max; if (this.d[j].id == null) { i = j; break; } } if (i < 0) return; this.i = (i + 1) % this.max; this.d[i] = { x, z, r, c: new THREE.Color().copy(col(c)), a: ang ?? R() * TAU, est, f: R() * 8 | 0, t: 0, vida, id, crece, k: .2, al: 0, A: al, fin: 0 }; }
  mueve(id, x, z, r) { const o = this.d.find((q) => q && q.id === id); if (!o) return false; o.x = x; o.z = z; o.r = r; return true; }
  quita(id) { for (const o of this.d) if (o && o.id === id) { o.id = null; o.vida = o.t + .6; } }
  limpia() { this.d.forEach((o, i) => { if (o) { this.d[i] = null; this._esc(i, null); } }); }
  /** Desaparecen los huecos del piso: no se manchan. */
  update(dt) { for (let i = 0; i < this.max; i++) { const o = this.d[i]; if (!o) continue; o.t += dt; const g = Math.min(1, o.t / o.crece), e = 1 + 1.9 * (g - 1) ** 3 + .9 * (g - 1) ** 2; o.k = Math.max(.05, e); const q = o.id != null ? 1 : Math.min(1, Math.max(0, (o.vida - o.t) / Math.min(3, o.vida * .4))); o.al = o.A * q; if (o.id == null && o.t >= o.vida) { this.d[i] = null; this._esc(i, null); } else if (o.t < o.crece + .1 || q < 1 || o.id != null) this._esc(i, o); } if (this.sucio) { this.malla.instanceMatrix.needsUpdate = true; this.uvo.needsUpdate = true; this.malla.instanceColor.needsUpdate = true; this.sucio = false; } }
}

// ── Gotas con volumen ────────────────────────────────────────
class Gotas {
  constructor(max, manchas) { this.max = max; this.man = manchas; const g = PACK_OBJ.geometry('gota'); this.malla = new THREE.InstancedMesh(g, vestir(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 1.2 }), { rim: .8 }), max); this.malla.frustumCulled = false; this.malla.castShadow = true; this.malla.count = 0; this.malla.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.v = []; this.piso = null; }
  suelta(x, y, z, vx, vy, vz, r, c, mancha = 0) { if (this.v.length >= this.max) this.v.shift(); this.v.push({ x, y, z, vx, vy, vz, r, c: col(c), mancha, t: 0 }); }
  update(dt, cam) {
    let n = 0; const V = this.v, C = cam?.isPerspectiveCamera ? cam.position : null; for (let i = V.length - 1; i >= 0; i--) { const o = V[i]; o.t += dt; o.vy -= 21 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const k = this.piso ? this.piso(o.x, o.z) : true; if (k && o.y < .04 && o.vy < 0) { if (o.mancha > 0) this.man.pon(o.x, o.z, o.r * (2.2 + R() * 1.6) * o.mancha, o.c, { vida: 7 + R() * 5 }); V.splice(i, 1); } else if (o.y < -4 || o.t > 3) V.splice(i, 1); }
    for (const o of V) { const sp = Math.hypot(o.vx, o.vy, o.vz), st = 1 + Math.min(1.1, sp * .07), r = o.r * 10 * (C ? Math.min(1, Math.max(.02, (Math.hypot(o.x - C.x, o.y - C.y, o.z - C.z) - 1.2) / 2)) : 1); /* pegada al lente tapaba media pantalla: ahí se hace chiquita */ _p.set(o.vx, o.vy, o.vz).normalize(); _q.setFromUnitVectors(_s.set(0, 1, 0), _p); _m.compose(_p.set(o.x, o.y, o.z), _q, _s.set(r / Math.sqrt(st), r * st, r / Math.sqrt(st))); this.malla.setMatrixAt(n, _m); this.malla.setColorAt(n, o.c); n++; }
    this.malla.count = n; if (n) { this.malla.instanceMatrix.needsUpdate = true; this.malla.instanceColor.needsUpdate = true; }
  }
}

// ── Partículas planas: 0 humo · 1 aro · 2 chispa(raya) · 3 estrella · 4 confeti · 5 brillo · 6 corazón/letra
let _atl = null;
function atlasP() {
  if (_atl) return _atl; const S = 128, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const x = c.getContext('2d'), en = (k, f) => { x.save(); x.beginPath(); x.rect((k % 4) * S, Math.floor(k / 4) * S, S, S); x.clip(); x.translate((k % 4 + .5) * S, (Math.floor(k / 4) + .5) * S); f(); x.restore(); };
  en(0, () => { for (const [a, b, r] of [[0, 4, 34], [-22, 6, 24], [22, 8, 25], [-10, -16, 26], [14, -14, 24]]) { const g = x.createRadialGradient(a, b, r * .55, a, b, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } });
  en(1, () => { const g = x.createRadialGradient(0, 0, S * .30, 0, 0, S * .48); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.62, 'rgba(255,255,255,.35)'); g.addColorStop(.84, 'rgba(255,255,255,1)'); g.addColorStop(.92, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, S * .49, 0, 7); x.fill(); });
  en(2, () => { const g = x.createLinearGradient(-S * .48, 0, S * .48, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.75, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.beginPath(); x.moveTo(-S * .48, 0); x.quadraticCurveTo(S * .2, -S * .13, S * .46, 0); x.quadraticCurveTo(S * .2, S * .13, -S * .48, 0); x.fill(); });
  en(3, () => { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = S * (i % 2 ? .2 : .45); x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 8; x.strokeStyle = '#fff'; x.fill(); x.stroke(); });
  en(4, () => { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-S * .3, -S * .18, S * .6, S * .36, 8); x.fill(); });
  en(5, () => { const g = x.createRadialGradient(0, 0, 0, 0, 0, S * .48); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.2, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-S / 2, -S / 2, S, S); });
  en(6, () => { x.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(-5, 0); x.quadraticCurveTo(0, -S * .1, 0, -S * .48); x.quadraticCurveTo(0, -S * .1, 5, 0); x.fill(); } x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill(); });
  en(7, () => { x.strokeStyle = '#fff'; x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU * 2, r = S * .05 + i * S * .0095; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); });
  _atl = new THREE.CanvasTexture(c); _atl.flipY = false; return _atl;
}
export class Particulas {
  /** `atlas`: hoja de 4 columnas × `filas` (la de fábrica es atlasP). */
  constructor(max, { atlas = atlasP(), filas = 2 } = {}) {
    this.max = max; this.propio = filas !== 2; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); for (const k of ['a', 'b', 'c']) { this[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + k, this[k]); }
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, /* confeti y pétalos se voltean: de espaldas también se ven */ uniforms: { t: { value: atlas }, luz: { value: 1 }, cel: { value: 1 / filas } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 ia, ib, ic; uniform float cel; varying vec2 u; varying vec4 vc; varying float ad;
        void main(){ float tipo = floor(ib.y + .5); float ori = floor(ib.z / 10. + .01); ad = ib.z - ori * 10.; vec2 p = position.xy; float c = cos(ib.x), s = sin(ib.x); u = (vec2(mod(tipo, 4.), floor(tipo / 4.)) + p + .5) * vec2(.25, cel); vc = ic; p.x *= ib.w; p = mat2(c, s, -s, c) * p * ia.w; vec4 mv;
          if (ori > .5) mv = modelViewMatrix * vec4(ia.xyz + vec3(p.x, 0., p.y), 1.); else { mv = modelViewMatrix * vec4(ia.xyz, 1.); mv.xy += p; } gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D t; uniform float luz; varying vec2 u; varying vec4 vc; varying float ad; void main(){ float a = texture2D(t, u).a * vc.a; if (a < .004) discard; gl_FragColor = vec4(vc.rgb * luz, a);\n#include <tonemapping_fragment>\n #include <colorspace_fragment>\n gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - ad)); }` });
    this.malla = new THREE.Mesh(g, this.mat); this.malla.frustumCulled = false; this.malla.renderOrder = 8; this.g = g; g.instanceCount = 0; this.v = [];
  }
  /** o: tipo,x,y,z,vx,vy,vz,s0,s1,vida,color,al,ad(0..1 aditivo),rot,vr,g(gravedad),fr(freno),piso,estira,sigue(orienta a su velocidad) */
  pon(o) { if (this.v.length >= this.max) this.v.shift(); this.v.push({ y: .5, vx: 0, vy: 0, vz: 0, s0: .3, s1: .3, vida: .5, al: 1, ad: 0, rot: 0, vr: 0, g: 0, fr: 0, piso: 0, estira: 1, t: 0, ...o, c: col(o.color || '#fff') }); }
  update(dt, cam) {
    const V = this.v; let n = 0; for (let i = V.length - 1; i >= 0; i--) { const o = V[i]; o.t += dt; if (o.t >= o.vida) V.splice(i, 1); }
    for (const o of V) { if (o.t < 0) continue; const f = Math.exp(-o.fr * dt); o.vx *= f; o.vz *= f; o.vy = o.vy * f - (o.g - (o.sube || 0)) * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.g && o.y < .06) { o.y = .06; o.vy *= -.35; o.vx *= .6; o.vz *= .6; } o.rot += o.vr * dt; const k = o.t / o.vida, e = 1 - (1 - k) * (1 - k), s = o.s0 + (o.s1 - o.s0) * e; let al = o.al * (k < .12 && o.entra ? k / .12 : 1) * (k > .55 ? 1 - (k - .55) / .45 : 1), es = o.estira, ro = o.rot; if (o.sigue) { _p.set(o.vx, o.vy, o.vz).transformDirection(cam.matrixWorldInverse); ro = Math.atan2(_p.y, _p.x); } if (o.voltea || o.tipo === 4 && !this.propio) { es = Math.cos(o.t * 9 + o.rot * 3); es = Math.sign(es || 1) * Math.max(.2, Math.abs(es)); /* de canto se ve delgadito, no desaparece */ }
      this.a.setXYZW(n, o.x, o.y, o.z, s); this.b.setXYZW(n, ro, o.tipo, (o.piso ? 10 : 0) + o.ad, es); const q = o.brillo || 1; this.c.setXYZW(n, o.c.r * q, o.c.g * q, o.c.b * q, al); n++; }
    this.g.instanceCount = n; if (n) for (const k of ['a', 'b', 'c']) { this[k].needsUpdate = true; }
  }
}

// ── Letreros que saltan ──────────────────────────────────────
const letras = new Map(), VL = new THREE.Vector3();
function letrero(txt, c, borde) {
  const k = txt + c + borde; if (letras.has(k)) { const q = letras.get(k); letras.delete(k); letras.set(k, q); return q; } const H = 150, x0 = document.createElement('canvas').getContext('2d'), F = `italic 900 ${H * .78}px "Barlow Condensed", Impact, sans-serif`; x0.font = F; const w = x0.measureText(txt).width + 70, cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = H; const x = cv.getContext('2d'); x.font = F; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 30; x.strokeStyle = borde; x.strokeText(txt, w / 2, H / 2 + 4); x.fillStyle = c; x.fillText(txt, w / 2, H / 2 + 4);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const o = { t, w: w / H }; letras.set(k, o); /* los más viejos se tiran; el que siga en pantalla se vuelve a subir solo */ if (letras.size > 40) { const [v, q] = letras.entries().next().value; q.t.dispose(); letras.delete(v); } return o;
}
class Letreros {
  constructor(grupo) { this.g = grupo; this.v = []; this.ya = []; this.cajas = []; this.topeT = 0; this.placaT = 0; }
  pon(txt, x, y, z, { color = '#fff', borde = '#0b0b0d', tam = .8, vida = .95 } = {}) { const L = letrero(txt, color, borde), ya = this.v.find((q) => q.txt === txt + color && q.vida - q.t > .1 && Math.hypot(q.x - x, q.z - z) < Math.max(2.2, tam * L.w * .8)); if (ya) { if (ya.t > .2) ya.t = .06; return; } /* el mismo grito en el mismo lugar rebota: no se apila */ const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, rotation: (R() - .5) * .22 })); s.renderOrder = 20; const o = { s, t: 0, vida, tam, w: L.w, x, y, z, txt: txt + color }; s.position.set(x, y, z); this.g.add(s); this.v.push(o); }
  /** A qué altura se ve (−1 abajo … 1 arriba): ni debajo del marcador, del aviso de arriba o de la lista de golpes (`cajas`), ni detrás de la placa de quien ganó. */
  _alto(x, y, l, h) { y = Math.min(y, (this.topeT > 0 ? this.tope : .78) - h); for (const c of this.cajas) if (x + l > c.x0 && x - l < c.x1) y = Math.min(y, c.y - h); const k = this.placa; return this.placaT > 0 && Math.abs(x) < k.l + l && y - h < k.y1 && y + h > k.y0 ? k.y1 + h : y; }
  /** Hay un aviso arriba: mientras dure, ningún letrero sube más allá de `y` (−1 abajo … 1 arriba). */
  bajo(y, s) { this.tope = Math.min(.78, y - .03); this.topeT = s; this.placaT = 0; }
  /** Salió la placa grande (quién ganó, ¡tiempo!…): lo que flote detrás brinca arriba de ella. y0, y1: de dónde a dónde; l: medio ancho. */
  sobre(y0, y1, l, s) { this.placa = { y0: y0 - .02, y1: y1 + .02, l }; this.placaT = s; this.topeT = 0; }
  /** ¿Algún letrero cae sobre esta caja de la pantalla? Centro y medios lados, de −1 a 1. */
  tapa(x, y, l, h) { return this.ya.some((b) => Math.abs(x - b.x) < (l + b.l) * .92 && Math.abs(y - b.y) < (h + b.h) * .72); }
  /** Se acabó la ronda: lo que siga flotando se despide pronto para no tapar a quien ganó. */
  despide(s = .4) { for (const o of this.v) o.vida = Math.min(o.vida, o.t + s); }
  /** Que el letrero quepa: si su lugar está en pantalla, se recorre (o se encoge) para no salir mocho cuando la cámara se acerca. Y dos casi juntos no se enciman: el más nuevo se pone arriba o abajo del que ya estaba (`ya`: los acomodados en este cuadro). */
  _cabe(o, cam, dt, ya) {
    const s = o.s, p = VL.copy(s.position).applyMatrix4(cam.matrixWorldInverse), m = -p.z * Math.tan(cam.fov * Math.PI / 360) * cam.aspect; let l = s.scale.x / 2; if (p.z > -.1 || Math.abs(p.x) > m + l * .5) return;
    const M = m / cam.aspect, T = Math.min(m * 1.2 / o.w, this.placaT > 0 ? (this.placa.y1 - this.placa.y0) * .36 * M : 1e9); /* lo más alto que puede ser: con la cámara encima de quien ganó, el grito no le gana a su placa */ if (s.scale.y > T) { s.scale.multiplyScalar(T / s.scale.y); l = s.scale.x / 2; } const t = m * .97 - l, d = Math.max(-t, Math.min(t, p.x)) - p.x, x = (p.x + d) / m, y0 = p.y / M; if (Math.abs(p.y) - s.scale.y / 2 > M) return;
    const f = Math.min(1, T / o.tam), L = o.tam * o.w * f / 2 / m, h = o.tam * f / 2 / M, H = h + L * cam.aspect * Math.abs(Math.sin(s.material.rotation)) * .7, b0 = this._alto(x, y0, L, H), lado = (b) => Math.abs(x - b.x) < L + b.l, choca = (b, q) => lado(b) && Math.abs(q - b.y) < (h + b.h) * .78;
    const junto = (b, k) => b.y + k * (h + b.h) * .84, va = (b, k) => Math.abs(this._alto(x, junto(b, k), L, H) - junto(b, k)) < .01; let y = b0;
    if (o.d == null) for (let n = 0, b; n < 4 && (b = ya.find((b) => choca(b, y))); n++) { if (!o.hacia || !va(b, o.hacia)) { const k = o.hacia || (y0 > b.y && b.y < .4 ? 1 : -1); o.hacia = va(b, k) ? k : -k; } y = junto(b, o.hacia); }
    else { // ya tenía lugar: vuelve al suyo sin cruzarse con nadie en el camino
      const ve = b0 + o.d; let e = o.d; for (let n = 0; n < 2; n++) for (const b of ya) { if (!lado(b)) continue; let k = ve >= b.y ? 1 : -1; if (k * (y - junto(b, k)) >= 0) continue; if (!va(b, k)) k = -k; if (k * (y - junto(b, k)) < 0) y = junto(b, k); } y = this._alto(x, y, L, H);
      e += (y - b0 - e) * (1 - Math.exp(-dt * (Math.abs(y - b0) > Math.abs(e) || ya.some((b) => choca(b, ve)) ? 36 : 7))); o.d = e; }
    if (o.d == null) o.d = y - b0; for (let b; (b = ya.find((b) => choca(b, y)));) { const peso = (q) => (q.vida - q.t < .22 ? 0 : q.tam); if (peso(o) <= peso(b.o)) { o.sobra = true; break; } b.o.sobra = true; ya.splice(ya.indexOf(b), 1); } // ya no hay lugar: se queda el grito más grande y el otro se quita
    if (!o.sobra) ya.push({ x, y: b0 + o.d, l: L, h, o }); /* donde se ve, no a donde va */ const v = (b0 + o.d) * M - p.y;
    if (d) s.position.addScaledVector(VL.setFromMatrixColumn(cam.matrixWorld, 0), d); if (v) s.position.addScaledVector(VL.setFromMatrixColumn(cam.matrixWorld, 1), v);
  }
  update(dt, cam) { this.topeT -= dt; this.placaT -= dt; for (let i = this.v.length - 1; i >= 0; i--) { const o = this.v[i]; o.t += dt; const a = Math.min(1, o.t / .16), e = 1 + 2.9 * (a - 1) ** 3 + 1.9 * (a - 1) ** 2, f = Math.max(0, (o.t - o.vida + .22) / .22), k = o.tam * e * (1 - f * .3); o.s.scale.set(k * o.w, k, 1); o.s.position.set(o.x, o.y + .55 * (1 - Math.exp(-o.t * 3)), o.z); o.s.material.opacity = 1 - f; if (o.t >= o.vida) { o.s.removeFromParent(); o.s.material.dispose(); this.v.splice(i, 1); } } if (cam?.isPerspectiveCamera) { const ya = this.ya = []; for (const o of this.v) o.sobra = false; for (const o of this.v) this._cabe(o, cam, dt, ya); for (const o of this.v) { const q = o.sobra ? 1 : 0; o.no = o.no == null ? q : o.no + (q - o.no) * (1 - Math.exp(-dt * 26)); o.s.material.opacity *= 1 - o.no; } } }
}

export class Efectos {
  constructor(escena, q) {
    this.k = q.particulas; this.raiz = new THREE.Group(); escena.add(this.raiz); this.manchas = new Manchas(q.id === 'baja' ? 60 : 120); this.gotas = new Gotas(q.id === 'baja' ? 90 : 220, this.manchas); this.part = new Particulas(q.id === 'baja' ? 260 : 700); this.letreros = new Letreros(this.raiz); this.raiz.add(this.manchas.malla, this.gotas.malla, this.part.malla);
  }
  n(v) { return Math.max(1, Math.round(v * this.k)); }
  update(dt, cam) { this.manchas.update(dt); this.gotas.update(dt, cam); this.part.update(dt, cam); this.letreros.update(dt, cam); }
  limpia() { this.manchas.limpia(); this.gotas.v.length = 0; this.part.v.length = 0; }

  // ── Recetas ──
  explosionTinta(x, z, dx, dz, c, c2, fuerza = 1) {
    for (let i = 0; i < this.n(30 * fuerza); i++) { const a = R() * TAU, v = 1.5 + R() * 5.5; this.gotas.suelta(x, .5 + R() * .7, z, Math.cos(a) * v + dx * (2 + R() * 5), 3 + R() * 7, Math.sin(a) * v + dz * (2 + R() * 5), .045 + R() * R() * .13, i % 4 === 0 && c2 ? c2 : c, i % 3 ? .8 : 1.1); }
    this.manchas.pon(x + dx * .4, z + dz * .4, .85 * fuerza, c, { vida: 13 }); if (dx || dz) { const a = Math.atan2(-dz, dx); for (const [d, r, l] of [[1.7, .5, 1.5], [2.7, .3, 1.75]]) { const q = a + (R() - .5) * .5, X = x + Math.cos(q) * d * fuerza, Z = z - Math.sin(q) * d * fuerza; if (!this.gotas.piso || this.gotas.piso(X, Z)) this.manchas.pon(X, Z, r * fuerza, c, { vida: 10, crece: .2, est: l, ang: q }); } } // la tinta sale hacia donde iba el golpe
     this.onda(x, z, c, 3.6 * fuerza, .42); if (!this.sinDestello) this.part.pon({ tipo: 5, x, y: .9, z, s0: 2.6 * fuerza, s1: 3.4 * fuerza, vida: .12, color: '#fff', ad: 1, brillo: 1.3 }); // destello corto: no tapa a quien sigue jugando
    for (let i = 0; i < this.n(9); i++) { const a = R() * TAU, v = 7 + R() * 7; this.part.pon({ tipo: 2, x, y: .9, z, vx: Math.cos(a) * v, vy: 2 + R() * 4, vz: Math.sin(a) * v, s0: .9, s1: .2, estira: 1, vida: .26 + R() * .14, color: c, sigue: 1, fr: 4, ad: .4, brillo: 1.3 }); } this.humo(x, .5, z, 6, '#ffffff', .7);
  }
  humo(x, y, z, n, c = '#ffffff', s = .5, vel = 1.6, al = .7) { for (let i = 0; i < this.n(n); i++) { const a = R() * TAU, v = vel * (.4 + R()); this.part.pon({ tipo: 0, x: x + Math.cos(a) * .15, y: y + R() * .2, z: z + Math.sin(a) * .15, vx: Math.cos(a) * v, vy: .5 + R() * 1.1, vz: Math.sin(a) * v, s0: s * .6, s1: s * (1.3 + R() * .8), vida: .38 + R() * .35, color: c, al, rot: R() * TAU, vr: (R() - .5) * 2, fr: 3.4 }); } }
  polvo(x, z, dx, dz, n = 2) { for (let i = 0; i < this.n(n); i++) this.part.pon({ tipo: 0, x: x + (R() - .5) * .3, y: .12, z: z + (R() - .5) * .3, vx: -dx * 1.4 + (R() - .5), vy: .5 + R() * .5, vz: -dz * 1.4 + (R() - .5), s0: .18, s1: .5, vida: .34 + R() * .2, color: '#e9e6df', al: .5, rot: R() * 6, fr: 3 }); }
  onda(x, z, c, r = 2.4, vida = .36, y = .06) { this.part.pon({ tipo: 1, x, y, z, s0: r * .25, s1: r * 2, vida, color: c, piso: 1, ad: .35, brillo: 1.5 }); }
  chispas(x, y, z, n, c = '#fff3c4', v = 7, nx = 0, nz = 0) { for (let i = 0; i < this.n(n); i++) { const a = R() * TAU, k = v * (.4 + R() * .8); this.part.pon({ tipo: 2, x, y, z, vx: Math.cos(a) * k + nx * v * .7, vy: (R() - .2) * k * .8, vz: Math.sin(a) * k + nz * v * .7, s0: .5, s1: .08, vida: .18 + R() * .16, color: c, sigue: 1, ad: .9, brillo: 2.2, fr: 3 }); } this.part.pon({ tipo: 6, x, y, z, s0: 1.3, s1: .3, vida: .14, color: '#fff', ad: 1, brillo: 2, rot: R() }); }
  estrellas(x, y, z, n, c = '#ffe27a') { for (let i = 0; i < this.n(n); i++) { const a = i / n * TAU + R() * .4, v = 2.6 + R() * 1.6; this.part.pon({ tipo: 3, x, y, z, vx: Math.cos(a) * v, vy: 2.4 + R() * 1.6, vz: Math.sin(a) * v, s0: .34, s1: .16, vida: .55 + R() * .25, color: c, rot: R() * 6, vr: 7, g: 7, fr: 1.4 }); } }
  confeti(x, y, z, n = 60, cs = ['#ccff00', '#ff2f87', '#00c2ff', '#ffb000', '#f6f4ee', '#cc1111'], v = 7) { for (let i = 0; i < this.n(n); i++) { const a = R() * TAU, k = v * Math.sqrt(R()); this.part.pon({ tipo: 4, x, y, z, vx: Math.cos(a) * k, vy: v * (.7 + R() * .9), vz: Math.sin(a) * k, s0: .26, s1: .22, vida: 1.6 + R() * 1.4, color: cs[R() * cs.length | 0], rot: R() * 6, vr: (R() - .5) * 9, g: 6.5, fr: 1.5 }); } }
  brillos(x, y, z, n, c, r = .7) { for (let i = 0; i < this.n(n); i++) { const a = R() * TAU, d = r * Math.sqrt(R()); this.part.pon({ tipo: 6, x: x + Math.cos(a) * d, y: y + (R() - .5) * r, z: z + Math.sin(a) * d, vy: .8 + R(), s0: .1, s1: .34, vida: .4 + R() * .4, color: c, ad: 1, brillo: 1.8, rot: R() }); } }
  texto(t, x, y, z, o) { if (!this.sinLetras) this.letreros.pon(t, x, y, z, o); }
}
