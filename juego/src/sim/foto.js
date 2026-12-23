// ─────────────────────────────────────────────────────────────
// FOTO DE RED: el `state` completo en pocos bytes.
//
//   encodeState(state)          → Uint8Array (foto COMPLETA: cualquiera puede entrar a media partida)
//   decodeState(bytes[, prev])  → state con las MISMAS llaves que el original (números redondeados)
//   encodeState(state, base)    → diferencia contra `base` (los bytes de una foto completa anterior)
//   decodeState(dif, null, base)→ la rehace; si la base no es la correcta lanza Error('falta la base')
//
// La red (src/net) usa la forma completa y saca sola sus diferencias byte a byte contra la última foto
// clave; por eso aquí cada dato cae siempre en el mismo lugar: primero lo de tamaño fijo (cabecera,
// barda, jugadores) y al final las listas que crecen y se encogen.
//
// Precisión: posición 1 mm · velocidad 2 mm/s · ángulo 0.0001 rad · contadores de jugador en ticks
// exactos · demás tiempos 1 ms. Nada de aquí depende de JSON ni de clases.
// ─────────────────────────────────────────────────────────────
import { DT, PI, TAU } from './mate.js';
import { ARENAS } from './arenas.js';
import { CARTA_IDS } from './cartas.js';
import { MODES, POWERUPS, FOES, BOSSES, STAGE_TYPES, EXTRAS, TUTORIAL } from './datos.js';

const VERSION = 2, COMPLETA = 0xf0 | VERSION, DIFERENCIA = 0xe0 | VERSION;

/** Textos conocidos: viajan como un byte. Lo que no esté aquí viaja escrito. */
const TEXTOS = [...new Set([
  'intro', 'countdown', 'play', 'roundEnd', 'matchEnd', 'human', 'bot', 'out', 'return', 'recall', 'ground', 'deflect',
  'ink', 'coffee', 'gray', 'circle', 'line', 'cone', 'off', 'warn', 'on', 'idle', 'run', 'up', 'down',
  ...Object.keys(ARENAS), ...Object.keys(MODES), ...POWERUPS, ...Object.keys(FOES), ...Object.keys(BOSSES), ...STAGE_TYPES, ...EXTRAS, ...TUTORIAL,
  'nace', 'camina', 'avisa', 'ataca', 'recupera', 'aturdido', 'esquiva', 'ko',
  'entra', 'fase', 'burla', 'rendido', 'apunta', 'rueda', 'atorado', 'barrido', 'mareado', 'brochazos', 'acecha', 'salta', 'rebote', 'clavada', 'trazo', 'recarga', 'aguijones',
  'flota', 'pega', 'avisaMordida', 'mordida', 'mareada', 'calcas', 'separa', 'despegada', 'espera', 'chorro', 'sopla', 'tazas', 'estrella', 'presion', 'enfria', 'desfogue',
  'trota', 'rasca', 'embiste', 'aturdida', 'frena', 'salto', 'coz', 'imprime', 'atascada', 'hojas', 'escaneo', 'traga', 'pasea', 'avisaGorras', 'robo', 'cargado', 'avisaRueda', 'cansado', 'momento',
  'mini', 'valvula', 'gorra', 'sigue', 'cerrada', 'abierta', 'robada',
  'blanco', 'muneco', 'lanzador', 'marca', 'gota', 'carrito', 'tinta', 'banda', 'zaz', 'vacio',
  'saque', 'juego', 'cae', 'gol', 'oro', 'lado',
  'puntos', 'tiempo', 'ganador', 'dobleKo', 'completo', 'sinPuntadas', 'objeto', '',
  'carta', ...CARTA_IDS,
])];
const DE_TEXTO = new Map(TEXTOS.map((t, i) => [t, i]));
const NULO = 255, ESCRITO = 254;
if (TEXTOS.length > 250) throw new Error('demasiados textos en la foto');

// ── Escritor y lector ────────────────────────────────────────
class Escribe {
  constructor() { this.b = new Uint8Array(8192); this.v = new DataView(this.b.buffer); this.o = 0; }
  cabe(n) {
    if (this.o + n <= this.b.length) return;
    const b = new Uint8Array(Math.max(this.b.length * 2, this.o + n)); b.set(this.b);
    this.b = b; this.v = new DataView(b.buffer);
  }
  u8(x) { this.cabe(1); this.b[this.o++] = x < 0 ? 0 : x > 255 ? 255 : Math.round(x) || 0; }
  u16(x) { this.cabe(2); x = Math.round(x) || 0; this.v.setUint16(this.o, x < 0 ? 0 : x > 65535 ? 65535 : x); this.o += 2; }
  i16(x) { this.cabe(2); x = Math.round(x) || 0; this.v.setInt16(this.o, x < -32768 ? -32768 : x > 32767 ? 32767 : x); this.o += 2; }
  u32(x) { this.cabe(4); this.v.setUint32(this.o, Math.max(0, Math.round(x) || 0)); this.o += 4; }
}
class Lee {
  constructor(b) { this.b = b; this.v = new DataView(b.buffer, b.byteOffset, b.byteLength); this.o = 0; }
  u8() { return this.v.getUint8(this.o++); }
  u16() { const x = this.v.getUint16(this.o); this.o += 2; return x; }
  i16() { const x = this.v.getInt16(this.o); this.o += 2; return x; }
  u32() { const x = this.v.getUint32(this.o); this.o += 4; return x; }
}

const ENC = new TextEncoder(), DEC = new TextDecoder();
/** Tipos de campo: [escribir, leer]. */
const T = {
  pos: [(w, x) => w.i16(x * 1000), (r) => r.i16() / 1000],
  vel: [(w, x) => w.i16(x * 500), (r) => r.i16() / 500],
  ang: [(w, x) => w.u16(((x % TAU + TAU) % TAU) / TAU * 65535), (r) => { const a = r.u16() / 65535 * TAU; return a > PI ? a - TAU : a; }],
  tic: [(w, x) => w.u8(x / DT), (r) => r.u8() * DT],            // hasta 4.2 s, exacto en ticks
  ms: [(w, x) => w.u16(x * 1000), (r) => r.u16() / 1000],       // hasta 65 s
  cs: [(w, x) => w.u16(x * 100), (r) => r.u16() / 100],         // hasta 655 s
  seg: [(w, x) => w.u32(x * 1000), (r) => r.u32() / 1000],
  cm: [(w, x) => w.u8(x * 100), (r) => r.u8() / 100],           // hasta 2.55 m
  mm: [(w, x) => w.u16(x * 1000), (r) => r.u16() / 1000],
  uno: [(w, x) => w.u8(x * 255), (r) => r.u8() / 255],
  dec: [(w, x) => w.u16(x * 10), (r) => r.u16() / 10],
  n8: [(w, x) => w.u8(x), (r) => r.u8()],
  n16: [(w, x) => w.u16(x), (r) => r.u16()],
  s16: [(w, x) => w.i16(x), (r) => r.i16()],
  n32: [(w, x) => w.u32(x), (r) => r.u32()],
  txt: [
    (w, x) => {
      if (x === null || x === undefined) { w.u8(NULO); return; }
      const k = DE_TEXTO.get(x);
      if (k !== undefined) { w.u8(k); return; }
      const b = ENC.encode(String(x)).subarray(0, 255);
      w.u8(ESCRITO); w.u8(b.length); w.cabe(b.length); w.b.set(b, w.o); w.o += b.length;
    },
    (r) => {
      const k = r.u8();
      if (k === NULO) return null;
      if (k !== ESCRITO) return TEXTOS[k];
      const n = r.u8(), t = DEC.decode(r.b.subarray(r.o, r.o + n)); r.o += n;
      return t;
    },
  ],
};

/** Esquema: {campo: tipo}. Los 'si' (verdadero/falso) se juntan de a 8 al principio. */
function esquema(o) {
  const si = [], otros = [];
  for (const k in o) if (o[k] === 'si') si.push(k); else otros.push([k, T[o[k]][0], T[o[k]][1]]);
  const orden = Object.keys(o);
  return {
    pon(w, x) {
      for (let i = 0; i < si.length; i += 8) { let b = 0; for (let j = 0; j < 8 && i + j < si.length; j++) if (x[si[i + j]]) b |= 1 << j; w.u8(b); }
      for (const [k, e] of otros) e(w, x[k]);
    },
    saca(r) {
      const v = {}, out = {};
      for (let i = 0; i < si.length; i += 8) { const b = r.u8(); for (let j = 0; j < 8 && i + j < si.length; j++) v[si[i + j]] = !!(b & (1 << j)); }
      for (const [k, , d] of otros) v[k] = d(r);
      for (const k of orden) out[k] = v[k]; // mismo orden de llaves que el original
      return out;
    },
  };
}

const E = {
  cab: esquema({
    tick: 'n32', phase: 'txt', phaseT: 'ms', playT: 'seg', matchT: 'seg', round: 'n16', freeze: 'n8', mode: 'txt', arena: 'txt', points: 'n16', sudden: 'n8',
  }),
  jug: esquema({
    i: 'n8', team: 'n8', kind: 'txt', x: 'pos', z: 'pos', vx: 'vel', vz: 'vel', face: 'ang', aim: 'ang', alive: 'si', benched: 'si', hasCap: 'si', charging: 'si', charge: 'uno',
    dash: 'tic', dashCd: 'tic', hit: 'tic', hitCd: 'tic', shove: 'tic', stun: 'tic', push: 'tic', shield: 'si', power: 'txt', slow: 'tic', slip: 'tic', marked: 'si', invuln: 'tic',
    gold: 'si', hot: 'si', lives: 'n8', score: 'n16', kos: 'n16', falls: 'n8', wins: 'n8', streak: 'n8', respawnT: 'tic',
  }),
  gorra: esquema({ id: 'n16', owner: 's16', x: 'pos', z: 'pos', y: 'cm', vx: 'vel', vz: 'vel', st: 'txt', ghost: 'si', r: 'cm', power: 'txt', by: 's16', bounced: 'si' }),
  lata: esquema({ id: 'n16', x: 'pos', z: 'pos', type: 'txt', t: 'ms' }),
  charco: esquema({ id: 'n16', x: 'pos', z: 'pos', r: 'mm', owner: 's16', t: 'ms', dur: 'ms', kind: 'txt' }),
  tag: esquema({ id: 'n16', x: 'pos', z: 'pos', ang: 'ang', len: 'mm', owner: 's16', t: 'ms' }),
  drop: esquema({ x: 'pos', z: 'pos', t: 'ms' }),
  oro: esquema({ x: 'pos', z: 'pos', holder: 's16', t: 'ms' }),
  hot: esquema({ holder: 's16', t: 'ms', max: 'ms' }),
  balon: esquema({ x: 'pos', z: 'pos', y: 'pos', r: 'cm', vx: 'vel', vz: 'vel', by: 's16', st: 'txt', t: 'cs', gol: 's16', oro: 'si' }),
  foe: esquema({ id: 'n16', type: 'txt', x: 'pos', z: 'pos', y: 'cm', vx: 'vel', vz: 'vel', face: 'ang', alive: 'si', hp: 'n8', maxHp: 'n8', act: 'txt', actT: 'cs', actDur: 'ms', hasCap: 'si', stun: 'tic', invuln: 'tic', of: 's16' }),
  jefe: esquema({ type: 'txt', x: 'pos', z: 'pos', y: 'mm', vx: 'vel', vz: 'vel', r: 'cm', face: 'ang', hp: 'n8', maxHp: 'n8', phase: 'n8', act: 'txt', actT: 'cs', actDur: 'ms', stun: 'ms', invuln: 'tic', vuln: 'si', pres: 'uno' }),
  parte: esquema({ id: 'n16', kind: 'txt', x: 'pos', z: 'pos', r: 'cm', face: 'ang', hp: 'n8', alive: 'si', act: 'txt', actT: 'cs' }),
  tele: esquema({ id: 'n16', kind: 'txt', x: 'pos', z: 'pos', r: 'mm', ang: 'ang', len: 'mm', w: 'mm', t: 'ms', dur: 'ms', on: 'si', by: 's16' }),
  prop: esquema({ id: 'n16', type: 'txt', x: 'pos', z: 'pos', r: 'cm', hp: 'n8', maxHp: 'n8', ang: 'ang', solo: 'txt', t: 'cs' }),
  ola: esquema({ n: 'n16', total: 'n16' }),
  laser: esquema({ st: 'txt', z: 'pos', t: 'ms' }),
  mandala: esquema({ ang: 'ang', w: 'vel', t: 'ms', warn: 'si' }),
  jet: esquema({ x: 'pos', z: 'pos', r: 'mm', t: 'ms', dur: 'ms' }),
  cabra: esquema({ st: 'txt', lane: 's16', dir: 's16', x: 'pos', z: 'pos', vx: 'vel', vz: 'vel', t: 'ms' }),
  prensa: esquema({ st: 'txt', t: 'ms' }),
  banca: esquema({ i: 'n8', x: 'pos', z: 'pos', face: 'ang', cd: 'ms', charge: 'uno' }),
  globo: esquema({ id: 'n16', by: 'n8', x: 'pos', z: 'pos', x0: 'pos', z0: 'pos', t: 'ms', dur: 'ms' }),
};

const lista = (w, l, e) => { w.u8(Math.min(255, l.length)); for (let k = 0; k < l.length && k < 255; k++) e.pon(w, l[k]); };
const sacaLista = (r, e) => { const n = r.u8(), l = []; for (let k = 0; k < n; k++) l.push(e.saca(r)); return l; };
const numeros = (w, l, t) => { w.u8(l.length); for (const x of l) t[0](w, x); };
const sacaNumeros = (r, t) => { const n = r.u8(), l = []; for (let k = 0; k < n; k++) l.push(t[1](r)); return l; };
const EXTRA_PARTE = [['vx', T.vel], ['vz', T.vel], ['k', T.n8], ['ang', T.ang], ['t', T.ms], ['of', T.s16]];
const PELIGROS = [['laser', 0], ['mandala', 0], ['portals', 2], ['jets', 1], ['goat', 0], ['presses', 1]];
const ESQ_PEL = { laser: E.laser, mandala: E.mandala, jets: E.jet, goat: E.cabra, presses: E.prensa };

// ── Foto completa ────────────────────────────────────────────
function completa(S) {
  const w = new Escribe();
  w.u8(COMPLETA);
  E.cab.pon(w, S);
  T.txt[0](w, S.stage);
  w.u8(S.timeLeft === null ? 0 : 1); T.seg[0](w, S.timeLeft || 0);
  T.mm[0](w, S.walls.x1); T.mm[0](w, S.walls.z1);
  // barda: dos celdas por byte, siempre en el mismo lugar
  const P = S.paint;
  if (!P) w.u8(0); else {
    w.u8(1); w.u16(P.w); w.u16(P.h); T.mm[0](w, P.cell); w.u32(P.rev);
    const c = P.cells, n = c.length;
    w.cabe((n + 1) >> 1);
    for (let k = 0; k < n; k += 2) w.b[w.o++] = c[k] | ((k + 1 < n ? c[k + 1] : 0) << 4);
  }
  lista(w, S.players, E.jug);
  numeros(w, S.share, T.dec);
  w.u8(S.teamScore ? 1 : 0); if (S.teamScore) numeros(w, S.teamScore, T.n16);
  w.u8(S.reta ? 1 : 0); if (S.reta) { numeros(w, S.reta.fight, T.n8); numeros(w, S.reta.queue, T.n8); w.u8(S.reta.streak); }
  w.u8(S.gold ? 1 : 0); if (S.gold) E.oro.pon(w, S.gold);
  w.u8(S.hot ? 1 : 0); if (S.hot) E.hot.pon(w, S.hot);
  w.u8(S.ball ? 1 : 0); if (S.ball) E.balon.pon(w, S.ball);
  w.u8(S.drop ? 1 : 0); if (S.drop) E.drop.pon(w, S.drop);
  // peligros de la arena
  const H = S.hazards;
  let b = 0;
  PELIGROS.forEach(([k], i) => { if (H[k] !== undefined) b |= 1 << i; });
  w.u8(b);
  for (const [k, t] of PELIGROS) if (H[k] !== undefined) { if (t === 0) ESQ_PEL[k].pon(w, H[k]); else if (t === 1) lista(w, H[k], ESQ_PEL[k]); else numeros(w, H[k], T.ms); }
  // nivel
  w.u8(S.wave ? 1 : 0); if (S.wave) E.ola.pon(w, S.wave);
  const O = S.objective;
  w.u8(O ? 1 : 0);
  if (O) {
    T.txt[0](w, O.type); w.u16(O.have); w.u16(O.need); T.seg[0](w, O.t);
    w.u8(O.extra ? 1 : 0); if (O.extra) { T.txt[0](w, O.extra.type); w.u16(O.extra.value); w.u16(O.extra.have); w.u8(O.extra.done ? 1 : 0); }
    w.u8(O.step !== undefined ? 1 : 0); if (O.step !== undefined) { T.txt[0](w, O.step); w.u8(O.idx); w.u8(O.total); }
  }
  const R = S.result;
  w.u8(R ? 1 : 0);
  if (R) { w.i16(R.winner); w.i16(R.team); numeros(w, R.order, T.n8); w.u8((R.stars[0] ? 1 : 0) | (R.stars[1] ? 2 : 0) | (R.stars[2] ? 4 : 0)); T.txt[0](w, R.reason); }
  const Q = S.carta;
  w.u8(Q ? 1 : 0);
  if (Q) { w.i16(Q.quien); w.u8(Q.ops.length); for (const o of Q.ops) T.txt[0](w, o); w.u8(Q.sel); T.txt[0](w, Q.id); }
  lista(w, S.props, E.prop);
  lista(w, S.cans, E.lata);
  const B = S.boss;
  w.u8(B ? 1 : 0);
  if (B) {
    E.jefe.pon(w, B);
    w.u8(B.parts.length);
    for (const p of B.parts) {
      E.parte.pon(w, p);
      let m = 0;
      EXTRA_PARTE.forEach(([k], i) => { if (p[k] !== undefined) m |= 1 << i; });
      w.u8(m);
      for (const [k, t] of EXTRA_PARTE) if (p[k] !== undefined) t[0](w, p[k]);
    }
  }
  lista(w, S.foes, E.foe);
  lista(w, S.caps, E.gorra);
  lista(w, S.puddles, E.charco);
  lista(w, S.tele, E.tele);
  lista(w, S.tags, E.tag);
  lista(w, S.banqueta, E.banca);
  lista(w, S.globos, E.globo);
  return w.b.slice(0, w.o);
}

let ultima = null; // última barda leída: de ahí sale `dirty`
const DIRTY = 700;

function lee(b, prev) {
  const r = new Lee(b);
  if (r.u8() !== COMPLETA) throw new Error('foto desconocida');
  const c = E.cab.saca(r), stage = T.txt[1](r);
  const hayT = r.u8(), tl = T.seg[1](r), x1 = T.mm[1](r), z1 = T.mm[1](r);
  const S = {
    tick: c.tick, phase: c.phase, phaseT: c.phaseT, playT: c.playT, matchT: c.matchT, round: c.round, timeLeft: hayT ? tl : null, freeze: c.freeze,
    mode: c.mode, arena: c.arena, points: c.points, stage, walls: { x0: -x1, x1, z0: -z1, z1 }, sudden: c.sudden,
    players: null, caps: null, cans: null, puddles: null, tags: null, drop: null, hazards: {}, gold: null, hot: null, ball: null, paint: null, share: null,
    teamScore: null, reta: null, foes: null, boss: null, tele: null, props: null, objective: null, wave: null, result: null,
    carta: null, banqueta: null, globos: null,
  };
  if (r.u8()) S.paint = barda(r, prev);
  S.players = sacaLista(r, E.jug);
  S.share = sacaNumeros(r, T.dec);
  if (r.u8()) S.teamScore = sacaNumeros(r, T.n16);
  if (r.u8()) S.reta = { fight: sacaNumeros(r, T.n8), queue: sacaNumeros(r, T.n8), streak: r.u8() };
  if (r.u8()) S.gold = E.oro.saca(r);
  if (r.u8()) S.hot = E.hot.saca(r);
  if (r.u8()) S.ball = E.balon.saca(r);
  if (r.u8()) S.drop = E.drop.saca(r);
  const m = r.u8();
  PELIGROS.forEach(([k, t], i) => { if (m & (1 << i)) S.hazards[k] = t === 0 ? ESQ_PEL[k].saca(r) : t === 1 ? sacaLista(r, ESQ_PEL[k]) : sacaNumeros(r, T.ms); });
  if (r.u8()) S.wave = E.ola.saca(r);
  if (r.u8()) {
    const O = S.objective = { type: T.txt[1](r), have: r.u16(), need: r.u16(), t: T.seg[1](r), extra: null };
    if (r.u8()) O.extra = { type: T.txt[1](r), value: r.u16(), have: r.u16(), done: !!r.u8() };
    if (r.u8()) { O.step = T.txt[1](r); O.idx = r.u8(); O.total = r.u8(); }
  }
  if (r.u8()) {
    S.result = { winner: r.i16(), team: r.i16(), order: sacaNumeros(r, T.n8), stars: null, reason: null };
    const e = r.u8(); S.result.stars = [!!(e & 1), !!(e & 2), !!(e & 4)]; S.result.reason = T.txt[1](r);
  }
  if (r.u8()) {
    S.carta = { quien: r.i16(), ops: [], sel: 0, id: null };
    for (let n = r.u8(); n > 0; n--) S.carta.ops.push(T.txt[1](r));
    S.carta.sel = r.u8(); S.carta.id = T.txt[1](r);
  }
  S.props = sacaLista(r, E.prop);
  S.cans = sacaLista(r, E.lata);
  if (r.u8()) {
    const B = S.boss = E.jefe.saca(r); B.parts = [];
    for (let n = r.u8(); n > 0; n--) {
      const p = E.parte.saca(r), q = r.u8();
      EXTRA_PARTE.forEach(([k, t], i) => { if (q & (1 << i)) p[k] = t[1](r); });
      B.parts.push(p);
    }
  }
  S.foes = sacaLista(r, E.foe);
  S.caps = sacaLista(r, E.gorra);
  S.puddles = sacaLista(r, E.charco);
  S.tele = sacaLista(r, E.tele);
  S.tags = sacaLista(r, E.tag);
  S.banqueta = sacaLista(r, E.banca);
  S.globos = sacaLista(r, E.globo);
  return S;
}

/** La barda y su lista `dirty`: qué cambió desde la foto anterior, con la misma regla que en la simulación. */
function barda(r, prev) {
  const w = r.u16(), h = r.u16(), cell = T.mm[1](r), rev = r.u32(), n = w * h, cells = new Uint8Array(n), b = r.b;
  for (let k = 0; k < n; k += 2) { const q = b[r.o++]; cells[k] = q & 15; if (k + 1 < n) cells[k + 1] = q >> 4; }
  const a = prev && prev.paint ? prev.paint : ultima;
  let dirty = [];
  if (a && a.w === w && a.h === h && rev >= a.rev && rev - a.rev <= DIRTY) {
    const d = rev - a.rev;
    let c = 0;
    if (d > 0) for (let k = 0; k < n; k++) if (a.cells[k] !== cells[k]) { dirty.push(k); c++; }
    // una celda que cambió dos veces cuenta doble en `rev`: se repite para que la cuenta cuadre
    if (c > d) dirty = []; else { const u = dirty.length ? dirty[0] : 0; while (c < d) { dirty.push(u); c++; } dirty = a.dirty.slice(-(DIRTY - Math.min(DIRTY, d))).concat(dirty); }
  }
  ultima = { w, h, cell, rev, cells, dirty };
  return ultima;
}

// ── Diferencias (opcional: la red trae las suyas) ────────────
const suma = (b) => { let h = 2166136261; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); return h >>> 0; };

function resta(base, act) {
  const w = new Escribe();
  w.u8(DIFERENCIA); w.u32(suma(base)); w.u32(act.length);
  let i = 0, ult = 0;
  const vi = (x) => { while (x > 127) { w.u8((x & 127) | 128); x >>>= 7; } w.u8(x); };
  while (i < act.length) {
    if (i < base.length && act[i] === base[i]) { i++; continue; }
    const a = i; let fin = i + 1;
    for (i = fin; i < act.length && i - fin < 3; i++) if (i >= base.length || act[i] !== base[i]) fin = i + 1;
    vi(a - ult); vi(fin - a); w.cabe(fin - a); w.b.set(act.subarray(a, fin), w.o); w.o += fin - a;
    ult = fin; i = fin;
  }
  return w.b.slice(0, w.o);
}

function sumaDif(base, dif) {
  const r = new Lee(dif); r.u8();
  if (!base || r.u32() !== suma(base)) throw new Error('falta la base');
  const n = r.u32(), out = new Uint8Array(n);
  out.set(base.subarray(0, Math.min(n, base.length)));
  let i = 0;
  const vi = () => { let x = 0, s = 0, c; do { c = r.u8(); x |= (c & 127) << s; s += 7; } while (c & 128); return x >>> 0; };
  while (r.o < dif.length) { i += vi(); const k = vi(); if (i + k > n) throw new Error('foto cortada'); out.set(dif.subarray(r.o, r.o + k), i); r.o += k; i += k; }
  return out;
}

/** @param state estado de la partida · @param base (opcional) bytes de una foto completa que el otro YA tiene */
export function encodeState(state, base = null) {
  const f = completa(state);
  if (!base || base[0] !== COMPLETA) return f;
  const d = resta(base, f);
  return d.length < f.length ? d : f;
}

/** @param prev estado anterior (solo para calcular paint.dirty) · @param base bytes completos si la foto es diferencia */
export function decodeState(bytes, prev = null, base = null) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return lee(b[0] === DIFERENCIA ? sumaDif(base, b) : b, prev);
}

/** Bytes de la foto completa que resulta de aplicar una diferencia (para usarla luego como base). */
export const fotoCompleta = (bytes, base = null) => (bytes[0] === DIFERENCIA ? sumaDif(base, bytes) : bytes);
