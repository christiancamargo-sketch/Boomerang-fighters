// ─────────────────────────────────────────────────────────────
// CARAS: dibujadas a mano (vector) sobre una calca pegada a la cabeza,
// como la pintura de un juguete de colección. 8 expresiones por personaje.
// Lienzo de cada expresión: 3:2. x: 0..300, y: 0..200 (la gorra tapa y<25).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

export const EXPR = { normal: 0, parpadeo: 1, feliz: 2, fuerza: 3, ko: 4, sorpresa: 5, pillo: 6, triste: 7 };
const COLS = 4, ROWS = 2, W = 300, H = 200;
const TAU = Math.PI * 2;

const el = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(rx, .1), Math.max(ry, .1), rot, 0, TAU); };
const fill = (c, s) => { c.fillStyle = s; c.fill(); };
const stroke = (c, s, w) => { c.strokeStyle = s; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
const path = (c, pts, close) => { c.beginPath(); pts.forEach((p, i) => (p.length === 2 ? c[i ? 'lineTo' : 'moveTo'](...p) : p.length === 4 ? c.quadraticCurveTo(...p) : c.bezierCurveTo(...p))); if (close) c.closePath(); };

/** Ojo completo. s: −1 izquierda de la imagen, 1 derecha. */
function ojo(c, x, y, s, o, e) {
  const { rx = 20, ry = 25, blanco = '#fff', iris = null, pupila = '#121016', pr = .62, brillo = true, linea = '#121016', borde = 0, rasgado = null, pestana = false, mira = [0, 0] } = o;
  const X = EXPR;
  if (e === X.parpadeo || e === X.feliz) {
    // cerrado: sonrisa (∩) o parpadeo (∪)
    const up = e === X.feliz ? 1 : -.45;
    path(c, [[x - rx, y + 5 * up], [x, y - ry * .95 * up + 5 * up, x + rx, y + 5 * up]]); stroke(c, linea, o.trazo || 7);
    if (pestana) { path(c, [[x + s * rx, y + 4 * up], [x + s * (rx + 9), y - 3]]); stroke(c, linea, 4); }
    return;
  }
  if (e === X.ko) {
    const k = rx * .78;
    path(c, [[x - k, y - k], [x + k, y + k]]); stroke(c, linea, o.trazo ? o.trazo + 2 : 9);
    path(c, [[x + k, y - k], [x - k, y + k]]); stroke(c, linea, o.trazo ? o.trazo + 2 : 9);
    return;
  }
  const big = e === X.sorpresa ? 1.16 : 1, RX = rx * (e === X.sorpresa ? 1.06 : 1), RY = ry * big;
  c.save();
  if (rasgado) { path(c, rasgado(x, y, s, RX, RY), true); } else el(c, x, y, RX, RY, (o.giro || 0) * s);
  if (borde) stroke(c, linea, borde * 2);
  fill(c, blanco); c.clip();
  if (o.sombra !== false && blanco !== pupila) { const g = c.createLinearGradient(0, y - RY, 0, y); g.addColorStop(0, 'rgba(20,16,40,.30)'); g.addColorStop(1, 'rgba(20,16,40,0)'); c.fillStyle = g; c.fillRect(x - RX - 2, y - RY - 2, RX * 2 + 4, RY + 2); }
  let px = x - s * (o.bizco ?? 3) + mira[0], py = y + 1 + mira[1];
  if (e === X.pillo) px += 5; if (e === X.triste) py += 4; if (e === X.fuerza) py += 1;
  const k = e === X.sorpresa ? pr * .72 : pr;
  if (iris) { el(c, px, py, RX * (k + .2), RY * (k + .17)); fill(c, iris); el(c, px, py + RY * .16, RX * (k + .1), RY * k); c.globalAlpha = .35; fill(c, '#fff'); c.globalAlpha = 1; }
  if (o.ranura === 'v') { el(c, px, py, RX * .20 * (e === X.sorpresa ? 2.1 : 1), RY * .78); fill(c, pupila); }
  else if (o.ranura === 'h') { el(c, px, py, RX * .62, RY * .22); fill(c, pupila); }
  else { el(c, px, py, RX * k, RY * (k + .02)); fill(c, pupila); }
  if (brillo) { el(c, px - RX * .24, py - RY * .32, RX * .25, RY * .21, -.4); fill(c, '#fff'); el(c, px + RX * .26, py + RY * .30, RX * .12, RX * .12); c.globalAlpha = .85; fill(c, '#fff'); c.globalAlpha = 1; }
  // párpados
  const lid = e === X.fuerza ? .40 : e === X.pillo ? .50 : e === X.triste ? .30 : (o.parpado || 0);
  if (lid) {
    const inc = e === X.fuerza ? .40 : e === X.triste ? -.34 : e === X.pillo ? .06 : (o.inclina || 0);
    const ly = y - RY + RY * 2 * lid;
    path(c, [[x - RX - 6, y - RY - 8], [x + RX + 6, y - RY - 8], [x + RX + 6, ly - s * inc * RX * .9], [x - RX - 6, ly + s * inc * RX * .9]], true); fill(c, o.piel || '#888');
    path(c, [[x + RX + 6, ly - s * inc * RX * .9], [x - RX - 6, ly + s * inc * RX * .9]]); stroke(c, linea, o.lid || 5);
  }
  c.restore();
  if (borde) { if (rasgado) path(c, rasgado(x, y, s, RX, RY), true); else el(c, x, y, RX, RY, (o.giro || 0) * s); stroke(c, linea, borde); }
  if (pestana) for (const [a, l] of [[-.52, 11], [-.18, 12], [.12, 10]]) { const X0 = x + s * Math.cos(a) * RX, Y0 = y + Math.sin(a) * RY; path(c, [[X0, Y0], [X0 + s * l, Y0 - l * .55]]); stroke(c, linea, 4); }
}
const par = (c, y, sep, o, e) => { ojo(c, 150 - sep, y, -1, o, e); ojo(c, 150 + sep, y, 1, o, e); };

function ceja(c, y, sep, w, color, grosor, e, base = 0) {
  const X = EXPR, t = e === X.fuerza ? .5 : e === X.triste ? -.45 : e === X.sorpresa ? -.12 : e === X.ko ? -.35 : base;
  const dy = e === X.sorpresa ? -9 : e === X.fuerza ? 6 : e === X.feliz ? -4 : 0;
  for (const s of [-1, 1]) {
    const lift = e === X.pillo && s === 1 ? -9 : 0, tt = e === X.pillo ? (s === 1 ? -.15 : .22) : t;
    const x0 = 150 + s * (sep - w), x1 = 150 + s * (sep + w), y0 = y + dy + lift + tt * w * .9, y1 = y + dy + lift - tt * w * .9;
    path(c, [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 - 5, x1, y1]]); stroke(c, color, grosor);
  }
}

/** Boca. tipo: linea | w | grande */
function boca(c, x, y, w, e, o = {}) {
  const X = EXPR, ink = o.tinta || '#121016', gr = o.trazo || 5.5, lengua = o.lengua || '#ff5a72', dent = o.dientes ?? true;
  const abierta = (ww, hh, up = 0) => {
    path(c, [[x - ww, y], [x, y - up, x + ww, y], [x + ww * .92, y + hh * 1.25, x, y + hh * 1.25], [x - ww * .92, y + hh * 1.25, x - ww, y]], true);
    c.save(); fill(c, '#3a0d18'); c.clip(); if (dent) { c.fillStyle = '#fff'; c.fillRect(x - ww, y - 4, ww * 2, hh * .34 + 4); } el(c, x, y + hh * 1.05, ww * .62, hh * .5); fill(c, lengua); c.restore();
    path(c, [[x - ww, y], [x, y - up, x + ww, y], [x + ww * .92, y + hh * 1.25, x, y + hh * 1.25], [x - ww * .92, y + hh * 1.25, x - ww, y]], true); stroke(c, ink, gr);
  };
  if (e === X.feliz) return abierta(w * 1.05, w * .95, 2);
  if (e === X.sorpresa) { el(c, x, y + 8, w * .42, w * .52); fill(c, '#3a0d18'); stroke(c, ink, gr); return; }
  if (e === X.ko) { path(c, [[x - w, y + 8], [x - w * .5, y - 4, x, y + 7], [x + w * .5, y + 18, x + w, y + 4]]); stroke(c, ink, gr); return; }
  if (e === X.fuerza) {
    path(c, [[x - w * .9, y - 2], [x, y - 6, x + w * .9, y - 2], [x + w * .85, y + 17], [x, y + 13, x - w * .85, y + 17]], true); fill(c, '#fff'); stroke(c, ink, gr);
    for (const k of [-.42, 0, .42]) { path(c, [[x + w * k, y - 4], [x + w * k, y + 15]]); stroke(c, ink, 3); } path(c, [[x - w * .86, y + 7], [x + w * .86, y + 7]]); stroke(c, ink, 3); return;
  }
  if (e === X.triste) { path(c, [[x - w * .7, y + 12], [x, y - 6, x + w * .7, y + 12]]); stroke(c, ink, gr); return; }
  if (e === X.pillo) { path(c, [[x - w * .8, y + 3], [x + w * .2, y + 15, x + w, y - 8]]); stroke(c, ink, gr); path(c, [[x + w - 5, y - 12], [x + w + 6, y - 6]]); stroke(c, ink, gr * .8); return; }
  if (o.tipo === 'w') { path(c, [[x - w, y], [x - w * .9, y + 11, x - w * .45, y + 11], [x - w * .05, y + 11, x, y], [x + w * .05, y + 11, x + w * .45, y + 11], [x + w * .9, y + 11, x + w, y]]); stroke(c, ink, gr); return; }
  path(c, [[x - w, y], [x, y + w * .72, x + w, y]]); stroke(c, ink, gr);
}
const chapas = (c, y, sep, color, r = 15, a = .55) => { for (const s of [-1, 1]) { const g = c.createRadialGradient(150 + s * sep, y, 0, 150 + s * sep, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(150 + s * sep - r, y - r, r * 2, r * 2); c.globalAlpha = 1; } };
const espiral = (c, x, y, r, v, color, w) => { c.beginPath(); for (let i = 0; i <= 60 * v; i++) { const a = i / 60 * TAU, k = r * i / (60 * v); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); } stroke(c, color, w); };

const DIBUJO = {
  lienzo(c, e) {
    // líneas de construcción a lápiz azul: es un boceto que todavía no terminan
    c.globalAlpha = .55; c.setLineDash([7, 5]); path(c, [[150, 26], [150, 196]]); stroke(c, '#6fb3e8', 2); path(c, [[30, 100], [270, 100]]); stroke(c, '#6fb3e8', 2); c.setLineDash([]); el(c, 150, 100, 92, 74); stroke(c, '#6fb3e8', 1.6); c.globalAlpha = 1;
    par(c, 100, 47, { rx: 13.5, ry: 19, blanco: '#17151c', pupila: '#17151c', trazo: 7, piel: '#f4efe4', sombra: false, bizco: 2 }, e);
    ceja(c, 66, 47, 13, '#17151c', 6, e); boca(c, 150, 133, 19, e); chapas(c, 128, 88, '#ff9f9a', 17, .6);
  },
  osote(c, e) {
    par(c, 94, 52, { rx: 14, ry: 17, blanco: '#160d08', pupila: '#160d08', piel: '#8d5a36', trazo: 7, sombra: false }, e);
    ceja(c, 64, 52, 17, '#2c170b', 10, e, .12); chapas(c, 122, 92, '#ff7a4a', 17, .5);
    el(c, 150, 128, 17, 11.5); fill(c, '#1b100b'); el(c, 145, 124, 5.5, 3); fill(c, 'rgba(255,255,255,.65)');
  },
  michi(c, e) {
    // tatuaje de líneas en las mejillas
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { path(c, [[150 + s * (84 + i * 3), 122 + i * 12], [150 + s * 108, 118 + i * 14, 150 + s * (132 - i * 5), 124 + i * 15]]); stroke(c, '#ff8fb8', 3.6); }
    path(c, [[150, 34], [142, 47], [150, 60], [158, 47]], true); fill(c, '#ff8fb8'); el(c, 150, 70, 3.4, 3.4); fill(c, '#ff8fb8');
    par(c, 100, 50, { rx: 27, ry: 25, blanco: '#e9ff5a', ranura: 'v', pupila: '#120f1a', linea: '#120f1a', borde: 5, piel: '#3a3350', trazo: 7, parpado: .13, inclina: .16, rasgado: (x, y, s, a, b) => [[x - s * a, y + b * .42], [x - s * a * .55, y - b * 1.12, x + s * a * .55, y - b * 1.02], [x + s * a * 1.05, y - b * .72, x + s * a * 1.12, y - b * .55], [x + s * a * .95, y + b * .55, x + s * a * .2, y + b * .98], [x - s * a * .6, y + b * 1.05, x - s * a, y + b * .42]] }, e);
    path(c, [[141, 129], [150, 125, 159, 129], [150, 139]], true); fill(c, '#ff8fb8'); boca(c, 150, 144, 13, e, { tipo: 'w', tinta: '#120f1a' });
  },
  gotita(c, e) {
    par(c, 98, 45, { rx: 28, ry: 33, pupila: '#0a1138', iris: '#2f7bff', pr: .5, linea: '#081036', piel: '#1746d1', trazo: 8, pestana: true }, e);
    boca(c, 150, 141, 17, e, { tinta: '#081036' }); chapas(c, 134, 88, '#ff6fb0', 17, .75);
  },
  seri(c, e) {
    // registro corrido de serigrafía: el mismo ojo impreso dos veces
    c.save(); c.translate(-5, 4); c.globalAlpha = .9; if (e !== 1 && e !== 2 && e !== 4) for (const s of [-1, 1]) { el(c, 150 + s * 50, 94, 24, 29); fill(c, '#29d3ff'); } c.restore();
    par(c, 94, 50, { rx: 23, ry: 28, pupila: '#2a0a1c', linea: '#2a0a1c', iris: '#ff2f87', pr: .52, piel: '#ff5fa2', trazo: 7.5 }, e);
    ceja(c, 56, 50, 13, '#c21f68', 7, e); el(c, 150, 119, 8.5, 6); fill(c, '#2a0a1c'); el(c, 147, 117, 2.6, 1.7); fill(c, '#ffb9d6');
    c.globalAlpha = .55; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { el(c, 150 + s * (87 + (i % 3) * 9), 122 + Math.floor(i / 3) * 9, 3, 3); fill(c, '#fff4f7'); } c.globalAlpha = 1;
  },
  zurci(c, e) {
    ojo(c, 100, 98, -1, { rx: 26, ry: 29, pupila: '#1c1208', iris: '#4bbf6b', pr: .48, linea: '#1c1208', piel: '#d99b3d', trazo: 8, borde: 4 }, e);
    ceja(c, 58, 50, 15, '#7c2a35', 9, e);
    const w = 34, y = 141, X = EXPR, up = e === X.triste || e === X.ko ? -12 : e === X.fuerza ? 0 : 13;
    path(c, [[150 - w, y], [150, y + up * 1.6, 150 + w, y]]); stroke(c, '#1c1208', 5);
    for (let i = -3; i <= 3; i++) { const t = i / 3.4, yy = y + up * .8 * (1 - t * t); path(c, [[150 + t * w, yy - 7], [150 + t * w + 2, yy + 7]]); stroke(c, '#fff3d6', 4); }
    chapas(c, 128, 88, '#ff6a4a', 15, .55);
  },
  pegote(c, e) {
    par(c, 90, 44, { rx: 25, ry: 24, blanco: '#fff6d8', pupila: '#1a0a0a', pr: .42, linea: '#1a0a0a', borde: 5, piel: '#c92d18', trazo: 8, parpado: .30, inclina: .22, lid: 6 }, e);
    ceja(c, 60, 46, 18, '#1a0a0a', 9, e, .4);
    const X = EXPR;
    if (e === X.normal || e === X.pillo || e === X.parpadeo) {
      const tilt = e === X.pillo ? 9 : 0;
      path(c, [[92, 132 + tilt], [150, 150, 208, 132 - tilt], [200, 172 - tilt, 150, 174], [100, 172 + tilt, 92, 132 + tilt]], true); c.save(); fill(c, '#fff'); c.clip(); for (let i = -4; i <= 4; i++) { path(c, [[150 + i * 13, 128], [150 + i * 12, 178]]); stroke(c, '#1a0a0a', 2.6); } path(c, [[96, 152], [150, 163, 204, 152]]); stroke(c, '#1a0a0a', 2.6); c.restore();
      path(c, [[92, 132 + tilt], [150, 150, 208, 132 - tilt], [200, 172 - tilt, 150, 174], [100, 172 + tilt, 92, 132 + tilt]], true); stroke(c, '#1a0a0a', 5);
    } else boca(c, 150, 140, 32, e, { tinta: '#1a0a0a' });
  },
  axo(c, e) {
    par(c, 100, 72, { rx: 11.5, ry: 14.5, blanco: '#2a0f1c', pupila: '#2a0f1c', trazo: 7, piel: '#ffb4c6', sombra: false, bizco: 1 }, e);
    const X = EXPR; if (e === X.normal || e === X.parpadeo) { path(c, [[112, 121], [150, 150, 188, 121]]); stroke(c, '#7a1f44', 6); for (const s of [-1, 1]) { path(c, [[150 + s * 38, 116], [150 + s * 43, 124]]); stroke(c, '#7a1f44', 5); } } else boca(c, 150, 126, 27, e, { tinta: '#7a1f44' });
    chapas(c, 126, 86, '#ff3d78', 19, .6); for (const [x, y] of [[120, 50], [136, 40], [186, 52], [172, 38]]) { el(c, x, y, 4, 4); c.globalAlpha = .5; fill(c, '#ff7fa4'); c.globalAlpha = 1; }
  },
  cabrito(c, e) {
    par(c, 90, 51, { rx: 24, ry: 21, blanco: '#ffb52e', ranura: 'h', pupila: '#17090a', linea: '#120a10', borde: 5, piel: '#35343d', trazo: 7, parpado: .2, inclina: .2 }, e);
    ceja(c, 60, 52, 20, '#8f8da0', 9, e, .3);
    if (e === EXPR.ko) { path(c, [[143, 44], [157, 58]]); stroke(c, '#ff3b30', 5); path(c, [[157, 44], [143, 58]]); stroke(c, '#ff3b30', 5); }
    else { el(c, 150, 50, 11, e === 1 ? 2.5 : 11); fill(c, '#120a10'); if (e !== 1) { el(c, 150, 50, 7.5, 7.5); fill(c, '#ff3b30'); el(c, 147, 47, 2.4, 2); fill(c, '#ffd7cf'); } }
    for (const s of [-1, 1]) { el(c, 150 + s * 13, 126, 5.5, 3.8, s * .5); fill(c, '#0d0a10'); } boca(c, 150, 148, 15, e, { tinta: '#0d0a10', dientes: false });
  },
  calaca(c, e) {
    for (const s of [-1, 1]) {
      const x = 150 + s * 47, y = 97; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; el(c, x + Math.cos(a) * 31, y + Math.sin(a) * 32, 7.5, 7.5); fill(c, i % 2 ? '#ff2f87' : '#ff9d1c'); }
      el(c, x, y, 29, 30); fill(c, '#17101a');
      const X = EXPR; if (e === X.ko) { espiral(c, x, y, 18, 2.6, '#ff2f87', 4); }
      else if (e === X.feliz || e === X.parpadeo) { const u = e === X.feliz ? 1 : -.5; path(c, [[x - 15, y + 5 * u], [x, y - 17 * u, x + 15, y + 5 * u]]); stroke(c, '#ff77b2', 6); }
      else { const k = e === X.sorpresa ? 13 : 10; el(c, x - s * 2 + (e === X.pillo ? 5 : 0), y + (e === X.triste ? 5 : 0), k, k * 1.12); c.shadowColor = '#ff2f87'; c.shadowBlur = 16; fill(c, '#ff5fa5'); c.shadowBlur = 0; el(c, x - s * 2 - 3, y - 4, 3.4, 3.2); fill(c, '#fff'); if (e === X.fuerza) { path(c, [[x - s * 30, y - 6], [x + s * 28, y - 30], [x + s * 28, y - 40], [x - s * 30, y - 40]], true); fill(c, '#f1ead9'); } }
    }
    path(c, [[150, 116], [141, 131, 143, 133], [150, 128], [157, 133], [159, 131, 150, 116]], true); fill(c, '#17101a');
    path(c, [[108, 152], [150, 168, 192, 152]]); stroke(c, '#17101a', 4.5); for (let i = -3; i <= 3; i++) { const x = 150 + i * 11.5, y = 158 - Math.abs(i) * 1.6; path(c, [[x, y - 8], [x, y + 9]]); stroke(c, '#17101a', 3.4); }
    path(c, [[150, 34], [142, 44], [150, 56], [158, 44]], true); fill(c, '#00b7c4'); for (const s of [-1, 1]) { path(c, [[150 + s * 14, 40], [150 + s * 34, 30, 150 + s * 40, 46]]); stroke(c, '#00b7c4', 4); el(c, 150 + s * 42, 50, 3.6, 3.6); fill(c, '#ff9d1c'); }
  },
  espiral(c, e) {
    const alm = (x, y, s, a, b) => [[x - s * a * .95, y + b * .75], [x - s * a * 1.1, y - b * .55, x - s * a * .1, y - b * .95], [x + s * a * .95, y - b * 1.25, x + s * a * 1.12, y - b * .55], [x + s * a * 1.1, y + b * .7, x + s * a * .05, y + b * .98], [x - s * a * .6, y + b * 1.1, x - s * a * .95, y + b * .75]];
    par(c, 102, 52, { rx: 33, ry: 31, blanco: '#0b0d14', pupila: '#0b0d14', iris: null, linea: '#0b0d14', piel: '#3ccf91', trazo: 8, rasgado: alm, sombra: false, bizco: 8 }, e);
    if (![1, 2, 4].includes(e)) for (const s of [-1, 1]) { c.save(); path(c, alm(150 + s * 52, 102, s, 33, 31), true); c.clip(); c.globalAlpha = .5; el(c, 150 + s * 52, 128, 26, 14); fill(c, '#7a4bff'); c.globalAlpha = 1; c.restore(); }
    espiral(c, 150, 46, 13, 2.3, '#0f6f57', 4.2); boca(c, 150, 152, 13, e, { tinta: '#0b3b30' }); for (const [x, y] of [[92, 58], [84, 68], [208, 58], [216, 68]]) { el(c, x, y, 3.6, 3.6); c.globalAlpha = .55; fill(c, '#0f6f57'); c.globalAlpha = 1; }
  },
  generico(c, e) {
    // código de barras en la frente; cara impresa, plana
    let x = 118; for (const w of [3, 1.6, 4, 1.6, 2.4, 5, 1.6, 3, 1.6, 4, 2, 5, 1.6, 2.4]) { c.fillStyle = '#26262a'; c.fillRect(x, 34, w, 20); x += w + 2; } c.fillStyle = '#26262a'; c.font = '700 8px "Barlow Condensed", Arial'; c.fillText('0 000000 000000', 121, 62);
    const X = EXPR;
    for (const s of [-1, 1]) { const ex = 150 + s * 50, y = 100; if (e === X.ko) { path(c, [[ex - 14, y - 12], [ex + 14, y + 12]]); stroke(c, '#26262a', 7); path(c, [[ex + 14, y - 12], [ex - 14, y + 12]]); stroke(c, '#26262a', 7); } else if (e === X.parpadeo || e === X.feliz) { c.fillStyle = '#26262a'; c.fillRect(ex - 17, y, 34, 6); } else { const h = e === X.sorpresa ? 34 : e === X.fuerza ? 16 : 24; c.fillStyle = '#26262a'; c.fillRect(ex - 15, y - h / 2, 30, h); c.fillStyle = '#ff3b30'; c.fillRect(ex - 5 - s * 3 + (e === X.pillo ? 6 : 0), y - 5, 10, 10); } if (e === X.fuerza || e === X.pillo) { path(c, [[ex - s * 20, y - 14], [ex + s * 20, y - 26]]); stroke(c, '#26262a', 7); } }
    const y = 145; if (e === X.sorpresa) { c.fillStyle = '#26262a'; c.fillRect(136, y - 8, 28, 22); } else if (e === X.feliz || e === X.pillo) { path(c, [[118, y], [150, y + (e === X.feliz ? 18 : 8), 182, y - (e === X.pillo ? 8 : 0)]]); stroke(c, '#26262a', 6); } else { c.fillStyle = '#26262a'; c.fillRect(118, y, 64, 6); }
  },
  // Final de la historia: Don Genérico por fin tiene una cara dibujada a mano
  generico2(c, e) {
    DIBUJO.lienzo.call(null, c, e); c.save(); c.translate(150, 46); c.rotate(-.05); c.fillStyle = '#d6245f'; c.font = '900 26px "Barlow Condensed", Arial'; c.textAlign = 'center'; c.fillText('★ 1/1 ★', 0, 6); c.restore();
  },
};

const cache = new Map();
/** Textura con las 8 expresiones. res = píxeles de alto por expresión. */
export function texturaCara(id, res = 256) {
  const k = `${id}@${res}`; if (cache.has(k)) return cache.get(k);
  const s = res / H, cv = document.createElement('canvas'); cv.width = Math.round(W * s) * COLS; cv.height = res * ROWS;
  const c = cv.getContext('2d'); const fn = DIBUJO[id] || DIBUJO.lienzo;
  for (let e = 0; e < 8; e++) { c.save(); c.translate((e % COLS) * Math.round(W * s), Math.floor(e / COLS) * res); c.beginPath(); c.rect(1, 1, W * s - 2, res - 2); c.clip(); c.scale(s, s); fn(c, e); c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; t.repeat.set(1 / COLS, 1 / ROWS); t.userData = { compartida: true };
  cache.set(k, t); return t;
}
export const celda = (e, out) => out.set((e % COLS) / COLS, Math.floor(e / COLS) / ROWS);
