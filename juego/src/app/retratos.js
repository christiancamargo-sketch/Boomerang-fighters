// ─────────────────────────────────────────────────────────────
// RETRATOS: fotos de estudio de personajes y ropa, hechas con el mismo motor.
// Se generan cuando se piden y se guardan en memoria.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Muneco, hacerGorra, hacerPlayera, EXPR } from '../render/muneco.js';
import { crearJefe } from '../render/elenco.js';
import { pintaRastro } from '../render/rastros.js';
import { COLORES } from '../datos/crew.js';
import { guardado as G } from './guardado.js';

const CARA = { susto: 'sorpresa', enojo: 'fuerza', risa: 'pillo' };
/** Pose del jefe en los diálogos: acto y en qué punto se congela. Todos los jefes saben hacer estas tres. */
const ANIMO = { normal: ['idle', 0], enojo: ['fase', .8], risa: ['burla', .5], triste: ['rendido', .45] };
const ANIMO_DE = { calaca: { triste: ['rendido', .25] }, cabra: { enojo: ['fase', .46] }, zumbona: { enojo: ['fase', .46], triste: ['rendido', .7] } };
/** Efectos de mentiras: se le puede pedir lo que sea y no hace nada. */
const NADA = new Proxy(() => {}, { get: (_, p) => (p === Symbol.toPrimitive ? () => 0 : p === Symbol.iterator ? function* () {} : NADA), apply: () => NADA });
export class Retratos {
  constructor(mundo) { this.m = mundo; this.c = new Map(); this.cola = []; this.S = 320; }
  _prep() { if (this.rt) return; this.rt = new THREE.WebGLRenderTarget(this.S, this.S, { samples: 4, colorSpace: THREE.SRGBColorSpace }); const s = this.s = new THREE.Scene(); s.environment = this.m.entorno; s.environmentIntensity = .85; const l = new THREE.DirectionalLight('#fff0dc', 2.6); l.position.set(3, 5, 6); const b = new THREE.DirectionalLight('#9fc4ff', 1.8); b.position.set(-5, 3, -4); s.add(l, b); this.cam = new THREE.PerspectiveCamera(24, 1, .1, 30); this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = this.S; }
  _foto(obj, pos, mira, S = this.S) { this._prep(); const r = this.m.r; if (this.rt.width !== S) { this.rt.setSize(S, S); this.cv.width = this.cv.height = S; } this.s.add(obj); this.cam.position.set(...pos); this.cam.lookAt(...mira); const a = r.getRenderTarget(), sh = r.shadowMap.enabled, tm = r.toneMapping, cc = new THREE.Color(), ca = r.getClearAlpha(); r.getClearColor(cc); r.shadowMap.enabled = false; r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.setRenderTarget(this.rt); r.clear(); r.render(this.s, this.cam); const px = new Uint8Array(S * S * 4); r.readRenderTargetPixels(this.rt, 0, 0, S, S, px); r.setRenderTarget(a); r.shadowMap.enabled = sh; r.toneMapping = tm; r.setClearColor(cc, ca); obj.removeFromParent();
    const x = this.cv.getContext('2d'), im = x.createImageData(S, S); /* la tarjeta ya entrega sRGB; solo hay que quitarle el alfa a los bordes, en lineal */ const aL = (v) => (v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), aS = (v) => 255 * (v < .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055); for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) { const o = ((S - 1 - y) * S + i) * 4, d = (y * S + i) * 4, al = px[o + 3] / 255; for (let k = 0; k < 3; k++) im.data[d + k] = al === 1 ? px[o + k] : al ? aS(Math.min(1, aL(px[o + k] / 255) / al)) : 0; im.data[d + 3] = px[o + 3]; } x.putImageData(im, 0, 0); return this.cv.toDataURL('image/webp', .9); }
  /** Busto del personaje. expr: normal, feliz, triste… */
  crew(id, look = G.look(id), expr = 'normal', entero = false) { const k = `c:${id}:${look.playera}:${look.gorra}:${expr}:${entero}`; if (!this.c.has(k)) { const m = new Muneco({ char: id, ...look, lod: 0 }); m.exprFija = EXPR[CARA[expr] || expr]; m.t = 0; m.blink = 9; for (let i = 0; i < 4; i++) m.update(1 / 60, { rumbo: .42, tieneGorra: true }); m.yaw = .42; m.update(0, { rumbo: .42, tieneGorra: true }); this.c.set(k, entero ? this._foto(m.root, [0, 1.20, 5.35], [.02, .88, 0], 480) : this._foto(m.root, [0, 1.32, 4.6], [.02, 1.16, 0])); m.dispose(); } return this.c.get(k); }
  gorra(id) { const k = `g:${id}`; if (!this.c.has(k)) { const g = hacerGorra(id, { W: 1024 }); g.rotation.set(.16, .62, 0); g.position.set(-.06, -.14, 0); const u = this._foto(g, [.03, .52, 3.62], [0, .02, 0]); g.children.forEach((m) => m.material.dispose()); this.c.set(k, u); } return this.c.get(k); }
  /** Playera sola, como en maniquí invisible: la misma prenda del juego, sin quien la traiga puesta. lado 0 frente, 1 espalda */
  playera(id, lado = 0) { const k = `p:${id}:${lado}`; if (!this.c.has(k)) { const m = hacerPlayera(id), g = new THREE.Group(); m.position.y = -.47; g.rotation.y = lado ? Math.PI + .22 : -.22; g.add(m); this.c.set(k, this._foto(g, [0, .71, 2.38], [0, .004, 0], 480)); m.material.dispose(); } return this.c.get(k); }
  /** De cuerpo entero, para lucir la ropa puesta (el busto de crew() corta en el pantalón). */
  puesta(id, look, expr = 'feliz') { return this.crew(id, look, expr, true); }
  /** El rastro saliendo de tu gorra: la foto se toma en la esquina y lo demás se pinta por detrás. */
  rastro(id, gorra = G.look().gorra) {
    const k = `r:${id}:${gorra}`; if (!this.c.has(k)) { const g = hacerGorra(gorra, { W: 512 }), S = this.S; g.rotation.set(.34, .62, -.30); g.scale.setScalar(.66); this._foto(g, [-.40, .0, 4.7], [-.40, -.27, 0]); g.children.forEach((m) => m.material.dispose()); const x = this.cv.getContext('2d'), P = (k) => { const b = 1 - k; return [S * (.07 * b * b + .36 * b * k + .73 * k * k), S * (.48 * b * b + 1.68 * b * k + .33 * k * k), S * (.03 + .19 * k ** .8)]; }; // va y vuelve: baja, da la curva y entra por detrás de la gorra
      const f = document.createElement('canvas'); f.width = f.height = S; const y = f.getContext('2d'); pintaRastro(y, id, P, COLORES[0].css); y.drawImage(this.cv, 0, 0); x.clearRect(0, 0, S, S); this.c.set(k, f.toDataURL('image/webp', .9)); } return this.c.get(k);
  }
  prenda(tipo, id) { return tipo === 'rastros' ? this.rastro(id) : tipo === 'gorras' ? this.gorra(id) : tipo === 'crew' ? this.crew(id) : this.playera(id, ['cafeina', 'spooky', 'cabra', 'generik', 'registro', 'neon', 'tintazo', 'huesitos', 'sarape', 'crew', 'rayas', 'puntadas', 'mandala', 'lienzo'].includes(id) ? 0 : 1); }
  /** Foto del jefe: se arma, se deja quieto en su pose y se encuadra por su tamaño. */
  jefe(id, ex = 'normal') {
    const [act, u] = ANIMO_DE[id]?.[ex] || ANIMO[ex] || ANIMO.normal, k = `j:${id}:${act}:${u}`; if (this.c.has(k)) return this.c.get(k); this._prep(); let o; const M = this.m, falso = new Proxy({ fx: NADA, escena: new THREE.Group(), cam: this.cam }, { get: (t, p) => (p in t ? t[p] : typeof M[p] === 'function' ? () => {} : M[p]) });
    try {
      const st = { type: id, x: 0, z: 0, a: Math.PI / 2, hp: 1, maxHp: 1, phase: 1, act: 'idle', t: 1, vuln: false, alive: true }, caja = () => { r.updateMatrixWorld(true); return new THREE.Box3().setFromObject(r); }; o = crearJefe(id, { mundo: falso, s: st }); const r = o.root || o; for (let i = 0; i < 40; i++) o.update(1 / 30, st, i / 30);
      let b = caja(); if (u) { const DUR = 1.2; st.act = act; st.actDur = DUR; for (let i = 1; i <= 24; i++) { st.actT = DUR * u * i / 24; o.update(DUR * u / 24, st, 1.4 + st.actT); } const q = caja(); if (act === 'rendido') b = q; else b.max.y = Math.min(b.max.y + .5, Math.max(b.max.y, q.max.y)); } // enojado o burlón se encuadra como en reposo: lo que avienta puede salirse, la cara no
      const c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()), alto = Math.min(t.y, 2.4), y = b.max.y - alto * .5, d = Math.max(t.x * .9, alto) * 1.12 / Math.tan(this.cam.fov * Math.PI / 360) * .5 + t.z * .5;
      this.c.set(k, this._foto(r, [c.x + d * .22, y + d * .1, c.z + d], [c.x, y, c.z]));
    } catch (e) { console.warn('retrato del jefe', id, e); this.c.set(k, ''); } finally { try { o?.dispose?.(); } catch { /* nada */ } }
    return this.c.get(k);
  }
  /** Pone la imagen sin trabar: una por cuadro. */
  pon(img, f) { this.cola.push([img, f]); if (!this.corre) { this.corre = true; const sig = () => { const t = performance.now(); while (this.cola.length && performance.now() - t < 14) { const [i, g] = this.cola.shift(); if (!i.isConnected && i.dataset.ya) continue; try { i.src = g(); i.classList.add('ya'); } catch (e) { console.warn('retrato', e.message); } } if (this.cola.length) setTimeout(sig, 16); else this.corre = false; }; setTimeout(sig, 0); } }
}
