// POP-UP STORE INKCAP · La tienda recién montada: concreto pulido, negro mate y neón. Todo lo colgado es de verdad.
import * as THREE from 'three';
import { pisoArena, azar } from '../render/taller.js';
import { openPack } from '../render/modelos.js';
import { PACK_LOD } from '../render/muneco.js';
import { GORRA, PLAYERA } from '../datos/ropa.js';
import { logo, texto, grafitiLogo, sticker, pegotes, letrero, hacer, PACK_OBJ, TIT, NEON, NEGRO, PAPEL, ROJO } from './comun.js';
import { brillo, resplandor, estampaHaz, gorrasJuntas, playerasJuntas } from './piezas.js';
import cab from '../../recursos/modelos/arena_popup.json';
import bin from '../../recursos/modelos/arena_popup.bin';

const P = openPack(cab, bin), MURO = '#1f1f24', CARBON = '#131316', CONCRETO = '#b4b4ba', CROMO = '#dfe3ea';
const Z = -8.0, ALTO = 3.25, NICHO = 3.45; // cara del muro del fondo, alto y medio ancho del mostrador
const precio = (o) => (o?.real ? `$${o.real.precio}` : 'PRONTO');

export default {
  id: 'popup', nombre: 'Pop-up Store', lema: 'Pregunte sin compromiso. Pelee con cuidado.',
  luz: {
    fondo: ['#0c0c10', '#17171c', '#0b0b0e'], niebla: { color: '#101014', cerca: 38, lejos: 80 },
    sol: { color: '#fff6e8', int: 2.05, pos: [-6, 15, 8] }, cielo: { arriba: '#dfe9ff', abajo: '#6b6a72', int: .80 }, ambiente: .74,
    contorno: { color: '#eaffc2', k: 1.25 }, tono: { bloom: .60, sat: 1.12, contraste: .24, vineta: .44, sombra: '#26324a' },
  },
  construir(t, def, q, { mundo } = {}) {
    const W = def.w / 2, D = def.d / 2, r = azar(83);
    // ── Piso: concreto pulido con cinta y una rayita de aerosol ──
    const aux = { raiz: t.raiz, desecha: t.desecha, _mete() { } };
    pisoArena(aux, def, q, {
      margen: .5, base: '#8f9096', reflejo: .95, sombras: .75,
      color(c) {
        const z = azar(14); c.fillStyle = '#8f9096'; c.fillRect(-14, -9, 28, 18);
        for (let i = 0; i < 130; i++) { const x = -13 + z() * 26, y = -8 + z() * 16, s = .6 + z() * 2.4, g = c.createRadialGradient(x, y, 0, x, y, s), a = .035 + z() * .05, k = z() < .5 ? '255,255,255' : '40,42,56'; g.addColorStop(0, `rgba(${k},${a})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); } // nubes del pulido
        for (let i = 0; i < 3800; i++) { c.fillStyle = z() < .5 ? 'rgba(255,255,255,.08)' : 'rgba(30,30,44,.09)'; const s = .015 + z() * .035; c.fillRect(-13 + z() * 26, -8 + z() * 16, s, s); }
        c.fillStyle = 'rgba(34,34,46,.34)'; for (const x of [-8, -4, 0, 4, 8]) c.fillRect(x - .014, -8.2, .028, 16.4); for (const y of [-3.75, 0, 3.75]) c.fillRect(-12.6, y - .014, 25.2, .028);
        // cinta de marca: marco de la zona, flechas y círculo del exhibidor
        const cinta = (x, y, w, h, col, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(20,20,30,.22)'; c.fillRect(-w / 2 + .02, -h / 2 + .03, w, h); c.fillStyle = col; c.fillRect(-w / 2, -h / 2, w, h); c.restore(); };
        for (const [x, y, sx, sy] of [[-11.35, -6.85, 1, 1], [11.35, -6.85, -1, 1], [-11.35, 6.85, 1, -1], [11.35, 6.85, -1, -1]]) { cinta(x + sx * .8, y, 1.75, .14, NEON); cinta(x, y + sy * .8, .14, 1.75, NEON); }
        c.strokeStyle = '#1b1b20'; c.lineWidth = .13; c.beginPath(); c.arc(0, 0, 2.55, 0, 7); c.stroke(); c.strokeStyle = NEON; c.lineWidth = .06; c.beginPath(); c.arc(0, 0, 2.36, 0, 7); c.stroke();
        const T = 'POP-UP STORE  ✦  HECHO EN MÉXICO  ✦  DISEÑADO POR ARTISTAS  ✦  '; c.fillStyle = 'rgba(24,24,30,.80)'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < T.length; i++) { c.save(); c.rotate((i + .5) / T.length * Math.PI * 2 - 1.35); c.translate(0, -2.92); c.scale(.01, .01); c.font = `800 34px ${TIT}`; c.fillText(T[i], 0, 0); c.restore(); }
        // la fila del drop
        c.save(); c.globalAlpha = .58; texto(c, 'LA FILA DEL DROP EMPIEZA AQUÍ', -3.6, 6.72, .50, '#1b1b20', { al: 'left' }); c.restore(); for (let i = 0; i < 4; i++) { const x = 3.05 + i * .42; c.fillStyle = i < 3 ? 'rgba(27,27,32,.58)' : NEON; c.beginPath(); c.moveTo(x, 6.50); c.lineTo(x + .20, 6.70); c.lineTo(x, 6.90); c.lineTo(x + .16, 6.90); c.lineTo(x + .36, 6.70); c.lineTo(x + .16, 6.50); c.fill(); }
        // aerosol de la inauguración
        for (const [x, y, s, col] of [[-8.3, -1.0, 1.15, '204,255,0'], [8.6, 1.5, 1.0, '204,17,17']]) { const g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(${col},.42)`); g.addColorStop(.6, `rgba(${col},.20)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); for (let i = 0; i < 46; i++) { const a = z() * 6.28, d = s * (.6 + z() * .9), e = .012 + z() * .03; c.fillStyle = `rgba(${col},.5)`; c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, e, 0, 7); c.fill(); } }
        logo(c, 'rgba(24,24,30,.62)', -8.3, -1.0, 1.75, -.10); logo(c, 'rgba(246,244,238,.80)', 8.6, 1.5, 1.6, .08); sticker(c, 'redondo', -2.9, -6.0, .62, -.2); sticker(c, 'rayo', 10.4, 3.6, .55, .25, NEON); sticker(c, 'corona', -11.0, 1.9, .55, -.2, '#ffd34d');
        // luz de los rieles sobre el piso y zona de escalera
        for (let i = 0; i < 9; i++) { const x = -11 + i * 2.75, g = c.createRadialGradient(x, -7.4, .1, x, -7.4, 1.7); g.addColorStop(0, 'rgba(255,248,226,.34)'); g.addColorStop(1, 'rgba(255,248,226,0)'); c.fillStyle = g; c.fillRect(x - 1.8, -8.2, 3.6, 2.7); }
        for (const v of def.voids) { const a = v.w / 2 + .26, b = v.d / 2 + .26; c.fillStyle = '#17171b'; c.fillRect(v.x - a, v.z - b, a * 2, b * 2); c.save(); c.beginPath(); c.rect(v.x - a, v.z - b, a * 2, b * 2); c.clip(); c.fillStyle = NEON; for (let i = -8; i < 14; i++) { const x = v.x - a + i * .42; c.beginPath(); c.moveTo(x, v.z + b); c.lineTo(x + .21, v.z + b); c.lineTo(x + .21 + b * 2, v.z - b); c.lineTo(x + b * 2, v.z - b); c.fill(); } c.restore(); }
      },
      rugoso(c) { const z = azar(33); c.fillStyle = '#6e6e6e'; c.fillRect(-14, -9, 28, 18); for (let i = 0; i < 90; i++) { const x = -13 + z() * 26, y = -8 + z() * 16, s = .7 + z() * 2, g = c.createRadialGradient(x, y, 0, x, y, s), v = 60 + z() * 90 | 0; g.addColorStop(0, `rgba(${v},${v},${v},.6)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); } },
    });

    // ── Muro del fondo: tres tramos ──
    const X1 = W + .75, an = X1 - NICHO, cx = NICHO + an / 2;
    for (const s of [-1, 1]) {
      t.caja(an, ALTO, .5, { pos: [s * cx, 0, Z - .25], color: MURO, mat: 'mate', r: .02 }); for (let i = 0; i < Math.round(an / .19); i++) t.caja(.10, ALTO - .30, .05, { pos: [s * (NICHO + .10 + i * .19), .28, Z + .02], color: i % 2 ? '#27272d' : '#2c2c33', mat: 'mate', r: .012, sinSombra: true, ao: .4 });
      t.caja(an, .28, .12, { pos: [s * cx, 0, Z + .05], color: CARBON, r: .02 }); t.caja(an, .035, .03, { pos: [s * cx, .285, Z + .115], color: NEON, mat: 'luz', fuerza: 1.5, r: .008 }); t.caja(.24, ALTO + .05, .62, { pos: [s * NICHO, 0, Z + .02], color: CONCRETO, mat: 'mate', r: .03 });
    }
    t.caja(X1 * 2, .16, .70, { pos: [0, ALTO, Z - .20], color: CARBON, r: .04 });
    paredGorras(t, q, -7.85); mostrador(t);
    // playeras de artista al frente del muro derecho
    const colg = []; { const xs = [4.42, 5.72, 7.02, 8.32], ids = [['cabra', 0], ['cafeina', 0], ['mandala', 1], ['spooky', 1]]; t.caja(5.5, 2.36, .06, { pos: [6.37, .34, Z + .07], color: CONCRETO, mat: 'mate', r: .02 }); t.pinta(5.4, 2.28, (c, w, h) => { c.fillStyle = '#b4b4ba'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { const X = 27 + 48 + i * 130, g = c.createRadialGradient(X, 40, 8, X, 90, 130); g.addColorStop(0, '#fffaf0'); g.addColorStop(.5, 'rgba(236,232,226,.65)'); g.addColorStop(1, 'rgba(180,180,186,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } }, { pos: [6.37, 1.52, Z + .104], px: 50, rough: .9 }); t.tubo([[3.78, 2.44, Z + .34], [8.96, 2.44, Z + .34]], .026, { color: '#17171b', suave: false, seg: 8 }); for (const x of [3.86, 6.37, 8.88]) t.tubo([[x, 2.44, Z + .34], [x, 2.44, Z + .08]], .022, { color: CROMO, mat: 'metal', suave: false, seg: 6 });
      ids.forEach(([id, lado], i) => { const x = xs[i], p = PLAYERA[id]; colg.push({ id, lado, pos: [x, 2.22, Z + .36], rot: [-.06, 0, 0], esc: 1.20 }); gancho(t, x, 2.22, Z + .34, 1.2); etiqueta(t, x, .60, Z + .12, id === 'cafeina' ? 'La Cafeína' : p.nombre, p.real?.artista || 'INKCAP', precio(p)); }); }
    probador(t, 10.75);
    // ── Rieles de luz ──
    for (const s of [-1, 1]) t.caja(an - .2, .06, .08, { pos: [s * cx, ALTO - .16, Z + .86], color: '#0e0e11', r: .015 }); const hz = estampaHaz(t);
    for (const x of [-11.0, -9.0, -7.0, -5.0, 4.42, 5.72, 7.02, 8.32, 10.75]) { t.cil(.075, .09, .24, { pos: [x, ALTO - .36, Z + .82], rot: [-.55, 0, 0], color: '#0e0e11', seg: 14, r: .02 }); t.cil(.062, .062, .02, { pos: [x, ALTO - .375, Z + .81], rot: [-.55, 0, 0], color: '#fff4dc', mat: 'luz', fuerza: 2.6, seg: 12, r: .004 }); resplandor(t, hz, [[x - .10, ALTO - .30, Z + .80], [x + .10, ALTO - .30, Z + .80], [x + .85, .35, Z + .80], [x - .85, .35, Z + .80]], '#fff0d2', x < 0 ? .20 : .13); }

    // ── Costados ──
    ladoIzquierdo(t, -W - .30); ladoDerecho(t, W + .30);
    // ── Frente: umbral bajo, tapete y postes de la fila ──
    t.caja(26.4, .16, .34, { pos: [0, 0, D + .34], color: CARBON, r: .04 }); t.caja(26.4, .03, .06, { pos: [0, .155, D + .34], color: NEON, mat: 'luz', fuerza: 1.5, r: .01 }); t.caja(60, .3, 12, { pos: [0, -.46, D + 6.5], color: '#55565e', mat: 'mate', r: .02, ao: 0 });
    t.pinta(8.6, 1.0, (c, w, h) => { c.fillStyle = '#17171b'; c.beginPath(); c.roundRect(0, 0, w, h, 6); c.fill(); c.strokeStyle = NEON; c.lineWidth = 4; c.strokeRect(12, 12, w - 24, h - 24); logo(c, NEON, w * .5, h * .5, w * .235); texto(c, 'PÁSELE', w * .17, h * .55, 50, PAPEL); texto(c, 'PÁSELE', w * .83, h * .55, 50, PAPEL); }, { pos: [0, -.15, D + 1.13], piso: true, px: 80, rough: .95 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (5.6 + i * 2.7), z = D + 1.0; t.cil(.18, .15, .05, { pos: [x, -.16, z], color: '#0e0e11', seg: 18 }); t.cil(.03, .03, .70, { pos: [x, -.12, z], color: '#26262c', mat: 'metal', seg: 10 }); t.caja(.10, .13, .10, { pos: [x, .52, z], color: '#0e0e11', r: .02 }); if (i < 2) t.caja(2.7, .075, .014, { pos: [x + s * 1.35, .55, z], color: NEON, r: .004 }); }

    // ── Racks y mesa (obstáculos) ──
    const MEZCLA = [[['cabra', 0], ['neon', 0], ['basic-blanca', 1], ['spooky', 1], ['mandala', 1]], [['cafeina', 0], ['registro', 0], ['basic-negra', 1], ['tintazo', 0], ['spooky', 1]], [['mandala', 1], ['basic-blanca', 1], ['cabra', 0], ['cafeina', 0], ['neon', 0]], [['spooky', 1], ['basic-negra', 1], ['cafeina', 0], ['registro', 0], ['cabra', 0]]];
    hacer(t, def, {
      rack: (o, i) => {
        t.caja(o.w, .10, o.d, { pos: [o.x, 0, o.z], color: CARBON, r: .03 }); t.caja(o.w - .30, .16, o.d - .16, { pos: [o.x, .10, o.z], color: '#24242a', r: .03 }); t.pinta(1.9, .13, (c, w, h) => { texto(c, 'TIENDA INKCAP', w * .02, h * .55, 11, NEON, { al: 'left' }); texto(c, 'DISEÑADO POR ARTISTAS', w * .98, h * .55, 9, PAPEL, { al: 'right', peso: 700, it: false }); }, { pos: [o.x, .185, o.z + o.d / 2 - .078], px: 190 }); t.caja(o.w, .022, .022, { pos: [o.x, .095, o.z + o.d / 2 - .005], color: NEON, mat: 'luz', fuerza: 1.5, r: .006 });
        for (const s of [-1, 1]) { t.tubo([[o.x + s * (o.w / 2 - .07), .08, o.z], [o.x + s * (o.w / 2 - .07), o.h, o.z]], .032, { color: CROMO, mat: 'metal', suave: false, seg: 10 }); t.tubo([[o.x + s * (o.w / 2 - .07), .12, o.z - .22], [o.x + s * (o.w / 2 - .07), .12, o.z + .22]], .026, { color: CROMO, mat: 'metal', suave: false, seg: 8 }); } t.tubo([[o.x - o.w / 2 + .07, o.h, o.z], [o.x + o.w / 2 - .07, o.h, o.z]], .032, { color: CROMO, mat: 'metal', suave: false, seg: 10 });
        MEZCLA[i % 4].forEach(([id, lado], k) => { const x = o.x - .86 + k * .43, g = k === 4 ? -.16 : -.62, p = [x, o.h - .175, o.z + (k === 4 ? .08 : 0)]; colg.push({ id, lado, pos: p, rot: [0, g, 0], esc: .98, malla: 'playera_lod' }); gancho(t, ...p, .98, g); });
      },
      table: (o) => mesa(t, o),
    });
    playerasJuntas(t, P, colg, { q, sombra: true });
    for (const v of def.voids) escalera(t, v);

    // ── Marquesina de leds que corre sobre el muro ──
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 64; { const c = cv.getContext('2d'); c.fillStyle = '#0a0b06'; c.fillRect(0, 0, 2048, 64); c.font = `800 52px ${TIT}`; c.textBaseline = 'middle'; c.fillStyle = NEON; const T = ['NUEVO DROP', 'HECHO EN MÉXICO', 'DISEÑADO POR ARTISTAS', 'INKCAP.COM.MX', 'GORRAS QUE PEGAN']; const sep = 2048 / T.length; T.forEach((s, i) => { c.fillText(s, i * sep + 34, 35, sep - 84); c.fillText('✦', (i + 1) * sep - 40, 35); }); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.45)'; for (let x = 0; x < 2048; x += 4) c.fillRect(x, 0, 1, 64); for (let y = 0; y < 64; y += 4) c.fillRect(0, y, 2048, 1); c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#07080a'; c.fillRect(0, 0, 2048, 64); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.anisotropy = 4; const LA = 5.24; tx.repeat.set(.42, 1); const matL = new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(1.5, 1.5, 1.5) }), led = new THREE.Mesh(new THREE.PlaneGeometry(LA, .40), matL); led.position.set(0, .50, Z + .16 + .352); led.name = 'marquesina'; t.raiz.add(led); t.desecha.push(tx, matL, led.geometry); t.caja(LA + .08, .50, .05, { pos: [0, .25, Z + .16 + .325], color: '#0c0c0f', r: .02 });

    // ── Lo que se mueve: neón que parpadea, pies en el probador y seguidor del drop ──
    const neon = t.grupo('neon', (g) => { letrero(g, { pos: [0, 0, 0], esc: [4.9, 4.2, 2.4], color: NEON, luz: true, fuerza: 1.7 }); g.tubo([[-2.45, -.76, .02], [2.45, -.76, .02]], .035, { color: '#ffffff', mat: 'luz', fuerza: 1.7, suave: false, seg: 6 }); }, { pos: [0, 2.06, Z - .60], rot: [-.12, 0, 0] });
    const pies = t.grupo('pies', (g) => { for (const n of ['cuerpo/tenis', 'cuerpo/suela', 'cuerpo/puntera']) g.modelo(PACK_LOD, n, { color: n === 'cuerpo/tenis' ? ROJO : '#ffffff', esc: 1.0, sinSombra: true }); }, { pos: [10.62, .06, Z + .26], rot: [0, .15, 0] });
    const seguidor = t.grupo('seguidor', (g) => { g.halo(0, .05, 0, 2.6, '#e6ff80', { piso: true, fuerza: .85 }); const e = estampaHaz(g); if (e) g._mete({ P: [-.40, 9, -.5, .40, 9, -.5, 1.30, .05, 1.1, -1.30, .05, 1.1], N: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], I: [0, 2, 1, 0, 3, 2] }, { color: '#dfff70', mat: 'halo:.85', ao: 0 }, [e.u0, e.v0, e.u1, e.v0, e.u1, e.v1, e.u0, e.v1]); }); seguidor.visible = false;
    let matN = null, tic = 5;
    let av = 0, fl = 0, corre = 0; const base = 1.7;
    return {
      update(dt, tt, S) {
        const d = S.drop; av += ((d ? 1 : 0) - av) * Math.min(1, dt * 7); fl = Math.max(0, fl - dt * 1.4); corre += dt * (.030 + av * .10); tx.offset.x = corre % 1; const par = d ? .75 + .75 * (Math.sin(tt * 18) > 0 ? 1 : 0) : 1, k = 1.45 * par + fl * 1.6; matL.color.setRGB(k, k, k);
        if (d) { seguidor.visible = true; seguidor.position.set(d.x, 0, d.z); } else if (av < .04) seguidor.visible = false; seguidor.scale.setScalar(.65 + av * .35);
        if (!matN) neon.traverse((m) => { if (m.isMesh) matN = m.material; }); tic -= dt; if (tic < -.38) tic = 5 + r() * 8; const n = base * (tic < 0 && Math.sin(tt * 55) > .1 ? .35 : 1) * (1 + fl * .5); matN?.color.setRGB(n, n, n); // el neón titubea de vez en cuando
        pies.position.y = .02 + Math.max(0, Math.sin(tt * 5.2)) * (Math.sin(tt * .8) > .55 ? .05 : 0); pies.rotation.y = .15 + Math.sin(tt * .9) * .22;
      },
      evento(e) { if (e.e === 'dropLand') { fl = 1; mundo && (mundo.crom = Math.max(mundo.crom || 0, .25)); } },
      ronda() { av = fl = 0; seguidor.visible = false; },
    };
  },
};

/** Gancho de ropa. (x,y,z) es el cuello de la playera; e su escala. */
function gancho(t, x, y, z, e = 1, g = 0) { const c = Math.cos(g), s = Math.sin(g), p = (a, b) => [x + a * e * c, y + b * e, z - a * e * s], m = { color: '#17171b', seg: 5, suave: false, sinSombra: true }; t.tubo([p(-.20, -.045), p(0, .05), p(.20, -.045)], .016, m); t.tubo([p(0, .05), p(0, .13), p(.04, .19), p(0, .22), p(-.04, .19)], .010, { color: CROMO, mat: 'metal', seg: 5, sinSombra: true }); }
function etiqueta(t, x, y, z, a, b, c0) { t.caja(1.02, .30, .03, { pos: [x, y - .15, z], color: '#f6f4ee', r: .012, ao: 0 }); t.pinta(1.0, .28, (c, w, h) => { c.fillStyle = PAPEL; c.fillRect(0, 0, w, h); texto(c, a.toUpperCase(), 4, 9, 10.5, NEGRO, { al: 'left', max: 62 }); texto(c, b, 4, 20, 7.5, '#4a4a50', { al: 'left', peso: 700, it: false, max: 60 }); c.fillStyle = NEON; c.fillRect(w - 30, 0, 30, h); texto(c, c0, w - 15, h / 2 + 1, 13, NEGRO, { max: 27 }); }, { pos: [x, y, z + .017], px: 190 }); }

/** Pared de gorras: las seis snapbacks de la tienda arriba y seis diseños abajo. */
function paredGorras(t, q, cx) {
  const an = 7.9, L = []; t.caja(an, 2.44, .08, { pos: [cx, .40, Z + .08], color: CONCRETO, mat: 'mate', r: .02 }); t.pinta(an - .1, 2.34, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d2d2d6'); g.addColorStop(.48, '#a4a4ab'); g.addColorStop(.5, '#cfcfd3'); g.addColorStop(1, '#96969d'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(30,30,40,.20)'; for (let y = 8; y < h; y += 13) for (let x = 7; x < w; x += 13) { c.beginPath(); c.arc(x, y, 1.7, 0, 7); c.fill(); } }, { pos: [cx, 1.62, Z + .125], px: 78, rough: .9 });
  const filas = [['inkcap-negra', 'inkcap-roja', 'inkcap-azul-rey', 'inkcap-azul-marino', 'inkcap-gris', 'inkcap-jaspe'], ['neon', 'sarape', 'chorreada', 'camuflaje', 'estrellas', 'flamas']];
  filas.forEach((f, j) => { const y = j ? .62 : 1.78; t.caja(an - .2, .06, .62, { pos: [cx, y - .10, Z + .42], color: CARBON, r: .015 }); t.caja(an - .2, .028, .028, { pos: [cx, y - .085, Z + .735], color: NEON, mat: 'luz', fuerza: 1.5, r: .006 }); t.caja(an - .3, .02, .05, { pos: [cx, y + 1.0, Z + .20], color: '#fff6e0', mat: 'luz', fuerza: 1.5, r: .005 }); brillo(t, cx, y + .55, Z + .15, 1.0, '#fff2d8', .22, { rot: [0, 0, 0], esc: [4.4, .8] });
    f.forEach((id, i) => { const x = cx - 3.18 + i * 1.272; t.cil(.24, .20, .16, { pos: [x, y - .04, Z + .30], color: '#2c2c33', seg: 18, r: .02 }); L.push({ id, pos: [x, y + .15, Z + .22], rot: [.10, (i % 2 ? -.16 : .16), 0], esc: .98 }); const g = GORRA[id]; t.pinta(.46, .15, (c, w, h) => { c.fillStyle = j ? '#17171b' : NEON; c.beginPath(); c.roundRect(0, 0, w, h, 2); c.fill(); texto(c, j ? 'EDICIÓN JUEGO' : precio(g), w / 2, h / 2 + .8, j ? 7.5 : 13, j ? NEON : NEGRO, { max: w * .9 }); }, { pos: [x, y - .19, Z + .748], px: 210 }); }); });
  gorrasJuntas(t, L, { q, sombra: true, lod: 1, W: q?.id === 'baja' ? 384 : 640 });
}

/** Mostrador con caja, bolsas y cajas del drop detrás. */
function mostrador(t) {
  t.caja(NICHO * 2, ALTO, .3, { pos: [0, 0, Z - 1.05], color: '#18181c', mat: 'mate', r: .02 }); t.pinta(NICHO * 2 - .2, ALTO - .3, (c, w, h) => { const g = c.createRadialGradient(w / 2, h * .45, 20, w / 2, h * .45, w * .55); g.addColorStop(0, '#4d5a1c'); g.addColorStop(.6, '#25291a'); g.addColorStop(1, '#17171b'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 0; x < w; x += 57) c.fillRect(x, 0, 2, h); for (let y = 30; y < h; y += 74) c.fillRect(0, y, w, 2); }, { pos: [0, .3 + (ALTO - .3) / 2, Z - .89], px: 46 });
  brillo(t, 0, 2.0, Z - .8, 2.5, NEON, .30, { rot: [0, 0, 0], esc: [1.35, .72] }); brillo(t, 0, .05, Z + 1.4, 3.0, NEON, .20, { piso: true, esc: [1.2, .55] });
  // barra
  const z = Z + .16, an = 5.3; t.caja(an, .86, .62, { pos: [0, 0, z], color: CARBON, r: .03 }); for (let i = 0; i < 27; i++) t.caja(.10, .72, .04, { pos: [-an / 2 + .10 + i * .196, .08, z + .32], color: '#2c2c33', mat: 'mate', r: .012, sinSombra: true, ao: .4 }); t.caja(an + .16, .09, .78, { pos: [0, .86, z], color: '#c9c9ce', mat: 'mate', r: .025 }); t.caja(an, .03, .03, { pos: [0, .825, z + .36], color: NEON, mat: 'luz', fuerza: 1.5, r: .008 });
  // caja registradora: pantalla, teclado y terminal
  t.caja(.62, .07, .40, { pos: [1.55, .95, z + .02], color: '#e9e9ec', r: .02 }); t.cil(.05, .05, .16, { pos: [1.55, 1.0, z - .08], color: '#c9c9ce', seg: 10 }); t.caja(.60, .42, .05, { pos: [1.55, 1.10, z - .06], rot: [-.28, 0, 0], color: '#17171b', r: .02 }); t.pinta(.54, .36, (c, w, h) => { c.fillStyle = '#10240a'; c.fillRect(0, 0, w, h); texto(c, 'TOTAL', w / 2, 8, 8, '#a9d84a', { peso: 800, it: false }); texto(c, '$499', w / 2, 23, 20, NEON); }, { pos: [1.55, 1.31, z - .022], rot: [-.28, 0, 0], px: 190, luz: true, fuerza: 1.5 }); t.caja(.17, .06, .28, { pos: [2.12, .95, z + .10], rot: [0, -.3, 0], color: '#26262c', r: .02 });
  // bolsas de papel y cajas del drop
  for (const [x, g, col, tin] of [[-2.0, .18, '#17171b', NEON], [-1.36, -.14, PAPEL, ROJO], [2.02, 0, null]]) if (col) { t.modelo(P, 'bolsa', { pos: [x, .95, z], rot: [0, g, 0], esc: .86, color: col }); t.modelo(P, 'bolsa/asas', { pos: [x, .95, z], rot: [0, g, 0], esc: .86, color: col === PAPEL ? '#ffffff' : '#ffffff' }); t.pinta(.44, .20, (c, w, h) => logo(c, tin, w / 2, h / 2, w * .94), { pos: [x + Math.sin(g) * .117, 1.27, z + Math.cos(g) * .117], rot: [0, g, 0], px: 170 }); }
  cajaDrop(t, -3.0, 0, Z + .62, .72, .22); cajaDrop(t, 3.02, 0, Z + .60, .78, -.15); cajaDrop(t, 3.0, .60, Z + .58, .60, .30); cajaDrop(t, -.42, .95, z - .02, .42, .35);
  for (let i = 0; i < 3; i++) { const g = .5 + i * .35; t.caja(.30, .012, .22, { pos: [.42 + i * .05, .952 + i * .012, z + .10], rot: [0, g, 0], color: [NEON, PAPEL, ROJO][i], r: .003, ao: 0 }); }
}
function cajaDrop(t, x, y, z, e, g) { for (const n of ['drop/caja', 'drop/tapa', 'drop/cinta']) t.modelo(PACK_OBJ, n, { pos: [x, y - .02 * e, z], rot: [0, g, 0], esc: e }); t._cD ??= t.dibujo(.56, .22, (c, w, h) => logo(c, PAPEL, w / 2, h / 2, w * .96), { px: 150 }); t.estampa(t._cD, { pos: [x + Math.sin(g) * .432 * e, y + .32 * e, z + Math.cos(g) * .432 * e], rot: [0, g, 0], w: .60 * e, h: .235 * e }); }

/** Probador con cortina y espejo. */
function probador(t, x) {
  const an = 2.0; t.caja(an + .5, 2.86, .10, { pos: [x, 0, Z - .02], color: '#0f0f12', r: .02 }); t.pinta(an, 2.6, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff0cf'); g.addColorStop(.35, '#b98f6c'); g.addColorStop(1, '#4a3a3c'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { pos: [x, 1.32, Z + .034], px: 34 }); for (const s of [-1, 1]) t.caja(.16, 2.72, .66, { pos: [x + s * (an / 2 + .06), 0, Z + .30], color: CONCRETO, mat: 'mate', r: .03 }); t.caja(an + .30, .34, .66, { pos: [x, 2.42, Z + .30], color: CARBON, r: .03 });
  t.pinta(1.8, .28, (c, w, h) => texto(c, 'PROBADOR', w / 2, h / 2 + 1, 27, PAPEL, { max: w * .9 }), { pos: [x, 2.59, Z + .645], luz: true, fuerza: 1.5, px: 110 }); t.tubo([[x - an / 2, 2.38, Z + .42], [x + an / 2, 2.38, Z + .42]], .025, { color: CROMO, mat: 'metal', suave: false, seg: 8 });
  t.modelo(P, 'cortina', { pos: [x - .13, .38, Z + .42], esc: [1.10, .86, 1.1], color: '#d5202c' }); for (let i = 0; i < 8; i++) t.torno([[.030, -.008], [.042, 0], [.030, .008]], { pos: [x - .86 + i * .21, 2.37, Z + .42], rot: [0, 0, Math.PI / 2], color: CROMO, mat: 'metal', seg: 10 });
}

/** Lado izquierdo: cubos con playeras dobladas, espejo y mural. */
function ladoIzquierdo(t, x) {
  t.caja(.5, 2.7, 16.6, { pos: [x - .25, 0, -.1], color: MURO, mat: 'mate', r: .02 }); t.caja(.62, .12, 16.7, { pos: [x - .22, 2.68, -.1], color: CARBON, r: .03 }); t.caja(.04, .04, 16.2, { pos: [x + .03, 2.62, -.1], color: NEON, mat: 'luz', fuerza: 1.5, r: .01 }); t.caja(.12, .24, 16.2, { pos: [x + .03, 0, -.1], color: CARBON, r: .02 });
  t.pinta(6.4, 2.2, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#2a2a31'); g.addColorStop(1, '#1d1d22'); c.fillStyle = g; c.fillRect(0, 0, w, h); pegotes(c, w, h, 16, 12, 30, 58); grafitiLogo(c, w * .5, h * .46, w * .74, NEON, { giro: -.04, semilla: 12 }); texto(c, 'LA CREW ESTUVO AQUÍ', w * .5, h * .90, 26, PAPEL, { giro: -.02 }); }, { pos: [x + .008, 1.38, 3.6], rot: [0, Math.PI / 2, 0], px: 72, rough: .9 });
  // cubos
  const col = ['#17171a', '#f3f1ea', '#5a555b', '#c07ec4', '#c4122c', '#1f3fae', NEON, '#aaa8a6']; for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) { const z = -5.7 + k * 1.18, y = .32 + j * 1.02; t.caja(.34, 1.0, 1.16, { pos: [x + .10, y, z], color: '#c8a578', mat: 'mate', r: .025 }); t.caja(.05, .86, 1.0, { pos: [x + .26, y + .07, z], color: '#4a3b30', mat: 'mate', r: .01, ao: 0 }); for (let i = 0; i < 4; i++) t.caja(.30, .11, .72, { pos: [x + .26, y + .09 + i * .115, z], color: col[(k * 3 + j * 2 + (i >> 1)) % 8], r: .045, ao: 0 }); if ((k + j) % 2) t.caja(.02, .02, .9, { pos: [x + .285, y + .90, z], color: '#fff3da', mat: 'luz', fuerza: 1.5, r: .005 }); }
  // espejo de cuerpo completo con marco encendido
  t.caja(.10, 2.05, 1.16, { pos: [x + .06, .22, -.55], color: '#0f0f12', r: .03 }); t.pinta(1.0, 1.9, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#dfeaf2'); g.addColorStop(.45, '#8fa0b0'); g.addColorStop(.55, '#c9d8e4'); g.addColorStop(1, '#6f7e8d'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(w * .1, h); c.lineTo(w * .6, 0); c.lineTo(w * .8, 0); c.lineTo(w * .3, h); c.fill(); logo(c, 'rgba(20,20,26,.75)', w * .5, h * .90, w * .5); }, { pos: [x + .118, 1.24, -.55], rot: [0, Math.PI / 2, 0], px: 90, rough: .15 }); for (const s of [-1, 1]) t.caja(.03, 1.9, .03, { pos: [x + .12, .29, -.55 + s * .53], color: '#fff3da', mat: 'luz', fuerza: 1.5, r: .008 });
}
/** Lado derecho: aparador a la calle de noche. */
function ladoDerecho(t, x) {
  t.caja(.4, .34, 16.6, { pos: [x + .15, 0, -.1], color: CARBON, r: .03 }); t.caja(.5, .30, 16.7, { pos: [x + .15, 2.50, -.1], color: CARBON, r: .03 }); t.caja(.04, .04, 16.2, { pos: [x - .10, 2.50, -.1], color: NEON, mat: 'luz', fuerza: 1.5, r: .01 }); for (let i = 0; i < 6; i++) t.caja(.18, 2.3, .14, { pos: [x + .10, .30, -8.1 + i * 3.2], color: '#0f0f12', r: .02 });
  t.pinta(16.2, 2.24, (c, w, h) => { const z = azar(4), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a2140'); g.addColorStop(.6, '#3b3358'); g.addColorStop(1, '#5a4456'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const a = z() * w, b = 40 + z() * 60; c.fillStyle = ['#262a4a', '#322c50', '#20233f'][i % 3]; c.fillRect(a, b, 60 + z() * 90, h); } for (let i = 0; i < 90; i++) { const a = z() * w, b = 50 + z() * h * .7, s = 4 + z() * 13, k = ['#ffcf7a', '#ff8f6a', '#8fd8ff', '#ff7ab8', '#fff0c8'][z() * 5 | 0]; c.globalAlpha = .18 + z() * .5; const q = c.createRadialGradient(a, b, s * .5, a, b, s); q.addColorStop(0, k); q.addColorStop(1, `${k}00`); c.fillStyle = q; c.fillRect(a - s, b - s, s * 2, s * 2); } c.globalAlpha = 1; }, { pos: [x + .10, 1.40, -.1], rot: [0, -Math.PI / 2, 0], px: 30, luz: true, fuerza: 1 });
  for (const [z, a] of [[-3.3, 2.6], [3.1, 2.6]]) t.pinta(a, .9, (c, w, h) => { c.save(); logo(c, 'rgba(204,255,0,.95)', w / 2, h / 2, w * .96); c.restore(); }, { pos: [x - .01, 1.55, z], rot: [0, -Math.PI / 2, 0], px: 90, luz: true, fuerza: 1 });
  t.pinta(1.1, .52, (c, w, h) => { c.fillStyle = '#17171b'; c.beginPath(); c.roundRect(0, 0, w, h, 6); c.fill(); c.strokeStyle = NEON; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10); texto(c, 'ABIERTO', w / 2, h / 2 + 1, 28, NEON, { max: w * .82 }); }, { pos: [x - .04, 1.9, -.1], rot: [0, -Math.PI / 2, 0], px: 120, luz: true, fuerza: 1 });
}

/** Mesa de mercancía: tazas, gafetes y playeras dobladas. */
function mesa(t, o) {
  const { x, z, w, d } = o, H = .70; t.caja(w, .07, d, { pos: [x, 0, z], color: CARBON, r: .02 }); t.caja(w - .34, H - .14, d - .30, { pos: [x, .06, z], color: '#24242a', r: .03 }); t.caja(w, .09, d, { pos: [x, H - .09, z], color: '#d7b98e', mat: 'mate', r: .03 }); t.caja(w - .32, .03, .03, { pos: [x, H - .13, z + d / 2 - .15], color: NEON, mat: 'luz', fuerza: 1.5, r: .008 });
  t.pinta(1.6, .34, (c, a, h) => { logo(c, NEON, a * .22, h * .52, a * .40); texto(c, 'LLÉVELO', a * .98, h * .34, 17, PAPEL, { al: 'right' }); texto(c, 'TAZAS · GAFETES · PLAYERAS', a * .98, h * .72, 8.5, PAPEL, { al: 'right', peso: 700, it: false }); }, { pos: [x, .34, z + d / 2 - .146], px: 160 });
  // tazas INK y CAP
  const e = .52; for (const [dx, dz, g, col, tin, s] of [[-.80, .24, .25, '#17171a', NEON, 'INK'], [-.36, .30, -.20, '#f6f4ee', '#cc1111', 'CAP'], [-.78, -.26, .1, '#f6f4ee', NEGRO, ''], [-.36, -.22, .3, NEON, NEGRO, '']]) { t.modelo(PACK_OBJ, 'taza', { pos: [x + dx, H, z + dz], rot: [0, g, 0], esc: e, color: col, rough: .25, sinSombra: false }); if (s) t.pinta(.24, .15, (c, a, h) => texto(c, s, a / 2, h / 2 + 1, 17, tin, { max: a * .95 }), { pos: [x + dx + Math.sin(g) * .176, H + .175, z + dz + Math.cos(g) * .176], rot: [0, g, 0], px: 230 }); }
  // pilas dobladas
  for (const [dx, dz, g, cs] of [[.22, -.20, .06, ['#17171a', '#5a555b', '#c07ec4']], [.82, -.18, -.05, ['#f3f1ea', '#c4122c', '#17171a', '#f3f1ea']]]) { cs.forEach((c, i) => (i === cs.length - 1 ? t.modelo(P, 'doblada', { pos: [x + dx, H + i * .066, z + dz], rot: [0, g, 0], esc: [.96, .8, .94], color: c }) : t.caja(.50, .062, .56, { pos: [x + dx, H + i * .066, z + dz], rot: [0, g, 0], color: c, r: .028, ao: 0 }))); t.pinta(.30, .12, (c, a, h) => logo(c, cs.at(-1) === '#f3f1ea' ? NEGRO : '#ffffff', a / 2, h / 2, a * .95), { pos: [x + dx, H + (cs.length - 1) * .066 + .082, z + dz + .02], rot: [0, 0, 0], piso: true, px: 220 }); }
  // gafetes
  for (const [dx, col, g] of [[.26, NEON, .3], [.60, ROJO, -.2], [.93, '#1f3fae', .15]]) { const a = x + dx, b = z + .36; t.tubo([[a - .03, H + .012, b + .02], [a - .13, H + .014, b - .06], [a - .02, H + .016, b - .17], [a + .12, H + .014, b - .08], [a + .03, H + .012, b + .02]], .013, { color: col, seg: 5 }); t.caja(.15, .014, .20, { pos: [a, H + .002, b + .10], rot: [0, g, 0], color: PAPEL, r: .004, ao: 0 }); t.caja(.15, .004, .05, { pos: [a, H + .016, b + .04], rot: [0, g, 0], color: col, r: .001, ao: 0 }); t.pinta(.12, .06, (c, w, h) => logo(c, NEGRO, w / 2, h / 2, w * .98), { pos: [a + Math.sin(g) * .035, H + .0185, b + .135], rot: [0, g, 0], piso: true, px: 260 }); }
}

/** Escalera al sótano: baja hacia la cámara, con leds en cada nariz. */
function escalera(t, v) {
  const a = v.w / 2, b = v.d / 2, o = { mat: 'mate', ao: 0, sinSombra: true }, H = 3.2; for (const s of [-1, 1]) t.caja(.3, H, v.d + .3, { ...o, pos: [v.x + s * (a + .15), -H - .01, v.z], color: '#2f2f37', color2: '#4a4a54', r: .01 }); t.caja(v.w + .6, H, .3, { ...o, pos: [v.x, -H - .01, v.z - b - .15], color: '#3a3a43', r: .01 }); t.caja(v.w + .6, H, .3, { ...o, pos: [v.x, -H - .01, v.z + b + .15], color: '#1c1c21', r: .01 });
  for (let k = 0; k < 7; k++) { const z = v.z - b + .16 + k * .32, y = -.26 * (k + 1) - .10, c = Math.max(.06, 1 - k * .23); const g = (n) => `#${new THREE.Color(n).multiplyScalar(c).getHexString()}`; t.caja(v.w, .26, .34, { ...o, pos: [v.x, y, z], color: g('#8b8b95'), r: .012 }); t.caja(v.w - .04, .035, .035, { ...o, pos: [v.x, y + .235, z + .158], color: g(NEON), mat: 'luz', fuerza: 1.5, r: .006 }); t.caja(v.w, 1, .3, { ...o, pos: [v.x, y - 1, z], color: g('#5c5c66'), r: .01 }); }
  t.pinta(1.3, .24, (c, w, h) => { texto(c, 'SÓTANO', w / 2, h / 2 + 1, 25, '#17171b', { max: w * .9 }); }, { pos: [v.x, -.094, v.z - b + .15], piso: true, px: 170 }); brillo(t, v.x, -1.3, v.z + .3, 1.2, '#b9ff3a', .30, { piso: true, esc: [.7, .9] });
  // canto metálico con luz
  const g = .07; for (const s of [-1, 1]) { t.caja(v.w + g * 2, .06, g, { pos: [v.x, 0, v.z + s * (b + g / 2)], color: '#101013', r: .015 }); t.caja(g, .06, v.d, { pos: [v.x + s * (a + g / 2), 0, v.z], color: '#101013', r: .015 }); t.caja(.022, .022, v.d, { pos: [v.x + s * (a + .012), .05, v.z], color: NEON, mat: 'luz', fuerza: 1.5, r: .004 }); }
}
