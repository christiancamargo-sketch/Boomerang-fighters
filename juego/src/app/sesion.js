// ─────────────────────────────────────────────────────────────
// SESIÓN: una partida en marcha. Junta simulación (o red), mundo 3D, sonido y HUD.
//   tipo 'local'     → simula aquí
//   tipo 'anfitrion' → simula aquí y reparte por Wi-Fi
//   tipo 'cliente'   → dibuja lo que manda la compu anfitriona, con predicción de lo propio
// ─────────────────────────────────────────────────────────────
import { createMatch } from '../sim/index.js';
import { Chistes } from './chistes.js';
import { Cinta, Jugada } from './jugada.js';
const DT = 1 / 60;
const RONDAS = new Set(['gorrazo', 'equipos', 'lata', 'reta', 'diario']);
const NADA = { mx: 0, mz: 0, ax: 0, az: 0, fire: false, dash: false, hit: false, call: false };

export class Sesion {
  /** o: { cfg, jugadores:[{i,kind,dev,char,look,color,nombre,team,local}], tipo, sala, vel, alFin(res, sesion), alEvento(e,S) } */
  constructor(app, o) {
    this.app = app; this.o = o; this.tipo = o.tipo || 'local'; this.jug = o.jugadores; this.sala = o.sala; this.acu = 0; this.t = 0; this.escalaT = 1; this.lentoT = 0; this.pausada = false; this.quieta = false; this.fin = false; this.vel = o.vel || 1; this.prisa = 1; this.caidoT = 0; this.lado = 1; this.cinta = new Cinta(this); this.jugada = null; this.ev = []; this.cuenta = this.jug.map(() => ({ kos: 0, caidas: 0, desvios: 0, regresos: 0, bandas: 0 })); this.chistes = new Chistes(this.jug.length);
    if (this.tipo !== 'cliente') { this.m = createMatch(o.cfg); if (this.tipo === 'anfitrion') this.sala.attach(this.m); this.S = this.m.state; }
    this.humanos = this.jug.filter((j) => j.kind !== 'bot' && j.local); this.solo = this.humanos.length <= 1; this.espera = 0;
  }
  monta() { const { mundo, audio } = this.app; mundo.monta({ arena: this.o.cfg.arena, jugadores: this.jug, semilla: this.o.cfg.mode === 'historia' ? undefined : this.o.cfg.seed, opciones: { modo: this.o.cfg.mode, equipos: this.o.cfg.mode === 'equipos' || this.o.cfg.mode === 'cascarita', solo: this.solo && this.humanos.length === 1, banqueta: !!this.o.cfg.rules?.banqueta && this.jug.length > 2, retrato: (j, listo) => { const im = new Image(); im.onload = () => listo(im); this.app.retratos.pon(im, () => this.app.retratos.crew(j.char, j.look, 'risa')); } } }); audio.setPlayers(this.jug.map((j) => ({ char: j.char, local: j.local }))); }

  _entrada(j) { const t = this.toqueCarta; if (t && t.i === j.i) { if (this.S.phase !== 'carta' || performance.now() > t.hasta) this.toqueCarta = null; else return { ...NADA, ax: t.k - 1, az: t.k === 1 ? -1 : 0, fire: true }; } const p = this.S?.banqueta?.find((b) => b.i === j.i) || this.S?.players[j.i], E = this.app.entrada; if (!j.dev) return NADA; const o = E.lee(j.dev, { solo: this.solo, aPiso: this.aPiso || (this.aPiso = (x, y) => this.app.aPiso(x, y)), yo: p }); if (o.hit && !o.ax && !o.az) this._encara(o, j.i, p); return o; }
  /** GOLPE sin apuntar: te volteas solo hacia la gorra que ya casi te pega. Nadie voltea la palanca a tiempo la primera vez. */
  _encara(o, i, p) {
    let m = .42, g = null; for (const c of this.S?.caps || []) { if (c.st === 'ground' || (c.st === 'deflect' ? c.by : c.owner) === i) continue; const q = this.S.players[c.st === 'deflect' ? c.by : c.owner]; if (q && q.team === this.S.players[i]?.team) continue; const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz), v = Math.hypot(c.vx, c.vz); if (v < 1 || d < .1 || -(dx * c.vx + dz * c.vz) < d * v * .8) continue; if (d / v < m) { m = d / v; g = [dx / d, dz / d]; } }
    if (g) [o.ax, o.az] = g;
  }

  /** Entre rondas, el que ya quiere la que sigue aprieta lanzar o dash y el festejo, la carta que escoge un bot y la estampa pasan más rápido. El golpe final y los goles se ven completos. */
  _deUna(dt) {
    const S = this.S, F = S.phase, c = S.carta, k = `${F}|${c?.id || ''}|${S.round}`; if (k !== this.uk) { this.uk = k; this.uT = 0; if (this.uya) { this.uya = false; this.prisa = 1; } } this.uT += dt;
    if (this.tipo !== 'local' || !RONDAS.has(this.o.cfg.mode) || (F !== 'roundEnd' && F !== 'carta')) return false;
    let b = false; const u = this.uB || (this.uB = {}); for (const j of this.humanos) { const e = this._entrada(j), v = !!(e.fire || e.dash); if (v && !u[j.i]) b = true; u[j.i] = v; } /* recién apretado: quien lo trae agarrado no cuenta */ const si = F === 'roundEnd' ? this.m.finPartida == null && this.uT > .9 : c.id ? this.uT > .4 : this.jug[c.quien].kind === 'bot' && this.uT > 1;
    if (si && b) { this.uya = true; this.prisa = 2.5; } return this.uya;
  }
  /** Ya cayeron (o están en la banca) todas las personas y solo pelean bots: la ronda corre al doble, y al cuádruple con un botón apretado. */
  _apura(dt) {
    if (this._deUna(dt)) return;
    const S = this.S, si = this.tipo === 'local' && RONDAS.has(this.o.cfg.mode) && this.humanos.length > 0 && S.phase === 'play' && this.humanos.every((j) => !S.players[j.i].alive || S.players[j.i].benched);
    if (!si) { if (this.prisa !== 1 || this.caidoT) { this.prisa = 1; this.caidoT = 0; this.app.hud.apura(0); } return; }
    this.caidoT += dt; if (this.caidoT < 1.5) return; // primero se ve cómo te sacaron
    const enOrilla = this.humanos.some((j) => S.banqueta?.some((b) => b.i === j.i)); // desde la banqueta se sigue jugando: a velocidad normal, salvo que dejes apretado el dash
    const k = enOrilla ? (this.humanos.every((j) => this.ultIn?.[j.i]?.dash) ? 3 : 1) : this.humanos.some((j) => { const e = this._entrada(j); return e.fire || e.dash || e.hit; }) ? 4 : 2; if (k !== this.prisa) { this.prisa = k; this.app.hud.apura(enOrilla ? 0 : k); }
  }
  /** La práctica no lleva cuenta regresiva: en cuanto Osote termina de hablar, el control ya es tuyo. */
  derecho() { for (let k = 0; k < 600 && /intro|countdown/.test(this.S.phase); k++) { this.m.step(this.jug.map(() => NADA)); this.ev.push(...this.m.takeEvents().filter((e) => e.e !== 'countdown')); } }
  cuadro(dt) {
    if (this.jugada && this.jugada !== 'vista' && this.tipo === 'cliente') { const S = this.sala.stateAt(); if (S) this.S = S; this.sala.takeEvents(); } // (saltarla se pide con un voto: ver Jugada)
    if (this.jugada) { if (this.jugada !== 'vista' && this.jugada.cuadro(dt)) { if (this.tipo === 'cliente') { this.jugada.cierra(); this.jugada = 'vista'; } else if (this.espera >= 0) { this.espera = -1; this._termina(); } } if (this.jugada !== 'vista') return; }
    const { mundo } = this.app; mundo.movK = this.app.movimiento ? 1 : 0; mundo.callado = this.quieta; let evs = this.ev; this.ev = []; this.t += dt;
    if (this.lentoT > 0) { this.lentoT -= dt; if (this.lentoT <= 0) this.escalaT = 1; }
    if (this.tipo === 'cliente') { if (!this.pausada) for (const j of this.humanos) this.sala.sendInput(this._entrada(j), j.sub || 0); const S = this.sala.stateAt(); if (S) { this.S = S; evs = evs.concat(this.sala.takeEvents()); } if (!this.S) return; }
    else if (!this.pausada && !this.quieta && !this.fin) {
      this._apura(dt); this.acu += Math.min(.1, dt) * this.escalaT * this.vel * this.prisa; let n = 0;
      while (this.acu >= DT && n < 7) { this.acu -= DT; n++; const l = {}; for (const j of this.humanos) l[j.i] = this._entrada(j); this.ultIn = l; this.m.step(this.tipo === 'anfitrion' ? this.sala.inputs(l) : this.jug.map((j) => l[j.i])); const e = this.m.takeEvents(); if (this.tipo === 'anfitrion') this.sala.sendState(this.S, e); if (e.length) evs.push(...e); if (this.S.phase === 'matchEnd') break; }
      if (n >= 7) this.acu = 0;
    }
    const S = this.S; for (const e of evs) this._evento(e, S); this.cinta.graba(S, evs, dt); if (mundo.gris.v > 0) mundo.avance(S.boss ? 1 - S.boss.hp / S.boss.maxHp : S.objective?.need ? S.objective.have / S.objective.need : 0);
    const d = this.pausada ? 0 : dt * (this.escalaT < 1 ? Math.max(.35, this.escalaT) : Math.min(2.5, this.prisa)); const B = S.boss, A = this.actua, ant = A && B && [B.act, B.actT, B.actDur]; if (ant) { A.t += dt; const [n, t0, u] = A.t < 1.6 ? ['entra', 0, 1.6] : A.t < 3.4 ? ['burla', 1.6, 1.8] : ['camina', 3.4, 9]; B.act = n; B.actT = A.t - t0; B.actDur = u; }
    mundo.dibuja(S, evs, d, Math.min(1, this.acu / DT)); if (ant) [B.act, B.actT, B.actDur] = ant; if (mundo.jefeV) mundo.jefeV.o.root.visible = !this.sinJefe; this.app.audio.onEvents(evs, S); this.app.hud.cuadro(S, evs, dt);
    if (S.phase === 'matchEnd' && !this.fin) { this.fin = true; const j = this.cinta.mejor(); if (this.tipo === 'anfitrion') this.sala.jugada(j); /* los invitados ven la misma, no la suya */ this.repite = j; this.espera = j ? .12 : this.o.esperaFin ?? .5; }
    if (this.tipo === 'cliente' && this.fin && !this.jugada && !this.repite && this.sala.rep) { this.repite = this.sala.rep; this.espera = 0; }
    if (this.fin && this.espera >= 0 && !this.jugada) { this.espera -= dt; if (this.espera < 0) { if (this.repite) { this.jugada = new Jugada(this, this.repite); this.espera = 0; } else if (this.tipo !== 'cliente') this._termina(); } }
  }

  _evento(e, S) {
    const E = this.app.entrada, aj = this.app.G.aj, c = (i) => this.cuenta[i], loc = (i) => this.jug[i]?.local && this.jug[i].kind !== 'bot'; this.o.alEvento?.(e, S); this.chistes.oye(e);
    switch (e.e) {
      case 'ko': if (this.app.mundo.ultimoGolpe(S)) { this.lento(.28, .7); this._remate(e, S); } if (c(e.v)) c(e.v).caidas++; if (c(e.by) && e.by !== e.v) { c(e.by).kos++; if (e.cause === 'deRegreso') c(e.by).regresos++; if (e.cause === 'deBanda') c(e.by).bandas++; } if (aj.vibra) { if (loc(e.v)) E.vibra(170, 1, this.solo ? null : this.jug[e.v].dev); else if (loc(e.by)) E.vibra(70, .6, this.solo ? null : this.jug[e.by].dev); } break;
      case 'foeKo': if (c(e.by)) { c(e.by).kos++; if (e.cause === 'deRegreso') c(e.by).regresos++; if (e.cause === 'deBanda') c(e.by).bandas++; } if (loc(e.by) && aj.vibra) E.vibra(45, .45, this.solo ? null : this.jug[e.by].dev); break;
      case 'deflect': if (c(e.i)) c(e.i).desvios++; if (loc(e.i) && aj.vibra) E.vibra(35, .5, this.solo ? null : this.jug[e.i].dev); break;
      case 'burla': if (this.jug[e.i]) this.app.audio.emote(this.jug[e.i].char, 'risa'); break;
      case 'burlaFin': if (!e.premio) break; this.app.audio.play('crowd_ooh', { vol: .6, x: e.x, z: e.z }); this.app.audio.play('shield_up', { x: e.x, z: e.z }); if (loc(e.i) && aj.vibra) E.vibra(60, .5, this.solo ? null : this.jug[e.i].dev); break;
      case 'goal': this.lento(.3, .85); if (aj.vibra) for (const j of this.humanos) E.vibra(j.i === e.i ? 260 : 130, j.i === e.i ? 1 : .5, this.solo ? null : j.dev); break;
      case 'kick': if (e.fuerte && loc(e.i) && aj.vibra) E.vibra(50, .6, this.solo ? null : this.jug[e.i].dev); break;
      case 'save': if (loc(e.i) && aj.vibra) E.vibra(60, .7, this.solo ? null : this.jug[e.i].dev); break;
      case 'bossKo': this.lento(.22, 1.1); if (aj.vibra) E.vibra(300, 1); break;
      case 'bossPhase': this.lento(.4, .35); break;
      case 'roundEnd': { if (S.ball?.st === 'gol') break; /* el gol ya trae su cámara y su fiesta */ if (e.reason === 'puntos') this.lento(.28, .7); const quien = this.o.cfg.mode === 'lata' ? this.app.hud._ganaLata(e.winner, S) : e.winner, v = S.players[quien], M = this.app.mundo; /* en Lata caliente puede ganar la partida quien ya no está en pie: la cámara va con la placa */ if (v && this.o.cfg.mode !== 'historia') { if (!v.alive) M.toma({ x: 0, z: 0, d: M.entera(), incl: M.incl ?? .82, dur: 2.4, v: 3.4, y: 0 }); /* ganó estando tirado: mejor la arena entera que un pedazo vacío */ else M.toma({ x: v.x, z: v.z, sigue: quien, d: this._cerca(12), incl: .5, giro: M.despeja(v.x, v.z, this._cerca(12), .5, this.lado * -.1), dur: 2.4, v: 5.4, vg: 4.5, y: .7 }); /* llega pronto: quien gana junto al frente no se queda atrás de su propia placa */ for (const j of this.jug) if (S.players[j.i].team === v.team && S.players[j.i].alive) this.app.mundo.jug.get(j.i)?.m.hacer(['victoria', 'baile', 'pose'][(j.i + S.round) % 3], 3); } break; }
      default:
    }
  }
  /** El gorrazo que cierra la ronda: la cámara se mete de golpe hacia el impacto y luego se va con quien ganó. Cabe en la espera de siempre. */
  _remate(e, S) { const M = this.app.mundo, k = S.players[e.by]; this.lado = k && k.x > e.x ? -1 : 1; if (!this.app.movimiento || this.o.cfg.mode === 'historia') return; const dx = k ? k.x - e.x : 0, dz = k ? k.z - e.z : 0, l = Math.min(.35, 2.6 / (Math.hypot(dx, dz) || 1)); M.toma({ x: e.x + dx * l, z: e.z + dz * l, d: this._cerca(13.5), incl: .62, giro: this.lado * .17, vg: 9, v: 13, y: .5, dur: .5 }); }
  /** La misma cercanía en un celular parado que en una tele. */
  _cerca(d) { const a = this.app.mundo.cam.aspect; return a < 1 ? d * 1.45 : d; }
  lento(k, dur) { if (this.app.movimiento && this.tipo !== 'cliente') { this.escalaT = k; this.lentoT = dur; } }
  pausa(si) { if (this.pausada === si) return; this.pausada = si; this.app.audio.setPaused(si); if (this.tipo === 'anfitrion') this.sala.pausar(si, this.humanos[0]?.nombre || ''); }
  _termina() { this.o.alFin?.(this.resumen(), this); }
  resumen() { const S = this.S, yo = this.humanos[0], i = yo ? yo.i : 0, R = S.result || { winner: -1, order: S.players.map((p) => p.i), stars: [false, false, false], team: -1 }, p = S.players[i]; return { modo: this.o.cfg.mode, arena: this.o.cfg.arena, gano: S.objective ? R.winner >= 0 : R.team >= 0 && this.o.cfg.mode !== 'gorrazo' ? p.team === R.team : R.winner === i, lugar: R.order.indexOf(i) + 1, n: S.players.length, char: this.jug[i].char, yo: i, ...this.cuenta[i], segundos: S.matchT, result: R, order: R.order, puntos: S.players.map((q) => q.score), share: [...S.share], team: S.players.map((q) => q.team), teamScore: S.teamScore, cuenta: this.cuenta, chistes: this.chistes.saca({ jugadores: this.jug, cuenta: this.cuenta, modo: this.o.cfg.mode }), jugadores: this.jug, oleada: S.wave?.n || 0, objetivo: S.objective }; }
  cierra() { this.muerta = true; if (this.jugada?.cierra) this.jugada.cierra(); this.jugada = null; this.app.audio.setPaused(false); this.app.audio.endMatch(); this.app.mundo.desmonta(); }
}
