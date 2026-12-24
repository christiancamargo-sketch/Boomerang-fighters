// ─────────────────────────────────────────────────────────────
// CARTAS LOCAS Y LA BANQUETA EN 3D: cómo se ve cada carta sobre los muñecos, las gorras y la
// arena, y la gente eliminada que sigue en la orilla (calcomanías con globos de pintura).
// Mundo lo llama después de acomodar todo; aquí solo se exagera, nunca se decide nada.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NEUTRO, modsDe } from '../sim/cartas.js';
import { BANQUETA, dondeCae, espera } from '../sim/banqueta.js';
import { hacerGorra } from './muneco.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), R = Math.random;
const SALIDA = '\n#include <tonemapping_fragment>\n #include <colorspace_fragment>\n';
const SPLASH = ['¡SPLASH!', '¡PLAF!', '¡MOJADO!', '¡ZOPAS!'];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const MAXG = 24, MAXC = 8, MAXL = 24, ESC = 1.2; // ESC: igual que en mundo.js

export class EscenaCartas {
  /** retrato: (j, listo) → manda a pedir la foto de esa persona y llama listo(img) cuando ya está. */
  constructor(mundo, { retrato, banqueta } = {}) { this.M = mundo; this.K = NEUTRO; this.f = { tam: 1, cab: 1, gor: 1, man: 1, luna: 0, hielo: 0, osc: 0 }; this.aro = 1; this.luz = new Map(); this.cal = new Map(); this.gua = new Map(); this.pint = new Map(); this.copias = new Map(); this.ojos = []; if (banqueta && retrato) this._atlas(retrato); }

  ronda() { this.luz.clear(); this.cal.clear(); this.pint.clear(); for (const c of this.copias.values()) c.visible = false; }

  // ── Cada cuadro ──
  cuadro(S, dt) {
    const M = this.M, K = this.K = modsDe(S), f = this.f, t = M.t, v = 7;
    f.tam = damp(f.tam, K.tam, v, dt); f.cab = damp(f.cab, K.cabeza, v, dt); f.gor = damp(f.gor, K.id === 'gigante' ? 2.05 : K.id === 'chiquitos' ? .95 : 1, v, dt); f.man = damp(f.man, K.golpe ? 2 : 1, v, dt); f.luna = damp(f.luna, K.luna ? 1 : 0, 4, dt); f.hielo = damp(f.hielo, K.hielo ? 1 : 0, 3, dt); f.osc = damp(f.osc, K.oscuro ? (M.plano?.duro ? .45 : 1) : 0, 3.2, dt); this.aro = K.tam < 1 ? .72 : K.cabeza > 1 ? 1.12 : 1;
    this.toco ||= K !== NEUTRO; if (this.toco) { this._muñecos(S, dt, t); this._gorras(S, dt, t); this._hielo(t); this._noche(S, dt, t); if (K === NEUTRO && f.osc < .01 && f.hielo < .01 && Math.abs(f.tam - 1) + Math.abs(f.cab - 1) + Math.abs(f.gor - 1) + Math.abs(f.man - 1) + f.luna < .01) { this._deja(); this.toco = false; } }
    for (const [i, p] of this.pint) { const j = M.jug.get(i); p.t -= dt; if (!j || p.t <= 0 || !j.vivo) { this.pint.delete(i); continue; } if (!j.m.muerto) j.m.destello(.86 * Math.min(1, p.t / .7), p.c, 1); if (R() < dt * 9) M.fx.gotas.suelta(j.x + (R() - .5) * .5, .9 + R() * .5, j.z + (R() - .5) * .5, 0, .4, 0, .05, p.c, 0); }
    this._banqueta(S, dt, t); this._globos(S, t);
  }
  /** Todo de regreso a su tamaño exacto. */
  _deja() { for (const v of this.M.jug.values()) { v.m.root.scale.setScalar(ESC); v.m.B('head').scale.setScalar(1); v.m.eje.position.x = 0; this._guantes(v, 0); } if (this.hie) this.hie.visible = false; if (this.noc) this.noc.visible = false; }

  _muñecos(S, dt, t) {
    const M = this.M, K = this.K, f = this.f, jugando = S.phase === 'play';
    for (const v of M.jug.values()) {
      const p = S.players[v.j.i], m = v.m; if (!p) continue; m.root.scale.setScalar(ESC * f.tam); if (m.muerto || p.benched || !p.alive) { const c = this.copias.get(v.j.i); if (c) c.visible = false; continue; }
      m.B('head').scale.setScalar(f.cab); this._guantes(v, f.man - 1); if (f.gor !== 1) { m.gorra.scale.multiplyScalar(f.gor); if (m.gorra.parent === m.socket) m.gorra.position.y += (f.gor - 1) * .05; }
      const sp = Math.hypot(p.vx, p.vz); let y = 0;
      if (f.luna > .01) { v.lun = (v.lun ?? v.j.i * 1.3) + dt * (1.7 + Math.min(sp, 6) * .42); y = f.luna * (.10 + .06 * Math.sin(t * 1.6 + v.j.i) + Math.abs(Math.sin(v.lun)) * Math.min(1, sp / 3.5) * .85 + (p.dash > 0 ? .3 : 0)); v.alto = damp(v.alto || 0, y, 10, dt); m.root.position.y = v.alto; m.eje.rotation.z = Math.sin(t * 1.2 + v.j.i) * .07 * f.luna; }
      if (v.et.visible) v.et.position.y = 2.28 * ESC * f.tam + (f.cab - 1) * 1.25 + (f.gor - 1) * .75 + (v.alto || 0) * (f.luna > .01 ? 1 : 0) + (v.et.position.y - 2.28 * ESC);
      if (!jugando) { this._doble(S, v, p, f, t); continue; }
      if (K.hielo && sp > 2 && R() < dt * 26) M.fx.part.pon({ tipo: 0, x: v.x + (R() - .5) * .4, y: .08, z: v.z + (R() - .5) * .4, vx: -p.vx * .15, vy: .5 + R() * .6, vz: -p.vz * .15, s0: .12, s1: .4, vida: .45, color: '#e4f7ff', al: .75 });
      if (K.id === 'turbo') { m.eje.rotation.z += Math.sin(t * 74 + v.j.i) * .035; m.eje.position.x = Math.sin(t * 61 + v.j.i * 2) * .018; if (sp > 3.2) M.estelas.punto(`tb${v.j.i}`, v.x, .62, v.z, M.colorDe(v.j.i), .8); if (sp > 6 && R() < dt * 16) M.fx.part.pon({ tipo: 2, x: v.x + (R() - .5) * .6, y: .3 + R() * 1.3, z: v.z + (R() - .5) * .6, vx: -p.vx * .5, vy: 0, vz: -p.vz * .5, s0: .3, s1: .05, vida: .22, color: '#fff3d0', sigue: 1, ad: 1, brillo: 1.6 }); if (R() < dt * 6) M.fx.humo(v.x, 2.1, v.z, 1, '#ffffff', .24, .5, .6); }
      this._doble(S, v, p, f, t);
    }
  }
  /** A mano limpia: guantes de box de vinil, uno en cada mano. */
  _guantes(v, k) {
    let g = this.gua.get(v.j.i); if (k < .02) { if (g) g[0].visible = g[1].visible = false; return; }
    if (!g) { g = [guante(-1), guante(1)]; v.m.B('handL').add(g[0]); v.m.B('handR').add(g[1]); this.gua.set(v.j.i, g); } for (const x of g) { x.visible = true; x.scale.setScalar(k * (1 + Math.max(0, Math.sin(this.M.t * 8 + v.j.i)) * .05)); }
  }
  /** Dos por uno: la segunda gorra va encima de la primera; si la tuya anda volando, te queda la copia. */
  _doble(S, v, p, f, t) {
    const i = v.j.i; let c = this.copias.get(i); const si = this.K.doble && p.hasCap && !(S.gold && S.gold.holder === i), fuera = S.caps.some((q) => q.id === i + 1); if (!si) { if (c) c.visible = false; return; }
    if (!c) { c = hacerGorra({ id: `copia${i}`, tela: '#19c8ff', bajo: '#ff2f87', visera: '#ff2f87', puff: '#fff' }, { lod: this.M.q.lod ? 1 : 0 }); c.rotation.y = (v.m.giro || 0) + .35; v.m.socket.add(c); this.copias.set(i, c); }
    c.visible = !(fuera && p.charging); c.position.y = fuera ? 0 : (v.m.gorra.parent === v.m.socket ? .23 + Math.sin(t * 9 + i) * .012 : 0); if (fuera && !p.charging) v.m.gorra.visible = false;
  }

  _gorras(S, dt, t) {
    const M = this.M, K = this.K, f = this.f; let n = 0; if (K.gr !== 1 || f.gor !== 1 || K.luna) for (const c of S.caps) { const v = M.capV.get(c.id); if (!v) continue; v.g.scale.setScalar((c.ghost ? .78 : .92) * (K.gr < 1 ? .85 : f.gor)); if (c.st !== 'ground') v.g.position.y += K.luna ? .25 + Math.sin(t * 2.4 + c.id) * .22 : (f.gor - 1) * .25; }
    if (K.metiche) for (const c of S.caps) { const v = M.capV.get(c.id); if (!v || c.st === 'ground') continue; let o = this.ojos[n++]; if (!o) { o = ojos(); this.ojos.push(o); M.escena.add(o); } o.visible = true; o.position.copy(v.g.position); o.position.y += .3; o.rotation.set(0, Math.atan2(c.vx, c.vz) + Math.sin(t * 6 + c.id) * .3, 0); const k = 1 + Math.sin(t * 14) * .06; o.scale.set(1, k, 1); } for (; n < this.ojos.length; n++) this.ojos[n].visible = false;
    if (K.truena) for (const c of S.caps) { if (c.st !== 'out') continue; const v = M.capV.get(c.id); if (!v) continue; const q = v.g.position; if (R() < dt * 60) M.fx.part.pon({ tipo: 2, x: q.x, y: q.y + .35, z: q.z, vx: (R() - .5) * 4, vy: 1.5 + R() * 2.5, vz: (R() - .5) * 4, s0: .26, s1: .04, vida: .28, color: '#ffc04a', sigue: 1, ad: 1, brillo: 2.4 }); const ya = S.tele.some((w) => w.by === c.owner); v.g.scale.setScalar(.92 * (ya ? 1.12 + Math.sin(t * 46) * .2 : 1)); }
  }

  // ── Piso trapeado y piso de luna: la misma lámina sobre la arena, con otro dibujo ──
  _hielo(t) {
    const f = this.f, k = Math.max(f.hielo, f.luna); if (k < .01) { if (this.hie) this.hie.visible = false; return; } if (!this.hie) {
      const D = this.M.def, s = new THREE.Shape(); s.moveTo(-D.w / 2, -D.d / 2); s.lineTo(D.w / 2, -D.d / 2); s.lineTo(D.w / 2, D.d / 2); s.lineTo(-D.w / 2, D.d / 2); s.closePath(); for (const v of D.voids) { const h = new THREE.Path(), x0 = v.x - v.w / 2, x1 = v.x + v.w / 2, z0 = v.z - v.d / 2, z1 = v.z + v.d / 2; h.moveTo(x0, z0); h.lineTo(x0, z1); h.lineTo(x1, z1); h.lineTo(x1, z0); h.closePath(); s.holes.push(h); }
      const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); g.index && g.index.array.reverse();
      this.uH = { k: { value: 0 }, lu: { value: 0 }, t: { value: 0 }, m: { value: new THREE.Vector2(D.w / 2, D.d / 2) } }; this.hie = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: this.uH,
        vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
        fragmentShader: `uniform float k, t, lu; uniform vec2 m; varying vec3 w; float ho(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } vec2 h2(vec2 p){ return vec2(ho(p), ho(p + 17.)); } float no(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ho(i), ho(i + vec2(1., 0.)), f.x), mix(ho(i + vec2(0., 1.)), ho(i + vec2(1., 1.)), f.x), f.y); }
          float grieta(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); float d = length(g + h2(i + g) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
          float crat(vec2 p, float e, inout float som){ vec2 i = floor(p), f = fract(p); float o = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), h = h2(i + g + e); float r = .16 + .26 * ho(i + g + e + 5.); if (h.x > .72) continue; vec2 q = f - g - .25 - h * .5; float d = length(q) / r; float an = smoothstep(.62, .95, d) * (1. - smoothstep(.95, 1.35, d)), hoy = 1. - smoothstep(.6, .98, d); vec2 u = normalize(q + 1e-4); float l = dot(u, normalize(vec2(-.6, -.8))); som += an * (.18 + .22 * l) - hoy * (.13 + .16 * l * d); o = max(o, hoy); } return o; }
          void luna(vec2 p, float n){ float s = 0.; crat(p * .20, 0., s); crat(p * .46 + 7., 31., s); s *= 1.; float fin = 0.; crat(p * 1.15 + 3., 67., fin); s += fin * .45; float g = .60 + (n - .5) * .22 + (no(p * 4.) - .5) * .09 + s; float ori = 1. - smoothstep(0., 1.3, min(m.x - abs(p.x), m.y - abs(p.y)) + (n - .5)); vec3 c = mix(vec3(.13, .12, .27), vec3(.80, .81, .96), clamp(g, 0., 1.)); c = mix(c, vec3(.33, .30, .62), ori * .5); float lle = smoothstep(0., .22, k * 1.25 - length(p) / 15. * .25 - n * .2); gl_FragColor = vec4(c * .86, .93 * lle * min(1., k * 2.)); }
          void main(){ if (lu > .5) { luna(w.xz, no(w.xz * .55)); ${SALIDA} return; } vec2 p = w.xz; float n = no(p * .55), gr = 1. - smoothstep(.0, .035 + .03 * n, grieta(p * .42 + n * .35)); vec3 V = normalize(cameraPosition - w); float fr = pow(1. - V.y, 2.);
            float luz = smoothstep(.55, 1., sin((p.x * .8 + p.y * .55) * .9 + n * 2.2 + t * .25)) * .55; float esc = smoothstep(.82, 1., no(p * 9.)) * smoothstep(.55, 1., sin(t * 2.5 + ho(floor(p * 9.)) * 40.));
            float ori = 1. - smoothstep(0., 1.6, min(m.x - abs(p.x), m.y - abs(p.y)) + (n - .5) * 1.4); vec3 c = mix(vec3(.13, .55, .95), vec3(.62, .89, 1.), n * .55 + luz); c = mix(c, vec3(1.), max(gr * .75, ori * .85)) + esc * .9; float a = .56 + luz * .20 + gr * .25 + ori * .32 + fr * .15; float lle = smoothstep(0., .22, k * 1.25 - length(p) / 15. * .25 - n * .2); gl_FragColor = vec4(c, clamp(a, 0., .93) * lle * min(1., k * 2.)); ${SALIDA} }` })); this.hie.position.y = .008; this.hie.renderOrder = 1; this.hie.frustumCulled = false; this.M.escena.add(this.hie); }
    this.hie.visible = true; this.uH.k.value = k; this.uH.lu.value = f.luna > f.hielo ? 1 : 0; this.uH.t.value = t;
  }

  // ── Se fue la luz: un velo negro con un hoyo por reflector. Aros, avisos y estelas se pintan después: brillan. ──
  _noche(S, dt, t) {
    const f = this.f, M = this.M; if (f.osc < .01) { if (this.noc) this.noc.visible = false; return; } if (!this.noc) {
      const g = new THREE.PlaneGeometry(2, 2); this.uN = { k: { value: 0 }, L: { value: Array.from({ length: MAXL }, () => new THREE.Vector4()) }, V: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, inv: { value: new THREE.Matrix4() }, ojo: { value: new THREE.Vector3() }, t: { value: 0 } }; M.def.voids.slice(0, 6).forEach((v, i) => this.uN.V.value[i].set(v.x, v.z, v.w / 2, v.d / 2));
      this.noc = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: this.uN, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: 'uniform mat4 inv; varying vec3 lej; void main(){ vec4 q = inv * vec4(position.xy, 1., 1.); lej = q.xyz / q.w; gl_Position = vec4(position.xy, .5, 1.); }',
        fragmentShader: `uniform float k, t; uniform vec4 L[${MAXL}], V[6]; uniform vec3 ojo; varying vec3 lej;
          void main(){ vec3 d = lej - ojo; float s = d.y < -.001 ? -ojo.y / d.y : 9e3; vec2 p = ojo.xz + d.xz * s; float luz = 0., bor = 0.; for (int i = 0; i < ${MAXL}; i++) { vec4 l = L[i]; if (l.w < .01) continue; vec2 q = p - l.xy; q.y += clamp(-q.y, 0., min(1.5, l.z * .62)); float r = length(q); luz = max(luz, (1. - smoothstep(l.z * .80, l.z, r)) * l.w); bor = max(bor, (1. - smoothstep(0., .10, abs(r - l.z * .90))) * l.w * step(1.4, l.z)); }
            float hu = 0.; for (int i = 0; i < 6; i++) { vec4 v = V[i]; if (v.z < .01) continue; vec2 q = abs(p - v.xy) - v.zw; float e = length(max(q, 0.)) + min(max(q.x, q.y), 0.); float ra = step(.42, fract((p.x + p.y) * 1.1 - t * .35)); hu = max(hu, (1. - smoothstep(.05, .11, abs(e))) * ra); }
            float a = .945 * k * (1. - luz); vec3 c = vec3(.006, .008, .022) * a + vec3(1., .86, .55) * (luz * .035 + bor * .10) * k + vec3(.62, 1., .0) * hu * .55 * k * (1. - luz); gl_FragColor = vec4(c, a); ${SALIDA} }` })); this.noc.renderOrder = 2.5; this.noc.frustumCulled = false; M.escena.add(this.noc); }
    this.noc.visible = true; const L = this.uN.L.value; let n = 0; const pon = (x, z, r, w) => { if (n < MAXL) L[n++].set(x, z, r, w); };
    for (const p of S.players) { let l = this.luz.get(p.i); if (!l) { l = { x: p.x, z: p.z, w: 0, e: .15 + p.i * .16 }; this.luz.set(p.i, l); } l.e -= dt; const viva = p.alive && !p.benched && l.e < 0; l.w = damp(l.w, viva ? 1 : 0, viva ? 22 : 7, dt); const k = S.phase === 'play' ? 3.4 : 9; if (p.alive) { l.x = damp(l.x, p.x, k, dt); l.z = damp(l.z, p.z, k, dt); } if (l.w > .02) pon(l.x, l.z, 2.55 + Math.sin(t * 3 + p.i) * .06, l.w * (l.e > -.35 && Math.sin(t * 70) > .2 ? .35 : 1)); }
    for (const c of S.caps) pon(c.x, c.z, c.st === 'ground' ? .85 : 1.1, .8); for (const c of S.cans) pon(c.x, c.z, .95, .75); for (const b of S.banqueta || []) pon(b.x, b.z, 1.15, .9); if (S.drop) pon(S.drop.x, S.drop.z, 1.4, .8); if (S.hot?.holder >= 0) { const h = S.players[S.hot.holder]; pon(h.x, h.z, 3.1, 1); }
    for (; n < MAXL; n++) L[n].w = 0; this.uN.k.value = f.osc; this.uN.t.value = t;
  }
  /** La cámara se mueve al final del cuadro: el velo se calcula con la que de verdad se va a usar. */
  antesDeDibujar() { if (!this.noc?.visible) return; const c = this.M.cam; c.updateMatrixWorld(); this.uN.ojo.value.copy(c.position); this.uN.inv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); }

  // ── La banqueta ──
  _atlas(retrato) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const x = cv.getContext('2d'), S = 256, tx = this.tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const M = this.M;
    const pinta = (i, im) => { // calcomanía troquelada: silueta blanca gruesa y la foto encima
      const ox = (i % 4) * S, oy = (i >> 2) * S, s = document.createElement('canvas'); s.width = s.height = S; const y = s.getContext('2d'), Q = 226, q = (S - Q) / 2; if (im) { y.drawImage(im, q, q - 2, Q, Q); y.globalCompositeOperation = 'destination-in'; const g = y.createLinearGradient(0, 0, 0, S); g.addColorStop(.90, '#000'); g.addColorStop(.905, '#0000'); y.fillStyle = g; y.fillRect(0, 0, S, S); } else { y.fillStyle = `#${M.C[i].getHexString()}`; y.beginPath(); y.arc(128, 128, 88, 0, 7); y.fill(); }
      const b = document.createElement('canvas'); b.width = b.height = S; const z = b.getContext('2d'); z.drawImage(s, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#f6f4ee'; z.fillRect(0, 0, S, S); x.clearRect(ox, oy, S, S); x.save(); x.beginPath(); x.rect(ox, oy, S, S); x.clip(); const n = document.createElement('canvas'); n.width = n.height = S; const w = n.getContext('2d'); w.drawImage(s, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = '#0b0b0d'; w.fillRect(0, 0, S, S); for (const [im2, r] of [[n, 14], [b, 10.5]]) for (let a = 0; a < 26; a++) x.drawImage(im2, ox + Math.cos(a / 26 * TAU) * r, oy + Math.sin(a / 26 * TAU) * r); x.drawImage(s, ox, oy); x.restore(); tx.needsUpdate = true; };
    for (const v of M.jug.values()) { pinta(v.j.i, null); retrato(v.j, (im) => { if (this.tx) pinta(v.j.i, im); }); }
  }
  _calcas() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.aC = { a: new THREE.InstancedBufferAttribute(new Float32Array(MAXC * 4), 4), b: new THREE.InstancedBufferAttribute(new Float32Array(MAXC * 4), 4) }; for (const k in this.aC) { this.aC[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(`i${k}`, this.aC[k]); } g.instanceCount = 0;
    this.mC = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tx: { value: this.tx } }, // un metro más cerca de la cámara: el bardeado del fondo no la tapa, pero quien pase enfrente sí
      vertexShader: 'attribute vec4 ia, ib; varying vec2 u; void main(){ u = vec2((ib.w - 4. * floor(ib.w / 4.) + position.x + .5) / 4., 1. - (floor(ib.w / 4.) + 1. - position.y) / 2.); vec2 q = vec2(position.x * ib.x, position.y * ib.y); float c = cos(ib.z), s = sin(ib.z); q = mat2(c, s, -s, c) * q; vec4 v = viewMatrix * vec4(ia.xyz, 1.); v.xy += q * ia.w; gl_Position = projectionMatrix * v; vec4 z = projectionMatrix * vec4(v.xy, v.z + 1.1, 1.); gl_Position.z = z.z / z.w * gl_Position.w; }',
      fragmentShader: `uniform sampler2D tx; varying vec2 u; void main(){ vec4 c = texture2D(tx, u); if (c.a < .02) discard; gl_FragColor = vec4(c.rgb * .96, c.a); ${SALIDA} }` })); this.mC.frustumCulled = false; this.mC.renderOrder = 5; this.M.escena.add(this.mC);
  }
  _banqueta(S, dt, t) {
    const l = S.banqueta || [], M = this.M; if (!l.length) { if (this.mC) this.mC.visible = false; return; } if (!this.tx) return; if (!this.mC) this._calcas(); this.mC.visible = true; let n = 0; const fin = S.phase !== 'play', duro = M.plano?.duro ? M.plano : null, gana = !duro && M.plano?.sigue != null ? S.players[M.plano.sigue] : null, foco = duro || gana, cx = gana ? M.cam.position.x - gana.x : 0, cz = gana ? M.cam.position.z - gana.z : 1, cl = Math.hypot(cx, cz) || 1, dx = duro ? Math.sin(duro.giro) : cx / cl, dz = duro ? Math.cos(duro.giro) : cz / cl;
    for (const b of l) {
      let c = this.cal.get(b.i); if (!c) { c = { x: b.x, z: b.z, t: 0, f: 0, sp: 0, tir: 9, lado: 1 }; this.cal.set(b.i, c); } const ax = c.x, az = c.z, lejos = Math.hypot(b.x - c.x, b.z - c.z) > 2.5; c.x = lejos ? b.x : damp(c.x, b.x, 26, dt); c.z = lejos ? b.z : damp(c.z, b.z, 26, dt); c.t += dt; c.tir += dt; const v = dt > 0 && !lejos ? Math.hypot(c.x - ax, c.z - az) / dt : 0; c.sp = damp(c.sp, v, 12, dt); c.f += dt * (3 + c.sp * 1.7); if (Math.abs(c.x - ax) > .002) c.lado = Math.sign(c.x - ax);
      const e = Math.min(1, c.t / .34), pop = 1 + 2.7 * (e - 1) ** 3 + 1.7 * (e - 1) ** 2, anda = Math.min(1, c.sp / 4), tiro = c.tir < .3 ? Math.sin(c.tir / .3 * Math.PI) : 0, brinco = Math.abs(Math.sin(c.f)) * .16 * anda + (fin ? Math.abs(Math.sin(t * 7 + b.i)) * .14 : 0), q = 1 + (1 - Math.abs(Math.sin(c.f))) * -.09 * anda + tiro * .18 - b.charge * .13 + Math.sin(t * 2.6 + b.i) * .015, gir = -c.lado * anda * .10 + Math.sin(c.f) * .11 * anda + (b.charge > 0 ? Math.sin(t * 40) * .03 * b.charge : 0) - Math.cos(b.face) * (tiro * .28 - b.charge * .16);
      const tapa = foco && (c.x - foco.x) * dx + (c.z - foco.z) * dz > -.6 && Math.abs((c.x - foco.x) * dz - (c.z - foco.z) * dx) < (duro ? 4.5 : 1.7); c.op = damp(c.op ?? 1, tapa ? 0 : 1, 14, dt); // en la jugada se quita quien quede entre la cámara y el gorrazo; al cerrar la ronda, quien tape a quien ganó
      this.aC.a.setXYZW(n, c.x, .06 + brinco, c.z, 2.2 * Math.max(.01, pop) * (duro && c.t < .1 && tapa ? 0 : c.op)); this.aC.b.setXYZW(n, 1 / Math.sqrt(q), q, gir, b.i); n++;
    }
    this.mC.geometry.instanceCount = n; this.aC.a.needsUpdate = this.aC.b.needsUpdate = true;
    for (const b of l) { const v = M.jug.get(b.i); if (!v?.j.local || M.sinNombres || S.phase === 'roundEnd') continue; /* en el festejo solo importa quien ganó */ const c = this.cal.get(b.i), s = v.et.userData.s; v.et.visible = true; v.et.position.set(c.x, 2.42 + Math.abs(Math.sin(t * 4)) * .08, c.z); v.et.scale.set(s.x * 1.12, s.y * 1.12, 1); M._bajoTecho(v); }
  }
  _globos(S, t) {
    const l = this.M.plano?.duro ? [] : S.globos || [], en = S.banqueta || []; /* en la jugada tapaban el golpe */ if (!l.length && !en.length) { if (this.mG) this.mG.count = 0; return; } if (!this.mG) { this.mG = new THREE.InstancedMesh(geoGlobo(), new THREE.MeshStandardMaterial({ roughness: .16, envMapIntensity: 1.3 }), MAXG); this.mG.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXG * 3), 3); this.mG.frustumCulled = false; this.mG.castShadow = true; this.mG.renderOrder = 6; this.M.escena.add(this.mG); }
    let n = 0; const pon = (x, y, z, s, ry, rz, c) => { if (n >= MAXG) return; _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rz, ry, rz * .6)), _s.set(s, s * (1 + Math.sin(t * 16 + n) * .07), s)); this.mG.setMatrixAt(n, _m); this.mG.setColorAt(n, c); n++; };
    for (const g of l) { const k = clamp(g.t / g.dur, 0, 1), d = Math.hypot(g.x - g.x0, g.z - g.z0); pon(g.x0 + (g.x - g.x0) * k, .75 * (1 - k) + .15 + (1.5 + d * .09) * 4 * k * (1 - k), g.z0 + (g.z - g.z0) * k, 2, t * 5, t * 7 + g.id, this.M.colorDe(g.by)); }
    if (S.phase === 'play') for (const b of en) { if (b.cd > .25) continue; const c = this.cal.get(b.i); if (c) pon(c.x + Math.cos(b.face) * .72 - Math.cos(b.face) * b.charge * .8, 1.2 + b.charge * .75, c.z + .12 + Math.sin(b.face) * .2, (1.15 + b.charge * .75) * clamp(1 - b.cd * 4, .05, 1), 0, Math.sin(t * 5) * .15, this.M.colorDe(b.i)); }
    this.mG.count = n; this.mG.instanceMatrix.needsUpdate = true; this.mG.instanceColor.needsUpdate = true;
  }

  // ── Marcas del piso ──
  marcas(S, A, V) {
    const t = this.M.t, en = S.banqueta || [], ciclo = espera(en.length || 1); for (const g of S.globos || []) V.circulo(g.x, g.z, BANQUETA.r * (.55 + .45 * clamp(g.t / g.dur, 0, 1)), clamp(g.t / g.dur, 0, 1), this.M.colorDe(g.by), .95);
    for (const b of en) { const c = this.cal.get(b.i) || b, v = this.M.jug.get(b.i), col = this.M.colorDe(b.i), yo = !!v?.j.local; A.pon(c.x, c.z, .86, b.face, clamp(b.cd / ciclo, 0, 1), yo, col, t); if (!yo || S.phase !== 'play') continue; const [x, z] = dondeCae(S, b), l = Math.hypot(x - c.x, z - c.z), al = b.cd > 0 ? .3 : .95; V.mira(c.x, c.z, Math.atan2(z - c.z, x - c.x), Math.max(1.3, l - .5), col, al); V.circulo(x, z, BANQUETA.r * (b.cd > 0 ? .6 : 1), 0, col, al); }
  }

  /** Cámara: tu lugar en la orilla también cuenta. */
  mios(S) { return (S.banqueta || []).filter((b) => this.M.jug.get(b.i)?.j.local); }

  evento(e, S) {
    const M = this.M, F = M.fx; switch (e.e) {
      case 'cartaElige': M.sacude(.55); M.crom = Math.max(M.crom, .9); break;
      case 'truena': F.explosionTinta(e.x, e.z, 0, 0, '#ff5a2a', '#ffd34d', .9); F.humo(e.x, .7, e.z, 9, '#4a4650', .9, 3.2); F.onda(e.x, e.z, '#ffd34d', e.r * 1.15, .32); F.texto('¡PUM!', e.x, 1.9, e.z, { color: '#ffd34d', borde: '#c4122c', tam: .85, vida: .7 }); M.sacude(.32); break;
      case 'banqueta': F.humo(e.x, .4, e.z, 6, '#fff', .5); F.onda(e.x, e.z, M.colorDe(e.i), 1.5, .35); break;
      case 'globo': { const c = this.cal.get(e.i); if (c) c.tir = 0; break; }
      case 'globoCae': { const c = M.colorDe(e.i); if (!M.enVacio(e.x, e.z)) F.manchas.pon(e.x, e.z, .92, c, { vida: 5, crece: .12 }); for (let i = 0; i < F.n(14); i++) { const a = R() * TAU, k = 2 + R() * 3.4; F.gotas.suelta(e.x, .25, e.z, Math.cos(a) * k, 2.6 + R() * 3, Math.sin(a) * k, .05 + R() * .08, c, .22); } F.onda(e.x, e.z, c, e.r, .28); for (const i of e.a) { this.pint.set(i, { t: 1.7, c }); M.jug.get(i)?.m.sacude(-5); if (M.jug.get(i)?.j.local) M.sacude(.16); } if (e.a.length) F.texto(SPLASH[(S.tick + e.id) % SPLASH.length], e.x, 1.9, e.z, { color: `#${c.getHexString()}`, tam: .6, vida: .7 }); break; }
      default:
    }
  }

  dispose() { for (const c of this.copias.values()) { c.removeFromParent(); c.children.forEach((m) => m.material.dispose()); } for (const o of [this.hie, this.noc, this.mC, this.mG]) if (o) { o.removeFromParent(); o.material.dispose(); if (o !== this.mG) o.geometry.dispose(); else o.dispose(); } for (const o of this.ojos) o.removeFromParent(); for (const g of this.gua.values()) for (const x of g) x.removeFromParent(); this.tx?.dispose(); this.tx = null; }
}


let _gGlobo = null, _gOjos = null, _mOjos = null, _gGua = null, _mGua = null;
const tinte = (g, c) => { g = g.toNonIndexed(); const n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); return g; };
function guante(lado) {
  if (!_gGua) { const rojo = [.62, .012, .012], bl = [.9, .88, .83], a = new THREE.SphereGeometry(.21, 16, 12).scale(1, 1.08, 1.12).translate(0, -.13, .03), d = new THREE.SphereGeometry(.095, 10, 8).scale(1, 1.25, 1).translate(.17, -.08, .1), p = new THREE.CylinderGeometry(.125, .145, .12, 14).translate(0, .085, 0); _gGua = mergeGeometries([tinte(a, rojo), tinte(d, rojo), tinte(p, bl)]); _mGua = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .28, clearcoat: .6, clearcoatRoughness: .2 }); }
  const m = new THREE.Mesh(_gGua, _mGua); m.castShadow = true; m.frustumCulled = false; if (lado < 0) m.rotation.y = Math.PI * .5; return m;
}
/** Globo con nudo: se comparte entre partidas. */
function geoGlobo() { if (_gGlobo) return _gGlobo; const a = new THREE.SphereGeometry(.25, 16, 12), p = a.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y > 0 ? 1 : 1 + y * .35; p.setXYZ(i, p.getX(i) * k, y * 1.12, p.getZ(i) * k); } a.computeVertexNormals(); const b = new THREE.ConeGeometry(.075, .1, 8).translate(0, -.32, 0); _gGlobo = mergeGeometries([a.toNonIndexed(), b.toNonIndexed()]); return _gGlobo; }
function ojos() {
  if (!_gOjos) { const l = [], bola = (r, x, y, z, c) => { const g = new THREE.SphereGeometry(r, 12, 9).toNonIndexed().translate(x, y, z), n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); l.push(g); }; for (const s of [-1, 1]) { bola(.17, s * .17, 0, .3, [1, 1, 1]); bola(.085, s * .16, .01, .42, [.01, .01, .012]); } _gOjos = mergeGeometries(l); _mOjos = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25 }); }
  const m = new THREE.Mesh(_gOjos, _mOjos); m.frustumCulled = false; return m;
}
