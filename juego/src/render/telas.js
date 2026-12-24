// ─────────────────────────────────────────────────────────────
// TELAS: texturas de playeras y gorras, dibujadas en canvas.
// Playera: mitad izquierda = frente, derecha = espalda. Gorra: atlas de gorra.py.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { PLAYERA, GORRA } from '../datos/ropa.js';
import { MARCA, logoTinta } from './marca.js';
import { molde, corteDe, TECHO, CUERPO_V, MANGA_V, MANGA_L } from './playera.js';

const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const mezcla = (a, b, t) => { const A = new THREE.Color(a), B = new THREE.Color(b); return `#${A.lerp(B, t).getHexString()}`; };
function azar(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const lerp = (a, b, t) => a + (b - a) * t;
const TITULO = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';

/** Trama de tela muy sutil encima de todo (multiplica). */
let _trama = null;
function trama(ctx, w, h, a = .10) {
  if (!_trama) {
    const [c, x] = lienzo(128, 128), r = azar(7), im = x.createImageData(128, 128);
    for (let i = 0; i < 128 * 128; i++) { const X = i % 128, Y = (i / 128) | 0, v = 128 + (((X + Y) % 4 < 2) ? 22 : -22) + (r() - .5) * 60; im.data.set([v, v, v, 255], i * 4); }
    x.putImageData(im, 0, 0); _trama = c;
  }
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = a * 4; ctx.fillStyle = ctx.createPattern(_trama, 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore();
}
const imagen = (ctx, img, x, y, w, h) => { const k = Math.min(w / img.width, h / img.height), W = img.width * k, H = img.height * k; ctx.drawImage(img, x - W / 2, y - H / 2, W, H); };

export function franjasSarape(ctx, x, y, w, h, vertical, r = azar(12)) {
  const cs = ['#d62839', '#ff9f1c', '#ffe066', '#2ec4b6', '#1b4d9b', '#7b2cbf', '#f72585', '#fff3d6', '#17171a']; let p = 0; const L = vertical ? w : h; let k = 0;
  while (p < L) { const g = L * (.012 + r() * .042), c = cs[(k++ * 4 + (r() * 2 | 0)) % cs.length]; ctx.fillStyle = c; if (vertical) ctx.fillRect(x + p, y, g + 1, h); else ctx.fillRect(x, y + p, w, g + 1); p += g; }
}
export function manchon(ctx, x, y, r, color, sem = 1) {
  const z = azar(sem * 77 + 3); ctx.fillStyle = color; ctx.beginPath(); const n = 26, q = Array.from({ length: n }, () => .72 + z() * .42);
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = r * q[i % n]; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); } ctx.fill();
  for (let i = 0; i < 12; i++) { const a = z() * 6.28, d = r * (1.02 + z() * .8), s = r * (.05 + z() * .15); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, s, 0, 7); ctx.fill(); }
}

// ── PLAYERAS ─────────────────────────────────────────────────
/** Lo que ocupa el cuerpo dentro de media tira del lienzo, para quien lo quiera extendido: `cv` → {x, y, w, h}. */
export const recorte = (cv, lado = 0, id, uso = 'catalogo') => { const M = molde(corteDe(PLAYERA[id], uso)), W = cv.width, w = W * .5 * M.w / M.lado; return { x: W * (.25 + .5 * lado) - w / 2, y: 0, w, h: cv.height * CUERPO_V }; };
/** Dibuja en metros: origen en el centro del pecho, y hacia abajo. lado 0 frente, 1 espalda. */
function enPlayera(ctx, W, H, lado, M, fn) {
  const px = W * .5 / (2 * M.lado), py = H * CUERPO_V / M.alto;       // px por metro
  ctx.save(); ctx.beginPath(); ctx.rect(W * .5 * lado, 0, W / 2, H * CUERPO_V); ctx.clip(); ctx.translate(W * (.25 + .5 * lado), (TECHO - .60) * py); ctx.scale(px, py); fn(ctx); ctx.restore();
}
const logoEn = (c, color, w, x, y, giro = 0) => { const l = logoTinta(color, 900); c.save(); c.translate(x, y); c.rotate(giro); if (l) { const h = w * l.height / l.width; c.drawImage(l, -w / 2, -h / 2, w, h); } else { c.fillStyle = color; c.font = `900 .1px ${TITULO}`; c.textAlign = 'center'; c.scale(w / .3, w / .3); c.fillText('INKCAP', 0, .035); } c.restore(); };
const texto = (c, t, x, y, h, color, peso = 900, it = 'italic ') => { c.save(); c.translate(x, y); c.scale(h / 100, h / 100); c.font = `${it}${peso} 100px ${TITULO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(t, 0, 4); c.restore(); };

/** La manga desenrollada, en metros: origen arriba del hombro, x alrededor del brazo (±.37), y hacia el puño (0 a .27). */
function enManga(ctx, W, H, fn) { const y0 = H * MANGA_V[0], h = H * (MANGA_V[1] - MANGA_V[0]); ctx.save(); ctx.beginPath(); ctx.rect(0, y0 - H * .008, W, h + H * .016); ctx.clip(); ctx.translate(W / 2, y0); ctx.scale(W / .74, h / MANGA_L); fn(ctx); ctx.restore(); }
const MANGA = {
  neon(c, p) { c.fillStyle = p.tinta; c.fillRect(-.4, .165, .8, .009); c.fillRect(-.4, .182, .8, .004); },
  crew(c, p) { c.fillStyle = '#ccff00'; c.fillRect(-.4, .150, .8, .009); c.fillRect(-.4, .170, .8, .009); texto(c, '01', 0, .095, .075, p.tinta); },
  rayas(c, p) { c.fillStyle = p.tinta; for (let i = 0; i < 5; i++) c.fillRect(-.4, .018 + i * .056, .8, .027); },
  sarape(c) { franjasSarape(c, -.4, -.01, .8, .29, false, azar(33)); },
  puntadas(c) { c.strokeStyle = '#fff3d6'; c.lineWidth = .006; c.setLineDash([.016, .011]); c.beginPath(); c.moveTo(-.4, .172); c.lineTo(.4, .172); c.stroke(); c.setLineDash([]); },
  registro(c) { [['#00c2ff', .160], ['#ff2f87', .172], ['#ffd400', .184]].forEach(([k, y]) => { c.fillStyle = k; c.fillRect(-.4, y, .8, .007); }); },
  tintazo(c) { manchon(c, .05, .10, .040, '#1746d1', 4); manchon(c, -.10, .06, .026, '#ff4fa3', 9); manchon(c, -.02, .175, .020, '#ccff00', 6); },
  huesitos(c) { c.fillStyle = '#f1ead9'; c.fillRect(-.012, .045, .024, .10); for (const [x, y] of [[-.014, .045], [.014, .045], [-.014, .147], [.014, .147]]) { c.beginPath(); c.arc(x, y, .017, 0, 7); c.fill(); } },
};

function etiqueta(c, gen, x, b) { // etiqueta tejida del dobladillo (frente, abajo); b: dónde queda la orilla
  c.save(); c.translate(x, b - .052); c.scale(.001, .001); c.fillStyle = '#0c0c0e'; c.fillRect(-46, -20, 92, 40); if (gen) { c.fillStyle = '#c9c7bf'; c.fillRect(-42, -16, 84, 32); c.fillStyle = '#4a4a4c'; c.font = `800 20px ${TITULO}`; c.textAlign = 'center'; c.fillText('GENERIK', 0, 7); } else { c.fillStyle = '#b3121f'; c.fillRect(-42, -16, 52, 20); c.fillStyle = '#d9d9dc'; c.fillRect(12, -16, 30, 9); c.fillRect(-42, 6, 84, 10); const l = logoTinta('#eee', 300); if (l) c.drawImage(l, -38, -13, 44, 44 * l.height / l.width); } c.restore();
}

// Los estampados grandes empiezan de −.12 para abajo: más arriba la tela ya dobla hacia el hombro y el dibujo se alarga.
const ARTE = {
  nada() {},
  basic(c, p, lado, b, e) { if (lado) logoEn(c, p.tinta, .20 * e, 0, -.07); else logoEn(c, p.tinta, .12 * e, .115, -.05); }, // medidas de la ficha: 12 cm al pecho y 20 cm atrás
  neon(c, p, lado) { c.shadowColor = p.tinta; c.shadowBlur = 26; logoEn(c, p.tinta, lado ? .42 : .37, 0, lado ? -.02 : .005); c.shadowBlur = 0; if (lado) texto(c, 'DISEÑADO POR ARTISTAS', 0, .085, .036, p.tinta, 800); },
  cabra(c, p, lado) { const a = MARCA.arte.cabra; if (a) imagen(c, a, 0, lado ? .060 : .045, .42, lado ? .360 : .330); else logoEn(c, '#ff9a1f', .34, 0, 0); },
  cafeina(c, p, lado) { const a = MARCA.arte.cafeina; if (lado) { logoEn(c, '#f0541e', .28, 0, -.06); } else if (a) imagen(c, a, -.004, .058, .32, .356); else logoEn(c, '#f0541e', .34, 0, 0); },
  mandala(c, p, lado) { const a = MARCA.arte.mandala; if (lado) { if (a) imagen(c, a, 0, .026, .37, .288); logoEn(c, '#121114', .17, 0, .203); } else { if (a) imagen(c, a, .105, -.045, .125, .115); logoEn(c, '#121114', .30, 0, .075); } },
  spooky(c, p, lado) { const a = MARCA.arte.spooky, t = MARCA.arte['spooky-tag']; if (lado) { if (a) imagen(c, a, 0, .064, .36, .366); } else if (t) imagen(c, t, 0, .0, .40, .22); if (!a) logoEn(c, '#ff2f87', .34, 0, 0); },
  registro(c, p, lado) { c.globalCompositeOperation = 'multiply'; [['#00c2ff', -.012, .008], ['#ff2f87', .010, -.006], ['#ffd400', .003, .014]].forEach(([k, x, y]) => logoEn(c, k, .36, x, y - .02 * lado)); c.globalCompositeOperation = 'source-over'; for (const [x, y] of [[-.19, -.10], [.19, -.10], [-.19, .11], [.19, .11]]) { c.strokeStyle = '#141416'; c.lineWidth = .003; c.beginPath(); c.arc(x, y, .012, 0, 7); c.moveTo(x - .02, y); c.lineTo(x + .02, y); c.moveTo(x, y - .02); c.lineTo(x, y + .02); c.stroke(); } },
  huesitos(c, p, lado) { c.strokeStyle = '#f1ead9'; c.fillStyle = '#f1ead9'; c.lineCap = 'round'; c.lineWidth = .026; c.beginPath(); c.moveTo(0, -.11); c.lineTo(0, .15); c.stroke(); for (let i = 0; i < 4; i++) { const y = -.075 + i * .052, w = .15 - i * .014; c.lineWidth = .021; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .018, y); c.quadraticCurveTo(s * w, y - .022, s * w, y + .032); c.stroke(); } } if (!lado) { c.fillStyle = '#ff2f87'; c.beginPath(); c.moveTo(.055, -.052); c.bezierCurveTo(.02, -.10, -.0, -.045, .055, -.005); c.bezierCurveTo(.11, -.045, .09, -.10, .055, -.052); c.fill(); } else logoEn(c, '#ff2f87', .13, 0, -.145); c.lineWidth = .024; c.beginPath(); c.moveTo(-.09, .165); c.quadraticCurveTo(0, .10, .09, .165); c.stroke(); },
  sarape(c, p, lado) { franjasSarape(c, -.7, -.26, 1.4, .54, false, azar(21)); franjasSarape(c, -.7, .28, 1.4, .54, false, azar(58)); c.fillStyle = '#17171a'; c.beginPath(); c.moveTo(0, -.12); c.lineTo(.17, .0); c.lineTo(0, .12); c.lineTo(-.17, 0); c.fill(); c.strokeStyle = '#ffe066'; c.lineWidth = .007; c.stroke(); logoEn(c, '#fff3d6', .19, 0, 0); },
  tintazo(c, p, lado) { manchon(c, -.03, -.01, .135, '#ff4fa3', 3); manchon(c, .09, .05, .075, '#1746d1', 8); manchon(c, -.12, .10, .05, '#ccff00', 5); logoEn(c, '#fff', .17, -.03, -.005, -.1); },
  crew(c, p, lado, b) { c.fillStyle = '#ccff00'; for (const y of [b - .093, b - .073]) c.fillRect(-.7, y, 1.4, .009); if (lado) { texto(c, 'LA CREW', 0, -.085, .07, p.tinta); texto(c, '01', 0, .045, .17, '#ccff00'); } else { logoEn(c, p.tinta, .29, 0, -.045); texto(c, '01', -.0, .065, .11, '#ccff00'); } },
  rayas(c, p, lado) { c.fillStyle = p.tinta; for (let i = 0; i < 15; i++) c.fillRect(-.7, -.21 + i * .056, 1.4, .027); c.fillStyle = '#f3f1ea'; c.fillRect(-.10, -.048, .2, .075); c.strokeStyle = '#141416'; c.lineWidth = .005; c.strokeRect(-.10, -.048, .2, .075); logoEn(c, '#141416', .165, 0, -.009); },
  puntadas(c, p, lado, b) { c.fillStyle = '#e0a33f'; c.fillRect(-.16, -.09, .15, .13); c.fillStyle = '#c4122c'; c.fillRect(.03, .02, .13, .12); c.strokeStyle = '#fff3d6'; c.lineWidth = .006; c.setLineDash([.016, .011]); c.strokeRect(-.153, -.083, .136, .116); c.strokeRect(.037, .027, .116, .106); c.beginPath(); c.moveTo(-.7, b - .083); c.lineTo(.7, b - .083); c.stroke(); c.setLineDash([]); texto(c, '✕', -.085, -.022, .09, '#fff3d6', 900, ''); texto(c, '♥', .095, .085, .08, '#fff3d6', 900, ''); },
  generik(c, p, lado) { c.fillStyle = '#4a4a4c'; texto(c, 'GENERIK', 0, -.02, lado ? .10 : .085, '#4a4a4c', 700, ''); texto(c, 'DISEÑADO POR NADIE', 0, .045, .030, '#6b6a66', 600, ''); let x = -.06; const r = azar(4); while (x < .06) { const w = .002 + r() * .006; c.fillRect(x, .075, w, .045); x += w + .003; } },
};

const memo = new Map();
const guarda = (k, f) => { let t = memo.get(k); if (t) memo.delete(k); else t = f(); memo.set(k, t); return t; }; // la más usada queda al final
const comoTextura = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t; };

/** uso: 'puesta' (la del muñeco) o 'catalogo' (tienda y ganchos); cada uno con su largo y el estampado a su medida. */
export function dibujaPlayera(id, W = 1024, uso = 'puesta') {
  const p = PLAYERA[id] || PLAYERA['basic-negra'], H = W / 2, [cv, c] = lienzo(W, H), HC = H * CUERPO_V, M = molde(corteDe(p, uso)), k = (M.suelta ? 1.02 : 1) * (p.corte === 'oversize' ? 1.08 : 1), e = M.w / .258 / k, Y0 = -.12, b = .60 - M.bajo;
  c.fillStyle = p.tela; c.fillRect(0, 0, W, H);
  for (const lado of [0, 1]) enPlayera(c, W, H, lado, M, (x) => { x.save(); x.translate(0, Y0); x.scale(k, k); x.translate(0, -Y0); (ARTE[p.arte] || ARTE.nada)(x, p, lado, (b - Y0) / k + Y0, e); x.restore(); if (!lado && p.arte !== 'nada') etiqueta(x, p.id === 'generik', M.w * .5, b); });
  if (MANGA[p.arte]) enManga(c, W, H, (x) => MANGA[p.arte](x, p));
  c.fillStyle = p.cuello || p.tela; c.fillRect(0, H * .974, W, H * .03);
  // doble costura del dobladillo y del puño
  c.strokeStyle = mezcla(p.tela, '#000000', .35); c.globalAlpha = .7; c.lineWidth = Math.max(1, HC * .0036); c.setLineDash([HC * .013, HC * .008]); const enM = (d) => H * lerp(MANGA_V[0], MANGA_V[1], d / MANGA_L); for (const y of [HC * (TECHO - M.bajo - .028) / M.alto, HC * (TECHO - M.bajo - .021) / M.alto, enM(.213), enM(.221)]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.globalAlpha = 1; c.setLineDash([]);
  trama(c, W, H); return cv;
}
export const texturaPlayera = (id, W = 1024, uso = 'puesta') => guarda(`p:${id}:${uso}:${W}`, () => comoTextura(dibujaPlayera(id, W, uso)));

// ── GORRAS ───────────────────────────────────────────────────
const DIBUJO = {
  cuadros(c, w, h) { const n = 26, s = w / n; c.fillStyle = '#17171a'; for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) c.fillRect(i * s, h - (j + 1) * s * 1.33, s + .5, s * 1.33 + .5); },
  flamas(c, w, h) { const capa = (col, H, n, f) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); const s = w / n; for (let i = 0; i < n; i++) { const x = i * s, k = H * (.72 + .28 * Math.sin(i * 2.4 + f)); c.bezierCurveTo(x + s * .05, h - k * .5, x + s * .30, h - k * .55, x + s * .38, h - k); c.bezierCurveTo(x + s * .55, h - k * .62, x + s * .58, h - k * .42, x + s * .72, h - k * .30); c.bezierCurveTo(x + s * .84, h - k * .22, x + s * .95, h - k * .1, x + s, h - k * .06); } c.lineTo(w, h); c.fill(); }; capa('#e02b1d', h * .80, 14, 0); capa('#ff8a1c', h * .58, 14, 1); capa('#ffe04a', h * .34, 14, 2); },
  chorreo(c, w, h) { c.fillStyle = '#2a1030'; c.fillRect(0, h * .74, w, h * .26); const r = azar(9); c.fillStyle = '#ff4fa3'; for (let x = 0; x < w; x += w / 46) { const L = h * (.72 + r() * .22), k = w / 46 * (.55 + r() * .25); c.beginPath(); c.roundRect(x, h * .6, k, L - h * .6, k / 2); c.fill(); } c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(r() * w, h * (.3 + r() * .4), 3, 9, 0, 0, 7); c.fill(); } },
  camuflaje(c, w, h) { const r = azar(31); for (const k of ['#2d3524', '#7c8055', '#1c2118', '#a39a6b']) for (let i = 0; i < 26; i++) { c.fillStyle = k; const x = r() * w, y = r() * h; c.beginPath(); for (let j = 0; j < 9; j++) { const a = j / 9 * 6.28, d = 26 + r() * 46; c[j ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d); } c.fill(); } },
  sarape(c, w, h) { franjasSarape(c, 0, 0, w, h, false, azar(5)); c.fillStyle = '#17171a'; c.fillRect(0, h * .9, w, h * .1); },
  cafe(c, w, h) { c.strokeStyle = 'rgba(110,62,30,.75)'; for (const [x, y, r, g] of [[.36, .62, 90, 12], [.70, .5, 74, 9], [.08, .6, 82, 10]]) { c.lineWidth = g; c.beginPath(); c.ellipse(x * w, y * h, r, r * 1.2, 0, .3, 6.0); c.stroke(); c.lineWidth = g * .4; c.beginPath(); c.ellipse(x * w + 5, y * h - 4, r * .93, r * 1.12, 0, 0, 6.28); c.stroke(); } const z = azar(2); c.fillStyle = 'rgba(110,62,30,.7)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(z() * w, z() * h, 1 + z() * 7, 0, 7); c.fill(); } },
  estrellas(c, w, h) { const r = azar(17); for (let i = 0; i < 150; i++) { const s = 1.5 + r() * 5; c.fillStyle = ['#fff', '#ffe27a', '#9d7bff', '#4cc3ff'][r() * 4 | 0]; const x = r() * w, y = h * (.15 + r() * .85); c.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28, d = k % 2 ? s * .35 : s * 1.7; c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d * 1.3); } c.fill(); } },
  cuernos(c, w, h) { for (const s of [-1, 1]) for (const [k, col] of [[1, '#0b0b0d'], [.86, '#ff9a1f']]) { c.save(); c.translate(w * (.5 + s * .135), h * .82); c.scale(s, 1); c.fillStyle = col; c.beginPath(); const q = (v) => v * k; c.moveTo(q(-46), 10); c.bezierCurveTo(q(-20), -h * .22 * k, q(50), -h * .42 * k, q(150), -h * .56 * k); c.bezierCurveTo(q(110), -h * .34 * k, q(80), -h * .12 * k, q(56), 10); c.closePath(); c.fill(); if (k < 1) { c.strokeStyle = '#a8480a'; c.lineWidth = 5; for (let i = 0; i < 6; i++) { const t = i / 6; c.beginPath(); c.moveTo(-36 + 130 * t, -h * .46 * t); c.quadraticCurveTo(10 + 110 * t, -h * .30 * t, 48 + 62 * t, -h * .30 * t); c.stroke(); } } c.restore(); } c.font = `italic 900 ${h * .30}px ${TITULO}`; c.textAlign = 'center'; c.fillStyle = '#f4f2ec'; c.save(); c.translate(w / 2, h * .86); c.scale(.8, 1.06); c.fillText('X', 0, 0); c.restore(); },
};

export function dibujaGorra(id, W = 1024) {
  const g = typeof id === 'object' ? id : (GORRA[id] || GORRA['inkcap-negra']), H = W / 2, [cv, c] = lienzo(W, H), k = W / 2048;
  c.save(); c.scale(k, k);
  const cw = 2048, ch = 576, r = azar(3);
  c.fillStyle = g.tela; c.fillRect(0, 0, 2048, 1024);
  if (g.jaspe) for (let i = 0; i < 9000; i++) { c.fillStyle = r() < .5 ? 'rgba(60,60,66,.16)' : 'rgba(255,255,255,.16)'; const v = r() < .5; c.fillRect(r() * 2048, r() * 1024, v ? 2 : 26 * r(), v ? 26 * r() : 2); }
  c.save(); c.beginPath(); c.rect(0, 0, cw, ch); c.clip(); if (g.dibujo) DIBUJO[g.dibujo](c, cw, ch);
  if (g.emblema) { const e = g.emblema; c.save(); c.translate(cw / 2, ch * .72); c.scale(1, 1.33); const n = e.txt.length, fs = n <= 2 ? 190 : n <= 4 ? 150 : 104; c.font = `italic 900 ${fs}px ${TITULO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (e.borde) { c.strokeStyle = e.borde; c.lineWidth = 22; c.strokeText(e.txt, 0, 0); } c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 5; c.strokeText(e.txt, 0, 4); c.fillStyle = e.color; c.fillText(e.txt, 0, 0); c.restore(); }
  // cada panel, un poco abombado: claro al centro y oscuro hacia la costura (se nota desde la cámara de juego)
  for (let i = 0; i < 6; i++) { const x0 = i * cw / 6, p = c.createLinearGradient(x0, 0, x0 + cw / 6, 0); for (const [t, a] of [[0, .30], [.10, .13], [.34, 0], [.66, 0], [.90, .13], [1, .30]]) p.addColorStop(t, `rgba(8,4,20,${a})`); c.fillStyle = p; c.fillRect(x0, 0, cw / 6 + 1, ch); const q = c.createRadialGradient(x0 + cw / 12, ch * .34, 0, x0 + cw / 12, ch * .34, cw / 9); q.addColorStop(0, 'rgba(255,255,255,.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(x0, 0, cw / 6, ch); }
  // costuras entre paneles y ojales
  for (let i = 0; i < 6; i++) { const x = ((i * 60) / 360) * cw + (cw / 2) % (cw / 6); for (const d of [-13, 13]) { c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 3; c.setLineDash([11, 7]); c.beginPath(); c.moveTo(x + d, 0); c.lineTo(x + d, ch); c.stroke(); } c.setLineDash([]); const ex = x + cw / 12; if (Math.abs(ex - cw / 2) > cw * .12) { c.beginPath(); c.ellipse(ex, ch * .40, 15, 13, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.65)'; c.fill(); c.strokeStyle = mezcla(g.tela, '#ffffff', .18); c.lineWidth = 8; c.stroke(); } }
  const gr = c.createLinearGradient(0, ch * .86, 0, ch); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = gr; c.fillRect(0, ch * .86, cw, ch * .14); c.restore();
  // visera por encima
  const vx = 0, vy = .578 * 1024, vw = 1024, vh = 1024 - vy, vis = g.visera || g.tela;
  if (g.visera || !g.jaspe) { c.fillStyle = vis; c.fillRect(vx, vy - 6, vw + 8, vh + 6); }
  c.save(); c.beginPath(); c.rect(vx, vy - 6, vw + 4, vh + 6); c.clip(); c.strokeStyle = 'rgba(0,0,0,.20)'; c.lineWidth = 3; c.setLineDash([12, 7]);
  for (let i = 0; i < 7; i++) { const m = 24 + i * 27; c.beginPath(); c.roundRect(vx + 82 + m, vy - 240, vw - 164 - m * 2, vh + 222 - m * .95, Math.max(30, 170 - m * .5)); c.stroke(); } c.setLineDash([]);
  if (g.parche) { const x = vx + vw * .725, y = vy + vh * .70, R = 74; c.save(); c.translate(x, y); c.scale(1, (vh / .80) / (vw / 1.0)); c.rotate(-.12); c.beginPath(); c.arc(0, 0, R, 0, 7); c.fillStyle = '#fbfaf6'; c.fill(); c.strokeStyle = '#141416'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, R - 5, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, R - 21, 0, 7); c.stroke(); const l = logoTinta('#141416', 400); if (l) c.drawImage(l, -44, -44 * l.height / l.width, 88, 88 * l.height / l.width); arco(c, 'DISEÑADO POR ARTISTAS', R - 16.5, -1, 11); arco(c, '★ HECHO EN MÉXICO ★', R - 8.5, 1, 11); c.restore(); }
  c.restore();
  // visera por debajo
  const bx = .508 * 2048; c.save(); c.beginPath(); c.rect(bx - 6, vy - 6, 2048 - bx + 6, vh + 6); c.clip(); c.fillStyle = g.bajo || mezcla(vis, '#000000', .35); c.fillRect(bx - 6, vy - 6, 2048 - bx + 6, vh + 6); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3; c.setLineDash([12, 7]); for (let i = 0; i < 7; i++) { const m = 24 + i * 27; c.beginPath(); c.roundRect(bx + 82 + m, vy - 240, vw - 180 - m * 2, vh + 222 - m * .95, Math.max(30, 170 - m * .5)); c.stroke(); } c.setLineDash([]); c.restore();
  c.restore(); trama(c, W, H, .13);
  // zona lisa (logo bordado e interior): blanco puro, el color viene del vértice
  c.fillStyle = '#fff'; c.fillRect(W * .5015, H * .74, W * .005, H * .12);
  return cv;
}
function arco(c, t, R, dir, px) { c.save(); c.fillStyle = '#141416'; c.font = `800 ${px}px ${TITULO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const paso = px * .62 / R, n = t.length; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * paso * (dir < 0 ? 1 : -1); c.save(); c.rotate(a + (dir < 0 ? 0 : Math.PI)); c.translate(0, -R); if (dir > 0) c.rotate(Math.PI); c.fillText(t[i], 0, 0); c.restore(); } c.restore(); }
export const texturaGorra = (id, W = 1024) => guarda(`g:${typeof id === 'object' ? id.id : id}:${W}`, () => comoTextura(dibujaGorra(id, W)));
/** Deja solo las `max` prendas usadas hace menos: cada una pesa casi 3 MB de video y un celular no aguanta el ropero entero. */
export const podaTexturas = (max) => { const l = [...memo.keys()].filter((k) => /^[pg]:/.test(k)); for (const k of l.slice(0, Math.max(0, l.length - max))) { memo.get(k).dispose(); memo.delete(k); } };
export const olvidaTexturas = (filtro) => { for (const [k, t] of memo) if (!filtro || filtro(k)) { t.dispose(); memo.delete(k); } };
