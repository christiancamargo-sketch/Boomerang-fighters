// ─────────────────────────────────────────────────────────────
// VITRINA: el escenario 3D de los menús. Usa el renderer, el acabado y el
// entorno del Mundo, pero sin partida: un estudio de foto para juguetes.
//
//   const v = new Vitrina(mundo);
//   v.monta('portada' | 'personaje' | 'crew' | 'ropa' | 'mapa' | 'resultado', opciones);
//   v.dibuja(dt);            // cada cuadro, en lugar de mundo.dibuja()
//   v.desmonta();            // antes de mundo.monta({...})
//
// Opciones de todos los modos
//   lado: 'izq' | 'der' | 'centro'   lado que queda LIBRE para el menú (en vertical, el menú va abajo)
//   zona: [x0, y0, x1, y1]           o la zona exacta de pantalla (0..1) donde deben caber los muñecos
//   tema: 'tinta' | 'limon' | 'coral' | … | '#color'      fondo del estudio (v.tema(t) lo cambia suave)
//
// Por modo
//   portada    { protagonista: {char, playera, gorra}, crew: [{char…} ×4] }
//   personaje  { char, playera, gorra, rotulo: false | 'TEXTO', temaFijo }
//                v.pon({char, playera, gorra}) brinco + giro + tinta · v.gira(dx) dedo o ratón, en pixeles · v.emote('baile', seg)
//   ropa       lo mismo + { enfoca }   v.enfoca('todo' | 'vuelta' (entero, de espaldas) | 'gorra' | 'playera' | 'espalda' | 'rastro')   con 'rastro' avienta su gorra una y otra vez y suelta `look.rastro`
//   crew       { jugadores: [...], lugares: 8 }   v.jugadores([{ char, look:{playera,gorra}, color, nombre, listo }]) lista completa cada vez
//   resultado  { orden: [{ char, look, color, lugar? }] }   (lugar 1 repetido = equipo o empate; sin lugar, usa el orden)
//   mapa       { nodos: [{ color, tecnica, estado: 'hecho'|'actual'|'cerrado', gorra? }], heroe: {char…} | false, en }
//                v.alNodo(i) el héroe brinca hasta ahí · v.miraNodo(i | null) acerca o aleja la cámara · v.estadoNodo(i, 'hecho') con festejo
//                v.destiñe(1) todo gris · v.destiñe(0, { nodo: i, dur: 1.8 }) el color regresa como mancha (sirve en cualquier modo)
//
// Para colocar textos encima: v.donde(i, 'cabeza' | 'pecho' | 'pies') → { x, y } en pixeles CSS (muñeco, jugador o nodo i).
// v.puntero(nx, ny) (−1..1) mueve la cámara tantito con el ratón. v.acomoda({ lado, zona }) reacomoda sin volver a montar.
// Se dejan tocar: un toque o clic sobre un muñeco (gorra, cara, panza o pies) lo hace reaccionar; muchos seguidos lo marean.
// La vitrina lo escucha sola mientras está montada; los botones y las hojas del menú no cuentan. v.toca(x, y) hace lo mismo a mano.
// Avisos para sonido (asígnalos tú): v.alAterrizar(i) · v.alCambiar(look) · v.alLanzar() · v.alAtrapar() · v.alTocar(parte, char, i) · v.alGesto(que, char, i).
// Si cambia la calidad o se gira el teléfono, se vuelve a montar sola con el estado que tenía.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { compartido, vestir, sueltaTodo } from './materiales.js';
import { Muneco, hacerGorra, PACK_GORRA } from './muneco.js';
import { duraGesto } from './gestos.js';
import { Efectos } from './fx.js';
import { Estelas } from './marcas.js';
import { Rastros } from './rastros.js';
import { Taller, azar } from './taller.js';
import { logoTinta } from './marca.js';
import { olvidaTexturas } from './telas.js';
import { LATAS, lata } from './mundo.js';
import { logo, texto, TIT, NEON, NEGRO } from '../arenas/comun.js';
import { LETRAS } from '../datos/letras.js';
import { PERSONAJE, COLORES } from '../datos/crew.js';

const V3 = THREE.Vector3, C3 = THREE.Color, TAU = Math.PI * 2, R = Math.random;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), facil = (t) => t * t * (3 - 2 * t);
const difAng = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// ── Temas del ciclorama: piso → pared → alto, puntos de serigrafía y resplandor ──
export const TEMAS = {
  tinta:   { piso: '#3a1f8c', pared: '#4a22b8', alto: '#160c3a', punto: '#7a3cff', brillo: '#b05cff', luzA: '#ff5fb0', luzB: '#3fd0ff', sombra: '#2a0f6a' },
  limon:   { piso: '#a6d600', pared: '#c0f000', alto: '#5f9a00', punto: '#dcff5a', brillo: '#d8ff4a', luzA: '#ffffff', luzB: '#fff2b0', sombra: '#3f6a00' },
  coral:   { piso: '#d63a22', pared: '#ea4527', alto: '#6e0c30', punto: '#ff7a3c', brillo: '#ff7440', luzA: '#ffd23f', luzB: '#ff5fb0', sombra: '#5a0a28' },
  mango:   { piso: '#de7a08', pared: '#f58e10', alto: '#a32c12', punto: '#ffb83a', brillo: '#ffb02e', luzA: '#ffffff', luzB: '#ff7ab0', sombra: '#7a2a00' },
  rosa:    { piso: '#c9236f', pared: '#e52f82', alto: '#5a1060', punto: '#ff6cb0', brillo: '#ff62a8', luzA: '#ffd23f', luzB: '#59d8ff', sombra: '#4a0a40' },
  cielo:   { piso: '#1278c4', pared: '#1a8fe0', alto: '#0e2f86', punto: '#52bcff', brillo: '#4ab8ff', luzA: '#fff2c0', luzB: '#ff8ad0', sombra: '#0a2a6a' },
  menta:   { piso: '#0c8a72', pared: '#12a486', alto: '#073f52', punto: '#44d8b0', brillo: '#3cd6ac', luzA: '#fff2c0', luzB: '#ff7ab0', sombra: '#04343c' },
  uva:     { piso: '#5a30cc', pared: '#6b3cf0', alto: '#26107a', punto: '#9670ff', brillo: '#9a6cff', luzA: '#ccff00', luzB: '#ff7ab0', sombra: '#200a5a' },
  rojo:    { piso: '#a00c20', pared: '#bd1229', alto: '#36040f', punto: '#ee3a2e', brillo: '#ee4a2c', luzA: '#ffb03b', luzB: '#ff5fb0', sombra: '#3a000c' },
  noche:   { piso: '#1c1b26', pared: '#24222f', alto: '#0a0a0f', punto: '#38353f', brillo: '#4a4658', luzA: '#ccff00', luzB: '#59d8ff', sombra: '#0a0a20' },
  crema:   { piso: '#d6caaf', pared: '#e2d7be', alto: '#a8946e', punto: '#f3ebd6', brillo: '#f2e8d0', luzA: '#ffffff', luzB: '#ffd0a0', sombra: '#8a6a50' },
  gris:    { piso: '#938e82', pared: '#a39e91', alto: '#5a564e', punto: '#bab5a8', brillo: '#c0bbad', luzA: '#fff4d8', luzB: '#e0e8f0', sombra: '#4a4640' },
};
/** Fondo que mejor le queda a cada quien. */
export const TEMA_DE = { lienzo: 'tinta', osote: 'cielo', michi: 'mango', gotita: 'coral', seri: 'menta', zurci: 'rosa', pegote: 'cielo', axo: 'menta', cabrito: 'rojo', calaca: 'rosa', espiral: 'uva', generico: 'gris' };
function temaDe(t) {
  if (typeof t === 'object' && t) return { ...TEMAS.tinta, ...t }; if (TEMAS[t]) return TEMAS[t];
  const c = new C3(t || '#4a22b8'), h = {}; c.getHSL(h); const f = (dh, s, l) => '#' + new C3().setHSL((h.h + dh + 1) % 1, clamp(h.s * s, 0, 1), clamp(l, 0, 1)).getHexString(), l = clamp(h.l, .34, .62);
  return { piso: f(0, .95, l * .9), pared: f(0, 1, l), alto: f(-.04, .95, l * .45), punto: f(.02, 1, l + .16), brillo: f(.04, 1, l + .26), luzA: '#fff2c0', luzB: '#ffffff', sombra: f(-.05, .9, .16) };
}

// ── Piezas compartidas ───────────────────────────────────────
let _mancha = null; // sombra de contacto suave
const manchaTx = () => { if (_mancha) return _mancha; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.45, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (_mancha = new THREE.CanvasTexture(c)); };
let _halo = null; const haloTx = () => { if (_halo) return _halo; const [c, x] = lienzoDe(256, 256), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.45)'); g.addColorStop(.65, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return (_halo = new THREE.CanvasTexture(c)); };
let _taza = null, _asa = null;
const tazaDeOro = () => _taza ||= new THREE.LatheGeometry([[0, .012], [.235, .012], [.25, 0], [.285, .008], [.312, .04], [.318, .09], [.318, .66], [.330, .69], [.336, .72], [.328, .748], [.306, .752], [.292, .73], [.286, .66], [.284, .14], [.25, .09], [0, .085]].map(([x, y]) => new THREE.Vector2(x, y)), 56);
const asaDeOro = () => _asa ||= new THREE.TorusGeometry(.17, .046, 14, 40, Math.PI * 1.08).rotateZ(-Math.PI * .54).scale(.95, 1.12, 1.15);
/** El logo en relieve, doblado sobre un cilindro de radio r (para la taza de la copa). w: ancho. */
let _curvo = null; function letreroCurvo(w, r) { if (_curvo) return _curvo; const g = PACK_GORRA.geometry('letrero'), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * w / r, R = r - .012 + p.getZ(i) * .55, s = Math.sin(a), c = Math.cos(a), nx = n.getX(i), nz = n.getZ(i); p.setXYZ(i, s * R, p.getY(i) * w, c * R); n.setXYZ(i, nx * c + nz * s, n.getY(i), nz * c - nx * s); } return _curvo = g; }
/** Agranda (+) o encoge (−) un polígono a distancia pareja. */
function crece(p, d) { const n = p.length; let a = 0; for (let i = 0; i < n; i++) { const [x, y] = p[i], [u, v] = p[(i + 1) % n]; a += x * v - u * y; } const s = a > 0 ? 1 : -1; return p.map((q, i) => { const a0 = p[(i + n - 1) % n], b = p[(i + 1) % n], l1 = Math.hypot(q[0] - a0[0], q[1] - a0[1]) || 1, l2 = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, n1 = [(q[1] - a0[1]) / l1, -(q[0] - a0[0]) / l1], n2 = [(b[1] - q[1]) / l2, -(b[0] - q[0]) / l2], mx = n1[0] + n2[0], my = n1[1] + n2[1], l = Math.hypot(mx, my) || 1, k = Math.min(2.2, 1 / Math.max(.3, (mx * n1[0] + my * n1[1]) / l)); return [q[0] + mx / l * d * k * s, q[1] + my / l * d * k * s]; }); }
const lamina = (cv, o = {}) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; Object.assign(t, o); return t; };
const lienzoDe = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

/** Tapa de tinta que escurre por la orilla de una tarima (como glaseado). */
function glaseado(r, y, al) {
  const N = 120, goteo = Array.from({ length: 13 }, (_, i) => ({ a: (i + al() * .7) / 13 * TAU, w: .10 + al() * .07, l: .05 + al() * al() * .24 })), A = [], P = [], I = []; for (let i = 0; i < N; i++) { const a = i / N * TAU; let L = .045; for (const g of goteo) { const d = Math.abs(difAng(g.a, a)) / g.w; if (d < 1) L = Math.max(L, .045 + g.l * Math.sqrt(1 - d * d)); } A.push([Math.sin(a), Math.cos(a), L]); }
  const F = [[0, .03, 0], [.6, .03, 0], [.90, .028, 0], [.965, .018, 0], [1.012, -.012, 0], [1.03, -.04, 0], [1.034, 0, .5], [1.036, 0, .86], [1.018, 0, .98], [.985, 0, 1]], n = F.length; for (const [sx, cz, L] of A) for (const [k, dy, u] of F) P.push(sx * r * k, y + (u ? -.04 - (L - .02) * u : dy), cz * r * k); for (let i = 0; i < N; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = (i + 1) % N * n + j; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export class Vitrina {
  constructor(mundo) { this.mundo = mundo; this.cam = new THREE.PerspectiveCamera(24, 1, .3, 160); this.t = 0; this.pt = { x: 0, y: 0, X: 0, Y: 0 }; }
  get r() { return this.mundo.r; }

  // ── Montar ──
  monta(modo, op = {}) {
    this.desmonta(); const M = this.mundo; M.ajusta(); if (!M.escena) M.luzSol = null; this.modo = modo; this.op = { ...op }; this.forma = M.w / M.h < 1; this.q = M.q; this.actores = []; this.pasos = []; this.lado = op.lado || (modo === 'resultado' || modo === 'mapa' || modo === 'crew' ? 'centro' : 'izq'); this.zonaFija = op.zona || null; this.z = null; this.vista = { yaw: 0, pitch: .12, resp: 1 }; this.desecha = []; this.mt = 0;
    const s = this.escena = new THREE.Scene(); s.environment = M.entorno; s.environmentIntensity = .62; this._estudio(op.tema || { portada: 'tinta', personaje: TEMA_DE[op.char] || 'coral', ropa: TEMA_DE[op.char] || 'coral', crew: 'tinta', resultado: 'tinta', mapa: 'tinta' }[modo] || 'tinta');
    this.fx = new Efectos(s, this.q); this.estelas = new Estelas(4, 30); s.add(this.estelas.malla); this.rastros = modo === 'ropa' ? new Rastros(s, this.q) : null; this.cam.aspect = M.w / M.h;
    this[`_${modo}`](this.op); this._oye(true); this._camara(0, true); this.r.compile(s, this.cam); M.vigia?.reinicia(); return this;
  }
  desmonta() {
    this._oye(false); if (!this.escena) return; for (const a of [...this.actores]) this._quita(a); this.actores = []; this.taller?.dispose(); this.taller = null; for (const g of this.sueltas || []) { g.children.forEach((m) => m.material.dispose()); } this.sueltas = []; this.fx.limpia(); this.rastros?.dispose(); this.rastros = this.otroRastro = null; this.escena.traverse((o) => { if (o.userData.mia) { o.geometry?.dispose(); o.material?.map?.dispose?.(); o.material?.dispose?.(); } }); this.desecha.forEach((d) => d.dispose()); sueltaTodo(this.escena); this.escena.background?.dispose?.(); this.sol.dispose(); this.espejo?.rt?.dispose(); this.espejo = null; this.escena = null; this.rot = null; this.grada = null; this.gk = ''; this.sujeto = this.heroe = this.ganador = this.nodos = this.letras = this.giro = this.cambio = this._apagado = null;
    const u = this.mundo.post.u; u.desenf.value = 0; u.gris.value = 0; u.crom.value = 0; if (this.css) { this.css = ''; this.mundo.canvas.style.filter = ''; this.mundo.css = ''; } olvidaTexturas((k) => k.endsWith(':2048'));
  }

  /** Ciclorama con degradado y puntos de serigrafía, luces de estudio. */
  _estudio(tema) {
    const s = this.escena, P = []; P.push([120, 0], [60, 0]); for (let z = 26; z > -5; z -= 3) P.push([z, 0]); const r = 7, z0 = -5; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; P.push([z0 - Math.sin(a) * r, r - Math.cos(a) * r]); } P.push([z0 - r, 18], [z0 - r, 40]);
    const pos = [], nor = [], uv = [], idx = []; let d = 0; P.forEach(([z, y], i) => { const a = P[i - 1] || P[i], b = P[i + 1] || P[i]; if (i) d += Math.hypot(z - a[0], y - a[1]); const tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty) || 1; for (const x of [-80, 80]) { pos.push(x, y, z); nor.push(0, -tz / l, ty / l); uv.push(x, d - 125); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const c = (k) => ({ value: new C3(k) }), T = this.tm = temaDe(tema), u = this.uc = { cPiso: c(T.piso), cPared: c(T.pared), cAlto: c(T.alto), cPunto: c(T.punto), cBrillo: c(T.brillo), uT: { value: 0 }, uFoco: { value: new THREE.Vector4(0, 2.4, 7, .8) }, uTrama: { value: 1 } };
    const m = vestir(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: .22, fog: false }), { tinte: false, rim: 0 }), prev = m.onBeforeCompile;
    m.onBeforeCompile = (h) => { prev(h); Object.assign(h.uniforms, u); h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = uv; vW = position;');
      h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; varying vec3 vW; uniform vec3 cPiso, cPared, cAlto, cPunto, cBrillo; uniform float uT, uTrama; uniform vec4 uFoco;').replace('#include <color_fragment>', `#include <color_fragment>
        { float h = vP.y; vec3 c = mix(cPiso, cPared, smoothstep(-6., 7., h)); c = mix(c, cAlto, smoothstep(6., 19., h)); float ld = smoothstep(9., 34., abs(vP.x - uFoco.x)); c = mix(c, cAlto, ld * .75);
          vec2 q = vec2(vP.x - uFoco.x, h - 5. - uFoco.y); float br = exp(-dot(q, q) / (uFoco.z * uFoco.z)) * uFoco.w; c = mix(c, cBrillo, br);
          vec2 w = mat2(.7071, -.7071, .7071, .7071) * (vP + vec2(uT * .10, uT * .05)) / .62; vec2 f = fract(w) - .5; float gr = smoothstep(4.5, 13., h) * (1. - smoothstep(15., 23., h)); gr *= .35 + .65 * smoothstep(1.5, 13., abs(vP.x - uFoco.x)); float ra = .50 * sqrt(gr); float dd = length(f), aa = fwidth(dd) * 1.1; float pt = 1. - smoothstep(ra - aa, ra + aa, dd); c = mix(c, cPunto, pt * step(.02, ra) * .42 * uTrama * (1. - smoothstep(.25, .6, aa)));
          diffuseColor.rgb = c; }`); }; m.customProgramCacheKey = () => 'ciclorama';
    const w = new THREE.Mesh(g, m); w.receiveShadow = true; w.userData.mia = true; w.name = 'ciclorama'; s.add(w); this.ciclo = w;
    const sol = this.sol = new THREE.DirectionalLight('#fff1dc', 2.7); sol.position.set(-6, 11, 9); sol.castShadow = this.q.sombra > 0; sol.shadow.mapSize.set(this.q.sombra || 512, this.q.sombra || 512); sol.shadow.radius = 5; sol.shadow.normalBias = .025; sol.shadow.bias = -.0005; sol.shadow.intensity = .8; Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 7, bottom: -5, near: 1, far: 34 });
    this.luzA = new THREE.DirectionalLight(T.luzA, 1.5); this.luzA.position.set(9, 5, -6); this.luzB = new THREE.DirectionalLight(T.luzB, 1.3); this.luzB.position.set(-10, 4, -5); this.hemi = new THREE.HemisphereLight('#e8ecff', '#6a5a80', .55); s.add(sol, sol.target, this.luzA, this.luzB, this.hemi);
    compartido.contornoColor.value.set('#ffffff'); compartido.contorno.value = 1.25; s.background = new C3(T.alto); this.tono({}); this.mezcla = null; this.aire = { bloom: .5 };
  }
  tono(o) { const u = this.mundo.post.u, T = { bloom: .5, sat: 1.1, contraste: .24, vineta: .42, expo: 1, ...o }; u.bloom.value = T.bloom; u.sat.value = T.sat; u.con.value = T.contraste; u.vin.value = T.vineta; u.expo.value = T.expo; this.r.toneMappingExposure = T.expo; u.tinte.value.set('#ffffff'); u.sombra.value.set(this.tm.sombra); u.gris.value = 0; u.grisR.value = 0; u.crom.value = 0; u.desenf.value = T.desenf ?? 0; this.gris = { v: 0, r: 0 }; }
  /** Cambia el fondo suavemente. t: nombre de TEMAS, color css u objeto. */
  tema(t, dur = .55) { if (!this.escena) return; const T = this.tm = temaDe(t), u = this.uc, de = {}, a = {}; for (const [k, q] of [['cPiso', 'piso'], ['cPared', 'pared'], ['cAlto', 'alto'], ['cPunto', 'punto'], ['cBrillo', 'brillo']]) { de[k] = u[k].value.clone(); a[k] = new C3(T[q]); } this.mezcla = { t: 0, dur, de, a, la: this.luzA.color.clone(), lb: this.luzB.color.clone(), A: new C3(T.luzA), B: new C3(T.luzB) }; this.mundo.post.u.sombra.value.set(T.sombra); return this; }

  // ── Encuadre ──
  /** Deja libre un lado (o fija la zona exacta). La cámara se acomoda sola, suave. */
  acomoda({ lado, zona } = {}) { if (lado) { this.lado = lado; this.zonaFija = null; } if (zona !== undefined) this.zonaFija = zona; return this; }
  puntero(x, y) { this.ptT = this.t; this.pt.X = clamp(x, -1, 1); this.pt.Y = clamp(y, -1, 1); }
  get vertical() { return this.mundo.w / this.mundo.h < 1; }
  _zona() { if (this.zonaFija) return this.zonaFija; if (this.vertical) return this.modo === 'mapa' ? [.05, .08, .95, .84] : this.lado === 'centro' ? [.04, .07, .96, .66] : [.03, .06, .97, .55]; const m = .02; return this.lado === 'izq' ? [.37, .05, 1 - m, .97] : this.lado === 'der' ? [m, .05, .63, .97] : [.06, .05, .94, .97]; }
  _camara(dt, ya) {
    const c = this.cam, W = this.mundo.w, H = this.mundo.h, V = this.vista, k = ya ? 1e9 : V.k ?? 4.5; c.aspect = W / H; const Z = this._zona(), z = this.z || (this.z = [...Z]); for (let i = 0; i < 4; i++) z[i] = damp(z[i], Z[i], ya ? 1e9 : 6, dt || 1); const cx = z[0] + z[2] - 1, cy = 1 - z[1] - z[3], hw = z[2] - z[0], hh = z[3] - z[1];
    const E = this.enc || (this.enc = { yaw: V.yaw, pitch: V.pitch, fov: V.fov || 24, b: [...this.caja] }); if (ya) Object.assign(E, { yaw: V.yaw, pitch: V.pitch, fov: V.fov || 24, b: [...this.caja] }); E.yaw = damp(E.yaw, V.yaw, k, dt || 1); E.pitch = damp(E.pitch, V.pitch, k, dt || 1); E.fov = damp(E.fov, V.fov || 24, k, dt || 1); this.caja.forEach((v, i) => { E.b[i] = damp(E.b[i], v, k, dt || 1); });
    this.pt.x = damp(this.pt.x, this.pt.X, 3, dt || 1); this.pt.y = damp(this.pt.y, this.pt.Y, 3, dt || 1); const t = this.t, re = V.resp, yaw = E.yaw + Math.sin(t * .23) * .045 * re + this.pt.x * .07 * re, pit = E.pitch + Math.sin(t * .31 + 1) * .014 * re - this.pt.y * .035 * re;
    c.fov = E.fov; const tv = Math.tan(THREE.MathUtils.degToRad(E.fov / 2)), th = tv * c.aspect, sy = Math.sin(yaw), cyw = Math.cos(yaw), sp = Math.sin(pit), cp = Math.cos(pit), der = [cyw, 0, -sy], arr = [-sy * sp, cp, -cyw * sp], atr = [sy * cp, sp, cyw * cp], b = E.b, T = [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2], pts = []; for (let i = 0; i < 8; i++) pts.push([b[i & 1], b[2 + (i >> 1 & 1)], b[4 + (i >> 2 & 1)]]); let D = 10; const dot = (p, q) => (p[0] - T[0]) * q[0] + (p[1] - T[1]) * q[1] + (p[2] - T[2]) * q[2];
    for (let n = 0; n < 4; n++) { D = 0; for (const p of pts) { const pr = dot(p, atr); D = Math.max(D, Math.abs(dot(p, der)) / (th * hw) + pr, Math.abs(dot(p, arr)) / (tv * hh) + pr); } let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { const pr = D - dot(p, atr), x = dot(p, der) / pr, y = dot(p, arr) / pr; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const mx = (x0 + x1) / 2 * D, my = (y0 + y1) / 2 * D; for (let i = 0; i < 3; i++) T[i] += der[i] * mx + arr[i] * my; }
    D *= 1 + Math.sin(t * .19) * .008 * re; D *= V.lejos || 1; c.position.set(T[0] + atr[0] * D, T[1] + atr[1] * D, T[2] + atr[2] * D); c.up.set(0, 1, 0); c.lookAt(T[0], T[1], T[2]); c.setViewOffset(W, H, -cx * W / 2, cy * H / 2, W, H); c.updateMatrixWorld(); this.D = D;
  }
  aPantalla(x, y, z, out = {}) { const v = _v.set(x, y, z).project(this.cam); out.x = (v.x * .5 + .5) * this.mundo.w; out.y = (.5 - v.y * .5) * this.mundo.h; out.atras = v.z > 1; return out; }
  /** Pixel de pantalla de un muñeco/jugador/nodo: 'cabeza' (arriba de la gorra), 'pies' o 'pecho'. */
  donde(i, parte = 'cabeza') { const n = this.nodos?.[i]; if (n && this.modo === 'mapa') return this.aPantalla(n.x, n.y + (parte === 'cabeza' ? 1.5 : parte === 'pecho' ? .6 : -.1), n.z); const a = this.actores.find((q) => q.id === i) || this.actores[i]; if (!a) return null; a.g.getWorldPosition(_w); const e = a.esc; return this.aPantalla(_w.x, _w.y + (parte === 'cabeza' ? 2.05 : parte === 'pies' ? -.05 : 1) * e, _w.z + (parte === 'pies' ? .5 * e : 0)); }

  // ── Actores ──
  _actor({ char, playera, gorra, look, x = 0, y = 0, z = 0, rumbo = 0, esc = 1, padre, id, grande = false, sombra = true, emotes, cae = 0 }) {
    const lod = this.q.id === 'baja' ? 1 : grande ? 0 : this.q.lod, res = grande ? 2 : this.q.tela, m = new Muneco({ char, playera: playera || look?.playera, gorra: gorra || look?.gorra, lod, res }), g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(esc); g.add(m.root); (padre || this.escena).add(g);
    m.yaw = rumbo; const a = { id: id ?? this.actores.length, m, g, x, y, z, esc, rumbo, emotes, prox: 1 + R() * 3, s: {}, vy: 0, h: cae, char: m.char };
    if (sombra) { const p = a.sombra = new THREE.Mesh(_pl(), new THREE.MeshBasicMaterial({ map: manchaTx(), transparent: true, depthWrite: false, opacity: .55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); p.scale.set(1.15, 1, .95); p.position.y = .012; p.renderOrder = 1; g.add(p); }
    if (cae) { m.root.position.y = cae; a.cayendo = true; } this._avisos(a); this.actores.push(a); m.update(.016, { rumbo }); return a;
  }
  _quita(a) { if (a.taza) { sueltaTodo(a.taza); a.taza.traverse((o) => o.material?.dispose?.()); a.taza.removeFromParent(); a.taza = null; } /* cuelga del pecho: si no se suelta aquí, se queda en la tarjeta de video */ a.sombra?.material.dispose(); a.m.dispose(); a.g.removeFromParent(); a.extra?.(); const i = this.actores.indexOf(a); if (i >= 0) this.actores.splice(i, 1); }
  _mueveActor(a, dt) {
    const m = a.m; if (a.cayendo) { if (a.espera > 0) { a.espera -= dt; m.root.visible = false; } else { m.root.visible = true; a.vy -= 34 * dt; a.h += a.vy * dt; if (a.h <= 0) { a.h = 0; a.cayendo = false; m.sq = .62; m.sqv = 3; a.vy = 0; a.g.getWorldPosition(_w); this.fx.onda(_w.x, _w.z, a.color || '#ffffff', 1.5 * a.esc, .34, _w.y + .05); this._polvo(_w.x, _w.y, _w.z, 7, a.esc); this.alAterrizar?.(a.id); } m.root.position.y = a.h; } }
    if (a.vuelve && !m.emote && !(a.mareo > 0) && !a.s.cargando && a.s.tieneGorra !== false) { m.hacer(a.vuelve); a.vuelve = null; }
    if (a.emotes && !a.cayendo) { a.prox -= dt; if (a.prox <= 0) { if (m.emote && m.emote !== a.base) { m.hacer(a.base || null); a.prox = 2.4 + R() * 4; } else if (!this._ocupado(a)) { const e = a.emotes[R() * a.emotes.length | 0]; m.hacer(e); a.prox = e === 'propio' ? duraGesto(m, e) + 2.2 + R() * 3.5 : 1.8 + R() * 1.6; if (e === 'propio') a.vuelve = a.base; } else a.prox = .5; } }
    if (a.sombra) { const k = clamp(1 - m.root.position.y / 3, 0, 1); a.sombra.material.opacity = .55 * k * k; } if (a.mareo > 0) a.mareo -= dt; m.update(dt, { rumbo: a.rumbo, tieneGorra: true, ...a.s, aturdido: a.mareo > 0 }); a.post?.(m, dt); this._mirada(a, dt); if (a.lata?.parent) { a.g.updateMatrixWorld(true); a.lata.quaternion.copy(m.mano.getWorldQuaternion(_q)).invert().multiply(_q2.setFromEuler(_eu.set(.30, m.yaw + this.giroY(a), -.12 + Math.sin(this.t * 27) * .10))); }
  }
  giroY(a) { return a === this.sujeto ? this.piv.rotation.y : 0; }
  _ocupado(a) { return a.mareo > 0 || a === this.sujeto && (this.cambio || this.foco !== 'todo' || this.giro.quieto < 1.2); }
  /** Siguen con la cabeza al ratón (o al último toque), sin torcerse. */
  _mirada(a, dt) {
    const m = a.m; if (a.cayendo || a.mareo > 0 || m.muerto) return; const p = this.pt, on = this.t - (this.ptT ?? -9) < 5 && !(a === this.sujeto && this.foco === 'espalda') ? 1 : 0; let X = 0, Y = 0;
    if (on) { const q = this.donde(a.id, 'cabeza'), w = this.mundo.w, h = this.mundo.h; if (q) { X = clamp(((p.X * .5 + .5) * w - q.x) / h * 1.5, -1, 1); Y = clamp(((p.Y * .5 + .5) * h - q.y) / h * 1.5, -1, 1); } } const k = m.emote && m.emote !== 'pose' ? .35 : 1; a.mx = damp(a.mx || 0, X * k, 5, dt); a.my = damp(a.my || 0, Y * k, 5, dt);
    const c = m.B('head').rotation; c.y += a.mx * .42; c.x += a.my * .24; m.B('chest').rotation.y += a.mx * .10;
  }
  /** Lo que acompaña a cada gesto: chispas, pintura, polvo. */
  _avisos(a) {
    a.m.avisa = (q) => { const m = a.m, e = a.esc, H = (b, dy = 0) => { m.B(b).getWorldPosition(_w); _w.y += dy * e; return _w; }, col = PERSONAJE[a.char]?.color || '#fff', f = this.fx; let p;
      if (q === 'toma-lata') { if (!a.lata) { a.lata = lata('grafiti', .62, false); a.lata.position.set(0, -.10, .05); } m.mano.add(a.lata); } else if (q === 'deja-lata') a.lata?.removeFromParent();
      else if (q === 'rocia') { p = (a.lata || m.mano).getWorldPosition(_w); for (let i = 0; i < f.n(2); i++) f.part.pon({ tipo: 0, x: p.x + (R() - .5) * .04, y: p.y + .22 * e, z: p.z + .20 * e, vx: (R() - .5) * .35, vy: .10 + R() * .25, vz: .9 + R() * .6, s0: .06 * e, s1: (.34 + R() * .22) * e, vida: .75 + R() * .35, color: i ? '#ffffff' : NEON, al: i ? .28 : .62, rot: R() * 6, fr: 2.8 }); }
      else if (q === 'idea') { p = H('head', .95); f.brillos(p.x, p.y, p.z + .2, 7, NEON, .55 * e); } else if (q === 'charco') { p = H('hips'); a.g.getWorldPosition(_w); f.onda(_w.x, _w.z, col, 1.1 * e, .5, _w.y + .04); } else if (q === 'salpica') { a.g.getWorldPosition(_w); this._tinta(_w.x, _w.y + .3, _w.z + .1, col, 14, .6 * e); }
      else if (q === 'estampa') { p = H('chest', -.15); f.brillos(p.x, p.y, p.z + .5 * e, 4, '#ff2f87', .4 * e); } else if (q === 'hilo') { p = H('head', -.1); f.brillos(p.x, p.y, p.z + .4 * e, 5, '#ffd23f', .45 * e); } else if (q === 'despega' || q === 'brinca' || q === 'polvo') { a.g.getWorldPosition(_w); this._polvo(_w.x, _w.y, _w.z - (q === 'polvo' ? .25 * e : 0), q === 'polvo' ? 3 : 6, (q === 'polvo' ? .55 : .8) * e); }
      else if (q === 'tope') { p = H('head', .1); f.onda(p.x, p.z + .5 * e, NEON, .8 * e, .25, p.y); f.brillos(p.x, p.y, p.z + .6 * e, 6, '#ffffff', .5 * e); } else if (q === 'burbuja') { p = H('head', .5); for (let i = 0; i < f.n(3); i++) f.part.pon({ tipo: 0, x: p.x + (R() - .5) * .7 * e, y: p.y, z: p.z + .3 * e, vx: (R() - .5) * .3, vy: .8 + R() * .5, vz: .1, s0: .05 * e, s1: .11 * e, vida: .9 + R() * .4, color: '#bff0ff', al: .8, rot: 0, fr: .6 }); } else if (q === 'orbita') { p = H('chest'); f.brillos(p.x, p.y, p.z + .2, 4, col, .5 * e); }
      if (q !== 'rocia') this.alGesto?.(q, a.char, a.id); };
  }
  /** Escucha toques y clics mientras está montada; ignora botones, listas y hojas. */
  _oye(si) {
    if (!si) { if (this.oye) { for (const [k, f] of this.oye) removeEventListener(k, f, true); this.oye = null; } return; } if (this.oye || typeof window === 'undefined') return; let d = null;
    const libre = (n) => !n?.closest?.('button,a,input,select,textarea,label,[data-a],[data-k],.panel,.hoja,.detalle,#tactil,#hud'), baja = (e) => { d = libre(e.target) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, sube = (e) => { if (!d || !this.escena) return; const q = d; d = null; if (Math.hypot(e.clientX - q.x, e.clientY - q.y) > 12 || performance.now() - q.t > 450) return; const r = this.mundo.canvas.getBoundingClientRect(); this.toca((e.clientX - r.left) * this.mundo.w / (r.width || 1), (e.clientY - r.top) * this.mundo.h / (r.height || 1)); };
    this.oye = [['pointerdown', baja], ['pointerup', sube]]; for (const [k, f] of this.oye) addEventListener(k, f, true);
  }
  /** Toque en (x, y), pixeles CSS. Regresa la parte que tocó: 'gorra' | 'cara' | 'panza' | 'pies' | 'letras' | null. */
  toca(x, y) {
    if (!this.escena) return null; this.puntero(x / this.mundo.w * 2 - 1, y / this.mundo.h * 2 - 1); let gana = null, dm = 1e9; for (const a of this.actores) { if (a.cayendo || !a.m.root.visible) continue; const c = { ...this.donde(a.id, 'cabeza') }, p = { ...this.donde(a.id, 'pies') }, h = p.y - c.y; if (!(h > 8)) continue; const u = (p.y - y) / h, dx = Math.abs(x - (c.x + p.x) / 2) / h; if (u < -.06 || u > 1.08 || dx > (u > .38 ? .36 : .27)) continue; a.g.getWorldPosition(_w); const d = _w.distanceTo(this.cam.position); if (d < dm) { dm = d; gana = { a, u }; } }
    if (!gana) { const L = this.letras; if (L) for (const l of L.L) { const q = this.aPantalla(l.x + L.g.position.x, L.g.position.y, L.g.position.z); if (Math.abs(q.x - x) < this.mundo.h * .07 && Math.abs(q.y - y) < this.mundo.h * .12) { l.v += 3.4; this.alTocar?.('letras'); return 'letras'; } } return null; }
    const { a, u } = gana, m = a.m, parte = u > .74 ? 'gorra' : u > .40 ? 'cara' : u > .15 ? 'panza' : 'pies'; if (a === this.sujeto && this.cambio || a.s.cargando || a.s.tieneGorra === false) return parte; a.toq = (this.t - (a.toqT ?? -9) < 1.1 ? a.toq || 0 : 0) + 1; a.toqT = this.t; a.lata?.removeFromParent();
    if (a.toq >= 5) { a.toq = 0; a.mareo = 1.9; m.hacer(null); } else { m.hacer(`toca-${parte}`); m.sacude(parte === 'panza' || parte === 'cara' ? -5 : 3); } a.prox = a.base ? 1.5 : 3; if (a.base) { a.vuelve = a.base; } this.alTocar?.(parte, a.char, a.id); a.g.getWorldPosition(_w); const e = a.esc; this.fx.brillos(_w.x, _w.y + u * 2.05 * e, _w.z + .5 * e, 4, a.color || PERSONAJE[a.char]?.color || NEON, .45 * e); return parte;
  }
  _polvo(x, y, z, n = 6, e = 1) { for (let i = 0; i < this.fx.n(n); i++) { const a = i / n * TAU + R() * .5; this.fx.part.pon({ tipo: 0, x: x + Math.cos(a) * .3 * e, y: y + .1, z: z + Math.sin(a) * .3 * e, vx: Math.cos(a) * 1.9 * e, vy: .35 + R() * .4, vz: Math.sin(a) * 1.9 * e, s0: .24 * e, s1: .62 * e, vida: .42 + R() * .2, color: '#ffffff', al: .6, rot: R() * 6, fr: 4 }); } }
  _tinta(x, y, z, c, n = 16, e = 1) { for (let i = 0; i < this.fx.n(n); i++) { const a = R() * TAU, v = 1.6 + R() * 2.8; this.fx.gotas.suelta(x + Math.cos(a) * .3, y, z + Math.sin(a) * .3, Math.cos(a) * v * e, 2.4 + R() * 3.4, Math.sin(a) * v * e, (.035 + R() * .06) * e, i % 4 ? c : '#ffffff', 0); } }

  // ── Piezas de estudio ──
  /** Tarima redonda: dos pisos, canto de neón y cinta con letras que gira. */
  _tarima(r, { y = 0, alto = .5, color = '#17161d', cima = '#24222e', neon = NEON, cinta = 'DISEÑADO POR ARTISTAS  ·  HECHO EN MÉXICO  ·  ', fondoCinta = NEON, tinta = NEGRO, padre, escalon = true } = {}) {
    const t = new Taller({ atlas: 64, ao: 0 }), g = new THREE.Group(); if (escalon) t.torno([[0, 0], [r * 1.13, 0], [r * 1.13, alto * .3], [0, alto * .3]], { color, rough: .28, r: .04, seg: 96 }); t.torno([[r, escalon ? alto * .25 : 0], [r, alto], [0, alto]], { color, rough: .3, r: .07, seg: 96 }); t.torno([[r - .16, alto - .02], [r - .18, alto + .012], [0, alto + .012]], { color: cima, rough: .34, r: .01, seg: 96 }); g.add(t.listo()); g.position.y = y;
    const aro = (R0, Y, w, c, f) => { const m = new THREE.Mesh(new THREE.TorusGeometry(R0, w, 8, 128).rotateX(Math.PI / 2), vestir(new THREE.MeshBasicMaterial({ color: new C3(c).multiplyScalar(f) }), { tinte: false, basico: true, rim: 0 })); m.position.y = Y; m.userData.mia = true; g.add(m); return m; };
    const luz = aro(r - .165, alto + .018, .028, neon, 2.6); if (escalon) aro(r * 1.13 + .012, alto * .13, .026, neon, 2.2);
    let banda = null; if (cinta) { const H = 112, F = `italic 900 ${H * .70}px ${TIT}`, l = logoTinta(tinta, 700), lw = l ? H * .60 * l.width / l.height : 0, x0 = lienzoDe(1, 1)[1]; x0.font = F; const lt = x0.measureText(cinta).width, W = Math.ceil(lt + (lw ? lw + 70 : 30)), [c, x] = lienzoDe(W, H); x.fillStyle = fondoCinta; x.fillRect(0, 0, W, H); x.font = F; x.textBaseline = 'middle'; x.fillStyle = tinta; if (l) x.drawImage(l, 0, H * .20, lw, H * .60); x.fillText(cinta, lw ? lw + 40 : 0, H * .54);
      const al = alto * .46, tx = lamina(c, { wrapS: THREE.RepeatWrapping }); tx.repeat.set(Math.max(1, Math.round(TAU * r / (al * W / H))), 1); const m = new THREE.Mesh(new THREE.CylinderGeometry(r + .012, r + .012, al, 128, 1, true), vestir(new THREE.MeshStandardMaterial({ map: tx, roughness: .42 }), { tinte: false, rim: .2 })); m.position.y = alto * .60; m.userData.mia = true; m.receiveShadow = true; g.add(m); banda = m; }
    this.desecha.push(t); (padre || this.escena).add(g); return { g, luz, banda, alto };
  }
  /** Tapa de acrílico negro que refleja a los muñecos (solo calidad alta). r: radio (o [ancho, fondo]); y: altura en el mundo. */
  _espejo(r, y, { x = 0, z = 0, padre, color = '#121118', k = .55 } = {}) {
    const g = Array.isArray(r) ? new THREE.PlaneGeometry(...r) : new THREE.CircleGeometry(r, 96), m = vestir(new THREE.MeshStandardMaterial({ color, roughness: .32, envMapIntensity: .55 }), { tinte: false, rim: 0 }), d = new THREE.Mesh(g.rotateX(-Math.PI / 2), m); d.position.set(x, y, z); d.receiveShadow = true; d.userData.mia = true; (padre || this.escena).add(d); if (!this.q.post || this.q.id !== 'alta') return d;
    const E = this.espejo ??= { y, tex: new THREE.Matrix4(), cam: new THREE.PerspectiveCamera(), rt: null, discos: [], u: { eT: { value: null }, eM: { value: null }, eK: { value: 0 } } }; E.discos.push(d); E.u.eM.value = E.tex; E.kf = k; const prev = m.onBeforeCompile;
    m.onBeforeCompile = (s) => { prev(s); Object.assign(s.uniforms, E.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 eM; varying vec4 vE;').replace('#include <project_vertex>', '#include <project_vertex>\nvE = eM * modelMatrix * vec4(transformed, 1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D eT; uniform float eK; varying vec4 vE;').replace('#include <opaque_fragment>', `{ vec2 q = vE.xy / vE.w; vec3 rr = vec3(0.); for (int i = 0; i < 9; i++) { float a = float(i) * 2.4, ra = sqrt((float(i) + .5) / 9.) * .0045; rr += min(texture2D(eT, q + vec2(cos(a), sin(a)) * ra).rgb, vec3(3.)); } rr /= 9.; float fr = .34 + .66 * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.); outgoingLight += rr * fr * eK; }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'espejo'; return d;
  }
  _dibujaEspejo() {
    const E = this.espejo; if (!E) return; const r = this.r, c = this.cam, W = Math.max(2, Math.round(this.mundo.w * this.mundo.d * .5)), H = Math.max(2, Math.round(this.mundo.h * this.mundo.d * .5)); if (!E.rt || E.rt.width !== W || E.rt.height !== H) { E.rt?.dispose(); E.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 2 }); E.u.eT.value = E.rt.texture; } if (!this.sol.shadow.map && this.q.sombra) return;
    const v = E.cam, y = E.y, dir = c.getWorldDirection(_v).clone(); v.position.set(c.position.x, 2 * y - c.position.y, c.position.z); v.up.set(0, 1, 0).applyQuaternion(c.quaternion); v.up.y *= -1; v.lookAt(v.position.x + dir.x, v.position.y - dir.y, v.position.z + dir.z); v.updateMatrixWorld(); v.projectionMatrix.copy(c.projectionMatrix); const e = v.projectionMatrix.elements; e[8] *= -1;
    E.tex.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const p = new THREE.Plane().setFromNormalAndCoplanarPoint(_w.set(0, 1, 0), new V3(0, y - .004, 0)).applyMatrix4(v.matrixWorldInverse), C = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), q = new THREE.Vector4((Math.sign(C.x) + e[8]) / e[0], (Math.sign(C.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); C.multiplyScalar(2 / C.dot(q)); e[2] = C.x; e[6] = C.y; e[10] = C.z + 1; e[14] = C.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const a = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; E.discos.forEach((d) => { d.visible = false; }); r.setRenderTarget(E.rt); r.clear(); r.render(this.escena, v); r.setRenderTarget(null); E.discos.forEach((d) => { d.visible = true; }); r.shadowMap.autoUpdate = a; E.u.eK.value = E.kf;
  }
  /** «INKCAP» en 3D por capas (letra + respaldo). Regresa las 6 letras sueltas para animarlas. */
  _letras(w, { color = NEON, respaldo = '#17161d', grueso = .62, pos = [0, 0, 0] } = {}) {
    const g = new THREE.Group(); g.position.set(...pos); const L = LETRAS.map((l) => { const e = (p, d) => crece(p, d).map(([x, y]) => [x * w, y * w]), xs = l.c.map((p) => p[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2 * w, t = new Taller({ atlas: 64, ao: 0 }); t.placa(e(l.c, .0075), grueso, { huecos: l.h.map((h) => e(h, -.0045)), r: .05, color: respaldo, rough: .3, pos: [-cx, 0, 0] }); t.placa(e(l.c, -.0035), .16, { huecos: l.h.map((h) => e(h, .002)), r: .075, color, rough: .2, pos: [-cx, 0, grueso / 2 + .05] }); const q = t.listo(); q.position.x = cx; g.add(q); this.desecha.push(t); return { g: q, x: cx, v: 0, s: 0 }; }); this.escena.add(g); return { g, L };
  }
  /** Gotas de tinta brillosas flotando. */
  _gotas(lista) {
    const g = new THREE.SphereGeometry(1, 28, 20), n = lista.length, m = new THREE.InstancedMesh(g, vestir(new THREE.MeshStandardMaterial({ roughness: .1, metalness: 0, envMapIntensity: 1.5 }), { tinte: false, rim: .8 }), n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.castShadow = true; m.userData.mia = true; m.frustumCulled = false; lista.forEach((o, i) => m.setColorAt(i, new C3(o.c))); this.escena.add(m);
    const pon = (t) => { lista.forEach((o, i) => { const f = o.f ?? i * 1.7, y = o.y + Math.sin(t * .7 + f) * .10, q = 1 + Math.sin(t * 1.9 + f) * .06; _m.compose(_v.set(o.x + Math.sin(t * .31 + f) * .06, y, o.z), _q.identity(), _w.set(o.r / Math.sqrt(q), o.r * q, o.r / Math.sqrt(q))); m.setMatrixAt(i, _m); }); m.instanceMatrix.needsUpdate = true; }; pon(0); this.pasos.push((dt, t) => pon(t)); return m;
  }
  _gorrasFlotan(lista) { const G = lista.map((o, i) => { const g = hacerGorra(o.id, { lod: o.e > 1.3 ? 0 : this.q.lod, W: 1024 }); g.scale.setScalar(o.e); this.escena.add(g); return { g, ...o, f: i * 2.1 }; }); this.gorrasF = (this.gorrasF || []); const pon = (t) => { for (const o of G) { o.g.position.set(o.x + Math.sin(t * .37 + o.f) * .08, o.y + Math.sin(t * .8 + o.f) * .13, o.z); o.g.rotation.set((o.rx ?? .3) + Math.sin(t * .5 + o.f) * .12, (o.ry ?? 0) + (o.gira ?? .35) * (o.gira === 0 ? 0 : t) + Math.sin(t * .4 + o.f) * .2, (o.rz ?? .15) + Math.cos(t * .45 + o.f) * .1); } }; pon(0); this.pasos.push((dt, t) => pon(t)); this.sueltas = [...(this.sueltas || []), ...G.map((o) => o.g)]; return G; }
  _resplandor(x, y, z, w, h, c, al = .5) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: haloTx(), color: c, transparent: true, opacity: al, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.userData.mia = true; m.renderOrder = 1; this.escena.add(m); return m; }

  // ── PORTADA ──
  _portada(op) {
    this.uc.uFoco.value.set(0, 1.5, 8, .85); const ta = this._tarima(4.1, { alto: .62 }), y = .64; this._espejo(3.89, y - .004); this.pasos.push((dt) => { ta.banda.rotation.y += dt * .10; });
    // aro de neón y letras
    const aro = new THREE.Mesh(new THREE.TorusGeometry(3.75, .07, 12, 160), vestir(new THREE.MeshBasicMaterial({ color: new C3('#ff2f87').multiplyScalar(2.6) }), { tinte: false, basico: true, rim: 0 })); aro.position.set(0, 3.5, -3.7); aro.userData.mia = true; this.escena.add(aro); this._resplandor(0, 3.5, -3.8, 15, 15, '#ff2f87', .42);
    const le = this._letras(8.1, { pos: [0, 4.42, -2.3] }); this.letras = le;
    // la crew
    const P = op.protagonista || { char: 'lienzo' }, crew = op.crew || [{ char: 'osote' }, { char: 'michi' }, { char: 'gotita' }, { char: 'cabrito' }], pos = [[-1.72, -.15, .30], [1.72, -.10, -.30], [-3.15, -1.15, .5], [3.2, -1.05, -.5]];
    const h = this._actor({ ...P, y, z: 1.55, esc: 1.62, grande: true, id: 0 }); h.base = 'pose'; h.m.hacer('pose'); this.heroe = h;
    crew.slice(0, 4).forEach((c, i) => { const a = this._actor({ ...c, x: pos[i][0], z: pos[i][1], y, rumbo: pos[i][2], esc: i < 2 ? 1.55 : 1.5, id: i + 1, emotes: [['propio', 'saludo', 'risa'], ['propio', 'saludo', 'baile'], ['propio', 'baile', 'victoria'], ['propio', 'enojo', 'risa']][i] }); a.prox = 2 + i * 1.7 + R(); a.base = [null, 'pose', null, null][i]; if (a.base) a.m.hacer(a.base); });
    this._gorrasFlotan([{ id: 'inkcap-roja', x: -5.15, y: 3.75, z: -1.9, e: 1.25, ry: .5, gira: .25 }, { id: 'sarape', x: 5.2, y: 3.7, z: -1.9, e: 1.2, ry: -.6, gira: -.3 }, { id: 'neon', x: 3.9, y: 6.0, z: -3.2, e: 1.15, ry: 2, gira: .3 }, { id: 'inkcap-jaspe', x: -3.7, y: 6.1, z: -3.4, e: 1.1, ry: 1, gira: -.25 }]);
    this._gotas([[-5.2, 1.9, -1.8, .26, '#19c8ff'], [-4.9, 1.35, -1.2, .12, '#19c8ff'], [5.15, 1.7, -1.4, .22, '#ff2f87'], [5.45, 2.3, -1.9, .12, '#ff2f87'], [-2.2, 6.55, -3, .17, NEON], [2.0, 6.45, -3, .24, '#ff9a1f'], [1.55, 6.1, -2.7, .10, '#ff9a1f'], [-5.35, 4.9, -3, .16, '#ff9a1f'], [5.3, 4.75, -3, .15, '#19c8ff']].map(([x, Y, z, r, c]) => ({ x, y: Y, z, r, c })));
    this._bumeran();
    this.caja = [-4.15, 4.15, .15, 5.75, -1.4, 1.4]; this.vista = { yaw: -.12, pitch: .055, resp: 1, fov: 27 }; this.mundo.post.u.desenf.value = .3;
  }
  /** Lienzo lanza su gorra: da la vuelta por atrás de las letras y le regresa a la mano. */
  _bumeran() {
    const h = this.heroe, e = h.esc; let est = 0, t = 0, g = null, ult = null; const cur = new THREE.CatmullRomCurve3([[.75, 1.75, .3], [3.2, 2.7, .9], [5.3, 4.2, -1.8], [2.6, 5.5, -4.6], [-2.4, 5.6, -4.6], [-5.2, 4.3, -1.8], [-3.2, 2.8, 1.2], [-.35, 2.35, .7]].map((p) => new V3(p[0], p[1] + .3, p[2] + h.z * .6)));
    this.pasos.push((dt) => {
      t += dt; if (est === 0 && t > (this.primera ? 7.5 : 3.2)) { est = 1; t = 0; this.primera = 1; h.m.hacer(null); }
      else if (est === 1) { h.s = { cargando: true, carga: Math.min(1, t / .7) }; h.rumbo = .35; if (t > .85) { est = 2; t = 0; h.s = { tieneGorra: false }; h.m.evento('lanza'); g = hacerGorra(h.m.gorraId, { lod: this.q.lod }); g.scale.setScalar(e * .95); this.escena.add(g); this.alLanzar?.(); ult = null; } }
      else if (est === 2) { const k = Math.min(1, t / 2.1), p = cur.getPointAt(k); g.position.copy(p); g.rotation.set(.25, t * 19, Math.sin(k * TAU) * .35, 'ZXY'); this.estelas.punto(1, p.x, p.y + .05, p.z, _neon, .30 * e); h.rumbo = lerp(.35, -.25, k); this.letras?.L.forEach((l) => { if (ult && p.z < -3 && (l.x - ult.x) * (l.x - p.x) <= 0) l.v += 2.2; }); ult = p; if (k >= 1) { g.removeFromParent(); g.children.forEach((m) => m.material.dispose()); g = null; est = 3; t = 0; h.s = {}; h.m.evento('atrapa'); h.m.sacude(4); this.fx.brillos(p.x, p.y, p.z, 8, NEON, .5 * e); this.alAtrapar?.(); } }
      else if (est === 3) { h.rumbo = damp(h.rumbo, 0, 6, dt); if (t > .7) { est = 0; t = 0; h.m.hacer('pose'); } }
      for (const l of this.letras?.L || []) { l.v += (-l.s * 90 - l.v * 9) * dt; l.s += l.v * dt; l.g.position.y = l.s * .9; l.g.scale.y = 1 + l.s * .25; }
    });
  }

  // ── PERSONAJE y ROPA ──
  _pedestal(op, ropa) {
    this.sombraDe(2.7); this.ropa = ropa; const ta = this.ped = this._tarima(1.22, { alto: .34, cinta: ropa ? 'WWW.INKCAP.COM.MX  ·  ' : 'DISEÑADO POR ARTISTAS  ·  ' }), y = .358; this._espejo(1.05, y - .002, { k: .62 }); this.piso = y; this.piv = new THREE.Group(); this.piv.position.y = y; this.escena.add(this.piv); this.giro = { a: 0, v: 0, obj: 0, quieto: 9, vaiven: 0 };
    this.look = { char: op.char || 'lienzo', playera: op.playera, gorra: op.gorra }; this.rastroId = op.rastro || 'tinta'; this.sujeto = this._actor({ ...this.look, padre: this.piv, grande: true, id: 0, emotes: ropa ? ['pose', 'pose', 'saludo', 'propio'] : ['propio', 'pose', 'propio', 'saludo'] }); this.sujeto.prox = ropa ? 6 : 1.6; this.cambio = null; this.sigue = null; this.uc.uFoco.value.set(0, -3.2, 5.2, .62); if (op.rotulo !== false) this._rotulo(this._nombre(this.look.char));
    this._gotas([[1.42, 1.75, -.7, .085, 1], [1.56, 1.52, -.55, .04, 1], [-1.38, 1.05, -.6, .07, 0], [-1.52, 1.28, -.75, .035, 0], [1.5, .82, -.5, .055, 0], [-1.3, 1.98, -.9, .05, 1]].map(([x, Y, z, r, c]) => ({ x, y: Y, z, r, c: c ? NEON : '#ffffff' })));
    this.pasos.push((dt) => {
      const G = this.giro; G.quieto += dt; const base = this.foco === 'espalda' || this.foco === 'vuelta' ? Math.PI : 0; if (G.quieto < .06) { /* lo están girando */ } else { G.a += G.v * dt; G.v *= Math.exp(-2.6 * dt); if (G.quieto > 2.6) { G.vaiven = Math.min(1, G.vaiven + dt * .5); const o = base + Math.sin(this.t * .55) * .30 * G.vaiven, d = difAng(G.a, o); G.v += (d * 7 - G.v * 4) * dt; } else G.vaiven = 0; }
      const a = this.sujeto; a.m.res2.v -= G.v * dt * 26; this.piv.rotation.y = G.a + (this.cambio?.extra || 0); ta.g.rotation.y = G.a; if (ta.banda) ta.banda.rotation.y += dt * .12; if (this.cambio) this._pasoCambio(dt);
    });
    this.enfoca(op.enfoca || 'todo', true);
  }
  _personaje(op) { this._pedestal(op, false); }
  _ropa(op) { this._pedestal(op, true); this._vueltas(); }
  /** Pestaña de rastros: avienta su gorra, le da dos vueltas soltando lo que traiga y al atraparla truena el remate. */
  _vueltas() {
    let est = 0, t = 0, m = {}, g = null; const y = this.piso, col = new C3(COLORES[0].css), cur = new THREE.CatmullRomCurve3([[1.12, 1.02, .55], [1.02, 1.30, -.75], [0, 1.55, -1.35], [-1.02, 1.42, -.75], [-1.12, 1.08, .55], [0, .72, 1.25]].map(([a, b, c]) => new V3(a, b + y, c)), true), en = (k) => cur.getPointAt(((k % 1) + 1) % 1);
    const guarda = () => { if (g) { g.removeFromParent(); g.children.forEach((q) => q.material.dispose()); this.sueltas = (this.sueltas || []).filter((q) => q !== g); g = null; } if (this.sujeto) this.sujeto.s = {}; est = 0; t = 0; m = {}; };
    this.otroRastro = (ya) => { if (est !== 2) t = ya ? 9 : Math.max(t, .5); this.rastros.limpia(); };
    this.pasos.push((dt) => {
      this.rastros.update(dt, this.cam); const a = this.sujeto; if (!a) return; if (this.foco !== 'rastro' || this.cambio) { if (est) guarda(); return; } t += dt; a.prox = Math.max(a.prox, 1);
      if (est === 0 && t > .9) { est = 1; t = 0; a.m.hacer(null); } else if (est === 1) { a.s = { cargando: true, carga: Math.min(1, t / .4) }; if (t > .5) { est = 2; t = 0; a.s = { tieneGorra: false }; a.m.evento('lanza'); g = hacerGorra(a.m.gorraId, { lod: this.q.lod }); g.scale.setScalar(.62); this.escena.add(g); (this.sueltas ||= []).push(g); this.alLanzar?.(); m = {}; } }
      else if (est === 2) { const V = 2, k = t / 1.55, p = en(k - .04), q = en(k), e = Math.min(1, k * 7), f = Math.max(0, (k - V + .12) / .12), X = lerp(lerp(.42, q.x, e), .30, f), Y = lerp(lerp(y + 1.0, q.y, e), y + 1.05, f), Z = lerp(lerp(.3, q.z, e), .45, f); g.position.set(X, Y, Z); g.rotation.set((q.z - p.z) * .7, t * 19, -(q.x - p.x) * .7, 'ZXY'); this.estelas.punto(1, X, Y + .03, Z, col, .21); this.rastros.vuela(m, this.rastroId, X, Y, Z, col, .78); if (k >= V) { const n = this.rastroId; guarda(); est = 3; a.m.evento('atrapa'); a.m.sacude(4); this.rastros.remata(n, .15, .5, 0, .3, col, .8, y + .9); this.alAtrapar?.(); } }
      else if (est === 3 && t > 1.2) { est = 0; t = .2; a.m.hacer('pose', 2); }
    });
  }
  _nombre(c) { return (this.op.rotulo && this.op.rotulo !== true ? this.op.rotulo : PERSONAJE[c]?.nombre || c).toUpperCase(); }
  /** Nombre gigante tono sobre tono en el fondo. */
  _rotulo(txt) {
    if (!this.rot) { const [c, x] = lienzoDe(2048, 1024), t = lamina(c, { wrapS: THREE.RepeatWrapping }), m = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 4.8), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .16, toneMapped: false })); m.position.set(0, 1.86, -3.6); m.scale.setScalar(this.vertical ? .66 : 1); m.userData.mia = true; this.escena.add(m); this.rot = { c, x, t, m, u: t.offset }; }
    const { x, t } = this.rot; x.clearRect(0, 0, 2048, 1024); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; let px = 420; x.font = `italic 900 ${px}px ${TIT}`; const w = x.measureText(txt).width; px = Math.min(430, px * 1060 / w); x.font = `italic 900 ${px}px ${TIT}`; x.fillStyle = x.strokeStyle = '#ffffff'; x.fillText(txt, 1024, 520); x.lineWidth = 6; x.globalAlpha = .7; x.strokeText(txt, 1024, 520 - px * .80); x.strokeText(txt, 1024, 520 + px * .80); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out'; for (const [a, b] of [[0, 230], [1024, 790]]) { const g = x.createLinearGradient(0, a, 0, b); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, Math.min(a, b), 2048, Math.abs(a - b)); } x.globalCompositeOperation = 'source-over'; t.needsUpdate = true; t.offset.x = 0;
  }
  /** Cambia de personaje, playera o gorra con brinco, giro y polvo de tinta. */
  pon(n = {}) {
    if (!this.sujeto) return this; if (n.rastro && n.rastro !== this.rastroId) { this.rastroId = this.op.rastro = n.rastro; this.otroRastro?.(); } const L = this.look, m = { char: n.char || L.char, playera: n.playera ?? (n.char && n.char !== L.char ? undefined : L.playera), gorra: n.gorra ?? (n.char && n.char !== L.char ? undefined : L.gorra) }; if (m.char === L.char && m.playera === L.playera && m.gorra === L.gorra) return this;
    this.look = m; Object.assign(this.op, m); if (this.cambio) { this.cambio.look = m; return this; } this.cambio = { t: 0, look: m, hecho: false, extra: 0 }; this.sujeto.m.hacer(null); this.sujeto.mareo = 0; this.sujeto.m.sacude(-6); return this;
  }
  _pasoCambio(dt) {
    const c = this.cambio, a = this.sujeto; c.t += dt; const A = .12, S = .24, B = .22, t = c.t; // agacharse · subir · bajar
    if (t < A) return; const k = (t - A) / (S + B), h = .72; if (!c.hecho && t >= A + S * .8) { c.hecho = true; const nuevo = c.look.char !== a.char, y = a.m.root.position.y, col = PERSONAJE[c.look.char]?.color || '#fff'; if (nuevo) { a.m.dispose(); a.m = new Muneco({ ...c.look, lod: this.q.id === 'baja' ? 1 : 0, res: 2 }); a.char = a.m.char; this._avisos(a); a.g.add(a.m.root); a.m.root.position.y = y; if (this.op.rotulo !== false) { this.tm = temaDe(this.op.temaFijo || TEMA_DE[a.char] || col); this._rotulo(this._nombre(a.char)); } if (!this.op.temaFijo) this.tema(TEMA_DE[a.char] || col, .35); } else a.m.vestir(c.look); c.puso = { ...c.look }; this._tinta(0, this.piso + y + .7, 0, nuevo ? col : NEON, nuevo ? 26 : 14); this.fx.humo(0, this.piso + y + .6, .2, nuevo ? 7 : 4, '#ffffff', .55, 1.4); this.alCambiar?.({ ...c.look }); }
    if (k < 1) { a.m.root.position.y = Math.sin(k * Math.PI) * h; c.extra = facil(k) * TAU; return; }
    a.m.root.position.y = 0; c.extra = 0; a.m.sq = .66; a.m.sqv = 2.5; this._polvo(0, this.piso, 0, 8); this.fx.onda(0, 0, NEON, 1.5, .32, this.piso + .03); this.cambio = null; this.alAterrizar?.(0); a.m.hacer('pose', 2.2); a.prox = this.ropa ? 7 : 2.4; if (c.puso.char !== this.look.char || c.puso.playera !== this.look.playera || c.puso.gorra !== this.look.gorra) { const L = this.look; this.look = c.puso; this.pon(L); }
  }
  /** Girar con el dedo o el ratón: dx en pixeles CSS (con inercia al soltar). */
  gira(dx) { const G = this.giro; if (!G) return this; const d = dx * .0095; G.a += d; G.v = clamp(lerp(G.v, d * 60, .4), -14, 14); G.quieto = 0; return this; }
  emote(e, dur = 2.6, i = 0) { const a = this.sujeto || this.actores.find((q) => q.id === i) || this.actores[0]; a?.m.hacer(e, dur); if (a) a.prox = dur + 2 + R() * 2; return this; }
  enfoca(k = 'todo', ya) {
    this.foco = this.op.enfoca = k; const F = this.ropa ? { todo: [[-.78, .78, -.16, 2.06, -.45, .45], .03, .09, 26], gorra: [[-.56, .56, .98, 1.86, -.45, .62], .34, .24, 24], playera: [[-.52, .52, .28, 1.12, -.25, .35], .14, .02, 24], espalda: [[-.55, .55, .26, 1.16, -.35, .25], -.12, .05, 24], rastro: [[-1.24, 1.24, -.06, 1.98, -.9, 1.1], 0, .36, 26] } : { todo: [[-.95, .95, -.50, 2.10, -.5, .9], 0, .075, 26], gorra: [[-.6, .6, .95, 1.95, -.45, .62], .3, .2, 26], playera: [[-.6, .6, .2, 1.2, -.3, .35], .1, .02, 26], espalda: [[-.6, .6, .2, 1.25, -.35, .3], -.1, .05, 26] }, [b, yaw, pitch, fov] = F[k] || F.todo, y = this.piso;
    const cuerpo = k === 'todo' || k === 'vuelta'; if (k === 'rastro') this.otroRastro?.(true); const an = this.vertical && cuerpo ? 1.42 : 1; this.caja = [b[0] * an, b[1] * an, b[2] + y, b[3] + y, b[4], b[5]]; this.vista = { ...this.vista, yaw, pitch, fov, resp: cuerpo ? .8 : .5 }; if (this.giro) { this.giro.quieto = 9; this.giro.vaiven = cuerpo ? .6 : .15; } if (ya) this.enc = null; return this;
  }

  // ── CREW (sala de espera) ──
  _crew(op) { this.uc.uFoco.value.set(0, 0, 9, .5); this.cj = new Map(); this.lugares = op.lugares || 0; this.pucks = []; this.recien = true; this.pasos.push((dt) => this._pasoCrew(dt)); this.jugadores(op.jugadores || [], true); }
  _formacion(n) { // la mejor cuadrícula para la forma de la zona: que los muñecos se vean lo más grande posible
    const Z = this._zona(), asp = (Z[2] - Z[0]) * this.mundo.w / ((Z[3] - Z[1]) * this.mundo.h), ancho = (c, f) => f > 1 ? 1.74 : n > 5 ? 1.5 : 1.62; let cols = n, mejor = 0; for (let c = 1; c <= n; c++) { const f = Math.ceil(n / c), k = Math.min(asp / (c * ancho(c, f) + .1), 1 / (2.4 + (f - 1) * 2.02)) * .86 ** (f - 1); if (f < 4 && k > mejor + 1e-6) { mejor = k; cols = c; } }
    const fil = Math.ceil(n / cols), out = [], sep = ancho(cols, fil); for (let i = 0; i < n; i++) { const f = Math.floor(i / cols), en = Math.min(cols, n - f * cols), k = i - f * cols - (en - 1) / 2; out.push({ x: k * sep, y: f * 2.02, z: -f * 1.2 - (fil > 1 ? 0 : k * k * .05) }); } out.filas = fil; out.cols = cols; return out;
  }
  _gradas(fil, cols) { // repisas negras con el logo tono sobre tono y filo de neón
    const k = fil > 1 ? `${fil}x${cols}` : ''; if ((this.gk || '') === k) return; this.gk = k; if (this.grada) { this.grada.raiz.removeFromParent(); this.grada.dispose(); this.desecha.splice(this.desecha.indexOf(this.grada), 1); this.grada = null; } if (!k) return;
    const t = this.grada = new Taller({ atlas: 1024, ao: 0 }), w = cols * 1.74 + .34; for (let f = 1; f < fil; f++) { const y0 = (f - 1) * 2.02, zc = -f * 1.2 - .15, zf = zc + .85; t.caja(w, 2.0, 1.7, { pos: [0, y0, zc], color: '#1b1a24', rough: .34, r: .09 }); t.caja(w - .1, .045, .03, { pos: [0, y0 + 1.86, zf + .004], color: NEON, mat: 'luz', fuerza: 2.2, r: .012 });
      t.pinta(w - .3, 1.5, (c, W, H) => { c.fillStyle = '#1b1a24'; c.fillRect(0, 0, W, H); for (let a = 0; a < 5; a++) for (let b = -1; b < 9; b++) logo(c, (a + b) % 3 ? '#252332' : '#2e2b40', b * 118 + (a % 2) * 59, a * 34 + 14, 92); }, { pos: [0, y0 + .98, zf + .006], px: 70, rough: .4 }); }
    this.escena.add(t.listo()); this.desecha.push(t);
  }
  /** Lista completa cada vez: los nuevos caen del cielo, los que se van hacen puf, los que cambian brincan. */
  jugadores(l = [], ya) {
    if (this.modo !== 'crew') return this; this.op.jugadores = l; const n = Math.max(l.length, this.lugares, 1), F = this._formacion(n), vis = new Set(); let xs = 0, ys = 0, zs = 0; for (const f of F) { xs = Math.max(xs, Math.abs(f.x)); ys = Math.max(ys, f.y); zs = Math.min(zs, f.z); } this.caja = [-xs - .86, xs + .86, .02, ys + 2.3, zs - .4, .62]; if (this.recien) this.enc = null; this.vista = { yaw: 0, pitch: F.filas > 1 ? .10 : .12, resp: .8, fov: n > 5 && F.filas < 2 ? 22 : 25 }; this.sombraDe(Math.max(4, xs + 2.2)); if (ya) this.enc = null;
    this._gradas(F.filas, F.cols); while (this.pucks.length < n) this.pucks.push(this._puck()); this.pucks.forEach((p, i) => { p.f = F[i]; p.g.visible = i < n; if ((!p.puesto || this.recien) && F[i]) { p.g.position.set(F[i].x, F[i].y, F[i].z); p.puesto = true; } });
    l.forEach((j, i) => {
      vis.add(i); const look = { char: j.char || 'lienzo', playera: j.look?.playera, gorra: j.look?.gorra }, k = `${look.char}|${look.playera}|${look.gorra}`, c = this.cj.get(i); const p = this.pucks[i]; p.color.set(j.color || '#ffffff'); p.pinta(j.nombre || '', j.color || '#fff', !!j.listo);
      if (!c) { const a = this._actor({ ...look, padre: p.g, y: .24, id: i, grande: n <= 3, cae: 6, emotes: ['saludo', 'propio', 'baile', 'propio'] }); a.color = j.color; a.espera = ya ? i * .13 : 0; this.cj.set(i, { a, k, listo: false }); }
      else if (c.k !== k) { c.k = k; const [y, vy] = [c.a.m.root.position.y, c.a.vy]; c.a.m.dispose(); c.a.m = new Muneco({ ...look, lod: this.q.id === 'baja' ? 1 : n <= 3 ? 0 : this.q.lod, res: n <= 3 ? 2 : this.q.tela }); c.a.char = c.a.m.char; this._avisos(c.a); c.a.g.add(c.a.m.root); c.a.m.root.position.y = y; c.a.vy = Math.max(vy, 0) + 5; c.a.h = Math.max(.01, y); c.a.cayendo = true; c.a.giraX = TAU; p.g.getWorldPosition(_w); this._tinta(_w.x, _w.y + 1, _w.z, j.color, 16); this.fx.humo(_w.x, _w.y + .9, _w.z + .2, 5, '#fff', .55, 1.4); this.alCambiar?.(j); }
      const q = this.cj.get(i); q.a.color = j.color; if (!!j.listo !== q.listo) { q.listo = !!j.listo; p.listo = q.listo; q.a.emotes = q.listo ? ['victoria', 'baile'] : ['saludo', 'propio', 'baile', 'propio']; q.a.base = q.listo ? 'pose' : null; q.a.m.hacer(q.listo ? 'victoria' : null); q.a.prox = 1.5; if (q.listo) { p.g.getWorldPosition(_w); this.fx.brillos(_w.x, _w.y + 1.2, _w.z + .4, 8, j.color, .8); this.fx.onda(_w.x, _w.z, j.color, 1.5, .35, _w.y + .27); q.a.m.sacude(4); } }
    });
    for (const [i, c] of this.cj) if (!vis.has(i)) { c.a.g.getWorldPosition(_w); this.fx.humo(_w.x, _w.y + .7, _w.z + .2, 10, '#ffffff', .7, 1.8); this._quita(c.a); this.cj.delete(i); const p = this.pucks[i]; p.listo = false; p.color.set('#8f88c0'); p.pinta('', '#8f88c0', false); } this.pucks.forEach((p, i) => { p.vacio = !vis.has(i); }); return this;
  }
  _puck() {
    const g = new THREE.Group(), t = new Taller({ atlas: 64, ao: 0 }), color = new C3('#8f88c0'); t.torno([[0, 0], [.70, 0], [.66, .24], [0, .24]], { color: '#1a1922', rough: .28, r: .045, seg: 56 }); g.add(t.listo()); this.desecha.push(t); const lm = vestir(new THREE.MeshBasicMaterial({ color }), { tinte: false, basico: true, rim: 0 }), aro = new THREE.Mesh(new THREE.TorusGeometry(.585, .024, 8, 72).rotateX(Math.PI / 2), lm); aro.position.y = .245; aro.userData.mia = true; g.add(aro);
    const dm = new THREE.Mesh(new THREE.CircleGeometry(.57, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTx(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 })); dm.position.y = .247; dm.userData.mia = true; g.add(dm);
    const [c, x] = lienzoDe(512, 128), tx = lamina(c), pl = new THREE.Mesh(new THREE.PlaneGeometry(1.24, .31), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false })); pl.position.set(0, .15, .76); pl.rotation.x = -.42; pl.userData.mia = true; pl.renderOrder = 5; g.add(pl); this.escena.add(g); let ult = '';
    const o = { g, color, aro: lm, disco: dm, placa: pl, listo: false, vacio: true, f: null, pinta(nom, col, listo) { const k = nom + col + listo; if (k === ult) return; ult = k; x.clearRect(0, 0, 512, 128); if (nom) { x.save(); x.translate(256, 64); x.transform(1, 0, -.14, 1, 0, 0); x.font = `italic 900 78px ${TIT}`; const w = Math.min(440, x.measureText(nom.toUpperCase()).width + 56 + (listo ? 60 : 0)); x.fillStyle = '#0b0b0d'; x.beginPath(); x.roundRect(-w / 2 - 8, -52, w + 16, 104, 18); x.fill(); x.fillStyle = listo ? col : '#f6f4ee'; x.beginPath(); x.roundRect(-w / 2, -44, w, 88, 12); x.fill(); x.fillStyle = '#0b0b0d'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nom.toUpperCase(), listo ? -28 : 0, 5, w - 40 - (listo ? 60 : 0)); if (listo) { x.lineWidth = 13; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#0b0b0d'; x.beginPath(); x.moveTo(w / 2 - 66, 2); x.lineTo(w / 2 - 50, 20); x.lineTo(w / 2 - 24, -20); x.stroke(); } else { x.fillStyle = col; x.fillRect(-w / 2 + 14, 32, w - 28, 8); } x.restore(); } else { x.font = `900 92px ${TIT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText('+', 256, 70); } tx.needsUpdate = true; } }; o.pinta('', '#8f88c0', false); return o;
  }
  _pasoCrew(dt) { if (this.cj.size) this.recien = false; /* la primera acomodada es de golpe; después se recorren */
    this.pucks.forEach((p, i) => { if (!p.f) return; const q = p.g.position, F = p.f; q.x = damp(q.x, F.x, 7, dt); q.y = damp(q.y, F.y, 7, dt); q.z = damp(q.z, F.z, 7, dt); const b = p.vacio ? .9 : p.listo ? 2.6 + Math.sin(this.t * 5 + i) * .5 : 1.7; p.aro.color.copy(p.color).multiplyScalar(b); p.disco.material.color.copy(p.color); p.disco.material.opacity = p.vacio ? .16 : p.listo ? .75 : .34; const c = this.cj.get(i); if (c?.a.giraX) { c.a.giraX = Math.max(0, c.a.giraX - dt * 16); c.a.m.eje.rotation.y = c.a.giraX; } });
  }

  // ── RESULTADO ──
  _resultado(op) {
    this.uc.uFoco.value.set(0, 1.6, 8, .9); this.sombraDe(6.4); const O = (op.orden || []).map((o, i) => ({ lugar: i + 1, ...o })), gan = O.filter((o) => o.lugar === 1), otros = O.filter((o) => o.lugar !== 1), t = this.taller = new Taller({ atlas: 1024, ao: 0 }), equipo = gan.length > 1, an = equipo ? Math.max(2.3, gan.length * 1.5 + .4) : 2.1, foro = this.vertical && otros.length > 2, Y = foro ? 2.0 : 0; this.hemi.intensity = .95;
    const blo = (x, z, w, h, d, n, col, tin) => { t.caja(w, h - .06, d, { pos: [x, Y, z], color: '#17161d', rough: .3, r: .07 }); t.caja(w + .06, .12, d + .06, { pos: [x, Y + h - .12, z], color: col, rough: .3, r: .04 }); t.pinta(w * .86, h * .74, (c, W, H) => { c.fillStyle = col; c.beginPath(); c.roundRect(0, 0, W, H, 9); c.fill(); texto(c, n, W / 2, H * .56, Math.min(H * 1.12, W * .9), tin); }, { pos: [x, Y + h * .455, z + d / 2 + .006], px: 170, rough: .4 }); };
    blo(0, 0, an, 1.55, 1.7, '1', NEON, NEGRO); const s2 = otros[0], s3 = otros[1], dx = an / 2 + .98, par = s3 && s3.lugar === s2.lugar, h2 = par ? .84 : 1.02, h3 = par ? .84 : .66; /* del mismo equipo: mismo escalón */ if (s2) blo(-dx, .1, 1.86, h2, 1.6, String(s2.lugar), '#f6f4ee', NEGRO); if (s3) blo(dx, .1, 1.86, h3, 1.6, String(s3.lugar), par ? '#f6f4ee' : '#ff9a1f', NEGRO); if (foro) { const w = an + 4.5; t.caja(w, 2.0, 2.5, { pos: [0, 0, .05], color: '#1b1a24', rough: .34, r: .09 }); t.caja(w - .1, .05, .03, { pos: [0, 1.86, 1.304], color: NEON, mat: 'luz', fuerza: 2.2, r: .012 }); }
    this.escena.add(t.listo());
    gan.forEach((o, i) => { const a = this._actor({ ...o, x: (i - (gan.length - 1) / 2) * 1.5, y: Y + 1.55, z: .05, esc: equipo ? 1.15 : 1.35, id: i, grande: gan.length < 3, cae: 0 }); a.m.hacer(i || op.taza === false ? 'victoria' : 'taza'); if (!i) this.ganador = a; if (!i && op.taza === false) a.base = 'pose'; else if (!i) { a.base = 'taza'; const tz = this._trofeo(); a.m.B('chest').add(tz); tz.position.set(0, 1.27, .04); a.taza = tz; } });
    const aplaude = (m) => { const q = Math.abs(Math.sin(this.t * 11 + m.fase0)); m.B('armL').rotation.set(-1.25, -.25 - q * .35, -.25); m.B('armR').rotation.set(-1.25, .25 + q * .35, .25); m.B('hips').position.y += Math.abs(Math.sin(this.t * 5.5 + m.fase0)) * .035; }; const publico = (a) => { a.m.fase0 = R() * 6; a.post = (m) => { if (!m.emote) aplaude(m); }; a.emotes = ['risa', 'saludo']; a.prox = 3 + R() * 6; a.m.exprFija = null; };
    otros.forEach((o, i) => { const p = i === 0 ? [-dx, Y + h2, .1, .12] : i === 1 ? [dx, Y + h3, .1, -.12] : foro ? [((i - 2) - (otros.length - 3) / 2) * 1.32, 0, 2.15 - Math.abs((i - 2) - (otros.length - 3) / 2) * .12, 0] : [[-dx - 1.65, 0, .5, .4], [dx + 1.65, 0, .5, -.4], [-dx - 1.1, 0, -1.5, .3], [dx + 1.1, 0, -1.5, -.3], [-dx - 2.7, 0, -.7, .5], [dx + 2.7, 0, -.7, -.5]][i - 2] || [0, 0, -2, 0]; const a = this._actor({ ...o, x: p[0], y: p[1], z: p[2], rumbo: p[3], esc: 1.15, id: gan.length + i }); publico(a); });
    const m = O.length, ex = m > 7 ? 3.6 : m > 3 ? 2.5 : m > 1 ? .95 : 0; this.caja = foro ? [-dx - 1, dx + 1, 0, 6.7, -.8, 2] : [-(m > 1 ? dx : .9) - ex + .1, (m > 1 ? dx : .9) + ex - .1, 0, 4.75, -.8, 1]; this.vista = { yaw: .06, pitch: foro ? .1 : .07, resp: 1, fov: 26 };
    const col1 = gan[0]?.color || NEON, ar = new THREE.Mesh(new THREE.TorusGeometry(2.9, .07, 12, 140), vestir(new THREE.MeshBasicMaterial({ color: new C3(col1).multiplyScalar(2.2) }), { tinte: false, basico: true, rim: 0 })); ar.position.set(0, Y + 2.9, -3.2); ar.userData.mia = true; this.escena.add(ar); this._resplandor(0, Y + 2.9, -3.3, 12, 12, col1, .4);
    for (const [x, c, f] of [[-5.5, '#ffffff', 0], [-2.2, NEON, 1.4], [2.2, NEON, 2.8], [5.5, '#ffffff', 4.1]]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(.18, 1.7, 13, 28, 1, true).translate(0, -6.5, 0), _matHaz(c)); h.position.set(x, 11 + Y, -4.2); h.userData.mia = true; h.renderOrder = 3; this.escena.add(h); this.pasos.push((dt, tt) => { h.rotation.z = Math.sin(tt * .6 + f) * .32; h.rotation.x = .10; }); }
    this.lluvia = 0; this.fx.confeti(0, Y + 3.2, 0, 70, undefined, 8); this.pasos.push((dt, tt) => { this.lluvia += dt * 26 * this.fx.k; while (this.lluvia > 1) { this.lluvia--; this.fx.part.pon({ tipo: 4, x: (R() - .5) * 12, y: Y + 6.4 + R(), z: -2 + R() * 4.4, vx: (R() - .5) * .8, vy: -1.1 - R() * .8, vz: (R() - .5) * .5, s0: .2, s1: .2, vida: 4.6, color: ['#ccff00', '#ff2f87', '#00c2ff', '#ffffff', '#cc1111'][R() * 5 | 0], rot: R() * 6, vr: (R() - .5) * 7, fr: .05 }); } if (this.ganador?.taza) { this.ganador.taza.rotation.y = Math.sin(tt * 1.3) * .5; if (R() < dt * 5) { this.ganador.taza.getWorldPosition(_w); this.fx.brillos(_w.x, _w.y + .3, _w.z + .3, 1, '#ffe08a', .5); } } });
  }
  /** La taza de oro: torneada, con labio y asa redonda, para que se lea como trofeo de cerca. */
  _trofeo() {
    const g = new THREE.Group(), oro = vestir(new THREE.MeshStandardMaterial({ color: '#ffd047', roughness: .22, metalness: .6, envMapIntensity: 2.8, emissive: '#c98200', emissiveIntensity: .6 }), { tinte: false, rim: .7 });
    const c = new THREE.Mesh(tazaDeOro(), oro), a = new THREE.Mesh(asaDeOro(), oro); c.castShadow = a.castShadow = true; a.position.set(.315, .39, 0);
    const l = new THREE.Mesh(letreroCurvo(.46, .325), vestir(new THREE.MeshStandardMaterial({ color: '#17161d', roughness: .6 }), { rim: .2 })); l.position.set(0, .38, 0); g.add(c, a, l); g.scale.setScalar(.82); return g;
  }

  // ── MAPA ──
  _mapa(op) {
    this.uc.uFoco.value.set(0, -4, 12, .5); this.uc.uTrama.value = .8; const N = op.nodos || ['popup', ...Object.keys(LATAS)].map((k, i) => ({ tecnica: k, color: LATAS[k]?.color || NEON, estado: i < 2 ? 'hecho' : i === 2 ? 'actual' : 'cerrado' })), n = N.length, v = this.vertical; this.vertMapa = v;
    this.nodos = N.map((o, i) => { const k = n > 1 ? i / (n - 1) : .5, s = Math.sin(i * 1.25 + .5); return { ...o, i, x: v ? s * 1.75 : (k - .5) * (n - 1) * 2.42, z: v ? (1 - k) * (n - 1) * 2.35 - 4.4 : s * 2.3 - .6, y: .42 }; });
    const z0 = azar(9), CH = ['#5a2fd6', '#34158a', '#6a3cf0', '#2c1078']; for (let i = 0; i < 6; i++) this.fx.manchas.pon((z0() - .5) * (v ? 9 : 20), v ? -2 + z0() * 9 : 2.2 + z0() * 3.4, 1.4 + z0() * 1.6, CH[i % 4], { id: `f${i}`, crece: .01, al: .34 });
    this.nodos.forEach((q) => this._nodo(q)); const pun = []; for (let i = 0; i < n - 1; i++) { const a = this.nodos[i], b = this.nodos[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z), m = Math.max(2, Math.floor((d - 2.5) / .42)); for (let j = 0; j <= m; j++) { const k = (1.28 + (d - 2.56) * j / m) / d; pun.push({ x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), an: Math.atan2(b.x - a.x, b.z - a.z), i }); } }
    const g = new THREE.CapsuleGeometry(.055, .13, 4, 10).rotateX(Math.PI / 2), mt = vestir(new THREE.MeshStandardMaterial({ roughness: .35 }), { tinte: false }), im = this.camino = new THREE.InstancedMesh(g, mt, pun.length); im.userData.mia = true; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(pun.length * 3), 3); im.castShadow = im.receiveShadow = true; pun.forEach((p, i) => { _m.compose(_v.set(p.x, .06, p.z), _q.setFromEuler(new THREE.Euler(0, p.an, 0)), _w.set(1, 1, 1)); im.setMatrixAt(i, _m); }); this.puntos = pun; this.escena.add(im);
    const act = op.en ?? Math.max(0, N.findIndex((o) => o.estado === 'actual')); if (op.heroe !== false) { const q = this.nodos[act]; this.heroe = this._actor({ char: 'lienzo', ...(op.heroe || {}), x: q.x, y: q.y + .03, z: q.z + .42, esc: 1, id: 'heroe', emotes: ['saludo', 'baile', 'pose'], grande: false }); } this.en = act; this.ruta = [];
    const r = azar(5), cs = ['#ff2f87', '#19c8ff', NEON, '#ff9a1f', '#9d7bff'], L = []; for (let i = 0; i < 16; i++) { const a = r() * TAU, d = v ? 4 + r() * 3 : 7 + r() * 8; L.push({ x: Math.cos(a) * d * (v ? 1 : 1.25), z: Math.max(-6, Math.sin(a) * d * (v ? 1.8 : .55) + (v ? 3 : 0)), y: .5 + r() * 1.6, r: .10 + r() * r() * .34, c: cs[i % 5] }); } this._gotas(L);
    this.pasos.push((dt, t) => this._pasoMapa(dt, t)); this._pintaCamino(); this.miraNodo(op.mira ?? null, true); this.sombraDe(v ? 11 : 12);
  }
  _nodo(q) {
    const cerr = q.estado === 'cerrado', t = new Taller({ atlas: 64, ao: 0 }), g = new THREE.Group(); t.torno([[0, 0], [1.10, 0], [1.06, .16], [0, .16]], { color: '#1a1922', rough: .3, r: .04, seg: 64 }); t.torno([[0, .15], [.98, .15], [.95, .40], [0, .40]], { color: cerr ? '#45425a' : '#24222e', rough: cerr ? .7 : .3, r: .05, seg: 64 }); g.add(t.listo()); this.desecha.push(t); g.position.set(q.x, 0, q.z); this.escena.add(g); q.g = g;
    q.aro = new THREE.Mesh(new THREE.TorusGeometry(1.075, .024, 8, 90).rotateX(Math.PI / 2), vestir(new THREE.MeshBasicMaterial({ color: new C3(cerr ? '#5b5870' : q.color).multiplyScalar(cerr ? .6 : 1.9) }), { tinte: false, basico: true, rim: 0 })); q.aro.position.y = .165; q.aro.userData.mia = true; g.add(q.aro);
    if (!cerr) { const gl = new THREE.Mesh(glaseado(.97, .405, azar(q.i * 7 + 3)), vestir(new THREE.MeshPhysicalMaterial({ color: q.color, roughness: .16, clearcoat: 1, clearcoatRoughness: .1 }), { tinte: false, rim: .4 })); gl.castShadow = gl.receiveShadow = true; gl.userData.mia = true; g.add(gl); }
    if (LATAS[q.tecnica]) { const l = lata(q.tecnica, 2.05, false); l.position.set(0, .44, -.28); if (cerr) l.children[0].material = this._apagado ??= vestir(new THREE.MeshStandardMaterial({ color: '#5c596c', roughness: 1.2 }), { rim: .3 }); g.add(l); q.lata = l; } else { const l = hacerGorra(q.gorra || 'inkcap-negra', { lod: this.q.lod }); l.scale.setScalar(1.3); l.position.set(0, .72, -.2); g.add(l); q.lata = l; q.flota = true; (this.sueltas ??= []).push(l); }
    if (!cerr) this.fx.manchas.pon(q.x + .25, q.z + .2, 1.5, q.color, { id: `n${q.i}`, crece: .5, al: .9 });
  }
  _pintaCamino() { const g = new C3('#8a86a8'); this.puntos.forEach((p, i) => this.camino.setColorAt(i, this.nodos[p.i + 1].estado === 'cerrado' ? g : _c.set(NEON))); this.camino.instanceColor.needsUpdate = true; }
  _pasoMapa(dt, t) {
    for (const q of this.nodos) { if (q.lata) { const act = q.i === this.en; q.lata.rotation.y = t * (act ? 1.1 : .35) + q.i; q.lata.position.y = (q.flota ? .74 : .45) + (act || q.flota ? .08 + Math.sin(t * 2 + q.i) * .06 : 0); } if (q.estado !== 'cerrado') { const p = q.i === this.en ? 1.9 + Math.sin(t * 4) * .7 : 1.6; q.aro.material.color.set(q.color).multiplyScalar(p); } }
    const h = this.heroe; if (h && this.ruta.length) { const k = (this.paso1 = (this.paso1 || 0) + dt / .42), a = this.nodos[this.en], b = this.nodos[this.ruta[0]]; h.rumbo = Math.atan2(b.x - a.x, b.z - a.z); const u = Math.min(1, k); h.g.position.set(lerp(a.x, b.x, u), .45 + Math.sin(u * Math.PI) * 1.25, lerp(a.z, b.z, u) + .42); if (h.sombra) h.sombra.material.opacity = 0; if (k >= 1) { this.en = this.ruta.shift(); this.paso1 = 0; h.m.sq = .7; h.m.sqv = 2; this._polvo(b.x, .45, b.z + .42, 5); this.fx.onda(b.x, b.z, b.color, 1.6, .3, .48); this.alAterrizar?.(this.en); if (!this.ruta.length) { h.rumbo = 0; h.m.hacer('victoria', 1.4); } } }
  }
  /** Lleva al héroe brincando de tarima en tarima hasta el nodo i. */
  alNodo(i) { if (this.modo !== 'mapa' || !this.nodos[i]) return this; this.op.en = i; const d = Math.sign(i - this.en); this.ruta = []; for (let k = this.en; k !== i; k += d) this.ruta.push(k + d); if (this.heroe) { this.heroe.m.hacer(null); this.heroe.prox = 5; } else this.en = i; if (this.cerca != null) this.miraNodo(i); return this; }
  /** Cambia el estado de un nodo ('hecho' | 'actual' | 'cerrado') con festejo. */
  estadoNodo(i, estado) { const q = this.nodos?.[i]; if (!q || q.estado === estado) return this; q.g.traverse((o) => { if (o.userData.mia) { o.geometry.dispose(); o.material.dispose(); } }); q.g.removeFromParent(); q.estado = estado; this.op.nodos = this.nodos.map(({ tecnica, color, estado, gorra }) => ({ tecnica, color, estado, gorra })); this._nodo(q); this._pintaCamino(); if (estado !== 'cerrado') { this._tinta(q.x, .8, q.z, q.color, 22, 1.2); this.fx.onda(q.x, q.z, q.color, 2.4, .5, .36); } return this; }
  /** Acerca la cámara a un nodo, o null para ver todo el mapa. */
  miraNodo(i, ya) { this.cerca = this.op.mira = i; const N = this.nodos, v = this.vertMapa; if (i == null) { let x = 0, z = 0; let z1 = -9; z = 9; for (const q of N) { x = Math.max(x, Math.abs(q.x)); z = Math.min(z, q.z); z1 = Math.max(z1, q.z); } this.caja = [-x - 1.1, x + 1.1, 0, 1.7, z - .9, z1 + 1.1]; } else { const q = N[i]; this.caja = [q.x - 2.3, q.x + 2.3, 0, 2.1, q.z - 1.4, q.z + 1.3]; } this.vista = { yaw: 0, pitch: v ? .74 : i == null ? .56 : .42, resp: .8, fov: 26, k: 3 }; if (ya) this.enc = null; return this; }
  /** 1 = sin color; 0 = el color regresa como mancha desde {nodo} o {x, y} (0..1 de pantalla). */
  destiñe(v, { nodo, x = .5, y = .5, dur = 1.8 } = {}) { const g = this.gris; if (v > 0) { g.v = v; g.r = 0; g.anim = 0; } else if (g.v > 0) { g.anim = dur; g.t = 0; g.nodo = nodo; g.x = x; g.y = y; } return this; }

  /** Ajusta la cámara de sombras al tamaño del montaje (sombras nítidas). */
  sombraDe(r) { const c = this.sol.shadow.camera; Object.assign(c, { left: -r, right: r, top: r * .9, bottom: -r * .7 }); c.updateProjectionMatrix(); }

  // ── Cuadro ──
  dibuja(dt) {
    const M = this.mundo; if (!this.escena) return; if (M.q !== this.q || (this.vertical !== this.forma && this.modo !== 'portada')) { const { modo, op, gris } = this; this.monta(modo, { ...op, lado: this.lado, zona: this.zonaFija }); this.gris = gris; } dt = Math.min(dt, .05); M.ajusta(); this.t += dt; this.mt += dt; this.uc.uT.value = this.t;
    const x = this.mezcla; if (x) { x.t += dt; const k = facil(Math.min(1, x.t / x.dur)); for (const n in x.a) this.uc[n].value.lerpColors(x.de[n], x.a[n], k); this.luzA.color.lerpColors(x.la, x.A, k); this.luzB.color.lerpColors(x.lb, x.B, k); this.escena.background.copy(this.uc.cAlto.value); if (k >= 1) this.mezcla = null; }
    for (const p of this.pasos) p(dt, this.t); for (const a of [...this.actores]) this._mueveActor(a, dt); this.estelas.update(dt); this._camara(dt); this.fx.update(dt, this.cam);
    const g = this.gris, u = M.post.u; if (g.anim) { g.t += dt; const k = Math.min(1, g.t / g.anim), n = this.nodos?.[g.nodo], p = n ? this.aPantalla(n.x, .3, n.z) : null; u.grisC.value.set(p ? p.x / M.w : g.x, p ? 1 - p.y / M.h : 1 - g.y); g.r = k * k * 2.2; if (k >= 1) { g.v = 0; g.anim = 0; } } u.gris.value = g.v; u.grisR.value = g.r; const css = !this.q.post && g.v > .01 ? `grayscale(${(g.v * (1 - Math.min(1, g.r))).toFixed(2)})` : ''; if (css !== (this.css || '')) { this.css = css; M.canvas.style.filter = css; }
    const r = this.r; r.info.reset(); this._dibujaEspejo(); M.post.dibuja(this.escena, this.cam); M.vigia?.cuadro(dt * 1000);
  }
}
const _v = new V3(), _w = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _eu = new THREE.Euler(), _neon = new C3(NEON), _c = new C3();
const _matHaz = (c) => new THREE.ShaderMaterial({ uniforms: { c: { value: new C3(c) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; varying vec2 u; varying vec3 n, v; void main(){ float o = pow(abs(dot(normalize(n), normalize(v))), 2.2); gl_FragColor = vec4(c * .20 * o * smoothstep(0., .75, u.y), 1.); }' }); let _p1 = null; const _pl = () => (_p1 ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
