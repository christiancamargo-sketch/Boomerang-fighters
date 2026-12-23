// ─────────────────────────────────────────────────────────────
// CALCAS DEL ELENCO: un solo atlas con todas las etiquetas GENERIK, los
// letreros INKCAP de los objetos y las caras impresas. Se dibuja una vez.
// Cada entrada: [ancho px, alto px, dibujo(c, w, h, e)]. Si termina en «cara»
// ocupa 4 × 2 celdas, una por expresión (mismas que caras.js).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { logoTinta } from '../marca.js';

export const X = { normal: 0, parpadeo: 1, feliz: 2, fuerza: 3, ko: 4, sorpresa: 5, pillo: 6, triste: 7 };
const TAU = Math.PI * 2, F = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif', INK = '#1b1a1f', PAPEL = '#f8f4ea', ROJO = '#cf4b38', NEON = '#ccff00', NEGRO = '#0b0b0d';
const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const el = (c, x, y, a, b, r = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(a, .1), Math.max(b, .1), r, 0, TAU); };
const fill = (c, s) => { c.fillStyle = s; c.fill(); }, stroke = (c, s, w) => { c.strokeStyle = s; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
const via = (c, p, cierra) => { c.beginPath(); p.forEach((q, i) => (q.length === 2 ? c[i ? 'lineTo' : 'moveTo'](...q) : q.length === 4 ? c.quadraticCurveTo(...q) : c.bezierCurveTo(...q))); if (cierra) c.closePath(); };
const caja = (c, x, y, w, h, r, s) => { c.beginPath(); c.roundRect(x, y, w, h, r); fill(c, s); };
function txt(c, t, x, y, px, col = INK, { peso = 700, it = false, al = 'center', max, giro = 0, esp = 0 } = {}) { c.save(); c.translate(x, y); c.rotate(giro); c.font = `${it ? 'italic ' : ''}${peso} ${px}px ${F}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; if ('letterSpacing' in c) c.letterSpacing = `${esp}px`; max ? c.fillText(t, 0, 0, max) : c.fillText(t, 0, 0); if ('letterSpacing' in c) c.letterSpacing = '0px'; c.restore(); }
function barras(c, x, y, w, h, sem = 7, col = INK, n = 22) { const r = azar(sem * 991 + 3), a = Array.from({ length: n * 2 }, () => .5 + (r() * 3 | 0) * .75), s = a.reduce((q, v) => q + v, 0); c.fillStyle = col; let p = x; a.forEach((v, i) => { const q = v / s * w; if (i % 2 === 0) c.fillRect(p, y, q, h); p += q; }); }
const logo = (c, col, x, y, w, giro = 0) => { const l = logoTinta(col, 900); c.save(); c.translate(x, y); c.rotate(giro); if (l) c.drawImage(l, -w / 2, -w * l.height / l.width / 2, w, w * l.height / l.width); else txt(c, 'INKCAP', 0, 0, w * .36, col, { peso: 900, it: true }); c.restore(); };
const generik = (c, x, y, px, col = INK, o = {}) => txt(c, 'GENERIK', x, y, px, col, { peso: 700, esp: px * .04, ...o });
/** Tinta de sello: come un poco los bordes para que se vea estampado. */
function gastado(c, w, h, sem, n = 90, k = .05) { const r = azar(sem); c.save(); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { el(c, r() * w, r() * h, r() * w * k * .22 + .4, r() * w * k * .14 + .4, r() * 3); c.globalAlpha = .35 + r() * .5; fill(c, '#000'); } c.restore(); }
function sello(c, t, x, y, w, h, col, giro = -.08) { c.save(); c.translate(x, y); c.rotate(giro); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h * .16); stroke(c, col, h * .085); txt(c, t, 0, h * .03, h * .72, col, { peso: 900, max: w * .86 }); c.restore(); }

// ── Caras impresas ───────────────────────────────────────────
function caraCopia(c, w, h, e) { // impresa fuera de registro: un ojo grande, otro chico
  const k = h / 200; c.save(); c.scale(k, k); const W = w / k, m = W / 2;
  const capa = (dx, dy, col, solo) => { c.save(); c.translate(dx, dy);
    const ojo = (x, y, r, s) => {
      if (e === X.parpadeo) { via(c, [[x - r, y + 2], [x + r, y + 4]]); stroke(c, col, 9); return; } if (e === X.feliz) { via(c, [[x - r, y + 10], [x, y - r * 1.2, x + r, y + 10]]); stroke(c, col, 10); return; }
      if (e === X.ko) { for (const q of [-1, 1]) { via(c, [[x - r * .75, y - r * .75 * q], [x + r * .75, y + r * .75 * q]]); stroke(c, col, 11); } return; }
      const g = e === X.sorpresa ? 1.18 : 1; el(c, x, y, r * g, r * 1.12 * g); if (solo) { fill(c, col); return; } fill(c, '#fffdf6'); stroke(c, col, 7); const px = x + (e === X.pillo ? 7 : s * 5), py = y + (e === X.triste ? 6 : 1), p = r * (e === X.sorpresa ? .30 : .48); el(c, px, py, p, p * 1.1); fill(c, col); el(c, px - p * .3, py - p * .4, p * .3, p * .3); fill(c, '#fff');
      if (e === X.fuerza || e === X.triste) { const q = (e === X.fuerza ? 1 : -1) * s; c.save(); el(c, x, y, r * g + 3, r * 1.12 * g + 3); c.clip(); via(c, [[x - r * 1.4, y - r * 1.6], [x + r * 1.4, y - r * 1.6], [x + r * 1.4, y - r * .45 - q * r * .5], [x - r * 1.4, y - r * .45 + q * r * .5]], true); fill(c, '#cfc6b4'); c.restore(); via(c, [[x - r * 1.15, y - r * .45 + q * r * .42], [x + r * 1.15, y - r * .45 - q * r * .42]]); stroke(c, col, 9); }
    };
    ojo(m - 66, 78, 34, -1); ojo(m + 62, 88, 25, 1);
    const b = 152; if (e === X.fuerza) { c.beginPath(); c.roundRect(m - 36, b - 14, 74, 28, 6); if (solo) fill(c, col); else { fill(c, '#fffdf6'); stroke(c, col, 7); for (let i = 1; i < 5; i++) { via(c, [[m - 36 + i * 14.8, b - 13], [m - 36 + i * 14.8, b + 13]]); stroke(c, col, 4); } } }
    else if (e === X.sorpresa) { el(c, m + 2, b + 4, 13, 17); fill(c, col); } else if (e === X.feliz) { via(c, [[m - 34, b - 10], [m + 2, b + 34, m + 40, b - 14], [m - 34, b - 10]], true); fill(c, solo ? col : '#7a2430'); stroke(c, col, 7); } else if (e === X.ko) { via(c, [[m - 40, b], [m - 25, b - 14, m - 12, b], [m, b + 14, m + 14, b], [m + 28, b - 14, m + 40, b]]); stroke(c, col, 8); } else if (e === X.triste) { via(c, [[m - 30, b + 12], [m, b - 14, m + 32, b + 10]]); stroke(c, col, 8); } else if (e === X.pillo) { via(c, [[m - 30, b + 2], [m + 8, b + 14, m + 42, b - 14]]); stroke(c, col, 8); } else { via(c, [[m - 32, b - 2], [m - 6, b + 9, m + 12, b + 1], [m + 26, b - 5, m + 38, b + 3]]); stroke(c, col, 8); }
    c.restore(); };
  c.globalAlpha = .5; capa(7, 5, '#c98f86', true); c.globalAlpha = 1; capa(0, 0, INK); c.restore();
}
function bocaCaja(c, w, h, e) { // la etiqueta de código de barras hace de dientes
  caja(c, 3, 3, w - 6, h - 6, 10, PAPEL); const y0 = h * .16, H = h * .50; c.save(); const r = azar(17);
  if (e === X.ko || e === X.triste) { for (let i = 0; i < 17; i++) { const x = w * .07 + i * w * .0515, d = Math.sin(i * .75) * h * .10; c.fillStyle = INK; c.fillRect(x, y0 + d + h * .04, 2 + (r() * 3 | 0) * w * .008, H * .84); } }
  else if (e === X.fuerza) { const n = 9; c.fillStyle = INK; caja(c, w * .05, y0 - h * .06, w * .90, H + h * .16, 8, INK); for (let i = 0; i < n; i++) { const x = w * .065 + i * w * .0975; caja(c, x, y0 - h * .02, w * .082, H * .48, 4, PAPEL); caja(c, x, y0 + H * .56, w * .082, H * .48, 4, PAPEL); } }
  else barras(c, w * .07, y0, w * .86, H, 5, INK, 20);
  c.restore(); if (e !== X.fuerza) { txt(c, '7 501055 0 COPIA 4', w / 2, h * .80, h * .17, INK, { peso: 600, esp: 2, max: w * .84 }); } else txt(c, 'GENERIK', w / 2, h * .89, h * .14, INK, { esp: 3 });
}

// ── Dibujos ──────────────────────────────────────────────────
/** Carita cosida del monito de práctica: ojos de botón y boca de hilo. */
function caraTrapo(c, w, h, e) {
  const m = w / 2, H = '#5b3420', y = h * .42; for (const q of [-1, 1]) { const x = m + q * w * .20; if (e === X.ko) { via(c, [[x - 20, y - 20], [x + 20, y + 20]]); stroke(c, H, 9); via(c, [[x + 20, y - 20], [x - 20, y + 20]]); stroke(c, H, 9); } else if (e === X.parpadeo || e === X.feliz) { via(c, [[x - 22, y + 4], [x, e === X.feliz ? y - 22 : y + 12, x + 22, y + 4]]); stroke(c, H, 9); } else { const r = e === X.sorpresa ? 29 : 24; el(c, x, y, r, r); fill(c, q < 0 ? '#2b3a8f' : '#e23b4e'); el(c, x, y, r * .72, r * .72); stroke(c, '#ffffff55', 3); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { el(c, x + a * 6, y + b * 6, 3.4, 3.4); fill(c, '#fffaf0'); } } if (e === X.fuerza || e === X.pillo) { via(c, [[x - 26 * q, y - 24], [x + 24 * q, y - 40]]); stroke(c, H, 9); } }
  const by = h * .76; via(c, e === X.sorpresa ? [[m - 14, by], [m, by - 24, m + 14, by], [m, by + 24, m - 14, by]] : e === X.ko || e === X.triste ? [[m - 30, by + 8], [m, by - 16, m + 30, by + 8]] : [[m - 36, by - 8], [m, by + (e === X.feliz ? 34 : 18), m + 36, by - 8]]); stroke(c, H, 8); for (const q of [-.6, 0, .6]) { via(c, [[m + q * 36, by - 4], [m + q * 36, by + 14]]); if (e !== X.sorpresa && e !== X.ko) stroke(c, H, 5); } for (const q of [-1, 1]) { c.globalAlpha = .45; el(c, m + q * w * .36, h * .66, 18, 13); fill(c, '#ff6a6a'); c.globalAlpha = 1; }
}
const D = {
  cara_trapo: [250, 174, caraTrapo, 1],
  cara_copia: [250, 152, caraCopia, 1],
  boca_caja: [224, 96, bocaCaja, 1],
  colgante: [128, 178, (c, w, h) => { generik(c, w / 2, h * .28, 34); barras(c, 14, h * .42, w - 28, h * .26, 3); txt(c, '$19.90', w / 2, h * .84, 40, ROJO, { peso: 900 }); }],
  barras_pecho: [240, 168, (c, w, h) => { generik(c, w / 2, h * .17, 48, '#57534b'); barras(c, w * .14, h * .36, w * .72, h * .42, 9, '#57534b'); txt(c, '0 00000 00000 0', w / 2, h * .90, 24, '#57534b', { peso: 600 }); }],
  fragil: [300, 250, (c, w, h) => { const q = '#6a4a35'; txt(c, 'FRÁGIL', w / 2, h * .22, 88, q, { peso: 900 }); for (const x of [.25, .75]) { via(c, [[w * x, h * .46], [w * x + 30, h * .64], [w * x + 12, h * .64], [w * x + 12, h * .86], [w * x - 12, h * .86], [w * x - 12, h * .64], [w * x - 30, h * .64]], true); fill(c, q); } c.fillStyle = q; c.fillRect(w * .13, h * .90, w * .74, 8); via(c, [[w * .43, h * .46], [w * .57, h * .46], [w * .55, h * .66], [w * .5, h * .70, w * .45, h * .66]], true); fill(c, q); c.fillRect(w * .488, h * .67, 8, h * .15); c.fillRect(w * .45, h * .81, w * .10, 7); gastado(c, w, h, 5, 120); }],
  envio: [340, 182, (c, w, h) => { caja(c, 2, 2, w - 4, h - 4, 10, PAPEL); generik(c, 18, h * .19, 50, INK, { al: 'left' }); c.fillStyle = INK; c.fillRect(16, h * .34, w - 32, 4); barras(c, 18, h * .42, w * .56, h * .34, 21); txt(c, 'COPIA N.º 000417', 18, h * .87, 27, INK, { al: 'left', peso: 600 }); txt(c, 'HECHO', w * .815, h * .52, 34, ROJO, { peso: 900 }); txt(c, 'POR NADIE', w * .815, h * .69, 27, ROJO, { peso: 900 }); }],
  quitacolor: [330, 286, (c, w, h) => { caja(c, 2, 2, w - 4, h - 4, 16, PAPEL); caja(c, 2, 2, w - 4, h * .30, 16, '#767a83'); c.fillStyle = '#767a83'; c.fillRect(2, h * .2, w - 4, h * .11); generik(c, w / 2, h * .17, 58, PAPEL); txt(c, 'QUITACOLOR', w / 2, h * .44, 66, INK, { peso: 900, max: w * .92 }); const g = c.createLinearGradient(w * .12, 0, w * .88, 0); [['0', '#ff2f87'], ['.25', '#ffb000'], ['.5', '#8fd400'], ['.68', '#b9b7b0'], ['1', '#8a8a8c']].forEach(([a, b]) => g.addColorStop(+a, b)); caja(c, w * .10, h * .58, w * .80, h * .14, 12, g); txt(c, 'TODO GRIS EN 1 PASADA', w / 2, h * .84, 34, INK, { peso: 700, max: w * .86 }); }],
  etiqueta_gigante: [560, 500, (c, w, h) => { generik(c, w / 2, h * .13, 136, INK, { peso: 800, max: w * .94 }); c.fillStyle = INK; c.fillRect(w * .05, h * .265, w * .90, 8); barras(c, w * .05, h * .32, w * .90, h * .33, 13, INK, 26); txt(c, 'TALLA ÚNICA · 100 % COPIA', w / 2, h * .725, 44, INK, { peso: 700, max: w * .9 }); c.save(); sello(c, 'NO DESPEGAR', w * .5, h * .885, w * .74, 84, ROJO, -.035); c.restore(); }],
  diana_espalda: [260, 260, (c, w) => { const m = w / 2; el(c, m, m, m * .92, m * .92); stroke(c, NEGRO, 13); el(c, m, m, m * .62, m * .62); stroke(c, NEGRO, 13); txt(c, '¡AQUÍ!', m, m * 1.04, 84, NEGRO, { peso: 900, it: true, max: m * 1.1 }); }],
  // ── Borrabardas ──
  et_borra: [440, 216, (c, w, h) => { caja(c, 2, 2, w - 4, h - 4, 14, PAPEL); caja(c, 2, 2, w - 4, h * .30, 14, '#ffb21a'); c.fillStyle = '#ffb21a'; c.fillRect(2, h * .2, w - 4, h * .11); generik(c, 18, h * .175, 46, INK, { al: 'left', peso: 900 }); txt(c, '20 L', w - 18, h * .175, 40, INK, { al: 'right', peso: 900 }); txt(c, 'BORRABARDAS', w / 2, h * .505, 82, INK, { peso: 900, max: w * .92 }); txt(c, 'PINTURA GRIS PAREJO', w / 2, h * .73, 36, ROJO, { peso: 900, max: w * .7 }); txt(c, 'TAPA TODO. NO PREGUNTA.', w / 2, h * .885, 25, INK, { peso: 600, max: w * .8 }); }],
  tapa_borra: [300, 300, (c, w) => { const m = w / 2; c.save(); c.translate(m, m); for (const [t, a0] of [['PINTURA GRIS PAREJO', -PI2], ['ABRIR CON CUIDADO', PI2]]) { const L = [...t], abajo = a0 > 0; c.font = `900 31px ${F}`; c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; const paso = 18.4 / (m * .83); L.forEach((q, i) => { const a = a0 + (i - (L.length - 1) / 2) * paso * (abajo ? -1 : 1); c.save(); c.rotate(a); c.translate(m * .83, 0); c.rotate(abajo ? -PI2 : PI2); c.fillText(q, 0, 0); c.restore(); }); } c.restore(); generik(c, m, m, 54, INK, { peso: 900, max: w * .5 }); }],
  diana_inkcap: [320, 320, (c, w) => { const m = w / 2; el(c, m, m, m * .93, m * .93); stroke(c, NEGRO, 15); el(c, m, m, m * .72, m * .72); fill(c, NEGRO); logo(c, NEON, m, m, m * 1.24, -.05); }],
  // ── Zumbona ──
  placa_zumb: [300, 116, (c, w, h) => { caja(c, 2, 2, w - 4, h - 4, 12, PAPEL); txt(c, 'ZUMBONA', 14, h * .33, 62, INK, { al: 'left', peso: 900, it: true, max: w * .62 }); txt(c, 'TATÚS EN SERIE', 14, h * .74, 30, ROJO, { al: 'left', peso: 900, max: w * .6 }); barras(c, w * .69, h * .14, w * .26, h * .52, 31, INK, 12); generik(c, w * .82, h * .80, 22); }],
  // ── Don Espresso ──
  manometro: [180, 180, (c, w) => { const m = w / 2; el(c, m, m, m * .98, m * .98); fill(c, '#fffaf0'); const a0 = PI2 + .7, a1 = PI2 - .7 + TAU; c.beginPath(); c.arc(m, m, m * .80, a1 - 1.25, a1); c.lineCap = 'butt'; c.strokeStyle = '#e0202f'; c.lineWidth = m * .22; c.stroke(); for (let i = 0; i <= 10; i++) { const a = lerp2(a0, a1, i / 10), r = i % 5 ? .78 : .70; via(c, [[m + Math.cos(a) * m * r, m + Math.sin(a) * m * r], [m + Math.cos(a) * m * .90, m + Math.sin(a) * m * .90]]); stroke(c, INK, i % 5 ? 3 : 5); } txt(c, 'BAR', m, m * 1.62, 22, INK, { peso: 900 }); }],
  logo_neon: [260, 112, (c, w, h) => logo(c, NEON, w / 2, h / 2, w * .96)],
  grano: [150, 150, (c, w) => { const m = w / 2; el(c, m, m, m * .86, m * .86); fill(c, NEON); c.save(); c.translate(m, m); c.rotate(.6); el(c, 0, 0, m * .40, m * .62); fill(c, NEGRO); via(c, [[0, -m * .60], [m * .30, -m * .2, -m * .30, m * .2, 0, m * .60]]); stroke(c, NEON, 9); c.restore(); }],
  et_espresso: [360, 198, (c, w, h) => { caja(c, 2, 2, w - 4, h - 4, 14, PAPEL); txt(c, 'DON ESPRESSO', w / 2, h * .22, 62, INK, { peso: 900, it: true, max: w * .9 }); c.fillStyle = ROJO; c.fillRect(20, h * .38, w - 40, 5); txt(c, 'CAFÉ SIN GANAS', w / 2, h * .53, 38, ROJO, { peso: 900 }); barras(c, 24, h * .66, w * .5, h * .24, 44); generik(c, w * .78, h * .79, 34); }],
  // ── La Cabra Brava ──
  arete_cabra: [100, 122, (c, w, h) => { generik(c, w / 2, h * .26, 27); barras(c, 12, h * .40, w - 24, h * .24, 8, INK, 10); txt(c, 'N.º 13', w / 2, h * .82, 32, ROJO, { peso: 900 }); }],
  // ── La Copiadora ──
  placa_copiadora: [380, 76, (c, w, h) => { caja(c, 1, 1, w - 2, h - 2, 12, '#3b3946'); generik(c, w * .34, h * .52, 46, '#f4efe2'); txt(c, 'COPIADORA 3000', w * .80, h * .52, 21, '#19c8e8', { peso: 900 }); }],
  cajon_oficio: [380, 76, (c, w, h) => { caja(c, 1, 1, w - 2, h - 2, 12, PAPEL); txt(c, 'TAMAÑO OFICIO', w * .32, h * .52, 34, INK, { peso: 900, it: true }); barras(c, w * .62, 14, w * .33, h - 28, 33); }],
  pantalla_copia: [120, 102, (c, w, h) => { caja(c, 1, 1, w - 2, h - 2, 10, '#0c3a2a'); txt(c, 'COPIAS', w / 2, h * .28, 24, '#7dffb0', { peso: 900 }); txt(c, '9999', w / 2, h * .66, 44, '#7dffb0', { peso: 900 }); }],
  cara_papel: [150, 200, (c, w, h) => { caja(c, 0, 0, w, h, 4, '#f4f1ea'); c.fillStyle = '#9a9da6'; c.fillRect(14, 14, w - 28, h * .60); el(c, w / 2, h * .40, w * .33, h * .20); fill(c, '#d4d5da'); for (const q of [-1, 1]) { el(c, w / 2 + q * 20, h * .38, 9, 13); fill(c, '#4b4d57'); } via(c, [[w / 2 - 16, h * .50], [w / 2, h * .53, w / 2 + 16, h * .50]]); stroke(c, '#4b4d57', 5); c.fillStyle = '#6b6862'; c.fillRect(w * .17, h * .20, w * .66, 13); generik(c, w / 2, h * .82, 32); }],
  et_copiadora: [390, 180, (c, w, h) => { caja(c, 2, 2, w - 4, h - 4, 14, PAPEL); txt(c, 'COPIA FIEL', w / 2, h * .24, 60, INK, { peso: 900, it: true }); txt(c, '(MÁS O MENOS)', w / 2, h * .50, 32, ROJO, { peso: 900 }); barras(c, 26, h * .66, w * .46, h * .24, 91); generik(c, w * .76, h * .79, 38); }],
  // ── Don Genérico ──
  bigote_barras: [270, 84, (c, w, h) => { const m = w / 2; c.save(); via(c, [[m, h * .34], [m + w * .10, h * .02, m + w * .26, h * .02, m + w * .34, h * .34], [m + w * .40, h * .58, m + w * .47, h * .44, m + w * .485, h * .16], [m + w * .53, h * .80, m + w * .36, h * 1.06, m + w * .20, h * .92], [m + w * .10, h * .86, m + w * .04, h * .78, m, h * .62], [m - w * .04, h * .78, m - w * .10, h * .86, m - w * .20, h * .92], [m - w * .36, h * 1.06, m - w * .53, h * .80, m - w * .485, h * .16], [m - w * .47, h * .44, m - w * .40, h * .58, m - w * .34, h * .34], [m - w * .26, h * .02, m - w * .10, h * .02, m, h * .34]], true); fill(c, '#f8f4ea'); c.clip(); barras(c, 0, 0, w, h, 77, INK, 25); c.restore(); }],
  frente_gen: [150, 45, (c, w, h) => { generik(c, w / 2, h * .55, 38, '#3a3942'); }],
  et_generico: [350, 196, (c, w, h) => { caja(c, 2, 2, w - 4, h - 4, 12, PAPEL); txt(c, 'HECHO EN SERIE', w / 2, h * .23, 50, INK, { peso: 900, it: true }); txt(c, 'NO MIRAR ADENTRO', w / 2, h * .49, 31, ROJO, { peso: 900 }); barras(c, 24, h * .65, w * .5, h * .25, 13); generik(c, w * .77, h * .78, 36); }],
  cara_blanca: [250, 228, (c, w, h) => { const m = w / 2, L = '#a9b7cc'; c.globalAlpha = .9; el(c, m, h * .5, w * .40, h * .43); stroke(c, L, 3); via(c, [[m, h * .06], [m + 5, h * .5, m, h * .94]]); stroke(c, L, 3); via(c, [[w * .09, h * .50], [m, h * .56, w * .91, h * .50]]); stroke(c, L, 3); via(c, [[w * .14, h * .66], [m, h * .72, w * .86, h * .66]]); stroke(c, L, 2); c.globalAlpha = 1; for (const q of [-1, 1]) { el(c, m + q * w * .17, h * .52, w * .060, h * .105, q * .06); fill(c, '#3b4252'); el(c, m + q * w * .17 + 4, h * .475, 5, 6); fill(c, '#ffffff'); via(c, [[m + q * w * .10, h * .335], [m + q * w * .17, h * .30, m + q * w * .25, h * .36]]); stroke(c, '#7c89a0', 5); } via(c, [[m - w * .07, h * .73], [m, h * .695, m + w * .07, h * .73]]); stroke(c, '#3b4252', 6); }],
  gafete: [90, 112, (c, w, h) => { caja(c, 1, 1, w - 2, h - 2, 9, PAPEL); c.fillStyle = ROJO; c.fillRect(1, 12, w - 2, 24); txt(c, 'JEFE', w / 2, 25, 24, '#fff', { peso: 900 }); c.fillStyle = '#9a9da6'; c.fillRect(24, 44, w - 48, 32); barras(c, 14, 84, w - 28, 18, 5, INK, 9); }],
  parche_generik: [210, 90, (c, w, h) => { caja(c, 1, 1, w - 2, h - 2, 14, '#f8f4ea'); generik(c, w / 2, h * .54, 58); }],
  placa_podio: [440, 78, (c, w, h) => { caja(c, 1, 1, w - 2, h - 2, 12, '#e8c25a'); caja(c, 7, 7, w - 14, h - 14, 8, '#3a3330'); txt(c, 'DON GENÉRICO', w * .33, h * .54, 44, '#f2d27a', { peso: 900, it: true }); txt(c, 'UNO DE UNO', w * .79, h * .54, 27, '#f2d27a', { peso: 700 }); }],
  sello_piso: [260, 200, (c, w, h) => { c.save(); c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, 18); stroke(c, ROJO, 10); generik(c, w / 2, h * .42, 74, ROJO, { peso: 900 }); txt(c, 'UNO DE UNO', w / 2, h * .74, 34, ROJO, { peso: 900 }); c.restore(); gastado?.(c, w, h, 5); }],
  // ── Objetos de nivel ──
  diana_banda: [240, 240, (c, w) => { const m = w / 2; for (const [r, q] of [[.98, '#ffffff'], [.80, '#5b1fd6'], [.62, '#ffffff'], [.44, '#ff2f87']]) { el(c, m, m, m * r, m * r); fill(c, q); } via(c, [[m * .42, m * 1.62], [m, m * .52], [m * 1.50, m * 1.38]]); stroke(c, '#17161b', 34); via(c, [[m * .42, m * 1.62], [m, m * .52], [m * 1.50, m * 1.38]]); stroke(c, NEON, 18); via(c, [[m * 1.66, m * 1.04], [m * 1.62, m * 1.62], [m * 1.12, m * 1.40]], true); stroke(c, '#17161b', 14); fill(c, NEON); }],
  pecho_zaz: [200, 200, (c, w) => { const m = w / 2; c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = m * (i % 2 ? .66 : .95); c[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r); } c.closePath(); fill(c, '#ff3b30'); stroke(c, '#17161b', 7); txt(c, '¡ZAZ!', m, m * 1.04, 74, '#ffffff', { peso: 900, it: true, giro: -.12 }); }],
  pecho_vacio: [200, 200, (c, w) => { const m = w / 2; el(c, m, m, m * .92, m * .92); fill(c, '#ffd21f'); stroke(c, '#17161b', 8); via(c, [[m * 1.60, m * .62], [m * 0.98, m * .62], [m * 0.98, m * .34], [m * 0.34, m * .84], [m * 0.98, m * 1.34], [m * 0.98, m * 1.06], [m * 1.60, m * 1.06]], true); fill(c, '#17161b'); txt(c, '¡EMPUJA!', m, m * 1.56, 38, '#17161b', { peso: 900 }); }],
  et_tinta: [340, 188, (c, w, h) => { caja(c, 1, 1, w - 2, h - 2, 18, '#17161b'); c.beginPath(); c.roundRect(9, 9, w - 18, h - 18, 12); stroke(c, NEON, 4); txt(c, 'TINTA MADRE', w / 2, h * .37, 62, NEON, { peso: 900, it: true }); logo(c, '#ffffff', w * .32, h * .73, w * .36); txt(c, 'HECHA EN MÉXICO', w * .72, h * .73, 23, '#ffffff', { peso: 700 }); }],
  placa_drop: [120, 40, (c, w, h) => { caja(c, 1, 1, w - 2, h - 2, 8, '#fffaf0'); txt(c, 'DROP-01', w / 2, h * .54, 32, '#17161b', { peso: 900 }); }],
};
const PI2 = Math.PI / 2, lerp2 = (a, b, t) => a + (b - a) * t;
export const registra = (o) => Object.assign(D, o);
export const util = { el, fill, stroke, via, caja, txt, barras, logo, generik, gastado, sello, azar, INK, PAPEL, ROJO, NEON, NEGRO, F, TAU };

// ── Acomodo en el atlas (repisas) ────────────────────────────
export const RECT = {}; const LADO = 2048, P = 4; let listo = false;
export function acomoda() {
  if (listo) return; listo = true; const L = Object.entries(D).map(([k, [w, h, , cara]]) => ({ k, w: cara ? w * 4 : w, h: cara ? h * 2 : h, w1: w, h1: h })).sort((a, b) => b.h - a.h); let x = P, y = P, alto = 0;
  for (const o of L) { if (x + o.w + P > LADO) { x = P; y += alto + P; alto = 0; } if (y + o.h + P > LADO) console.warn('atlas de calcas lleno en', o.k); o.x = x; o.y = y; x += o.w + P; alto = Math.max(alto, o.h); RECT[o.k] = [o.x / LADO, o.y / LADO, o.w1 / LADO, o.h1 / LADO]; D[o.k].p = o; }
  acomoda.usado = (y + alto) / LADO;
}
let tx = null;
export function atlasCalcas() {
  if (tx) return tx; acomoda(); const cv = document.createElement('canvas'); cv.width = cv.height = LADO; const c = cv.getContext('2d');
  // fondo transparente pero con color papel: evita orillas negras al filtrar
  for (const d of Object.values(D)) { const [w, h, f, cara] = d, o = d.p; for (let e = 0; e < (cara ? 8 : 1); e++) { c.save(); c.translate(o.x + (e % 4) * w, o.y + Math.floor(e / 4) * h); c.beginPath(); c.rect(0, 0, w, h); c.clip(); const t = document.createElement('canvas'); t.width = w; t.height = h; f(t.getContext('2d'), w, h, e); c.drawImage(t, 0, 0); c.restore(); } }
  tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; tx.flipY = false; tx.premultiplyAlpha = false; return tx;
}
