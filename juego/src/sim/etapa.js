// ─────────────────────────────────────────────────────────────
// ETAPA: el motor de niveles (historia, aguante, práctica). Oleadas, objetivos, puntadas,
// sellos, objetos del nivel (props) y jefes. Solo números e ids: los diálogos viven fuera.
// ─────────────────────────────────────────────────────────────
import { DT, TAU, clamp, hyp, dist, dist2, baja, angDelta } from './mate.js';
import { TUNING, FOES, FOE_SCALE, POWERUPS, TUTORIAL, JEFE_ID } from './datos.js';
import { crearEnemigo } from './enemigos.js';

const PT = TUNING.player;
const SOLIDOS = { carrito: 0.85, tinta: 0.8, muneco: 0.5, lanzador: 0.5 };
const IMAN = { alcance: 4.2, angulo: 1.15, dura: 0.6 }; // ayuda a la gorra que ya rebotó a darle a su diana (m, rad, s)
const JEFES_AGUANTE = ['borrabardas', 'calaca', 'cabra', 'zumbona', 'generico'];

export class Etapa {
  constructor(m, st) {
    this.m = m; this.st = st; this.type = st.type;
    m.mods = { ...(st.mods || {}) };
    if (st.type === 'jefe' && !m.mods.latas) m.mods.latas = [7, 11];
    if (st.type === 'jefe' && !m.mods.tipos) m.mods.tipos = ['bordado', 'serigrafia', 'bordado', 'sticker', 'tatuaje', 'tinta'];
    if (st.type === 'tutorial' || st.type === 'blancos') m.mods.latas = m.mods.latas || false;
    this.P = [];              // props internos (paralelo a state.props)
    this.valioso = null;      // lo que hay que cuidar
    this.cola = [];           // enemigos por salir: {type, from, t, extra}
    this.ola = -1; this.olaT = 1; this.olaVacia = 0;
    this.ritmo = m.mods.ritmo || 1; this.cupoExtra = m.mods.cupo || 0;
    this.cuenta = { bandas: 0, regresos: 0, desvios: 0, zaz: 0, vacios: 0, combo: 0, latas: 0, racha: 0, ko: 0 };
    this.racha = 0; this.perdidas = 0; this.golpesJefe = 0;
    this.esperaFin = 0;
    this.infinitas = st.lives === 0 || st.type === 'tutorial' || st.type === 'libre';
    this.lives = this.infinitas ? 0 : (st.lives || TUNING.stage.lives) + m.dif.lives;
  }

  get S() { return this.m.state; }
  get escala() { return FOE_SCALE[Math.min(this.m.n, 4) - 1]; }

  inicia() {
    const m = this.m, S = this.S, st = this.st;
    for (const p of S.players) p.lives = this.lives;
    if (m.mods.escudo) for (const p of S.players) p.shield = true;
    const seg = st.time ? Math.round(st.time * (m.dif.time || 1)) : 0; // «Tranqui» también da más tiempo
    if (seg) S.timeLeft = seg;
    const o = S.objective = { type: st.type, have: 0, need: st.need || 0, t: seg, extra: null };
    if (st.extra) o.extra = { type: st.extra.type, value: st.extra.value, have: 0, done: false };
    for (const p of st.props || []) this.pon(p.type, p.x, p.z, p);
    this.olas = (st.waves || []).map((w) => ({ ...w, foes: w.foes.map((f) => ({ ...f, n: Math.max(1, Math.round(f.n * this.escala)) })) }));
    this.totalFoes = this.olas.reduce((a, w) => a + w.foes.reduce((b, f) => b + f.n, 0), 0);
    if (this.olas.length && st.type !== 'infinito') S.wave = { n: 0, total: this.olas.length };
    switch (st.type) {
      case 'oleadas': o.need = this.totalFoes; break;
      case 'duelo': o.need = Math.round((st.need || 3) * (1 + 0.5 * (m.n - 1))); break;
      case 'blancos': o.need = (st.props || []).filter((p) => p.type === 'blanco').length; break;
      case 'escolta': {
        o.need = 100;
        this.valioso = this.pon('carrito', st.path[0][0], st.path[0][1], { hp: st.hp || 6 }).s;
        this.largo = 0; this.tramos = [];
        for (let k = 1; k < st.path.length; k++) { const d = dist(...st.path[k - 1], ...st.path[k]); this.tramos.push(d); this.largo += d; }
        this.avance = 0;
        break;
      }
      case 'defensa': o.need = this.olas.length; this.valioso = this.pon('tinta', ...(st.pos || [0, 0]), { hp: st.hp || 8 }).s; break;
      case 'carrera': o.need = Math.round((st.need || 12) * (1 + 0.45 * (m.n - 1))); break;
      case 'jefe': {
        this.jefes = [].concat(st.boss, st.boss2 || []);
        this._ponJefe(this.jefes.shift());
        break;
      }
      case 'infinito': S.wave = { n: 0, total: 0 }; break;
      case 'tutorial': this.paso = -1; o.need = TUTORIAL.length; o.step = ''; o.idx = 0; o.total = TUTORIAL.length; break;
      case 'libre': this._libre(); break;
      default: throw new Error(`Tipo de nivel desconocido: ${st.type}`);
    }
  }

  _ponJefe(type) {
    // `vida` del nivel: ajuste por jefe y por cuántos juegan, para que ninguno se acabe en un suspiro ni se haga eterno
    const V = this.st.vida && this.st.vida[this.nJefe = (this.nJefe ?? -1) + 1], hp = (this.m.mods.jefeHp || 1) * (V ? V[Math.min(this.m.n, 4) - 1] : 1);
    this.m.jefe = null;
    this.m.ponJefe(type, { hp });
    this.S.objective.need = this.S.boss.maxHp; this.S.objective.have = 0;
  }

  // ── Objetos del nivel ────────────────────────────────────
  pon(type, x, z, o = {}) {
    const s = {
      id: this.m.nextId++, type, x, z, r: o.r || SOLIDOS[type] || (type === 'blanco' ? 0.55 : type === 'marca' ? 1.1 : 0.45),
      hp: o.hp || 1, maxHp: o.hp || 1, ang: o.ang || 0, solo: o.solo || null, t: 0,
    };
    const P = { s, x0: x, z0: z, mov: o.mov || null, inv: 0, golpe: 0, push: 0, px: 0, pz: 0, revive: o.revive || 0, muerto: 0, tanda: o.tanda || 0 };
    this.P.push(P); this.S.props.push(s);
    this.m.emit('propSpawn', { id: s.id, type, x, z });
    return P;
  }

  quita(P) { const k = this.P.indexOf(P); if (k >= 0) { this.P.splice(k, 1); this.S.props.splice(k, 1); } }
  vacia(type) { for (let k = this.P.length - 1; k >= 0; k--) if (!type || this.P[k].s.type === type) { this.P.splice(k, 1); this.S.props.splice(k, 1); } }

  _props() {
    const m = this.m;
    for (let k = this.P.length - 1; k >= 0; k--) {
      const P = this.P[k], s = P.s;
      s.t += DT; P.inv = baja(P.inv);
      if (s.hp <= 0) {
        P.muerto += DT;
        if (P.revive) { if (P.muerto > P.revive) { s.hp = s.maxHp; P.muerto = 0; s.x = P.x0; s.z = P.z0; m.emit('propSpawn', { id: s.id, type: s.type, x: s.x, z: s.z }); } } else if (P.muerto > 0.5 && s !== this.valioso) { this.P.splice(k, 1); this.S.props.splice(k, 1); }
        continue;
      }
      if (P.push > 0) {
        P.push = baja(P.push);
        s.x += P.px * DT; s.z += P.pz * DT;
        m.esc.resolve(s, s.r);
        if (P.push <= 0) {
          P.fuera = 1.4;
          if (m.esc.enVacio(s.x, s.z) >= 0) { s.hp = 0; m.emit('fall', { v: -1, x: s.x, z: s.z, kind: 'vacio' }); this._propKo(P, P.por, 'vacio'); }
        }
      } else if (P.mov) {
        const a = Math.sin(s.t / P.mov.per * TAU);
        s.x = P.x0 + P.mov.dx * a; s.z = P.z0 + P.mov.dz * a;
      } else if (P.fuera > 0) { P.fuera -= DT; if (P.fuera <= 0) { s.x = P.x0; s.z = P.z0; } }
    }
  }

  _propKo(P, by, causa) {
    const s = P.s, m = this.m;
    s.hp = 0; P.muerto = 0;
    if (by >= 0 && by < m.n) m.state.players[by].score += 5;
    m.emit('propKo', { id: s.id, type: s.type, by, cause: causa, x: s.x, z: s.z });
    if (this.type === 'tutorial') this._propTutorial(P, by, causa);
  }

  /** Daño GENERIK a lo que hay que cuidar. */
  _lastima(por) {
    const v = this.valioso;
    if (!v || v.hp <= 0 || (this.vInv || 0) > 0) return false;
    v.hp--; this.vInv = 0.9;
    this.m.emit('propHit', { id: v.id, type: v.type, hp: v.hp, x: v.x, z: v.z, by: por });
    return true;
  }

  gorraGris(C) {
    const v = this.valioso, c = C.s;
    if (!v || v.hp <= 0 || dist2(c.x, c.z, v.x, v.z) > (c.r + v.r) ** 2) return;
    this._lastima(c.owner);
    c.st = 'ground'; C.fade = 99;
  }

  choqueGris(x, z, r, id) { const v = this.valioso; if (v && dist2(x, z, v.x, v.z) < (r + v.r + 0.15) ** 2) this._lastima(id); }
  avisoGris(T) { const v = this.valioso; if (v && this.m.enAviso(T.s, v.x, v.z, v.r * 0.5)) this._lastima(T.by); }

  /** Gorra de un jugador contra los props. */
  gorra(C, att) {
    const c = C.s;
    for (const P of this.P) {
      const s = P.s;
      if (s.hp <= 0 || P.inv > 0 || (s.type !== 'blanco' && s.type !== 'muneco')) continue;
      const m = c.r + s.r + (s.type === 'blanco' ? 0.12 : 0);
      if (dist2(c.x, c.z, s.x, s.z) >= m * m) continue;
      const causa = this.m._causa(C);
      if ((s.solo === 'banda' && !c.bounced) || (s.solo && s.solo !== 'banda' && s.solo !== causa)) {
        // El «así no» es una vez por tiro y sin inmunidad: si la gorra rebota atrás y vuelve a pasar, esa sí cuenta.
        if (C.no !== s.id) { C.no = s.id; this.m.emit('propNo', { id: s.id, type: s.type, x: s.x, z: s.z, solo: s.solo }); }
        continue;
      }
      P.inv = 0.3; s.hp--;
      if (s.hp > 0) { this.m.emit('propHit', { id: s.id, type: s.type, hp: s.hp, x: s.x, z: s.z, by: att }); continue; }
      this._cuentaCausa(causa, att);
      this._propKo(P, att, causa);
      this.m._cuentaCombo(C, att);
    }
  }

  /** Diana de rebote que una gorra ya rebotada tiene enfrente: la jala tantito antes de volver con su dueño. */
  iman(C) {
    const c = C.s;
    if (!c.bounced || c.owner >= JEFE_ID || C.t > IMAN.dura || C.llamada) return null;
    const v = Math.atan2(c.vz, c.vx);
    let best = null, bd = IMAN.alcance * IMAN.alcance;
    for (const P of this.P) {
      const s = P.s;
      if (s.solo !== 'banda' || s.hp <= 0) continue;
      const d = dist2(c.x, c.z, s.x, s.z);
      if (d < bd && Math.abs(angDelta(v, Math.atan2(s.z - c.z, s.x - c.x))) < IMAN.angulo) { bd = d; best = s; }
    }
    return best;
  }

  golpe(J) {
    for (const P of this.P) {
      const s = P.s;
      if (s.hp <= 0 || P.golpe === J.swing || (s.type !== 'blanco' && s.type !== 'muneco')) continue;
      if (!this.m._enArco(J.s, s.x, s.z, PT.hitRange, PT.hitArc / 2)) continue;
      P.golpe = J.swing;
      if (s.solo && s.solo !== 'zaz') { this.m.emit('propNo', { id: s.id, type: s.type, x: s.x, z: s.z, solo: s.solo }); continue; }
      this._cuentaCausa('zaz', J.i);
      this._propKo(P, J.i, 'zaz');
    }
  }

  empujon(J, arco) {
    for (const P of this.P) {
      const s = P.s;
      if (s.hp <= 0 || s.type !== 'muneco' || P.golpe === J.shoveId || !this.m._enArco(J.s, s.x, s.z, PT.hitRange, arco)) continue;
      P.golpe = J.shoveId;
      const dx = s.x - J.s.x, dz = s.z - J.s.z, l = hyp(dx, dz) || 1;
      P.push = PT.shoveTime; P.px = dx / l * PT.shoveDist / PT.shoveTime; P.pz = dz / l * PT.shoveDist / PT.shoveTime; P.por = J.i;
      this.m.emit('shove', { i: J.i, v: -1, x: s.x, z: s.z, what: 1 });
    }
  }

  area(by, x, z, r) {
    for (const P of this.P) if (P.s.hp > 0 && !P.s.solo && (P.s.type === 'muneco' || P.s.type === 'blanco') && dist2(P.s.x, P.s.z, x, z) < r * r) this._propKo(P, by, 'splash');
  }

  /** Los objetos sólidos empujan a los jugadores. */
  estorba(a) {
    let t = false;
    for (const P of this.P) {
      const s = P.s;
      if (!SOLIDOS[s.type] || s.hp <= 0 || P.push > 0) continue;
      const m = PT.radius + s.r, dx = a.x - s.x, dz = a.z - s.z, d2 = dx * dx + dz * dz;
      if (d2 >= m * m) continue;
      const d = Math.sqrt(d2) || 1;
      a.x = s.x + dx / d * m; a.z = s.z + dz / d * m; t = true;
    }
    return t;
  }

  // ── Contadores para el objetivo propio ───────────────────
  _cuentaCausa(causa, by) {
    const K = this.cuenta;
    if (causa === 'deBanda') K.bandas++; else if (causa === 'deRegreso') K.regresos++;
    else if (causa === 'zaz') K.zaz++; else if (causa === 'embestida' || causa === 'prensa' || causa === 'zap') K.vacios++; // ponerle la trampa enfrente también cuenta
    else if ((causa === 'vacio' || causa === 'trituradora') && by >= 0) K.vacios++;
  }

  anota(que, i, extra) {
    if (que === 'lata') { this.cuenta.latas++; if (this.type === 'tutorial') this.tutLata = true; } else if (que === 'combo') { this.cuenta.combo++; this.m.emit('combo', { i }); } else if (que === 'desvio') { this.cuenta.desvios++; if (this.type === 'tutorial') this.tutDesvio = true; } // cuenta en cuanto le pegas a la gorra: es lo que se ve y lo que enseña la práctica
  }

  cayoEnemigo(F, by, causa) {
    this._cuentaCausa(causa, by);
    this.cuenta.ko++; this.racha++; this.cuenta.racha = Math.max(this.cuenta.racha, this.racha);
    const o = this.S.objective;
    if (this.type === 'oleadas' || this.type === 'duelo') o.have = Math.min(o.need, o.have + 1);
  }

  /** Golpe que sí le dolió al jefe: también cuenta para el segundo sello. */
  golpeJefe(by, causa) { this._cuentaCausa(causa, by); this.racha++; this.cuenta.racha = Math.max(this.cuenta.racha, this.racha); }

  jefeCaido(b) {
    for (const F of [...this.m.F]) if (F.s.alive) { F.s.alive = false; F.s.act = 'ko'; F.s.actT = 0; F.s.actDur = 0.5; this.m.emit('foeKo', { id: F.s.id, type: F.s.type, by: -1, cause: 'jefe', x: F.s.x, z: F.s.z, dx: 0, dz: 0 }); if (F.tele) this.m.quitaAviso(F.tele); }
    this.cola.length = 0;
    if (this.type === 'jefe') { this.S.objective.have = this.S.objective.need; this.esperaFin = 2.6; } // da tiempo de ver cómo se rinde
    else if (this.type === 'infinito') this.esperaJefe = 2;
  }

  _extra() {
    const e = this.S.objective.extra;
    if (!e) return;
    if (e.type === 'tiempo' && this.esperaFin > 0) return; // ya ganaste: el reloj no sigue
    if (e.type === 'tiempo') { e.have = Math.floor(this.S.playT); e.done = this.S.playT <= e.value; }
    else if (e.type === 'intacto') { e.have = this.valioso ? this.valioso.hp : 0; e.done = e.have >= e.value; }
    else { e.have = Math.min(e.value, this.cuenta[e.type] || 0); e.done = e.have >= e.value; }
  }

  // ── Puntadas ─────────────────────────────────────────────
  /** En tutorial nadie cae: un susto y sigues. Devuelve true si se perdona el KO. */
  perdona(V, by, causa) {
    if (this.type !== 'tutorial') return false;
    const v = V.s, m = this.m;
    if (causa === 'vacio' || causa === 'trituradora') {
      const [x, z] = m._dondeRevivir(V);
      v.x = x; v.z = z; v.vx = v.vz = 0; V.coy = 0;
    }
    v.invuln = 0.9; v.charging = false; v.charge = 0;
    m.emit('oops', { i: V.i, cause: causa, x: v.x, z: v.z });
    return true;
  }

  cayo(V) {
    const v = V.s;
    this.racha = 0; this.perdidas++;
    if (this.infinitas) { v.respawnT = 1.2; return; }
    v.lives = Math.max(0, v.lives - 1);
    if (v.lives <= 0) v.respawnT = 0;
    this.m.emit('lives', { i: V.i, lives: v.lives });
  }

  // ── Tick ─────────────────────────────────────────────────
  tick() {
    const S = this.S, m = this.m, st = this.st, o = S.objective;
    this.vInv = baja(this.vInv || 0);
    this._props();
    this._sueltaCola();
    if (S.boss && this.type === 'jefe') o.have = S.boss.maxHp - S.boss.hp;
    this._extra();

    if (S.timeLeft !== null) o.t = S.timeLeft;
    // perder
    if (!this.infinitas && S.players.every((p) => !p.alive && p.lives <= 0)) { this._pierde('sinPuntadas'); return; }
    if (this.valioso && this.valioso.hp <= 0) { this._pierde('objeto'); return; }

    if (this.esperaFin > 0) {
      this.esperaFin -= DT;
      if (this.esperaFin > 0) return;
      if (this.type === 'jefe' && this.jefes.length) { this._ponJefe(this.jefes.shift()); for (const J of m.J) this._otra(J); return; }
      this._gana(); return;
    }
    this[`_${st.type}`]();
    if (S.phase === 'play' && S.timeLeft !== null && S.timeLeft <= 0 && !this.esperaFin) this._pierde('tiempo');
  }

  /** Entre jefes (y cada 3 oleadas de aguante): una puntada de regalo y regresan los caídos. */
  _otra(J) {
    const v = J.s;
    v.lives = Math.min(this.lives, v.lives + 1);
    if (!v.alive && v.respawnT <= 0) v.respawnT = 0.5;
    this.m.emit('lives', { i: J.i, lives: v.lives });
  }

  _gana() {
    this._extra();
    const e = this.S.objective.extra;
    this.m.finEtapa(true, [true, e ? e.done : this.S.objective.have >= this.S.objective.need, this.perdidas === 0], 'completo');
  }

  _pierde(r) {
    const n = this.S.objective.have, inf = this.type === 'infinito';
    this.m.finEtapa(false, inf ? [n >= 5, n >= 10, n >= 15] : [false, false, false], r);
  }

  _listo(t = 0.9) { if (!this.esperaFin) this.esperaFin = t; }

  // ── Oleadas ──────────────────────────────────────────────
  /** Avanza las oleadas. true cuando ya salieron y cayeron todas. */
  _olas(prog = null) {
    const S = this.S, vivos = this._vivos();
    if (this.ola >= this.olas.length - 1) return this.cola.length === 0 && vivos === 0;
    const w = this.olas[this.ola + 1];
    let ya;
    if (prog !== null && w.at !== undefined) ya = prog >= w.at;
    else if (w.at !== undefined) ya = S.playT >= w.at || (this.ola >= 0 && vivos === 0 && this.cola.length === 0 && (this.olaVacia += DT) > 2.5);
    else {
      if (vivos === 0 && this.cola.length === 0) this.olaVacia += DT;
      ya = this.olaVacia > (this.ola < 0 ? 0.4 : 1.3);
    }
    if (ya) this._lanzaOla(this.ola + 1);
    return false;
  }

  _vivos() { let n = 0; for (const F of this.m.F) if (F.s.alive) n++; return n; }

  _lanzaOla(k) {
    this.ola = k; this.olaVacia = 0;
    const w = this.olas[k];
    let t = 0;
    for (const f of w.foes) for (let q = 0; q < f.n; q++) { this.cola.push({ type: f.type, from: f.from || 'azar', t, extra: { nivel: f.nivel, meta: f.meta } }); t += 0.35; }
    this.S.wave = { n: k + 1, total: this.olas.length };
    this.m.emit('wave', { n: k + 1, total: this.olas.length });
  }

  _sueltaCola() {
    if (!this.cola.length) return;
    const max = 5 + this.m.n * 2;
    for (const q of this.cola) q.t -= DT;
    if (this.cola[0].t > 0 || this._vivos() >= max) return;
    const q = this.cola.shift(), [x, z] = this.entrada(q.from);
    crearEnemigo(this.m, q.type, x, z, { of: q.type === 'clon' ? this.m.rng.int(this.m.n) : -1, ...q.extra });
  }

  /** Punto de entrada: 'n','s','e','o' (orillas), 'lados', 'azar' o [x,z]. Nunca encima de un jugador. */
  entrada(from) {
    const m = this.m, e = m.esc, P = m.state.players;
    if (Array.isArray(from)) return from;
    if (from === 'lados') from = m.rng.int(2) ? 'e' : 'o';
    const lejos = (x, z, d) => { for (const p of P) if (p.alive && dist2(p.x, p.z, x, z) < d * d) return false; return true; };
    for (let k = 0; k < 40; k++) {
      let x = m.rng.range(-e.hw + 1.2, e.hw - 1.2), z = m.rng.range(-e.hd + 1.2, e.hd - 1.2);
      if (from === 'n') z = -e.hd + 1.3; else if (from === 's') z = e.hd - 1.3; else if (from === 'e') x = e.hw - 1.4; else if (from === 'o') x = -e.hw + 1.4;
      if (e.libre(x, z, 0.7, 0.35) && lejos(x, z, 5 - k * 0.05)) return [x, z];
    }
    return e.puntoLibre(m.rng, 0.7, 0.9, (x, z) => lejos(x, z, 3.5));
  }

  // ── Tipos de nivel ───────────────────────────────────────
  _oleadas() { if (this._olas()) this._listo(); }

  _duelo() {
    const o = this.S.objective, m = this.m, simul = Math.round((this.st.simul || 1) * (m.n > 2 ? 1.5 : 1) + (m.n > 1 ? 0.5 : 0));
    if (o.have >= o.need) { this.cola.length = 0; for (const F of m.F) if (F.s.alive) { F.s.alive = false; F.s.act = 'ko'; F.s.actT = 0; F.s.actDur = 0.5; } this._listo(); return; }
    this.dueloT = (this.dueloT ?? 0.3) - DT;
    const faltan = o.need - o.have - this._vivos() - this.cola.length;
    if (faltan > 0 && this._vivos() + this.cola.length < simul && this.dueloT <= 0) {
      this.dueloT = 1.1;
      const k = this.lanzados = (this.lanzados || 0) + 1;
      this.cola.push({ type: 'clon', from: 'lados', t: 0, extra: { nivel: (this.st.nivel ?? 1) + (k > o.need / 2 ? 0.5 : 0), of: (k - 1) % m.n } });
    }
  }

  _blancos() {
    const o = this.S.objective;
    if (this.olas.length) this._olas();
    const quedan = this.P.filter((P) => P.s.type === 'blanco' && P.s.hp > 0).length;
    o.have = o.need - quedan;
    if (quedan === 0) this._listo();
  }

  _escolta() {
    const S = this.S, m = this.m, v = this.valioso, o = S.objective, st = this.st;
    let cerca = 0, estorban = 0;
    for (const p of S.players) if (p.alive && dist2(p.x, p.z, v.x, v.z) < 9) cerca++;
    for (const f of S.foes) if (f.alive && f.act !== 'nace' && dist2(f.x, f.z, v.x, v.z) < 4.8) estorban++;
    this.moviendo = cerca > 0 && !estorban;
    if (this.moviendo) this.avance = Math.min(this.largo, this.avance + (st.vel || 1.15) * (1 + 0.2 * (cerca - 1)) * DT);
    let r = this.avance, k = 0;
    while (k < this.tramos.length - 1 && r > this.tramos[k]) { r -= this.tramos[k]; k++; }
    const a = st.path[k], b = st.path[k + 1], q = clamp(r / this.tramos[k], 0, 1);
    v.x = a[0] + (b[0] - a[0]) * q; v.z = a[1] + (b[1] - a[1]) * q; v.ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const prog = this.avance / this.largo;
    o.have = Math.floor(prog * 100);
    if (this.olas.length) this._olas(prog);
    if (prog >= 1) { o.have = 100; this._listo(0.6); }
  }

  _defensa() {
    const o = this.S.objective, fin = this._olas();
    o.have = fin ? this.olas.length : Math.max(0, this.ola);
    if (fin) this._listo();
  }

  _carrera() {
    const S = this.S, m = this.m, o = S.objective;
    if (this.olas.length) this._olas();
    let vivas = 0;
    for (let k = this.P.length - 1; k >= 0; k--) {
      const P = this.P[k];
      if (P.s.type !== 'gota' || P.s.hp <= 0) continue;
      vivas++;
      for (const p of S.players) if (p.alive && dist2(p.x, p.z, P.s.x, P.s.z) < 1.44) {
        o.have++; p.score += 5; vivas--;
        this.P.splice(k, 1); S.props.splice(k, 1);
        m.emit('propTake', { i: p.i, id: P.s.id, type: 'gota', x: P.s.x, z: P.s.z, have: o.have, need: o.need });
        break;
      }
    }
    if (o.have >= o.need) { this._listo(0.5); return; }
    if (vivas < Math.min(2 + Math.min(m.n, 4), o.need - o.have)) {
      const [x, z] = m.esc.puntoLibre(m.rng, 0.7, 0.75, (px, pz) => {
        for (const p of S.players) if (p.alive && dist2(p.x, p.z, px, pz) < 30) return false;
        for (const P of this.P) if (P.s.type === 'gota' && dist2(P.s.x, P.s.z, px, pz) < 16) return false;
        return true;
      });
      this.pon('gota', x, z);
    }
  }

  _jefe() { /* todo pasa en jefes.js; aquí solo se espera a que caiga */ }

  // ── Aguante: oleadas sin fin ─────────────────────────────
  _infinito() {
    const S = this.S, m = this.m, o = S.objective;
    if (this.esperaJefe > 0) this.esperaJefe -= DT;
    if (m.jefe && !m.jefe.vivo() && !(this.esperaJefe > 0)) { m.jefe = null; S.boss = null; }
    if (m.jefe || this.cola.length || this._vivos()) { this.olaT = 2.4; return; }
    if (this.olaT === 2.4 && S.wave.n > 0) { // recién limpia
      o.have = S.wave.n;
      m.emit('objective', { type: 'infinito', have: o.have });
      if (S.wave.n % 2 === 0) m.ponLata(m.rng.pick(['bordado', ...POWERUPS]));
      if (S.wave.n % 3 === 0) for (const J of m.J) this._otra(J);
    }
    this.olaT -= DT;
    if (this.olaT > 0) return;
    this._olaInfinita(S.wave.n + 1);
  }

  _olaInfinita(k) {
    const m = this.m, S = this.S, rng = m.rng;
    S.wave = { n: k, total: 0 };
    this.ritmo = Math.min(2.4, 1 + (k - 1) * 0.05);
    this.cupoExtra = Math.floor(k / 4);
    m.emit('wave', { n: k, total: 0 });
    let bolsa = (2 + 1.45 * k) * this.escala, t = 0;
    if (k % 5 === 0) {
      const tipo = JEFES_AGUANTE[(k / 5 - 1) % JEFES_AGUANTE.length], p = m.esc.puntoLibre(rng, 1.4, 1.6, (x, z) => S.players.every((q) => !q.alive || dist2(q.x, q.z, x, z) > 25));
      m.ponJefe(tipo, { hp: 0.5 + k * 0.03, pos: p });
      bolsa *= 0.3;
    }
    const pool = ['copia'];
    if (k >= 2) pool.push('caja');
    if (k >= 4) pool.push('rociador');
    if (k >= 5) pool.push('escudo');
    if (k >= 7) pool.push('dron');
    if (k >= 8) pool.push('clon');
    let n = 0;
    while (bolsa >= 1 && n < 18) {
      const type = rng.pick(pool), v = FOES[type].value;
      if (v > bolsa) { if (bolsa < 1.5) break; continue; }
      bolsa -= v; n++;
      this.cola.push({ type, from: 'azar', t, extra: { nivel: Math.min(2, k / 8) } });
      t += 0.4;
    }
  }

  // ── Práctica libre: muñecos que se levantan solos ────────
  _libre() {
    if (this.puesto) return;
    this.puesto = true;
    const e = this.m.esc, pts = [[-6, 0], [6, 0], [0, -4.6], [0, 4.6], [8.6, 6]];
    for (let k = 0; k < pts.length; k++) {
      const p = { x: pts[k][0], z: pts[k][1] };
      e.resolve(p, 0.8, true);
      this.pon('muneco', p.x, p.z, { revive: 2, mov: k === 4 && !this._estorbado(p.x - 2.5, p.z, p.x + 2.5) ? { dx: 2.5, dz: 0, per: 5 } : null });
    }
  }

  _estorbado(x0, z, x1) { for (let x = x0; x <= x1; x += 0.5) if (!this.m.esc.libre(x, z, 0.6)) return true; return false; }

  // ── Tutorial ─────────────────────────────────────────────
  _tutorial() {
    const S = this.S, m = this.m, o = S.objective;
    if (this.paso < 0) { this._paso(0); return; }
    const paso = TUTORIAL[this.paso];
    this.pasoT += DT;
    switch (paso) {
      case 'mover': {
        const P = this.P.find((q) => q.s.type === 'marca');
        if (P && S.players.some((p) => p.alive && dist2(p.x, p.z, P.s.x, P.s.z) < 1.2)) {
          m.emit('propTake', { i: 0, id: P.s.id, type: 'marca', x: P.s.x, z: P.s.z, have: o.have + 1, need: o.need });
          this.quita(P); o.have++;
          if (o.have < o.need) this.pon('marca', ...MARCAS[o.have]);
        }
        break;
      }
      case 'atrapar': case 'dash': break; // se cuentan en _mira
      case 'llamar':
        for (const j of m.J) {
          if (j.cap.viva && j.cap.s.st === 'recall') { o.have = 1; j.cap.fija = false; } else if (!o.have && (j.s.hasCap || !j.cap.viva) && this.pasoT > 0.4) this._gorraLejos(j);
        }
        break;
      case 'desviar':
        if (this.tutDesvio) { o.have = 1; break; }
        if (!m.F.some((F) => F.s.alive) && this.pasoT > 0.3) { const F = m.nace('copia', 7.6, 0, { nace: 0.6 }); F.quieto = true; F.def = { ...F.def, speed: 2.6, range: 7.4, capSpeed: 9.5, wind: 1.0, rest: [1.2, 1.6] }; }
        for (const F of m.F) if (F.quieto) F.def.capSpeed = Math.max(6.5, 9.5 - Math.max(0, this.pasoT - 10) * 0.12); // si no le sale, la gorra va llegando más despacio
        break;
      case 'lata':
        if (this.tutLata && o.have === 0) { o.have = 1; this.pon('muneco', -5.5, 0); this.pon('muneco', -7.2, 0); }
        if (!this.tutLata && !S.cans.length && this.pasoT > 0.3) m.ponLata('serigrafia', 4.4, 0);
        break;
      default:
    }
    this._mira();
    if (o.have >= o.need && this.pasoT > 0.5) {
      this.finPaso = (this.finPaso || 0) + DT;
      if (this.finPaso > 0.7) {
        m.emit('objective', { type: 'tutorial', step: paso, idx: this.paso, ok: true });
        if (this.paso + 1 >= TUTORIAL.length) { o.have = o.need; this.S.objective.idx = TUTORIAL.length; this._listo(0.4); } else this._paso(this.paso + 1);
      }
    }
  }

  _mira() { // cuenta atrapadas y dashes por flanco
    const o = this.S.objective;
    for (const j of this.m.J) {
      if (o.step === 'dash' && j.s.dash > 0 && !j.tutDash) o.have = Math.min(o.need, o.have + 1);
      if (o.step === 'atrapar' && j.s.hasCap && j.tutSin) o.have = Math.min(o.need, o.have + 1);
      j.tutDash = j.s.dash > 0; j.tutSin = !j.s.hasCap;
    }
  }

  _gorraLejos(j) {
    const m = this.m, s = j.s, x = s.x > 0 ? -9 : 9;
    m._despega(j.cap, x, 0.6, 0, 0, 0.1, null);
    m._tira(j.cap, 0, 0);
    j.cap.fija = true; s.hasCap = false; s.charging = false;
  }

  _paso(k) {
    const m = this.m, o = this.S.objective, id = TUTORIAL[k];
    this.paso = k; this.pasoT = 0; this.finPaso = 0;
    this.vacia();
    for (const F of m.F) if (F.s.alive) { F.s.alive = false; F.s.act = 'ko'; F.s.actT = 0; F.s.actDur = 0.5; if (F.tele) { m.quitaAviso(F.tele); F.tele = null; } }
    for (const j of m.J) { j.cap.fija = false; j.tutSin = false; j.tutDash = j.s.dash > 0; if (j.sinGorra) { j.sinGorra = false; if (!j.cap.viva) j.s.hasCap = true; } }
    o.step = id; o.idx = k; o.have = 0;
    o.need = { mover: 3, lanzar: 2, atrapar: 2, llamar: 1, dash: 2, golpe: 1, desviar: 1, vacio: 1, lata: 3 }[id];
    if (id === 'mover') this.pon('marca', ...MARCAS[0]);
    if (id === 'lanzar') { this.pon('muneco', 3.6, 0.4); this.pon('muneco', -3.6, 0.4); }
    if (id === 'atrapar') this.pon('muneco', 3.6, 0.4, { revive: 1.5 });
    if (id === 'golpe') this.pon('muneco', 0, 4.2, { solo: 'zaz' });
    if (id === 'desviar') this.tutDesvio = false;
    if (id === 'vacio') { this.pon('muneco', -7.7, 4.6, { solo: 'vacio' }); for (const j of m.J) { j.sinGorra = true; m._guardaGorra(j); j.s.charging = false; } }
    if (id === 'lata') this.tutLata = false;
    m.emit('objective', { type: 'tutorial', step: id, idx: k, ok: false });
  }

  _propTutorial(P, by, causa) {
    const o = this.S.objective;
    if (o.step === 'lanzar' || (o.step === 'golpe' && causa === 'zaz') || (o.step === 'vacio' && causa === 'vacio') || o.step === 'lata') o.have = Math.min(o.need, o.have + 1);
  }

  // ── Pistas para bots en cooperativo ──────────────────────
  /** out.x/z: a dónde ir · out.px/pz + ataca: a qué tirarle · solo: 'banda' o 'zaz' si así debe ser. */
  consejo(me, out) {
    const S = this.S, m = this.m;
    out.x = null; out.ataca = false; out.solo = null; out.empuja = false; out.tipo = null; out.lejos = 5; out.toca = false;
    const cercano = (f) => { let b = null, bd = 1e9; for (const P of this.P) if (P.s.hp > 0 && f(P.s)) { const d = dist2(P.s.x, P.s.z, me.x, me.z); if (d < bd) { bd = d; b = P.s; } } return b; };
    if (this.type === 'carrera' || (this.type === 'tutorial' && S.objective.step === 'mover')) {
      // en equipo cada quien va por la suya
      const q = cercano((s) => (s.type === 'gota' || s.type === 'marca') && !S.players.some((p) => p.alive && p.i !== me.i && dist2(p.x, p.z, s.x, s.z) < dist2(me.x, me.z, s.x, s.z))) || cercano((s) => s.type === 'gota' || s.type === 'marca');
      if (q) { out.x = q.x; out.z = q.z; out.toca = true; }
    } else if (this.type === 'escolta') { out.x = this.valioso.x; out.z = this.valioso.z; out.lejos = 2; out.tipo = 'cuida'; } else if (this.type === 'defensa') { out.x = this.valioso.x; out.z = this.valioso.z; out.lejos = 4; out.tipo = 'cuida'; } else {
      const q = cercano((s) => s.type === 'blanco' || s.type === 'muneco');
      if (q) { out.px = q.x; out.pz = q.z; out.ataca = true; out.solo = q.solo; if (q.solo === 'vacio') { out.empuja = true; out.x = q.x + 1.7; out.z = q.z; } }
      if (this.type === 'tutorial' && S.objective.step === 'lata' && S.cans.length) { out.x = S.cans[0].x; out.z = S.cans[0].z; out.toca = true; out.ataca = false; }
    }
    return out;
  }
}

const MARCAS = [[-3.6, 0], [3.6, -1.6], [0, 5]];
