// LA AZOTEA · Mediodía en la colonia: dos casas, un tablón entre ellas y toda la ciudad abajo.
import { pisoArena, azar } from '../render/taller.js';
import { openPack } from '../render/modelos.js';
import { guirnalda, logo, logoTinta, texto, grafitiLogo, sticker, hacer, planta, PACK_GORRA, TIT, NEON, NEGRO, PAPEL, ROJO } from './comun.js';
import { brillo, curva, papelPicado, playerasJuntas } from './piezas.js';
import cab from '../../recursos/modelos/arena_azotea.json';
import bin from '../../recursos/modelos/arena_azotea.bin';
import cabT from '../../recursos/modelos/arena_popup.json';
import binT from '../../recursos/modelos/arena_popup.bin';

const P = openPack(cab, bin), TIENDA = openPack(cabT, binT);
const TERRA = '#c9694a', TEJA = '#e58a5c', TURQ = '#23aaa4', AGUA = '#8adfd4', AMAR = '#ffc42e', CREMA = '#fbeed3', ROSA = '#ff5c8d', CEMENTO = '#c9c3b8', CIELO = '#a9e0f7';
const G = .9, ZF = -8.3, FONDO = -7.6; // medio ancho del hueco, orilla de atrás y nivel de la calle

export default {
  id: 'azotea', nombre: 'La Azotea', lema: 'Cuidado con el hueco. Y con la ropa.',
  luz: {
    fondo: ['#4fb8ee', '#8bd4f6', '#c9ecfb'], niebla: { color: CIELO, cerca: 40, lejos: 74 },
    sol: { color: '#fff0cc', int: 3.1, pos: [-7, 16, 8] }, cielo: { arriba: '#a8dcff', abajo: '#e2b48c', int: .95 }, ambiente: .78,
    contorno: { color: '#fff3d6', k: 1.05 }, tono: { bloom: .42, sat: 1.12, contraste: .20, vineta: .26, sombra: '#2a5aa8' },
  },
  construir(t, def, q, { ambiente } = {}) {
    const hora = ambiente?.id, noche = hora === 'noche';
    const W = def.w / 2, D = def.d / 2, r = azar(29);
    // ── Dos azoteas impermeabilizadas ──
    const aux = { raiz: t.raiz, desecha: t.desecha, _mete() { } }, largo = def.voids.map((v) => { const a = Math.abs(v.z) - v.d / 2; return { ...v, z: Math.sign(v.z) * (a + 8.34) / 2, d: 8.34 - a }; }); // el hueco sigue hasta la orilla
    pisoArena(aux, { ...def, voids: largo }, q, {
      margen: .35, base: '#a8786a', reflejo: .55, sombras: .55, rough: .8, muros: false,
      color(c) {
        const z = azar(6), losa = (x0, base, claro, oscuro) => {
          c.save(); c.beginPath(); c.rect(x0, -9, 14, 18); c.clip(); c.fillStyle = base; c.fillRect(x0, -9, 14, 18);
          for (let i = 0; i < 46; i++) { const a = z() < .5, L = 2.6 + z() * 3.6, x = x0 + z() * 14, y = -9 + z() * 18; c.globalAlpha = .035 + z() * .045; c.fillStyle = z() < .5 ? claro : oscuro; c.beginPath(); c.roundRect(x - (a ? L : .8) / 2, y - (a ? .8 : L) / 2, a ? L : .8, a ? .8 : L, .10); c.fill(); } // pasadas de rodillo
          for (let i = 0; i < 5200; i++) { c.globalAlpha = .08 + z() * .10; c.fillStyle = z() < .5 ? claro : oscuro; const s = .02 + z() * .045; c.fillRect(x0 + z() * 14, -9 + z() * 18, s, s); } // gravilla fina
          c.fillStyle = oscuro; for (let i = 0; i < 6; i++) { const y = -7.9 + i * 3.0; c.globalAlpha = .20; c.fillRect(x0, y, 14, .045); c.globalAlpha = .07; c.fillRect(x0, y + .045, 14, .16); for (let k = 0; k < 3; k++) { const x = x0 + ((i * 2.7 + k * 5.1) % 14); c.globalAlpha = .16; c.fillRect(x, y, .04, 3.0); c.globalAlpha = .06; c.fillRect(x + .04, y, .14, 3.0); } } // traslapes del rollo
          c.globalAlpha = 1; c.restore();
        };
        losa(-14, '#a8786a', '#d0a490', '#774b40'); losa(0, '#6b9a98', '#a2c8c2', '#416d73');
        // INK | CAP: el logo partido por el hueco
        const l = logoTinta('#fff6e2', 1600); if (l) { const an = 17.6, h = an * l.height / l.width; c.globalAlpha = .17; c.drawImage(l, 0, 0, l.width / 2, l.height, -an / 2 - 1.55, -h / 2 + .1, an / 2, h); c.drawImage(l, l.width / 2, 0, l.width / 2, l.height, 1.55, -h / 2 + .1, an / 2, h); c.globalAlpha = 1; }
        // parches y charco
        for (const [x, y, w, h, a, k] of [[-11.2, 3.4, 1.7, 1.1, .06, '#8d4a3a'], [-3.1, -5.2, 1.5, 1.2, -.05, '#f0b493'], [10.9, -2.3, 1.6, 1.2, .07, '#2f6d74'], [3.6, 6.6, 2, .9, -.03, '#b7e6dc']]) { c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = .22; c.fillStyle = k; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, .08); c.fill(); c.restore(); }
        for (const [x, y, k, osc] of [[-8.9, 2.6, .85, 'rgba(110,58,52,.20)'], [9.4, -2.9, .75, 'rgba(36,88,102,.20)']]) { for (const e of [1.22, 1.15, 1.08]) charco(c, x, y, k * e, osc); const g = c.createLinearGradient(0, y - k, 0, y + k); g.addColorStop(0, '#c4e6f2'); g.addColorStop(.45, '#93c7dc'); g.addColorStop(1, '#7ba9bd'); charco(c, x, y, k, g); }
        // avioncito de gis
        c.save(); c.translate(9.6, 3.9); c.rotate(-.10); c.globalAlpha = .55; c.strokeStyle = '#fffaf0'; c.fillStyle = '#fffaf0'; c.lineWidth = .05; c.textAlign = 'center'; c.textBaseline = 'middle'; const caja = (x, y, n) => { c.strokeRect(x - .36, y - .33, .72, .66); c.save(); c.translate(x, y); c.scale(.01, .01); c.font = `800 44px ${TIT}`; c.fillText(n, 0, 3); c.restore(); }; let n = 1; for (const [y, dos] of [[2.6, 0], [1.94, 0], [1.28, 1], [.62, 0], [-.04, 1]]) if (dos) { caja(-.37, y, n++); caja(.37, y, n++); } else caja(0, y, n++); c.beginPath(); c.arc(0, -.37, .74, Math.PI, 0); c.stroke(); c.restore();
      },
      rugoso(c) { c.fillStyle = '#cfcfcf'; c.fillRect(-15, -10, 30, 20); charco(c, -8.9, 2.6, .85, '#101010'); charco(c, 9.4, -2.9, .75, '#101010'); },
    });
    // ── Volumen de las dos casas ──
    const casa = (s, muro, claro) => {
      const x = s * (G + 13.6 / 2 + .02); t.caja(13.6, 12, 17.9, { pos: [x, -12.03, -.35], color: muro, color2: claro, mat: 'mate', r: .02, ao: 0 });
      t.caja(13.6, .1, 1.2, { pos: [x, -.102, ZF - .55], color: s < 0 ? '#a8786a' : '#6b9a98', mat: 'mate', r: .01, ao: 0 });
      // pretiles: atrás, costado y frente bajito
      t.caja(13.5, .78, .26, { pos: [x, 0, ZF - 1.0], color: claro, mat: 'mate', r: .04 }); t.caja(13.6, .09, .40, { pos: [x, .76, ZF - 1.0], color: s < 0 ? '#a94f36' : '#e9f6ee', r: .03 });
      t.caja(.30, .98, 18.0, { pos: [s * (W + .40), 0, -.35], color: claro, mat: 'mate', r: .04 }); t.caja(.46, .10, 18.1, { pos: [s * (W + .40), .96, -.35], color: s < 0 ? '#a94f36' : '#e9f6ee', r: .03 });
      t.caja(13.5, .24, .30, { pos: [x, 0, D + .48], color: claro, mat: 'mate', r: .03 }); t.caja(13.6, .07, .42, { pos: [x, .24, D + .48], color: s < 0 ? '#95432d' : '#1f7f84', r: .025 });
      // tabiques aparentes, castillos con varilla y su botella
      const e = t.dibujo(3.2, .9, (c, w, h) => { c.fillStyle = '#b35b40'; c.fillRect(0, 0, w, h); const z = azar(s + 9); for (let y = 0, k = 0; y < h; y += 11, k++) for (let i = -1; i < 14; i++) { c.fillStyle = ['#c9694a', '#b95a3e', '#d47a57'][z() * 3 | 0]; c.fillRect(i * 26 + (k % 2) * 13 + 1, y + 1, 24, 9); } }, { px: 60 });
      for (const zz of [-4.6, 3.4]) t.estampa(e, { pos: [s * (W + .245), .48, zz], rot: [0, -s * Math.PI / 2, 0], rough: .95 });
      for (const zz of [-7.6, -2.2, 1.2, 6.6]) { t.caja(.40, 1.12, .40, { pos: [s * (W + .40), 0, zz], color: CEMENTO, mat: 'mate', r: .03 }); for (const [a, b] of [[-.1, -.1], [.1, -.1], [.1, .1], [-.1, .1]]) { const al = 1.5 + r() * .5; t.tubo([[s * (W + .40) + a, 1.0, zz + b], [s * (W + .40) + a + (r() - .5) * .08, al, zz + b + (r() - .5) * .08]], .016, { color: '#8a4a34', mat: 'mate', seg: 5, suave: false }); } if (zz > -3 && zz < 6) t.torno([[0, 0], [.035, 0], [.04, .10], [.085, .20], [.085, .42], [.075, .44], [0, .44]], { pos: [s * (W + .50), 1.72, zz - .1], color: s < 0 ? '#3fae6a' : '#ff7a2f', mat: 'brillo', seg: 12 }); }
    };
    casa(-1, '#a5503a', '#f0a070'); casa(1, '#1d7f86', '#7fd3c8');
    barranco(t, def, r); ciudad(t, r, hora);
    // ── Orillas del hueco, tablón y barandales ──
    for (const s of [-1, 1]) for (const k of [-1, 1]) for (let i = 0; i < 13; i++) t.caja(.17, .085, .505, { pos: [s * (G + .085), 0, k * (1.76 + i * .505)], color: i & 1 ? '#2a2730' : AMAR, r: .02 });
    for (let i = 0; i < 6; i++) t.caja(2.62 + (i % 3) * .12, .05, .47, { pos: [(i % 2) * .08 - .04, -.022, -1.25 + i * .5], rot: [0, (r() - .5) * .02, 0], color: ['#c98f52', '#b87d43', '#d7a066'][i % 3], mat: 'mate', r: .012 }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) t.cil(.026, .026, .012, { pos: [s * 1.12, .026, -1.25 + i * .5], color: '#6b5a50', mat: 'metal', seg: 8, r: .002 });
    for (const s of [-1, 1]) t.caja(.14, .16, 3.1, { pos: [s * .62, -.19, 0], color: '#8d5c30', mat: 'mate', r: .02 });
    { const z = ZF + .02; for (const s of [-1, 1]) { t.cil(.045, .045, 1.15, { pos: [s * 1.02, 0, z], color: AMAR, seg: 10 }); t.cil(.10, .10, .04, { pos: [s * 1.02, 0, z], color: '#2a2730', seg: 12 }); } for (const y of [.34, 1.1]) t.tubo([[-1.02, y, z], [1.02, y, z]], .04, { color: AMAR, suave: false, seg: 8 }); t.caja(1.36, .56, .05, { pos: [0, .46, z + .05], color: AMAR, r: .02 }); t.pinta(1.28, .48, (c, w, h) => { c.fillStyle = AMAR; c.fillRect(0, 0, w, h); c.strokeStyle = NEGRO; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6); texto(c, '¡AGUAS!', w / 2, h / 2 + 2, 40, NEGRO, { max: w * .86 }); }, { pos: [0, .74, z + .078], px: 170 }); t.caja(2.3, .16, .16, { pos: [0, -.02, D + .42], color: AMAR, r: .03 }); for (let i = 0; i < 4; i++) t.caja(.28, .165, .165, { pos: [-.84 + i * .56, -.02, D + .42], color: '#2a2730', r: .03, ao: 0 }); }

    // ── Espectacular ──
    espectacular(t, -8.35, ZF - .42);
    // ── Tendedero con playeras de verdad ──
    const tz = ZF - .30, ty = 2.44; for (const x of [1.45, 7.25]) { t.cil(.055, .045, ty + .1, { pos: [x, 0, tz], color: '#f3ede0', seg: 10 }); t.tubo([[x, ty, tz - .34], [x, ty, tz + .34]], .032, { color: '#f3ede0', seg: 6, suave: false }); t.cil(.20, .16, .16, { pos: [x, 0, tz], color: CEMENTO, mat: 'mate', seg: 14 }); }
    const cu = (x) => ty - Math.sin((x - 1.45) / 5.8 * Math.PI) * .13; t.tubo([1.45, 2.6, 3.8, 5, 6.2, 7.25].map((x) => [x, cu(x), tz + .06]), .014, { color: '#f7f2e6', seg: 5, sinSombra: true }); t.tubo([[1.45, ty, tz - .30], [4.35, ty - .13, tz - .30], [7.25, ty, tz - .30]], .012, { color: '#f7f2e6', seg: 5, sinSombra: true });
    const ropa = [['cabra', 0], ['cafeina', 0], ['spooky', 1], ['registro', 0], ['mandala', 1]].map(([id, lado], i) => ({ id, lado, pos: [2.06 + i * 1.145, cu(2.06 + i * 1.145) + .035, tz + .06], esc: 1.10 })); const tela = playerasJuntas(t, TIENDA, ropa, { q, viento: .15 });
    for (const [i, g] of ropa.entries()) for (const s of [-1, 1]) t.caja(.045, .15, .05, { pos: [g.pos[0] + s * .20, g.pos[1] - .07, tz + .06], color: [ROSA, AMAR, TURQ, NEON, TEJA][(i + (s > 0 ? 2 : 0)) % 5], r: .012, sinSombra: true });
    // ── Cuarto de servicio ──
    cuarto(t, 10.35, ZF - .15, r);
    // ── Triques junto al pretil ──
    planta(t, -12.55, 0, ZF - .35, 1.35, { semilla: 4, maceta: TURQ }); planta(t, -4.35, 0, ZF - .4, 1.15, { semilla: 9, maceta: ROSA, hoja: '#2f8a5a' }); t.modelo(P, 'nopal', { pos: [-3.45, .30, ZF - .42], esc: .95 }); t.cil(.24, .31, .36, { pos: [-3.45, 0, ZF - .42], color: TERRA, seg: 18, r: .03 });
    huacal(t, -2.15, 0, ZF - .42, .2); huacal(t, -2.05, .42, ZF - .45, -.12);
    const gato = t.grupo('gato', (g) => g.modelo(P, 'gato', { esc: 1.32 }), { pos: [-2.05, .84, ZF - .40], rot: [0, .25, 0] });
    t.cil(.24, .29, .40, { pos: [7.62, 0, ZF - .10], color: '#2f8fe0', seg: 18, r: .03 }); t.cil(.26, .26, .02, { pos: [7.62, .33, ZF - .10], color: '#dff4ff', mat: 'brillo', seg: 16 });
    // antenas del lado izquierdo
    antena(t, -13.05, .98, ZF - .55, 2.0, .4); antena(t, 13.35, .98, -6.4, 1.9, -.5); plato(t, 13.42, 1.05, -4.7, .62, -.9);
    // ── Papel picado ──
    const pp = papelPicado(t, [{ a: [-4.75, 3.05, ZF - .1], b: [1.45, 2.62, ZF - .1], cae: .42, n: 12, s: .46 }, { a: [W + .4, 1.9, -7.4], b: [W + .4, 1.9, -2.3], cae: .35, n: 10, s: .42 }, { a: [-W - .4, 1.9, -2.3], b: [-W - .4, 1.9, -7.4], cae: .35, n: 10, s: .42 }, { a: [-13.3, .02, D + .82], b: [-1.05, .02, D + .82], cae: .12, n: 20, s: .46 }, { a: [1.05, .02, D + .82], b: [13.3, .02, D + .82], cae: .12, n: 20, s: .46 }]);

    // ── Obstáculos ──
    hacer(t, def, {
      tinaco: (o) => tinaco(t, o.x, 0, o.z, o.w / 2, o.h, o.x < 0 ? { color: '#26262b', tinta: NEON } : { color: '#f1dfb8', tinta: ROJO }),
      planter: (o) => {
        t.caja(o.w, .50, o.d, { pos: [o.x, .03, o.z], color: o.x < 0 ? TURQ : TERRA, r: .05 }); t.caja(o.w + .08, .10, o.d + .08, { pos: [o.x, .48, o.z], color: o.x < 0 ? AGUA : TEJA, r: .035 }); t.caja(o.w - .10, .03, o.d - .10, { pos: [o.x, .565, o.z], color: '#4a3226', mat: 'mate', r: .01, ao: 0 }); for (const s of [-1, 1]) t.caja(.16, .05, o.d - .06, { pos: [o.x + s * .95, 0, o.z], color: '#5b4a44', r: .01 });
        t.pinta(2.3, .34, (c, w, h) => { const a = o.x < 0 ? '#0e6f6e' : '#8d3f28', b = o.x < 0 ? AMAR : CREMA; for (let i = 0; i < 9; i++) { const x = (i + .5) * w / 9; c.fillStyle = i & 1 ? a : b; c.beginPath(); c.moveTo(x - 12, h / 2); c.lineTo(x, 3); c.lineTo(x + 12, h / 2); c.lineTo(x, h - 3); c.fill(); c.fillStyle = i & 1 ? b : a; c.beginPath(); c.arc(x, h / 2, 4.4, 0, 7); c.fill(); } }, { pos: [o.x, .27, o.z + o.d / 2 + .006], px: 100 });
        if (o.x < 0) { t.modelo(P, 'nopal', { pos: [o.x - .78, .56, o.z], esc: .74 }); t.modelo(P, 'nopal', { pos: [o.x + .72, .57, o.z], rot: [0, 2.9, 0], esc: .66 }); flores(t, o.x, .58, o.z, .55, ROSA, r); } else { t.modelo(P, 'maguey', { pos: [o.x, .54, o.z], esc: .82 }); flores(t, o.x - .88, .58, o.z, .30, AMAR, r); flores(t, o.x + .88, .58, o.z, .30, ROSA, r); }
      },
      gas: (o) => gas(t, o),
    });

    // ── De noche se prende la azotea: focos de colores en los costados, faroles del anuncio y la ventana del cuarto ──
    if (noche) {
      for (const s of [-1, 1]) { for (const z of [-2.2, 6.6]) t.cil(.045, .04, 1.5, { pos: [s * (W + .40), 1.0, z], color: '#2a2730', seg: 8 }); guirnalda(t, [s * (W + .40), 2.5, -7.6], [s * (W + .40), 2.45, -2.2], 9, .4); guirnalda(t, [s * (W + .40), 2.45, -2.2], [s * (W + .40), 2.45, 6.6], 13, .6); for (const z of [-4.6, 2.2]) t.halo(s * (W - .7), .04, z, 3.4, '#ffbf7a', { piso: true, fuerza: .20 }); }
      for (const x of [-10.9, -8.35, -5.8]) { t.tubo([[x, .42, ZF - .3], [x, .30, ZF + .28]], .025, { color: '#22333f', seg: 5, suave: false }); t.caja(.42, .08, .16, { pos: [x, .24, ZF + .30], color: '#fff1c4', mat: 'luz', fuerza: 2.2, r: .02 }); t.halo(x, 1.0, ZF - .10, 1.7, '#ffe2a0', { rot: [0, 0, 0], esc: [1, .9], fuerza: .40 }); t.halo(x, .04, ZF + .9, 1.8, '#ffe2a0', { piso: true, fuerza: .20 }); }
      t.caja(1.10, .80, .02, { pos: [10.90, 1.13, ZF - .085], color: '#ffcf7a', mat: 'luz', fuerza: 1.3, r: .01 }); t.halo(10.9, 1.5, ZF + .15, 1.7, '#ffbf6a', { rot: [0, 0, 0], fuerza: .42 }); t.halo(10.9, .04, ZF + 1.2, 2.2, '#ffbf6a', { piso: true, fuerza: .32 });
    }

    // ── Lo que se mueve ──
    const carros = [[-1, [['coche', '#ffb52e', 0], ['micro', '#3fae6a', 3.1], ['coche', '#ff5c8d', 5.9]]], [1, [['coche', '#e0453a', .6], ['coche', '#f6f4ee', 2.4], ['coche', '#2f8fe0', 6.4]]]], L = 7;
    const trafico = carros.map(([s, l]) => t.grupo(`trafico${s}`, (g) => { for (let k = 0; k < 5; k++) for (const [n, col, z] of l) g.modelo(P, n, { pos: [s * .235, 0, -29 + k * L + z], rot: [0, s < 0 ? 0 : Math.PI, 0], esc: .34, color: col, sinSombra: true }); }, { pos: [0, FONDO + .02, 0] }));
    const nubes = [t.grupo('nubes', (g) => { for (const [n, x, y, z, e] of [['c', -16.5, -2.6, -14.6, 1.25], ['a', -2.6, -3.0, -13.6, 1.05], ['c', 17.4, -2.9, -14.2, 1.15], ['b', 7.4, -3.4, -15.0, 1.3]]) g.modelo(P, `nube/${n}`, { pos: [x, y, z], esc: e, mat: 'mate', sinSombra: true }); }), t.grupo('nubes2', (g) => { for (const [n, x, y, z, e] of [['a', -24, -4.8, -10, 1.3], ['b', 24, -5, -8.6, 1.4], ['c', 4, -5.6, -20, 1.9], ['c', -13, -6, -21, 2]]) g.modelo(P, `nube/${n}`, { pos: [x, y, z], esc: e, mat: 'mate', sinSombra: true }); })];
    const pal = [[-6.1, 2.95, ZF - .35, .3], [-10.9, 2.95, ZF - .35, -.5], [9.15, 2.56, ZF + .02, -.3]].map(([x, y, z, g], i) => { const p = t.grupo(`paloma${i}`, (h) => h.modelo(P, 'paloma', { esc: 1.18, color: ['#ffffff', '#ffe9dc', '#dfe9ff'][i], sinSombra: true }), { pos: [x, y, z], rot: [0, g, 0] }); return { p, y, g, sus: 0, f: i * 2.1 }; });
    let pluma = 0;
    return {
      update(dt, tt) {
        tela.tiempo.value = pp.tiempo.value = tt; trafico[0].position.z = tt * 1.25 % L; trafico[1].position.z = -(tt * 1.0 % L); nubes[0].position.x = Math.sin(tt * .045) * 2.2; nubes[1].position.x = Math.sin(tt * .032 + 2) * 2.8; nubes[0].position.y = Math.sin(tt * .22) * .12;
        gato.scale.set(1, 1 + Math.sin(tt * 1.9) * .022, 1);
        for (const b of pal) { b.sus = Math.max(0, b.sus - dt); const k = b.sus > 0 ? Math.sin((1.2 - b.sus) / 1.2 * Math.PI) : 0, pico = Math.max(0, Math.sin(tt * .7 + b.f) - .72) * 3.4; b.p.position.y = b.y + k * 1.1 + (k ? Math.abs(Math.sin(tt * 30)) * .06 : 0); b.p.rotation.x = k ? -.35 * k : pico * (.55 + .35 * Math.sin(tt * 11)); b.p.rotation.y = b.g + Math.sin(tt * .5 + b.f) * .6 + k * 3; }
        pluma -= dt; if (pluma <= 0 && this.fx) { pluma = 1.6 + r() * 2; this.fx.part.pon({ tipo: 0, x: -12 + r() * 24, y: 2.2 + r(), z: -8.6, vx: .5 + r() * .5, vy: -.18, s0: .06, s1: .05, vida: 3.4, color: [ROSA, AMAR, TURQ][r() * 3 | 0], al: .9, entra: .2, rot: r() * 6, vr: 2 }); }
      },
      evento(e) { if (/^(ko|fall|bossKo)$/.test(e.e)) for (const b of pal) if (!b.sus) b.sus = 1.2; },
    };
  },
};

function charco(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 70; i++) { const a = i / 70 * 6.283, d = s * (1 + .22 * Math.sin(a * 3 + x) + .12 * Math.sin(a * 5 + y)); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d * 1.35, y + Math.sin(a) * d * .75); } c.fill(); }
function flores(t, x, y, z, ancho, col, r) { for (let i = 0; i < 7; i++) { const a = x + (r() - .5) * ancho * 2, b = z + (r() - .5) * .30, h = .10 + r() * .14; t.bola(.09 + r() * .04, { pos: [a, y + h * .5, b], esc: [1.1, .9, 1], color: ['#3f9a57', '#57b765'][i & 1], seg: 8, ao: 0 }); t.bola(.055, { pos: [a + .02, y + h + .05, b + .03], esc: [1, .75, 1], color: i % 3 ? col : '#fff4e0', seg: 8, ao: 0 }); } }
function huacal(t, x, y, z, g) { const c = Math.cos(g), s = Math.sin(g), en = (a, b) => [x + a * c + b * s, z - a * s + b * c]; for (let k = 0; k < 3; k++) for (const b of [-.24, .24]) { const [X, Z] = en(0, b); t.caja(.74, .10, .025, { pos: [X, y + .02 + k * .135, Z], rot: [0, g, 0], color: ['#d9a86a', '#cf9a58'][k & 1], mat: 'mate', r: .006 }); } for (const a of [-.35, .35]) { const [X, Z] = en(a, 0); t.caja(.03, .40, .48, { pos: [X, y, Z], rot: [0, g, 0], color: '#c28d4f', mat: 'mate', r: .006 }); } const [X, Z] = en(0, 0); t.caja(.72, .02, .46, { pos: [X, y + .395, Z], rot: [0, g, 0], color: '#d9a86a', mat: 'mate', r: .006 }); }
function antena(t, x, y, z, h, giro) { const c = Math.cos(giro), s = Math.sin(giro), m = { color: '#dfe3ea', mat: 'metal', seg: 5, suave: false }; t.tubo([[x, y, z], [x, y + h, z]], .03, m); t.tubo([[x - c * .75, y + h, z + s * .75], [x + c * .75, y + h, z - s * .75]], .02, m); for (let i = 0; i < 7; i++) { const a = -.7 + i * .235, l = .16 + i * .055; t.tubo([[x + a * c - s * l, y + h, z - a * s - c * l], [x + a * c + s * l, y + h, z - a * s + c * l]], .014, m); } }
function plato(t, x, y, z, R, giro) { t.tubo([[x, y - .1, z], [x, y + .36, z]], .04, { color: '#b9bec8', mat: 'metal', seg: 6 }); t.torno([[0, 0], [R * .35, .02], [R * .7, .09], [R, .20], [R * .97, .22], [R * .68, .12], [0, .03]], { pos: [x, y + .52, z], rot: [1.0, giro, 0], color: '#f2f0ea', seg: 24 }); const s = Math.sin(giro), c = Math.cos(giro); t.tubo([[x + s * .1, y + .42, z + c * .1], [x + s * .62, y + .92, z + c * .62]], .018, { color: '#8f95a3', mat: 'metal', seg: 5, suave: false }); t.bola(.07, { pos: [x + s * .62, y + .94, z + c * .62], color: ROJO, seg: 10 }); }

/** Tinaco acanalado con su etiqueta. R: radio, H: alto total. */
function tinaco(t, x, y, z, R, H, { color, tinta, base = true }) {
  const b = base ? .20 : 0; if (base) { t.caja(R * 2, .16, R * 2, { pos: [x, y, z], color: CEMENTO, mat: 'mate', r: .04 }); t.caja(R * 1.8, .06, R * 1.8, { pos: [x, y + .15, z], color: '#a8a196', mat: 'mate', r: .02 }); }
  const h = H - b, p = [[0, 0], [R * .90, 0], [R * .95, h * .04]]; for (let i = 0; i < 3; i++) { const a = h * (.08 + i * .075); p.push([R * .95, a], [R * .90, a + h * .018], [R * .90, a + h * .036], [R * .95, a + h * .054]); } p.push([R * .95, h * .68]); for (let i = 0; i < 1; i++) { const a = h * .69; p.push([R * .90, a + h * .018], [R * .90, a + h * .036], [R * .95, a + h * .054]); } for (let i = 0; i <= 6; i++) { const a = i / 6 * 1.18; p.push([R * (.32 + .62 * Math.cos(a)), h * (.76 + .17 * Math.sin(a))]); } p.push([R * .38, h * .925], [0, h * .93]);
  t.torno(p, { pos: [x, y + b, z], color, seg: 36, rough: .42 }); t.cil(R * .36, R * .34, h * .07, { pos: [x, y + b + h * .92, z], color, seg: 24, r: .02, rough: .35 }); t.caja(R * .16, h * .03, R * .5, { pos: [x, y + b + h * .985, z], color, r: .01 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .2; t.caja(.05, h * .10, R * .36, { pos: [x + Math.sin(a) * R * .72, y + b + h * .815, z + Math.cos(a) * R * .72], rot: [.62, a, 0], color, r: .015, rough: .45 }); }
  const e = t.dibujo(1.5, .62, (c, w, h2) => { logo(c, tinta, w / 2, h2 * .40, w * .94); texto(c, 'TINTA POTABLE · 1100 L', w / 2, h2 * .88, 13, tinta, { peso: 800, it: false, max: w * .8 }); }, { px: 120 }); curva(t, e, { pos: [x, y + b + h * .49, z], R: R * .957, w: R * 1.9, giro: .12 });
  t.tubo([[x + R * .8, y + b + .1, z + R * .55], [x + R * .98, y + b + .08, z + R * .72], [x + R * .98, y + .05, z + R * .86]], .035, { color: '#c77b45', mat: 'metal', seg: 7, suave: false }); t.bola(.055, { pos: [x + R * .98, y + b + .08, z + R * .72], color: '#c0392b', seg: 10 });
}

/** Tanque estacionario: 1.1 × 1.1 × 1.0 */
function gas(t, o) {
  const { x, z } = o; for (const s of [-1, 1]) { t.caja(.12, .30, .62, { pos: [x + s * .30, .02, z], color: '#5a5f6a', r: .03 }); t.caja(.20, .05, .80, { pos: [x + s * .30, 0, z], color: '#4a4f5a', r: .015 }); }
  const R = .42, L = .55; t.torno([[0, -L], [R * .5, -L + .02], [R * .85, -L + .09], [R, -L + .20], [R, L - .20], [R * .85, L - .09], [R * .5, L - .02], [0, L]], { pos: [x, .60, z], rot: [0, 0, Math.PI / 2], color: '#fbf8f0', seg: 28, rough: .3 }); for (const s of [-1, 1]) t.torno([[R + .004, -.04], [R + .018, -.03], [R + .018, .03], [R + .004, .04]], { pos: [x + s * .30, .60, z], rot: [0, 0, Math.PI / 2], color: ROJO, seg: 28 });
  t.cil(.14, .14, .10, { pos: [x, .99, z], color: '#d7dbe2', mat: 'metal', seg: 16 }); t.cil(.05, .05, .08, { pos: [x + .03, 1.07, z], color: ROJO, seg: 10 }); t.tubo([[x + .1, 1.04, z], [x + .30, 1.08, z - .1], [x + .50, .8, z - .3], [x + .52, .05, z - .42]], .022, { color: '#c77b45', mat: 'metal', seg: 6 });
  const e = t.dibujo(.62, .40, (c, w, h) => { texto(c, 'GAS', w / 2, h * .40, 30, ROJO); texto(c, 'NO FUMAR, NI ECHANDO RELAJO', w / 2, h * .84, 6.4, NEGRO, { peso: 800, it: false, max: w * .94 }); }, { px: 190 });
  if (e) { const P2 = [], N = [], I = [], U = []; for (let i = 0; i <= 6; i++) { const k = i / 6, a = .95 - k * 1.08, c = Math.cos(a), s = Math.sin(a), rr = R + .006, v = e.v0 + (e.v1 - e.v0) * k; P2.push(-.25, s * rr, c * rr, .25, s * rr, c * rr); N.push(0, s, c, 0, s, c); U.push(e.u0, v, e.u1, v); if (i) { const b = i * 2; I.push(b - 2, b, b + 1, b - 2, b + 1, b - 1); } } t._mete({ P: P2, N, I }, { pos: [x, .60, z], mat: 'estampa', ao: 0, rough: .5 }, U); }
}

/** Espectacular con gorra gigante que se sale del anuncio. */
function espectacular(t, x, z) {
  const an = 6.9, al = 2.2, y0 = .66, st = { color: '#3c5a72', mat: 'metal', seg: 6, suave: false }; for (const s of [-.92, -.32, .32, .92]) { t.tubo([[x + s * an / 2, 0, z - .12], [x + s * an / 2, y0 + al, z - .12]], .06, st); t.tubo([[x + s * an / 2, y0 + al * .8, z - .15], [x + s * an / 2, 0, z - .95]], .04, st); } for (let i = 0; i < 3; i++) { const a = x + (-.92 + i * .62) * an / 2; t.tubo([[a, 0, z - .1], [a + .6 * an / 2, y0, z - .1]], .03, st); t.tubo([[a + .6 * an / 2, 0, z - .1], [a, y0, z - .1]], .03, st); }
  t.caja(an + .16, al + .16, .16, { pos: [x, y0 - .08, z], color: '#22333f', r: .04 }); t.caja(an, .06, .42, { pos: [x, y0 - .16, z + .22], color: '#4b6a80', mat: 'metal', r: .015 });
  t.pinta(an, al, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ffd23f'); g.addColorStop(1, '#ffb01f'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.save(); c.translate(w * .76, h * .52); for (let i = 0; i < 24; i++) { c.rotate(Math.PI / 12); c.fillStyle = i & 1 ? 'rgba(255,255,255,.28)' : 'rgba(255,122,47,.16)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-62, -700); c.lineTo(62, -700); c.fill(); } c.restore();
    c.fillStyle = ROSA; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * .80); c.bezierCurveTo(w * .2, h * .70, w * .32, h * .98, w * .56, h * .86); c.bezierCurveTo(w * .75, h * .77, w * .9, h * .92, w, h * .80); c.lineTo(w, h); c.fill(); c.fillStyle = TURQ; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * .90); c.bezierCurveTo(w * .25, h * .82, w * .4, h * 1.04, w * .62, h * .93); c.bezierCurveTo(w * .8, h * .86, w * .9, h * .98, w, h * .90); c.lineTo(w, h); c.fill();
    c.fillStyle = 'rgba(23,23,26,.14)'; for (let i = 0; i < 26; i++) for (let j = 0; j < 7; j++) { c.beginPath(); c.arc(w * .56 + i * 12 + (j & 1) * 6, 6 + j * 10, Math.max(0, 4.4 - j * .62), 0, 7); c.fill(); }
    grafitiLogo(c, w * .315, h * .37, w * .54, '#17171a', { borde: '#fffaf0', halo: ROJO, giro: -.03, chorrea: false }); texto(c, 'GORRAS QUE PEGAN', w * .315, h * .715, 38, NEGRO, { giro: -.03, max: w * .5 }); texto(c, 'INKCAP.COM.MX', w * .13, h * .93, 19, PAPEL, { peso: 800, it: false });
  }, { pos: [x, y0 + al / 2, z + .086], px: 88, rough: .7 });
  for (const n of ['gorra', 'logo']) t.modelo(PACK_GORRA, n, { pos: [x + 1.75, y0 + .98, z + .42], rot: [.12, -.42, .10], esc: 1.92, color: n === 'gorra' ? '#c4122c' : '#fffaf0', rough: n === 'gorra' ? .75 : .5 });
  for (let i = 0; i < 4; i++) { const a = x - 2.75 + i * 1.75; t.tubo([[a, y0 - .12, z + .2], [a, y0 - .10, z + .52]], .024, { color: '#22333f', mat: 'metal', seg: 6 }); t.caja(.30, .10, .18, { pos: [a, y0 - .12, z + .58], rot: [-.7, 0, 0], color: '#22333f', r: .025 }); t.caja(.24, .02, .12, { pos: [a, y0 - .015, z + .545], rot: [-.7, 0, 0], color: '#fff3c9', mat: 'luz', fuerza: 1.4, r: .005 }); }
}

/** Cuarto de servicio: puerta, ventana, lavadero, calentador y otro tinaco arriba. */
function cuarto(t, x, z) {
  const an = 4.9, al = 2.34; t.caja(an, al, 1.5, { pos: [x, 0, z - .78], color: '#f0a83c', color2: '#ffc75e', mat: 'mate', r: .03 }); t.caja(an + .3, .16, 1.85, { pos: [x, al, z - .72], color: CREMA, mat: 'mate', r: .04 }); t.caja(an + .02, .42, .06, { pos: [x, 0, z - .02], color: TERRA, mat: 'mate', r: .015 });
  t.caja(1.12, 1.98, .10, { pos: [x - 1.35, 0, z], color: '#12706f', r: .03 }); t.caja(.94, 1.84, .08, { pos: [x - 1.35, .04, z + .03], color: TURQ, r: .03 }); for (const y of [.18, 1.02]) t.caja(.70, .68, .03, { pos: [x - 1.35, y, z + .07], color: '#1c948f', r: .02 }); t.bola(.045, { pos: [x - 1.0, .98, z + .12], color: AMAR, mat: 'metal', seg: 10 });
  t.pinta(.62, .50, (c, w, h) => sticker(c, 'logo', w / 2, h / 2, w * .72, -.08, NEON), { pos: [x - 1.35, 1.38, z + .11], px: 150 });
  t.caja(1.36, 1.06, .10, { pos: [x + .55, 1.0, z], color: CREMA, r: .03 }); t.caja(1.14, .84, .06, { pos: [x + .55, 1.11, z + .03], color: '#2a5f78', mat: 'brillo', r: .02 }); for (let i = 0; i < 5; i++) t.caja(.035, .86, .035, { pos: [x + .55 - .44 + i * .22, 1.10, z + .09], color: '#fffaf0', r: .01 }); for (const y of [1.32, 1.70]) t.caja(1.14, .03, .03, { pos: [x + .55, y, z + .09], color: '#fffaf0', r: .01 });
  t.caja(1.42, .10, .30, { pos: [x + .55, .92, z + .10], color: TERRA, r: .025 }); for (let i = 0; i < 3; i++) { t.cil(.10, .13, .18, { pos: [x + .15 + i * .40, 1.02, z + .13], color: [ROSA, TURQ, CREMA][i], seg: 12, r: .015 }); t.bola(.13, { pos: [x + .15 + i * .40, 1.30, z + .13], color: ['#3f9a57', '#57b765', '#2f8a5a'][i], seg: 9 }); t.bola(.05, { pos: [x + .19 + i * .40, 1.40, z + .19], color: [AMAR, ROSA, ROJO][i], seg: 7 }); }
  t.cil(.24, .24, 1.05, { pos: [x + 1.95, .72, z + .14], color: '#f4f2ec', seg: 20 }); t.cil(.08, .08, 1.05, { pos: [x + 1.95, 1.72, z + .14], color: '#aab0ba', mat: 'metal', seg: 10 }); t.pinta(.26, .16, (c, w, h) => logo(c, ROJO, w / 2, h / 2, w * .95), { pos: [x + 1.95, 1.38, z + .385], px: 160 }); t.caja(.50, .70, .40, { pos: [x + 1.95, 0, z + .16], color: CEMENTO, mat: 'mate', r: .03 });
  tinaco(t, x + 1.3, al + .14, z - .78, .62, 1.25, { color: '#26262b', tinta: PAPEL, base: false }); plato(t, x - .55, al + .2, z - .55, .50, .35); antena(t, x - 1.95, al + .1, z - .9, 1.35, -.3);
}

/** El hueco: fachadas que caen a la calle, con cables, toldos y banqueta. */
function barranco(t, def, r) {
  const X = G + .035, B = .60, inc = Math.atan2(X - B, 7.5), muro = (s, base, marco) => {
    const e = t.dibujo(5, 7.4, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, base[0]); g.addColorStop(.35, base[1]); g.addColorStop(1, base[2]); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, 18, w, 7); c.fillRect(0, 262, w, 6); c.fillRect(0, 500, w, 6);
      for (let p = 0; p < 3; p++) for (let i = 0; i < 3; i++) { const x = 40 + i * 162, y = 62 + p * 238, luz = (i * 3 + p * 2 + (s > 0 ? 1 : 0)) % 4 === 0; c.fillStyle = marco; c.fillRect(x - 8, y - 8, 106, 136); c.fillStyle = luz ? '#ffe39a' : '#2f5f7c'; c.fillRect(x, y, 90, 120); c.fillStyle = luz ? '#fff3c9' : '#7fbcd6'; c.beginPath(); c.moveTo(x, y + 80); c.lineTo(x + 70, y); c.lineTo(x + 90, y); c.lineTo(x + 90, y + 18); c.lineTo(x, y + 116); c.fill(); c.fillStyle = marco; c.fillRect(x + 42, y, 6, 120); c.fillRect(x, y + 56, 90, 5); c.fillStyle = 'rgba(20,20,50,.28)'; c.fillRect(x - 8, y + 128, 106, 9); } }, { px: 46 });
    for (let i = 0; i < 4; i++) { const z1 = 9.4 - i * 4.72, z0 = z1 - 4.72, u = s < 0 ? [e.u1, e.u0] : [e.u0, e.u1], n = [-s * Math.cos(inc), Math.sin(inc), 0]; t._mete({ P: [s * X, -.09, z0, s * X, -.09, z1, s * B, FONDO, z1, s * B, FONDO, z0], N: [...n, ...n, ...n, ...n], I: s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3] }, { mat: 'estampa', ao: 0, rough: .95, sinSombra: true }, [u[0], e.v0, u[1], e.v0, u[1], e.v1, u[0], e.v1]); }
  };
  muro(-1, ['#f3a878', '#d9805c', '#9a6d86'], '#fff1dc'); muro(1, ['#a2e3da', '#58b3b2', '#5b86a8'], '#fdf6e8');
  // calle con velo de aire: colores más claros para que se sienta lejos
  const calle = t.dibujo(1.9, 6, (c, w, h) => { c.fillStyle = '#7f8fa8'; c.fillRect(0, 0, w, h); c.fillStyle = '#c3cbd6'; c.fillRect(0, 0, 15, h); c.fillRect(w - 15, 0, 15, h); c.fillStyle = '#e8edf2'; c.fillRect(14, 0, 2.5, h); c.fillRect(w - 16.5, 0, 2.5, h); c.fillStyle = '#ffd95e'; for (let i = 0; i < 6; i++) c.fillRect(w / 2 - 2.5, 20 + i * 100, 5, 56); c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 9; i++) c.fillRect(20 + i * 17, 470, 9, 60); }, { px: 60 });
  for (let i = 0; i < 12; i++) t.estampa(calle, { pos: [0, FONDO, 6.6 - i * 4], piso: true, w: B * 2, h: 4, sinSombra: true, color: '#ffffff' });
  // toldos, balcones, cables y tendidos de una casa a otra
  const en = (y) => X + (B - X) * (-y / 7.5), RAYA = [[ROSA, PAPEL], [AMAR, '#ff7a2f'], [TURQ, PAPEL]]; for (const [i, [s, z, y]] of [[-1, 5.6, -2.7], [1, 2.6, -3.1], [-1, -3.4, -2.9], [1, -6.2, -2.5], [1, 6.7, -1.35], [-1, -6.5, -1.3]].entries()) { if (i < 4) for (let k = 0; k < 6; k++) t.caja(.40, .035, .20, { pos: [s * (en(y) - .17), y, z - .5 + k * .2], rot: [0, 0, s * .45], color: RAYA[i % 3][k & 1], r: .01, sinSombra: true, ao: 0 }); else { t.caja(.24, .26, .52, { pos: [s * (en(y) - .10), y, z], color: '#e9e4da', r: .04, sinSombra: true, ao: 0 }); t.cil(.09, .09, .02, { pos: [s * (en(y) - .225), y + .13, z], rot: [0, 0, s * Math.PI / 2], color: '#5a5f6a', seg: 12, r: .004, sinSombra: true, ao: 0 }); } }
  for (const [z, y] of [[4.1, -1.7], [-4.9, -1.9], [7.2, -2.4]]) { t.tubo([[-G, y, z], [0, y - .10, z], [G, y, z]], .012, { color: '#fff8e8', seg: 4, sinSombra: true }); for (let i = 0; i < 5; i++) t.caja(.22, .26 + (i % 2) * .08, .02, { pos: [-.62 + i * .31, y - .36 - (i % 2) * .08 + Math.abs(i - 2) * .02, z], color: [ROSA, PAPEL, AMAR, '#2f8fe0', NEON][(i + (z | 0) + 9) % 5], r: .006, sinSombra: true, ao: 0 }); }
  void def; void r;
}

/** Techos vecinos y torres que se pierden en el aire. */
function ciudad(t, r, hora) { const noche = hora === 'noche';
  const o = { mat: 'mate', ao: 0, sinSombra: true }, col = ['#ff9f6e', '#ffd166', '#6fd0c8', '#ff8fae', '#f3ead6', '#8fc3ee', '#e98a6a', '#b9a4ea'];
  const ven = t.dibujo(3, 4, (c, w, h) => { for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) { if (noche) { if ((x * 7 + y * 5) % 3) continue; c.fillStyle = ['#ffd98a', '#ffe9b8', '#ffb86a'][(x + y) % 3]; c.fillRect(14 + x * 72, 18 + y * 78, 44, 50); continue; } c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(12 + x * 72, 16 + y * 78, 48, 54); c.fillStyle = (x * 7 + y * 5) % 6 ? 'rgba(46,92,128,.80)' : 'rgba(255,232,160,.95)'; c.fillRect(16 + x * 72, 20 + y * 78, 40, 46); } }, { px: 30 });
  const edif = (x, z, w, d, y, c1) => {
    t.caja(w, 14, d, { ...o, pos: [x, y - 14, z], color: c1, r: .05 }); t.caja(w - .4, .06, d - .4, { ...o, pos: [x, y - .01, z], color: r() < .5 ? '#c98a72' : '#d8d2c6', r: .02 }); for (const s of [-1, 1]) t.caja(.18, .26, d, { ...o, pos: [x + s * (w / 2 - .09), y, z], color: c1, r: .02 }); t.caja(w, .26, .18, { ...o, pos: [x, y, z + d / 2 - .09], color: c1, r: .02 }); for (let i = 0; i < Math.round(w / 2.6); i++) t.estampa(ven, { pos: [x - w / 2 + (i + .5) * w / Math.round(w / 2.6), y - 2.35, z + d / 2 + .02], w: w / Math.round(w / 2.6) * .92, h: 3.6, rough: .9, sinSombra: true, luz: noche, fuerza: 1 });
    if (r() < .8) { const a = x + (r() - .5) * w * .5, b = z + (r() - .5) * d * .4; t.cil(.42, .40, .8, { ...o, pos: [a, y, b], color: r() < .6 ? '#2b2b31' : '#ecd9b0', seg: 14 }); t.cil(.2, .15, .14, { ...o, pos: [a, y + .78, b], color: '#2b2b31', seg: 12 }); } if (r() < .55) t.caja(1.3, .9, 1, { ...o, pos: [x + w * .22, y, z - d * .2], color: col[r() * 8 | 0], r: .04 });
  };
  for (const [i, [x, z, w, d, y]] of [[-10.5, -13.4, 5.6, 4.4, -3.6], [-3.7, -12.7, 5.0, 4, -3.4], [3.5, -12.7, 4.8, 4.2, -3.7], [9.0, -13.2, 4.6, 4.2, -3.1], [14.8, -13.6, 5.4, 5, -4.2], [-16.6, -13.8, 5, 5, -4.6], [-17.2, -7.6, 5.4, 6.2, -3.0], [17.3, -7.2, 5.4, 6.4, -2.7], [-17, -.6, 5.2, 6.4, -4.2], [17, .2, 5.2, 7, -3.8], [-17.2, 6.6, 5.4, 6.6, -3.2], [17.2, 7.4, 5.4, 6.2, -4.4], [-7.5, -19, 6, 5, -5.4], [7, -19.4, 6, 5, -5.8], [13.6, -19.6, 5.6, 5, -5.2], [-14.6, -19.8, 5.6, 5, -6.6], [-21, -18.6, 6, 6, -5.2], [20.6, -18.4, 6, 6, -6]].entries()) edif(x, z, w, d, y, col[(i * 3 + 1) % 8]);
  // suelo de bruma y torres del horizonte (se ven en las tomas bajas)
  t.caja(110, .2, 60, { pos: [0, FONDO - .24, -34], color: noche ? '#1a2560' : hora === 'dorada' ? '#ffb98e' : '#8fc4e2', mat: 'luz', fuerza: 1, r: .02 });
  const vt = t.dibujo(3, 4, (c, w, h) => { c.fillStyle = 'rgba(255,255,255,.34)'; for (let y = 0; y < 12; y++) for (let x = 0; x < 7; x++) if ((x * 5 + y * 3) % 11) c.fillRect(10 + x * 41, 8 + y * 33, 26, 18); }, { px: 26 });
  for (let i = 0; i < 24; i++) { const w = 2.4 + r() * 2.4, h = -1 + r() * r() * 13, x = -41 + i * 3.5 + r(), z = -27 - r() * 13, c1 = ['#7fb9dc', '#93c4d8', '#a5b8de', '#8fd0d6', '#c9c3d8'][i % 5]; t.caja(w, h + 8, 3, { ...o, pos: [x, FONDO, z], color: '#a9d6ec', color2: c1, r: .05 }); for (let k = 0; k < Math.ceil((h + 7) / 4.4); k++) t.estampa(vt, { pos: [x, h - 1.9 - k * 4.2, z + 1.52], w: w * .86, h: 4, rough: 1, sinSombra: true }); if (i % 5 === 1) { t.caja(w * .5, 1.8, 1.6, { ...o, pos: [x, h + .3, z], color: c1, r: .05 }); t.cil(.10, .03, 3, { ...o, pos: [x, h + 2, z], color: c1, seg: 6 }); } }
}
