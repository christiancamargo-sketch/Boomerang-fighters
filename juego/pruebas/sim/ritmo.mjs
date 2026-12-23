// ─────────────────────────────────────────────────────────────
// RITMO: el medidor general. Juega cientos de partidas con las reglas que trae la app de fábrica
// y dice si hay tensión, remontadas, muertes injustas, algo que domine o bots atorados.
//
//   node pruebas/sim/ritmo.mjs                          todo (≈ 3 min con 2 hilos)
//   node pruebas/sim/ritmo.mjs ritmo gorrazo 2,4 20     una sección, unos modos, unos tamaños, partidas por cancha
//   secciones: ritmo · justo · tension · parejo · bots · novato · copa
//   HILOS=1 usa un solo núcleo · CADA=2 divide las partidas entre 2 · JSON=ruta guarda el resumen
//
// Casi todo se mide con bots iguales («Normal»): así cualquier ventaja viene del juego y no de quien lo maneja.
// Los renglones con ⚠ se salen de la meta (METAS, abajo).
// ─────────────────────────────────────────────────────────────
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { createMatch, ARENAS, ARENA_IDS, CARTA_IDS, POWERUPS, TUNING } from '../../src/sim/index.js';
import { GENIO } from '../../src/sim/genios.js';
import { COPA } from '../../src/datos/textos.js';

const NIV = ['facil', 'normal', 'dificil', 'experto'], CHARS = Object.keys(GENIO).filter((c) => c !== 'generico');
const POR_RONDAS = ['gorrazo', 'equipos', 'lata', 'reta', 'diario'], TODOS = ['gorrazo', 'equipos', 'lata', 'dorada', 'pinta', 'reta', 'cascarita', 'diario'];
/** Puntos que propone la app según cuánta gente juega. */
const PUNTOS = { gorrazo: (n) => (n > 5 ? 3 : 5), equipos: () => 5, lata: () => 8, dorada: () => 30, pinta: () => 90, reta: () => 3, cascarita: () => 3, diario: () => 5 };
const MINIMO = { lata: 3, cascarita: 2 };
export const METAS = {
  ronda: { 2: [6, 16], 3: [7, 18], 4: [8, 20], 6: [8, 24], 8: [8, 26] }, // s, mediana
  partida: [60, 330],      // s, mediana de lo que dura de verdad (con cuentas, cartas y festejos)
  relampago: 0.08,         // rondas que acaban en menos de 3 s
  temprano: 0.04,          // KO en los primeros 2 s
  renacer: 1.15,           // caer a menos de 2.5 s de reaparecer / lo que tocaría en 2.5 s cualquiera de esa partida
  puntoDePartida: 0.45,    // partidas donde dos o más estuvieron a un paso de ganar (entre dos bandos, lo que daría una moneda: ahí 0.45 es imposible)
  salida: [0.72, 1.3],     // gana / lo que le tocaría, por punto de salida
  gorraDirecta: 0.62,      // que un solo golpe no sea todo el juego
  quieto: 0.03,            // ratos de 2 s sin moverse
};

const semilla = (s) => { let r = (s ^ 0x5bd1e995) >>> 0; return () => { r = (Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return ((r ^ (r >>> 13)) >>> 0) / 4294967296; }; };

// ── Una persona nueva ────────────────────────────────────────
/**
 * Así juega quien agarra el control por primera vez: camina hacia alguien, tira a toques casi sin cargar, no desvía,
 * a veces se hace a un lado, tarda medio segundo en darse cuenta de las cosas y de vez en cuando se queda viendo.
 */
export class Novato {
  constructor(m, i, azar, op = {}) { this.m = m; this.i = i; this.az = azar; this.op = { reac: 0.48, error: 0.3, dodge: 0.3, cada: [0.7, 1.9], ...op }; this.t = 0; this.sig = 1; this.cam = 0; this.x = 0; this.z = 0; this.car = 0; this.visto = null; this.ido = 0; this.o = { mx: 0, mz: 0, ax: 0, az: 0, fire: false, dash: false, hit: false, call: false }; }
  piensa() {
    const m = this.m, S = m.state, s = S.players[this.i], o = this.o, R = (a, b) => a + (b - a) * this.az(), e = m.esc;
    o.fire = o.dash = o.hit = o.call = false; o.ax = o.az = 0;
    if (S.phase !== 'play' || !s.alive) { o.mx = o.mz = 0; this.car = 0; this.visto = null; return o; }
    this.t += 1 / 60;
    if (this.ido > 0) { this.ido -= 1 / 60; o.mx = o.mz = 0; return o; }
    let r = null, rd = 99;
    for (const p of S.players) if (p.alive && m.rival(this.i, p.i)) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < rd) { rd = d; r = p; } }
    if (this.op.dora !== 0 && S.gold && S.gold.holder >= 0 && S.gold.holder !== this.i) { r = S.players[S.gold.holder]; rd = Math.hypot(r.x - s.x, r.z - s.z); } // la dorada brilla: hasta quien nunca ha jugado va contra quien la trae
    if (this.t > this.cam) { // hacia dónde: más o menos al rival (o a la dorada), con rodeos
      this.cam = this.t + R(0.4, 1.1);
      if (this.az() < 0.06) { this.ido = R(0.3, 0.8); return o; }
      const B = S.ball && S.ball.st === 'juego' ? S.ball : null, q = s.team ? -1 : 1, g = S.gold && !s.gold ? S.gold : null, a = B ? Math.atan2(B.z - s.z, B.x - (Math.hypot(B.x - s.x, B.z - s.z) > 1.9 || (B.x - s.x) * q < 0 ? q * 1.5 : 0) - s.x) + R(-0.35, 0.35) : g ? Math.atan2(g.z - s.z, g.x - s.x) + R(-0.5, 0.5) : r ? Math.atan2(r.z - s.z, r.x - s.x) + (s.gold || s.hasCap === false ? Math.PI + R(-1, 1) : rd > 5 ? R(-0.9, 0.9) : R(0.9, 2.2) * (this.az() < 0.5 ? -1 : 1)) : R(0, 6.28);
      this.x = Math.cos(a); this.z = Math.sin(a);
    }
    if (e.distVacio(s.x + this.x * 1.6, s.z + this.z * 1.6) < 0.4 && this.az() < 0.5) { const a = Math.atan2(this.z, this.x) + 1.4; this.x = Math.cos(a); this.z = Math.sin(a); this.cam = this.t + 0.35; }
    for (const T of S.tele) if (m.enAviso(T, s.x, s.z, 0.5) && T.t > this.op.reac) { const a = Math.atan2(s.z - T.z, s.x - T.x); this.x = Math.cos(a); this.z = Math.sin(a); this.cam = this.t + 0.3; }
    if (m.peligros.riesgo(s.x, s.z, 0.5) > 0) { if (!this.miedo) this.miedo = this.t + this.op.reac; if (this.t > this.miedo) { for (let k = 0; k < 8; k++) { const a = k * 0.785, x = s.x + Math.cos(a) * 1.8, z = s.z + Math.sin(a) * 1.8; if (!m.peligros.riesgo(x, z, 0.5) && e.libre(x, z, 0.4, 0)) { this.x = Math.cos(a); this.z = Math.sin(a); this.cam = this.t + 0.3; break; } } } } else this.miedo = 0;
    o.mx = this.x; o.mz = this.z;
    // una gorra que viene: a veces reacciona
    let ven = null;
    for (const c of S.caps) if (c.st !== 'ground' && (c.st === 'deflect' ? c.by : c.owner) !== this.i && m.rival(c.st === 'deflect' ? c.by : c.owner, this.i)) { const dx = s.x - c.x, dz = s.z - c.z, d = Math.hypot(dx, dz), v = Math.hypot(c.vx, c.vz); if (v > 4 && d < 7 && (dx * c.vx + dz * c.vz) / d / v > 0.95) { ven = c; break; } }
    if (ven && !this.visto) this.visto = { t: this.t + this.op.reac * R(0.75, 1.3), si: this.az() < this.op.dodge }; else if (!ven) this.visto = null;
    if (this.visto && this.visto.si && this.t > this.visto.t) { const l = Math.hypot(ven.vx, ven.vz); o.mx = -ven.vz / l; o.mz = ven.vx / l; o.dash = s.dashCd <= 0; this.visto.si = false; this.x = o.mx; this.z = o.mz; this.cam = this.t + 0.3; return o; }
    if (S.ball && Math.hypot(S.ball.x - s.x, S.ball.z - s.z) < 2 && (S.ball.x - s.x) * (s.team ? -1 : 1) > 0 && this.az() < 0.08) { const b = Math.atan2(S.ball.z - s.z, S.ball.x - s.x); o.ax = Math.cos(b); o.az = Math.sin(b); o.hit = true; return o; }
    if (!r) return o;
    const a = Math.atan2(r.z - s.z, r.x - s.x);
    if (rd < 2.1 && this.az() < 0.06) { o.ax = Math.cos(a); o.az = Math.sin(a); o.hit = true; return o; }
    if (!s.hasCap) { if (this.az() < 0.012) o.fire = !this.fz; this.fz = o.fire; this.car = 0; return o; }
    this.fz = false;
    if (this.car > 0) { this.car -= 1 / 60; o.ax = Math.cos(this.ap); o.az = Math.sin(this.ap); o.fire = this.car > 0; if (!o.fire) this.sig = this.t + R(...this.op.cada); return o; }
    if (this.t > this.sig && rd < 9.5 && !s.gold) { this.car = R(0.06, 0.4); this.ap = a + (this.az() + this.az() + this.az() - 1.5) / 1.5 * 1.7 * this.op.error; }
    return o;
  }
}

// ── Una partida con lupa ─────────────────────────────────────
const PELIGRO = new Set(['zap', 'drop', 'embestida', 'prensa', 'vacio', 'trituradora']);
const EMPATE = 1e-6;

/** cfg: { modo, n, arena, k (número de partida), dif: id | lista | 'mezcla', reglas, puntos, novatos: [i…] } → resumen chico en JSON */
export function juega(cfg) {
  const { modo, n, arena, k = 0 } = cfg, seed = 7001 + k * 97 + n * 13, az = semilla(seed), bolsa = [...CHARS];
  const chars = Array.from({ length: n }, () => bolsa.splice((az() * bolsa.length) | 0, 1)[0]);
  const dif = Array.from({ length: n }, (_, i) => (Array.isArray(cfg.dif) ? cfg.dif[i % cfg.dif.length] : cfg.dif === 'mezcla' ? NIV[(i + k) % 4] : cfg.dif || 'normal'));
  const eqs = modo === 'equipos' || modo === 'cascarita', nov = cfg.novatos || [];
  const reglas = { ...(modo === 'gorrazo' ? { cartas: true } : {}), ...(['gorrazo', 'equipos', 'lata'].includes(modo) && n >= 3 ? { banqueta: true } : {}), ...(cfg.reglas || {}) };
  const puntos = cfg.puntos || PUNTOS[modo](n);
  const m = createMatch({ mode: modo, arena, seed, points: puntos, rules: reglas, slots: chars.map((char, i) => ({ kind: nov.includes(i) ? 'human' : 'bot', char, difficulty: dif[i], team: eqs ? i % 2 : undefined })) });
  const S = m.state, gente = nov.map((i) => [i, new Novato(m, i, az, cfg.novato)]), ent = [], sp = m.esc.def.spawns;
  const equipos = !!S.teamScore, bandos = equipos ? S.teamScore.length : n, de = (i) => (equipos ? S.players[i].team : i);
  const vale = () => (modo === 'pinta' ? [...S.share] : equipos ? [...S.teamScore] : S.players.map((p) => (modo === 'reta' ? p.wins : p.score)));
  const R = { modo, n, arena, dif, chars, puntos, bandos, rondas: [], ko: [], tabla: [], t: 0, gana: -1, orden: [], raz: '', cartas: 0, latas: {}, tiros: {}, golpes: 0, empuja: 0, avienta: 0, regresa: 0, quieto: 0, ratos: 0, maxQuieto: 0, vivo: 0, espera: [], renace: 0, sinFin: false };
  let ro = null, tick = 0, pdp = new Set(), sal = [], tomo = null, naces = new Array(n).fill(-1), vuelo = {}, avisos = [], cayo = {}, carta = null; const an = S.players.map(() => ({ x: 0, z: 0, t: -1, x0: 0, z0: 0, t0: 0 }));
  const cerca = () => { // ¿quién ganaría si le sale bien lo que sigue?
    const v = vale();
    if (modo === 'reta') S.players.forEach((p) => { if (p.streak >= 2) pdp.add(p.i); });
    else if (modo === 'pinta') { if (S.timeLeft < 12) { const mx = Math.max(...v); v.forEach((x, q) => { if (x >= mx - 4) pdp.add(q); }); } } else if (modo === 'dorada') v.forEach((x, q) => { if (x >= puntos * 0.8) pdp.add(q); });
    else if (modo === 'cascarita') { v.forEach((x, q) => { if (x >= puntos - 1) pdp.add(q); }); if (S.timeLeft !== null && S.timeLeft < 15 && Math.abs(v[0] - v[1]) <= 1) { pdp.add(0); pdp.add(1); } } else v.forEach((x, q) => { if (x >= puntos - (modo === 'lata' ? 2 : 1)) pdp.add(q); });
  };
  while (S.phase !== 'matchEnd' && tick < 60 * 60 * 25) {
    for (const [i, q] of gente) ent[i] = q.piensa();
    m.step(ent); tick++;
    const play = S.phase === 'play';
    if (play && (!ro || ro.r !== S.round)) { // empieza una ronda
      ro = { r: S.round, d: 0, w: -1, carta: S.carta ? S.carta.id : null, de: S.carta ? S.carta.quien : -1 };
      sal = S.players.map((p) => { let b = -1, bd = 1; sp.forEach(([x, z], q) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = q; } }); return p.benched ? -1 : b; });
      tomo = S.players.map(() => []); naces.fill(-1); avisos = [];
    }
    if (play) for (const p of S.players) { // ¿se mueven? ratos de 2 s
      const a = an[p.i];
      if (!p.alive || p.benched) { a.t = -1; a.t0 = tick; a.x0 = p.x; a.z0 = p.z; continue; }
      if (a.t < 0) { a.t = tick; a.x = p.x; a.z = p.z; a.max = 0; a.t0 = tick; a.x0 = p.x; a.z0 = p.z; }
      R.vivo += 1 / 60; a.max = Math.max(a.max, Math.hypot(p.x - a.x, p.z - a.z));
      if (tick - a.t >= 120) { if (!nov.includes(p.i)) { R.ratos++; if (a.max < 0.4) R.quieto++; } a.t = -1; }
      if (Math.hypot(p.x - a.x0, p.z - a.z0) > 0.8) { a.x0 = p.x; a.z0 = p.z; a.t0 = tick; } else if (!nov.includes(p.i)) R.maxQuieto = Math.max(R.maxQuieto, (tick - a.t0) / 60);
    }
    if (play && !POR_RONDAS.includes(modo) && tick % 60 === 0) { R.tabla.push(vale()); cerca(); }
    for (const e of m.takeEvents()) switch (e.e) {
      case 'throw': if (e.i < n) { vuelo[e.i] = { t: S.playT, x: e.x, z: e.z, pw: e.power, v: S.players.map((p) => [p.x, p.z]) }; const q = e.power || 'nada'; (R.tiros[q] ||= [0, 0])[0]++; } break;
      case 'hit': R.golpes++; break;
      case 'shove': if (e.what === 0) R.empuja++; else if (e.what === 1) R.avienta++; break;
      case 'deflect': if (e.i < n && e.ret) R.regresa++; vuelo[e.i] = { t: S.playT, x: e.x, z: e.z, pw: null, v: S.players.map((p) => [p.x, p.z]) }; break;
      case 'canTake': (R.latas[e.type] ||= { n: 0, ko: 0, gana: 0, r: 0, para: 0 }).n++; if (tomo && !tomo[e.i].includes(e.type)) tomo[e.i].push(e.type); break;
      case 'shieldBreak': if (R.latas.bordado && !(ro && ro.carta)) R.latas.bordado.para++; break;
      case 'laser': case 'press': case 'gore': case 'dropWarn': if (e.st === 'warn' || e.e === 'dropWarn') avisos.push({ c: { laser: 'zap', press: 'prensa', gore: 'embestida', dropWarn: 'drop' }[e.e], t: S.playT }); break;
      case 'respawn': naces[e.i] = S.playT; R.renace++; break;
      case 'cartaElige': carta = { q: e.quien, id: e.id }; R.cartas++; break;
      case 'ko': {
        const f = e.by >= 0 && e.by < n ? vuelo[e.by] : null, deGorra = ['gorrazo', 'deRegreso', 'deBanda', 'teLaRegreso', 'tiraje', 'splash', 'truena'].includes(e.cause);
        const q = { c: e.cause, p: e.by >= 0, t: S.playT, s: sal[e.v] ?? -1, nace: naces[e.v] >= 0 ? S.playT - naces[e.v] : -1 };
        if (f && deGorra) {
          q.vuela = S.playT - f.t; q.lejos = Math.hypot(e.x - f.x, e.z - f.z); const [vx] = f.v[e.v]; // en celular parado la cámara sigue a uno y se asoma hasta 2.6 m
          q.fuera = Math.abs(f.x - Math.max(-8.4, Math.min(8.4, vx + Math.max(-2.6, Math.min(2.6, (f.x - vx) * 0.4))))) > 6.2;
          if (f.pw || e.cause === 'tiraje') { const w = f.pw || 'serigrafia'; if (R.tiros[w]) R.tiros[w][1]++; if (R.latas[w]) R.latas[w].ko++; } else (R.tiros.nada ||= [0, 0])[1]++;
        }
        if (PELIGRO.has(e.cause)) { const a = avisos.filter((x) => x.c === e.cause).pop(); if (a) q.aviso = S.playT - a.t; }
        R.ko.push(q); if (!m.modo.respawn) cayo[e.v] = tick; break;
      }
      case 'roundEnd': {
        if (!POR_RONDAS.includes(modo)) break;
        for (const i in cayo) { R.espera.push((tick - cayo[i]) / 60); delete cayo[i]; }
        ro.d = S.playT; ro.w = e.winner; ro.raz = e.reason; ro.sal = [...sal]; ro.sud = S.sudden; ro.q = carta ? de(carta.q) : -1; ro.id = carta ? carta.id : null; carta = null;
        ro.u = R.tabla.length ? (() => { const v = R.tabla[R.tabla.length - 1], mn = Math.min(...v); return v.map((x, i) => (x - mn < EMPATE ? i : -1)).filter((x) => x >= 0); })() : [];
        ro.wb = e.winner >= 0 ? de(e.winner) : -1;
        if (tomo) tomo.forEach((l, i) => l.forEach((t) => { R.latas[t].r++; if (e.winner >= 0 && de(e.winner) === de(i)) R.latas[t].gana++; }));
        R.rondas.push(ro); R.tabla.push(vale()); if (!S.result) cerca(); break;
      }
      default:
    }
  }
  R.t = tick / 60; R.sinFin = S.phase !== 'matchEnd'; R.pdp = pdp.size;
  if (S.result) { R.gana = de(S.result.winner); R.persona = S.result.winner; R.raz = S.result.reason; R.orden = S.result.order; }
  R.fin = vale(); R.kos = S.players.map((p) => p.kos);
  if (!POR_RONDAS.includes(modo)) R.tabla.push(R.fin);
  return R;
}

// ── Cuentas ──────────────────────────────────────────────────
const cuantil = (l, p) => { if (!l.length) return 0; const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const media = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const pc = (x, d = 0) => `${(100 * x).toFixed(d)} %`;
const plano = (l, f) => l.flatMap(f);
const grupo = (l, f) => { const g = new Map(); for (const x of l) { const k = f(x); if (!g.has(k)) g.set(k, []); g.get(k).push(x); } return g; };

/** Qué tan reñida estuvo: cambios de líder, si el primero en ganar ya ganó todo y cuánto remonta quien va hasta abajo. */
export function tension(P) {
  const o = { cambios: [], pdp: 0, primera: 0, primeraN: 0, ultimo: 0, ultimoN: 0, justo: 0, margen: [], lider: 0, liderN: 0 };
  for (const r of P) {
    if (r.gana < 0) continue;
    if (r.pdp >= 2) o.pdp++;
    let lid = -1, c = 0;
    for (const v of r.tabla) { const mx = Math.max(...v), w = v.filter((x) => mx - x < EMPATE).length === 1 ? v.indexOf(mx) : -1; if (w >= 0 && w !== lid) { if (lid >= 0) c++; lid = w; } }
    o.cambios.push(c);
    const p0 = r.rondas.find((x) => x.wb >= 0);
    if (p0) { o.primeraN++; if (p0.wb === r.gana) o.primera++; }
    // a la mitad: por rondas, cuando alguien junta la mitad de los puntos; en los de reloj, a la mitad del tiempo
    let v = null;
    if (r.rondas.length) { const meta = r.modo === 'reta' ? 2 : Math.ceil(r.puntos / 2); v = r.tabla.find((q) => Math.max(...q) >= meta); if (v === r.tabla[r.tabla.length - 1]) v = null; } else v = r.tabla[Math.floor(r.tabla.length / 2)];
    if (v) { const mn = Math.min(...v), mx = Math.max(...v); if (mx - mn > EMPATE) { const l = v.map((x, i) => (x - mn < EMPATE ? i : -1)).filter((i) => i >= 0), a = v.map((x, i) => (mx - x < EMPATE ? i : -1)).filter((i) => i >= 0); o.ultimoN++; o.justo += l.length / r.bandos; if (l.includes(r.gana)) o.ultimo++; o.liderN += 1; if (a.includes(r.gana)) o.lider += 1; } }
    const f = [...r.fin].sort((a, b) => b - a); o.margen.push((f[0] - (f[1] ?? 0)) / (r.modo === 'pinta' ? 100 : r.puntos));
  }
  const N = P.filter((r) => r.gana >= 0).length || 1;
  return { n: N, pdp: o.pdp / N, cambios: media(o.cambios), sinCambio: o.cambios.filter((c) => !c).length / N, primera: o.primeraN ? o.primera / o.primeraN : null, ultimo: o.ultimoN ? o.ultimo / o.ultimoN : 0, justo: o.ultimoN ? o.justo / o.ultimoN : 0, lider: o.liderN ? o.lider / o.liderN : 0, margen: media(o.margen) };
}

/** Lo mismo si cada ronda fuera un volado parejo: dice si el juego favorece a quien ya va ganando (o al revés). */
const volados = new Map();
function volado(n, meta) {
  const c = `${n}/${meta}`; if (volados.has(c)) return volados.get(c);
  const az = semilla(n * 100 + meta), N = 20000, mitad = Math.ceil(meta / 2); let pr = 0, u = 0, un = 0, dos = 0;
  for (let k = 0; k < N; k++) { const v = new Array(n).fill(0); let p = -1, l = null; for (;;) { const w = (az() * n) | 0; if (p < 0) p = w; v[w]++; if (v[w] >= meta) { if (p === w) pr++; if (l) { un++; if (l.includes(w)) u++; } if (v.filter((x) => x >= meta - 1).length > 1) dos++; break; } if (!l && v[w] >= mitad) { const mn = Math.min(...v); l = v.map((x, i) => (x === mn ? i : -1)).filter((i) => i >= 0); } } }
  const r = { primera: pr / N, ultimo: un ? u / un : 0, dos: dos / N }; volados.set(c, r); return r;
}

// ── Tablas ───────────────────────────────────────────────────
const RES = {};
let malas = 0;
const mal = (b) => { if (b) malas++; return b ? ' ⚠' : ''; };
function tabla(titulo, cab, filas) {
  const T = [cab, ...filas].map((f) => f.map(String)), w = cab.map((_, i) => Math.max(...T.map((f) => (f[i] ?? '').length)));
  console.log(`\n${titulo}`);
  T.forEach((f, k) => { console.log(f.map((x, i) => (i ? x.padStart(w[i]) : x.padEnd(w[i]))).join('  ')); if (!k) console.log(w.map((x) => '─'.repeat(x)).join('  ')); });
}

function pintaRitmo(P) {
  const F = [];
  for (const [k, l] of grupo(P, (r) => `${r.modo} ${r.n}`)) {
    const n = l[0].n, D = plano(l, (r) => r.rondas.map((x) => x.d)), T = l.map((r) => r.t), med = cuantil(D, 0.5), rel = D.filter((d) => d < 3).length / (D.length || 1), M = METAS.ronda[n], W = plano(l, (r) => r.espera), emp = plano(l, (r) => r.rondas).filter((x) => x.w < 0).length / (D.length || 1), sud = plano(l, (r) => r.rondas).filter((x) => x.sud).length / (D.length || 1);
    const t = cuantil(T, 0.5), nor = l[0].modo !== 'lata';
    RES[`ritmo ${k}`] = { ronda: med, relampago: rel, partida: t };
    F.push([k, l.length, ...(D.length ? [cuantil(D, 0.1).toFixed(1), med.toFixed(1) + mal(nor && (med < M[0] || med > M[1])), cuantil(D, 0.9).toFixed(1), Math.max(...D).toFixed(0), pc(rel) + mal(nor && rel > METAS.relampago), pc(emp), pc(sud), cuantil(l.map((r) => r.rondas.length), 0.5)] : ['', '', '', '', '', '', '', '']), cuantil(T, 0.1).toFixed(0), t.toFixed(0) + mal(t < METAS.partida[0] || t > METAS.partida[1]), cuantil(T, 0.9).toFixed(0), W.length ? cuantil(W, 0.5).toFixed(1) : '', l.filter((r) => r.sinFin).length || '']);
  }
  tabla('RITMO (segundos)', ['modo y gente', 'part.', 'ronda p10', 'p50', 'p90', 'máx', '< 3 s', 'empate', 'muerte súb.', 'rondas', 'partida p10', 'p50', 'p90', 'espera fuera', 'sin fin'], F);
}

function pintaJusto(P) {
  const F = [];
  for (const [k, l] of grupo(P, (r) => `${r.modo} ${r.n}`)) {
    const K = plano(l, (r) => r.ko), N = K.length || 1, tem = K.filter((q) => q.t < 2 && q.nace < 0).length / N, solo = K.filter((q) => PELIGRO.has(q.c) && !q.p).length / N, gor = K.filter((q) => q.vuela !== undefined), rena = l.reduce((a, r) => a + r.renace, 0), rec = K.filter((q) => q.nace >= 0 && q.nace < 2.5).length, vivos = l.reduce((a, r) => a + r.vivo, 0), toca = 1 - Math.exp(-2.5 * K.length / (vivos || 1)), rel = rena ? rec / rena / toca : 0;
    RES[`justo ${k}`] = { temprano: tem, renacer: rel };
    const enR = plano(l, (r) => r.rondas).length;
    F.push([k, N, pc(tem, 1) + mal(tem > METAS.temprano), enR ? pc(K.filter((q) => q.t < 2).length / enR, 1) : '', rena ? `${pc(rec / rena, 1)} (×${rel.toFixed(2)})${mal(rel > METAS.renacer)}` : '', pc(solo, 1), pc(gor.filter((q) => q.vuela < 0.22).length / (gor.length || 1)), pc(gor.filter((q) => q.fuera).length / (gor.length || 1), 1), cuantil(gor.map((q) => q.lejos), 0.5).toFixed(1)]);
  }
  tabla('MUERTES INJUSTAS', ['modo y gente', 'KO', 'antes de 2 s', 'por ronda', 'recién vuelto (× lo normal)', 'peligro solo', 'gorra < 0.22 s', 'fuera de vista*', 'tiro desde (m)'], F);
  console.log('* celular parado: quien tiró no salía en pantalla. Acostado o en la tele la cámara siempre abarca a todos.');
  const C = []; // de qué caen quienes caen temprano o recién vueltos
  for (const [k, l] of grupo(P, (r) => r.modo)) { const K = plano(l, (r) => r.ko).filter((q) => (q.nace >= 0 ? q.nace < 2.5 : q.t < 2)); if (K.length < 5) continue; const g = [...grupo(K, (q) => q.c)].sort((a, b) => b[1].length - a[1].length).slice(0, 5); C.push([k, K.length, g.map(([c, x]) => `${c} ${Math.round(100 * x.length / K.length)}`).join(' · '), cuantil(K.filter((q) => q.lejos !== undefined).map((q) => q.lejos), 0.5).toFixed(1)]); }
  if (C.length) tabla('KO de recién salidos (antes de 2 s, o a menos de 2.5 s de volver)', ['modo', 'KO', 'causas %', 'tiro desde (m)'], C);
  const G = [];
  for (const c of ['zap', 'drop', 'embestida', 'prensa']) { const K = plano(P, (r) => r.ko.filter((q) => q.c === c)); if (K.length) { const a = K.map((q) => q.aviso ?? 9); G.push([c, K.length, cuantil(a, 0).toFixed(2), cuantil(a, 0.5).toFixed(2), pc(K.filter((q) => q.p).length / K.length)]); } }
  if (G.length) tabla('TRAMPAS: cuánto llevaban avisando', ['causa', 'KO', 'mín s', 'mediana s', 'empujado por alguien'], G);
}

function pintaTension(P, titulo = 'TENSIÓN') {
  const F = [];
  for (const [k, l] of grupo(P, (r) => `${r.modo} ${r.n}${r.etq ? ` ${r.etq}` : ''}`)) {
    const t = tension(l); RES[`tension ${k}`] = t;
    const V = ['gorrazo', 'equipos', 'diario'].includes(l[0].modo) ? volado(l[0].bandos, l[0].puntos) : null;
    F.push([k, l.length, pc(t.pdp) + mal(t.pdp < (V ? Math.min(METAS.puntoDePartida, V.dos * 0.85) : METAS.puntoDePartida)), V ? pc(V.dos) : '', t.cambios.toFixed(1), pc(t.sinCambio), t.primera === null ? '' : pc(t.primera), V ? pc(V.primera) : '', pc(t.ultimo), V ? pc(V.ultimo) : '', pc(t.lider), pc(t.margen)]);
  }
  tabla(titulo, ['modo y gente', 'part.', '2+ a un paso', '(volado)', 'cambios de líder', 'sin cambios', 'gana 1.ª → todo', '(volado)', 'último a la mitad gana', '(volado)', 'líder a la mitad gana', 'ventaja final'], F);
  console.log('(volado) = lo mismo si cada ronda se decidiera con una moneda pareja. Peor que eso = quien va ganando se despega solo.');
}

const ARMAS = { 'gorra directa': ['gorrazo'], 'de regreso': ['deRegreso'], 'de banda': ['deBanda'], 'te la regreso': ['teLaRegreso'], 'golpe (zaz)': ['zaz'], 'latas': ['tiraje', 'splash'], 'hueco': ['vacio', 'trituradora'], 'trampa': ['zap', 'drop', 'embestida', 'prensa'], 'carta': ['truena'] };
function pintaParejo(P) {
  const L = P.filter((r) => ['gorrazo', 'equipos', 'reta', 'diario'].includes(r.modo));
  { // salidas (solo todos contra todos)
    const F = [];
    for (const a of ARENA_IDS) {
      const g = new Array(8).fill(0), j = new Array(8).fill(0), e = new Array(8).fill(0);
      for (const r of L) if (r.arena === a && r.modo === 'gorrazo') for (const o of r.rondas) { if (o.w < 0) continue; const v = o.sal.filter((s) => s >= 0).length; o.sal.forEach((s, i) => { if (s < 0) return; j[s] += 1 / v; if (o.w === i) g[s]++; }); }
      for (const r of L) if (r.arena === a && r.modo === 'gorrazo') for (const q of r.ko) if (q.t < 3 && q.s >= 0) e[q.s]++;
      F.push([a, ...g.map((x, s) => (j[s] > 25 ? (x / j[s]).toFixed(2) + mal(x / j[s] < METAS.salida[0] || x / j[s] > METAS.salida[1]) : '·')), e.join(' ')]);
    }
    tabla('SALIDAS en gorrazo: ganadas / las que tocaban (1.00 = parejo)', ['cancha', ...[0, 1, 2, 3, 4, 5, 6, 7].map((s) => `#${s}`), 'KO antes de 3 s por salida'], F);
  }
  { // canchas
    const F = [];
    for (const [a, l] of grupo(L.filter((r) => r.modo === 'gorrazo'), (r) => r.arena)) {
      const D = plano(l, (r) => r.rondas.map((x) => x.d)), D2 = plano(l.filter((r) => r.n === 2), (r) => r.rondas.map((x) => x.d)), K = plano(l, (r) => r.ko), N = K.length || 1, t = tension(l);
      F.push([a, cuantil(D2, 0.5).toFixed(1), cuantil(D, 0.5).toFixed(1), cuantil(D, 0.9).toFixed(1), pc(D.filter((d) => d < 3).length / D.length), ...Object.values(ARMAS).slice(0, 8).map((cs) => pc(K.filter((q) => cs.includes(q.c)).length / N)), pc(t.pdp)]);
    }
    tabla('CANCHAS en gorrazo', ['cancha', 'ronda de 2', 'ronda p50', 'p90', '< 3 s', ...Object.keys(ARMAS).slice(0, 8), '2+ a un paso'], F);
  }
  { // armas
    const F = [];
    for (const [k, l] of grupo(L, (r) => `${r.modo} ${r.n}`)) { const K = plano(l, (r) => r.ko), N = K.length || 1; F.push([k, ...Object.entries(ARMAS).map(([q, cs]) => { const x = K.filter((e) => cs.includes(e.c)).length / N; return pc(x) + mal(q === 'gorra directa' && x > METAS.gorraDirecta); })]); }
    tabla('ARMAS: de qué cae la gente', ['modo y gente', ...Object.keys(ARMAS)], F);
    const s = (f) => L.reduce((a, r) => a + f(r), 0), ko = (c) => s((r) => r.ko.filter((q) => q.c === c).length);
    console.log(`acierto: tiro ${pc(s((r) => (r.tiros.nada || [0, 0])[1]) / s((r) => (r.tiros.nada || [0, 0])[0]))} · golpe ${pc(ko('zaz') / s((r) => r.golpes))} · regresarla ${pc(ko('teLaRegreso') / s((r) => r.regresa))} · empujones que avientan ${pc(s((r) => r.avienta) / s((r) => r.empuja))}, y de esos al hueco ${pc(s((r) => r.ko.filter((q) => (q.c === 'vacio' || q.c === 'trituradora') && q.p).length) / s((r) => r.avienta), 1)}`);
  }
  { // latas
    const F = [], b = L.reduce((a, r) => { const t = r.tiros.nada || [0, 0]; return [a[0] + t[0], a[1] + t[1]]; }, [0, 0]), base = b[1] / b[0];
    const J = L.filter((r) => r.modo === 'gorrazo'), med = (() => { let g = 0, n = 0; for (const r of J) for (const t of POWERUPS) if (r.latas[t]) { g += r.latas[t].gana * r.n; n += r.latas[t].r; } return g / n; })();
    for (const t of POWERUPS) {
      const q = { n: 0, ko: 0, gana: 0, r: 0, para: 0 }; let vale = 0, tir = [0, 0];
      for (const r of L) if (r.tiros[t]) { tir[0] += r.tiros[t][0]; tir[1] += r.tiros[t][1]; }
      for (const r of J) if (r.latas[t]) { for (const k in q) q[k] += r.latas[t][k]; vale += r.latas[t].gana * r.n; }
      RES[`lata ${t}`] = vale / q.r;
      F.push([t, q.n, (vale / q.r).toFixed(2), t === 'bordado' ? `para ${pc(q.para / q.n)}` : pc(tir[1] / tir[0]), t === 'bordado' ? '' : (tir[1] / tir[0] / base).toFixed(2)]);
    }
    tabla(`LATAS en gorrazo: quien la trae gana la ronda × lo que le tocaba (todas juntas ${med.toFixed(2)}; tiro sin lata acierta ${pc(base)})`, ['lata', 'tomadas', 'gana ×', 'acierto del tiro', 'contra tiro normal'], F);
  }
  { // cartas
    const F = [];
    for (const c of [null, ...CARTA_IDS]) { const l = plano(L.filter((r) => r.modo === 'gorrazo'), (r) => r.rondas.filter((o) => (o.id || null) === c && (c || !o.id)).map((o) => ({ ...o, n: r.n }))); if (!l.length) continue; const con = l.filter((o) => o.q >= 0 && o.w >= 0); F.push([c || '(sin carta)', l.length, cuantil(l.map((o) => o.d), 0.1).toFixed(1), cuantil(l.map((o) => o.d), 0.5).toFixed(1), cuantil(l.map((o) => o.d), 0.9).toFixed(1), pc(l.filter((o) => o.w < 0).length / l.length), con.length ? (media(con.map((o) => (o.wb === o.q ? o.n : 0)))).toFixed(2) : '']); }
    tabla('CARTAS LOCAS: ronda que sale y si le sirvió a quien la escogió (1.00 = le tocaba)', ['carta', 'rondas', 'p10', 'p50', 'p90', 'empate', 'quien escogió gana ×'], F);
  }
  { // lados y equipos disparejos
    const F = [];
    for (const [k, l] of grupo(P.filter((r) => r.bandos === 2 && (r.modo === 'equipos' || r.modo === 'cascarita')), (r) => `${r.modo} ${r.n}`)) { F.push([k, pc(l.filter((r) => r.gana === 0).length / l.length), pc(l.filter((r) => r.raz === 'oro' || r.raz === 'lado').length / l.length), media(l.map((r) => Math.max(...r.fin) - Math.min(...r.fin))).toFixed(1)]); }
    if (F.length) tabla('EQUIPOS', ['modo y gente', 'gana el equipo 0', 'gol de oro', 'diferencia final'], F);
  }
}

function pintaBots(P) {
  const F = [], M = P.filter((r) => r.etq === 'mezcla');
  for (const d of NIV) { let g = 0, n = 0; for (const r of M) if (r.gana >= 0 && r.bandos === r.n) { n += r.dif.filter((x) => x === d).length / r.n; if (r.dif[r.persona] === d) g++; } F.push([d, (g / n).toFixed(2)]); }
  if (M.length) tabla('BOTS mezclados en gorrazo y dorada: partidas ganadas / las que tocaban', ['nivel', 'gana ×'], F);
  const G = [];
  for (const [k, l] of grupo(P, (r) => r.modo)) { const s = (f) => l.reduce((a, r) => a + f(r), 0), q = s((r) => r.quieto) / (s((r) => r.ratos) || 1); G.push([k, pc(q, 1) + mal(q > METAS.quieto), Math.max(...l.map((r) => r.maxQuieto)).toFixed(1), l.filter((r) => r.sinFin).length]); }
  tabla('¿SE QUEDAN PARADOS?', ['modo', 'ratos de 2 s sin moverse', 'lo más que alguien no salió de 0.8 m (s)', 'partidas sin fin'], G);
}

function pintaNovato(P) {
  const F = [];
  for (const [k, l] of grupo(P, (r) => `${r.modo} ${r.n} contra ${r.dif[1]}`)) {
    const g = l.filter((r) => r.persona === 0 || (r.bandos < r.n && r.gana === 0)).length / l.length, R = plano(l, (r) => r.rondas), gr = R.length ? R.filter((o) => o.w === 0).length / R.length : 0, sec = l.filter((r) => r.rondas.length && !r.rondas.some((o) => o.w === 0)).length / l.length;
    RES[`novato ${k}`] = g;
    F.push([k, l.length, pc(g), pc(1 / l[0].bandos), R.length ? pc(gr) : '', R.length ? pc(sec) : '', media(l.map((r) => r.kos[0])).toFixed(1), media(l.map((r) => media(r.kos.slice(1)))).toFixed(1)]);
  }
  tabla('UNA PERSONA NUEVA contra bots iguales', ['partida', 'jugadas', 'gana la partida', '(azar)', 'gana rondas', 'se va sin ganar ni una', 'KO suyos', 'KO de cada bot'], F);
}

// ── Copa: las seis pruebas y los puntos de app.js ────────────
export function copa({ n, k, dif, plan: pruebas = COPA }) {
  const tab = new Array(n).fill(0), az = semilla(k + 5), A = [...ARENA_IDS].sort(() => az() - 0.5), hist = []; let t = 0;
  pruebas.forEach(([modo0, pocos, muchos], q) => {
    const puntos = n > 5 && muchos ? muchos : pocos;
    const modo = modo0 === 'lata' && n < 3 ? 'gorrazo' : modo0, r = juega({ modo, n, arena: A[q], k: k * 7 + q, puntos: modo0 === 'lata' && n < 3 ? 3 : puntos, dif, reglas: modo === 'lata' ? { cartas: true } : {} });
    t += r.t;
    for (let i = 0; i < n; i++) if (modo === 'cascarita') tab[i] += i % 2 === r.gana ? 4 : 1; else { const l = r.orden.indexOf(i); tab[i] += ([5, 3, 2, 1][l] ?? 0) + (n > 4 ? Math.max(0, n - l - 1) * 0.5 | 0 : 0); }
    hist.push([...tab]);
  });
  const fin = Math.max(...tab), cinco = hist[4], ord = [...cinco].sort((a, b) => b - a), max = 5 + (n > 4 ? (n - 1) * 0.5 | 0 : 0);
  return { n, t, gana: tab.indexOf(fin), vivos: cinco.filter((x) => x + max >= ord[0]).length, sigue: cinco.indexOf(ord[0]) === tab.indexOf(fin), mitadUlt: (() => { const v = hist[2], mn = Math.min(...v); return v[tab.indexOf(fin)] === mn; })(), margen: fin - [...tab].sort((a, b) => b - a)[1] };
}
function pintaCopa(l) {
  const F = [];
  for (const [n, q] of grupo(l, (r) => r.n)) F.push([n, q.length, (cuantil(q.map((r) => r.t), 0.5) / 60).toFixed(1), media(q.map((r) => r.vivos)).toFixed(1), pc(q.filter((r) => r.vivos >= 2).length / q.length), pc(q.filter((r) => !r.sigue).length / q.length), pc(q.filter((r) => r.mitadUlt).length / q.length), media(q.map((r) => r.margen)).toFixed(1)]);
  tabla('COPA INKCAP', ['gente', 'copas', 'minutos', 'con posibilidad en la última', '2+ con posibilidad', 'la última cambia al campeón', 'último a la mitad gana', 'ventaja final'], F);
}

// ── Reparto en hilos ─────────────────────────────────────────
const hace = (c) => { const r = c.copa ? copa(c) : juega(c); r.etq = c.etq; r.sec = c.sec; return r; };
if (!isMainThread) { parentPort.on('message', (c) => parentPort.postMessage(c === null ? process.exit(0) : [c.id, hace(c)])); void workerData; }

export async function corre(lista, hilos = 2) {
  const out = new Array(lista.length); let sig = 0;
  if (hilos < 2) { lista.forEach((c, i) => { out[i] = hace(c); }); return out; }
  await Promise.all(Array.from({ length: hilos }, () => new Promise((ok, no) => {
    const w = new Worker(fileURLToPath(import.meta.url)), da = () => { if (sig < lista.length) w.postMessage({ ...lista[sig], id: sig++ }); else { w.postMessage(null); ok(); } };
    w.on('message', ([id, r]) => { out[id] = r; da(); }); w.on('error', no); da();
  })));
  return out;
}

export function plan(sec, modos, ns, N) {
  const L = [];
  if (sec === 'ritmo') { // sirve también para justo, tension y parejo
    for (const modo of modos) for (const n of ns) { if (n < (MINIMO[modo] || 2) || (modo === 'diario' && n !== 4)) continue; const q = Math.max(2, Math.round(N * (modo === 'gorrazo' ? 1.6 : 0.7) * (n === 2 ? 1.6 : 1))); for (const arena of ARENA_IDS) for (let k = 0; k < q; k++) L.push({ modo, n, arena, k, dif: modo === 'diario' ? 'dificil' : 'normal' }); }
  } else if (sec === 'bots') { for (const modo of modos.filter((x) => ['gorrazo', 'dorada'].includes(x))) for (const arena of ARENA_IDS) for (let k = 0; k < N * 2; k++) L.push({ modo, n: 4, arena, k, dif: 'mezcla', etq: 'mezcla' }); } else if (sec === 'novato') {
    for (const [modo, n, d] of [['gorrazo', 2, 'facil'], ['gorrazo', 4, 'facil'], ['gorrazo', 4, 'normal'], ['gorrazo', 4, 'experto'], ['dorada', 4, 'facil'], ['pinta', 4, 'facil'], ['cascarita', 4, 'facil'], ['reta', 2, 'facil']]) if (modos.includes(modo)) for (const arena of ARENA_IDS) for (let k = 0; k < N; k++) L.push({ modo, n, arena, k, dif: d, novatos: [0] });
  } else if (sec === 'copa') for (const n of ns.filter((x) => x > 1)) for (let k = 0; k < N * 5; k++) L.push({ copa: true, n, k, dif: 'normal' });
  return L.map((c) => ({ ...c, sec }));
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , a0 = 'todo', a1 = 'all', a2 = '2,3,4,6,8', a3 = '10'] = process.argv, t0 = Date.now(), modos = a1 === 'all' ? TODOS : a1.split(','), ns = a2.split(',').map(Number), N = Math.max(1, Math.round(+a3 / +(process.env.CADA || 1)));
  const quiere = (s) => a0 === 'todo' || a0.split(',').includes(s), base = ['ritmo', 'justo', 'tension', 'parejo'].some(quiere), L = [...(base ? plan('ritmo', modos, ns, N) : []), ...['bots', 'novato', 'copa'].flatMap((s) => (quiere(s) ? plan(s, modos, ns, N) : []))];
  console.log(`GORRAZO · ritmo y equilibrio · ${L.length} partidas · ronda «sin KO» más corta que ${TUNING.round.suddenAt} s = normal`);
  const P = await corre(L, +(process.env.HILOS || 2)), B = P.filter((r) => r.sec === 'ritmo'), de = (s) => P.filter((r) => r.sec === s);
  if (quiere('ritmo') && B.length) pintaRitmo(B);
  if (quiere('justo') && B.length) pintaJusto(B);
  if (quiere('tension') && B.length) pintaTension(B);
  if (quiere('parejo') && B.length) pintaParejo(B);
  if (quiere('bots')) { pintaBots([...de('bots'), ...B]); if (de('bots').length) pintaTension(de('bots'), 'TENSIÓN entre gente de distinto nivel'); }
  if (quiere('novato') && de('novato').length) pintaNovato(de('novato'));
  if (quiere('copa') && de('copa').length) pintaCopa(de('copa'));
  console.log(`\n${malas ? `${malas} números fuera de meta (⚠)` : 'Todo dentro de meta'} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (process.env.JSON) writeFileSync(process.env.JSON, JSON.stringify(RES, null, 1));
}
export { ARENAS };
