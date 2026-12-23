// ─────────────────────────────────────────────────────────────
// RETRATOS: fotos de estudio de personajes y ropa, hechas con el mismo motor.
// Se generan cuando se piden y se guardan en memoria.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Muneco, hacerGorra, EXPR } from '../render/muneco.js';
import { dibujaPlayera } from '../render/telas.js';
import { crearJefe } from '../render/elenco.js';
import { guardado as G } from './guardado.js';

const CARA = { susto: 'sorpresa', enojo: 'fuerza', risa: 'pillo' };
export class Retratos {
  constructor(mundo) { this.m = mundo; this.c = new Map(); this.cola = []; this.S = 320; }
  _prep() { if (this.rt) return; this.rt = new THREE.WebGLRenderTarget(this.S, this.S, { samples: 4, colorSpace: THREE.SRGBColorSpace }); const s = this.s = new THREE.Scene(); s.environment = this.m.entorno; s.environmentIntensity = .85; const l = new THREE.DirectionalLight('#fff0dc', 2.6); l.position.set(3, 5, 6); const b = new THREE.DirectionalLight('#9fc4ff', 1.8); b.position.set(-5, 3, -4); s.add(l, b); this.cam = new THREE.PerspectiveCamera(24, 1, .1, 30); this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = this.S; }
  _foto(obj, pos, mira) { this._prep(); const r = this.m.r, S = this.S; this.s.add(obj); this.cam.position.set(...pos); this.cam.lookAt(...mira); const a = r.getRenderTarget(), sh = r.shadowMap.enabled, tm = r.toneMapping, cc = new THREE.Color(), ca = r.getClearAlpha(); r.getClearColor(cc); r.shadowMap.enabled = false; r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.setRenderTarget(this.rt); r.clear(); r.render(this.s, this.cam); const px = new Uint8Array(S * S * 4); r.readRenderTargetPixels(this.rt, 0, 0, S, S, px); r.setRenderTarget(a); r.shadowMap.enabled = sh; r.toneMapping = tm; r.setClearColor(cc, ca); obj.removeFromParent();
    const x = this.cv.getContext('2d'), im = x.createImageData(S, S); /* la tarjeta ya entrega sRGB; solo hay que quitarle el alfa a los bordes, en lineal */ const aL = (v) => (v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), aS = (v) => 255 * (v < .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055); for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) { const o = ((S - 1 - y) * S + i) * 4, d = (y * S + i) * 4, al = px[o + 3] / 255; for (let k = 0; k < 3; k++) im.data[d + k] = al === 1 ? px[o + k] : al ? aS(Math.min(1, aL(px[o + k] / 255) / al)) : 0; im.data[d + 3] = px[o + 3]; } x.putImageData(im, 0, 0); return this.cv.toDataURL('image/webp', .9); }
  /** Busto del personaje. expr: normal, feliz, triste… */
  crew(id, look = G.look(id), expr = 'normal') { const k = `c:${id}:${look.playera}:${look.gorra}:${expr}`; if (!this.c.has(k)) { const m = new Muneco({ char: id, ...look, lod: 0 }); m.exprFija = EXPR[CARA[expr] || expr]; m.t = 0; m.blink = 9; for (let i = 0; i < 4; i++) m.update(1 / 60, { rumbo: .42, tieneGorra: true }); m.yaw = .42; m.update(0, { rumbo: .42, tieneGorra: true }); this.c.set(k, this._foto(m.root, [0, 1.32, 4.6], [0.02, 1.16, 0])); m.dispose(); } return this.c.get(k); }
  gorra(id) { const k = `g:${id}`; if (!this.c.has(k)) { const g = hacerGorra(id, { W: 1024 }); g.rotation.set(.16, .62, 0); g.position.set(-.06, -.14, 0); const u = this._foto(g, [0, .55, 4], [0, .02, 0]); g.children.forEach((m) => m.material.dispose()); this.c.set(k, u); } return this.c.get(k); }
  /** Playera extendida, como foto de catálogo. lado 0 frente, 1 espalda */
  playera(id, lado = 0) { const k = `p:${id}:${lado}`; if (!this.c.has(k)) { const S = 320, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), t = dibujaPlayera(id, 1024), H = t.height; const forma = () => { x.beginPath(); x.moveTo(112, 38); x.quadraticCurveTo(160, 66, 208, 38); x.lineTo(262, 62); x.quadraticCurveTo(288, 92, 304, 142); x.lineTo(256, 164); x.lineTo(243, 134); x.quadraticCurveTo(248, 210, 246, 288); x.quadraticCurveTo(160, 298, 74, 288); x.quadraticCurveTo(72, 210, 77, 134); x.lineTo(64, 164); x.lineTo(16, 142); x.quadraticCurveTo(32, 92, 58, 62); x.closePath(); }; x.save(); forma(); x.clip(); x.drawImage(t, 512 * lado + 8, 0, 12, 12, 0, 0, S, S); const e = .82; x.drawImage(t, 512 * lado + 256 * (1 - e), 0, 512 * e, H, 70, 44, 180, 250); let g = x.createLinearGradient(0, 0, S, 0); g.addColorStop(.18, 'rgba(0,0,0,.30)'); g.addColorStop(.30, 'rgba(0,0,0,0)'); g.addColorStop(.42, 'rgba(255,255,255,.08)'); g.addColorStop(.70, 'rgba(0,0,0,0)'); g.addColorStop(.82, 'rgba(0,0,0,.30)'); x.fillStyle = g; x.fillRect(0, 0, S, S); x.strokeStyle = 'rgba(0,0,0,.20)'; x.lineWidth = 7; x.beginPath(); x.moveTo(78, 136); x.quadraticCurveTo(94, 108, 92, 72); x.moveTo(242, 136); x.quadraticCurveTo(226, 108, 228, 72); x.stroke(); x.restore(); x.lineWidth = 9; x.strokeStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.moveTo(114, 40); x.quadraticCurveTo(160, 72, 206, 40); x.stroke(); this.c.set(k, c.toDataURL('image/webp', .92)); } return this.c.get(k); }
  prenda(tipo, id) { return tipo === 'gorras' ? this.gorra(id) : tipo === 'crew' ? this.crew(id) : this.playera(id, ['cafeina', 'spooky', 'cabra', 'generik', 'registro', 'neon', 'tintazo', 'huesitos', 'sarape', 'crew', 'rayas', 'puntadas', 'mandala', 'lienzo'].includes(id) ? 0 : 1); }
  /** Foto del jefe: se arma, se deja quieto en su pose y se encuadra por su tamaño. */
  jefe(id) {
    const k = `j:${id}`; if (this.c.has(k)) return this.c.get(k); let o; const M = this.m, falso = new Proxy({ fx: new Proxy({}, { get: () => () => {} }) }, { get: (t, p) => (p in t ? t[p] : typeof M[p] === 'function' ? () => {} : M[p]) });
    try {
      const st = { type: id, x: 0, z: 0, a: Math.PI / 2, hp: 1, maxHp: 1, phase: 1, act: 'idle', t: 1, vuln: false, alive: true }; o = crearJefe(id, { mundo: falso, s: st }); for (let i = 0; i < 40; i++) o.update(1 / 30, st, i / 30); const r = o.root || o; r.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(r), c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()), y = b.max.y - Math.min(t.y, 2.4) * .5, d = Math.max(t.x * .9, Math.min(t.y, 2.4)) * 1.12 / Math.tan((this.cam?.fov || 30) * Math.PI / 360) * .5 + t.z * .5;
      this.c.set(k, this._foto(r, [c.x + d * .22, y + d * .1, c.z + d], [c.x, y, c.z]));
    } catch (e) { console.warn('retrato del jefe', id, e); this.c.set(k, ''); } finally { try { o?.dispose?.(); } catch { /* nada */ } }
    return this.c.get(k);
  }
  /** Pone la imagen sin trabar: una por cuadro. */
  pon(img, f) { this.cola.push([img, f]); if (!this.corre) { this.corre = true; const sig = () => { const t = performance.now(); while (this.cola.length && performance.now() - t < 14) { const [i, g] = this.cola.shift(); if (!i.isConnected && i.dataset.ya) continue; try { i.src = g(); i.classList.add('ya'); } catch (e) { console.warn('retrato', e.message); } } if (this.cola.length) setTimeout(sig, 16); else this.corre = false; }; setTimeout(sig, 0); } }
}
