// ─────────────────────────────────────────────────────────────
// CINE: las escenas de la historia, actuadas por los mismos muñecos en los mismos escenarios del juego.
// Se tienen que entender sin leer: primero pasa algo, luego sale el letrero (los letreros viven en historia.js).
//   ESCENAS[id] = { arena, gris?, alta?, cerca? (cuánto se alejan en celular parado las tomas abiertas y las cerradas), actores: [{ id?, char, x, z, a, haz?, cara?, pose?, mio? }], tinta?: {x, z, y}, toma, dura, guion: [[seg, (C) => …]] }
//   C.anda(quien, x, z, v) · C.mira(quien, ángulo | quien) · C.haz(quien, gesto) · C.pose(quien, pose) · C.cara(quien, cara)
//   C.toma(hacia, seg) · C.corte(toma) · C.luz(k, seg) · C.gris(k, seg) · C.color(x, z) · C.flash() · C.snd(sonido)
// pon(id, seg) empieza en ese segundo: así un toque adelanta al siguiente letrero sin perder nada.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { createMatch } from '../sim/index.js';
import { EXPR } from '../render/muneco.js';
import { PERSONAJE } from '../datos/crew.js';

const A = Math.PI / 2; // de frente a la cámara
const { sin, max, min } = Math, tope = (k) => max(0, min(1, k)), suave = (k) => { k = tope(k); return k * k * (3 - 2 * k); };
const FIESTA = ['#ccff00', '#ff2f87', '#16c4e4', '#ffd21f', '#8a4dff'];

/** Poses de actuación: se ponen encima de la animación normal. b(hueso) · k entra suave · t segundos en la pose. */
const POSES = {
  dormido(b, k) { b('head').rotation.set(.42 * k, 0, .08 * k); b('chest').rotation.x = .12 * k; },
  maniqui(b, k) { b('armR').rotation.set(-.9 * k, 0, -.9 * k); b('armL').rotation.set(.25 * k, 0, .5 * k); b('head').rotation.set(-.05, .35 * k, 0); b('chest').rotation.set(0, -.2 * k, 0); },
  puntitas(b, k, t) { const q = sin(t * 6) * .12; b('armL').rotation.set(-1.25 * k + q, 0, .15); b('armR').rotation.set(-1.25 * k - q, 0, -.15); b('chest').rotation.x = .34 * k; b('head').rotation.x = -.30 * k; b('head').rotation.y = sin(t * 2.4) * .5 * k; },
  carga(b, k, t) { const q = sin(t * 9) * .06; b('armL').rotation.set(-2.9 * k, 0, .28 + q); b('armR').rotation.set(-2.9 * k, 0, -.28 + q); b('chest').rotation.z = q; },
  ofrece(b, k) { b('armR').rotation.set(-1.45 * k, .18 * k, -.25); b('chest').rotation.x = .10 * k; b('head').rotation.x = .04; },
  toma(b, k) { b('armR').rotation.set(-1.4 * k, .3 * k, -.2); b('chest').rotation.x = .16 * k; b('head').rotation.x = .16 * k; },
  tomaI(b, k) { b('armL').rotation.set(-1.5 * k, -.3 * k, .2); b('chest').rotation.x = .12 * k; b('head').rotation.x = .10 * k; },
  playera(b, k, t) { b('head').rotation.set(.52 * k, sin(t * 2) * .10 * k, 0); b('armL').rotation.set(-.75 * k, -.4 * k, .1); b('armR').rotation.set(-.75 * k, .4 * k, -.1); b('chest').rotation.x = .06 * k; },
  desinfla(b, k, t) { b('head').rotation.set(.06 * k, 0, (.20 + sin(t * 1.6) * .03) * k); b('chest').rotation.x = .20 * k; b('armL').rotation.set(-.12, 0, -.06); b('armR').rotation.set(-.12, 0, .06); },
  piensa(b, k, t) { b('armR').rotation.set(-1.75 * k, .7 * k, -.05); b('armL').rotation.set(-.55 * k, -.4 * k, .1); b('head').rotation.set(.10 * k, .10, (.16 + sin(t * 2.2) * .07) * k); },
  niega(b, k, t) { b('head').rotation.y = sin(t * 11) * .5 * k * (1 - tope((t - 1.1) / .3)); b('armL').rotation.set(-.4 * k, 0, .85 * k); b('armR').rotation.set(-1.5 * k, 0, -.3 * k + sin(t * 11) * .2 * k); },
  dibuja(b, k, t) { const q = sin(t * 9) * .10, w = sin(t * 5.3) * .07; b('armR').rotation.set((-1.75 + w) * k, (.70 + q) * k, -.05); b('handR').position.multiplyScalar(1 + .75 * k); b('armL').rotation.set(-.15, 0, .2); b('head').rotation.set(-.06, .16 * k, (.10 + q * .3) * k); b('chest').rotation.y = -.10 * k; },
  sentido(b, k, t) { b('head').rotation.set(.5 * k, sin(t * 1.2) * .06, 0); b('chest').rotation.x = .30 * k; b('armL').rotation.set(-1.9 * k, -.55 * k, .1); b('armR').rotation.set(-1.9 * k, .55 * k, -.1); },
};

export const ESCENAS = {
  // ── Apertura ────────────────────────────────────────────────
  // La tienda a oscuras y todos tiesos. Se prende la luz, despiertan de uno en uno… menos Axo.
  tienda: {
    arena: 'popup', dura: 7.6, alta: 2.45, toma: { x: -.1, z: 1.2, d: 11, incl: .16, y: 1.3 },
    actores: [['zurci', -3.7, 1.5, -.3], ['osote', -2.2, 1.9, -.15], ['michi', -.7, 1.7, 0], ['seri', .7, 1.9, .05], ['gotita', 2, 1.6, .1], ['axo', 3.5, 1.9, .3]].map(([char, x, z, g]) => ({ char, x, z, a: A + g, pose: 'dormido', cara: 'parpadeo' })),
    guion: [
      [0, (C) => { C.luz(.2); C.toma({ d: 12.6 }, 4.5); }],
      [1.5, (C) => { C.luz(1.12, .1); C.snd('ui_on'); }], [1.62, (C) => C.luz(.35, .05)], [1.75, (C) => { C.luz(1, .3); C.snd('ui_on'); }],
      ...['osote', 'michi', 'gotita', 'zurci', 'seri'].map((q, i) => [2.1 + i * .36, (C) => { C.despierta(q); C.haz(q, ['saludo', 'propio', 'victoria', 'risa', 'baile'][i]); C.snd('respawn', { vol: .5 }); }]),
      [4.5, (C) => { C.anda('gotita', 2.45, 2.1, 1.6, 'axo'); C.mira('seri', 'axo'); }],
      [5.1, (C) => { C.mira('gotita', 'axo'); C.m1('gotita').evento('empuja'); C.despierta('axo', 'sorpresa'); C.m1('axo').sacude(-7); C.snd('shove'); C.snd('v_axo', { delay: .1 }); }],
      [5.9, (C) => { C.cara('axo'); for (const q of ['osote', 'michi', 'seri', 'zurci', 'axo']) C.haz(q, 'baile'); C.haz('gotita', 'risa'); C.snd('risa_gotita'); }],
    ],
  },
  // El frasco brilla en el mostrador. Gotita quiere tocar; Osote no la deja.
  tinta: {
    arena: 'popup', dura: 7, alta: 2.25, toma: { x: 0, z: 0, d: 6.4, incl: .2, y: 2.1 }, tinta: { x: 0, z: 0, y: .92 },
    actores: [{ char: 'osote', x: -2, z: .9, a: .35, haz: 'pose' }, { char: 'gotita', x: 4.6, z: 2, a: Math.PI - .2, cara: 'sorpresa' }],
    guion: [
      [0, (C) => C.toma({ d: 11, y: 1.5 }, 3)], [.4, (C) => { C.brilla(0, 2.4, 0); C.snd('gold_tick'); }],
      [1.1, (C) => C.anda('gotita', 1.75, .9, 2.6)], [2.4, (C) => { C.brilla(0, 2.4, 0); C.pose('gotita', 'toma'); C.snd('v_gotita'); }],
      [3.1, (C) => { C.cara('osote', 'fuerza'); C.pose('osote', 'niega'); C.snd('whistle'); }], [3.3, (C) => { C.m1('gotita').sacude(-6); C.anda('gotita', 2.9, 1.3, 3.4, 'osote'); }],
      [4.5, (C) => { C.cara('gotita'); C.haz('gotita', 'triste'); }], [5.4, (C) => { C.cara('osote'); C.haz('osote', 'risa'); C.haz('gotita', 'risa'); C.snd('risa_osote'); }],
    ],
  },
  // Osote y Michi presumen. Lienzo se busca el dibujo en la playera, intenta la pose y se le desinfla.
  lienzo: {
    arena: 'popup', dura: 7.8, alta: 2.3, toma: { x: 0, z: 1.8, d: 12.5, incl: .24, y: 1.3 },
    actores: [{ char: 'lienzo', x: 0, z: 2.6, a: A }, { char: 'osote', x: -2.9, z: 1.5, a: A - .2, haz: 'pose' }, { char: 'michi', x: 2.9, z: 1.5, a: A + .2, haz: 'victoria' }],
    guion: [
      [0, (C) => C.toma({ d: 9.4 }, 3)], [.7, (C) => C.mira('lienzo', 'osote')], [1.3, (C) => C.mira('lienzo', 'michi')],
      [1.9, (C) => { C.mira('lienzo', A); C.pose('lienzo', 'playera'); C.snd('v_lienzo'); }],
      [3.2, (C) => { C.haz('lienzo', 'pose'); C.cara('lienzo', 'pillo'); C.snd('swing'); }], [4.4, (C) => { C.cara('lienzo', 'triste'); C.pose('lienzo', 'desinfla'); C.m1('lienzo').sacude(-7); C.snd('oops'); C.toma({ z: 2.6, d: 6.6, incl: .12, y: 1.15 }, 2.2); }],
      [4.6, (C) => { C.mira('osote', 'lienzo'); C.mira('michi', 'lienzo'); C.haz('osote', null); C.haz('michi', null); }],
    ],
  },
  // Entra de puntitas. Pasa Lienzo y se hace el maniquí. En cuanto se va, se lleva la Tinta.
  robo: {
    arena: 'popup', dura: 8.4, alta: 1.95, toma: { x: -2.6, z: .9, d: 11, incl: .2, y: 1.3 }, tinta: { x: 0, z: 0, y: .92 },
    actores: [{ char: 'generico', x: -7.4, z: 1.3, a: 0, cara: 'pillo', pose: 'puntitas' }, { char: 'lienzo', x: 8.6, z: 2.9, a: Math.PI }],
    guion: [
      [0, (C) => { C.luz(.42); C.anda('generico', -1.9, 1.3, 2.3, null, 'puntitas'); C.toma({ x: -.6 }, 2.6); }],
      [1.3, (C) => C.anda('lienzo', -.7, 2.9, 4)], [2.4, (C) => { C.para('generico'); C.mira('generico', A + .3); C.pose('generico', 'maniqui'); C.cara('generico', 'parpadeo'); C.snd('ui_off'); }],
      [3.7, (C) => { C.mira('lienzo', 'generico'); C.pose('lienzo', 'piensa'); C.snd('v_lienzo'); C.toma({ x: -1.4, z: 1.8, d: 8, incl: .14 }, 1); }],
      [5.0, (C) => C.anda('lienzo', -9.5, 3.2, 4.6)], [5.7, (C) => { C.cara('generico', 'pillo'); C.pose('generico', null); C.anda('generico', -.35, 1.15, 5); C.toma({ x: 1.2, z: .9, d: 12, incl: .22 }, .9); C.snd('risa_generico'); }],
      [6.3, (C) => { C.lleva('generico'); C.snd('robo'); }], [6.6, (C) => { C.anda('generico', 11, 1.8, 6.4, null, 'carga'); C.gris(.9, 1.6); }],
    ],
  },
  // El color se escurre del barrio. Todos se miran. Lienzo se acomoda la gorra y va.
  gris: {
    arena: 'callejon', dura: 7.4, alta: 1.85, toma: { x: 0, z: 1.2, d: 11, incl: .2, y: 1.5 },
    actores: [{ char: 'lienzo', x: 0, z: 2, a: -A }, { char: 'osote', x: -2.1, z: 2.3, a: -A + .1 }, { char: 'michi', x: 2.1, z: 2.3, a: -A - .1 }, { char: 'gotita', x: 3.7, z: 2.7, a: -A - .2 }],
    guion: [
      [0, (C) => C.toma({ z: .4, d: 17, incl: .34 }, 2.6)], [.5, (C) => { C.gris(1, 1.7); C.snd('can_gone'); }],
      [1.5, (C) => { for (const q of ['osote', 'michi', 'gotita']) C.m1(q).sacude(-6); C.snd('crowd_ooh'); }], [2.3, (C) => { C.mira('osote', 'lienzo'); C.mira('michi', 'lienzo'); C.mira('gotita', 'lienzo'); C.haz('gotita', 'triste'); }],
      [3.2, (C) => { C.mira('lienzo', A); C.toma({ z: 1.8, d: 7, incl: .13, y: 1.2 }, 1.2); }], [4.1, (C) => { C.haz('lienzo', 'toca-gorra'); C.snd('cap_ground'); }], [5.1, (C) => { C.cara('lienzo', 'fuerza'); C.haz('gotita', null); C.snd('ya'); }],
      [5.6, (C) => { C.toma({ z: -1, d: 17, incl: .32 }, 1.8); C.anda('lienzo', -3.3, -3, 5.4); }], [5.9, (C) => { C.anda('osote', -4.4, -2, 5); C.anda('michi', 3.6, -3, 5); C.anda('gotita', 4.6, -2, 5); C.snd('porra_osote'); }],
    ],
  },

  // ── Final ───────────────────────────────────────────────────
  // Sin la caja: un muñeco en blanco que se tapa la cara. Lienzo se asoma.
  mascara: {
    arena: 'fabrica', gris: .85, dura: 7, alta: 2, cerca: 2.05, toma: { x: .4, z: .8, d: 12, incl: .3, y: 1.1, giro: .3 },
    actores: [{ char: 'generico', x: .9, z: 1, a: A - .3, vacio: true, pose: 'sentido' }, { char: 'lienzo', x: -6, z: 2, a: 0 }],
    guion: [
      [0, (C) => C.toma({ d: 8.2, incl: .16, giro: .05 }, 3.4)], [1, (C) => C.anda('lienzo', -1.2, 1.5, 2.6)], [2.9, (C) => { C.mira('lienzo', 'generico'); C.m1('generico').sacude(-5); C.mira('generico', -.5); C.snd('dolor_generico', { vol: .6 }); }],
      [4, (C) => { C.anda('lienzo', -.7, 1.1, 1.5, 'generico'); C.toma({ x: .1, d: 6.4, incl: .1 }, 2); }], [4.9, (C) => { C.pose('generico', null); C.mira('generico', A + .3); C.cara('lienzo', 'sorpresa'); C.m1('lienzo').sacude(5); C.snd('v_lienzo'); }],
    ],
  },
  // El plumón: dice que no con todo el cuerpo… y luego lo agarra.
  plumon: {
    arena: 'fabrica', gris: .7, dura: 7.2, alta: 2.1, cerca: 2.1, toma: { x: 0, z: 1.1, d: 8.6, incl: .2, y: 1.15, giro: -.12 },
    actores: [{ char: 'generico', x: .95, z: 1.1, a: A + .5, vacio: true, pose: 'desinfla' }, { char: 'lienzo', x: -.95, z: 1.1, a: A - .75 }],
    guion: [
      [0, (C) => C.toma({ d: 6.6, giro: .08 }, 5)], [.4, (C) => C.snd('v_generico')], [3.2, (C) => { C.plumon('lienzo'); C.pose('lienzo', 'ofrece'); C.brilla(-.2, 1.4, 1.4); C.snd('ui_equip'); }],
      [4, (C) => { C.pose('generico', 'niega'); }], [5.4, (C) => C.pose('generico', 'tomaI')], [5.9, (C) => { C.plumon('generico', 'L'); C.pose('lienzo', null); C.haz('lienzo', 'risa'); C.m1('generico').sacude(5); C.brilla(.3, 1.4, 1.4); C.snd('catch_perfecto'); }],
    ],
  },
  // Se dibuja la cara: la primera línea sale chueca. Y le gusta.
  cara: {
    arena: 'fabrica', gris: .7, dura: 7, toma: { x: .3, z: 1.2, d: 7.4, incl: .12, y: 1.25 },
    actores: [{ char: 'generico', x: .6, z: 1.3, a: A, vacio: true, plumon: true, pose: 'dibuja' }, { char: 'lienzo', x: -1.7, z: .7, a: A - .5 }],
    guion: [
      [.3, (C) => { C.traza('generico', .42, 1.5); C.toma({ x: .5, d: 5.6 }, 2); C.snd('ui_type'); }], [1.9, (C) => { C.pose('generico', 'toma'); C.m1('generico').sacude(-4); C.snd('oops'); }], [2.3, (C) => { C.haz('lienzo', 'risa'); C.snd('risa_lienzo'); }],
      [3.1, (C) => { C.pose('generico', 'dibuja'); C.traza('generico', 1, 1.3); C.snd('ui_type'); }], [4.6, (C) => { C.plumon(null); C.pose('generico', null); C.haz('generico', 'victoria'); C.color(.6, 1.3); C.confeti(.6, 1.3); C.toma({ x: 0, d: 8.6, incl: .2 }, 1.2); C.snd('stamp'); C.snd('risa_generico', { delay: .2 }); }],
    ],
  },
  // Él mismo trae el frasco de vuelta. Lo pone… y el barrio se pinta solo.
  color: {
    arena: 'callejon', gris: 1, dura: 7.2, alta: 1.9, toma: { x: 1.4, z: 1.2, d: 11, incl: .2, y: 1.5 }, tinta: { x: 6, z: 1.4, y: 2.3, de: 'generico' },
    actores: [{ char: 'generico', x: 7.5, z: 1.6, a: Math.PI, dibujado: true, pose: 'carga' }, { char: 'osote', x: -2.5, z: 1.5, a: .1, cara: 'sorpresa' }, { char: 'gotita', x: -3.8, z: 2, a: .1 }, { char: 'michi', x: -2, z: -1.4, a: .4 }, { char: 'seri', x: 2.4, z: -1.5, a: A }],
    guion: [
      [0, (C) => { C.anda('generico', 1.35, .8, 3.6, null, 'carga'); C.toma({ x: 0, d: 10 }, 2); }], [1.9, (C) => { C.suelta(0, 0, 1.2); C.mira('generico', Math.PI); C.haz('generico', 'triste'); C.snd('drop_land'); }],
      [2.5, (C) => { C.color(0, 0); C.brilla(0, 2.8, 0); C.toma({ z: -.4, d: 20, incl: .42, y: 1 }, 3); C.snd('ui_unlock'); }], [3, (C) => { C.cara('osote'); for (const q of ['osote', 'gotita', 'michi', 'seri']) C.haz(q, q === 'osote' ? 'victoria' : 'baile'); C.haz('generico', 'victoria'); C.confeti(0, 1); C.snd('crowd_cheer'); }],
      [4, (C) => C.confeti(-3, 1)], [4.8, (C) => C.confeti(3, 1)],
    ],
  },
  // La foto del crew. Don Genérico llega corriendo justo cuando truena el flash.
  crew: {
    arena: 'popup', dura: 9, alta: 2.4, cerca: 1.75, toma: { x: 0, z: 1.8, d: 10.5, incl: .16, y: 1.3 },
    actores: [{ char: 'lienzo', x: 0, z: 2.9, a: A, mio: true, haz: 'pose' }, { char: 'osote', x: -1.5, z: 2.4, a: A - .1, haz: 'saludo' }, { char: 'michi', x: -2.9, z: 2.1, a: A - .2, haz: 'victoria' }, { char: 'gotita', x: 2.9, z: 2.1, a: A + .2, haz: 'risa' }, { char: 'seri', x: -4.2, z: 1.7, a: A - .3, haz: 'pose' }, { char: 'espiral', x: 4.2, z: 1.7, a: A + .3, haz: 'pose' }, { char: 'generico', x: 11.5, z: 2.6, a: Math.PI, dibujado: true, cara: 'sorpresa' }],
    guion: [
      [0, (C) => C.toma({ d: 11.5 }, 3)], [.7, (C) => C.snd('cuenta')], [1.6, (C) => C.snd('cuenta')], [2.1, (C) => C.anda('generico', 1.5, 2.8, 8.2)], [2.5, (C) => C.snd('cuenta')],
      [3.35, (C) => { C.flash(); C.snd('laser', { vol: .4 }); }], [4, (C) => { C.cara('generico', 'feliz'); C.mira('generico', A); C.haz('generico', 'risa'); C.haz('gotita', 'risa'); C.mira('lienzo', 'generico'); C.snd('risa_generico'); }],
      [5.6, (C) => { C.mira('lienzo', A); C.haz('lienzo', 'victoria'); C.toma({ z: 2.6, d: 7.4, incl: .13, y: 1.25 }, 1.8); }], [6, (C) => { for (const q of ['osote', 'michi', 'gotita', 'seri', 'espiral', 'generico']) C.haz(q, 'baile'); C.confeti(0, 2.6); C.snd('crowd_cheer'); }], [7.2, (C) => C.confeti(0, 2.6)],
    ],
  },
};

/** La cara que Don Genérico se dibuja solo: k = cuánto lleva (0 en blanco, 0.42 la línea chueca, 1 completa). */
class CaraDibujada {
  constructor(res = 256) { this.cv = document.createElement('canvas'); this.cv.width = res * 1.5; this.cv.height = res; this.e = res / 200; this.t = new THREE.CanvasTexture(this.cv); this.t.colorSpace = THREE.SRGBColorSpace; this.t.flipY = false; this.t.anisotropy = 4; this.pinta(0); }
  pinta(k) {
    if (k === this.k) return; this.k = k; const c = this.cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.scale(this.e, this.e); c.strokeStyle = '#16151b'; c.fillStyle = '#16151b'; c.lineWidth = 8; c.lineCap = c.lineJoin = 'round';
    const raya = (P, q) => { q = tope(q); if (!q) return; const n = (P.length - 1) * q; c.beginPath(); c.moveTo(...P[0]); for (let i = 1; i <= Math.ceil(n); i++) { const f = min(1, n - i + 1), a = P[i - 1], b = P[i]; c.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); } c.stroke(); };
    raya([[104, 140], [116, 151], [130, 147], [143, 159], [158, 150], [172, 156], [186, 138], [197, 131]], k / .42); // la chueca
    raya([[84, 96], [86, 82], [99, 76], [112, 84], [114, 99], [104, 110], [90, 107], [84, 95]], (k - .46) / .2); raya([[190, 102], [188, 86], [200, 79], [215, 85], [217, 101], [206, 112], [193, 109], [190, 101]], (k - .68) / .2);
    if (k > .9) { for (const [x, y] of [[101, 95], [203, 97]]) { c.beginPath(); c.arc(x, y, 6.5, 0, 7); c.fill(); } } this.t.needsUpdate = true;
  }
  dispose() { this.t.dispose(); }
}

export class Cine {
  constructor(app) { this.app = app; this.m = app.mundo; this.t = 0; this.dura = 1; this.rayos = 0; }
  get acabo() { return this.t >= this.dura; }

  pon(id, desde = 0) {
    const E = ESCENAS[id]; if (!E) return;
    if (this.id === id && this.on && desde >= this.t) { this._salta(desde); return; } // adelantar sin volver a armar nada
    this._limpia(); this.e = E; this.id = id; this.t = 0; this.paso = 0; this.dura = E.dura; this.rayos = 0; this.cam = null; this.exp = { v: 1, a: 1, b: 1, t: 1, d: 0 }; this.gr = { v: E.gris || 0, a: 0, b: 0, t: 1, d: 0 }; this.libre = false;
    const G = this.app.G, L = E.actores, def = createMatch({ mode: 'practica', arena: E.arena, seed: 7, intro: 0, slots: L.slice(0, 4).map(() => ({ kind: 'human' })) }).state, base = def.players[0];
    this.S = { ...def, phase: 'play', round: 1, foes: [], boss: null, cans: [], tele: [], hazards: def.hazards, objective: null, players: L.map((a, i) => ({ ...base, i, team: i, x: a.x, z: a.z, vx: 0, vz: 0, face: a.a, aim: a.a, alive: true, benched: false, hasCap: true, invuln: 0, stun: 0, lives: 0, power: null })), props: E.tinta ? [{ id: 900, type: 'tinta', hp: 8, maxHp: 8, alive: true, r: .8, x: E.tinta.x, z: E.tinta.z, ang: 0, t: 0 }] : [] };
    this.m.monta({ arena: E.arena, jugadores: L.map((a, i) => ({ i, char: a.char, nombre: '', local: false, look: a.mio ? G.look('lienzo') : { playera: PERSONAJE[a.char].playera, gorra: PERSONAJE[a.char].gorra } })), opciones: { cine: true } });
    this.m.sinNombres = this.m.sinAros = true; if (E.gris) this.m.destiñe(E.gris); this.expo0 = this.m.post.u.expo.value; this.y0 = E.tinta?.y || 0; this.cargador = E.tinta?.de || null;
    this.gente = Object.fromEntries(L.map((a, i) => [a.id || a.char, { i, def: a, p: this.S.players[i], m: this.m.jug.get(i).m, pose: null, pt: 0 }]));
    for (const [q, o] of Object.entries(this.gente)) this._viste(q, o);
    this.corte(E.toma); this.on = true; if (desde) this._salta(desde);
  }
  _viste(q, o) {
    const a = o.def, m = o.m, antes = m.update.bind(m); if (a.haz) m.hacer(a.haz, 60); m.exprFija = a.cara ? EXPR[a.cara] : null; if (a.pose) this.pose(q, a.pose);
    if (a.vacio || a.dibujado) { o.dib = new CaraDibujada(); o.dib.pinta(a.dibujado ? 1 : 0); m.cara.material.map = o.dib.t; m.cara.material.needsUpdate = true; } if (a.plumon) this.plumon(q);
    m.update = (dt, s) => { antes(dt, s); if (!o.pose) return; o.pt += dt; POSES[o.pose]((n) => m.B(n), suave(o.pt / .28), o.pt); };
  }

  // ── Acciones del guion ──
  m1(q) { return this.gente[q].m; }
  haz(q, e, dur = 60) { const o = this.gente[q]; o.pose = null; o.m.hacer(e, e ? (e.startsWith('toca-') || e === 'propio' ? 0 : dur) : 0); }
  pose(q, n) { const o = this.gente[q]; if (o.m.emote) o.m.hacer(null); o.pose = n; o.pt = 0; }
  cara(q, c) { this.gente[q].m.exprFija = c ? EXPR[c] : null; }
  despierta(q, c) { this.pose(q, null); this.cara(q, c); this.m1(q).sacude(6); const p = this.gente[q].p; if (!this.saltando) this.m.fx.humo(p.x, .2, p.z, 4, '#ffffff', .4); }
  anda(q, x, z, v = 3, luego = null, pose = null) { const o = this.gente[q]; if (o.m.emote) o.m.hacer(null); if (o.pose !== pose) { o.pose = pose; o.pt = 0; } o.meta = { x, z, v, luego }; }
  para(q) { const o = this.gente[q]; o.meta = null; o.p.vx = o.p.vz = 0; }
  mira(q, a) { const p = this.gente[q].p; if (typeof a === 'string') { const d = this.gente[a].p; a = Math.atan2(d.z - p.z, d.x - p.x); } p.face = p.aim = a; }
  snd(n, o) { if (!this.saltando) this.app.snd(n, o); }
  brilla(x, y, z) { if (!this.saltando) this.m.fx.brillos(x, y, z, 14, '#ffffff', 1.1); }
  confeti(x, z) { if (!this.saltando) this.m.fx.confeti(x, 4.2, z, 46, FIESTA); }
  luz(v, d = 0) { Object.assign(this.exp, { a: this.exp.v, b: v, t: 0, d }); if (!d) this.exp.v = v; }
  gris(v, d = 1) { Object.assign(this.gr, { a: this.gr.v, b: v, t: 0, d }); }
  color(x, z) { this.libre = true; this.m.destiñe(0, { centro: [x, z], dur: this.saltando ? .3 : 2.4 }); }
  flash() { if (!this.saltando) this.rayos++; }
  traza(q, k, d) { const o = this.gente[q]; o.tr = { a: o.dib.k, b: k, t: 0, d }; }
  lleva(q) { this.cargador = q; }
  suelta(x, z, y = 0) { this.cargador = null; Object.assign(this.S.props[0], { x, z }); this.y0 = y; if (!this.saltando) this.m.sacude(.3); }
  /** El plumón en la mano de alguien (null = se guarda). */
  plumon(q, l = 'R') {
    if (!this.pl) { const g = this.pl = new THREE.Group(), pz = (r, h, y, c) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), new THREE.MeshStandardMaterial({ color: c, roughness: .4 })); o.position.y = y; o.castShadow = true; g.add(o); }; pz(.085, .42, 0, '#16151b'); pz(.088, .10, -.04, '#ccff00'); pz(.045, .12, .26, '#f6f4ee'); pz(.022, .08, .35, '#cc1111'); }
    this.pl.removeFromParent(); if (q) { const h = this.m1(q).B('hand' + l); h.add(this.pl); this.pl.position.set(0, -.12, .16); this.pl.rotation.set(1.1, 0, .3); }
  }
  corte(o) { this.cam = { incl: .2, giro: 0, y: 1.2, ...this.cam, ...o }; this.via = null; }
  toma(o, d = 1.5) { if (!this.app.movimiento) { this.corte(o); return; } this.via = { a: { ...this.cam }, b: { ...this.cam, ...o }, t: 0, d }; }

  // ── Reloj ──
  _paso(dt) {
    this.t += dt; const E = this.e; while (E.guion[this.paso] && this.t >= E.guion[this.paso][0]) E.guion[this.paso++][1](this);
    for (const o of Object.values(this.gente)) {
      const M = o.meta, p = o.p; if (M) { const dx = M.x - p.x, dz = M.z - p.z, d = Math.hypot(dx, dz), s = M.v * dt; if (d <= s) { p.x = M.x; p.z = M.z; p.vx = p.vz = 0; o.meta = null; if (M.luego) this.mira(Object.keys(this.gente).find((k) => this.gente[k] === o), M.luego); } else { p.vx = dx / d * M.v; p.vz = dz / d * M.v; p.x += p.vx * dt; p.z += p.vz * dt; if (!M.luego) p.face = p.aim = Math.atan2(dz, dx); } }
      if (o.tr) { o.tr.t += dt; o.dib.pinta(o.tr.a + (o.tr.b - o.tr.a) * tope(o.tr.t / o.tr.d)); if (o.tr.t >= o.tr.d) o.tr = null; }
    }
    const va = (q) => { if (q.t < q.d) { q.t += dt; q.v = q.a + (q.b - q.a) * suave(q.t / q.d); return true; } return false; }; va(this.exp); if (va(this.gr) && !this.libre) this.m.destiñe(this.gr.v);
    if (this.via) { const V = this.via; V.t += dt; const k = suave(V.t / V.d); for (const n in V.b) this.cam[n] = (V.a[n] ?? 0) + (V.b[n] - (V.a[n] ?? 0)) * k; if (V.t >= V.d) this.via = null; }
    if (this.cargador) { const p = this.gente[this.cargador].p; Object.assign(this.S.props[0], { x: p.x, z: p.z }); }
  }
  _salta(t) { this.saltando = true; while (this.t < t - .001) this._paso(min(.05, t - this.t + .001)); this.saltando = false; for (const o of Object.values(this.gente)) { const v = this.m.jug.get(o.i); v.prev = v.cur = null; } }

  cuadro(dt) {
    if (!this.on) return; const S = this.S, M = this.m, c = this.cam; S.tick++; this._paso(dt); M.post.u.expo.value = this.expo0 * this.exp.v;
    const f = M.propV.get(900); if (f) { const alto = this.cargador ? 2.15 + sin(this.t * 9) * .06 : this.y0; f.o.root.position.y = this.t < .05 || this.saltando ? alto : f.o.root.position.y + (alto - f.o.root.position.y) * min(1, dt * 12); f.o.root.scale.setScalar(.8); }
    const alta = M.w / M.h < 1, ce = this.e.cerca || 1.5, lejos = ce + ((this.e.alta || 1.6) - ce) * suave((c.d - 6.4) / 3); M.toma({ x: c.x, z: c.z, d: c.d * (alta ? lejos : 1), incl: c.incl, giro: c.giro, y: c.y - (alta ? .5 : .15), duro: true }); M.dibuja(S, [], dt, 1);
  }
  _limpia() { for (const o of Object.values(this.gente || {})) o.dib?.dispose(); if (this.pl) { this.pl.removeFromParent(); this.pl.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.pl = null; } this.gente = null; }
  quita() { if (!this.on) return; this.on = false; this.id = null; this._limpia(); this.m.post.u.expo.value = this.expo0; this.m.sinNombres = this.m.sinAros = false; this.m.toma(null); this.m.desmonta(); }
}
