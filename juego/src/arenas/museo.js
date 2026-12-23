// MUSEO INKCAP · De noche, con las luces de sala encendidas: mármol petróleo, oro viejo y un láser que no perdona.
import * as THREE from 'three';
import { pisoArena, azar } from '../render/taller.js';
import { compartido } from '../render/materiales.js';
import { openPack } from '../render/modelos.js';
import { PACK_LOD } from '../render/muneco.js';
import { MARCA, logo, texto, letrero, hacer, PACK_GORRA, PACK_OBJ, TIT, NEON, NEGRO, PAPEL } from './comun.js';
import { brillo, resplandor, estampaHaz, OBRAS } from './piezas.js';
import cab from '../../recursos/modelos/arena_museo.json';
import bin from '../../recursos/modelos/arena_museo.bin';

const P = openPack(cab, bin), ORO = '#e2a93b', ORO2 = '#f3c65a', MURO = '#14505f', MARMOL = '#e6eceb', NOCHE = '#0c2a36', CIRUELA = '#7b2a66';
const ALTO = 3.7, Z = -8.35, X = 13.18, NI = 3.25; // cara del muro del fondo, de los costados y medio ancho del nicho

/** Los cuatro cuadros de honor: arte real y, si no está, una obra propia de reserva. */
const HONOR = [
  { x: -10.05, marco: 'cuadro', arte: 'mandala', reserva: 'mandala', fondo: ['#fbf3df', '#e3cfa2'], ti: 'Geometría Sagrada', alt: 'Diez Pétalos', de: 'Alien Inkspiral', ancho: .86 },
  { x: -6.15, marco: 'retrato', arte: 'cafeina', reserva: 'cafe', fondo: ['#fff1d2', '#f2c884'], ti: 'La Cafeína me Domina', alt: 'Un Café Más y Ya', de: 'Jotch', ancho: .90 },
  { x: 6.15, marco: 'retrato', arte: 'spooky', reserva: 'bomba', fondo: ['#f6d9f1', '#c07ec4'], ti: 'Bubble Gum Pink', alt: 'Chicle', de: 'Joann Spooky', ancho: .84 },
  { x: 10.05, marco: 'cuadro', arte: 'cabra', reserva: 'corazon', fondo: ['#4a4552', '#17151d'], ti: 'Bapho-heart', alt: 'Corazón de Cadena', de: 'Chava Chavs', ancho: .84 },
];
const VENTANA = { cuadro: [2.10, 2.06], retrato: [1.54, 2.06], paisaje: [2.46, 1.62] };

function cedula(t, x, y, z, ry, ti, de, tec = 'Serigrafía sobre algodón') { t.caja(.46, .32, .03, { pos: [x, y, z], rot: [0, ry, 0], color: '#f4f1e8', r: .012, ao: 0 }); t.pinta(.44, .30, (c, w, h) => { c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, w, h); texto(c, ti.toUpperCase(), 3, 7, 6.4, NEGRO, { al: 'left', max: w - 6 }); texto(c, de, 3, 14.5, 5, '#3c3c40', { al: 'left', peso: 700, it: false, max: w - 6 }); texto(c, tec, 3, 20.5, 3.8, '#77777c', { al: 'left', peso: 700, it: false, max: w - 6 }); c.fillStyle = '#cc1111'; c.fillRect(3, 25, 7, 1.6); logo(c, NEGRO, w - 10, 26, 13); }, { pos: [x + Math.sin(ry) * .032, y + .16, z + Math.cos(ry) * .032], rot: [0, ry, 0], px: 250 }); }

/** Cuadro completo: lienzo, marco tallado y lámpara de latón. */
function cuadro(t, { x, y, z, ry = 0, marco, dibuja, px = 210 }) {
  const [w, h] = VENTANA[marco], n = [Math.sin(ry), Math.cos(ry)], q = (d, s = 0) => [x + n[0] * d + n[1] * s, z + n[1] * d - n[0] * s], p = q(.045), f = q(.02);
  t.pinta(w, h, dibuja, { pos: [p[0], y, p[1]], rot: [0, ry, 0], px, luz: true, fuerza: 1 }); t.modelo(P, `marco/${marco}`, { pos: [f[0], y, f[1]], rot: [0, ry, 0], mat: 'metal', color: '#fff2d6', sinSombra: true });
  const a = q(.10), b = q(.50), top = y + h / 2 + .30; t.tubo([[a[0], top, a[1]], [(a[0] + b[0]) / 2, top + .14, (a[1] + b[1]) / 2], [b[0], top, b[1]]], .022, { color: ORO, mat: 'metal', seg: 6 }); const l = q(.50, -.42), r = q(.50, .42); t.tubo([[l[0], top, l[1]], [r[0], top, r[1]]], .055, { color: ORO, mat: 'metal', seg: 8 }); const l2 = q(.47, -.36), r2 = q(.47, .36); t.tubo([[l2[0], top - .045, l2[1]], [r2[0], top - .045, r2[1]]], .030, { color: '#ffe3ae', mat: 'luz', fuerza: 2.4, seg: 6 });
}

export default {
  id: 'museo', nombre: 'Museo INKCAP', lema: 'Se mira, no se toca. Se esquiva.',
  luz: {
    fondo: ['#04141c', '#0a2a38', '#04121a'], niebla: { color: '#08212c', cerca: 36, lejos: 74 },
    sol: { color: '#d6ecff', int: 1.75, pos: [-6, 15, 7], sombra: .8 }, cielo: { arriba: '#9fd6ea', abajo: '#4a3a3a', int: .75 }, ambiente: .60,
    contorno: { color: '#a6e8ff', k: 1.35 }, tono: { bloom: .72, sat: 1.14, contraste: .27, vineta: .52, sombra: '#0a4a6a' },
  },
  construir(t, def, q, { mundo } = {}) {
    const D = def.d / 2, r = azar(19);
    // ── Piso: mármol petróleo en losas de 2 m con filete de latón ──
    const aux = { raiz: t.raiz, desecha: t.desecha, _mete() { } }; // el piso abre los huecos; las fosas se construyen aparte
    pisoArena(aux, def, q, {
      margen: .35, base: '#4d7480', reflejo: 1.05, sombras: .7,
      color(c) {
        const z = azar(3); c.fillStyle = '#4d7480'; c.fillRect(-15, -10, 30, 20);
        for (let i = -7; i < 7; i++) for (let j = -4; j < 4; j++) { const v = (i + j) & 1 ? .055 : -.05; c.fillStyle = v > 0 ? `rgba(190,232,236,${v + z() * .03})` : `rgba(4,26,40,${-v + z() * .05})`; c.fillRect(i * 2, j * 2, 2, 2); }
        c.lineCap = 'round'; for (let k = 0; k < 46; k++) { let x = -14 + z() * 28, y = -9 + z() * 18, a = z() * 6; const L = 5 + z() * 9; c.strokeStyle = z() < .7 ? 'rgba(214,240,240,.10)' : 'rgba(8,34,46,.12)'; c.lineWidth = .02 + z() * .07; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < L; i++) { a += (z() - .5) * .9; x += Math.cos(a) * .5; y += Math.sin(a) * .5; c.lineTo(x, y); } c.stroke(); }
        c.strokeStyle = 'rgba(6,30,42,.35)'; c.lineWidth = .025; c.beginPath(); for (let i = -6; i <= 6; i++) { c.moveTo(i * 2, -9); c.lineTo(i * 2, 9); } for (let j = -4; j <= 4; j++) { c.moveTo(-14, j * 2); c.lineTo(14, j * 2); } c.stroke();
        // cenefa oscura con doble filete
        c.strokeStyle = '#1d3f4c'; c.lineWidth = 1.0; c.strokeRect(-12.55, -7.55, 25.1, 15.1); c.strokeStyle = '#d9a441'; c.lineWidth = .055; c.strokeRect(-12.05, -7.05, 24.1, 14.1); c.lineWidth = .03; c.strokeRect(-11.85, -6.85, 23.7, 13.7); c.fillStyle = '#d9a441'; for (const a of [-1, 1]) for (const b of [-1, 1]) { c.save(); c.translate(a * 12.55, b * 7.55); c.rotate(Math.PI / 4); c.fillRect(-.17, -.17, .34, .34); c.restore(); } for (let i = -5; i <= 5; i++) for (const b of [-1, 1]) { c.save(); c.translate(i * 2.2, b * 7.55); c.rotate(Math.PI / 4); c.fillRect(-.07, -.07, .14, .14); c.restore(); }
        // rosetón de diez pétalos con letras de latón
        c.fillStyle = '#1d3f4c'; c.beginPath(); c.arc(0, 0, 3.72, 0, 7); c.fill(); c.fillStyle = '#5b8791'; c.beginPath(); c.arc(0, 0, 2.86, 0, 7); c.fill();
        const pet = (n, a, b, g, col, of = 0) => { for (let i = 0; i < n; i++) { c.save(); c.rotate((i + of) / n * Math.PI * 2); c.beginPath(); c.moveTo(0, -a); c.bezierCurveTo(g, -a - (b - a) * .35, g * .8, -a - (b - a) * .75, 0, -b); c.bezierCurveTo(-g * .8, -a - (b - a) * .75, -g, -a - (b - a) * .35, 0, -a); c.fillStyle = col; c.fill(); c.strokeStyle = '#d9a441'; c.lineWidth = .035; c.stroke(); c.restore(); } };
        pet(10, .5, 2.74, .72, '#2c5766'); pet(10, .8, 2.36, .42, '#6f9ca3'); pet(10, .4, 1.9, .34, '#1d3f4c', .5); c.strokeStyle = '#d9a441'; c.lineWidth = .06; for (const R of [2.86, 3.72]) { c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); }
        const T = 'DISEÑADO POR ARTISTAS  ✦  HECHO EN MÉXICO  ✦  '; c.fillStyle = '#e8bb5c'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < T.length; i++) { c.save(); c.rotate((i + .5) / T.length * Math.PI * 2 - 1.28); c.translate(0, -3.29); c.scale(.01, .01); c.font = `800 47px ${TIT}`; c.fillText(T[i], 0, 0); c.restore(); }
        // luz cenital: el tragaluz cae en el piso, y charcos cálidos en cada pedestal
        c.save(); c.globalCompositeOperation = 'soft-light'; for (const [x, y] of [[-3.3, -3.9], [3.9, 3.5]]) { c.save(); c.translate(x, y); c.transform(1, 0, .42, 1, 0, 0); for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) { const X0 = -2.7 + a * 1.38, Y0 = -1.4 + b * 1.45; for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(214,244,255,.17)'; const e = .10 - k * .035; c.beginPath(); c.roundRect(X0 - e, Y0 - e, 1.24 + e * 2, 1.30 + e * 2, .06 + e * .4); c.fill(); } } c.restore(); } c.restore();
        for (const o of def.obstacles) if (o.kind === 'pedestal') { const g = c.createRadialGradient(o.x, o.z, .6, o.x, o.z, 2.2); g.addColorStop(0, 'rgba(255,214,140,.42)'); g.addColorStop(.6, 'rgba(255,205,130,.12)'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(o.x - 2.3, o.z - 2.3, 4.6, 4.6); }
        for (const o of HONOR) { const g = c.createRadialGradient(o.x, -8.2, .2, o.x, -8.2, 2.2); g.addColorStop(0, 'rgba(255,214,150,.45)'); g.addColorStop(1, 'rgba(255,205,130,0)'); c.fillStyle = g; c.fillRect(o.x - 2.4, -8.6, 4.8, 2.6); }
      },
      rugoso(c) { const z = azar(8); c.fillStyle = '#525252'; c.fillRect(-15, -10, 30, 20); for (let i = -7; i < 7; i++) for (let j = -4; j < 4; j++) { const v = 66 + z() * 34 | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(i * 2, j * 2, 2, 2); } },
    });

    // ── Muro del fondo ──
    const marco2 = (x0, x1, y0, y1, z) => { for (const [a, b, c2, d] of [[x0, y0, x1, y0], [x0, y1, x1, y1], [x0, y0, x0, y1], [x1, y0, x1, y1]]) t.tubo([[a, b, z], [c2, d, z]], .022, { color: ORO, mat: 'metal', seg: 5, suave: false, sinSombra: true }); };
    for (const s of [-1, 1]) {
      const an = 13.7 - NI, cx = s * (NI + an / 2); t.caja(an, ALTO, .5, { pos: [cx, 0, Z - .25], color: MURO, mat: 'mate', r: .02 });
      t.pinta(an, ALTO - .55, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0e3f4d'); g.addColorStop(.5, '#17596a'); g.addColorStop(1, '#0f4453'); c.fillStyle = g; c.fillRect(0, 0, w, h); const z = azar(5);
        c.strokeStyle = 'rgba(120,200,206,.13)'; c.lineWidth = 2.2; for (let j = 0; j < 5; j++) for (let i = 0; i < 15; i++) { const x = i * 74 + (j & 1) * 37, y = 30 + j * 74; c.beginPath(); c.moveTo(x, y - 33); c.bezierCurveTo(x + 32, y - 14, x + 24, y + 16, x, y + 33); c.bezierCurveTo(x - 24, y + 16, x - 32, y - 14, x, y - 33); c.moveTo(x, y - 17); c.bezierCurveTo(x + 13, y - 6, x + 10, y + 8, x, y + 17); c.bezierCurveTo(x - 10, y + 8, x - 13, y - 6, x, y - 17); c.stroke(); } void z;
        for (const o of HONOR) if (Math.sign(o.x) === s) { const X0 = (o.x - cx) * 100 + w / 2; for (const [R, a] of [[290, .62], [170, .55]]) { const l = c.createRadialGradient(X0, 34, 10, X0, 110, R); l.addColorStop(0, `rgba(255,222,160,${a})`); l.addColorStop(.5, `rgba(240,196,130,${a * .32})`); l.addColorStop(1, 'rgba(240,190,120,0)'); c.fillStyle = l; c.fillRect(0, 0, w, h); } }
      }, { pos: [cx, .55 + (ALTO - .55) / 2, Z + .006], px: 62, rough: .95 });
      // zócalo de mármol, riel y cornisa
      t.caja(an + .04, .50, .14, { pos: [cx, 0, Z + .05], color: NOCHE, mat: 'brillo', r: .03 }); t.caja(an + .04, .07, .20, { pos: [cx, .50, Z + .06], color: ORO, mat: 'metal', r: .03 }); t.caja(an + .04, .05, .18, { pos: [cx, .03, Z + .06], color: ORO, mat: 'metal', r: .02 }); t.caja(an + .1, .16, .60, { pos: [cx, ALTO - .06, Z - .2], color: NOCHE, mat: 'brillo', r: .05 }); t.caja(an + .06, .08, .10, { pos: [cx, ALTO - .16, Z + .06], color: ORO, mat: 'metal', r: .03 });
      columna(t, s * (NI + .42), Z + .30, 1.06); columna(t, s * 13.05, Z + .42, 1.06);
    }
    const LADO = [[-1, -4.1, 'ola', 'La Gran Ola de Tinta', 'Anónimo de la crew'], [-1, 2.4, 'noche', 'Noche de Viseras', 'Anónimo de la crew'], [1, -4.1, 'grito', 'El Gorrazo', 'Anónimo de la crew'], [1, 2.4, 'gio', 'La Gioconda de la Visera', 'Anónimo de la crew']];
    const sala = t.grupo('cuadros', (t) => { // lienzos encendidos: van aparte para dibujarse encima del tapiz
    for (const o of HONOR) {
      const im = MARCA.arte[o.arte]; cuadro(t, { x: o.x, y: 1.80, z: Z, marco: o.marco, dibuja: (c, w, h) => { const g = c.createRadialGradient(w / 2, h * .42, w * .1, w / 2, h / 2, h * .72); g.addColorStop(0, o.fondo[0]); g.addColorStop(1, o.fondo[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); const z = azar(o.ti.length); c.lineCap = 'round'; for (let i = 0; i < 190; i++) { c.strokeStyle = z() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(60,20,40,.05)'; c.lineWidth = 3 + z() * 6; const x = z() * w, y = z() * h, L = 8 + z() * 26; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + L * .5, y - 6 + z() * 12, x + L, y + (z() - .5) * 14); c.stroke(); }
        if (im) { const k = Math.min(w * o.ancho / im.width, h * .90 / im.height); if (o.arte === 'cabra') { const v = c.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * .44); v.addColorStop(0, '#0d0c11'); v.addColorStop(.72, 'rgba(13,12,17,.85)'); v.addColorStop(1, 'rgba(13,12,17,0)'); c.fillStyle = v; c.fillRect(0, 0, w, h); } c.shadowColor = 'rgba(40,10,30,.35)'; c.shadowBlur = 10; c.drawImage(im, w / 2 - im.width * k / 2, h / 2 - im.height * k / 2, im.width * k, im.height * k); c.shadowBlur = 0; } else OBRAS[o.reserva](c, w, h);
        const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(255,240,205,.22)'); s.addColorStop(.35, 'rgba(255,240,205,0)'); s.addColorStop(1, 'rgba(20,10,30,.22)'); c.fillStyle = s; c.fillRect(0, 0, w, h); } });
      cedula(t, o.x + VENTANA[o.marco][0] / 2 + .58, 1.10, Z + .02, 0, im ? o.ti : o.alt, im ? o.de : 'Anónimo de la crew', im ? undefined : 'Tinta sobre lienzo');
      brillo(t, o.x, 2.96, Z + .5, 1.15, '#ffd691', .42, { esc: [1.25, .55] });
    }
    for (const [s, z, ob, ti, de] of LADO) { cuadro(t, { x: s * X, y: 1.86, z, ry: -s * Math.PI / 2, marco: 'paisaje', px: 120, dibuja: (c, w, h) => (ob === 'gio' ? (c.fillStyle = '#4b4a2c', c.fillRect(0, 0, w, h), c.save(), c.translate(w * .16, -h * .10), OBRAS.gioconda(c, w * .68, h * 1.28), c.restore()) : OBRAS[ob](c, w, h)) }); cedula(t, s * (X - .02), .98, z - s * 1.72, -s * Math.PI / 2, ti, de, 'Tinta sobre lienzo'); }
    for (const s of [-1, 1]) { const x = s * X; t.pinta(1.36, .48, (c, w, h) => { c.fillStyle = '#0c3b26'; c.fillRect(0, 0, w, h); texto(c, s < 0 ? '← SALIDA' : 'TIENDA →', w / 2, h / 2 + 2, 34, '#7dffb4', { max: w * .92 }); }, { pos: [x - s * .078, 2.5, 6.15], rot: [0, -s * Math.PI / 2, 0], luz: true, fuerza: 1, px: 110 }); }
    });
    // ── Nicho de honor: la gorra de oro ──
    t.caja(NI * 2 + .6, ALTO, .4, { pos: [0, 0, Z - 1.95], color: '#0b2c38', mat: 'mate', r: .02 }); for (const s of [-1, 1]) t.caja(.36, ALTO, 2, { pos: [s * (NI + .18), 0, Z - 1.0], color: MURO, mat: 'mate', r: .04 });
    for (const s of [-1, 1]) { t.modelo(P, 'cortina/tela', { pos: [s * -NI, .46, Z - 1.72], esc: [s * 1.62, 1.02, 1.3], color: CIRUELA, mat: 'mate' }); t.modelo(P, 'cortina/lazo', { pos: [s * -NI, .46, Z - 1.72], esc: [s * 1.62, 1.02, 1.3], mat: 'metal' }); }
    const grada = (w, y, h, d) => { t.caja(w, h, d, { pos: [0, y, Z - 1.75 + d / 2], color: NOCHE, mat: 'brillo', r: .04 }); t.caja(w, .05, .06, { pos: [0, y + h - .05, Z - 1.735 + d], color: ORO, mat: 'metal', r: .018 }); }; grada(NI * 2 - .02, 0, .26, 1.92); grada(NI * 2 - .7, .24, .24, 1.50);
    t.cil(1.12, 1.0, .46, { pos: [0, .46, Z - .98], color: MARMOL, mat: 'brillo', seg: 36, r: .05 }); t.cil(1.06, 1.06, .05, { pos: [0, .90, Z - .98], color: ORO, mat: 'metal', seg: 36, r: .02 }); t.cil(.94, .80, .10, { pos: [0, .94, Z - .98], color: CIRUELA, seg: 32, r: .05, rough: .7 });
    letrero(t, { pos: [0, .52, Z + .02], rot: [-.22, 0, 0], esc: [2.35, 1.75, 1.6], color: '#ffd592', luz: true, fuerza: 1.4 });
    const corona = t.grupo('gorraDeOro', (g) => { g.modelo(PACK_GORRA, 'gorra', { esc: 1.95, mat: 'metal', color: '#ffc348', rough: .27 }); g.modelo(PACK_GORRA, 'logo', { esc: 1.95, mat: 'vinil', color: '#fffaf0', rough: .4 }); }, { pos: [0, 1.32, Z - 1.0], rot: [-.30, 0, 0] });
    brillo(t, 0, 1.5, Z - 1.55, 2.5, '#ffc766', .50, { esc: [1.2, .8], rot: [0, 0, 0] }); brillo(t, 0, .50, Z - .2, 2.4, '#ffcf80', .28, { piso: true, esc: [1.2, .5] }); const hz = estampaHaz(t); for (const s of [-1, 1]) resplandor(t, hz, [[s * 2.4 - .25, 3.6, Z - .3], [s * 2.4 + .25, 3.6, Z - .3], [s * .3 + 1.3, .9, Z - .4], [s * .3 - 1.3, .9, Z - .4]], '#ffdf9f', .26);

    // ── Costados: muro con dos paisajes, puerta y riel del láser ──
    for (const s of [-1, 1]) {
      const x = s * X; t.caja(.5, ALTO - .5, 16.9, { pos: [x + s * .25, 0, .2], color: MURO, mat: 'mate', r: .02 }); t.caja(.14, .24, 16.6, { pos: [x - s * .03, 0, .1], color: NOCHE, mat: 'brillo', r: .03 }); t.caja(.62, .15, 17.0, { pos: [x + s * .22, ALTO - .54, .2], color: NOCHE, mat: 'brillo', r: .05 }); t.caja(.10, .08, 16.9, { pos: [x - s * .06, ALTO - .64, .2], color: ORO, mat: 'metal', r: .03 });
      t.caja(.10, .06, 15.4, { pos: [x - s * .10, .24, 0], color: '#2a2e36', mat: 'metal', r: .02 }); // riel
      columna(t, s * 13.05, D + .30, .95);
      t.pinta(16.4, ALTO - 1.1, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d3b49'); g.addColorStop(.6, '#155465'); g.addColorStop(1, '#0f4453'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (const o of LADO) if (o[0] === s) { const X0 = w / 2 + s * o[1] * 100; const l = c.createRadialGradient(X0, 20, 10, X0, 80, 230); l.addColorStop(0, 'rgba(255,222,160,.6)'); l.addColorStop(.5, 'rgba(240,196,130,.18)'); l.addColorStop(1, 'rgba(240,190,120,0)'); c.fillStyle = l; c.fillRect(0, 0, w, h); } }, { pos: [x - s * .006, .32 + (ALTO - 1.1) / 2, 0], rot: [0, -s * Math.PI / 2, 0], px: 26, rough: .95 });
      t.caja(.10, .60, 1.5, { pos: [x - s * .02, 2.2, 6.15], color: '#0a1c17', r: .04 }); brillo(t, x - s * .3, 2.5, 6.15, 1.0, '#5fffa8', .30, { rot: [0, -s * Math.PI / 2, 0] });
    }

    // ── Frente: guarda baja, vestíbulo y cordones ──
    t.caja(27.6, .20, .36, { pos: [0, 0, D + .53], color: NOCHE, mat: 'brillo', r: .05 }); t.caja(27.6, .035, .10, { pos: [0, .19, D + .53], color: ORO, mat: 'metal', r: .012 }); t.caja(27.6, .30, .55, { pos: [0, -.34, D + .97], color: '#234552', mat: 'brillo', r: .04 }); t.caja(27.6, .04, .05, { pos: [0, -.085, D + 1.23], color: ORO, mat: 'metal', r: .012 }); t.caja(46, .3, 14, { pos: [0, -.62, D + 7.7], color: '#1b3a47', mat: 'brillo', r: .02, ao: 0 });
    for (const s of [-1, 1]) t.caja(14, .3, 40, { pos: [s * 20.8, -.4, 0], color: '#0a1f29', mat: 'mate', r: .02, ao: 0, sinSombra: true });
    t.pinta(6.4, 1.5, (c, w, h) => { c.fillStyle = CIRUELA; c.beginPath(); c.roundRect(0, 0, w, h, 8); c.fill(); c.strokeStyle = ORO2; c.lineWidth = 5; c.strokeRect(14, 14, w - 28, h - 28); logo(c, ORO2, w * .5, h * .5, w * .33); for (const k of [.17, .83]) texto(c, '✦', w * k, h * .52, 44, ORO2); }, { pos: [0, -.31, D + 2.05], piso: true, px: 60, rough: .95 });
    const postes = [-12.4, -9.4, -6.4, -3.6, 3.6, 6.4, 9.4, 12.4]; for (const x of postes) { t.cil(.20, .17, .06, { pos: [x, -.32, D + 1.75], color: ORO, mat: 'metal', seg: 20, r: .02 }); t.cil(.035, .035, .80, { pos: [x, -.28, D + 1.75], color: ORO, mat: 'metal', seg: 10 }); t.bola(.075, { pos: [x, .56, D + 1.75], color: ORO2, mat: 'metal', seg: 14 }); } for (let i = 0; i < postes.length - 1; i++) if (i !== 3) { const a = postes[i], b = postes[i + 1], m = (a + b) / 2; t.tubo([[a, .44, D + 1.75], [a + (m - a) * .5, .19, D + 1.75], [m, .10, D + 1.75], [b - (m - a) * .5, .19, D + 1.75], [b, .44, D + 1.75]], .05, { color: CIRUELA, mat: 'mate', seg: 8 }); }

    // ── Obstáculos ──
    const FICHA = [['GORRA No. 1', 'Oro de 24 quilates'], ['AEROSOL', 'Lata y paciencia'], ['EL LIENZO', 'Vinil sin firmar'], ['LAS SEIS LETRAS', 'Neón sólido']];
    hacer(t, def, {
      pedestal: (o) => {
        const k = o.x < 0 ? (o.z < 0 ? 0 : 2) : (o.z < 0 ? 1 : 3), H = .84;
        t.caja(o.w, .14, o.d, { pos: [o.x, 0, o.z], color: NOCHE, mat: 'brillo', r: .035 }); t.caja(o.w - .12, .05, o.d - .12, { pos: [o.x, .135, o.z], color: ORO, mat: 'metal', r: .02 }); t.caja(o.w - .22, H - .26, o.d - .22, { pos: [o.x, .17, o.z], color: MARMOL, r: .035 }); t.caja(o.w - .10, .045, o.d - .10, { pos: [o.x, H - .115, o.z], color: ORO, mat: 'metal', r: .018 }); t.caja(o.w, .085, o.d, { pos: [o.x, H - .075, o.z], color: NOCHE, mat: 'brillo', r: .03 });
        t.pinta(.78, .30, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#f7d98a'); g.addColorStop(.5, '#d79f35'); g.addColorStop(1, '#f3cd72'); c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h, 3); c.fill(); texto(c, FICHA[k][0], w / 2, 11, 13, '#2a1c08', { max: w * .9 }); texto(c, FICHA[k][1], w / 2, 22.5, 7, '#4a3410', { peso: 700, it: false, max: w * .9 }); }, { pos: [o.x, .43, o.z + o.d / 2 - .10], px: 170, rough: .4 });
        if (k === 0) { t.cil(.34, .28, .12, { pos: [o.x, H, o.z], color: ORO, mat: 'metal', seg: 26 }); t.modelo(PACK_GORRA, 'gorra', { pos: [o.x, H + .24, o.z - .12], rot: [-.02, .34, 0], esc: 1.22, mat: 'metal', color: '#ffc348', rough: .28 }); t.modelo(PACK_GORRA, 'logo_lod', { pos: [o.x, H + .24, o.z - .12], rot: [-.02, .34, 0], esc: 1.22, color: '#fffaf0', rough: .4 }); }
        else if (k === 1) { const y = H + .03, e = 1.95, rz = -.10; for (const [n, c, m] of [['lata/cuerpo', '#17b5a8', 'vinil'], ['lata/metal', '#ffd27a', 'metal'], ['lata/boton', ORO2, 'vinil']]) t.modelo(PACK_OBJ, n, { pos: [o.x, y, o.z], rot: [0, .3, rz], esc: e, color: c, mat: m }); t.pinta(.50, .34, (c, w, h) => logo(c, PAPEL, w / 2, h / 2, w * .96), { pos: [o.x + .04, y + .44, o.z + .355], rot: [0, 0, rz], px: 210 }); }
        else if (k === 2) { const e = .80, y = H + .10, ry = .28, on = (n, col, o2 = {}) => t.modelo(PACK_LOD, n, { pos: [o.x, y, o.z], rot: [0, ry, 0], esc: e, color: col, rough: .32, ...o2 }); t.cil(.42, .36, .10, { pos: [o.x, H, o.z], color: ORO, mat: 'metal', seg: 26 }); for (const n of ['brazos', 'pantalon', 'tenis', 'suela', 'puntera', 'playera', 'cuello']) on(`cuerpo/${n}`, '#f7f6f1'); on('lienzo/cabeza', '#f7f6f1'); t.modelo(PACK_GORRA, 'gorra_lod', { pos: [o.x, y + 1.372 * e, o.z - .012], rot: [-.19, ry, 0], esc: e * 1.02, color: '#ffffff', rough: .45 }); }
        else { t.caja(1.12, .09, .46, { pos: [o.x, H, o.z], color: NOCHE, mat: 'brillo', r: .03 }); t.modelo(PACK_GORRA, 'letrero', { pos: [o.x, H + .46, o.z - .12], rot: [-.16, 0, 0], esc: [1.30, 2.5, 4.2], color: NEON, mat: 'vinil', rough: .3 }); }
        brillo(t, o.x, H + .5, o.z, 1.05, '#ffe0a0', .20);
      },
      bench: (o) => { for (const s of [-1, 1]) for (const k of [-1, 1]) t.torno([[0, 0], [.05, 0], [.035, .10], [.055, .20], [.055, .30], [0, .30]], { pos: [o.x + s * (o.w / 2 - .22), 0, o.z + k * (o.d / 2 - .12)], color: ORO, mat: 'metal', seg: 12 }); t.caja(o.w - .12, .09, o.d - .10, { pos: [o.x, .27, o.z], color: ORO, mat: 'metal', r: .03 }); t.modelo(P, 'cojin', { pos: [o.x, .345, o.z], color: CIRUELA, mat: 'vinil', rough: .62 }); },
    });

    // ── Fosas: excavación con el piso de vidrio roto ──
    for (const v of def.voids) fosa(t, v, v.x < 0 ? 1 : -1, azar(v.x < 0 ? 31 : 57));

    // ── Lo que se mueve: torretas, haz del láser y alarma ──
    const tor = t.grupo('torretas', (g) => { for (const s of [-1, 1]) { const x = s * (X - .22); g.caja(.34, .16, .62, { pos: [x, .20, 0], color: '#1c2028', r: .05 }); g.caja(.24, 1.30, .30, { pos: [x + s * .02, .30, 0], color: '#262b35', r: .07 }); g.caja(.30, .10, .36, { pos: [x + s * .01, 1.52, 0], color: ORO, mat: 'metal', r: .03 }); for (const y of [.42, .86, 1.30]) { g.cil(.13, .10, .16, { pos: [x - s * .08, y, 0], rot: [0, 0, s * Math.PI / 2], color: '#3a404c', mat: 'metal', seg: 16 }); g.bola(.075, { pos: [x - s * .20, y, 0], color: '#ff2418', mat: 'luz', fuerza: 2.4, seg: 12 }); } } });
    const alarma = t.grupo('alarma', (g) => { for (const s of [-1, 1]) for (const [x, y, z] of [[s * 12.9, 2.95, Z + 1.1], [s * 12.9, 2.95, 5.2]]) g.halo(x, y, z, 2.6, '#ff2a1c', { fuerza: 1.02 }); g.halo(0, .05, 0, 16, '#5a0a06', { piso: true, esc: [1, .6], fuerza: 1.02 }); }); alarma.visible = false; for (const s of [-1, 1]) for (const z of [Z + 1.1, 5.2]) { t.cil(.16, .16, .06, { pos: [s * 13.05, 2.84, z], color: '#22262e', seg: 14 }); t.bola(.13, { pos: [s * 13.05, 2.95, z], color: '#a3140c', mat: 'brillo', seg: 14 }); }
    const haz = hazLaser(13 - .30); t.raiz.add(haz.malla); t.desecha.push(haz.malla.material, haz.malla.geometry);
    // haces del tragaluz
    for (const [x, z] of [[-3.0, -3.6], [4.2, 3.6]]) resplandor(t, hz, [[x + 3.2, 9, z - 6.4], [x + 7.2, 9, z - 6.4], [x + 2.6, 0, z + 1.0], [x - 2.8, 0, z + 1.0]], '#9fdcff', .085);

    const L0 = def.hazards.laser, sol = mundo?.luzSol, LZ = mundo?.luz || this.luz, sol0 = LZ.sol.int, rim = new THREE.Color(LZ.contorno.color), rojo = new THREE.Color('#ff3a28'); let puesto = false, k = 0, brillitos = 0, encendido = 0; const matAl = []; let tz = 0;
    return {
      update(dt, tt, S) {
        if (!puesto) { puesto = true; sala.traverse((m) => { if (m.isMesh && /^estampa/.test(m.name)) m.renderOrder = 1.5; }); }
        corona.rotation.y = Math.sin(tt * .35) * .55; corona.position.y = 1.36 + Math.sin(tt * 1.3) * .05; const L = S.hazards?.laser;
        brillitos -= dt; if (brillitos <= 0 && this.fx) { brillitos = 1.1 + r() * 1.3; if (r() < .6) this.fx.brillos((r() - .5) * 1.8, 1.7 + r() * .5, Z - .1, 1, '#ffe9a8', .3); else this.fx.brillos(-5.5 + (r() - .5) * .8, 1.3, -2.4, 1, '#ffe9a8', .3); }
        const st = L?.st || 'off', on = st === 'on', av = st === 'warn', pr = av ? 1 - L.t / L0.warn : on ? 1 : 0; if (av || on) tz = L.z; else tz += (Math.sin(tt * .30) * 6 - tz) * Math.min(1, dt * .8);
        tor.position.z += (tz - tor.position.z) * Math.min(1, dt * (av || on ? 11 : 3)); encendido += ((on ? 1 : 0) - encendido) * Math.min(1, dt * (on ? 26 : 9)); k += ((on ? 1 : av ? .55 : 0) - k) * Math.min(1, dt * 9);
        haz.pon(tor.position.z, encendido, av ? pr : on ? 1 : 0, tt); if (!matAl.length) alarma.traverse((m) => m.isMesh && matAl.push(m.material)); alarma.visible = k > .02; const f = k * (.45 + .55 * Math.max(0, Math.sin(tt * (on ? 16 : 9)))); for (const m of matAl) m.color.setRGB(f, f, f);
        compartido.contornoColor.value.copy(rim).lerp(rojo, k * .9); if (sol) sol.intensity = sol0 * (1 - .30 * k);
        if (on && this.fx && r() < dt * 34) { const s = r() < .5 ? -1 : 1; this.fx.part.pon({ tipo: 2, x: s * 12.5, y: [.42, .86, 1.3][r() * 3 | 0], z: tor.position.z, vx: -s * (3 + r() * 5), vy: (r() - .3) * 4, vz: (r() - .5) * 5, s0: .4, s1: .05, vida: .28, color: '#ff8a5c', sigue: 1, ad: 1, brillo: 2.4, g: 8 }); }
      },
      evento(e) { if (e.e !== 'laser' || !this.fx) return; if (e.st === 'on') { for (const s of [-1, 1]) this.fx.chispas(s * 12.4, .9, e.z, 16, '#ff6a4a', 9, -s, 0); mundo?.sacude(.28); if (mundo) mundo.crom = Math.max(mundo.crom, .5); } else if (e.st === 'off') for (const s of [-1, 1]) this.fx.humo(s * 12.6, 1.2, e.z, 3, '#c9d6da', .35, .8); },
      avisos(V, S) { const L = S.hazards?.laser; if (!L || L.st === 'off') return; const p = L.st === 'warn' ? Math.min(.999, 1 - L.t / L0.warn) : 1; V.linea(-12.7, L.z, 0, 12.7, .95, p, undefined, L.st === 'on' ? .5 : 1); V.linea(12.7, L.z, Math.PI, 12.7, .95, p, undefined, L.st === 'on' ? .5 : 1); },
      ronda() { k = encendido = 0; alarma.visible = false; compartido.contornoColor.value.copy(rim); if (sol) sol.intensity = sol0; },
    };
  },
};

function columna(t, x, z, e = 1) { t.modelo(P, 'columna/fuste', { pos: [x, 0, z], esc: e, color: MARMOL, rough: .3 }); t.modelo(P, 'columna/losa', { pos: [x, 0, z], esc: e, color: MARMOL, rough: .3 }); t.modelo(P, 'columna/oro', { pos: [x, 0, z], esc: e, mat: 'metal', color: '#fff2d6' }); }

/** Excavación: capas de tierra, esqueleto con gorra y el vidrio del piso hecho pedazos. */
function fosa(t, v, s, r) {
  const a = v.w / 2, b = v.d / 2, H = 1.75, W = 1.15, B = .35, cx = v.x - s * W / 2, cz = v.z - B / 2, capas = [['#33505b', .16], ['#8a6242', .34], ['#b98a54', .30], ['#74513a', .36], ['#c99c62', .30], ['#5f4433', .40]]; let y = -.02;
  for (const [i, [c, h]] of capas.entries()) { const k = i ? 1 : 0, m = i ? r() * .06 : 0, col = `#${new THREE.Color(c).multiplyScalar(1 - i * .08).getHexString()}`, o = { color: col, mat: 'mate', ao: 0, r: .02, sinSombra: true }; t.caja(v.w + W * k + .3, h, .3, { ...o, pos: [v.x - s * W * k / 2, y - h, v.z - b - .15 - B * k + m] }); t.caja(.3, h, v.d + B, { ...o, pos: [v.x - s * (a + .15 + W * k - m), y - h, cz] }); t.caja(.3, h, v.d + B, { ...o, pos: [v.x + s * (a + .15), y - h, cz] }); y -= h; }
  t.caja(v.w + W + .1, .1, v.d + B + .1, { pos: [cx, -H - .1, cz], color: '#a87a48', mat: 'mate', ao: 0, r: .01, sinSombra: true }); for (let i = 0; i < 15; i++) t.bola(.05 + r() * .09, { pos: [cx + (r() - .5) * (v.w + W) * .9, -H + .02, v.z - b + r() * v.d * .7], esc: [1, .7, 1], color: ['#8a6242', '#dcb67c', '#74513a'][r() * 3 | 0], mat: 'mate', ao: 0, seg: 7, sinSombra: true });
  const fx = v.x - s * .62, fz = v.z - .52, e = 1.02; t.modelo(P, 'fosil', { pos: [fx, -H + .02, fz], rot: [0, s * .16, 0], esc: e, mat: 'vinil', color: '#fff3da', rough: .75, sinSombra: true });
  { const co = Math.cos(s * .16), si = Math.sin(s * .16), lx = -.16 * e, lz = -.86 * e, p = [fx + lx * co + lz * si, -H + .38, fz - lx * si + lz * co]; for (const n of ['gorra_lod', 'logo_lod']) t.modelo(PACK_GORRA, n, { pos: p, rot: [-.05, s * .16, s * -.10], esc: .76, color: n[0] === 'g' ? NEON : NEGRO, rough: .7, sinSombra: true }); }
  brillo(t, cx, -H + .12, v.z - .7, 1.9, '#ffbf6a', .36, { piso: true, esc: [.8, .95] });
  // marco de latón y vidrio roto
  const g = .13; for (const k of [-1, 1]) { t.caja(v.w + g * 2, .06, g, { pos: [v.x, 0, v.z + k * (b + g / 2)], color: ORO, mat: 'metal', r: .02 }); t.caja(g, .06, v.d, { pos: [v.x + k * (a + g / 2), 0, v.z], color: ORO, mat: 'metal', r: .02 }); }
  const pico = [], N = 26; for (let i = 0; i < N; i++) { const an = i / N * Math.PI * 2, cx = Math.cos(an), cz = Math.sin(an), m = 1 / Math.max(Math.abs(cx) / a, Math.abs(cz) / b), e = i % 2 ? .10 + r() * .08 : .22 + r() * .22; pico.push([v.x + cx * Math.max(.2, m - e), v.z + cz * Math.max(.2, m - e)]); }
  t.losa([[v.x - a, v.z - b], [v.x + a, v.z - b], [v.x + a, v.z + b], [v.x - a, v.z + b]], .05, { pos: [0, -.045, 0], huecos: [pico], mat: 'vidrio', color: '#aef0ff', r: .008, sinSombra: true });
  for (let i = 0; i < N; i++) { const p = pico[i], q = pico[(i + 1) % N]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); t.caja(L + .012, .022, .022, { pos: [(p[0] + q[0]) / 2, -.022, (p[1] + q[1]) / 2], rot: [0, -Math.atan2(q[1] - p[1], q[0] - p[0]), 0], r: .002, color: '#c9f6ff', mat: 'luz', fuerza: 1.4 }); }
}

/** Tres haces, cortina y resplandor en el piso en una sola llamada. */
function hazLaser(X0) {
  const P2 = [], U = [], K = [], I = [], quad = (q, k) => { const b = P2.length / 3; P2.push(...q.flat()); U.push(0, 1, 1, 1, 1, 0, 0, 0); for (let i = 0; i < 4; i++) K.push(k); I.push(b, b + 2, b + 1, b, b + 3, b + 2); }, c = Math.cos(.82), s = Math.sin(.82);
  quad([[-X0, .05, -1.9], [X0, .05, -1.9], [X0, .05, 1.9], [-X0, .05, 1.9]], 0); quad([[-X0, 1.42, 0], [X0, 1.42, 0], [X0, .06, 0], [-X0, .06, 0]], 1); for (const y of [.42, .86, 1.30]) quad([[-X0, y + .5 * c, -.5 * s], [X0, y + .5 * c, -.5 * s], [X0, y - .5 * c, .5 * s], [-X0, y - .5 * c, .5 * s]], 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  const u = { on: { value: 0 }, pr: { value: 0 }, t: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute float k; varying vec2 v; varying float q; void main(){ v = uv; q = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float on, pr, t; varying vec2 v; varying float q; float h(float x){ return fract(sin(x * 91.7) * 4371.3); }
      void main(){ float d = abs(v.y - .5) * 2., x = v.x * 26., orilla = min(v.x, 1. - v.x) * 2.; vec3 c = vec3(0.); float punta = smoothstep(0., .035, min(v.x, 1. - v.x)); float llega = 1. - smoothstep(pr - .012, pr, orilla); float tit = .82 + .18 * sin(t * 47. + x * .7) * sin(t * 31.);
        if (q < .5) { float g = pow(1. - d, 2.6); c = vec3(1., .06, .03) * g * (on * .85 * tit + llega * .10); c += vec3(1., .26, .14) * smoothstep(.10, .0, d) * on * .55; c *= punta; }
        else if (q < 1.5) { float r = .5 + .5 * sin(v.y * 60. - t * 22.); float n = h(floor(x * 6.) + floor(t * 24.) * 7.); c = vec3(1., .07, .04) * on * (.07 + .10 * r + .08 * n) * punta; }
        else { float nu = smoothstep(.085, .02, d), ha = exp(-d * 7.5), ha2 = exp(-d * 2.6); float puls = 1. + .35 * sin(x * 3. - t * 40.); c = (vec3(3.4, 1.9, 1.6) * nu + vec3(2.4, .14, .07) * ha * puls + vec3(.34, .012, .006) * ha2 * punta) * on * tit; float fino = smoothstep(.030, .012, d) + .25 * exp(-d * 16.); float dash = .55 + .45 * step(.5, fract(x * .9 - t * 5.)); c += vec3(2.2, .12, .06) * fino * llega * dash * (1. - on) * (.7 + .5 * pr); }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; m.name = 'laser';
  return { malla: m, pon(z, on, pr, t) { m.visible = on > .01 || pr > .001; m.position.z = z; u.on.value = on; u.pr.value = pr; u.t.value = t; } };
}
