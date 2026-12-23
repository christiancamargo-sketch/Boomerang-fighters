// LA CALCOMANÍA: un sticker troquelado gigante que se despegó y agarró hambre. Es una hoja con
// huesos: ondea, se pega al piso, se dobla por la boca para morder y se arranca copias chiquitas.
// Todo (silueta, malla y dibujo) sale de la misma función de distancia, así el troquel siempre embona.
import { Jefe, V3, TAU, PI, clamp, damp, kf, suave, lerp, rebote, onda, LIMON, THREE } from './base.js';
import { Titere } from '../titere.js';
import { vestir } from '../../materiales.js';

const sin = Math.sin, cos = Math.cos, abs = Math.abs, hyp = Math.hypot, F = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
const E = { normal: 0, enojo: 1, mareada: 2, feliz: 3, dormida: 4, reves: 5 };
// ── Silueta (metros; frente = +Z, parada en y = 0) ───────────
const smin = (a, b, k) => { const h = Math.max(k - abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const cap = (x, y, ax, ay, bx, by, ra, rb) => { const px = x - ax, py = y - ay, vx = bx - ax, vy = by - ay, t = clamp((px * vx + py * vy) / (vx * vx + vy * vy)); return hyp(px - vx * t, py - vy * t) - lerp(ra, rb, t); };
export function silueta(x, y) {
  let d = hyp(x, (y - 2.02) * 1.04) - 1.10; d = smin(d, cap(x, y, .02, 2.72, .26, 3.05, .52, .27), .30); d = smin(d, cap(x, y, .26, 3.05, .60, 3.22, .24, .10), .12);
  const q = hyp(Math.max(abs(x) - .50, 0), Math.max(abs(y - .98) - .16, 0)) - .50; d = smin(d, q, .30);
  d = smin(d, cap(x, y, .85, 1.18, 1.36, 1.52, .25, .27), .16); d = smin(d, cap(x, y, -.85, 1.18, -1.38, .98, .25, .27), .16);
  d = smin(d, cap(x, y, -.62, .6, -.64, .33, .27, .25), .12); d = smin(d, cap(x, y, .02, .6, .02, .27, .30, .22), .12); return smin(d, cap(x, y, .64, .6, .66, .36, .27, .26), .12);
}
const X0 = -1.72, X1 = 1.72, Y0 = -.02, Y1 = 3.42, S = 164, CW = Math.round((X1 - X0) * S), CH = Math.round((Y1 - Y0) * S);

// ── Huesos: columna que se dobla + brazos ────────────────────
const YS = [0, .62, 1.25, 1.85, 2.45, 2.95], AN = [.3, .28, .17, .28, .26, .22];
const DEF = { h: [['base', null, 0, 0, 0], ...YS.slice(1).map((y, i) => [`c${i + 1}`, i ? `c${i}` : 'base', 0, y, 0]), ['aL', 'c1', .86, 1.22, 0], ['aR', 'c1', -.86, 1.12, 0]], p: [], c: [] };
function pesos(x, y) { const w = new Float32Array(8); let r = 1; for (let i = 5; i >= 1; i--) { const k = suave((y - YS[i] + AN[i]) / (2 * AN[i])); w[i] = r * k; r *= 1 - k; } w[0] = r; const a = suave((abs(x) - .80) / .34) * suave((1.95 - y) / .3) * suave((y - .62) / .2); for (let i = 0; i < 6; i++) w[i] *= 1 - a; w[x > 0 ? 6 : 7] = a; return w; }

/** Malla del troquel por cuadros marchantes: frente abombado, reverso plano y canto. */
const mallas = new Map();
function malla(paso, e) {
  const k = `${paso}:${e}`; if (mallas.has(k)) return mallas.get(k); const pos = [], nor = [], uv = [], ji = [], jw = [], idx = [];
  const nx = Math.ceil((X1 - X0) / paso), ny = Math.ceil((Y1 - Y0) / paso), D = (i, j) => silueta(X0 + i * paso, Y0 + j * paso), M = new Map(), cont = [];
  const alto = (x, y) => .15 * (1 - (1 - clamp(-silueta(x, y) / .42)) ** 2.2);
  const v = (key, x, y) => { let r = M.get(key); if (r != null) return r; r = pos.length / 3; M.set(key, r); const h = .012, z = alto(x, y); let gx = -(alto(x + h, y) - alto(x - h, y)) / (2 * h), gy = -(alto(x, y + h) - alto(x, y - h)) / (2 * h); const n = hyp(gx, gy, 1); empuja(x, y, z, gx / n, gy / n, 1 / n, e); return r; };
  const empuja = (x, y, z, a, b, c, cel) => { pos.push(x, y, z); nor.push(a, b, c); const u = (x - X0) / (X1 - X0), w = 1 - (y - Y0) / (Y1 - Y0); uv.push(((cel % 3) + (cel === E.reves ? 1 - u : u)) / 3, 1 - ((cel / 3 | 0) + w) / 2); const p = pesos(x, y), o = [...p.keys()].sort((q, r) => p[r] - p[q]).slice(0, 4), s = o.reduce((q, r) => q + p[r], 0); for (const q of o) { ji.push(q); jw.push(p[q] / s); } };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], d = c.map(([a, b]) => D(a, b)); if (d.every((q) => q > 0)) continue; const pol = [], cor = [];
    for (let q = 0; q < 4; q++) { const [a, b] = c[q], [a2, b2] = c[(q + 1) % 4], r = (q + 1) % 4; if (d[q] <= 0) pol.push(v(`${a},${b}`, X0 + a * paso, Y0 + b * paso)); if ((d[q] <= 0) !== (d[r] <= 0)) { const t = d[q] / (d[q] - d[r]), key = a + b < a2 + b2 || (a + b === a2 + b2 && a < a2) ? `${a},${b}|${a2},${b2}` : `${a2},${b2}|${a},${b}`, n = v(key, X0 + (a + (a2 - a) * t) * paso, Y0 + (b + (b2 - b) * t) * paso); pol.push(n); cor.push([n, d[q] <= 0]); } }
    for (let q = 1; q + 1 < pol.length; q++) idx.push(pol[0], pol[q], pol[q + 1]); if (cor.length === 2) cont.push(cor[0][1] ? [cor[0][0], cor[1][0]] : [cor[1][0], cor[0][0]]);
  }
  const n0 = pos.length / 3, nf = idx.length, G = -.045; for (let i = 0; i < n0; i++) empuja(pos[i * 3], pos[i * 3 + 1], G, 0, 0, -1, E.reves); for (let i = 0; i < nf; i += 3) idx.push(idx[i] + n0, idx[i + 2] + n0, idx[i + 1] + n0);
  for (const [a, b] of cont) { const ax = pos[a * 3], ay = pos[a * 3 + 1], bx = pos[b * 3], by = pos[b * 3 + 1], L = hyp(bx - ax, by - ay) || 1, x = (by - ay) / L, y = -(bx - ax) / L, m = silueta((ax + bx) / 2 + x * .02, (ay + by) / 2 + y * .02) > 0 ? 1 : -1, o = pos.length / 3; empuja(ax, ay, pos[a * 3 + 2], x * m, y * m, 0, e); empuja(bx, by, pos[b * 3 + 2], x * m, y * m, 0, e); empuja(bx, by, G, x * m, y * m, 0, e); empuja(ax, ay, G, x * m, y * m, 0, e); m > 0 ? idx.push(o, o + 2, o + 1, o, o + 3, o + 2) : idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); g.setIndex(idx); mallas.set(k, g); return g;
}

// ── El dibujo ────────────────────────────────────────────────
let mapa = null;
function dibujo() {
  if (mapa) return mapa; const cv = document.createElement('canvas'); cv.width = CW * 3; cv.height = CH * 2; const c = cv.getContext('2d');
  // máscaras desde la función de distancia
  const mas = (lim) => { const m = document.createElement('canvas'); m.width = CW; m.height = CH; const x = m.getContext('2d'), I = x.createImageData(CW, CH); for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const d = silueta(X0 + (i + .5) / S, Y1 - (j + .5) / S) + lim; I.data[(j * CW + i) * 4 + 3] = clamp(.5 - d * S) * 255; } x.putImageData(I, 0, 0); return m; }, M1 = mas(.115), M2 = mas(.165);
  const X = (x) => (x - X0) * S, Y = (y) => (Y1 - y) * S, K = S;
  const rell = (m, fill) => { const t = document.createElement('canvas'); t.width = CW; t.height = CH; const x = t.getContext('2d'); x.drawImage(m, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = typeof fill === 'function' ? fill(x) : fill; x.fillRect(0, 0, CW, CH); return t; };
  const NEG = '#1c0f26';
  const cara = (x, e) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, CW, CH); x.drawImage(rell(M1, NEG), 0, 0); const cuerpo = rell(M2, (q) => { const g = q.createLinearGradient(0, Y(3.2), 0, Y(.1)); g.addColorStop(0, '#ff86cb'); g.addColorStop(.42, '#f957b5'); g.addColorStop(.72, '#b65cff'); g.addColorStop(1, '#7a55ff'); return g; });
    // sombreado tipo sticker: sombra dura abajo a la derecha y puntos de medio tono
    const q = cuerpo.getContext('2d'); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(70,10,120,.28)'; q.beginPath(); q.arc(X(-.22), Y(2.18), 1.16 * K, 0, TAU); q.rect(CW, 0, -CW, CH); q.fill('evenodd'); q.fillStyle = 'rgba(255,255,255,.16)'; for (let j = 0; j < 16; j++) for (let i = 0; i < 30; i++) { const r = (1 - j / 16) * .035 * K; q.beginPath(); q.arc(X(X0) + (i + (j % 2) * .5) * .12 * K, Y(.12 + j * .07), r, 0, TAU); q.fill(); }
    q.fillStyle = '#ffffff'; q.beginPath(); q.ellipse(X(-.66), Y(2.66), .15 * K, .075 * K, -.75, 0, TAU); q.fill(); q.beginPath(); q.ellipse(X(-.87), Y(2.40), .05 * K, .035 * K, -.95, 0, TAU); q.fill(); q.beginPath(); q.ellipse(X(.20), Y(3.02), .055 * K, .15 * K, .7, 0, TAU); q.fill(); x.drawImage(cuerpo, 0, 0);
    const el = (a, b, r1, r2, col, g = 0) => { x.beginPath(); x.ellipse(X(a), Y(b), Math.max(.1, r1 * K), Math.max(.1, r2 * K), g, 0, TAU); if (col) { x.fillStyle = col; x.fill(); } }, tr = (w, col = NEG) => { x.lineWidth = w * K; x.strokeStyle = col; x.lineJoin = x.lineCap = 'round'; x.stroke(); };
    const corazon = (a, b, r, col, inv = 1) => { x.save(); x.translate(X(a), Y(b)); x.scale(r * K, r * K * inv); x.beginPath(); x.moveTo(0, .9); x.bezierCurveTo(-1.3, 0, -.9, -1, 0, -.35); x.bezierCurveTo(.9, -1, 1.3, 0, 0, .9); x.restore(); x.fillStyle = col; x.fill(); };
    // guiño de calavera de azúcar: pétalos, corazón y puntitos
    for (const s of [-1, 1]) { const ex = s * .47, ey = 2.02; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2; el(ex + cos(a) * .325, ey + sin(a) * .325, .118, .118, i % 2 ? '#ffd23f' : '#19d3c5'); tr(.022); } el(ex, ey, .33, .33, NEG); }
    for (let i = -2; i <= 2; i++) el(i * .15, 2.60 - abs(i) * .035, .036, .036, i % 2 ? '#19d3c5' : '#ffd23f'); corazon(0, 2.80, .085, '#ffffff'); corazon(0, 1.70, .10, NEG, -1);
    for (const s of [-1, 1]) { el(s * .83, 1.66, .13, .085, 'rgba(255,255,255,.35)'); }
    // ojos
    for (const s of [-1, 1]) { const ex = s * .47, ey = 2.02;
      if (e === E.dormida || e === E.feliz) { x.beginPath(); x.arc(X(ex), Y(ey + (e === E.feliz ? -.08 : .08)), .17 * K, e === E.feliz ? PI : 0, e === E.feliz ? TAU : PI); tr(.075, '#ffffff'); }
      else if (e === E.mareada) { x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 2.3 * s, r = i / 40 * .25; x[i ? 'lineTo' : 'moveTo'](X(ex + cos(a) * r), Y(ey + sin(a) * r)); } tr(.05, '#ffffff'); }
      else { const en = e === E.enojo; el(ex, ey - .02, .27, .27, en ? '#ff2f4f' : '#ff4fb0'); el(ex, ey + .05, .255, .235, NEG); el(ex - .09, ey + .13, .095, .105, '#fff'); el(ex + .10, ey - .09, .045, .045, '#fff'); if (en) { x.beginPath(); x.moveTo(X(ex - s * .44), Y(ey + .12)); x.lineTo(X(ex - s * .44), Y(ey + .42)); x.lineTo(X(ex + s * .42), Y(ey + .46)); x.lineTo(X(ex + s * .42), Y(ey + .36)); x.closePath(); x.fillStyle = '#e0459f'; x.fill(); x.beginPath(); x.moveTo(X(ex - s * .42), Y(ey + .10)); x.lineTo(X(ex + s * .40), Y(ey + .36)); tr(.085); } }
    }
    // boca enorme, justo en el doblez (y = 1.25)
    const w = e === E.dormida ? .5 : .80, a = e === E.dormida ? .10 : e === E.feliz ? .24 : e === E.mareada ? .22 : .30, labio = () => { x.beginPath(); x.moveTo(X(-w), Y(1.40)); x.bezierCurveTo(X(-w * .4), Y(1.40 + (e === E.mareada ? .12 : .02)), X(w * .4), Y(1.40 - (e === E.mareada ? .10 : -.02)), X(w), Y(1.40)); x.bezierCurveTo(X(w * .98), Y(1.30 - a * 1.35), X(-w * .98), Y(1.30 - a * 1.35), X(-w), Y(1.40)); x.closePath(); }; labio(); x.fillStyle = '#4b0d3d'; x.fill(); x.save(); x.clip(); el(0, 1.02 - a * .3, .42, .22, '#ff5a7d'); x.fillStyle = '#ffffff'; if (e !== E.dormida) { for (let i = -4; i <= 4; i++) { const t = 1 - abs(i) / 7, X9 = X(i * .185 - .08); x.beginPath(); x.moveTo(X9, Y(1.47)); x.lineTo(X9 + .16 * K, Y(1.47)); x.lineTo(X9 + .08 * K, Y(1.47 - .30 * t)); x.closePath(); x.fill(); } for (let i = -3; i <= 3; i++) { const X9 = X(i * .185 - .08), b = 1.30 - a * 1.02 + i * i * .022; x.beginPath(); x.moveTo(X9, Y(b - .12)); x.lineTo(X9 + .16 * K, Y(b - .12)); x.lineTo(X9 + .08 * K, Y(b + .13)); x.closePath(); x.fill(); } } x.restore(); labio(); tr(.055); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(X(s * (w - .04)), Y(1.49)); x.lineTo(X(s * (w + .05)), Y(1.33)); tr(.05); }
    // panza: gota y garritas
    corazon(0, .60, .10, '#ffd23f'); for (const [gx, gy, g] of [[1.44, 1.62, .55], [-1.48, .98, 2.6]]) for (let i = -1; i <= 1; i++) { x.beginPath(); const h = g + i * .55; x.moveTo(X(gx + cos(h) * -.02), Y(gy + sin(h) * -.02)); x.lineTo(X(gx + cos(h) * -.13), Y(gy + sin(h) * -.13)); tr(.035); }
    if (e === E.dormida) { x.font = `italic 900 ${.34 * K}px ${F}`; x.fillStyle = '#fff'; x.fillText('Z', X(.72), Y(2.42)); x.font = `italic 900 ${.22 * K}px ${F}`; x.fillText('z', X(.58), Y(2.38)); }
  };
  const reves = (x) => { x.fillStyle = '#f3eddc'; x.fillRect(0, 0, CW, CH); x.save(); x.translate(CW / 2, CH / 2); x.rotate(-.32); x.textAlign = 'center'; for (let j = -7; j <= 7; j++) for (let i = -2; i <= 2; i++) { x.font = `900 ${.20 * K}px ${F}`; x.fillStyle = (i + j) % 2 ? '#d9cfb6' : '#c9b8e6'; x.fillText((i + j) % 2 ? 'DESPEGA AQUÍ' : 'PÉGAME DONDE SEA', (i + (j % 2) * .5) * 1.45 * K, j * .36 * K); } x.restore(); x.strokeStyle = 'rgba(150,130,100,.25)'; x.lineWidth = 2; for (const q of [.33, .66]) { x.beginPath(); x.moveTo(0, CH * q); x.lineTo(CW, CH * q); x.stroke(); } };
  for (let e = 0; e < 6; e++) { c.save(); c.translate((e % 3) * CW, (e / 3 | 0) * CH); c.beginPath(); c.rect(0, 0, CW, CH); c.clip(); e === E.reves ? reves(c) : cara(c, e); c.restore(); }
  mapa = new THREE.CanvasTexture(cv); mapa.colorSpace = THREE.SRGBColorSpace; mapa.anisotropy = 8; return mapa;
}
/** Vinil brillante con tornasol en los cantos y en el contraluz. */
function material() {
  const m = vestir(new THREE.MeshStandardMaterial({ map: dibujo(), roughness: .2, metalness: 0, envMapIntensity: 1.1 }), { tinte: false, rim: .35 }), antes = m.onBeforeCompile, V = m.userData.vul = { value: 0 };
  m.onBeforeCompile = (s) => { antes(s); s.uniforms.uVul = V; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uVul;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float nv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.); vec3 ir = .5 + .5 * cos(6.2832 * (nv * 1.7 + vMapUv.y * 2.2 + vec3(0., .33, .67))); totalEmissiveRadiance += ir * pow(1. - nv, 1.6) * .30 * diffuseColor.rgb + diffuseColor.rgb * .10 + vec3(.55, 1., .0) * pow(1. - nv, 2.2) * uVul; }'); }; m.customProgramCacheKey = () => 'calcomania'; return m;
}

/** Hoja con huesos: la grande y las chiquitas son lo mismo a otra escala. */
class Hoja extends Titere {
  constructor(paso, mat) { super('hoja', { def: DEF, geo: malla(paso, 0), mat }); this.paso = paso; }
  gesto(e) { const g = malla(this.paso, e); if (this.cuerpo.geometry !== g) this.cuerpo.geometry = g; }
  /** plana: 0 de pie, 1 acostada con la cara al cielo · dobla: radianes en la boca · o: ondeo · riza: punta enroscada. */
  forma(t, { plana = 0, dobla = 0, o = .1, riza = 0, brazos = 0, curva = 0, f = 1.1 } = {}) {
    const b = this.b; b.base.rotation.x = -PI / 2 * plana; const w = (i) => sin(t * f * TAU - i * .85) * o; b.c1.rotation.x = w(1) + curva; b.c2.rotation.x = w(2) + dobla + curva; b.c3.rotation.x = w(3) + curva + riza * .25; b.c4.rotation.x = w(4) * 1.3 + curva + riza * .8; b.c5.rotation.x = w(5) * 1.6 + riza * 1.5; b.aL.rotation.set(w(2) * 2 + riza * .3, -.35 - brazos * .5 + w(1), brazos * .9 + w(3) * 1.5); b.aR.rotation.set(w(3) * 2 + riza * .3, .35 + brazos * .5 - w(2), -brazos * .9 - .5 * brazos + w(2) * 1.5);
  }
}

export class Calcomania extends Jefe {
  constructor(c) {
    super('calaca', c, { def: DEF, geo: malla(.085, 0), mat: material() }); Object.setPrototypeOf(this.T, Hoja.prototype); this.T.paso = .085; this.alto = 3.2; this.kGiro = 8; this.minis = new Map(); this.brillaVuln = (s) => s.act !== 'flota'; this.matMini = material(); this.t0 = Math.random() * 9;
  }
  get riz() { return this.fase > 2 ? 1 : this.fase > 1 ? .55 : .12; }
  poses = {
    reposo(u, t, dt) { this.poses.flota.call(this, u, t, dt); },
    entra(u, t, dt) { // cae como manotazo, ¡PLAF!, y se despega sola
      const T = this.T; if (u < .30) { const k = u / .30; T.eje.position.y = 13 * (1 - k * k); T.eje.rotation.y = (1 - k) * 5; T.forma(this.t, { plana: 1, o: .22, f: 3 }); T.gesto(E.enojo); return; } if (this.una('plaf', true)) { T.sq = .7; this.w.sacude?.(.6); this.fx.humo(this.x, .2, this.z, 16, '#ffffff', 1.2, 8); this.fx.onda(this.x, this.z, '#ff86cb', 4, .45); } const k = clamp((u - .42) / .34); T.eje.position.y = .08 + .35 * suave((u - .7) / .3); T.forma(this.t, { plana: 1 - rebote(k), curva: .34 * sin(k * PI), o: .05 + .1 * k, brazos: k > .8 ? 1 : 0, riza: this.riz }); T.eje.position.z = -.9 * (1 - k); T.gesto(k > .6 ? E.enojo : E.normal);
    },
    flota(u, t, dt) { const T = this.T, k = clamp(this.vel / 3); T.eje.position.y = .36 + sin(this.t * 2.6) * .10; T.eje.rotation.x = -.20 + .22 * k; T.eje.rotation.z = -clamp(this.lado * .05, -.25, .25) + sin(this.t * 1.7) * .05; T.eje.rotation.y = sin(this.t * 1.3) * .16; T.forma(this.t, { o: .10 + .05 * k + .03 * this.fase, f: .75 + .3 * k, riza: this.riz * (.8 + .2 * sin(this.t * 3)), brazos: .35 + .35 * sin(this.t * 2.6) }); T.gesto(E.normal); if (this.cada('br', .5, dt)) this.fx.brillos(this.x + (Math.random() - .5) * 2, 1 + Math.random() * 2, this.z + .3, 1, '#ffffff', .3); },
    pega(u, t, dt) { // se aplana, se desliza bajo tus pies y se vuelve a parar
      const T = this.T, b = suave(u / .22), a = rebote((u - .74) / .26), p = u < .5 ? b : 1 - a; T.eje.position.y = lerp(.36, .07, Math.min(1, p)); T.eje.position.z = lerp(0, 1.2, clamp(p)); T.forma(this.t, { plana: p, curva: (u < .22 ? -.25 * sin(b * PI) : 0) + .30 * sin(clamp((u - .74) / .26) * PI), o: .045 + .05 * (1 - p), f: 3, riza: .2, brazos: p * .6 }); T.sqx = 1; T.gesto(u < .3 ? E.mareada : E.normal); if (this.una('plaf', u > .18)) { this.fx.onda(this.x, this.z, '#ff86cb', 2.4, .3); this.fx.humo(this.x, .1, this.z, 6, '#ffffff', .6, 5); } if (u > .2 && u < .8 && this.cada('es', .05, dt)) this.fx.polvo(this.x - this.dx, this.z - this.dz, this.dx, this.dz, 2);
    },
    avisaMordida(u, t, dt) { // se dobla como trampa de oso: mandíbula al piso y ojos arriba
      const T = this.T, k = rebote(clamp(u / .38)), q = kf(u, .4, 0, .85, 1, 1, .7), tem = onda(t, 16) * .03 * q; T.eje.position.y = .10; T.eje.position.z = lerp(0, .95, clamp(k)) - .55 * q; T.forma(t, { plana: k, dobla: lerp(0, 1.02, k) - .42 * q + tem, o: .02, riza: this.riz * .8 + .3, brazos: .8 * k }); T.eje.rotation.z = tem; T.gesto(E.enojo); if (this.cada('ba', .11, dt) && q > .3) { const f = 1.2; this.fx.gotas.suelta(this.x + this.dx * f + (Math.random() - .5), .5, this.z + this.dz * f, 0, 2, 0, .05, '#dff3ff', 0); }
    },
    mordida(u, t, dt) { const T = this.T, k = .5 - .5 * cos(t * 7.5 * TAU); T.eje.position.y = .10 + .12 * (1 - k); T.eje.position.z = .95; T.forma(t, { plana: 1, dobla: lerp(.95, 2.35, k), o: .03, f: 6, riza: this.riz * .6, brazos: 1 }); T.gesto(E.enojo); T.sqx = 1; if (this.una('ñam' + Math.floor(t * 7.5 + .5), k > .95)) { this.fx.part.pon({ tipo: 1, x: this.x + this.dx * .8, y: .7, z: this.z + this.dz * .8, s0: .5, s1: 1.7, vida: .14, color: '#ffffff', ad: .4 }); this.w.sacude?.(.08); } if (this.cada('po', .04, dt)) this.fx.polvo(this.x - this.dx * .4, this.z - this.dz * .4, this.dx * 1.6, this.dz * 1.6, 2); },
    mareada(u, t, dt) { const T = this.T, r = suave(t / .3), k = 1 - suave((u - .88) / .12); if (this.una('plaf', true)) { T.sq = .7; this.fx.humo(this.x + this.dx, .5, this.z + this.dz, 8, '#ffffff', .8, 5); } T.eje.position.y = .05; T.forma(t, { plana: lerp(1, .06, rebote(r)), dobla: lerp(2.2, .5 * k, r), curva: .10 * k, o: .14 * k, f: .8, riza: .9 * k + .1, brazos: -.6 * k }); T.eje.rotation.z = onda(t, .8) * .16 * k; T.eje.rotation.y = onda(t, .55) * .4 * k; T.gesto(E.mareada); this.estrellas(this.x, 3.1, this.z, .95, 5, .5); },
    calcas(u, t, dt) { // se enrosca como rollo y se sacude las calcas
      const T = this.T, k = kf(u, 0, 0, .28, 1, .40, 1, .52, -.8, .75, -.4, 1, 0), p = Math.max(0, k), n = Math.max(0, -k); T.eje.position.y = .25 + .5 * n - .1 * p; T.forma(t, { curva: .52 * p - .20 * n, o: .03, riza: .5 * p, brazos: 1.2 * n - .3 * p }); T.eje.rotation.y = kf(u, 0, 0, .3, -.5, .5, TAU * .5, .8, TAU, 1, TAU); T.sqx = 1 - .12 * p + .08 * n; T.gesto(p > .5 ? E.normal : E.enojo); if (this.una('tira', t > .02)) this.llueve(malla(.17, E.normal), { mat: this.matMini, desde: () => V3(this.x, 2.6, this.z), sale: Math.max(.2, (this.dur || .9) * .42), alto: 4, esc: .52, giro: 6, queda: .8, cae: (x, z) => { this.fx.onda(x, z, '#ff86cb', 1.5, .3); this.fx.humo(x, .1, z, 4, '#ffffff', .5, 4); }, plano: 1 }); if (this.una('ya', u > .42)) { this.fx.confeti(this.x, 2.4, this.z, 14, ['#ff86cb', '#a94bf0', '#19d3c5', '#ffd23f', '#ffffff'], 7); T.sacude(5); }
    },
    separa(u, t, dt) { // la grande queda de tapete, dormida, mientras las chiquitas pelean por ella
      const T = this.T, k = suave(t / .3); T.eje.position.y = lerp(.36, .07, k); T.eje.position.z = 1.55 * k; T.forma(this.t, { plana: k, o: .025, f: .35, riza: .10 + .10 * sin(this.t * 1.4) }); T.gesto(E.dormida); if (this.una('plaf', t > .2)) { this.fx.onda(this.x, this.z, '#a94bf0', 4, .4); this.fx.confeti(this.x, .5, this.z, 20, ['#ff86cb', '#a94bf0', '#19d3c5', '#ffffff'], 7); } if (t > .8 && this.cada('z', 1.1, dt)) this.fx.texto('Z', this.x + .6, .9, this.z - .6, { color: '#ffffff', borde: '#7a3be0', tam: .5, vida: 1.1 }); this.duerme = 1;
    },
    despegada(u, t, dt) { const T = this.T, r = rebote(clamp(t / .5)), k = 1 - suave((u - .9) / .1); T.eje.position.y = .06; T.eje.position.z = lerp(1.55, .35, clamp(r)); T.forma(t, { plana: lerp(1, .16 * k, r), curva: .32 * sin(clamp(t / .5) * PI) + .07 * k, o: .11 * k, f: .7, riza: 1.1 * k, brazos: -.7 * k }); T.eje.rotation.z = onda(t, .7) * .13 * k; T.gesto(E.mareada); this.estrellas(this.x, 2.9, this.z, .95, 5, .5); },
    fase(u, t, dt) { const T = this.T, { k, b } = this.aFase(u, t); T.eje.position.y = .2 + .5 * b; T.forma(t, { curva: .40 * k - .16 * b, o: .02 + .10 * b, f: 5, riza: this.riz + .6 * k, brazos: 1.5 * b - .5 * k }); T.gesto(b > .3 ? E.enojo : E.mareada); if (this.una('rip', u > .46)) { this.fx.texto('¡RRRIP!', this.x, 3.6, this.z, { color: '#ffffff', borde: '#a94bf0', tam: 1, vida: 1 }); this.fx.confeti(this.x, 2, this.z, 26, ['#ff86cb', '#a94bf0', '#f3eddc', '#ffffff'], 8); } },
    burla(u, t) { this.aBurla(u, t); this.T.eje.position.y += .2; this.T.forma(t, { o: .16, f: 2.6, riza: this.riz, brazos: .8 + .5 * onda(t, 5) }); this.T.gesto(E.feliz); },
    rendido(u, t, dt) { // hoja al viento: se mece, baja y queda pegada… contenta
      const T = this.T, k = clamp(t / 1.25), a = 1 - k; T.sqx = 1; T.eje.position.y = .07 + 1.9 * sin(Math.min(1, k * 1.05) * PI) * a + .5 * a; T.eje.position.x = sin(k * PI * 3) * 1.1 * a; T.eje.position.z = 1.5 * k; T.eje.rotation.z = cos(k * PI * 3) * .5 * a; T.eje.rotation.y = sin(k * PI * 2) * .5 * a; T.forma(t, { plana: suave(k * 1.3), curva: sin(k * PI * 3) * .12 * a, o: .10 * a + .012, f: 1.2, riza: .9 * a + .12 + .1 * sin(t * 2), brazos: .4 }); T.gesto(k > .85 ? E.feliz : E.mareada); if (this.una('plaf', k >= 1)) { T.sq = .8; this.fx.humo(this.x, .1, this.z, 12, '#ffffff', .9, 6); this.fx.confeti(this.x, .6, this.z, 40, ['#ff86cb', '#a94bf0', '#19d3c5', '#ffd23f', LIMON], 9); this.w.sacude?.(.4); }
    },
  };
  // ── Calcomanías chiquitas ──
  _minis(dt, s) {
    const vis = new Set(); for (const p of s.parts || []) { if (p.kind !== 'mini') continue; vis.add(p.id); let m = this.minis.get(p.id); if (!m) { if (p.alive === false) continue; m = { T: new Hoja(.17, this.matMini), act: null, t: 0, x: this.x, z: this.z, yaw: 0, f: Math.random() * 6 }; m.T.root.scale.setScalar(.50); this.w.escena.add(m.T.root); this.minis.set(p.id, m); }
      if (p.alive === false && !m.muere) { m.muere = 1; m.t = 0; m.T.corta(.06); this.fx.confeti(m.x, .9, m.z, 12, ['#ff86cb', '#a94bf0', '#ffffff'], 5); } if (p.act !== m.act) { m.act = p.act; m.t = p.actT > .1 ? p.actT : 0; m.T.corta(.1); m.salto = 0; if (p.act === 'salta') m.T.sacude(4); } m.t += dt; m.x = damp(m.x, p.x, 26, dt); m.z = damp(m.z, p.z, 26, dt); m.yaw += Math.atan2(sin(PI / 2 - (p.face || 0) - m.yaw), cos(PI / 2 - (p.face || 0) - m.yaw)) * (1 - Math.exp(-12 * dt)); this._mini(m, dt); }
    for (const [id, m] of this.minis) if (!vis.has(id) || m.muere) { if (!m.muere) { m.muere = 1; m.t = 0; m.T.corta(.06); } if (vis.has(id) && m.contado !== this.t) { /* ya avanzó arriba */ } else { m.t += dt; this._mini(m, dt); } if (m.t > .5) { m.T.dispose(); this.minis.delete(id); } }
  }
  _mini(m, dt) {
    const T = m.T, t = m.t; m.contado = this.t; m.f += dt; T.empieza(); T.root.position.x = m.x; T.root.position.z = m.z; T.root.rotation.y = m.yaw; T.sqx = 1;
    if (m.muere) { const k = clamp(t / .45); T.eje.position.y = 2.6 * sin(k * PI * .8); T.eje.rotation.set(k * 5, k * 9, 0); T.forma(t, { curva: .8 * k, o: 0, riza: 2 * k }); T.root.scale.setScalar(.50 * (1 - k * k) + .001); T.gesto(E.mareada); }
    else if (m.act === 'nace') { const k = clamp(t / .6); T.eje.position.y = 3.2 * sin(k * PI) * (1 - k * .3); T.eje.rotation.x = -(1 - k) * 7; T.forma(t, { o: .15, f: 3 }); T.gesto(E.feliz); if (!m.plaf && k >= .97) { m.plaf = 1; T.sq = .6; } }
    else if (m.act === 'avisa') { const k = suave(t / .3), q = onda(t, 15) * .04; T.eje.position.y = .05; T.forma(t, { curva: -.20 * k + q, dobla: .3 * k, o: .01, brazos: 1 * k, riza: .4 }); T.sqx = 1 - .22 * k; T.eje.rotation.z = q * 2; T.gesto(E.enojo); }
    else if (m.act === 'salta') { const k = clamp(t / .4); T.eje.position.y = 1.7 * sin(k * PI); T.eje.rotation.x = .5; T.forma(t, { dobla: lerp(-.4, 1.4, suave(k)), o: .02, brazos: 1.2, riza: -.3 }); T.gesto(E.enojo); }
    else { const h = m.f * 2.7, k = h % 1; T.eje.position.y = .85 * 4 * k * (1 - k) * .45; T.sqx = k < .12 || k > .9 ? .8 : 1.06; T.forma(m.f, { o: .12, f: 2.7, curva: (k - .5) * .25, brazos: .4 + .5 * sin(k * PI), riza: .3 }); T.eje.rotation.z = sin(h * PI) * .14; T.gesto(E.normal); }
    T.termina(dt);
  }
  siempre(dt, s) { this.duerme = damp(this.duerme || 0, this.act === 'separa' ? 1 : 0, 6, dt); this.T.gris(this.duerme * .55); this._minis(dt, s); }
  dispose() { for (const m of this.minis.values()) m.T.dispose(); this.minis.clear(); this.T.cuerpo.material.dispose(); super.dispose(); this.matMini.dispose(); }
}
