// ─────────────────────────────────────────────────────────────
// RASTROS: dibujitos que suelta la gorra en vuelo y el remate cuando pega.
// Una sola llamada de dibujo para todos (instancias sobre un atlas propio).
// Qué suelta cada uno está en datos/rastros.js.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Particulas } from './fx.js';
import { RASTRO } from '../datos/rastros.js';

const TAU = Math.PI * 2, R = Math.random, S = 128;
const NOMBRES = ['papel', 'papelillo', 'estrella', 'nota', 'corchea', 'vapor', 'grano', 'flama', 'rayo', 'pixel', 'petalo', 'flor', 'calavera', 'gota', 'gis', 'destello', 'punto', 'marciano', 'hoja'], K = Object.fromEntries(NOMBRES.map((n, i) => [n, i])), FILAS = 5;
const borra = (x, f) => { x.save(); x.globalCompositeOperation = 'destination-out'; f(); x.restore(); }, disco = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
const linea = (x, P, w) => { x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.stroke(); };
/** Cada dibujo en blanco, centrado en (0, 0) dentro de 128 px. El color lo pone quien lo suelta. */
const DIBUJO = {
  papel(x) { x.beginPath(); x.moveTo(-46, -34); x.lineTo(46, -34); x.lineTo(46, 26); for (let i = 0; i < 6; i++) x.lineTo(46 - (i + .5) * 92 / 6, i % 2 ? 26 : 40), x.lineTo(46 - (i + 1) * 92 / 6, 26); x.closePath(); x.fill(); borra(x, () => { for (const a of [-30, 0, 30]) { x.beginPath(); x.moveTo(a, -26); x.lineTo(a + 9, -16); x.lineTo(a, -6); x.lineTo(a - 9, -16); x.fill(); } for (const a of [-18, 18]) disco(x, a, 10, 9); x.fillRect(-3, 0, 6, 20); }); },
  papelillo(x) { x.beginPath(); x.roundRect(-30, -18, 60, 36, 6); x.fill(); },
  estrella(x) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 23 : 48; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 14; x.fill(); x.stroke(); },
  nota(x) { x.save(); x.translate(-12, 30); x.rotate(-.35); x.beginPath(); x.ellipse(0, 0, 20, 15, 0, 0, 7); x.fill(); x.restore(); linea(x, [[5, 26], [5, -44]], 9); x.beginPath(); x.moveTo(1, -48); x.quadraticCurveTo(12, -26, 36, -20); x.quadraticCurveTo(30, -2, 32, 6); x.quadraticCurveTo(26, -12, 1, -18); x.fill(); },
  corchea(x) { for (const [a, b] of [[-32, 34], [24, 24]]) { x.save(); x.translate(a, b); x.rotate(-.35); x.beginPath(); x.ellipse(0, 0, 17, 13, 0, 0, 7); x.fill(); x.restore(); } linea(x, [[-18, 30], [-18, -34]], 8); linea(x, [[38, 20], [38, -44]], 8); x.beginPath(); x.moveTo(-22, -38); x.lineTo(42, -50); x.lineTo(42, -28); x.lineTo(-22, -16); x.fill(); },
  vapor(x) { for (const [a, k] of [[-22, .8], [6, 1], [32, .7]]) { x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, 44 * k); x.bezierCurveTo(a - 24, 18 * k, a + 24, -8 * k, a, -44 * k); x.stroke(); } },
  grano(x) { x.save(); x.rotate(.6); x.beginPath(); x.ellipse(0, 0, 28, 42, 0, 0, 7); x.fill(); borra(x, () => { x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, -40); x.bezierCurveTo(-14, -14, 14, 14, 0, 40); x.stroke(); }); x.restore(); },
  flama(x) { x.beginPath(); x.moveTo(4, -56); x.bezierCurveTo(12, -30, 40, -18, 34, 16); x.bezierCurveTo(30, 44, 6, 54, -8, 52); x.bezierCurveTo(-36, 48, -42, 18, -28, -6); x.bezierCurveTo(-24, 6, -18, 10, -12, 8); x.bezierCurveTo(-20, -18, -8, -40, 4, -56); x.fill(); borra(x, () => { x.globalAlpha = .55; x.beginPath(); x.moveTo(4, -4); x.bezierCurveTo(20, 14, 18, 40, 0, 44); x.bezierCurveTo(-18, 40, -14, 18, 4, -4); x.fill(); }); },
  rayo(x) { linea(x, [[-52, -14], [-20, 8], [-12, -18], [14, 12], [22, -12], [52, 14]], 9); x.globalAlpha = .28; linea(x, [[-52, -14], [-20, 8], [-12, -18], [14, 12], [22, -12], [52, 14]], 24); x.globalAlpha = 1; },
  pixel(x) { x.fillRect(-30, -30, 60, 60); },
  petalo(x) { x.beginPath(); x.moveTo(0, 46); x.bezierCurveTo(-40, 18, -44, -24, -22, -40); x.quadraticCurveTo(-12, -48, -4, -38); x.quadraticCurveTo(4, -50, 16, -42); x.bezierCurveTo(44, -26, 40, 18, 0, 46); x.fill(); borra(x, () => { x.globalAlpha = .4; linea(x, [[0, 34], [0, -18]], 5); linea(x, [[-2, 24], [-16, -14]], 4); linea(x, [[2, 24], [16, -14]], 4); }); },
  flor(x) { for (const [n, r, t] of [[11, 34, 17], [8, 19, 14]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + n; disco(x, Math.cos(a) * r, Math.sin(a) * r, t); } borra(x, () => { x.globalAlpha = .42; x.lineWidth = 4; for (const r of [13, 27]) { x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, q = r + Math.abs(Math.sin(a * 5)) * 6; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } x.stroke(); } }); },
  calavera(x) { x.beginPath(); x.ellipse(0, -10, 42, 38, 0, 0, 7); x.fill(); x.beginPath(); x.roundRect(-25, 14, 50, 34, 10); x.fill(); borra(x, () => { for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 17, -8, 11, 13, s * .2, 0, 7); x.fill(); } x.beginPath(); x.moveTo(0, 8); x.lineTo(7, 19); x.lineTo(-7, 19); x.fill(); for (const a of [-12, 0, 12]) x.fillRect(a - 2.5, 30, 5, 20); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; disco(x, Math.cos(a) * 7, -36 + Math.sin(a) * 6, 3.4); } }); },
  gota(x) { x.beginPath(); x.moveTo(0, -52); x.bezierCurveTo(10, -22, 32, -2, 32, 18); x.arc(0, 18, 32, 0, Math.PI); x.bezierCurveTo(-32, -2, -10, -22, 0, -52); x.fill(); borra(x, () => { x.globalAlpha = .55; x.beginPath(); x.ellipse(-13, 20, 6, 12, .3, 0, 7); x.fill(); }); },
  gis(x) { let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 260; i++) { const a = r() * TAU, d = r() * 50, z = (1 - d / 60) * 5.2 * (.4 + r()); x.globalAlpha = .35 + r() * .6; disco(x, Math.cos(a) * d, Math.sin(a) * d, z); } x.globalAlpha = 1; },
  destello(x) { for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(-11, 0); x.quadraticCurveTo(-2, -12, 0, -56); x.quadraticCurveTo(2, -12, 11, 0); x.fill(); } disco(x, 0, 0, 12); },
  punto(x) { const g = x.createRadialGradient(0, 0, 4, 0, 0, 34); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; disco(x, 0, 0, 34); },
  marciano(x) { const M = ['..#..#..', '...##...', '..####..', '.##..##.', '########', '#.####.#', '#.#..#.#', '...##...'], q = 11; M.forEach((f, j) => [...f].forEach((c, i) => { if (c === '#') x.fillRect((i - 4) * q, (j - 4) * q, q + .6, q + .6); })); },
  hoja(x) { x.beginPath(); x.moveTo(-40, -8); x.lineTo(-18, -32); x.lineTo(6, -24); x.lineTo(34, -34); x.lineTo(42, 4); x.lineTo(20, 14); x.lineTo(16, 34); x.lineTo(-14, 24); x.lineTo(-34, 30); x.closePath(); x.fill(); borra(x, () => { x.globalAlpha = .35; linea(x, [[-26, 12], [-4, -4], [24, -14]], 5); linea(x, [[-4, -4], [4, 20]], 4); }); },
};
let lienzo = null, atlas = null;
function dibujos() { if (lienzo) return lienzo; const c = document.createElement('canvas'); c.width = S * 4; c.height = S * FILAS; const x = c.getContext('2d'); NOMBRES.forEach((n, k) => { x.save(); x.beginPath(); x.rect((k % 4) * S, Math.floor(k / 4) * S, S, S); x.clip(); x.translate((k % 4 + .5) * S, (Math.floor(k / 4) + .5) * S); x.fillStyle = x.strokeStyle = '#fff'; DIBUJO[n](x); x.restore(); }); return (lienzo = c); }
// El plano de la partícula tiene la y hacia arriba y el lienzo hacia abajo: se voltea al subirlo para que notas y calaveras no salgan de cabeza.
function textura() { if (!atlas) { const c = dibujos(), v = document.createElement('canvas'); v.width = c.width; v.height = c.height; const x = v.getContext('2d'); for (let j = 0; j < FILAS; j++) { x.save(); x.translate(0, (j + 1) * S); x.scale(1, -1); x.drawImage(c, 0, j * S, c.width, S, 0, 0, c.width, S); x.restore(); } atlas = new THREE.CanvasTexture(v); atlas.flipY = false; atlas.anisotropy = 4; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; } return atlas; }

const de = (l) => l[R() * l.length | 0];
export class Rastros {
  constructor(escena, q = {}) { this.k = q.particulas ?? 1; this.part = new Particulas(q.id === 'baja' ? 150 : 420, { atlas: textura(), filas: FILAS }); this.part.malla.renderOrder = 7; this.part.malla.name = 'rastros'; escena.add(this.part.malla); }
  _una(r, x, y, z, vx, vy, vz, col, f = 1) {
    const i = R() * r.dibujos.length | 0, c = r.pares ? r.colores[i] : de(r.colores), v = r.vida * (.75 + R() * .5), t = r.tam * (.72 + R() * .56) * f;
    this.part.pon({ tipo: K[r.dibujos[i]], x, y, z, vx, vy, vz, s0: t, s1: t * (r.crece ?? 1), vida: v, color: c === 'jugador' ? col : c, al: r.al ?? 1, ad: r.brilla || 0, brillo: r.luz || 1, rot: r.gira > .9 ? R() * TAU : (R() - .5) * .6, vr: (R() - .5) * 2 * (r.gira || 0) * 3, g: r.cae > 0 ? r.cae : 0, sube: r.cae < 0 ? -r.cae : 0, fr: 1.4, voltea: r.voltea, entra: 1 });
  }
  /** Va soltando dibujitos mientras la gorra avanza. `m` = memoria de esa gorra ({}), `id` = rastro, `col` = color del jugador. */
  vuela(m, id, x, y, z, col, e = 1) {
    const r = RASTRO[id]; if (!r?.dibujos) return; if (m.x === undefined || Math.hypot(x - m.x, y - m.y, z - m.z) > 3.5) { m.x = x; m.y = y; m.z = z; m.d = 0; return; }
    const dx = x - m.x, dy = y - m.y, dz = z - m.z, L = Math.hypot(dx, dy, dz), paso = r.paso * .74 * e / Math.max(.4, this.k); if (L < 1e-4) return; m.d += L; let n = 0;
    while (m.d >= paso && n++ < 12) { m.d -= paso; const k = Math.max(0, 1 - m.d / L), a = R() * TAU, b = r.abre * e * (.35 + R()); this._una(r, m.x + dx * k + Math.cos(a) * .08, m.y + dy * k + (R() - .5) * .16 * e, m.z + dz * k + Math.sin(a) * .08, Math.cos(a) * b, (R() - .25) * b * .9, Math.sin(a) * b, col, e); } if (n >= 12) m.d = 0;
    m.x = x; m.y = y; m.z = z;
  }
  /** El remate: cuando la gorra pega, truena todo junto y sale hacia donde iba el golpe. */
  remata(id, x, z, dx, dz, col, e = 1, y = 1) {
    const r = RASTRO[id]; if (!r?.dibujos) return; const n = Math.max(6, Math.round(r.remate * Math.min(1.2, this.k)));
    for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * .5, v = (2.2 + R() * 3.4) * e; this._una({ ...r, vida: r.vida * 1.25 + .15 }, x + Math.cos(a) * .2, y + R() * .4, z + Math.sin(a) * .2, Math.cos(a) * v + dx * 2.4, 1 + R() * 3.2, Math.sin(a) * v + dz * 2.4, col, 1.35 * e); }
  }
  limpia() { this.part.v.length = 0; }
  update(dt, cam) { this.part.update(dt, cam); }
  dispose() { this.part.malla.removeFromParent(); this.part.g.dispose(); this.part.mat.dispose(); }
}

/** Dibuja el rastro en un lienzo 2D, de cola a punta: para las tarjetas del vestidor. P(k) → [x, y, ancho] con k = 0 (cola) … 1 (gorra). */
export function pintaRastro(x, id, P, jugador = '#ccff00', semilla = 5) {
  let s = semilla; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, q = RASTRO[id], N = 40, lado = (k, u) => { const [a, b, t] = P(k), [c, d] = P(Math.min(1, k + .01)), [e, f] = P(Math.max(0, k - .01)), l = Math.hypot(c - e, d - f) || 1; return [a - (d - f) / l * t * u, b + (c - e) / l * t * u, t]; };
  x.save(); { // la cinta: del color del jugador y con las cerdas secándose hacia la cola, como la del juego
    const [ax, ay] = P(.1), [bx, by] = P(1), g = x.createLinearGradient(ax, ay, bx, by), h = new THREE.Color(jugador).getHexString(THREE.SRGBColorSpace); g.addColorStop(0, `#${h}00`); g.addColorStop(.3, `#${h}b0`); g.addColorStop(.62, `#${h}`); x.fillStyle = g; x.beginPath();
    for (let i = 0; i <= N; i++) x[i ? 'lineTo' : 'moveTo'](...lado(i / N, .5).slice(0, 2)); for (let i = N; i >= 0; i--) x.lineTo(...lado(i / N, -.5).slice(0, 2)); x.closePath(); x.fill();
    borra(x, () => { x.lineCap = 'round'; for (let c = 0; c < 6; c++) { const u = -.42 + c * .168 + (r() - .5) * .06, fin = .42 + r() * .46; for (let i = 0; i < N * fin; i++) { const k = i / N, [a, b, t] = lado(k, u), [d, e] = lado(k + 1.2 / N, u); x.lineWidth = Math.max(.4, t * .11 * (1 - k / fin)); x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); } } });
  }
  if (q?.dibujos) { // lo que suelta: repartido a un lado y al otro, más grande cerca de la gorra y con contorno de tinta para que lo blanco se lea sobre papel
    const M = S * 1.25, [c, so] = [0, 1].map(() => { const o = document.createElement('canvas'); o.width = o.height = M; return o; }), y = c.getContext('2d', { willReadFrequently: true }), sy = so.getContext('2d'), L = q.dibujos.map((d, i) => [d, q.pares && q.colores[i]]).filter(([d]) => d !== 'punto'), n = 6, tinta = q.id !== 'gis';
    for (let i = 0; i < n; i++) {
      const k = .13 + .65 * i / (n - 1), [a, b, t] = lado(k, (i % 2 ? -.44 : .44) + (r() - .5) * .16), [dib, par] = L[i % L.length], co = par || q.colores[i % q.colores.length], d = K[dib], z = t * 1.42 * Math.min(1.2, Math.max(.9, q.tam / .32)) * (.72 + .4 * k);
      y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, M, M); y.drawImage(dibujos(), (d % 4) * S, Math.floor(d / 4) * S, S, S, (M - S) / 2, (M - S) / 2, S, S); if (dib === 'rayo') { /* sin su resplandor: con contorno se ve sucio */ const im = y.getImageData(0, 0, M, M); for (let v = 3; v < im.data.length; v += 4) im.data[v] = Math.max(0, (im.data[v] - 110) * 1.76); y.putImageData(im, 0, 0); } y.globalCompositeOperation = 'source-in'; y.fillStyle = co === 'jugador' ? jugador : co; y.fillRect(0, 0, M, M);
      const w = z * M / S; x.save(); x.translate(a, b); x.rotate(q.gira > .9 ? r() * TAU : (r() - .5) * .6); if (tinta) { /* silueta por composición: Safari no hace caso de `filter` en un lienzo */ sy.globalCompositeOperation = 'copy'; sy.drawImage(c, 0, 0); sy.globalCompositeOperation = 'source-in'; sy.fillStyle = '#0b0b0d'; sy.fillRect(0, 0, M, M); for (let o = 0; o < 10; o++) x.drawImage(so, -w / 2 + Math.cos(o / 10 * TAU) * 2.6, -w / 2 + Math.sin(o / 10 * TAU) * 2.6, w, w); } else { x.shadowColor = 'rgba(11,11,13,.5)'; x.shadowBlur = 5; } x.drawImage(c, -w / 2, -w / 2, w, w); x.restore();
    }
  }
  x.restore();
}
