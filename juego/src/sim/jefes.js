// ─────────────────────────────────────────────────────────────
// JEFES. Cada uno es una tabla de actos {ini, tick, fin}. Reglas comunes:
//   · todo lo que mata se avisa ≥ 0.6 s (state.tele); · 3 fases (66 % y 33 % de vida);
//   · `vuln` = ahora sí le duele por donde sea; si no, cada jefe tiene su truco (ver CONTRATO.md §Jefes);
//   · actT = s que lleva el acto, actDur = cuánto dura.
// ─────────────────────────────────────────────────────────────
import { DT, PI, TAU, clamp, lerp, hyp, dist, dist2, angDelta, angHacia, angNorm, baja } from './mate.js';
import { TUNING, BOSSES, BOSS_SCALE, JEFE_ID } from './datos.js';
import { crearEnemigo, TOCA, deFrente as adelante } from './enemigos.js';
import { momentos, CADA } from './momentos.js';

const PT = TUNING.player;
const sonda = { x: 0, z: 0 }, SIN = [];

export class Jefe {
  constructor(m, type, o = {}) {
    const D = BOSSES[type];
    if (!D) throw new Error(`Jefe desconocido: ${type}`);
    this.m = m; this.D = D; this.R = REGLAS[type];
    const [x, z] = o.pos || this.R.pos;
    const hp = Math.max(3, Math.round(D.hp * BOSS_SCALE[Math.min(m.n, 4) - 1] * m.dif.hp * (o.hp || 1)));
    this.s = {
      type, x, z, y: 0, vx: 0, vz: 0, r: D.r, face: PI / 2, hp, maxHp: hp, phase: 1,
      act: 'entra', actT: 0, actDur: 1.6, stun: 0, invuln: 0, vuln: false, pres: 0, parts: [],
    };
    m.state.boss = this.s;
    this.toque = this.s; this.golpe = 0; this.t = null; this.k = 0; this.cadena = 0; this.ang = 0; this.solo = true;
    this.x0 = x; this.z0 = z; this.x1 = x; this.z1 = z; this.vars = {}; this.teles = []; this.nParte = 0; this.pausa = {}; this.ola = 0; this.sinMomento = 0;
    if (this.R.ini) this.R.ini(this);
    m.emit('bossAct', { type, act: 'entra', dur: 1.6, ang: this.s.face });
  }

  vivo() { return this.s.hp > 0; }
  solido() { return this.vivo() && this.s.y < 0.5 && this.s.act !== 'pega'; }
  fase() { return this.s.phase; }

  /** Tiempo de aviso: baja un poco con la fase, nunca menos de 0.6 s. */
  wind(t) { return Math.max(0.6, t * this.m.dif.tele * [1, 0.93, 0.86][this.s.phase - 1]); }
  resto(t) { return t * this.m.dif.rest * [1, 0.88, 0.76][this.s.phase - 1]; }

  acto(act, dur) {
    const s = this.s, m = this.m;
    s.act = act; s.actT = 0; s.actDur = dur; s.vuln = false; s.y = 0;
    const A = this.R.actos[act];
    this.A = A;
    if (A && A.vuln) s.vuln = true;
    if (A && A.ini) A.ini(this);
    m.emit('bossAct', { type: s.type, act: s.act, dur: s.actDur, ang: s.face, ...(act === 'momento' ? { ola: this.ola } : {}) });
  }

  tick() {
    const s = this.s, m = this.m;
    s.actT += DT;
    if (m.state.phase !== 'play' && s.hp > 0) { s.vx = s.vz = 0; return; }
    s.invuln = baja(s.invuln); s.stun = baja(s.stun);
    if (s.hp <= 0) { s.vx = s.vz = 0; return; }
    if (this.R.siempre) this.R.siempre(this);
    const act = s.act;
    if (this.A && this.A.tick) this.A.tick(this);
    if (s.hp <= 0) return;
    const ax = s.x, az = s.z;
    s.x += s.vx * DT; s.z += s.vz * DT;
    if (s.y < 0.5) {
      const tags = m.esc.tags;
      for (const w of tags) if (m.esc._vsTag(s.x, s.z, s.r * 0.9, w)) w.s.t = Math.min(w.s.t, DT); // un jefe tumba los muros de Grafiti
      m.esc.tags = SIN;
      this.choco = m.esc.resolve(s, s.r);
      // un hueco donde no cabe (entre un mueble y la pared): no se mete ni poquito a poquito
      if (this.choco) { const q = this.encajado(s.x, s.z); if (q > 0.0004 && q >= this.encajado(ax, az) - 1e-4 && dist2(ax, az, s.x, s.z) < 1) { s.x = ax; s.z = az; } }
      m.esc.tags = tags;
      this.traba = this.choco && dist2(ax, az, s.x, s.z) < (s.vx * s.vx + s.vz * s.vz) * DT * DT * 0.1 ? (this.traba || 0) + 1 : 0;
    } else this.choco = false;
    if (this.A && this.A.choque && this.choco && s.act === act) this.A.choque(this);
    if (s.act === act && s.actT >= s.actDur) {
      if (this.A && this.A.fin) this.A.fin(this); else this.decide();
    }
  }

  /** Qué tan metido quedaría en un muro (m²): 0 = cabe bien. */
  encajado(x, z) { sonda.x = x; sonda.z = z; this.m.esc.resolve(sonda, this.s.r); return dist2(sonda.x, sonda.z, x, z); }

  decide() {
    this.t = this.presa();
    if (!this.t) { this.acto('burla', 0.8); return; }
    if (this.R.actos.momento && this.s.phase > 1 && --this.sinMomento <= 0) { // su número especial: al entrar a la fase y luego cada tanto
      this.sinMomento = CADA * 2; this.ola = 0; this.cadena = this.s.phase; this.enCadena = false;
      this.acto('momento', 1);
      return;
    }
    this.R.decide(this);
  }

  /** Casi siempre el más cercano; a veces otro, para que en cooperativo nadie se duerma. */
  presa() {
    const v = this.m.state.players.filter((p) => p.alive);
    if (!v.length) return null;
    if (v.length > 1 && this.m.rng.chance(0.35)) return this.m.rng.pick(v);
    let b = v[0];
    for (const p of v) if (dist2(p.x, p.z, this.s.x, this.s.z) < dist2(b.x, b.z, this.s.x, this.s.z)) b = p;
    return b;
  }

  objetivo() { if (!this.t || !this.t.alive) this.t = this.presa(); return this.t; }

  mira(paso) {
    const t = this.objetivo();
    if (t) this.s.face = angHacia(this.s.face, Math.atan2(t.z - this.s.z, t.x - this.s.x), paso * DT);
  }

  hacia(x, z, v, k = 6) {
    const s = this.s, dx = x - s.x, dz = z - s.z, d = hyp(dx, dz), q = 1 - Math.exp(-k * DT), w = d > 0.2 ? v * this.m.dif.speed : 0;
    s.vx += (dx / (d || 1) * w - s.vx) * q; s.vz += (dz / (d || 1) * w - s.vz) * q;
    return d;
  }

  quieto(k = 12) { const q = Math.exp(-k * DT); this.s.vx *= q; this.s.vz *= q; }

  aviso(o) {
    const T = this.m.aviso({ by: JEFE_ID, causa: 'jefe', ...o });
    this.teles.push(T);
    if (this.teles.length > 24) this.teles.splice(0, 12);
    return T;
  }

  limpia() { for (const T of this.teles) this.m.quitaAviso(T); this.teles.length = 0; }

  /** Metros hasta la pared del cuarto en una dirección. */
  hastaMuro(x, z, a) {
    const e = this.m.esc, c = Math.cos(a), n = Math.sin(a);
    const tx = Math.abs(c) > 1e-4 ? ((c > 0 ? e.hw : -e.hw) - x) / c : 99, tz = Math.abs(n) > 1e-4 ? ((n > 0 ? e.hd : -e.hd) - z) / n : 99;
    return Math.max(1, Math.min(tx, tz));
  }

  /** Metros hasta chocar con muro u obstáculo alto. */
  hastaChoque(x, z, a, r) {
    const lim = this.hastaMuro(x, z, a), c = Math.cos(a), n = Math.sin(a), e = this.m.esc;
    for (let d = 0.6; d < lim; d += 0.3) if (e.capHit(x + c * d, z + n * d, r, -1, x, z)) return d;
    return lim;
  }

  atropella(r) {
    const s = this.s, m = this.m;
    for (const V of m.J) if (V.s.alive && dist2(V.s.x, V.s.z, s.x, s.z) < r * r && adelante(s, V.s)) m.dano(V, JEFE_ID, 'jefe', s.vx, s.vz);
  }

  /** Avisos circulares sobre los jugadores (el resto cae al azar) con caída escalonada. */
  lluvia(n, r, dur, salto, fn) {
    const m = this.m, vivos = m.state.players.filter((p) => p.alive), pts = [];
    for (let k = 0; k < n; k++) {
      let x, z;
      if (k < vivos.length || (k < vivos.length * 2 && vivos.length === 1)) {
        const p = vivos[k % vivos.length], q = k < vivos.length ? 0.15 : 0.75;
        x = p.x + p.vx * q; z = p.z + p.vz * q;
      } else {
        const p = vivos.length ? m.rng.pick(vivos) : this.s, a = m.rng.next() * TAU, d = m.rng.range(2.4, 5);
        x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d;
      }
      x = clamp(x, -m.esc.hw + 0.8, m.esc.hw - 0.8); z = clamp(z, -m.esc.hd + 0.8, m.esc.hd - 0.8);
      if (pts.some((q) => dist(q[0], q[1], x, z) < r * 0.9)) continue;
      pts.push([x, z]);
      this.aviso({ kind: 'circle', x, z, r, dur: dur + pts.length * salto, fn });
    }
  }

  // ── Recibir daño ──
  /** Contacto de una gorra. 'pega' (le dolió), 'bloqueo', o null si no lo toca. */
  gorra(C, att) {
    const s = this.s, c = C.s;
    if (C.pasaT && this.m.state.tick < C.pasaT) return null;
    for (const p of s.parts) {
      if (!p.alive || p.act === 'nace' || p.kind === 'gorra') continue;
      const m = c.r + p.r;
      if (dist2(c.x, c.z, p.x, p.z) >= m * m) continue;
      const r = this.R.parte ? this.R.parte(this, p, att, this.m._causa(C)) : null;
      if (r) { this.toque = p; C.pasaT = this.m.state.tick + 14; return r; }
    }
    if (s.y > 1.2 || s.act === 'pega') return null;
    const lim = c.r + s.r * 0.95;
    if (dist2(c.x, c.z, s.x, s.z) >= lim * lim) return null;
    this.toque = s;
    C.pasaT = this.m.state.tick + 14; // un solo contacto por pasada
    return this.recibe(att, c.x, c.z, this.m._causa(C));
  }

  /** ¿Entra el golpe? (x,z) = de dónde viene. */
  recibe(by, x, z, causa) {
    const s = this.s, m = this.m;
    if (s.invuln > 0 || s.act === 'entra' || s.act === 'fase') return s.act === 'fase' || s.act === 'entra' ? 'bloqueo' : null;
    const pasa = s.vuln || causa === 'teLaRegreso' || (this.R.abierto && this.R.abierto(this, x, z, causa));
    if (!pasa) {
      m.emit('bossHit', { by, dmg: 0, hp: s.hp, block: true, x, z });
      if (this.R.bloqueo) this.R.bloqueo(this, by);
      return 'bloqueo';
    }
    this.duele(by, causa === 'teLaRegreso' ? 2 : 1, x, z, causa);
    return 'pega';
  }

  duele(by, dmg, x, z, causa) {
    const s = this.s, m = this.m;
    if (m.etapa) m.etapa.golpeJefe(by, causa);
    s.hp = Math.max(0, s.hp - dmg);
    s.invuln = 0.55;
    if (by >= 0 && by < m.n) m.state.players[by].score += 5 * dmg;
    m.emit('bossHit', { by, dmg, hp: s.hp, block: false, x, z });
    if (s.hp <= 0) { this.muere(by); return; }
    const f = s.hp <= s.maxHp / 3 ? 3 : s.hp <= s.maxHp * 2 / 3 ? 2 : 1;
    if (f > s.phase) { this.sube(f); return; }
    if (this.R.dolio) this.R.dolio(this, by);
  }

  sube(f) {
    const s = this.s, m = this.m;
    s.phase = f; this.cadena = 0; this.k = 0; this.sinMomento = 0;
    this.limpia();
    s.vx = s.vz = 0;
    this.acto('fase', 1.3);
    m.emit('bossPhase', { type: s.type, phase: f, x: s.x, z: s.z });
    for (const V of m.J) if (V.s.alive) { // onda que avienta, no mata
      const dx = V.s.x - s.x, dz = V.s.z - s.z, d = hyp(dx, dz);
      if (d < 4.2) { m.empujar(V, dx / (d || 1), dz / (d || 1), 2.2, -1); V.s.invuln = Math.max(V.s.invuln, 0.7); }
    }
    if (this.R.fase) this.R.fase(this, f);
  }

  aturde(act, dur, vuln = true) {
    const s = this.s;
    this.limpia();
    s.vx = s.vz = 0;
    this.acto(act, dur);
    s.vuln = vuln; s.stun = dur;
    this.m.emit('bossStun', { type: s.type, dur });
  }

  muere(by) {
    const s = this.s, m = this.m;
    this.limpia();
    s.vuln = false; s.vx = s.vz = 0; s.y = 0; s.act = 'rendido'; s.actT = 0; s.actDur = 2;
    for (const p of s.parts) p.alive = false;
    if (this.R.suelta) this.R.suelta(this);
    if (by >= 0 && by < m.n) m.state.players[by].kos++;
    m.state.freeze = TUNING.round.freezeBoss;
    m.emit('bossKo', { type: s.type, x: s.x, z: s.z, by });
    for (let k = m.C.length - 1; k >= 0; k--) if (m.C[k].s.owner >= JEFE_ID) m._quitaGorra(k);
    if (m.etapa) m.etapa.jefeCaido(this);
  }

  /** ¿El golpe/empujón de este jugador lo alcanza? */
  alcance(p, arco) { return this.s.y < 0.8 && this.m._enArco(p, this.s.x, this.s.z, PT.hitRange + this.s.r - 0.35, arco + 0.2); }

  golpeado(J, causa) {
    if (this.golpe === J.swing) return null;
    const s = this.s, arco = PT.hitArc / 2;
    for (const p of s.parts) {
      if (!p.alive || p.act === 'nace' || p.kind === 'gorra' || !this.m._enArco(J.s, p.x, p.z, PT.hitRange + p.r - 0.4, arco)) continue;
      this.golpe = J.swing;
      if (this.R.parte) return this.R.parte(this, p, J.i, causa);
    }
    if (!this.alcance(J.s, arco) || s.act === 'pega') return null;
    this.golpe = J.swing;
    const r = this.recibe(J.i, J.s.x, J.s.z, causa);
    if (r === 'bloqueo') {
      const dx = J.s.x - s.x, dz = J.s.z - s.z, d = hyp(dx, dz) || 1;
      this.m.empujar(J, dx / d, dz / d, 1.8, -1);
    }
    return r;
  }

  empujon(J) { if (this.R.empujon) this.R.empujon(this, J); }
  area(by, x, z) { if (this.recibe(by, x, z, 'splash') === 'bloqueo') return; }

  parte(kind, x, z, r, extra) {
    const p = { id: ++this.nParte, kind, x, z, r, face: 0, hp: 1, alive: true, act: 'nace', actT: 0, ...extra };
    this.s.parts.push(p);
    return p;
  }

  /** Pistas para los bots: a dónde ir y si conviene tirar. */
  consejo(me, out) {
    out.x = null; out.z = null; out.ataca = this.s.vuln; out.px = this.s.x; out.pz = this.s.z; out.empuja = false; out.lejos = 5;
    if (this.R.consejo) this.R.consejo(this, me, out);
    return out;
  }
}

// ── Actos compartidos ─────────────────────────────────────────
const FASE = { tick: (b) => { b.s.invuln = 0.1; b.quieto(); } };
const ENTRA = { tick: (b) => { b.quieto(); b.mira(3); } };
const BURLA = { tick: (b) => b.quieto() };
const abierto = (tick) => ({ vuln: true, tick: tick || ((b) => b.quieto()) });

/** Ángulo entre el frente del jefe y un punto (0 = de frente, π = por la espalda). */
const deFrente = (b, x, z) => Math.abs(angDelta(b.s.face, Math.atan2(z - b.s.z, x - b.s.x)));

/** Salto con aviso circular: agacharse, volar y caer justo cuando se cumple el aviso. */
function salto(r, dur, alto, luego) {
  return {
    ini: (b) => {
      const t = b.objetivo(), s = b.s, m = b.m, d = b.wind(dur);
      s.actDur = d;
      b.x0 = s.x; b.z0 = s.z;
      const c = { x: clamp((t ? t.x + t.vx * 0.15 : s.x), -m.esc.hw + s.r, m.esc.hw - s.r), z: clamp((t ? t.z + t.vz * 0.15 : s.z), -m.esc.hd + s.r, m.esc.hd - s.r) };
      m.esc.resolve(c, s.r);
      for (let k = 0; k < 6 && b.encajado(c.x, c.z) > 1e-4; k++) { c.x += (s.x - c.x) * 0.25; c.z += (s.z - c.z) * 0.25; m.esc.resolve(c, s.r); } // donde sí quepa
      b.x1 = c.x; b.z1 = c.z;
      s.face = Math.atan2(b.z1 - s.z, b.x1 - s.x);
      b.aviso({ kind: 'circle', x: b.x1, z: b.z1, r, dur: d });
    },
    tick: (b) => {
      const s = b.s, k = clamp((s.actT / s.actDur - 0.4) / 0.6, 0, 1);
      s.vx = s.vz = 0;
      s.x = lerp(b.x0, b.x1, k); s.z = lerp(b.z0, b.z1, k);
      s.y = Math.sin(k * PI) * alto;
    },
    fin: (b) => { b.s.x = b.x1; b.s.z = b.z1; b.s.y = 0; luego(b); },
  };
}

/** Embestida en dos actos: apuntar (sigue al objetivo un rato y se clava) y correr hasta chocar. */
function embestida(apunta, corre, o) {
  return {
    [apunta]: {
      ini: (b) => {
        const s = b.s, t = b.objetivo(), base = b.cadena > 0 && b.enCadena ? o.wind2 : o.wind;
        s.actDur = b.wind(base);
        b.ang = t ? Math.atan2(t.z - s.z, t.x - s.x) : s.face;
        s.face = b.ang;
        b.tl = b.aviso({ kind: 'line', x: s.x, z: s.z, ang: b.ang, len: b.hastaMuro(s.x, s.z, b.ang), w: o.w, dur: s.actDur, letal: false });
      },
      tick: (b) => {
        const s = b.s, t = b.objetivo();
        b.quieto();
        if (t && s.actT < s.actDur * 0.5) {
          b.ang = angHacia(b.ang, Math.atan2(t.z - s.z, t.x - s.x), o.giro * DT);
          const q = b.tl.s; q.ang = b.ang; q.x = s.x; q.z = s.z; q.len = b.hastaMuro(s.x, s.z, b.ang);
        }
        s.face = b.ang;
      },
      fin: (b) => { b.vars.rec = 0; b.vars.gris = 0; b.acto(corre, 2.6); },
    },
    [corre]: {
      tick: (b) => {
        const s = b.s, v = o.vel * (0.9 + 0.1 * b.m.dif.speed);
        s.face = b.ang;
        s.vx = Math.cos(b.ang) * v; s.vz = Math.sin(b.ang) * v;
        b.vars.rec += v * DT;
        b.atropella(s.r + TOCA);
        if (o.rastro) o.rastro(b);
      },
      choque: (b) => {
        const s = b.s;
        // rozar no es chocar: solo cuenta si de verdad lo frenó
        const c = Math.cos(b.ang), n = Math.sin(b.ang);
        if (b.traba < 6 && !b.m.esc.capHit(s.x + c * 0.35, s.z + n * 0.35, s.r * 0.75, -1, s.x, s.z)) return;
        s.vx = s.vz = 0;
        o.choca(b);
      },
      fin: (b) => o.choca(b),
    },
  };
}

/** ¿Lo que tiene enfrente es un obstáculo (y no la pared del cuarto)? */
function pegadoAObstaculo(b) {
  const s = b.s, c = Math.cos(b.ang), n = Math.sin(b.ang), x = s.x + c * 0.5, z = s.z + n * 0.5, r = s.r * 0.8;
  for (const o of b.m.esc.obs) {
    if (!o.alto || o.fuera) continue;
    const dx = x - clamp(x, o.x0, o.x1), dz = z - clamp(z, o.z0, o.z1);
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

const vivosDe = (b, type) => b.m.F.filter((F) => F.s.alive && (!type || F.s.type === type)).length;

function llama(b, type, n, extra = {}) {
  const m = b.m;
  for (let k = 0; k < n; k++) {
    const [x, z] = m.esc.puntoLibre(m.rng, 0.8, 0.9, (px, pz) => {
      if (dist(px, pz, b.s.x, b.s.z) > 7) return false;
      for (const p of m.state.players) if (p.alive && dist2(p.x, p.z, px, pz) < 12) return false;
      return true;
    });
    crearEnemigo(m, type, x, z, typeof extra === 'function' ? extra(k) : extra);
  }
}

// ── Reglas de cada jefe ───────────────────────────────────────
const REGLAS = {
  // EL BORRABARDAS · rodillo gigante: de frente no le entra nada; hay que pegarle por la espalda
  // (rodearlo, o dejar que la gorra le dé al REGRESAR). Tras rodar se queda atorado.
  borrabardas: {
    pos: [0, -5.4],
    ini: (b) => { b.lista = ['apunta', 'brochazos', 'apunta', 'barrido']; },
    decide(b) {
      const s = b.s;
      if (s.act !== 'camina') { b.acto('camina', b.resto(b.m.rng.range(1.1, 1.7))); return; }
      const cerca = dist(b.t.x, b.t.z, s.x, s.z) < 3;
      let a = cerca && b.k % 2 ? 'barrido' : b.lista[b.k % b.lista.length];
      b.k++;
      if (a === 'apunta') { b.cadena = s.phase; b.enCadena = false; }
      b.acto(a, 1);
    },
    abierto(b, x, z, causa) {
      const lim = b.s.act === 'atorado' ? 1.05 : 1.75;
      return causa === 'splash' ? b.s.act === 'atorado' : deFrente(b, x, z) > lim;
    },
    fase(b, f) { llama(b, 'copia', f === 3 ? 2 : 1); },
    actos: {
      entra: ENTRA, fase: FASE, burla: BURLA,
      camina: { tick: (b) => { b.mira(1.5 + 0.25 * b.fase()); b.hacia(b.t ? b.t.x : 0, b.t ? b.t.z : 0, b.D.speed); } },
      ...embestida('apunta', 'rueda', {
        wind: 1.15, wind2: 0.8, w: 2.6, giro: 2.0, vel: 10.8,
        rastro: (b) => {
          if (b.vars.rec - b.vars.gris > 1.5) { b.vars.gris = b.vars.rec; b.m.nuevoCharco(b.s.x - Math.cos(b.ang), b.s.z - Math.sin(b.ang), 1.15, JEFE_ID, 'gray', 4.5); }
        },
        choca: (b) => {
          b.cadena--;
          if (b.cadena > 0 && b.objetivo()) { b.enCadena = true; b.acto('apunta', 1); } else b.aturde('atorado', 2.1, false);
        },
      }),
      atorado: { tick: (b) => b.quieto() },
      barrido: {
        ini: (b) => { b.s.actDur = b.wind(1.0); b.aviso({ kind: 'circle', x: b.s.x, z: b.s.z, r: 3.1, dur: b.s.actDur }); },
        tick: (b) => b.quieto(20),
        fin: (b) => b.acto('mareado', b.resto(1.5)),
      },
      mareado: abierto(),
      brochazos: {
        ini: (b) => { b.s.actDur = 0.9; b.lluvia(2 + b.fase(), 1.5, b.wind(1.0), 0.16, (q) => b.m.nuevoCharco(q.x, q.z, 1.5, JEFE_ID, 'gray', 4)); },
        tick: (b) => { b.quieto(); b.mira(1.2); },
      },
    },
    consejo(b, me, o) {
      const s = b.s, f = s.face;
      o.ataca = s.vuln || deFrente(b, me.x, me.z) > (s.act === 'atorado' ? 1.15 : 1.85);
      if (!o.ataca) { o.x = s.x - Math.cos(f) * 4.6; o.z = s.z - Math.sin(f) * 4.6; }
      o.lejos = 4.5;
    },
  },

  // LA ZUMBONA · máquina de tatuar con patas: las patas rebotan todo. Al clavar la aguja se atora: ahí sí.
  zumbona: {
    pos: [0, -2.6],
    decide(b) {
      const s = b.s;
      if (s.act !== 'acecha') { b.acto('acecha', b.resto(b.m.rng.range(0.9, 1.5))); return; }
      const a = ['salta', 'trazo', 'salta', 'aguijones'][b.k++ % 4];
      if (a === 'salta') b.cadena = s.phase;
      b.acto(a, 1);
    },
    actos: {
      entra: ENTRA, fase: FASE, burla: BURLA,
      acecha: {
        tick: (b) => {
          b.mira(5);
          const t = b.objetivo(); if (!t) return;
          const s = b.s, d = dist(t.x, t.z, s.x, s.z) || 1, q = d > 5.5 ? 1 : d < 4 ? -1 : 0;
          b.hacia(s.x + (t.x - s.x) / d * q * 3 - (t.z - s.z) / d * 2, s.z + (t.z - s.z) / d * q * 3 + (t.x - s.x) / d * 2, b.D.speed);
        },
      },
      salta: salto(1.9, 0.95, 2.4, (b) => {
        b.cadena--;
        if (b.cadena > 0 && b.objetivo()) b.acto('rebote', 0.32); else b.aturde('clavada', 2.3);
      }),
      rebote: { tick: (b) => b.quieto(), fin: (b) => b.acto('salta', 1) },
      clavada: abierto(),
      trazo: {
        ini: (b) => {
          const s = b.s, t = b.objetivo(), n = [1, 3, 5][s.phase - 1], a = t ? Math.atan2(t.z - s.z, t.x - s.x) : s.face;
          s.actDur = b.wind(0.85); s.face = a;
          for (let k = 0; k < n; k++) b.aviso({ kind: 'line', x: s.x, z: s.z, ang: angNorm(a + (n === 5 ? k * TAU / 5 : (k - 1 + (n === 1 ? 1 : 0)) * 0.42)), len: 24, w: 1, dur: s.actDur });
        },
        tick: (b) => b.quieto(20),
        fin: (b) => b.acto('recarga', b.resto(1.3)),
      },
      recarga: abierto(),
      aguijones: {
        ini: (b) => { b.s.actDur = 0.8; b.lluvia(4 + b.fase(), 1.2, b.wind(1.0), 0.13); },
        tick: (b) => { b.quieto(); b.mira(3); },
      },
    },
    consejo(b, me, o) { o.lejos = b.s.vuln ? 4 : 5.5; },
  },

  // LA CALACA PEGOTE · calavera sticker: cada golpe la aplana (se despega de ahí y se pega en otro lado).
  // En las fases 2 y 3 se parte en calquitas: mientras existan, la grande está pegada al piso y no le entra nada.
  calaca: {
    pos: [0, -2.5],
    decide(b) {
      const s = b.s;
      if (b.vars.partir) { b.vars.partir = false; b.acto('separa', 1); return; }
      if (s.act !== 'flota') { b.acto('flota', b.resto(b.m.rng.range(1.0, 1.6))); return; }
      const a = ['avisaMordida', 'calcas', 'avisaMordida'][b.k++ % 3];
      if (a === 'avisaMordida') { b.cadena = s.phase === 3 ? 2 : 1; b.enCadena = false; }
      b.acto(a, 1);
    },
    dolio(b) { if (b.s.act === 'flota' || b.s.act === 'calcas') { b.limpia(); b.acto('pega', 1.0); } },
    fase(b) { b.vars.partir = true; },
    siempre(b) { minis(b); },
    parte(b, p, by, causa) {
      if (p.act === 'nace') return null;
      p.alive = false; p.hp = 0;
      if (by >= 0 && by < b.m.n) b.m.state.players[by].score += 10;
      b.m.emit('partKo', { id: p.id, kind: p.kind, by, x: p.x, z: p.z, cause: causa });
      return 'pega';
    },
    actos: {
      entra: ENTRA, fase: FASE, burla: BURLA,
      flota: { vuln: true, tick: (b) => { b.mira(4); const t = b.objetivo(); if (t) b.hacia(t.x, t.z, dist(t.x, t.z, b.s.x, b.s.z) > 3 ? b.D.speed : 0.2); } },
      pega: { // aplanada: se desliza a otro lugar
        ini: (b) => {
          const m = b.m, s = b.s;
          b.x0 = s.x; b.z0 = s.z;
          const p = m.esc.puntoLibre(m.rng, s.r, 0.4, (x, z) => dist(x, z, s.x, s.z) > 5 && m.state.players.every((q) => !q.alive || dist2(q.x, q.z, x, z) > 16));
          b.x1 = p[0]; b.z1 = p[1];
        },
        tick: (b) => { const s = b.s, k = clamp((s.actT - 0.2) / 0.55, 0, 1); s.vx = s.vz = 0; s.x = lerp(b.x0, b.x1, k); s.z = lerp(b.z0, b.z1, k); s.y = 0.6; },
        fin: (b) => { b.s.y = 0; b.s.x = b.x1; b.s.z = b.z1; b.acto('flota', b.resto(0.8)); },
      },
      ...embestida('avisaMordida', 'mordida', {
        wind: 0.9, wind2: 0.7, w: 2.1, giro: 2.6, vel: 14.5,
        choca: (b) => {
          b.cadena--;
          if (b.cadena > 0 && b.objetivo()) { b.enCadena = true; b.acto('avisaMordida', 1); } else b.aturde('mareada', b.resto(1.9));
        },
        rastro: (b) => { if (b.vars.rec > 9) { b.s.vx = b.s.vz = 0; b.cadena--; if (b.cadena > 0 && b.objetivo()) { b.enCadena = true; b.acto('avisaMordida', 1); } else b.aturde('mareada', b.resto(1.9)); } },
      }),
      mareada: abierto(),
      calcas: {
        ini: (b) => { b.s.actDur = 0.9; b.lluvia(3 + b.fase(), 1.35, b.wind(1.0), 0.15); },
        tick: (b) => { b.quieto(); b.mira(3); },
      },
      separa: { // se parte: la grande queda pegada al piso
        ini: (b) => {
          b.s.actDur = 16;
          const n = b.fase() + (b.m.n > 2 ? 1 : 0);
          for (let k = 0; k < n; k++) {
            const a = k / n * TAU + 0.6, c = { x: b.s.x + Math.cos(a) * 2.6, z: b.s.z + Math.sin(a) * 2.6 };
            b.m.esc.resolve(c, 0.6);
            b.parte('mini', c.x, c.z, 0.62, { vx: 0, vz: 0 });
          }
        },
        tick: (b) => { b.quieto(); if (b.s.actT > 0.5 && !b.s.parts.some((p) => p.alive)) b.aturde('despegada', 3.4); },
        fin: (b) => { for (const p of b.s.parts) p.alive = false; b.aturde('despegada', 1.6); },
      },
      despegada: abierto(),
    },
    consejo(b, me, o) {
      const s = b.s;
      if (s.act === 'separa') {
        let q = null, bd = 1e9;
        for (const p of s.parts) if (p.alive) { const d = dist2(p.x, p.z, me.x, me.z); if (d < bd) { bd = d; q = p; } }
        if (q) { o.px = q.x; o.pz = q.z; o.ataca = true; o.lejos = 4; }
      }
    },
  },

  // DON ESPRESSO · cafetera a presión, no se mueve: hay que pegarle a las válvulas (salen alrededor) para que
  // desfogue y se abra. Si la presión llega al tope, explota en grande (avisado) y luego se enfría.
  espresso: {
    pos: [0, 0],
    ini: (b) => { b.giro = 0.3; for (let k = 0; k < 3; k++) b.parte('valvula', 0, 0, 0.55, { act: 'cerrada', k, ang: 0, t: 0 }); valvulas(b); },
    decide(b) {
      const s = b.s;
      if (s.pres >= 1) { b.acto('presion', 1); return; }
      if (s.act !== 'espera') { b.acto('espera', b.resto(b.m.rng.range(0.9, 1.3))); return; }
      b.acto(['chorro', 'tazas', 'chorro', 'estrella'][b.k++ % 4], 1);
    },
    siempre(b) {
      const s = b.s;
      s.face = angNorm(s.face + b.giro * DT);
      if (s.act !== 'desfogue' && s.act !== 'fase' && s.act !== 'entra' && s.act !== 'presion' && s.act !== 'enfria') s.pres = Math.min(1, s.pres + DT / [24, 21, 18][s.phase - 1]);
      valvulas(b);
    },
    parte(b, p, by) {
      if (p.act !== 'cerrada' || b.s.act === 'fase' || b.s.act === 'entra') return 'bloqueo';
      p.act = 'abierta'; p.actT = 0;
      b.s.pres = Math.max(0, b.s.pres - 0.25);
      if (by >= 0 && by < b.m.n) b.m.state.players[by].score += 5;
      b.m.emit('partKo', { id: p.id, kind: 'valvula', by, x: p.x, z: p.z, cause: '' });
      const meta = b.fase() < 3 && b.m.n < 3 ? 2 : 3;
      if (b.s.parts.filter((q) => q.act === 'abierta').length >= meta) { b.s.pres = 0; b.aturde('desfogue', 3.6); }
      return 'pega';
    },
    fase(b) { cierra(b); b.s.pres = 0; b.giro = -b.giro * 1.25; },
    actos: {
      entra: { tick: (b) => b.quieto() }, fase: FASE, burla: BURLA,
      espera: { tick: (b) => b.quieto() },
      chorro: {
        ini: (b) => {
          const s = b.s, t = b.objetivo(), n = s.phase, a = t ? Math.atan2(t.z - s.z, t.x - s.x) : 0;
          s.actDur = b.wind(0.95);
          for (let k = 0; k < n; k++) b.aviso({ kind: 'cone', x: s.x, z: s.z, ang: angNorm(a + k * TAU / n), len: 8.5, w: 0.8, dur: s.actDur, on: 0.55 });
        },
        fin: (b) => b.acto('sopla', 0.6),
      },
      sopla: {},
      tazas: { ini: (b) => { b.s.actDur = 0.9; b.lluvia(2 + b.fase(), 1.35, b.wind(1.0), 0.2, (q) => b.m.nuevoCharco(q.x, q.z, 1.5, JEFE_ID, 'coffee', 5)); } },
      estrella: {
        ini: (b) => {
          const s = b.s, n = 4 + s.phase, a = b.m.rng.next() * TAU;
          s.actDur = b.wind(1.0);
          for (let k = 0; k < n; k++) b.aviso({ kind: 'line', x: s.x, z: s.z, ang: angNorm(a + k * TAU / n), len: 14, w: 1, dur: s.actDur });
        },
      },
      presion: {
        ini: (b) => { b.s.actDur = b.wind(1.9); b.aviso({ kind: 'circle', x: b.s.x, z: b.s.z, r: 6.2, dur: b.s.actDur }); },
        fin: (b) => { b.s.pres = 0; b.acto('enfria', 2.0); },
      },
      enfria: abierto(),
      desfogue: { vuln: true, fin: (b) => { cierra(b); b.decide(); } },
    },
    consejo(b, me, o) {
      const s = b.s;
      o.lejos = 5;
      if (s.vuln) return;
      let q = null, bd = 1e9;
      for (const p of s.parts) if (p.act === 'cerrada') { const d = dist2(p.x, p.z, me.x, me.z); if (d < bd) { bd = d; q = p; } }
      if (!q) return;
      const a = Math.atan2(q.z - s.z, q.x - s.x);
      o.px = q.x; o.pz = q.z;
      o.ataca = Math.abs(angDelta(a, Math.atan2(me.z - s.z, me.x - s.x))) < 0.9;
      if (!o.ataca) { o.x = s.x + Math.cos(a + b.giro * 0.8) * 5; o.z = s.z + Math.sin(a + b.giro * 0.8) * 5; }
    },
  },

  // LA CABRA BRAVA · los cuernos rebotan todo. Hay que ponerse frente a un barril o paca, quitarse a
  // tiempo y dejar que se estrelle: aturdida largo rato. Contra la pared solo se sacude un momento.
  cabra: {
    pos: [0, -4.6],
    decide(b) {
      const s = b.s, t = b.t;
      if (s.act !== 'trota') { b.acto('trota', b.resto(b.m.rng.range(0.9, 1.5))); return; }
      const d = dist(t.x, t.z, s.x, s.z);
      if (d < 3 && deFrente(b, t.x, t.z) > 1.9) { b.acto('coz', 1); return; }
      const a = ['rasca', 'rasca', 'salto'][b.k++ % 3];
      if (a === 'rasca') { b.cadena = s.phase; b.enCadena = false; }
      b.acto(a, 1);
    },
    actos: {
      entra: ENTRA, fase: FASE, burla: BURLA,
      trota: {
        tick: (b) => {
          const t = b.objetivo(), s = b.s; if (!t) return;
          const a = Math.atan2(s.z - t.z, s.x - t.x) + 0.55;
          b.hacia(clamp(t.x + Math.cos(a) * 5.5, -11, 11), clamp(t.z + Math.sin(a) * 5.5, -6, 6), b.D.speed);
          if (hyp(s.vx, s.vz) > 0.5) s.face = angHacia(s.face, Math.atan2(s.vz, s.vx), 6 * DT);
        },
      },
      ...embestida('rasca', 'embiste', {
        wind: 1.0, wind2: 0.72, w: 2.2, giro: 2.4, vel: 15,
        choca: (b) => {
          b.cadena--;
          if (pegadoAObstaculo(b)) { b.cadena = 0; b.m.emit('gore', { st: 'crash', lane: -1, dir: 1, x: b.s.x, z: b.s.z, ang: b.ang }); b.aturde('aturdida', 3.0); }
          else if (b.cadena > 0 && b.objetivo()) { b.enCadena = true; b.acto('rasca', 1); } else b.acto('frena', 1.1);
        },
      }),
      aturdida: abierto(),
      frena: abierto(),
      salto: salto(2.05, 1.05, 2.2, (b) => b.acto('frena', b.resto(1.0))),
      coz: {
        ini: (b) => { const s = b.s; s.actDur = b.wind(0.7); b.aviso({ kind: 'cone', x: s.x, z: s.z, ang: angNorm(s.face + PI), len: 3.6, w: 1.6, dur: s.actDur }); },
        tick: (b) => b.quieto(20),
        fin: (b) => b.acto('frena', 0.7),
      },
    },
    consejo(b, me, o) {
      const s = b.s;
      o.lejos = s.vuln ? 4 : 6;
      if (s.vuln) return;
      // ponerse justo adelante de un obstáculo, visto desde la cabra
      let bd = 1e9;
      for (const q of b.m.esc.obs) {
        if (!q.alto) continue;
        const dx = q.x - s.x, dz = q.z - s.z, d = hyp(dx, dz);
        if (d < 4) continue;
        const k = (q.r || 0.8) + 1.3, x = q.x - dx / d * k, z = q.z - dz / d * k;
        if (!b.m.esc.libre(x, z, 0.6)) continue;
        const c = dist(x, z, me.x, me.z) + Math.abs(d - 7) * 0.3;
        if (c < bd) { bd = c; o.x = x; o.z = z; }
      }
    },
  },

  // LA COPIADORA · tapa cerrada = coraza. Se abre al imprimir (escupe clones grises de la crew); si le pegas
  // antes de que termine de imprimir se atasca. Regresarle la gorra a un clon le duele doble.
  copiadora: {
    pos: [0, 0],
    decide(b) {
      const s = b.s;
      if (s.act !== 'espera') { b.acto('espera', b.resto(b.m.rng.range(0.8, 1.3))); return; }
      const max = 1 + (s.phase > (b.m.n > 1 ? 1 : 2) ? 1 : 0) + (b.m.n > 2 ? 1 : 0); // sin compañeros, de a uno
      let a = ['imprime', 'hojas', 'escaneo'][b.k++ % 3];
      if (a === 'imprime' && vivosDe(b, 'clon') >= max) a = 'hojas';
      b.vars.max = max;
      b.acto(a, 1);
    },
    dolio(b) { if (b.s.act === 'imprime' && !b.vars.salio) b.aturde('atascada', 2.6); },
    actos: {
      entra: { tick: (b) => b.quieto() }, fase: FASE, burla: BURLA,
      espera: { tick: (b) => { b.mira(2); const t = b.objetivo(); if (t) b.hacia(clamp(t.x, -3, 3), clamp(t.z, -1.5, 1.5), b.D.speed); } },
      imprime: {
        vuln: true,
        ini: (b) => { b.s.actDur = 2.4; b.vars.salio = false; },
        tick: (b) => {
          b.quieto();
          if (b.vars.salio || b.s.actT < 1.1) return;
          b.vars.salio = true;
          const n = Math.max(0, Math.min(b.fase() > 1 ? 2 : 1, b.vars.max - vivosDe(b, 'clon')));
          llama(b, 'clon', n, (k) => ({ of: b.m.rng.int(b.m.n), nivel: b.fase() - 1 }));
        },
      },
      atascada: abierto(),
      hojas: {
        ini: (b) => {
          const s = b.s, t = b.objetivo(), n = 1 + s.phase * 2, a = t ? Math.atan2(t.z - s.z, t.x - s.x) : s.face;
          s.actDur = b.wind(0.95); s.face = a;
          for (let k = 0; k < n; k++) b.aviso({ kind: 'line', x: s.x, z: s.z, ang: angNorm(a + (k - (n - 1) / 2) * 0.4), len: 13, w: 0.75, dur: s.actDur });
        },
        tick: (b) => b.quieto(20),
        fin: (b) => b.acto('traga', b.resto(1.4)),
      },
      escaneo: {
        ini: (b) => {
          const s = b.s, t = b.objetivo(), g = b.m.rng.int(2) ? 1 : -1, a = t ? Math.atan2(t.z - s.z, t.x - s.x) : s.face, w = b.wind(1.05);
          s.actDur = w + 1.7; s.face = a;
          for (let k = 0; k < (s.phase === 3 ? 2 : 1); k++) {
            b.aviso({ kind: 'line', x: s.x, z: s.z, ang: angNorm(a - g * 0.6 + k * PI), len: 12, w: 0.8, dur: w, on: 1.7, sigue: (q) => { if (q.on) { q.ang = angNorm(q.ang + g * 0.72 * DT); if (!k) s.face = q.ang; } } });
          }
        },
        tick: (b) => b.quieto(20),
        fin: (b) => b.acto('traga', b.resto(1.4)),
      },
      traga: abierto(),
    },
    consejo(b, me, o) { o.lejos = 5.5; },
  },

  // DON GENÉRICO · copia de todo: bloquea de frente con su gorra gris, roba gorras (empújalo para que las
  // suelte), salta como la aguja y rueda como el rodillo. Cansado o con las manos llenas, se le puede pegar.
  generico: {
    pos: [0, -3.4],
    ini: (b) => { b.robadas = []; },
    decide(b) {
      const s = b.s, f = s.phase;
      if (s.act !== 'pasea') { b.acto('pasea', b.resto(b.m.rng.range(0.9, 1.5))); return; }
      const L = f === 1 ? ['avisaGorras', 'salto', 'robo'] : f === 2 ? ['avisaRueda', 'avisaGorras', 'robo', 'salto'] : ['avisaGorras', 'avisaRueda', 'salto', 'robo'];
      const a = L[b.k++ % L.length];
      if (a === 'avisaRueda') { b.cadena = f - 1; b.enCadena = false; }
      if (a === 'salto') b.cadena = f === 3 ? 2 : 1;
      if (f === 3 && b.m.n > 1 && b.k % 4 === 0 && vivosDe(b, 'clon') < 1) llama(b, 'clon', 1, { of: b.m.rng.int(b.m.n), nivel: 1 });
      b.acto(a, 1);
    },
    abierto: (b, x, z) => deFrente(b, x, z) > 1.5,
    fase(b, f) { this.suelta(b); llama(b, 'clon', b.m.n > 1 ? f - 1 : 1, (k) => ({ of: k % b.m.n, nivel: b.m.n > 1 ? 1 : 0.5 })); },
    suelta(b) {
      for (const i of b.robadas) {
        const J = b.m.J[i], C = J.cap;
        J.sinGorra = false;
        if (!J.s.alive) continue;
        b.m._despega(C, b.s.x, b.s.z, 0, 0, 0.1, null);
        b.m._recoge(C);
      }
      b.robadas.length = 0;
      b.s.parts.length = 0;
    },
    siempre(b) {
      const s = b.s, n = s.parts.length;
      for (let k = 0; k < n; k++) { const p = s.parts[k], a = s.actT * 3 + k / n * TAU; p.actT += DT; p.x = s.x + Math.cos(a) * 1.3; p.z = s.z + Math.sin(a) * 1.3; p.face = a; }
    },
    empujon(b) {
      if (b.s.act !== 'cargado' && b.s.act !== 'cansado') return;
      this.suelta(b);
      b.aturde('cansado', 2.4);
    },
    dolio(b) { if (b.robadas.length) { this.suelta(b); b.aturde('cansado', 1.6); } },
    actos: {
      entra: ENTRA, fase: FASE, burla: BURLA,
      pasea: {
        tick: (b) => {
          b.mira(4.5);
          const t = b.objetivo(), s = b.s; if (!t) return;
          const d = dist(t.x, t.z, s.x, s.z) || 1, q = d > 6.5 ? 2 : d < 4.5 ? -2 : 0;
          b.hacia(s.x + (t.x - s.x) / d * q - (t.z - s.z) / d * 2, s.z + (t.z - s.z) / d * q + (t.x - s.x) / d * 2, b.D.speed);
        },
      },
      avisaGorras: {
        ini: (b) => {
          const s = b.s, t = b.objetivo(), n = s.phase === 3 ? 5 : 3;
          b.ang = t ? Math.atan2(t.z - s.z, t.x - s.x) : s.face; s.face = b.ang;
          s.actDur = b.wind(0.9);
          for (let k = 0; k < n; k++) b.aviso({ kind: 'line', x: s.x, z: s.z, ang: angNorm(b.ang + (k - (n - 1) / 2) * 0.32), len: 7.5, w: 0.7, dur: s.actDur, letal: false });
        },
        tick: (b) => b.quieto(20),
        fin: (b) => {
          const s = b.s, m = b.m, n = s.phase === 3 ? 5 : 3;
          for (let k = 0; k < n; k++) {
            const a = b.ang + (k - (n - 1) / 2) * 0.32, C = m._nuevaGorra(JEFE_ID, false);
            m._despega(C, s.x + Math.cos(a) * 1.1, s.z + Math.sin(a) * 1.1, Math.cos(a) * 13, Math.sin(a) * 13, 0.82, null);
          }
          m.emit('throw', { i: JEFE_ID, x: s.x, z: s.z, ang: b.ang, charge: 1, power: null });
          b.acto('cansado', b.resto(1.3));
        },
      },
      robo: {
        ini: (b) => { b.s.actDur = b.wind(1.2); b.aviso({ kind: 'circle', x: b.s.x, z: b.s.z, r: 4.6, dur: b.s.actDur, letal: false }); },
        tick: (b) => { b.quieto(20); b.mira(2); },
        fin: (b) => {
          const m = b.m, s = b.s;
          for (const J of m.J) {
            const cerca = J.s.alive && J.s.hasCap && dist2(J.s.x, J.s.z, s.x, s.z) < 4.6 * 4.6;
            const suelta = J.s.alive && !J.s.hasCap && !J.sinGorra && J.cap.viva && dist2(J.cap.s.x, J.cap.s.z, s.x, s.z) < 7 * 7;
            if (!cerca && !suelta) continue;
            J.sinGorra = true;
            m._guardaGorra(J);
            J.s.charging = false; J.s.charge = 0;
            b.robadas.push(J.i);
            b.parte('gorra', s.x, s.z, 0.38, { of: J.i, act: 'robada' });
            m.emit('steal', { i: J.i, x: J.s.x, z: J.s.z });
          }
          b.acto(b.robadas.length ? 'cargado' : 'cansado', b.robadas.length ? 4.5 : 1.8);
        },
      },
      cargado: { // presume las gorras: camina hacia ti; empújalo o pégale
        vuln: true,
        tick: (b) => { b.mira(5); const t = b.objetivo(); if (t) b.hacia(t.x, t.z, dist(t.x, t.z, b.s.x, b.s.z) > 2.2 ? 2.6 : 0.1); },
        fin: (b) => { REGLAS.generico.suelta(b); b.acto('pasea', 0.6); },
      },
      salto: salto(2.2, 0.95, 2.4, (b) => {
        b.cadena--;
        if (b.cadena > 0 && b.objetivo()) b.acto('rebote', 0.35); else b.aturde('atorado', 1.9);
      }),
      rebote: { tick: (b) => b.quieto(), fin: (b) => b.acto('salto', 1) },
      atorado: abierto(),
      ...embestida('avisaRueda', 'rueda', {
        wind: 0.95, wind2: 0.72, w: 1.9, giro: 2.4, vel: 13.5,
        choca: (b) => {
          b.cadena--;
          if (b.cadena > 0 && b.objetivo()) { b.enCadena = true; b.acto('avisaRueda', 1); } else b.aturde('cansado', 1.9);
        },
      }),
      cansado: abierto(),
    },
    consejo(b, me, o) {
      const s = b.s;
      if (s.act === 'cargado' && !me.hasCap) { o.x = s.x; o.z = s.z; o.empuja = true; o.ataca = false; return; }
      if (s.act === 'robo') { const a = Math.atan2(me.z - s.z, me.x - s.x); o.x = s.x + Math.cos(a) * 7; o.z = s.z + Math.sin(a) * 7; }
      o.ataca = s.vuln || deFrente(b, me.x, me.z) > 1.6;
      o.lejos = s.vuln ? 4 : 6;
    },
  },
};

// los brincos seguidos de la cabra dan tiempo de salirse caminando también en la tercera fase, aunque ya hayas gastado el dash
for (const [k, A] of Object.entries(momentos((r, dur, alto, luego) => salto(r - 0.15, dur + 0.15, alto, luego)))) REGLAS[k].actos.momento = A;

function valvulas(b) {
  const s = b.s;
  for (const p of s.parts) {
    p.actT += DT;
    const a = angNorm(s.face + p.k * TAU / 3);
    p.ang = a; p.face = a; p.x = s.x + Math.cos(a) * (s.r + 0.35); p.z = s.z + Math.sin(a) * (s.r + 0.35);
    // en la fase 3 se vuelven a cerrar solas si te tardas
    if (p.act === 'abierta' && s.act !== 'desfogue' && s.phase === 3 && p.actT > 11) { p.act = 'cerrada'; p.actT = 0; }
  }
}

function cierra(b) { for (const p of b.s.parts) { p.act = 'cerrada'; p.actT = 0; } }

/** Calquitas de La Calaca: persiguen, avisan 0.7 s y saltan. */
function minis(b) {
  const m = b.m, L = b.s.parts;
  for (let k = L.length - 1; k >= 0; k--) {
    const p = L[k];
    p.actT += DT;
    if (!p.alive) { if (p.act !== 'ko') { p.act = 'ko'; p.actT = 0; if (p.tl) p.tl = 0; } else if (p.actT > 0.5) L.splice(k, 1); continue; }
    let t = null, bd = 1e9;
    for (const q of m.state.players) if (q.alive) { const d = dist(q.x, q.z, p.x, p.z); if (d < bd) { bd = d; t = q; } }
    if (p.act === 'nace') { if (p.actT > 0.6) { p.act = 'sigue'; p.actT = 0; b.pausa[p.id] = k * 0.45; } } else if (p.act === 'sigue') {
      if (!t) continue;
      const a = Math.atan2(t.z - p.z, t.x - p.x);
      p.face = angHacia(p.face, a, 5 * DT);
      if (bd > 2) { p.x += Math.cos(a) * 2.5 * DT; p.z += Math.sin(a) * 2.5 * DT; }
      if (p.actT > 1.1 + (b.pausa[p.id] || 0) && bd < 4.5) { p.act = 'avisa'; p.actT = 0; p.face = a; b.aviso({ kind: 'line', x: p.x, z: p.z, ang: a, len: 4.8, w: 1.2, dur: 0.75 * m.dif.tele, letal: false }); }
    } else if (p.act === 'avisa') { if (p.actT > 0.75 * m.dif.tele) { p.act = 'salta'; p.actT = 0; } } else if (p.act === 'salta') {
      p.x += Math.cos(p.face) * 11 * DT; p.z += Math.sin(p.face) * 11 * DT;
      for (const V of m.J) if (V.s.alive && dist2(V.s.x, V.s.z, p.x, p.z) < 1.0) m.dano(V, JEFE_ID, 'mordida', Math.cos(p.face), Math.sin(p.face));
      if (p.actT > 0.4) { p.act = 'sigue'; p.actT = 0; b.pausa[p.id] = 0.6; }
    }
    m.esc.resolve(p, p.r);
  }
}
