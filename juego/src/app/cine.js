// ─────────────────────────────────────────────────────────────
// CINE: las escenas de la historia, hechas con los mismos muñecos y escenarios del juego.
// Cada escena: { arena, gris, actores:[{ char, look, x, z, a, haz, cara, anda }], jefe, props, toma, hasta (toma final), alEmpezar }
// ─────────────────────────────────────────────────────────────
import { createMatch } from '../sim/index.js';
import { EXPR } from '../render/muneco.js';
import { PERSONAJE } from '../datos/crew.js';
const A = Math.PI / 2; // mira a la cámara

export const ESCENAS = {
  tienda: { arena: 'popup', actores: [{ char: 'osote', x: -2.4, z: 1.2, a: A - .3, haz: 'saludo' }, { char: 'michi', x: -.8, z: .5, a: A, haz: 'baile' }, { char: 'gotita', x: .9, z: .8, a: A + .1, haz: 'baile' }, { char: 'seri', x: 2.5, z: 1.2, a: A + .4, haz: 'risa' }, { char: 'zurci', x: -3.9, z: -.6, a: A - .4, haz: 'pose' }, { char: 'axo', x: 3.9, z: -.4, a: A + .5, haz: 'saludo' }], toma: { x: 0, z: 0, d: 24, incl: .5, y: 1 }, hasta: { d: 15, incl: .3, y: 1.1 } },
  tinta: { arena: 'popup', actores: [{ char: 'osote', x: -1.9, z: .5, a: .2, haz: 'pose' }, { char: 'gotita', x: 1.9, z: .5, a: Math.PI - .2, haz: 'victoria' }], props: [{ type: 'tinta', x: 0, z: 0 }], toma: { x: 0, z: 0, d: 12, incl: .34, y: 1.3 }, hasta: { d: 8.5, incl: .2, y: 1.2 } },
  lienzo: { arena: 'popup', actores: [{ char: 'lienzo', x: 0, z: 1, a: A, cara: 'triste' }, { char: 'osote', x: -4.2, z: -3.4, a: A - .5 }, { char: 'michi', x: 4.2, z: -3.4, a: A + .5 }], toma: { x: 0, z: 1, d: 9.5, incl: .22, y: 1.15, giro: -.3 }, hasta: { d: 6.4, incl: .12, y: 1.15, giro: .12 } },
  robo: { arena: 'popup', gris: .45, actores: [{ char: 'generico', x: -4.6, z: .6, a: 0, anda: [3.2, 0], cara: 'pillo' }, { char: 'lienzo', x: -5.6, z: 3, a: -.4, cara: 'sorpresa' }], props: [{ type: 'tinta', x: -3.3, z: .6, anda: [3.2, 0] }], toma: { x: -3.4, z: .8, d: 14, incl: .3, y: 1.1 }, hasta: { x: 2.4, d: 11, incl: .24, y: 1.1 } },
  gris: { arena: 'callejon', gris: 1, actores: [{ char: 'lienzo', x: 0, z: 2, a: -A }, { char: 'osote', x: -1.8, z: 2.3, a: -A + .1 }, { char: 'michi', x: 1.8, z: 2.3, a: -A - .1 }, { char: 'gotita', x: 3.3, z: 2.9, a: -A - .2 }], toma: { x: 0, z: 1.4, d: 9, incl: .22, y: 1.4 }, hasta: { z: -1, d: 25, incl: .5, y: 1 } },
  mascara: { arena: 'fabrica', gris: .8, actores: [{ char: 'generico', x: 0, z: .6, a: A, cara: 'triste', haz: 'triste' }, { char: 'lienzo', x: -2.6, z: 1.7, a: .35, cara: 'sorpresa' }], toma: { x: 0, z: .6, d: 11, incl: .3, y: 1.1, giro: .35 }, hasta: { d: 6.6, incl: .14, y: 1.15, giro: -.05 } },
  plumon: { arena: 'fabrica', gris: .5, actores: [{ char: 'generico', x: 1.05, z: .8, a: Math.PI - .5, cara: 'sorpresa' }, { char: 'lienzo', x: -1.05, z: .8, a: .5, haz: 'saludo', cara: 'feliz' }], toma: { x: 0, z: .8, d: 9.5, incl: .24, y: 1.1, giro: -.2 }, hasta: { d: 7, incl: .16, y: 1.1, giro: .12 } },
  cara: { arena: 'fabrica', gris: 1, color: 1.1, actores: [{ char: 'generico', x: 0, z: .8, a: A, haz: 'victoria', cara: 'feliz' }, { char: 'lienzo', x: -2, z: .2, a: A - .5, haz: 'risa' }], toma: { x: 0, z: .8, d: 6.4, incl: .12, y: 1.2 }, hasta: { d: 9.5, incl: .24, y: 1.1 } },
  color: { arena: 'callejon', gris: 1, color: .7, actores: [{ char: 'osote', x: -3, z: 1.6, a: A, haz: 'baile' }, { char: 'gotita', x: 3, z: 1.6, a: A, haz: 'baile' }, { char: 'michi', x: -1.1, z: 2.3, a: A, haz: 'victoria' }, { char: 'seri', x: 1.1, z: 2.3, a: A, haz: 'victoria' }], props: [{ type: 'tinta', x: 0, z: 0 }], toma: { x: 0, z: 1, d: 13, incl: .3, y: 1.2 }, hasta: { z: -.5, d: 26, incl: .56, y: 1 } },
  crew: { arena: 'popup', actores: [{ char: 'lienzo', x: 0, z: 2.2, a: A, haz: 'victoria', cara: 'feliz', mio: true }, { char: 'osote', x: -1.9, z: 1.3, a: A - .15, haz: 'baile' }, { char: 'generico', x: 1.9, z: 1.3, a: A + .15, haz: 'saludo', cara: 'feliz' }, { char: 'michi', x: -3.6, z: .5, a: A - .3, haz: 'risa' }, { char: 'gotita', x: 3.6, z: .5, a: A + .3, haz: 'baile' }, { char: 'espiral', x: -1.6, z: -1, a: A - .1, haz: 'baile' }, { char: 'calaca', x: 1.6, z: -1, a: A + .1, haz: 'victoria' }, { char: 'cabrito', x: 0, z: -.6, a: A, haz: 'pose' }], confeti: true, toma: { x: 0, z: 1, d: 15, incl: .34, y: 1.1 }, hasta: { d: 10.5, incl: .2, y: 1.25 } },
};
const suave = (t) => t * t * (3 - 2 * t);

export class Cine {
  constructor(app) { this.app = app; this.m = app.mundo; }
  pon(id) {
    const E = this.e = ESCENAS[id]; if (!E) return; const G = this.app.G, L = E.actores; this.t = 0; this.cayo = 0; this.colorido = false; const def = createMatch({ mode: 'practica', arena: E.arena, seed: 7, intro: 0, slots: L.slice(0, 4).map(() => ({ kind: 'human' })) }).state, base = def.players[0];
    this.S = { ...def, phase: 'play', round: 1, foes: [], boss: null, cans: [], tele: [], hazards: def.hazards, objective: null, players: L.map((a, i) => ({ ...base, i, team: i, x: a.x, z: a.z, vx: 0, vz: 0, face: a.a, aim: a.a, alive: true, benched: false, hasCap: true, invuln: 0, stun: 0, lives: 0, power: null })), props: (E.props || []).map((p, i) => ({ id: 900 + i, hp: 8, maxHp: 8, alive: true, t: 0, y: 0, vx: 0, vz: 0, act: 'quieto', actT: 0, ...p })) };
    this.m.monta({ arena: E.arena, jugadores: L.map((a, i) => ({ i, char: a.char, nombre: '', local: false, look: a.mio ? G.look('lienzo') : { playera: PERSONAJE[a.char].playera, gorra: PERSONAJE[a.char].gorra } })), opciones: { cine: true } }); this.m.sinNombres = this.m.sinAros = true; this.m.destiñe(E.gris || 0);
    L.forEach((a, i) => { const v = this.m.jug.get(i); if (a.haz) v.m.hacer(a.haz, 60); v.m.exprFija = a.cara ? EXPR[a.cara] : null; }); const c = this.m.c, T = E.toma; Object.assign(c, { x: T.x, z: T.z, d: T.d, p: T.incl, g: T.giro ?? 0 }); this.on = true;
  }
  cuadro(dt) {
    if (!this.on) return; const E = this.e, S = this.S; this.t += dt; S.tick++; const k = suave(Math.min(1, this.t / 7)), T = E.toma, H = { ...T, ...E.hasta }, mez = (n, d = 0) => (T[n] ?? d) + ((H[n] ?? d) - (T[n] ?? d)) * k; const ang = this.m.w / this.m.h < 1 ? 1.75 : 1; this.m.toma({ x: mez('x'), z: mez('z'), d: mez('d') * ang, incl: mez('incl', .3), giro: mez('giro'), y: mez('y', 1) - (ang > 1 ? 0 : .35), v: 30 });
    const mueve = (o, a) => { if (!a.anda) return; const s = this.t < 3.4 ? 1 : 0; o.vx = a.anda[0] * s; o.vz = a.anda[1] * s; o.x += o.vx * dt; o.z += o.vz * dt; }; E.actores.forEach((a, i) => mueve(S.players[i], a)); (E.props || []).forEach((a, i) => mueve(S.props[i], a));
    if (E.color && !this.colorido && this.t > E.color) { this.colorido = true; this.m.destiñe(0, { centro: [E.actores[0].x * .2, 1], dur: 2.4 }); this.app.snd('canTake'); } if (E.confeti && (this.cayo -= dt) < 0) { this.cayo = .5; this.m.fx.confeti((Math.random() - .5) * 7, 4.4, (Math.random() - .5) * 3, 22); } this.m.dibuja(S, [], dt, 1);
  }
  quita() { if (!this.on) return; this.on = false; this.m.sinNombres = this.m.sinAros = false; this.m.toma(null); this.m.desmonta(); }
}
