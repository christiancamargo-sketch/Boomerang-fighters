// CALLEJÓN · La calle al atardecer: mural INKCAP, cortinas rayadas, neón y charcos.
import { pisoArena, azar } from '../render/taller.js';
import { logo, texto, grafitiLogo, sticker, pegotes, poster, ladrillos, letrero, cajaInk, cono, planta, foco, guirnalda, tenisColgados, hacer, TIT, NEON, NEGRO, PAPEL, ROJO } from './comun.js';

export default {
  id: 'callejon', nombre: 'El Callejón', lema: 'Aquí empezó todo.',
  luz: {
    fondo: ['#3b2a63', '#f08a6b', '#ffcf9a'], niebla: { color: '#d98a7c', cerca: 34, lejos: 78 },
    sol: { color: '#ffd2a0', int: 2.7, pos: [-9, 13, 7] }, cielo: { arriba: '#b9a4ff', abajo: '#8c5a58', int: .85 }, ambiente: .72,
    contorno: { color: '#ffc7a0', k: 1.15 }, tono: { bloom: .62, sat: 1.14, contraste: .24, vineta: .46, sombra: '#5a3cff' },
  },
  construir(t, def, q) {
    const W = def.w / 2, D = def.d / 2, r = azar(11);
    // ── Piso: asfalto con cancha pintada encima ──
    pisoArena(t, def, q, {
      margen: .7, base: '#6d6a78', reflejo: .85, pozo: { color: '#6a5a58', hondo: 3 },
      color(c) {
        c.fillStyle = '#6f6c7a'; c.fillRect(-15, -10, 30, 20); const z = azar(5); for (let i = 0; i < 5200; i++) { const v = z(); c.fillStyle = v < .5 ? 'rgba(20,16,34,.10)' : 'rgba(255,240,230,.07)'; const s = .02 + z() * .06; c.fillRect(-14 + z() * 28, -9 + z() * 18, s, s); }
        for (const [x, y, w, h, a] of [[-8, 5.6, 4.6, 2.4, .1], [7.4, -5.8, 5, 2.2, -.05], [-1, -6.4, 3.2, 1.6, .03]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(38,32,54,.30)'; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, .15); c.fill(); c.restore(); }
        // cancha: círculo central con el logo y líneas gastadas
        c.save(); c.globalAlpha = .92; c.strokeStyle = '#f1ede2'; c.lineWidth = .13; c.beginPath(); c.arc(0, 0, 4.1, 0, 7); c.stroke(); c.setLineDash([.9, .55]); c.beginPath(); c.moveTo(0, -8); c.lineTo(0, -4.1); c.moveTo(0, 4.1); c.lineTo(0, 8); c.stroke(); c.setLineDash([]); c.fillStyle = '#ff5f3d'; c.beginPath(); c.arc(0, 0, 3.7, 0, 7); c.fill(); c.fillStyle = '#ffb03b'; c.beginPath(); c.arc(0, 0, 3.7, .35, Math.PI + .35); c.fill(); c.restore(); logo(c, '#fff8ea', 0, 1.9, 4.3, -.05);
        for (const s of [-1, 1]) { c.save(); c.translate(s * 9.4, 0); c.strokeStyle = '#ffd23f'; c.lineWidth = .11; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-1.5, -2.2 + i * .8); c.lineTo(1.5, -2.6 + i * .8 + .8); c.stroke(); } c.restore(); }
        // desgaste
        for (let i = 0; i < 900; i++) { c.fillStyle = 'rgba(111,108,122,.55)'; const s = .03 + z() * z() * .22; c.beginPath(); c.ellipse(-6 + z() * 12, -5 + z() * 10, s, s * (.3 + z() * .6), z() * 3, 0, 7); c.fill(); }
        c.strokeStyle = 'rgba(32,24,46,.5)'; c.lineWidth = .03; for (let k = 0; k < 7; k++) { let x = -13 + z() * 26, y = -8 + z() * 16, a = z() * 6; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 9; i++) { a += (z() - .5) * 1.3; x += Math.cos(a) * .45; y += Math.sin(a) * .45; c.lineTo(x, y); } c.stroke(); }
        // salpicaduras de aerosol y stickers en el piso
        for (const [x, y, s, col] of [[-10.8, -5.6, .9, '#19c8ff'], [10.6, 5.9, .8, '#ff2f87'], [-4.4, 6.6, .6, NEON], [4.6, 5.9, .5, '#9d7bff']]) { const g = c.createRadialGradient(x, y, 0, x, y, s * 1.5); g.addColorStop(0, col + '4d'); g.addColorStop(.55, col + '30'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(x - 2, y - 2, 4, 4); /* pintura vieja y seca: que no parezca algo para recoger */ c.fillStyle = col + '59'; for (let i = 0; i < 46; i++) { const a = z() * 6.283, d = s * (.25 + 1.5 * z() * z()), q = .015 + .05 * z() * z(); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, q, 0, 7); c.fill(); } }
        sticker(c, 'logo', 8.4, 6.9, 1.1, .2, NEON); sticker(c, 'rayo', -11.8, 2.2, .7, -.3, '#ffb000');
      },
      rugoso(c) { c.fillStyle = '#d6d6d6'; c.fillRect(-15, -10, 30, 20); const z = azar(23); for (const [x, y, s] of [[-3.8, -5.4, 1.5], [9.3, 1.1, 1.3], [-9.6, 6.4, 1.2], [3.4, 6.6, 1]]) { const g = c.createRadialGradient(x, y, s * .4, x, y, s * 1.5); g.addColorStop(0, '#161616'); g.addColorStop(.6, '#2a2a2a'); g.addColorStop(1, 'rgba(214,214,214,0)'); c.fillStyle = g; c.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * 6.283, d = s * (1.1 + .35 * Math.sin(a * 3 + x) + .2 * z()); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d * .8); } c.fill(); } },
      relieve(c) { const z = azar(9); for (let i = 0; i < 9000; i++) { const v = 90 + z() * 80 | 0; c.fillStyle = `rgb(${v},${v},${v})`; const s = .015 + z() * .045; c.fillRect(-14 + z() * 28, -9 + z() * 18, s, s); } },
      fuerzaRelieve: 1.1,
    });
    // calle de afuera y banqueta
    t.caja(64, .4, 26, { pos: [0, -.42, 21.9], color: '#5b5767', mat: 'mate', r: .01, ao: 0 }); for (const s of [-1, 1]) t.caja(18, .4, 44, { pos: [s * (W + 9.7), -.42, 0], color: '#5b5767', mat: 'mate', r: .01, ao: 0 });
    t.caja(40, .22, 1.5, { pos: [0, -.02, D + 1.45], color: '#a9a3ad', r: .06 }); for (let i = -13; i < 14; i++) t.caja(.03, .012, 1.5, { pos: [i * 1.5, .2, D + 1.45], color: '#7a7482', r: .001, ao: 0, sinSombra: true });
    // guarnición amarilla del frente (baja, no tapa)
    for (let i = 0; i < 13; i++) t.caja(1.96, .26, .42, { pos: [-12 + i * 2, 0, D + .35], color: i % 2 ? '#ffc61a' : '#26232e', r: .06 });
    // ── Pared del fondo: ladrillo + mural ──
    const Z = -D - .3; t.caja(29, 5.6, .6, { pos: [0, 0, Z - .3], color: '#8d4a45', mat: 'mate', r: .05 });
    t.pinta(28.6, 5.4, (c, w, h) => {
      ladrillos(c, w, h, { base: '#a85a4a', junta: '#7c4040', a: 30, b: 12.5, semilla: 4 });
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(60,20,90,.30)'); g.addColorStop(.6, 'rgba(60,20,90,0)'); g.addColorStop(1, 'rgba(30,10,50,.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      // mural: olas de color
      const ola = (col, y, a, f, x0, x1) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0, h); for (let x = x0; x <= x1; x += 14) c.lineTo(x, y + Math.sin(x * f) * a + Math.sin(x * f * 2.3 + 1) * a * .4); c.lineTo(x1, h); c.fill(); };
      c.save(); c.beginPath(); c.rect(620, 0, 1500, h); c.clip(); c.fillStyle = '#2b1f5c'; c.fillRect(620, 0, 1500, h); ola('#6a3df0', 210, 46, .009, 620, 2120); ola('#ff2f87', 300, 40, .011, 620, 2120); ola('#ff7a3c', 375, 34, .012, 620, 2120); ola('#ffc93c', 450, 26, .014, 620, 2120); for (let i = 0; i < 46; i++) { c.fillStyle = '#fff'; const s = 1 + r() * 4; c.beginPath(); c.arc(640 + r() * 1460, r() * 190, s, 0, 7); c.fill(); } c.restore();
      grafitiLogo(c, 1370, 330, 860, NEON, { giro: -.03, semilla: 8 });
      texto(c, 'DISEÑADO POR ARTISTAS · HECHO EN MÉXICO', 1370, 500, 40, PAPEL, { peso: 800, it: false }); sticker(c, 'corona', 850, 118, 130, -.25, '#ffd34d'); sticker(c, 'ojo', 1935, 120, 120, .15, '#19c8ff');
      for (const [x, tx, co] of [[250, 'BMF', '#19c8ff'], [2420, 'LA CREW', '#ff7a3c']]) { c.save(); c.translate(x, 120); c.rotate(-.08); c.font = `italic 900 110px ${TIT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 22; c.strokeStyle = NEGRO; c.strokeText(tx, 0, 30); c.fillStyle = co; c.fillText(tx, 0, 30); c.restore(); }
    }, { pos: [0, 2.72, Z + .012], px: 70, rough: .9 });
    t.caja(29.4, .26, 1, { pos: [0, 5.5, Z - .25], color: '#5f3440', r: .05 });
    // cortinas metálicas, puerta y marquesinas
    for (const [x, col, tx] of [[-10.4, '#3d6f8f', 'ABIERTO'], [10.6, '#c4482f', 'GORRAS']]) {
      t.caja(4.3, 3.35, .22, { pos: [x, 0, Z + .06], color: '#2b2833', r: .05 }); for (let i = 0; i < 15; i++) t.caja(3.9, .2, .1, { pos: [x, .05 + i * .205, Z + .2], color: col, r: .045 });
      t.pinta(3.7, 2.7, (c, w, h) => { grafitiLogo(c, w / 2, h * .46, w * .86, x < 0 ? '#ff2f87' : '#19c8ff', { semilla: x < 0 ? 3 : 6, giro: x < 0 ? -.1 : .06 }); pegotes(c, w, h * .3, 4, x < 0 ? 5 : 9, 40, 60); }, { pos: [x, 1.6, Z + .275], px: 100 });
      for (let i = 0; i < 7; i++) t.caja(.66, .09, 1.35, { pos: [x - 1.98 + i * .66, 3.46, Z + .78], rot: [.38, 0, 0], color: i % 2 ? PAPEL : (x < 0 ? '#19c8ff' : ROJO), r: .03 }); t.caja(3.4, .62, .14, { pos: [x, 4.1, Z + .14], color: NEGRO, r: .05 }); t.pinta(3.1, .46, (c, w, h) => texto(c, tx, w / 2, h / 2 + 2, h * 1.1, NEON), { pos: [x, 4.41, Z + .222], luz: true, fuerza: 1.5, px: 90 });
    }
    // neón INKCAP y sus tubos
    t.caja(3.0, 1.06, .07, { pos: [-5.9, 3.57, Z + .13], color: NEGRO, r: .03 }); letrero(t, { pos: [-5.9, 4.1, Z + .2], esc: [2.7, 2.7, 1.3], color: '#ff2f87', luz: true, fuerza: 1.45 }); t.tubo([[-7.5, 3.42, Z + .16], [-4.3, 3.42, Z + .16]], .035, { color: '#19c8ff', mat: 'luz', fuerza: 2.8, suave: false }); t.halo(-5.9, 4, Z + .14, 2.8, '#ff2f87', { esc: [1.4, .8], rot: [0, 0, 0], fuerza: .30 }); t.halo(-5.9, .04, Z + 1.7, 3.2, '#ff2f87', { piso: true, esc: [1.3, .7], fuerza: .32 });
    // pósters, aire acondicionado, bajada de agua, medidores
    [['cafeina', '#fff3dd', '#f0541e', 'LA CAFEÍNA ME DOMINA'], ['cabra', '#17171a', '#c4122c', 'DROP CABRA'], ['spooky', '#f2d8f4', '#ff2f87', 'SPOOKY'], ['mandala', '#e4dfd6', '#232228', 'MANDALA']].forEach(([a, f, ac, ti], i) => { const x = [6.2, 7.45, -7.7, -3.2][i]; t.pinta(1.05, 1.5, (c, w, h) => poster(c, w, h, { arte: a, fondo: f, acento: ac, titulo: ti, tinta: a === 'cabra' ? PAPEL : NEGRO }), { pos: [x, 1.45 + (i % 2) * .12, Z + .03 + .004 * i], rot: [0, 0, [.03, -.04, .02, -.03][i]], px: 200 }); });
    for (const [x, y] of [[4.4, 4.2], [-13, 4.3]]) { t.caja(1.3, .85, .6, { pos: [x, y - .4, Z + .3], color: '#d9d5cf', r: .06 }); t.cil(.31, .31, .05, { pos: [x - .22, y, Z + .6], rot: [Math.PI / 2, 0, 0], color: '#4a4752', seg: 18 }); for (let i = 0; i < 5; i++) t.caja(.58, .025, .03, { pos: [x - .22, y - .2 + i * .1, Z + .655], color: '#bdb8b2', r: .008, ao: 0 }); }
    t.tubo([[8.2, 5.4, Z + .2], [8.2, .5, Z + .2], [8.2, .3, Z + .5]], .075, { color: '#b7683f', suave: false, seg: 8 }); for (const y of [1.2, 2.8, 4.4]) t.cil(.1, .1, .08, { pos: [8.2, y, Z + .2], color: '#8c4c30', seg: 10 });
    // ── Costados: reja con lonas y puesto ──
    for (const s of [-1, 1]) {
      const x = s * (W + .45); t.caja(.5, .5, def.d + .6, { pos: [x, 0, 0], color: '#8f8a98', r: .06 }); for (let i = 0; i < 5; i++) t.cil(.055, .055, 2.5, { pos: [x, .4, -7.4 + i * 3.2], color: '#3b3844', mat: 'metal', seg: 8 }); for (const y of [1, 1.9, 2.8]) t.tubo([[x, y, -7.4], [x, y, 5.4]], .028, { color: '#4a4656', mat: 'metal', suave: false, seg: 6 }); for (let i = 0; i < 33; i++) t.tubo([[x, .5, -7.3 + i * .39], [x, 2.8, -7.3 + i * .39]], .010, { color: '#5b5768', mat: 'metal', suave: false, seg: 4, sinSombra: true });
      t.pinta(5.2, 1.5, (c, w, h) => { c.fillStyle = s < 0 ? NEGRO : NEON; c.fillRect(0, 0, w, h); logo(c, s < 0 ? NEON : NEGRO, w * .5, h * .42, w * .66); texto(c, 'WWW.INKCAP.COM.MX', w / 2, h * .85, h * .15, s < 0 ? PAPEL : NEGRO, { peso: 800, it: false }); for (const [a, b] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) { c.fillStyle = '#c9c9cf'; c.beginPath(); c.arc(a, b, 6, 0, 7); c.fill(); } }, { pos: [x - s * .05, 1.9, -2.4], rot: [0, -s * Math.PI / 2, 0], px: 90 });
    }
    // postes con luz y cables
    for (const [x, z] of [[-W - 1.3, -5.2], [W + 1.3, -5.2]]) { t.cil(.16, .11, 6.4, { pos: [x, 0, z], color: '#3a3744', seg: 12 }); const s = -Math.sign(x); t.tubo([[x, 6.2, z], [x + s * .6, 6.6, z], [x + s * 1.7, 6.55, z]], .06, { color: '#3a3744', seg: 7 }); t.caja(.7, .13, .3, { pos: [x + s * 1.9, 6.42, z], color: '#2d2a36', r: .05 }); t.caja(.56, .04, .22, { pos: [x + s * 1.9, 6.385, z], color: '#ffe2b0', mat: 'luz', fuerza: 3 }); t.halo(x + s * 1.9, 6.3, z, 1.7, '#ffcf8a', { fuerza: .7 }); t.halo(x + s * 2.2, .035, z, 4, '#ffb866', { piso: true, fuerza: .30 }); }
    guirnalda(t, [-W - 1.3, 5.9, -5.2], [W + 1.3, 5.9, -5.2], 17, 1.1); tenisColgados(t, 3.2, 4.95, -5.2);
    // puesto de esquites de fondo, plantas y triques fuera de la cancha
    planta(t, -13.9, .1, D + 1.5, 1.5, { semilla: 3 }); planta(t, 13.7, .1, D + 1.4, 1.35, { semilla: 6, hoja: '#2f7f63' }); cono(t, 12.2, D + 1.3); cono(t, -11.6, D + 1.5, .9); cajaInk(t, 15, -.02, 4.6, .95, .3); cajaInk(t, 15.2, .72, 4.55, .7, -.2); cajaInk(t, -15.3, -.02, 2.2, 1, .1);
    // edificios de atrás, en silueta con ventanas encendidas
    const e = azar(77); for (let i = 0; i < 9; i++) { const w = 4 + e() * 3, h = 7 + e() * 6, x = -25 + i * 6.2, z = Z - 5 - e() * 6; t.caja(w, h, 3, { pos: [x, 0, z], color: ['#6b3f66', '#7d4a62', '#57386b', '#8a5560'][i % 4], color2: '#c07a70', mat: 'mate', r: .08, sinSombra: true }); for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) if (e() < .62) t.caja(.62, .8, .05, { pos: [x - w / 2 + .9 + a * (w - 1.8) / 2, 5.4 + b * 1.55, z + 1.52], color: ['#ffd58a', '#ffb066', '#8fd8ff'][e() * 3 | 0], mat: 'luz', fuerza: 1.5, r: .02 }); }

    // ── Obstáculos (medidas de la sim) ──
    hacer(t, def, {
      dumpster: (o, i) => { const c = i ? '#2f7f63' : '#2f5fae', c2 = i ? '#3c9a79' : '#3d74cc'; t.caja(o.w, o.h * .74, o.d, { pos: [o.x, .1, o.z], color: c, r: .07 }); t.caja(o.w + .08, .1, o.d + .08, { pos: [o.x, o.h * .78, o.z], color: c2, r: .04 }); for (const s of [-1, 1]) { t.caja(o.w * .49, .12, o.d * 1.0, { pos: [o.x + s * o.w * .25, o.h * .85, o.z], rot: [-.05, 0, 0], color: '#22202a', r: .05 }); t.caja(.1, .5, .16, { pos: [o.x + s * (o.w / 2 + .03), .55, o.z], color: c2, r: .03 }); for (const k of [-1, 1]) t.cil(.1, .1, .1, { pos: [o.x + s * o.w * .4, 0, o.z + k * o.d * .36], color: '#1b1a20', seg: 10 }); } for (let k = 0; k < 5; k++) t.caja(.09, o.h * .6, .05, { pos: [o.x - o.w * .4 + k * o.w * .2, .16, o.z + o.d / 2 + .015], color: c2, r: .02 }); t.pinta(2.1, .8, (c, w, h) => { grafitiLogo(c, w * .5, h * .5, w * .8, i ? '#ffb000' : NEON, { chorrea: false, giro: -.06 }); sticker(c, 'redondo', w * .93, h * .72, 32, .3); }, { pos: [o.x, .68, o.z + o.d / 2 + .05], px: 130 }); },
      crate: (o) => { t.caja(o.w, o.h, o.d, { pos: [o.x, 0, o.z], color: '#1d1c22', r: .07 }); for (const s of [-1, 1]) for (const k of [-1, 1]) t.caja(.12, o.h + .02, .12, { pos: [o.x + s * (o.w / 2 - .05), 0, o.z + k * (o.d / 2 - .05)], color: NEON, r: .03 }); t.pinta(.9, .9, (c, w, h) => { c.fillStyle = NEON; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 10); c.fill(); logo(c, NEGRO, w / 2, h / 2, w * .84); }, { pos: [o.x, o.h + .012, o.z], piso: true, px: 160 }); t.pinta(.9, .7, (c, w, h) => { logo(c, NEON, w / 2, h * .4, w * .86); texto(c, 'FRÁGIL: ARTE', w / 2, h * .8, 13, PAPEL, { peso: 800, it: false }); }, { pos: [o.x, .6, o.z + o.d / 2 + .012], px: 160 }); },
      'crate-low': (o) => { cajaInk(t, o.x, 0, o.z, .9, .08); },
      'crate-stack': (o) => { t.caja(o.w, .14, o.d, { pos: [o.x, 0, o.z], color: '#b98a55', mat: 'mate', r: .03 }); cajaInk(t, o.x, .14, o.z - .62, .96, 0); cajaInk(t, o.x, .14, o.z + .55, .96, .06, '#d3a86f'); cajaInk(t, o.x, .89, o.z - .1, .6, .5, '#e0b884'); },
    });
    // ── Huecos: marco, conos y cinta ──
    for (const v of def.voids) {
      const a = v.w / 2, b = v.d / 2, zan = v.kind === 'zanja', col = zan ? '#ffc61a' : '#8f8a98', g = zan ? .11 : .15; for (const s of [-1, 1]) { t.caja(v.w + g * 2, .07, g, { pos: [v.x, 0, v.z + s * (b + g / 2)], color: col, r: .02, mat: zan ? 'vinil' : 'metal' }); t.caja(g, .07, v.d, { pos: [v.x + s * (a + g / 2), 0, v.z], color: col, r: .02, mat: zan ? 'vinil' : 'metal' }); }
      if (zan) { for (let i = 0; i < 9; i++) t.caja(.2, .012, g * .98, { pos: [v.x - a + .2 + i * .375, .068, v.z + (b + g / 2)], color: '#26232e', r: .003, ao: 0 }); t.tubo([[v.x - a, -1, v.z - .1], [v.x + a, -1.05, v.z - .1]], .13, { color: '#d9603b', suave: false }); t.tubo([[v.x - a, -.75, v.z + .22], [v.x + a, -.7, v.z + .22]], .07, { color: '#4f8fd0', suave: false }); }
      else { t.caja(v.w * .92, .06, .5, { pos: [v.x + .75, .05, v.z - b - .35], rot: [0, .5, 0], color: '#77727f', mat: 'metal', r: .02 }); for (let i = 0; i < 4; i++) t.tubo([[v.x - a + .02, -.4 - i * .5, v.z - .3], [v.x - a + .16, -.4 - i * .5, v.z - .3], [v.x - a + .16, -.4 - i * .5, v.z + .3], [v.x - a + .02, -.4 - i * .5, v.z + .3]], .025, { color: '#c9c4cf', mat: 'metal', suave: false, seg: 5 }); t.halo(v.x, -1.4, v.z, .9, '#7cffcb', { piso: true, fuerza: .28 }); }
    }
    // ── Lo que se mueve ──
    const gato = t.grupo('gato', (g) => { g.bola(.2, { pos: [0, .22, 0], esc: [.8, .9, 1.25], color: '#2a2733' }); g.bola(.15, { pos: [0, .46, .2], color: '#2a2733' }); for (const s of [-1, 1]) { g.cil(.05, .005, .11, { pos: [s * .08, .56, .2], color: '#2a2733', seg: 8, r: .004 }); g.bola(.022, { pos: [s * .055, .48, .335], color: NEON, mat: 'luz', fuerza: 2 }); } }, { pos: [-1.9, 5.76, Z] }), cola = t.grupo('cola', (g) => g.tubo([[0, 0, 0], [0, -.16, -.1], [.04, -.36, 0], [0, -.46, .14]], .032, { color: '#2a2733' }), { pos: [-1.9, 5.9, Z + .26] });
    const vapor = { n: 0 };
    return { update(dt, tt, S) { const m = this._m ??= arguments; void m; gato.rotation.y = Math.sin(tt * .5) * .5; cola.rotation.z = Math.sin(tt * 1.7) * .35; vapor.n -= dt; if (vapor.n <= 0 && this.fx) { vapor.n = .22; const v = def.voids[r() * 2 | 0]; this.fx.part.pon({ tipo: 0, x: v.x + (r() - .5) * .6, y: -.2, z: v.z + (r() - .5) * .6, vy: 1.1, s0: .5, s1: 1.5, vida: 1.5, color: '#e9dcff', al: .16, entra: 1, rot: r() * 6, vr: .4 }); } void S; } };
  },
};
