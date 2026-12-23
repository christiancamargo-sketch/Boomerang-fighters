// ─────────────────────────────────────────────────────────────
// PARTIDA: el tick de 60 Hz. Junta jugadores, gorras, golpes, latas, modos y rondas.
// `state` son datos planos (JSON). Todo lo privado (temporizadores internos, flancos de
// botones, crédito de KO…) vive en objetos aparte: J = jugador, C = gorra, F = enemigo.
// ─────────────────────────────────────────────────────────────
import { DT, clamp, lerp, hyp, dist, dist2, angDelta, baja } from './mate.js';
import { Rng, mezcla } from './rng.js';
import { TUNING, MODES, RULES, POWERUPS, JEFE_ID, FOE_ID0, STORY_DIFFICULTY, valeDorada } from './datos.js';
import { ARENAS, Escenario } from './arenas.js';
import { Peligros } from './peligros.js';
import { Barda } from './barda.js';
import { Cerebro } from './bots.js';
import { crearEnemigo, tickEnemigos, golpeaEnemigo } from './enemigos.js';
import { Jefe } from './jefes.js';
import { Etapa } from './etapa.js';
import { burla, sinBurla } from './burla.js';
import { NIVELES, partidito, sellosPartidito } from './niveles.js';
import { Cascarita, FUT, defDe } from './cascarita.js';
import { Cartas, NEUTRO, CARTAS_T } from './cartas.js';
import { Banqueta } from './banqueta.js';

const PT = TUNING.player, CT = TUNING.cap, WT = TUNING.power, RT = TUNING.round, VT = TUNING.void;
const num = (v) => (typeof v === 'number' && v === v ? (v < -1 ? -1 : v > 1 ? 1 : v) : 0);
const VACIO = { mx: 0, mz: 0, ax: 0, az: 0, fire: false, dash: false, hit: false, call: false };

export class Partida {
  constructor(cfg) {
    const reta = cfg.stage && NIVELES.find((n) => n.id === cfg.stage && n.type === 'cascarita'); // nivel de la historia que se juega como Cascarita
    if (reta) cfg = partidito(reta, cfg);
    const modo = MODES[cfg.mode || 'gorrazo'];
    if (!modo) throw new Error(`Modo desconocido: ${cfg.mode}`);
    const slots = cfg.slots || [];
    if (slots.length < modo.min || slots.length > modo.max) throw new Error(`${modo.id}: de ${modo.min} a ${modo.max} jugadores (hay ${slots.length})`);

    let stage = null;
    if (modo.coop) {
      stage = typeof cfg.stage === 'string' ? NIVELES.find((n) => n.id === cfg.stage) : cfg.stage;
      if (!stage) {
        if (modo.id === 'historia') throw new Error(`Falta el nivel (stage) o no existe: ${cfg.stage}`);
        stage = modo.id === 'aguante' ? { id: 'aguante', type: 'infinito' } : { id: 'libre', type: 'libre' };
      }
    }
    const arenaId = (stage && stage.arena) || cfg.arena || (modo.id === 'practica' ? 'popup' : 'callejon');
    const arenaDef = defDe(modo.id, arenaId, slots); // en Cascarita, la misma arena con porterías
    if (!arenaDef) throw new Error(`Arena desconocida: ${arenaId}`);

    this.cfg = cfg;
    this.modo = modo;
    this.stage = stage;
    this.reta = reta || null;
    this.rules = { ...RULES, ...(stage && stage.carta ? { carta: stage.carta } : {}), ...(cfg.rules || {}) };
    this.rng = new Rng(mezcla(cfg.seed >>> 0 || 1));
    this.K = NEUTRO;         // lo que cambia la carta loca de esta ronda (cartas.js)
    this.esc = new Escenario(arenaDef);
    this.n = slots.length;
    this.eventos = [];
    this.J = [];
    this.C = [];             // gorras en el aire o el piso (paralelo a state.caps)
    this.F = [];             // enemigos (paralelo a state.foes)
    this.T = [];             // avisos de ataque (paralelo a state.tele)
    this.jefe = null;
    this.nextCap = 40; this.nextId = 1; this.nextFoe = FOE_ID0; this.nextSwing = 1;
    this.dif = STORY_DIFFICULTY[cfg.difficulty] || STORY_DIFFICULTY.normal;
    this.lataTimer = 0;
    this.grace = -1;
    this.sprays = [];        // rastro de aerosol (regla graffitiWall apagada)

    // equipos: en solitario cada quien es su propio equipo; en cooperativo todos son el 0
    const eq = slots.map((s) => (Number.isInteger(s.team) ? s.team : -1));
    const repite = eq.some((t, i) => t >= 0 && eq.indexOf(t) !== i);
    this.porEquipos = modo.teams === true || (modo.teams === 'opcional' && repite);
    let equipos;
    if (modo.coop) equipos = slots.map(() => 0);
    else if (this.porEquipos) {
      const pares = eq.map((t, i) => (t >= 0 ? t : i % 2));
      const ids = [...new Set(pares)].sort((a, b) => a - b);
      equipos = pares.map((t) => ids.indexOf(t));
      if (ids.length < 2) equipos = slots.map((_, i) => i % 2);
    } else equipos = slots.map((_, i) => i);
    this.nEquipos = modo.coop ? 1 : new Set(equipos).size;

    const points = modo.id === 'reta' ? TUNING.reta.streak : cfg.points || modo.points;
    const S = this.state = {
      tick: 0, phase: 'intro', phaseT: 0, playT: 0, matchT: 0, round: 0, timeLeft: null, freeze: 0,
      mode: modo.id, arena: arenaId, points, stage: stage ? stage.id || '' : null,
      walls: { x0: -arenaDef.w / 2, x1: arenaDef.w / 2, z0: -arenaDef.d / 2, z1: arenaDef.d / 2 },
      sudden: 0,
      players: [], caps: [], cans: [], puddles: [], tags: [],
      drop: null, hazards: {}, gold: null, hot: null, ball: null, paint: null, share: [],
      teamScore: this.porEquipos ? new Array(this.nEquipos).fill(0) : null,
      reta: null, foes: [], boss: null, tele: [], props: [], objective: null, wave: null, result: null,
      carta: null, banqueta: [], globos: [],
    };
    slots.forEach((slot, i) => this._crearJugador(slot, i, equipos[i]));
    if (modo.id === 'reta') S.reta = { fight: [0, 1], queue: slots.map((_, i) => i).slice(2), streak: 0 };
    this.peligros = new Peligros(this);
    if (modo.id === 'pinta') {
      this.barda = new Barda(this);
      S.timeLeft = cfg.time || cfg.points || TUNING.pinta.time;
      S.points = 0;
    }
    if (modo.id === 'cascarita') { this.fut = new Cascarita(this); S.timeLeft = cfg.time || FUT.time; }
    if (stage) this.etapa = new Etapa(this, stage);
    this.cartas = new Cartas(this);
    this.banqueta = new Banqueta(this);
    this._nuevaRonda();
  }

  _crearJugador(slot, i, team) {
    const s = {
      i, team, kind: slot.kind === 'bot' ? 'bot' : 'human', x: 0, z: 0, vx: 0, vz: 0, face: 0, aim: 0,
      alive: true, benched: false, hasCap: true, charging: false, charge: 0,
      dash: 0, dashCd: 0, hit: 0, hitCd: 0, shove: 0, stun: 0, push: 0, shield: false, power: null,
      slow: 0, slip: 0, marked: false, invuln: 0, gold: false, hot: false,
      lives: 0, score: 0, kos: 0, falls: 0, wins: 0, streak: 0, respawnT: 0,
    };
    const J = {
      i, s, slot, in: { ...VACIO }, pFire: false, pDash: false, pHit: false, pCall: false,
      bufFire: 0, bufDash: 0, bufHit: 0, fireEdge: false, callEdge: false, fireLock: false, aiming: false, aimT: 0,
      chargeT: 0, dashX: 0, dashZ: 0, resbala: 0, pushX: 0, pushZ: 0, pushAgo: 9,
      swing: 0, swingT: 0, shoveCd: 0, shoveId: 0, golpe: 0, empuje: 0,
      creditBy: -1, creditT: 0, coy: 0, portalCd: 0, capT: 0, goldT: 0, deadT: 0, cap: null, sinGorra: false,
      ax: 0, az: 0, brain: null, burla: 0, burlaB: 0, burlaCd: 0, prendido: false,
    };
    J.cap = this._nuevaGorra(i, false, i + 1);
    this.state.players.push(s);
    this.J.push(J);
    if (s.kind === 'bot') J.brain = new Cerebro(this, i, slot.difficulty);
  }

  /** Cambia quién maneja a un jugador (p. ej. se le fue el Wi-Fi): 'human' | 'bot'. */
  setKind(i, kind, difficulty) {
    const J = this.J[i];
    if (!J) return;
    J.s.kind = kind === 'bot' ? 'bot' : 'human';
    J.brain = kind === 'bot' ? new Cerebro(this, i, difficulty || J.slot.difficulty) : null;
  }

  emit(e, d) { const ev = d || {}; ev.e = e; this.eventos.push(ev); return ev; }
  takeEvents() { const e = this.eventos; this.eventos = []; return e; }

  /** Actor por id: jugador, enemigo o jefe (o null). */
  actor(id) {
    if (id >= FOE_ID0) { for (const F of this.F) if (F.s.id === id) return F.s; return null; }
    if (id === JEFE_ID) return this.state.boss;
    return id >= 0 && id < this.n ? this.state.players[id] : null;
  }

  /** ¿El atacante `a` (jugador, enemigo o jefe) puede dañar al jugador `v`? */
  rival(a, v) {
    if (a === v) return false;
    if (a >= JEFE_ID || a < 0) return true;
    return this.state.players[a].team !== this.state.players[v].team;
  }

  // ── Rondas ───────────────────────────────────────────────
  _nuevaRonda() {
    const S = this.state;
    S.round++;
    this.cartas.pone(); this.banqueta.reset();
    for (const C of this.C) { C.viva = false; C.mark = -1; }
    S.caps.length = 0; this.C.length = 0;
    S.cans.length = 0; S.puddles.length = 0; S.tags.length = 0; S.tele.length = 0; this.T.length = 0;
    this.esc.tags.length = 0; this.sprays.length = 0;
    this._muros(0);
    S.sudden = 0; S.playT = 0; S.drop = null; S.hot = null; S.freeze = 0;
    this.grace = -1;
    this.lataTimer = this.K.latas ? 0.4 : TUNING.cans.first;
    this.dropNext = this.esc.def.hazards.drop ? this.esc.def.hazards.drop.first : 0;
    this.hotImmune = -1; this.hotImmuneT = 0;
    this.peligros.reset();
    const lugares = this.fut ? this.fut.lugares() : this._lugares();
    let banca = 0;
    for (const J of this.J) {
      const s = J.s;
      s.benched = false;
      if (S.reta && !S.reta.fight.includes(J.i)) {
        this._coloca(J, -this.esc.hw0 + 1 + banca++ * 1.4, -this.esc.hd - 1.5);
        s.alive = false; s.benched = true;
        continue;
      }
      const [x, z] = lugares[J.i];
      this._coloca(J, x, z);
    }
    this.cartas.apoya(); this._empareja();
    if (this.modo.id === 'dorada' && !S.gold) this._gorraDorada();
    if (this.fut) this.fut.ronda();
    if (S.round === 1 && (this.cfg.intro ?? RT.intro) > 0) { S.phase = 'intro'; S.phaseT = this.cfg.intro ?? RT.intro; } else this._cuenta();
    if (this.etapa && S.round === 1) this.etapa.inicia();
  }

  /** Gorrazo en equipos con gente dispareja: por cada persona que le falta al equipo chico, una de las suyas sale con parche (se van turnando). */
  _empareja() {
    if (this.modo.id !== 'equipos' || this.nEquipos !== 2) return;
    const [a, b] = [0, 1].map((t) => this.state.players.filter((p) => p.team === t)), chico = a.length < b.length ? a : b, faltan = Math.abs(a.length - b.length);
    for (let k = 0; k < Math.min(faltan, chico.length); k++) chico[(this.state.round + k) % chico.length].shield = true;
  }

  _cuenta() {
    const S = this.state;
    S.phase = 'countdown';
    S.phaseT = S.round === 1 ? RT.countdown : RT.countdownNext;
    this.cuentaDur = S.phaseT;
    this.ultimaCuenta = -1;
  }

  /** Reparte los puntos de salida: esquinas opuestas en La Reta, por lados en equipos, lo más separados posible en lo demás. */
  _lugares() {
    const sp = this.esc.def.spawns, n = this.n, out = new Array(n), rng = this.rng;
    if (this.state.reta) {
      const k = rng.int(2), f = this.state.reta.fight;
      out[f[0]] = sp[k]; out[f[1]] = sp[1 - k];
      return out;
    }
    if (this.modo.coop) {
      const base = (this.stage && this.stage.spawns) || null;
      const orden = [...sp].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (let i = 0; i < n; i++) out[i] = base ? base[i % base.length] : orden[i % orden.length];
      return out;
    }
    if (this.porEquipos && this.nEquipos === 2) {
      const lado = [[], []];
      for (const p of sp) lado[p[0] < 0 || (p[0] === 0 && p[1] < 0) ? 0 : 1].push(p);
      const flip = rng.int(2), usados = [0, 0], giro = [rng.int(4), rng.int(4)];
      for (let i = 0; i < n; i++) {
        const t = this.state.players[i].team, l = lado[t ^ flip];
        out[i] = l[(usados[t]++ + giro[t]) % l.length];
      }
      return out;
    }
    if (n === 2 && this.modo.id !== 'dorada') { // solo dos: siempre de punta a punta, para que haya acercamiento antes del primer tiro
      const par = [];
      for (const a of sp) for (const b of sp) if (dist(a[0], a[1], b[0], b[1]) >= PT.lejosDeDos) par.push([a, b]);
      if (par.length) return rng.pick(par);
    }
    // el más lejano a los ya puestos (con tantito azar para que no sea siempre igual)
    const libres = [...sp], puestos = [];
    let oro = this.modo.id === 'dorada' ? this.esc.def.gold : null;
    for (let k = 0; k < n; k++) {
      if (!libres.length) libres.push(...sp);
      let best = 0, bs = -1;
      for (let j = 0; j < libres.length; j++) {
        let d = 12;
        for (const q of puestos) d = Math.min(d, dist(libres[j][0], libres[j][1], q[0], q[1]));
        if (oro) for (const q of oro) if (dist(libres[j][0], libres[j][1], q[0], q[1]) < 5) d -= 6;
        d += rng.next() * 3;
        if (d > bs) { bs = d; best = j; }
      }
      puestos.push(libres.splice(best, 1)[0]);
    }
    // baraja quién sale dónde
    const ids = this.J.map((J) => J.i);
    for (let i = ids.length - 1; i > 0; i--) { const j = rng.int(i + 1); const t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
    ids.forEach((id, k) => { out[id] = puestos[k]; });
    return out;
  }

  /** Pone a un jugador de cero en un punto, con su gorra puesta. */
  _coloca(J, x, z) {
    const s = J.s;
    s.x = x; s.z = z; s.vx = 0; s.vz = 0;
    s.face = s.aim = Math.abs(x) + Math.abs(z) > 0.01 ? Math.atan2(-z, -x) : 0;
    s.alive = true; s.charging = false; s.charge = 0;
    s.dash = 0; s.dashCd = 0; s.hit = 0; s.hitCd = 0; s.shove = 0; s.stun = 0; s.push = 0;
    s.shield = false; s.power = null; s.slow = 0; s.slip = 0; s.marked = false; s.invuln = 0;
    s.gold = false; s.hot = false; s.respawnT = 0;
    J.chargeT = 0; J.resbala = 0; J.shoveCd = 0; J.creditBy = -1; J.creditT = 0; J.coy = 0; J.portalCd = 0;
    J.swingT = 0; J.empuje = 0; J.bufFire = J.bufDash = J.bufHit = 0; J.fireEdge = J.callEdge = false; J.aimT = 0; J.pushAgo = 9; sinBurla(J);
    if (!this.stage) J.sinGorra = this.K.golpe;
    this._guardaGorra(J);
    if (this.K.escudo || (this.mods && this.mods.escudo)) s.shield = true;
    if (J.brain) J.brain.reinicia();
  }

  _muros(inset) {
    const w = this.state.walls;
    this.esc.setInset(inset);
    w.x0 = -this.esc.hw; w.x1 = this.esc.hw;
  }

  // ── Tick ─────────────────────────────────────────────────
  step(inputs) {
    const S = this.state;
    S.tick++;
    for (let i = 0; i < this.n; i++) {
      const J = this.J[i];
      if (J.brain) continue;
      this._lee(J, inputs && inputs[i]);
    }
    if (S.phase === 'matchEnd') return;
    if (S.freeze > 0) { S.freeze--; return; } // congelado al noquear: los botones no se pierden
    const play = S.phase === 'play';

    if (S.phase === 'intro') { S.phaseT = baja(S.phaseT); if (S.phaseT <= 0) this._cuenta(); }
    else if (S.phase === 'countdown') {
      S.phaseT = baja(S.phaseT);
      const n = Math.ceil(S.phaseT / (this.cuentaDur / 3) - 1e-6);
      if (n !== this.ultimaCuenta && n > 0) { this.ultimaCuenta = n; this.emit('countdown', { n }); }
      if (S.phaseT <= 0) this._arranca();
    } else if (play) this._reloj();
    else if (S.phase === 'carta') { this.cartas.tick(DT); if (S.phase !== 'carta') return; }

    if (S.phase === 'play') this.peligros.tick();
    for (let i = 0; i < this.n; i++) {
      const J = this.J[i];
      if (J.brain) this._lee(J, J.brain.piensa());
      if (J.s.alive) this._mueve(J); else this._muerto(J);
    }
    if (this.F.length || this.jefe) { tickEnemigos(this); if (this.jefe) this.jefe.tick(); }
    this._separa();
    this._teles();
    this._gorras();
    if (this.fut) this.fut.tick();
    if (S.phase === 'play' || S.phase === 'roundEnd') {
      this._choques();
      this._golpes();
      this._charcos();
      if (S.phase === 'play') {
        this._latas();
        if (S.gold) this._oro();
        if (this.modo.id === 'lata') this._caliente();
        this._cajaDrop();
        this._caidas();
        if (this.etapa) this.etapa.tick();
        if (S.phase === 'play') this._revisaRonda();
      }
    }
    this._tags();
    this.banqueta.tick();
    if (this.barda) this.barda.tick();
    if (S.phase === 'roundEnd') { S.phaseT = baja(S.phaseT); if (S.phaseT <= 0) this._cierraRonda(); }
  }

  _arranca() {
    const S = this.state;
    S.phase = 'play'; S.phaseT = 0; S.playT = 0;
    this.emit('go', { round: S.round });
    if (this.modo.id === 'lata') this._pegaLata(-1);
    else for (const J of this.J) if (J.s.alive) J.s.invuln = PT.spawnInvuln; // corre desde el «¡ya!»: nadie cae sin haber podido moverse
  }

  /** Normaliza la entrada y detecta flancos (también con el juego congelado). */
  _lee(J, inp) {
    const I = J.in, v = inp || VACIO;
    I.mx = num(v.mx); I.mz = num(v.mz); I.ax = num(v.ax); I.az = num(v.az);
    I.fire = !!v.fire; I.dash = !!v.dash; I.hit = !!v.hit; I.call = !!v.call;
    if (I.fire && !J.pFire) { J.bufFire = PT.buffer; J.fireEdge = true; }
    if (!I.fire) J.fireLock = false;
    if (I.dash && !J.pDash) J.bufDash = PT.buffer;
    if (I.hit && !J.pHit) J.bufHit = PT.buffer;
    if (I.call && !J.pCall) J.callEdge = true;
    J.pFire = I.fire; J.pDash = I.dash; J.pHit = I.hit; J.pCall = I.call;
  }

  // ── Jugador ──────────────────────────────────────────────
  _mueve(J) {
    const s = J.s, I = J.in, S = this.state, K = this.K, puede = S.phase === 'play';
    s.dashCd = baja(s.dashCd); s.hitCd = baja(s.hitCd); s.slow = baja(s.slow); s.slip = baja(s.slip);
    s.invuln = baja(s.invuln); s.stun = baja(s.stun); s.hit = baja(s.hit); s.shove = baja(s.shove);
    J.shoveCd = baja(J.shoveCd); J.portalCd = baja(J.portalCd); J.swingT = baja(J.swingT); J.empuje = baja(J.empuje);
    if (J.creditT > 0) { J.creditT = baja(J.creditT); if (J.creditT <= 0) J.creditBy = -1; }
    J.pushAgo += DT; J.capT += DT;

    let mx = I.mx, mz = I.mz, ml = hyp(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; ml = 1; }
    if (ml < 0.08) { mx = mz = ml = 0; }
    if (I.ax * I.ax + I.az * I.az > 0.04) { J.aiming = true; J.aimT = PT.aimKeep; s.aim = Math.atan2(I.az, I.ax); } else { J.aimT = baja(J.aimT); J.aiming = J.aimT > 0; }
    if (!J.aiming && ml > 0.2) s.aim = Math.atan2(mz, mx);
    if ((J.aiming || ml > 0.2) && s.hit <= 0 && s.push <= 0) s.face = s.aim;
    const activo = puede && s.stun <= 0;
    if (!puede && S.phase !== 'roundEnd') { mx = mz = ml = 0; }
    if (s.stun > 0) { mx = mz = ml = 0; }

    // dash
    if (activo && J.bufDash > 0 && s.dashCd <= 0 && s.push <= 0) {
      J.bufDash = 0;
      s.dash = PT.dashTime * K.dashT; s.dashCd = PT.dashCd * K.dashCd + PT.dashTime * (K.dashT - 1);
      if (ml > 0.2) { J.dashX = mx / ml; J.dashZ = mz / ml; } else { J.dashX = Math.cos(s.face); J.dashZ = Math.sin(s.face); }
      this.emit('dash', { i: J.i, x: s.x, z: s.z, ang: Math.atan2(J.dashZ, J.dashX) });
    }

    // lanzar / llamar
    if (activo) {
      if (J.fireEdge) {
        if (s.gold || K.golpe) { J.bufHit = PT.buffer; J.bufFire = 0; } else if (!s.hasCap) this._llama(J);
      }
      if (J.callEdge && !s.hasCap) this._llama(J);
      if (s.hasCap && !s.charging && !s.gold && !J.fireLock && (J.bufFire > 0 || I.fire)) {
        s.charging = true; J.chargeT = 0; J.bufFire = 0;
      }
    }
    burla(this, J, ml);
    J.fireEdge = J.callEdge = false;
    if (s.charging) {
      if (!puede || !s.hasCap || s.gold) { s.charging = false; s.charge = 0; J.fireLock = true; } else {
        J.chargeT += DT;
        s.charge = Math.min(1, J.chargeT / (CT.chargeTime * K.carga));
        if (!I.fire && s.stun <= 0) this._lanza(J, Math.max(CT.tapCharge, s.charge));
      }
    }

    // golpe (con gorra) o empujón (sin gorra)
    if (activo && J.bufHit > 0) {
      if ((s.hasCap || K.golpe) && s.hitCd <= 0) {
        if (s.charging) { s.charging = false; s.charge = 0; J.fireLock = true; }
        this._encara(J);
        s.hit = PT.hitTime; s.hitCd = PT.hitCd * K.hitCd; J.swingT = PT.hitActive; J.swing = this.nextSwing++;
        J.bufHit = 0; this._ataco(J);
        this.emit('hit', { i: J.i, x: s.x, z: s.z, ang: s.face });
      } else if (!s.hasCap && !K.golpe && this.rules.shove && J.shoveCd <= 0) {
        this._encara(J);
        s.shove = PT.shoveAnim; J.shoveCd = PT.shoveCd; J.empuje = PT.shoveActive; J.shoveId = this.nextSwing++;
        J.bufHit = 0; this._ataco(J);
        this.emit('shove', { i: J.i, v: -1, x: s.x, z: s.z, what: 0, ang: s.face });
      }
    }
    J.bufFire = baja(J.bufFire); J.bufDash = baja(J.bufDash); J.bufHit = baja(J.bufHit);

    // movimiento
    if (s.push > 0) {
      s.vx = J.pushX; s.vz = J.pushZ;
      s.push = baja(s.push); J.pushAgo = 0;
    } else if (s.dash > 0) {
      s.vx = J.dashX * PT.dashSpeed * K.dashV; s.vz = J.dashZ * PT.dashSpeed * K.dashV;
      s.dash = baja(s.dash);
      J.resbala = 0.12;
    } else {
      let sp = PT.speed * K.vel;
      if (s.charging) sp *= PT.chargeMove;
      if (s.slow > 0) sp *= PT.slowMult;
      if (s.gold) sp *= PT.goldSpeed;
      let rate = ml > 0 ? PT.accel * K.acel : PT.brake * K.freno;
      if (J.resbala > 0) { J.resbala = baja(J.resbala); rate = Math.min(rate, PT.dashSlide); }
      if (s.slip > 0) {
        rate = ml > 0 ? PT.slipAccel : PT.slipAccel * 0.25;
        sp = PT.slipSpeed;
      }
      const k = 1 - Math.exp(-rate * DT);
      s.vx += (mx * sp - s.vx) * k; s.vz += (mz * sp - s.vz) * k;
      if (ml === 0 && s.slip <= 0 && s.vx * s.vx + s.vz * s.vz < 0.0025) { s.vx = 0; s.vz = 0; }
    }
    const ax = s.x, az = s.z;
    s.x += s.vx * DT; s.z += s.vz * DT;
    if (J.pushAgo === 0 && s.push <= 0) { s.vx = 0; s.vz = 0; } // el empujón recorre 2.5 m exactos, sin patinar
    if (puede) {
      this.peligros.arrastra(s, s.dash > 0);
      if (S.sudden === 2) this._aprieta(s);
      if (J.portalCd <= 0 && s.push <= 0) this.peligros.portalJugador(J, mx, mz);
    }
    // con la ronda decidida (o en la cuenta) nadie cae: los vacíos se vuelven sólidos
    if (this.esc.resolve(s, PT.radius, !puede) && s.dash <= 0) {
      // contra la pared la velocidad es la que de verdad se recorrió (no «empuja» el muro ni patina al soltarse)
      const rx = (s.x - ax) / DT, rz = (s.z - az) / DT;
      if (Math.abs(rx) < Math.abs(s.vx)) s.vx = rx;
      if (Math.abs(rz) < Math.abs(s.vz)) s.vz = rz;
    }
    // aerosol de respaldo
    for (let k = 0; k < this.sprays.length; k++) {
      const p = this.sprays[k];
      if (this.rival(p.owner, J.i) && dist2(p.x, p.z, s.x, s.z) < WT.sprayR * WT.sprayR) { s.slow = Math.max(s.slow, 0.25); break; }
    }
    // recoger la gorra del piso caminando
    if ((!s.hasCap || K.doble) && !J.sinGorra && J.cap.s.st === 'ground' && J.cap.viva && dist2(J.cap.s.x, J.cap.s.z, s.x, s.z) < CT.groundPick * CT.groundPick) this._atrapa(J);
  }

  /** Muerte súbita: si el pasillo entre el muro y un obstáculo se está cerrando, saca al muñeco con calma. */
  _aprieta(s) {
    const e = this.esc, r = PT.radius;
    for (const b of e.obs) {
      if (b.fuera) continue;
      const der = b.x1 > 0 && s.x > b.x && e.hw - b.x1 < 2 * r + 0.5, izq = b.x0 < 0 && s.x < b.x && e.hw + b.x0 < 2 * r + 0.5;
      if ((der || izq) && s.z > b.z0 - r && s.z < b.z1 + r) s.z += (s.z >= b.z ? 4 : -4) * DT;
    }
  }

  /** Atacar quita la protección de salir o de haber reaparecido. */
  _ataco(J) { J.s.invuln = 0; }

  /** Sin puntería explícita, el golpe se encara solo al rival más cercano que esté casi enfrente. */
  _encara(J) {
    const s = J.s;
    if (J.aiming) { s.face = s.aim; return; }
    const t = this.blanco(J, s.face, 1.1, PT.hitRange + 1);
    if (t) { const a = Math.atan2(t.z - s.z, t.x - s.x); s.face = t === this.state.ball ? s.face + angDelta(s.face, a) * 0.5 : a; } // al balón se le pega hacia donde vas
  }

  /** Mejor objetivo dentro del cono (rivales, enemigos, jefe y blancos). */
  blanco(J, ang, maxAng, maxDist) {
    const s = J.s, S = this.state;
    let best = null, bs = 1e9;
    const mira = (o, extra) => {
      const dx = o.x - s.x, dz = o.z - s.z, d = hyp(dx, dz) - extra;
      if (d > maxDist) return;
      const a = Math.abs(angDelta(ang, Math.atan2(dz, dx)));
      if (a > maxAng) return;
      const sc = a * 6 + d * 0.15;
      if (sc >= bs || !this.esc.los(s.x, s.z, o.x, o.z)) return;
      bs = sc; best = o;
    };
    for (const o of S.players) if (o.alive && this.rival(J.i, o.i)) mira(o, 0);
    for (const o of S.foes) if (o.alive) mira(o, 0);
    if (S.ball && S.ball.st !== 'cae' && S.ball.st !== 'entra') mira(S.ball, S.ball.r);
    if (S.boss && S.boss.hp > 0) { mira(S.boss, S.boss.r); for (const p of S.boss.parts) if (p.alive) mira(p, 0); }
    for (const o of S.props) if (o.hp > 0 && (o.type === 'blanco' || o.type === 'muneco' || o.type === 'lanzador')) mira(o, 0);
    return best;
  }

  _llama(J) {
    const C = J.cap;
    if (!C.viva || J.sinGorra) return;
    if (C.s.st === 'ground') this._recoge(C);
    else if (C.s.st === 'out' && C.t > 0.06) { C.llamada = true; this._regresa(C); this.emit('recall', { i: J.i, x: C.s.x, z: C.s.z }); }
  }

  _lanza(J, carga) {
    const s = J.s;
    s.charging = false; s.charge = 0;
    const prendido = !!J.prendido;
    if (prendido) { J.prendido = false; carga = 1; }
    let ang = s.aim;
    const K = this.K, sp0 = lerp(CT.speedMin, CT.speedMax, carga) * K.gv;
    if (!J.aiming) {
      const t = this.blanco(J, ang, CT.assistMax, CT.assistRange);
      if (t) {
        const d = dist(t.x, t.z, s.x, s.z), lead = d / sp0 * 0.5;
        const q = Math.atan2(t.z + (t.vz || 0) * lead - s.z, t.x + (t.vx || 0) * lead - s.x);
        const err = angDelta(ang, q), a = Math.abs(err);
        ang += err * (a <= CT.assistFull ? 1 : clamp((CT.assistMax - a) / (CT.assistMax - CT.assistFull), 0, 1));
      }
    }
    const pw = s.power, sp = sp0 * (pw === 'sticker' ? WT.stickerSpeed : 1);
    const out = K.rebote || lerp(CT.outMin, CT.outMax, carga) * K.ga;
    // «Dos por uno»: primero sale la tuya (y te quedas con la otra puesta); si la tuya anda fuera, la segunda es copia y no vuelve
    const primera = !K.doble || !J.cap.viva, G = primera ? J.cap : this._nuevaGorra(J.i, true);
    const cx = Math.cos(ang), cz = Math.sin(ang), off = PT.radius + CT.radius * 0.6;
    this._despega(G, s.x + cx * off, s.z + cz * off, cx * sp, cz * sp, out, pw);
    this._ladoDeQuienLanza(G, s);
    s.hasCap = K.doble && primera; s.face = s.aim = ang; J.capT = 0;
    this._ataco(J);
    this.emit('throw', { i: J.i, x: s.x, z: s.z, ang, charge: carga, power: pw, ...(prendido ? { prendido } : {}) });
    if (pw === 'serigrafia') for (let k = 1; k <= 2; k++) {
      const g = this._nuevaGorra(J.i, true);
      const o = off - WT.tirajeGap * k;
      this._despega(g, s.x + cx * o, s.z + cz * o, cx * sp, cz * sp, out, null);
      this._ladoDeQuienLanza(g, s);
    }
  }

  _ladoDeQuienLanza(C, s) {
    if (this.esc.tags.length && this.esc.capHit(C.s.x, C.s.z, C.s.r, C.s.owner, s.x, s.z) && this.esc.tag) { C.s.x = this.esc.px; C.s.z = this.esc.pz; }
  }

  // ── Gorras ───────────────────────────────────────────────
  _nuevaGorra(owner, ghost, id = 0) {
    return {
      s: { id: id || this.nextCap++, owner, x: 0, z: 0, y: CT.y, vx: 0, vz: 0, st: 'ground', ghost, r: CT.radius, power: null, by: -1, bounced: false },
      viva: false, t: 0, v0: 0, out: 0, ret: 0, defT: 0, defTo: -1, fade: 0, mark: -1, trail: 0, portal: 0, kills: 0, toco: 0, llamada: false, propia: owner < JEFE_ID && !ghost,
    };
  }

  _despega(C, x, z, vx, vz, out, power) {
    const s = C.s;
    s.x = x; s.z = z; s.vx = vx; s.vz = vz; s.st = 'out'; s.y = CT.y; s.power = power; s.by = -1; s.bounced = false;
    s.r = CT.radius * (power === 'sticker' ? WT.stickerScale : 1) * (s.owner < JEFE_ID ? this.K.gr : 1);
    C.t = 0; C.v0 = hyp(vx, vz); C.out = out; C.ret = 0; C.defT = 0; C.fade = 0; C.trail = 0; C.portal = 0; C.kills = 0; C.toco = 0; C.llamada = false; C.trono = false; C.aviso = null; C.no = 0;
    this._marca(C, -1);
    if (!C.viva) { C.viva = true; this.C.push(C); this.state.caps.push(s); }
  }

  _quitaGorra(k) {
    const C = this.C[k];
    this._marca(C, -1);
    if (C.aviso) this.cartas.quitaAviso(C);
    C.viva = false;
    this.C.splice(k, 1); this.state.caps.splice(k, 1);
  }

  /** La gorra vuelve a la cabeza (sin evento). */
  _guardaGorra(J) {
    const k = this.C.indexOf(J.cap);
    if (k >= 0) this._quitaGorra(k);
    J.s.hasCap = !J.sinGorra;
    J.cap.s.power = null;
  }

  _atrapa(J) {
    const s = J.s, conDash = s.dash > 0;
    this._guardaGorra(J);
    J.capT = 0;
    if (conDash) s.dashCd = 0; // atraparla en pleno dash recarga el dash
    this.emit('catch', { i: J.i, x: s.x, z: s.z, dash: conDash });
  }

  _marca(C, id) {
    if (C.mark === id) return;
    C.mark = id;
    if (id >= 0 && id < this.n) this.emit('marked', { v: id, by: C.s.owner });
  }

  _regresa(C) {
    if (this.K.truena && C.s.st === 'out' && !C.trono) { this.cartas.quitaAviso(C); this.cartas.truena(C); }
    C.s.st = 'return'; C.t = 0; C.ret = Math.max(6, hyp(C.s.vx, C.s.vz)); this._marca(C, -1);
  }

  _recoge(C) {
    C.s.st = 'recall'; C.t = 0;
    this.emit('recall', { i: C.s.owner, x: C.s.x, z: C.s.z });
  }

  _tira(C, vx, vz) {
    const s = C.s;
    C.defT = 0; s.by = -1; this._marca(C, -1);
    if (s.ghost) { C.t = 99; s.st = 'ground'; C.fade = 99; return; }
    s.st = 'ground'; s.vx = vx; s.vz = vz; C.t = 0; C.fade = 0;
    this.emit('capGround', { owner: s.owner, x: s.x, z: s.z });
  }

  letal(C) { return C.s.st !== 'ground'; }

  _gorras() {
    for (let k = this.C.length - 1; k >= 0; k--) {
      const C = this.C[k];
      if (!this._vuela(C)) this._quitaGorra(k);
    }
    // marca visible de Tatuaje sobre la víctima
    for (const p of this.state.players) p.marked = false;
    for (const C of this.C) if (C.mark >= 0 && C.mark < this.n) this.state.players[C.mark].marked = true;
  }

  /** Un tick de una gorra suelta. false = desaparece. */
  _vuela(C) {
    const s = C.s, D = this.actor(s.owner), vivo = !!D && D.alive !== false && !(s.owner === JEFE_ID && D.hp <= 0);
    C.t += DT; C.portal = baja(C.portal);
    switch (s.st) {
      case 'out': {
        const k = this.K.rebote ? 0.8 : clamp(1 - C.t / C.out, 0, 1), sp = C.v0 * (0.3 + 0.7 * k);
        let l = hyp(s.vx, s.vz) || 1, dx = s.vx / l, dz = s.vz / l;
        if (s.power === 'tatuaje') {
          const t = this._presa(C);
          if (t) {
            this._marca(C, t.i ?? t.id ?? JEFE_ID);
            const a = Math.atan2(dz, dx), b = a + clamp(angDelta(a, Math.atan2(t.z - s.z, t.x - s.x)), -WT.homingTurn * DT, WT.homingTurn * DT);
            dx = Math.cos(b); dz = Math.sin(b);
          } else this._marca(C, -1);
        }
        if (this.K.metiche && s.owner < JEFE_ID && s.power !== 'tatuaje' && C.t > 0.08) { // «Gorra metiche»: se va tantito hacia quien tenga cerca
          const t = this._presa(C, 5.5);
          if (t) {
            const a = Math.atan2(dz, dx), q = angDelta(a, Math.atan2(t.z - s.z, t.x - s.x)), g = this.K.metiche * DT;
            if (Math.abs(q) < 1.9) { const b = a + clamp(q, -g, g); dx = Math.cos(b); dz = Math.sin(b); }
          }
        }
        if (this.K.truena && !C.aviso && !C.trono && C.t >= C.out - 0.3) this.cartas.avisa(C, C.out - C.t + 0.05);
        s.vx = dx * sp; s.vz = dz * sp;
        if (!this._avanza(C)) return false;
        if (s.st === 'out' && C.t >= C.out) {
          if (s.ghost) { if (this.K.truena) this._regresa(C); return false; }
          if (s.power === 'grafiti' && this.rules.graffitiWall) this._muroTag(C);
          this._regresa(C);
        }
        break;
      }
      case 'return': {
        if (!vivo) { if (s.owner >= JEFE_ID) return false; this._tira(C, s.vx * 0.3, s.vz * 0.3); break; }
        const tope = s.owner >= JEFE_ID ? Math.max(9, C.v0) : CT.returnSpeed * this.K.gret;
        C.ret = Math.min(tope, C.ret + CT.returnAccel * DT);
        const a = Math.atan2(s.vz, s.vx), giro = Math.min(CT.turnMax, CT.turnRate + CT.turnRamp * C.t) * DT;
        const q = (this.etapa && s.bounced && this.etapa.iman(C)) || D; // ya rebotó: si trae una diana de rebote enfrente, primero va por ella
        const b = a + clamp(angDelta(a, Math.atan2(q.z - s.z, q.x - s.x)), -giro, giro);
        s.vx = Math.cos(b) * C.ret; s.vz = Math.sin(b) * C.ret;
        if (!this._avanza(C)) return false;
        break;
      }
      case 'deflect': {
        // «Te la regreso»: sale derecho y puede noquear a su propio dueño
        if (!this._avanza(C)) return false;
        if (s.st !== 'deflect') break;
        C.defT = baja(C.defT);
        if (C.defT <= 0) { if (s.owner >= JEFE_ID) return false; s.by = -1; this._regresa(C); }
        break;
      }
      case 'recall': {
        if (!vivo) { this._tira(C, 0, 0); break; }
        const sp = Math.min(CT.recallSpeed, 4 + C.t * 40), dx = D.x - s.x, dz = D.z - s.z, l = hyp(dx, dz) || 1;
        s.vx = dx / l * sp; s.vz = dz / l * sp;
        s.x += s.vx * DT; s.z += s.vz * DT;
        s.y += (1.6 - s.y) * Math.min(1, DT * 8);
        break;
      }
      default: { // en el piso
        if (C.fade >= 99) return false;
        const f = Math.exp(-CT.friction * DT);
        s.vx *= f; s.vz *= f;
        if (s.vx * s.vx + s.vz * s.vz < 0.0004) { s.vx = 0; s.vz = 0; }
        s.x += s.vx * DT; s.z += s.vz * DT;
        this.peligros.arrastra(s, false);
        this.esc.resolve(s, s.r);
        s.y += (0.14 - s.y) * Math.min(1, DT * 10);
        if (this.esc.enVacio(s.x, s.z) >= 0) { // sobre un vacío regresa sola (o se pierde si su dueño ya cayó)
          if (!vivo) return false;
          this._recoge(C);
        } else if (vivo && C.t > CT.groundReturn && !C.fija) this._recoge(C);
        else if (!vivo) { C.fade += DT; if (C.fade > CT.fade) return false; }
      }
    }
    // rastro de aerosol (solo con la regla graffitiWall apagada)
    if (s.power === 'grafiti' && !this.rules.graffitiWall && s.st !== 'ground') {
      C.trail -= DT;
      if (C.trail <= 0) { C.trail = WT.sprayEvery; this.sprays.push({ x: s.x, z: s.z, owner: s.owner, t: WT.sprayLife }); this.emit('spray', { owner: s.owner, x: s.x, z: s.z }); }
    }
    return true;
  }

  /** A quién persigue una gorra con Tatuaje. */
  _presa(C, alcance = WT.homingRange) {
    let best = null, bd = alcance * alcance;
    const S = this.state, s = C.s;
    const ver = (o) => { const d = dist2(o.x, o.z, s.x, s.z); if (d < bd) { bd = d; best = o; } };
    for (const o of S.players) if (o.alive && o.invuln <= 0 && this.rival(s.owner, o.i)) ver(o);
    if (s.owner < JEFE_ID) {
      for (const o of S.foes) if (o.alive) ver(o);
      if (S.boss && S.boss.hp > 0) ver(S.boss);
    }
    return best;
  }

  /** Mueve la gorra y resuelve paredes, portales y muros de tag. false = desaparece. */
  _avanza(C) {
    const s = C.s, fx = s.x, fz = s.z, e = this.esc;
    s.x += s.vx * DT; s.z += s.vz * DT;
    if (this.peligros.portales && C.portal <= 0 && this.peligros.portalGorra(C)) return true;
    if (!e.capHit(s.x, s.z, s.r, s.owner, fx, fz)) return true;
    const nx = e.nx, nz = e.nz;
    s.x = e.px; s.z = e.pz;
    const v = hyp(s.vx, s.vz), dot = s.vx * nx + s.vz * nz;
    if (s.power === 'tinta') { this._charco(C); return true; }
    if (this.K.rebote && s.st === 'out') { // «Gorra loca»: rebota y rebota hasta que se cansa
      s.vx -= nx * 2 * dot; s.vz -= nz * 2 * dot; s.bounced = true; C.toco = 0;
      this.emit('bounce', { owner: s.owner, x: s.x, z: s.z, nx, nz });
      return true;
    }
    if (s.ghost) { if (this.K.truena) this._regresa(C); return false; }
    // de regreso y rozando (o apenas dando la vuelta): resbala por la orilla en vez de caerse
    if (s.st === 'return' && (dot > -v * 0.55 || C.t < 0.3)) {
      s.vx -= nx * dot; s.vz -= nz * dot;
      return true;
    }
    this.emit('bounce', { owner: s.owner, x: s.x, z: s.z, nx, nz });
    if (s.st === 'out') {
      if (s.power === 'grafiti' && this.rules.graffitiWall) this._muroTag(C);
      s.vx -= nx * 2 * dot; s.vz -= nz * 2 * dot;
      s.bounced = true;
      this._regresa(C);
      C.ret = hyp(s.vx, s.vz) * 0.8;
      return true;
    }
    if (s.owner >= JEFE_ID) return false;
    this._tira(C, nx * 3, nz * 3);
    return true;
  }

  _choques() {
    const S = this.state, T2 = PT.radius * PT.hitBody * this.K.cuerpo;
    for (let k = 0; k < this.C.length; k++) {
      const C = this.C[k], s = C.s;
      const desv = s.st === 'deflect';
      if (s.owner < this.n && !s.ghost && !desv) {
        const J = this.J[s.owner], p = J.s;
        if (p.alive && (s.st === 'return' || s.st === 'recall' || (s.st === 'out' && C.t > CT.earlyCatch))) {
          const cr = (p.dash > 0 ? CT.catchDash : CT.catchRadius) + (s.r - CT.radius);
          if (dist2(s.x, s.z, p.x, p.z) < cr * cr) { this._atrapa(J); k--; continue; }
        }
      }
      if (s.st === 'ground') continue;
      const att = desv ? s.by : s.owner;
      if (S.phase !== 'play') continue;
      // contra jugadores
      for (let i = 0; i < this.n; i++) {
        const V = this.J[i], v = V.s;
        if (!v.alive || v.invuln > 0 || !this.rival(att, i)) continue;
        const m = s.r + T2 * (v.dash > 0 ? PT.dashHitMult : 1);
        if (dist2(s.x, s.z, v.x, v.z) >= m * m) continue;
        if (this.modo.id === 'lata') {
          if (S.hot && S.hot.holder === att) this._pasaLata(att, i);
          continue;
        }
        const causa = this._causa(C);
        if (s.power === 'tinta') this._charco(C); // a quien le pega, le pega; el charco es para los de junto
        if (this.rules.soloBanda && !this.stage && !desv && !s.bounced) { // Puras bandas: derecho solo empuja
          if (C.toco & (1 << i)) continue;
          C.toco |= 1 << i;
          const l = hyp(s.vx, s.vz) || 1;
          this.empujar(V, s.vx / l, s.vz / l, 1.4, att);
          this.emit('shove', { i: att, v: i, x: v.x, z: v.z, what: 1, ang: Math.atan2(s.vz, s.vx) });
          continue;
        }
        const fuerza = this.dano(V, att, causa, s.vx, s.vz);
        if (fuerza === 'escudo') {
          if (s.owner >= JEFE_ID) { C.defT = 0; s.st = 'ground'; C.fade = 99; break; }
          const dx = s.x - v.x, dz = s.z - v.z, l = hyp(dx, dz) || 1;
          this._tira(C, dx / l * 6, dz / l * 6);
          break;
        }
        if (fuerza === 'ko') C.kills++;
      }
      if (s.st === 'ground') continue;
      // contra enemigos, jefe y blancos
      if (att < JEFE_ID && this.stage) this._gorraVsMundo(C, att);
      else if (att >= JEFE_ID && this.etapa) this.etapa.gorraGris(C);
      if (this.peligros.cabra && s.st !== 'recall' && this.peligros.tocaCabra(s.x, s.z, s.r)) {
        this.emit('clank', { x: s.x, z: s.z, a: s.owner, b: -1 });
        this._tira(C, -s.vx * 0.3, -s.vz * 0.3);
      }
    }
    // gorra contra gorra: ¡CLANK!
    for (let i = 0; i < this.C.length; i++) {
      const a = this.C[i];
      if (a.s.st === 'ground') continue;
      for (let j = i + 1; j < this.C.length; j++) {
        const b = this.C[j];
        if (b.s.st === 'ground' || !this._contrarias(a.s, b.s)) continue;
        const m = (a.s.r + b.s.r) * CT.clank;
        if (dist2(a.s.x, a.s.z, b.s.x, b.s.z) >= m * m) continue;
        let nx = a.s.x - b.s.x, nz = a.s.z - b.s.z; const l = hyp(nx, nz) || 1; nx /= l; nz /= l;
        this.emit('clank', { x: (a.s.x + b.s.x) / 2, z: (a.s.z + b.s.z) / 2, a: a.s.owner, b: b.s.owner });
        this._tira(a, nx * 7, nz * 7); this._tira(b, -nx * 7, -nz * 7);
        break;
      }
    }
  }

  _contrarias(a, b) {
    const x = a.st === 'deflect' ? a.by : a.owner, y = b.st === 'deflect' ? b.by : b.owner;
    if (x === y) return false;
    if (x >= JEFE_ID && y >= JEFE_ID) return false;
    if (x >= JEFE_ID || y >= JEFE_ID) return true;
    return this.state.players[x].team !== this.state.players[y].team;
  }

  _causa(C) {
    const s = C.s;
    if (s.ghost && s.owner < JEFE_ID) return 'tiraje';
    if (s.st === 'deflect') return 'teLaRegreso';
    if (s.bounced) return 'deBanda';
    if (s.st === 'return' || s.st === 'recall') return 'deRegreso';
    return 'gorrazo';
  }

  _gorraVsMundo(C, att) {
    const s = C.s, S = this.state;
    for (let f = 0; f < this.F.length; f++) {
      const F = this.F[f], v = F.s;
      if (!v.alive || v.invuln > 0) continue;
      const m = s.r + F.def.r * 0.92;
      if (dist2(s.x, s.z, v.x, v.z) >= m * m) continue;
      if (s.power === 'tinta') { this._charco(C); return; }
      const r = golpeaEnemigo(this, F, { by: att, causa: this._causa(C), x: s.x, z: s.z, vx: s.vx, vz: s.vz, gorra: C });
      if (r === 'ko') this._cuentaCombo(C, att);
      if (r === 'bloqueo') { this._rebotaEn(C, v.x, v.z); return; }
    }
    if (this.jefe && this.jefe.vivo()) {
      const r = this.jefe.gorra(C, att);
      if (r) { const p = this.jefe.toque; this._rebotaEn(C, p.x, p.z, r === 'pega'); return; }
    }
    if (this.etapa) this.etapa.gorra(C, att);
  }

  _cuentaCombo(C, att) { C.kills++; if (C.kills === 2 && this.etapa) this.etapa.anota('combo', att); }

  /** Una gorra que pega contra algo duro (escudo, cuernos, carcasa): rebota y vuelve con su dueño. */
  _rebotaEn(C, cx, cz, callada = false) {
    const s = C.s;
    let nx = s.x - cx, nz = s.z - cz; const l = hyp(nx, nz) || 1; nx /= l; nz /= l;
    if (!callada) this.emit('clank', { x: s.x, z: s.z, a: s.owner, b: -1 });
    if (s.ghost) { s.st = 'ground'; C.fade = 99; return; }
    if (s.st === 'recall') return;
    if (s.owner >= JEFE_ID) { s.st = 'ground'; C.fade = 99; return; }
    const v = Math.max(8, hyp(s.vx, s.vz) * 0.8);
    s.vx = nx * v; s.vz = nz * v;
    this._regresa(C);
    s.by = -1; C.defT = 0;
    C.ret = v;
  }

  // ── Golpes y empujones ───────────────────────────────────
  _golpes() {
    const S = this.state;
    if (S.phase !== 'play') return;
    for (const J of this.J) {
      if (!J.s.alive) continue;
      if (J.swingT > 0) this._golpe(J);
      if (J.empuje > 0) this._empuja(J);
    }
  }

  _enArco(s, x, z, alcance, medio) {
    const dx = x - s.x, dz = z - s.z, d2 = dx * dx + dz * dz;
    if (d2 > alcance * alcance) return false;
    if (d2 < 0.04) return true;
    return Math.abs(angDelta(s.face, Math.atan2(dz, dx))) <= medio;
  }

  _golpe(J) {
    const s = J.s, S = this.state, arco = PT.hitArc / 2;
    // primero las gorras: desviar salva
    for (let k = 0; k < this.C.length; k++) {
      const C = this.C[k], c = C.s;
      if (c.st === 'ground' || C.golpeadaPor === J.swing) continue;
      const att = c.st === 'deflect' ? c.by : c.owner;
      if (att === J.i || (att < JEFE_ID && !this.rival(att, J.i))) continue;
      if (!this._enArco(s, c.x, c.z, PT.hitRange + 0.3 + (c.r - CT.radius), arco + 0.35)) continue;
      C.golpeadaPor = J.swing;
      this._desvia(C, J, att);
    }
    for (const V of this.J) {
      const v = V.s;
      if (V === J || !v.alive || V.golpe === J.swing || !this.rival(J.i, V.i) || v.invuln > 0) continue;
      if (!this._enArco(s, v.x, v.z, PT.hitRange, arco)) continue;
      V.golpe = J.swing;
      // golpe contra golpe: rebotan los dos
      if (V.swingT > 0 && this._enArco(v, s.x, s.z, PT.hitRange, arco)) {
        J.golpe = V.swing;
        const dx = v.x - s.x, dz = v.z - s.z, l = hyp(dx, dz) || 1;
        this.empujar(V, dx / l, dz / l, PT.parryPush, J.i); this.empujar(J, -dx / l, -dz / l, PT.parryPush, V.i);
        J.swingT = 0; V.swingT = 0;
        this.emit('clank', { x: (s.x + v.x) / 2, z: (s.z + v.z) / 2, a: J.i, b: V.i });
        return;
      }
      if (this.modo.id === 'lata') { this._credito(V, J.i); if (S.hot && S.hot.holder === J.i) this._pasaLata(J.i, V.i); continue; }
      this._credito(V, J.i);
      const da = this.dano(V, J.i, 'zaz', v.x - s.x, v.z - s.z);
      if (da === 'escudo' && this.K.golpe) { const dx = v.x - s.x, dz = v.z - s.z, l = hyp(dx, dz) || 1; this.empujar(V, dx / l, dz / l, 3, J.i); } // a mano limpia el primer golpe avienta
    }
    if (!this.stage) return;
    for (const F of this.F) {
      if (!F.s.alive || F.golpe === J.swing || F.s.invuln > 0) continue;
      if (!this._enArco(s, F.s.x, F.s.z, PT.hitRange + F.def.r - PT.radius, arco)) continue;
      F.golpe = J.swing;
      const r = golpeaEnemigo(this, F, { by: J.i, causa: 'zaz', x: s.x, z: s.z, vx: F.s.x - s.x, vz: F.s.z - s.z, gorra: null });
      if (r === 'bloqueo') {
        const dx = s.x - F.s.x, dz = s.z - F.s.z, l = hyp(dx, dz) || 1;
        this.empujar(J, dx / l, dz / l, 1.6, F.s.id);
        this.emit('clank', { x: (s.x + F.s.x) / 2, z: (s.z + F.s.z) / 2, a: J.i, b: F.s.id });
        J.swingT = 0;
        return;
      }
    }
    if (this.jefe && this.jefe.vivo() && this.jefe.golpeado(J, 'zaz') === 'bloqueo') { J.swingT = 0; return; }
    if (this.etapa) this.etapa.golpe(J);
  }

  /** «Te la regreso»: la gorra sale hacia su dueño. Si el dueño la vuelve a pegar, va contra quien se la mandó. */
  _desvia(C, J, att) {
    const s = C.s, D = this.actor(s.owner);
    if (s.owner < this.n) this._credito(this.J[s.owner], J.i);
    const vivo = D && D.alive !== false;
    if (!this.rules.deflectReturn || s.ghost || !vivo || this.modo.id === 'lata') {
      this.emit('deflect', { i: J.i, owner: s.owner, x: s.x, z: s.z, ret: false });
      this._tira(C, Math.cos(J.s.face) * 9, Math.sin(J.s.face) * 9);
      return;
    }
    const rally = s.st === 'deflect';
    const blanco = this.actor(att) || D;
    const v = clamp(hyp(s.vx, s.vz) * CT.deflectMult, 14, rally ? CT.rallyMax : CT.deflectMax);
    let dx = blanco.x - s.x, dz = blanco.z - s.z, l = hyp(dx, dz);
    if (l < 0.05) { dx = Math.cos(J.s.face); dz = Math.sin(J.s.face); l = 1; }
    s.vx = dx / l * v; s.vz = dz / l * v; s.y = CT.y;
    s.st = 'deflect'; s.by = J.i; s.power = null; s.bounced = false;
    C.defT = Math.max(CT.deflectTime, Math.min(1.1, l / v + 0.12)); C.t = 0; C.kills = 0;
    this._marca(C, -1);
    this.emit('deflect', { i: J.i, owner: s.owner, x: s.x, z: s.z, ret: true });
    if (this.etapa) this.etapa.anota('desvio', J.i);
  }

  _empuja(J) {
    const s = J.s, arco = PT.hitArc / 2, id = J.shoveId;
    for (const V of this.J) {
      const v = V.s;
      if (V === J || !v.alive || V.golpe === id || !this.rival(J.i, V.i) || v.invuln > 0) continue;
      if (!this._enArco(s, v.x, v.z, PT.hitRange, arco)) continue;
      V.golpe = id;
      const dx = v.x - s.x, dz = v.z - s.z, l = hyp(dx, dz);
      this.empujar(V, l > 0.01 ? dx / l : Math.cos(s.face), l > 0.01 ? dz / l : Math.sin(s.face), PT.shoveDist, J.i);
      this.emit('shove', { i: J.i, v: V.i, x: v.x, z: v.z, what: 1 });
      if (this.state.hot && this.state.hot.holder === J.i) this._pasaLata(J.i, V.i);
    }
    for (const F of this.F) {
      if (!F.s.alive || F.golpe === id) continue;
      if (!this._enArco(s, F.s.x, F.s.z, PT.hitRange + F.def.r - PT.radius, arco)) continue;
      F.golpe = id;
      const dx = F.s.x - s.x, dz = F.s.z - s.z, l = hyp(dx, dz) || 1;
      F.empujon(dx / l, dz / l, PT.shoveDist, J.i);
      this.emit('shove', { i: J.i, v: F.s.id, x: F.s.x, z: F.s.z, what: 1 });
    }
    if (this.jefe && this.jefe.vivo() && this.jefe.golpe !== id && this.jefe.alcance(s, arco)) {
      this.jefe.golpe = id;
      this.jefe.empujon(J);
      this.emit('shove', { i: J.i, v: JEFE_ID, x: this.state.boss.x, z: this.state.boss.z, what: 1 });
    }
    for (const C of this.C) {
      const c = C.s;
      if (c.owner === J.i || c.st !== 'ground' || C.golpeadaPor === id || (c.owner < this.n && !this.rival(J.i, c.owner))) continue;
      if (!this._enArco(s, c.x, c.z, PT.hitRange, arco + 0.3)) continue;
      C.golpeadaPor = id;
      const dx = c.x - s.x, dz = c.z - s.z, l = hyp(dx, dz) || 1;
      c.vx = dx / l * PT.shoveKick * CT.friction; c.vz = dz / l * PT.shoveKick * CT.friction;
      this.emit('shove', { i: J.i, v: c.owner, x: c.x, z: c.z, what: 2 });
    }
    if (this.etapa) this.etapa.empujon(J, arco);
  }

  /** Empujón que el jugador no controla. (dx,dz) unitario, d en metros. */
  empujar(V, dx, dz, d, by) {
    const v = V.s;
    v.push = PT.shoveTime; v.dash = 0; J0(V);
    V.pushX = dx * d / PT.shoveTime; V.pushZ = dz * d / PT.shoveTime;
    this._credito(V, by);
  }

  _credito(V, by) {
    if (by < 0 || by === V.i || !V.s.alive) return;
    if (by < this.n && !this.rival(by, V.i)) return;
    V.creditBy = by; V.creditT = VT.credit;
  }

  // ── Daño, KO y reaparición ───────────────────────────────
  /** Intenta noquear. Devuelve 'ko' | 'escudo' | 'nada'. */
  dano(V, by, causa, kx = 0, kz = 0) {
    const v = V.s;
    if (!v.alive || v.invuln > 0 || this.state.phase !== 'play') return 'nada';
    if (v.shield) {
      v.shield = false; v.invuln = 0.7;
      this._credito(V, by);
      this.emit('shieldBreak', { v: V.i, by, x: v.x, z: v.z });
      return 'escudo';
    }
    this.ko(V, by, causa, kx, kz);
    return 'ko';
  }

  /** Peligros sin dueño: si alguien te empujó hace poco, el KO es suyo. */
  autor(V) { return V.creditT > 0 ? V.creditBy : -1; }

  ko(V, by, causa, kx = 0, kz = 0) {
    const S = this.state, v = V.s;
    if (!v.alive || S.phase !== 'play') return;
    if (this.etapa && this.etapa.perdona(V, by, causa)) return;
    v.alive = false; v.charging = false; v.charge = 0; v.power = null; v.shield = false;
    v.push = 0; v.dash = 0; v.stun = 0; v.hit = 0; v.shove = 0; v.slip = 0; v.slow = 0;
    V.swingT = 0; V.empuje = 0; V.deadT = 0;
    if (by >= 0 && by < this.n && by !== V.i) { S.players[by].kos++; if (this.modo.id === 'lata') S.players[by].score++; }
    const hueco = causa === 'vacio' || causa === 'trituradora';
    if (hueco) v.falls++;
    if (v.gold) this._sueltaOro(V, hueco);
    const kl = hyp(kx, kz) || 1;
    this.emit('ko', { v: V.i, by, cause: causa, x: v.x, z: v.z, dx: kx / kl, dz: kz / kl });
    if (hueco) this.emit('fall', { v: V.i, x: v.x, z: v.z, kind: causa });
    if (this.barda && by >= 0 && by < this.n) {
      this.barda.pinta(v.x, v.z, TUNING.pinta.splat, this.barda.dueno(by));
      this.emit('paintKo', { owner: this.barda.dueno(by), x: v.x, z: v.z, r: TUNING.pinta.splat });
    }
    S.freeze = this.modo.respawn ? RT.freezeRespawn : RT.freezeKo;
    if (this.modo.respawn) {
      v.respawnT = this.fut ? this.fut.espera(v.team) : this.modo.id === 'pinta' ? TUNING.pinta.respawn : this.modo.id === 'dorada' ? TUNING.dorada.respawn : TUNING.stage.respawn;
      if (this.etapa) this.etapa.cayo(V);
    }
  }

  _muerto(J) {
    const s = J.s;
    J.deadT += DT;
    if (s.benched || !this.modo.respawn || s.respawnT <= 0 || this.state.phase !== 'play') return;
    s.respawnT = baja(s.respawnT);
    if (s.respawnT <= 0) this.revive(J);
  }

  revive(J) {
    const [x, z] = this._dondeRevivir(J);
    this._coloca(J, x, z);
    J.s.invuln = PT.respawnInvuln;
    this.emit('respawn', { i: J.i, x, z });
  }

  /** El punto de salida más lejos de rivales, gorras y peligros. */
  _dondeRevivir(J) {
    const S = this.state, sp = this.fut ? this.fut.vuelta[J.s.team] : (this.stage && this.stage.spawns) || this.esc.def.spawns;
    let best = sp[0], bs = -1e9;
    for (let k = 0; k < sp.length; k++) {
      const [x, z] = sp[k];
      let d = 11;
      for (const o of S.players) if (o.alive && this.rival(o.i, J.i)) d = Math.min(d, dist(o.x, o.z, x, z));
      for (const o of S.foes) if (o.alive) d = Math.min(d, dist(o.x, o.z, x, z));
      if (S.boss && S.boss.hp > 0) d = Math.min(d, dist(S.boss.x, S.boss.z, x, z) - 1);
      let sc = d + this.rng.next() * 1.5;
      for (const c of S.caps) if (c.st !== 'ground' && dist2(c.x, c.z, x, z) < 9) sc -= 5;
      if (this.riesgo(x, z, 0.8) > 0) sc -= 12;
      if (!this.modo.coop && S.gold && dist(S.gold.x, S.gold.z, x, z) < 5) sc -= 4;
      if (this.modo.coop) for (const o of S.players) if (o.alive && o.i !== J.i) sc -= dist(o.x, o.z, x, z) * 0.15;
      for (const o of S.players) if (o.alive && dist2(o.x, o.z, x, z) < 1.5) sc -= 6;
      if (sc > bs) { bs = sc; best = sp[k]; }
    }
    return best;
  }

  /** V1: quien se queda sobre un vacío cae. Perdón de ~80 ms en la orilla (o de casi nada si lo empujaron). */
  _caidas() {
    const e = this.esc;
    if (!e.voids.length) return;
    for (const J of this.J) {
      const s = J.s;
      if (!s.alive) continue;
      if (s.dash > 0 || s.push > 0) { J.coy = 0; continue; }
      const k = e.enVacio(s.x, s.z, VT.inset);
      if (k < 0) { J.coy = Math.max(0, J.coy - DT); continue; }
      J.coy += DT;
      if (J.coy + 1e-6 < (J.pushAgo < 0.3 ? VT.coyotePush : VT.coyote)) continue;
      const kind = e.voids[k].kind;
      this.ko(J, this.autor(J), kind === 'trituradora' ? 'trituradora' : 'vacio');
    }
  }

  _separa() {
    const P = this.state.players, r2 = PT.radius * 2 * this.K.ancho, n = this.n;
    let toco = false;
    for (let i = 0; i < n; i++) {
      const a = P[i]; if (!a.alive) continue;
      for (let j = i + 1; j < n; j++) {
        const b = P[j]; if (!b.alive) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
        if (d2 >= r2 * r2) continue;
        const d = Math.sqrt(d2), k = (r2 - d) / 2;
        const ux = d > 1e-4 ? dx / d : 1, uz = d > 1e-4 ? dz / d : 0;
        a.x -= ux * k; a.z -= uz * k; b.x += ux * k; b.z += uz * k;
        toco = true;
      }
      for (let f = 0; f < this.F.length; f++) {
        const F = this.F[f], b = F.s;
        if (!b.alive || F.def.y || b.act === 'nace') continue;
        const m = PT.radius + F.def.r, dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
        if (d2 >= m * m) continue;
        const d = Math.sqrt(d2) || 1, k = m - d;
        a.x -= dx / d * k * 0.35; a.z -= dz / d * k * 0.35; b.x += dx / d * k * 0.65; b.z += dz / d * k * 0.65;
        toco = true;
      }
      if (this.jefe && this.jefe.solido()) {
        const b = this.state.boss, m = PT.radius + b.r, dx = a.x - b.x, dz = a.z - b.z, d2 = dx * dx + dz * dz;
        if (d2 < m * m) { const d = Math.sqrt(d2) || 1; a.x = b.x + dx / d * m; a.z = b.z + dz / d * m; toco = true; }
      }
      if (this.etapa && this.etapa.estorba(a)) toco = true;
    }
    if (!toco) return;
    const solid = this.state.phase !== 'play';
    for (let i = 0; i < n; i++) if (P[i].alive) this.esc.resolve(P[i], PT.radius, solid);
    for (const F of this.F) if (F.s.alive && !F.def.y) this.esc.resolve(F.s, F.def.r);
  }

  // ── Latas, charcos, muros de tag, caja DROP ──────────────
  get latasOn() {
    return this.rules.powerUps && this.modo.cans && !(this.mods && this.mods.latas === false);
  }

  _latas() {
    const S = this.state, K = TUNING.cans;
    if (this.latasOn && !S.sudden) { // en la muerte súbita ya no caen: con tanto parche la ronda acababa en empate
      this.lataTimer -= DT;
      const max = this.K.latasMax || K.max + (this.n > 5 ? 1 : 0);
      if (this.lataTimer <= 0 && S.cans.length < max) {
        const ev = this.K.latas || (this.mods && this.mods.latas) || this.cfg.cansEvery || K.every;
        this.lataTimer = this.rng.range(ev[0], ev[1]);
        this.ponLata();
      }
    }
    for (let k = S.cans.length - 1; k >= 0; k--) {
      const c = S.cans[k];
      c.t += DT;
      this.peligros.arrastra(c, false);
      if (S.sudden === 2) { c.x = clamp(c.x, S.walls.x0 + 0.6, S.walls.x1 - 0.6); this.esc.resolve(c, 0.4); }
      if (this.esc.enVacio(c.x, c.z) >= 0 || c.t > K.life) { S.cans.splice(k, 1); this.emit('canGone', { id: c.id, x: c.x, z: c.z }); continue; }
      let quien = null, bd = K.pick * K.pick;
      for (const J of this.J) if (J.s.alive) { const d = dist2(J.s.x, J.s.z, c.x, c.z); if (d < bd) { bd = d; quien = J; } }
      if (!quien) continue;
      if (c.type === 'bordado') quien.s.shield = true; else quien.s.power = c.type;
      S.cans.splice(k, 1);
      this.emit('canTake', { i: quien.i, id: c.id, type: c.type, x: c.x, z: c.z });
      if (this.etapa) this.etapa.anota('lata', quien.i, c.type);
    }
  }

  ponLata(type = null, x = null, z = null) {
    const S = this.state;
    if (!type) type = this.rng.pick((this.mods && this.mods.tipos) || POWERUPS);
    if (x === null) [x, z] = this.esc.puntoLibre(this.rng, 1, VT.margin + 0.2, (px, pz) => {
      for (const o of S.players) if (o.alive && dist2(o.x, o.z, px, pz) <= 6.25) return false;
      return this.riesgo(px, pz, 0.3) === 0;
    });
    const c = { id: this.nextId++, x, z, type, t: 0 };
    S.cans.push(c);
    this.emit('canSpawn', { id: c.id, x, z, type });
    return c;
  }

  _charco(C) {
    const s = C.s;
    this.nuevoCharco(s.x, s.z, WT.puddleR, s.st === 'deflect' ? s.by : s.owner, 'ink', WT.puddleGrow);
    s.power = null;
    if (s.ghost || s.owner >= JEFE_ID || s.st === 'ground') this._tira(C, 0, 0); else this._regresa(C); // la gorra vuelve: antes se quedaba tirada y traer la lata era un castigo
  }

  nuevoCharco(x, z, r, owner, kind, dur) {
    const p = { id: this.nextId++, x, z, r: kind === 'ink' ? 0.05 : r, owner, t: 0, dur, kind };
    this.state.puddles.push(p);
    this.emit('puddle', { id: p.id, x, z, r, owner, kind, st: 'start', dur });
    return p;
  }

  _charcos() {
    const S = this.state;
    for (let k = S.puddles.length - 1; k >= 0; k--) {
      const p = S.puddles[k];
      p.t += DT;
      if (p.kind === 'ink') {
        p.r = Math.max(0.05, WT.puddleR * Math.min(1, p.t / p.dur));
        if (p.t + 1e-6 < p.dur) continue;
        S.puddles.splice(k, 1);
        this.emit('puddle', { id: p.id, x: p.x, z: p.z, r: WT.puddleR, owner: p.owner, kind: 'ink', st: 'boom' });
        const R2 = WT.puddleR * WT.puddleR;
        for (const V of this.J) {
          if (!V.s.alive || !this.rival(p.owner, V.i) || dist2(V.s.x, V.s.z, p.x, p.z) >= R2) continue;
          this.dano(V, p.owner, 'splash', V.s.x - p.x, V.s.z - p.z);
        }
        if (p.owner < JEFE_ID && this.stage) {
          for (const F of [...this.F]) if (F.s.alive && F.s.invuln <= 0 && dist2(F.s.x, F.s.z, p.x, p.z) < R2) golpeaEnemigo(this, F, { by: p.owner, causa: 'splash', x: p.x, z: p.z, vx: 0, vz: 0, gorra: null, area: true });
          if (this.jefe && this.jefe.vivo() && dist(S.boss.x, S.boss.z, p.x, p.z) < WT.puddleR + S.boss.r * 0.7) this.jefe.area(p.owner, p.x, p.z);
          if (this.etapa) this.etapa.area(p.owner, p.x, p.z, WT.puddleR);
        }
        if (this.barda) this.barda.pinta(p.x, p.z, TUNING.pinta.puddle, this.barda.dueno(p.owner));
        continue;
      }
      // café (resbala) y pintura gris (alenta)
      if (p.t >= p.dur) { S.puddles.splice(k, 1); this.emit('puddle', { id: p.id, x: p.x, z: p.z, r: p.r, owner: p.owner, kind: p.kind, st: 'end' }); continue; }
      const R2 = p.r * p.r;
      for (const V of this.J) {
        const v = V.s;
        if (!v.alive || v.dash > 0 || dist2(v.x, v.z, p.x, p.z) > R2) continue;
        if (p.kind === 'coffee') v.slip = Math.max(v.slip, 0.12); else v.slow = Math.max(v.slow, 0.2);
      }
    }
    for (let k = this.sprays.length - 1; k >= 0; k--) { this.sprays[k].t -= DT; if (this.sprays[k].t <= 0) this.sprays.splice(k, 1); }
  }

  _muroTag(C) {
    const s = C.s;
    let l = hyp(s.vx, s.vz), dx = l > 1e-4 ? s.vx / l : 1, dz = l > 1e-4 ? s.vz / l : 0;
    const ang = Math.atan2(dx, -dz); // perpendicular al vuelo
    const t = { id: this.nextId++, x: s.x, z: s.z, ang, len: WT.tagLen, owner: s.owner, t: WT.tagLife };
    this.state.tags.push(t);
    this.esc.tags.push({ s: t, ux: Math.cos(ang), uz: Math.sin(ang), hl: WT.tagLen / 2, ht: WT.tagThick / 2 });
    s.power = null;
    this.emit('tagWall', { id: t.id, x: t.x, z: t.z, ang, owner: s.owner });
  }

  _tags() {
    const T = this.state.tags;
    for (let k = T.length - 1; k >= 0; k--) {
      T[k].t -= DT;
      if (T[k].t <= 0) { this.esc.tags.splice(this.esc.tags.findIndex((w) => w.s === T[k]), 1); T.splice(k, 1); }
    }
  }

  _cajaDrop() {
    const D = this.esc.def.hazards.drop, S = this.state;
    if (!D || this.peligros.apagado) return;
    if (!S.drop) {
      if (S.playT < this.dropNext - D.warn) return;
      const [x, z] = this.esc.puntoLibre(this.rng, 1, VT.margin + 0.2);
      S.drop = { x, z, t: Math.max(0, this.dropNext - S.playT) };
      this.emit('dropWarn', { x, z, t: S.drop.t });
      return;
    }
    S.drop.t = Math.max(0, this.dropNext - S.playT);
    if (S.playT < this.dropNext) return;
    const { x, z } = S.drop;
    S.drop = null; this.dropNext += D.every;
    const type = this.latasOn ? this.rng.pick(POWERUPS) : null;
    this.emit('dropLand', { x, z, r: D.radius, type });
    for (const V of this.J) if (V.s.alive && dist2(V.s.x, V.s.z, x, z) <= D.radius * D.radius) this.dano(V, this.autor(V), 'drop', V.s.x - x, V.s.z - z);
    for (const F of [...this.F]) if (F.s.alive && dist2(F.s.x, F.s.z, x, z) <= 1.5) golpeaEnemigo(this, F, { by: F.creditT > 0 ? F.creditBy : -1, causa: 'drop', x, z, vx: 0, vz: 0, gorra: null, area: true });
    if (type) this.ponLata(type, x, z);
  }

  // ── Gorra Dorada ─────────────────────────────────────────
  _gorraDorada() {
    const g = this.rng.pick(this.esc.def.gold);
    this.state.gold = { x: g[0], z: g[1], holder: -1, t: 0 };
    this.oroCandado = 0;
  }

  _oro() {
    const S = this.state, g = S.gold, D = TUNING.dorada;
    this.oroCandado = baja(this.oroCandado || 0);
    if (g.holder >= 0) {
      const J = this.J[g.holder], s = J.s;
      g.x = s.x; g.z = s.z; g.t = 0;
      J.goldT += DT * valeDorada(S.playT);
      const entero = Math.floor(J.goldT + 1e-6);
      if (entero > s.score) {
        if (S.teamScore) S.teamScore[s.team] += entero - s.score;
        s.score = entero;
      }
      return;
    }
    g.t += DT;
    this.peligros.arrastra(g, false);
    this.esc.resolve(g, 0.45);
    if (this.esc.enVacio(g.x, g.z) >= 0 || g.t > D.idle) {
      const viejo = { x: g.x, z: g.z };
      this._gorraDorada();
      this.emit('goldReset', { x: S.gold.x, z: S.gold.z, x0: viejo.x, z0: viejo.z });
      return;
    }
    if (this.oroCandado > 0) return;
    let quien = null, bd = D.pick * D.pick;
    for (const J of this.J) if (J.s.alive) { const d = dist2(J.s.x, J.s.z, g.x, g.z); if (d < bd) { bd = d; quien = J; } }
    if (!quien) return;
    g.holder = quien.i;
    quien.s.gold = true;
    this.emit('goldTake', { i: quien.i, x: g.x, z: g.z });
  }

  _sueltaOro(V, hueco) {
    const g = this.state.gold;
    V.s.gold = false;
    if (!g || g.holder !== V.i) return;
    g.holder = -1; g.t = 0;
    this.oroCandado = TUNING.dorada.lock;
    this.emit('goldLose', { i: V.i, x: V.s.x, z: V.s.z });
    if (hueco) this._gorraDorada(); else { g.x = V.s.x; g.z = V.s.z; }
  }

  // ── Lata Caliente ────────────────────────────────────────
  _pegaLata(evita) {
    const S = this.state, vivos = S.players.filter((p) => p.alive);
    for (const p of S.players) p.hot = false;
    if (vivos.length < 2) { S.hot = null; return; }
    const cand = vivos.filter((p) => p.i !== evita);
    const h = this.rng.pick(cand.length ? cand : vivos), L = TUNING.lata;
    const [m0, m1] = L.mecha[Math.min(8, vivos.length)], max = this.rng.range(m0, m1);
    this.hotDe = -1;
    S.hot = { holder: h.i, t: max, max };
    h.hot = true;
    this.hotImmune = -1; this.hotImmuneT = 0;
    this.emit('hotPass', { to: h.i, from: -1, t: max, x: h.x, z: h.z });
  }

  _pasaLata(de, a) {
    const S = this.state;
    if (!S.hot || S.hot.holder !== de || de === a || !S.players[a].alive) return;
    if (a === this.hotImmune && this.hotImmuneT > 0) return;
    S.players[de].hot = false; S.players[a].hot = true;
    S.hot.holder = a; this.hotDe = de;
    this.hotImmune = de; this.hotImmuneT = TUNING.lata.immune;
    this.emit('hotPass', { to: a, from: de, t: S.hot.t, x: S.players[a].x, z: S.players[a].z });
  }

  _caliente() {
    const S = this.state;
    this.hotImmuneT = baja(this.hotImmuneT);
    if (!S.hot) { if (this.grace < 0 && S.players.filter((p) => p.alive).length >= 2) this._pegaLata(-1); return; }
    const V = this.J[S.hot.holder];
    if (!V.s.alive) { this._pegaLata(-1); return; }
    S.hot.t = baja(S.hot.t);
    if (S.hot.t > 0) return;
    this.emit('hotBoom', { v: V.i, x: V.s.x, z: V.s.z });
    S.hot = null; V.s.hot = false; V.s.shield = false;
    this.ko(V, this.hotDe, 'lata'); // el punto es de quien se la dejó
    this._pegaLata(-1);
  }

  // ── Reloj, muerte súbita y fin de ronda ──────────────────
  _reloj() {
    const S = this.state;
    S.playT += DT; S.matchT += DT;
    if (S.timeLeft !== null) {
      S.timeLeft = baja(S.timeLeft);
      if (this.modo.id === 'pinta' && S.timeLeft <= 0) { this._finPorPuntos('tiempo'); return; }
    }
    if (this.fut) { this.fut.reloj(); return; }
    if (this.modo.id === 'dorada') {
      const T = TUNING.dorada;
      const lider = S.teamScore ? Math.max(...S.teamScore) : Math.max(...S.players.map((p) => p.score));
      if (lider >= S.points) { this._finPorPuntos('puntos'); return; }
      if (S.playT >= T.maxTime) { this._finPorPuntos('tiempo'); return; }
    }
    const K = this.K, ya = K.sudAt || RT.suddenAt;
    if (!K.sudAt && (!this.modo.sudden || !this.rules.suddenDeath)) {
      // sin muerte súbita ninguna ronda es eterna: a los 3 min se da empate
      if (this.modo.rounds && S.playT >= 180) this._finRonda(-1, 'tiempo');
      return;
    }
    if (S.sudden === 0 && S.playT >= ya) { S.sudden = 1; this.emit('sudden', { st: 1 }); }
    if (S.sudden === 1 && S.playT >= ya + RT.suddenWarn) { S.sudden = 2; this.emit('sudden', { st: 2 }); }
    if (S.sudden === 2) {
      const max = Math.max(0, this.esc.hw0 - (K.sudW || RT.suddenWidth) / 2);
      this._muros(Math.min(max, this.esc.hw0 - this.esc.hw + (K.sudV || RT.suddenSpeed) * DT));
    }
    if (this.modo.id !== 'lata' && S.playT >= RT.tieAt) this._finRonda(-1, 'tiempo');
  }

  /** A1: al quedar un solo bando se esperan 6 ticks; si en ese lapso cae el último, es empate. */
  _revisaRonda() {
    if (!this.modo.rounds) return;
    const P = this.state.players;
    let eq = -1, varios = false, uno = -1;
    for (const p of P) if (p.alive) {
      if (eq < 0) { eq = p.team; uno = p.i; } else if (p.team !== eq) { varios = true; break; }
    }
    if (varios) { this.grace = -1; return; }
    if (uno < 0) { this._finRonda(-1, 'dobleKo'); return; }
    this.grace++;
    if (this.grace >= RT.doubleKoTicks - 1) this._finRonda(uno, 'ganador');
  }

  _finRonda(w, reason) {
    const S = this.state;
    if (S.phase !== 'play') return;
    S.phase = 'roundEnd'; S.phaseT = RT.end;
    this.grace = -1;
    for (const p of S.players) { p.charging = false; p.charge = 0; }
    const team = w >= 0 ? S.players[w].team : -1;
    this.finPartida = null;
    if (w >= 0) {
      if (this.porEquipos) {
        S.teamScore[team]++;
        for (const p of S.players) if (p.team === team) { p.score = S.teamScore[team]; p.wins++; }
        // quien gana la ronda es el equipo; `winner` es el que quedó en pie
        if (S.teamScore[team] >= S.points) this.finPartida = w;
      } else {
        S.players[w].score += this.modo.id === 'lata' ? TUNING.lata.queda : 1; S.players[w].wins++;
        if (!S.reta && this.modo.id !== 'lata' && S.players[w].score >= S.points) this.finPartida = w;
      }
    }
    if (this.modo.id === 'lata') { // en la lata también puntúa quien ya tronó: gana quien vaya arriba al llegar a la meta
      const max = Math.max(...S.players.map((p) => p.score));
      if (max >= S.points) this.finPartida = w >= 0 && S.players[w].score === max ? w : this._orden()[0];
    }
    if (S.reta) this._retaFin(w);
    if (this.finPartida === null && this.cartas.toca()) S.phaseT = CARTAS_T.fin; // lo demás de la espera se lo lleva la carta
    this.emit('roundEnd', { winner: w, team, reason, round: S.round });
  }

  _retaFin(w) {
    const S = this.state, R = S.reta, K = TUNING.reta;
    if (w >= 0) {
      const k = R.fight[0] === w ? 1 : 0, pierde = R.fight[k];
      const p = S.players[w];
      p.streak++; S.players[pierde].streak = 0; R.streak = p.streak;
      if (p.streak >= K.streak) { this.finPartida = w; return; }
      const cola = [...R.queue, pierde], entra = cola.shift();
      this.retaSigue = { k, entra, cola, sale: pierde };
    } else this.retaSigue = null;
    if (S.round >= K.maxRounds) {
      const o = this._orden();
      this.finPartida = o[0];
    }
  }

  _cierraRonda() {
    const S = this.state;
    if (this.fut && !S.result) { this._nuevaRonda(); return; } // después del gol, saque
    if (this.etapa || !this.modo.rounds) { this._matchEnd(); return; }
    if (this.finPartida !== null && this.finPartida !== undefined) {
      const w = this.finPartida, orden = this._orden(w);
      S.result = { winner: orden[0], team: this.porEquipos ? S.players[w].team : -1, order: orden, stars: [false, false, false], reason: 'puntos' };
      this._matchEnd();
      return;
    }
    if (S.reta && this.retaSigue) {
      const { k, entra, cola, sale } = this.retaSigue;
      S.reta.fight[k] = entra; S.reta.queue = cola;
      if (entra !== sale) this.emit('retaNext', { in: entra, out: sale });
      this.retaSigue = null;
    }
    // nadie juega para siempre: tras 60 rondas gana quien vaya arriba
    if (S.round >= 60) { this.finPartida = this._orden()[0]; this._cierraRonda(); return; }
    if (this.cartas.toca()) { this.cartas.abre(); return; } // quien va hasta abajo escoge cómo se juega la que sigue
    this._nuevaRonda();
  }

  /** Del mejor al peor. `primero` va arriba aunque empate. */
  _orden(primero = -1) {
    const S = this.state, eq = this.porEquipos;
    const valor = (p) => (this.modo.id === 'pinta' ? S.share[this.barda.dueno(p.i) - 1] || 0 : eq ? S.teamScore[p.team] : p.score);
    const t1 = primero >= 0 ? S.players[primero].team : -1;
    return S.players.map((p) => p.i).sort((a, b) => {
      const A = S.players[a], B = S.players[b];
      if (primero >= 0 && (eq ? (A.team === t1) !== (B.team === t1) : (a === primero) !== (b === primero))) return (eq ? A.team === t1 : a === primero) ? -1 : 1;
      if (eq && A.team !== B.team) return valor(B) - valor(A) || A.team - B.team;
      return (this.fut ? B.score - A.score : eq ? 0 : valor(B) - valor(A)) || B.kos - A.kos || A.falls - B.falls || a - b;
    });
  }

  /** Pinta la Barda y Gorra Dorada: se acaba y gana quien más tenga. */
  _finPorPuntos(reason) {
    const S = this.state;
    if (S.phase !== 'play') return;
    if (this.barda) this.barda.reparte();
    const order = this._orden(), w = order[0], team = this.porEquipos ? S.players[w].team : -1;
    for (const p of S.players) if (this.porEquipos ? p.team === team : p.i === w) p.wins++;
    S.result = { winner: w, team, order, stars: [false, false, false], reason };
    S.phase = 'roundEnd'; S.phaseT = RT.end;
    this.emit('roundEnd', { winner: w, team, reason, round: S.round });
  }

  /** La llama la etapa (historia/aguante) cuando se gana o se pierde. */
  finEtapa(ok, stars, reason) {
    const S = this.state;
    if (S.phase !== 'play') return;
    const order = S.players.map((p) => p.i).sort((a, b) => S.players[b].score - S.players[a].score || S.players[b].kos - S.players[a].kos || a - b);
    S.result = { winner: ok ? order[0] : -1, team: ok ? 0 : -1, order, stars, reason };
    S.phase = 'roundEnd'; S.phaseT = RT.stageEnd;
    for (const p of S.players) { p.charging = false; p.charge = 0; }
    this.emit('stage', { ok, stars: [...stars], reason });
    this.emit('roundEnd', { winner: S.result.winner, team: S.result.team, reason, round: S.round });
  }

  _matchEnd() {
    const S = this.state;
    S.phase = 'matchEnd'; S.phaseT = 0;
    if (this.reta) { // el marcador se vuelve sellos, con las mismas razones que cualquier otro nivel
      const R = S.result, ok = R.team === 0;
      R.stars = sellosPartidito(this.reta, S); R.reason = ok ? 'completo' : 'goles'; if (!ok) { R.winner = -1; R.team = -1; }
      this.emit('stage', { ok, stars: [...R.stars], reason: R.reason });
    }
    this.emit('matchEnd', { winner: S.result.winner, team: S.result.team, order: [...S.result.order] });
  }

  // ── Avisos de ataque ─────────────────────────────────────
  /**
   * Aviso en el piso. o = {kind:'circle'|'line'|'cone', x, z, r, ang, len, w, dur, on, by, causa, letal, seguir, fn, fin}
   * dur: segundos de aviso; on: cuánto sigue activo después de caer (0 = golpe instantáneo).
   */
  aviso(o) {
    const s = {
      id: this.nextId++, kind: o.kind, x: o.x, z: o.z, r: o.r || 0, ang: o.ang || 0, len: o.len || 0, w: o.w || 0,
      t: 0, dur: o.dur, on: false, by: o.by ?? -1,
    };
    const T = { s, act: o.on || 0, by: o.by ?? -1, causa: o.causa || 'jefe', letal: o.letal !== false, fn: o.fn || null, fin: o.fin || null, sigue: o.sigue || null };
    this.state.tele.push(s); this.T.push(T);
    this.emit('tele', { id: s.id, kind: s.kind, x: s.x, z: s.z, r: s.r, ang: s.ang, len: s.len, w: s.w, dur: s.dur, by: s.by });
    return T;
  }

  quitaAviso(T) {
    const k = this.T.indexOf(T);
    if (k >= 0) { this.T.splice(k, 1); this.state.tele.splice(k, 1); }
  }

  /** ¿El punto (con holgura m) está dentro de la zona avisada? */
  enAviso(s, x, z, m) {
    const dx = x - s.x, dz = z - s.z;
    if (s.kind === 'circle') return dx * dx + dz * dz < (s.r + m) * (s.r + m);
    const c = Math.cos(s.ang), n = Math.sin(s.ang), lx = dx * c + dz * n, ly = -dx * n + dz * c;
    if (s.kind === 'line') return lx > -m && lx < s.len + m && Math.abs(ly) < s.w / 2 + m;
    const d = hyp(dx, dz);
    if (d > s.len + m) return false;
    if (d < 0.6 + m) return true;
    return Math.abs(Math.atan2(ly, lx)) < s.w / 2 + m / d;
  }

  _teles() {
    for (let k = this.T.length - 1; k >= 0; k--) {
      const T = this.T[k], s = T.s;
      s.t += DT;
      if (T.sigue) T.sigue(s, T);
      if (s.t + 1e-6 < s.dur) continue;
      if (!s.on) { s.on = true; this.emit('teleHit', { id: s.id, kind: s.kind, x: s.x, z: s.z, r: s.r, ang: s.ang, len: s.len, w: s.w, by: s.by }); if (T.fn) T.fn(s); }
      if (T.letal) for (const V of this.J) {
        if (!V.s.alive || !this.enAviso(s, V.s.x, V.s.z, PT.radius * 0.45)) continue;
        if (T.act > 0 && V.s.dash > 0) continue; // las zonas que duran se pueden cruzar con dash
        this.dano(V, T.by, T.causa, V.s.x - s.x, V.s.z - s.z);
      }
      if (this.etapa && T.letal && !T.toco) { T.toco = true; this.etapa.avisoGris(T); }
      if (s.t >= s.dur + T.act) { const i = this.T.indexOf(T); if (i >= 0) { this.T.splice(i, 1); this.state.tele.splice(i, 1); } if (T.fin) T.fin(s); }
    }
  }

  /** Qué tan peligroso es un punto ahora o en un momento (para bots y reapariciones). 0 = nada. */
  riesgo(x, z, m = 0.6) {
    let r = this.peligros.riesgo(x, z, m);
    const T = this.state.tele;
    for (let k = 0; k < T.length; k++) if (this.T[k].letal && this.enAviso(T[k], x, z, m)) r += 1;
    const S = this.state;
    for (let k = 0; k < S.puddles.length; k++) {
      const p = S.puddles[k];
      if (p.kind === 'ink') { if (dist2(x, z, p.x, p.z) < (WT.puddleR + m) * (WT.puddleR + m)) r += 1; }
    }
    if (S.drop && dist2(x, z, S.drop.x, S.drop.z) < (1.1 + m) * (1.1 + m)) r += 1;
    return r;
  }

  // ── Enemigos (los usa la etapa y los jefes) ──────────────
  nace(type, x, z, extra) { return crearEnemigo(this, type, x, z, extra); }

  ponJefe(type, opts) { this.jefe = new Jefe(this, type, opts); return this.jefe; }

  // ── Huella para pruebas de determinismo ──────────────────
  hash() {
    const S = this.state;
    let h = 2166136261;
    const m = (v) => {
      B64[0] = typeof v === 'number' ? v : v ? 1 : 0;
      h = Math.imul(h ^ B32[0], 16777619); h = Math.imul(h ^ B32[1], 16777619);
    };
    const t = (s) => { const q = String(s); for (let i = 0; i < q.length; i++) h = Math.imul(h ^ q.charCodeAt(i), 16777619); };
    m(S.tick); t(S.phase); m(S.phaseT); m(S.playT); m(S.round); m(this.rng.s); m(S.walls.x0); m(S.freeze);
    for (const p of S.players) { m(p.x); m(p.z); m(p.vx); m(p.vz); m(p.aim); m(p.alive); m(p.hasCap); m(p.charge); m(p.score); m(p.kos); m(p.lives); m(p.dashCd); t(p.power); }
    for (const J of this.J) if (J.brain) m(J.brain.rng.s);
    for (const c of S.caps) { m(c.x); m(c.z); t(c.st); m(c.owner); }
    for (const c of S.cans) { m(c.x); m(c.z); t(c.type); }
    for (const c of S.puddles) { m(c.x); m(c.z); m(c.t); }
    for (const f of S.foes) { m(f.id); m(f.x); m(f.z); m(f.hp); t(f.act); m(f.actT); }
    if (S.boss) { m(S.boss.x); m(S.boss.z); m(S.boss.hp); t(S.boss.act); m(S.boss.actT); }
    for (const p of S.props) { m(p.x); m(p.z); m(p.hp); }
    if (S.gold) { m(S.gold.x); m(S.gold.z); m(S.gold.holder); }
    if (S.hot) { m(S.hot.holder); m(S.hot.t); }
    if (S.paint) m(S.paint.rev);
    if (this.fut) this.fut.hash(m);
    if (S.carta) { m(S.carta.quien); m(S.carta.sel); t(S.carta.id); }
    for (const b of S.banqueta) { m(b.i); m(b.x); m(b.z); m(b.cd); }
    for (const g of S.globos) { m(g.x); m(g.z); m(g.t); }
    return h >>> 0;
  }
}

/** Lo aventaron: suelta la carga (hay que volver a apretar) y se le corta el golpe. */
function J0(V) { if (V.s.charging) V.fireLock = true; V.s.charging = false; V.s.charge = 0; V.chargeT = 0; V.swingT = 0; }

const B64 = new Float64Array(1), B32 = new Uint32Array(B64.buffer);
