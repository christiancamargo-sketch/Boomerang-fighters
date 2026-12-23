// ─────────────────────────────────────────────────────────────
// PELIGROS PROPIOS DE CADA ARENA. Lo que se mueve queda en state.hazards:
//   museo    { laser:   { st:'off'|'warn'|'on', z, t } }                    t = s que faltan para el siguiente cambio
//   popup    { }                                                            (la caja va en state.drop)
//   estudio  { mandala: { ang, w, t, warn } }                               ang = giro acumulado, w = rad/s actual
//   panteon  { portals: [t0,t1,t2,t3] }                                     brillo: s desde el último uso (≤1), 0 = apagado
//   cafe     { jets:    [{ x, z, r, t, dur }] }                             chorros anunciados (luego nace un puddle 'coffee')
//   rodeo    { goat:    { st:'idle'|'warn'|'run', lane, dir, x, z, vx, vz, t } }
//   fabrica  { presses: [{ st:'up'|'warn'|'down', t }] }                    las bandas son fijas (ARENAS.fabrica.hazards.belts)
// ─────────────────────────────────────────────────────────────
import { DT, clamp, dist2, baja, angNorm } from './mate.js';
import { TUNING } from './datos.js';
import { golpeaEnemigo } from './enemigos.js';

const PR = TUNING.player.radius;

export class Peligros {
  constructor(m) {
    this.m = m;
    this.def = m.esc.def.hazards;
    this.apagado = !!(m.stage && m.stage.mods && m.stage.mods.peligros === false);
    this.portales = this.def.portals && !this.apagado ? this.def.portals : null;
    this.cabra = !!this.def.goat && !this.apagado;
    this.reset();
  }

  reset() {
    const H = this.m.state.hazards = {}, D = this.def;
    if (D.laser) H.laser = { st: 'off', z: 0, t: this.apagado ? 0 : D.laser.first };
    if (D.mandala) { this.dir = this.m.rng.int(2) ? 1 : -1; H.mandala = { ang: 0, w: this.apagado ? 0 : D.mandala.w * this.dir, t: D.mandala.every, warn: false }; }
    if (D.portals) H.portals = D.portals.map(() => 0);
    if (D.coffee) { H.jets = []; this.cafeT = D.coffee.first; }
    if (D.goat) { H.goat = { st: 'idle', lane: -1, dir: 1, x: 0, z: 0, vx: 0, vz: 0, t: D.goat.first }; this.ultCarril = -1; }
    if (D.presses) { H.presses = D.presses.map(() => ({ st: 'up', t: 0 })); this.prensaT = D.press.first; }
  }

  tick() {
    if (this.apagado) return;
    const D = this.def;
    if (D.laser) this._laser();
    if (D.mandala) this._mandala();
    if (D.portals) { const P = this.m.state.hazards.portals; for (let k = 0; k < P.length; k++) P[k] = baja(P[k]); }
    if (D.coffee) this._cafe();
    if (D.goat) this._cabra();
    if (D.presses) this._prensas();
  }

  // ── Museo: láser que barre todo el ancho ──
  _laser() {
    const m = this.m, L = m.state.hazards.laser, D = this.def.laser;
    L.t = baja(L.t);
    if (L.t <= 0) {
      if (L.st === 'off') { L.st = 'warn'; L.t = D.warn; L.z = (m.rng.next() - 0.5) * (m.esc.def.d - 3); m.emit('laser', { st: 'warn', z: L.z, t: D.warn }); }
      else if (L.st === 'warn') { L.st = 'on'; L.t = D.active; m.emit('laser', { st: 'on', z: L.z, t: D.active }); }
      else { L.st = 'off'; L.t = D.period - D.warn - D.active; m.emit('laser', { st: 'off', z: L.z, t: L.t }); }
    }
    if (L.st !== 'on') return;
    this._mata((o, r) => Math.abs(o.z - L.z) < r * 0.9 + D.half, 'zap');
  }

  /** Noquea jugadores y enemigos dentro de una zona. */
  _mata(dentro, causa) {
    const m = this.m;
    for (const V of m.J) if (V.s.alive && dentro(V.s, PR)) m.dano(V, m.autor(V), causa);
    for (let k = m.F.length - 1; k >= 0; k--) {
      const F = m.F[k];
      if (F && F.s.alive && F.s.act !== 'nace' && !F.def.y && dentro(F.s, F.def.r)) golpeaEnemigo(m, F, { by: F.creditT > 0 ? F.creditBy : -1, causa, x: F.s.x, z: F.s.z, vx: 0, vz: 0, gorra: null, area: true });
    }
  }

  // ── Estudio: mandala giratorio ──
  _mandala() {
    const m = this.m, M = m.state.hazards.mandala, D = this.def.mandala;
    M.t = baja(M.t);
    if (!M.warn && M.t <= D.warn) { M.warn = true; m.emit('mandala', { st: 'warn', w: -D.w * this.dir, t: M.t }); }
    if (M.t <= 0) { this.dir = -this.dir; M.t = D.every; M.warn = false; m.emit('mandala', { st: 'turn', w: D.w * this.dir, t: D.every }); }
    M.w += clamp(D.w * this.dir - M.w, -2.8 * DT, 2.8 * DT);
    M.ang = angNorm(M.ang + M.w * DT);
  }

  // ── Café: chorros anunciados que dejan charcos resbalosos ──
  _cafe() {
    const m = this.m, H = m.state.hazards, D = this.def.coffee;
    this.cafeT -= DT;
    if (this.cafeT <= 0) {
      this.cafeT += D.every;
      const n = D.n;
      for (let k = 0; k < n; k++) {
        const [x, z] = m.esc.puntoLibre(m.rng, 0.9, 0.3, (px, pz) => {
          for (const j of H.jets) if (dist2(j.x, j.z, px, pz) < 16) return false;
          return true;
        });
        H.jets.push({ x, z, r: D.r, t: 0, dur: D.warn });
        m.emit('jet', { x, z, r: D.r, t: D.warn });
      }
    }
    for (let k = H.jets.length - 1; k >= 0; k--) {
      const j = H.jets[k];
      j.t += DT;
      if (j.t + 1e-6 < j.dur) continue;
      H.jets.splice(k, 1);
      m.nuevoCharco(j.x, j.z, j.r, -1, 'coffee', D.life);
    }
  }

  // ── Rodeo: la cabra mecánica ──
  _cabra() {
    const m = this.m, G = m.state.hazards.goat, D = this.def.goat, hw = m.esc.hw0, hd = m.esc.hd;
    G.t = baja(G.t);
    if (G.st === 'idle') {
      if (G.t > 0) return;
      let k = m.rng.int(D.lanes.length);
      if (k === this.ultCarril) k = (k + 1 + m.rng.int(D.lanes.length - 1)) % D.lanes.length;
      this.lanza(k, m.rng.int(2) ? 1 : -1);
      return;
    }
    const L = D.lanes[G.lane];
    if (G.st === 'warn') {
      if (G.t > 0) return;
      G.st = 'run';
      if (L.ax === 'x') { G.vx = D.speed * G.dir; G.vz = 0; } else { G.vx = 0; G.vz = D.speed * G.dir; }
      m.emit('gore', { st: 'run', lane: G.lane, dir: G.dir, x: G.x, z: G.z, ang: Math.atan2(G.vz, G.vx) });
    }
    G.x += G.vx * DT; G.z += G.vz * DT;
    const h = D.half;
    this._mata((o, r) => Math.abs(o.x - G.x) < h + 0.25 + r * 0.6 && Math.abs(o.z - G.z) < h + r * 0.6, 'embestida');
    if ((L.ax === 'x' && G.x * G.dir > hw + 2.4) || (L.ax === 'z' && G.z * G.dir > hd + 2.4)) {
      m.emit('gore', { st: 'end', lane: G.lane, dir: G.dir, x: G.x, z: G.z, ang: 0 });
      G.st = 'idle'; G.vx = G.vz = 0;
      G.t = Math.max(1, D.every - D.warn - (2 * (L.ax === 'x' ? hw : hd) + 4.8) / D.speed);
    }
  }

  /** Suelta la cabra por un carril (también la usan los niveles). */
  lanza(k, dir) {
    const m = this.m, G = m.state.hazards.goat, D = this.def.goat, L = D.lanes[k];
    this.ultCarril = k;
    G.st = 'warn'; G.lane = k; G.dir = dir; G.t = D.warn; G.vx = G.vz = 0;
    if (L.ax === 'x') { G.x = -dir * (m.esc.hw0 + 2.2); G.z = L.at; } else { G.x = L.at; G.z = -dir * (m.esc.hd + 2.2); }
    m.emit('gore', { st: 'warn', lane: k, dir, x: G.x, z: G.z, ang: L.ax === 'x' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2) });
  }

  tocaCabra(x, z, r) {
    const G = this.m.state.hazards.goat;
    return !!G && G.st === 'run' && Math.abs(x - G.x) < this.def.goat.half + r + 0.2 && Math.abs(z - G.z) < this.def.goat.half + r;
  }

  // ── Fábrica: prensas ──
  _prensas() {
    const m = this.m, P = m.state.hazards.presses, D = this.def.press, L = this.def.presses;
    this.prensaT -= DT;
    if (this.prensaT <= D.warn && this.prensaT + DT > D.warn) {
      const n = Math.min(D.n, P.length), ids = P.map((_, k) => k);
      for (let q = 0; q < n; q++) {
        const k = ids.splice(m.rng.int(ids.length), 1)[0];
        P[k].st = 'warn'; P[k].t = D.warn;
        m.emit('press', { k, st: 'warn', x: L[k].x, z: L[k].z, t: D.warn });
      }
    }
    if (this.prensaT <= 0) this.prensaT += D.every;
    for (let k = 0; k < P.length; k++) {
      const p = P[k];
      if (p.st === 'up') continue;
      p.t = baja(p.t);
      if (p.st === 'warn' && p.t <= 0) {
        p.st = 'down'; p.t = D.down;
        m.emit('press', { k, st: 'down', x: L[k].x, z: L[k].z, t: D.down });
        const q = L[k];
        this._mata((o, r) => Math.abs(o.x - q.x) < q.w / 2 + r * 0.35 && Math.abs(o.z - q.z) < q.d / 2 + r * 0.35, 'prensa');
      } else if (p.st === 'down' && p.t <= 0) { p.st = 'up'; m.emit('press', { k, st: 'up', x: L[k].x, z: L[k].z, t: 0 }); }
    }
  }

  // ── Pisos que mueven y portales ──
  /** Mandala y bandas arrastran a lo que esté encima (jugador, gorra tirada, lata…). */
  arrastra(o, enAire) {
    if (this.apagado || enAire) return;
    const D = this.def;
    if (D.mandala) {
      const M = this.m.state.hazards.mandala, q = D.mandala, dx = o.x - q.x, dz = o.z - q.z;
      if (dx * dx + dz * dz < q.r * q.r) {
        const a = M.w * DT, c = Math.cos(a), s = Math.sin(a);
        o.x = q.x + dx * c - dz * s; o.z = q.z + dx * s + dz * c;
      }
    } else if (D.belts) {
      for (const b of D.belts) if (Math.abs(o.x - b.x) < b.w / 2 && Math.abs(o.z - b.z) < b.d / 2) { o.x += b.vx * DT; o.z += b.vz * DT; }
    }
  }

  /** Velocidad del piso en un punto (para que los bots la compensen). */
  piso(x, z, out) {
    out.x = 0; out.z = 0;
    if (this.apagado) return out;
    const D = this.def;
    if (D.mandala) {
      const q = D.mandala, dx = x - q.x, dz = z - q.z, w = this.m.state.hazards.mandala.w;
      if (dx * dx + dz * dz < q.r * q.r) { out.x = -dz * w; out.z = dx * w; }
    } else if (D.belts) for (const b of D.belts) if (Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) { out.x += b.vx; out.z += b.vz; }
    return out;
  }

  /** Portal cuya boca está tocando un círculo que va hacia adentro, o −1. */
  _boca(x, z, r, vx, vz) {
    const L = this.portales, h = this.def.portal.half;
    for (let k = 0; k < L.length; k++) {
      const p = L[k], dx = x - p.x, dz = z - p.z, n = dx * p.nx + dz * p.nz, lat = Math.abs(-dx * p.nz + dz * p.nx);
      if (n < r && n > -0.6 && lat < h && vx * p.nx + vz * p.nz < -0.2) return k;
    }
    return -1;
  }

  /** Un jugador que CAMINA hacia la boca de una cripta sale por la otra. */
  portalJugador(J, mx, mz) {
    if (!this.portales) return;
    const s = J.s, dash = s.dash > 0, vx = dash ? J.dashX : mx, vz = dash ? J.dashZ : mz;
    const k = this._boca(s.x, s.z, PR + 0.1, vx, vz);
    if (k < 0) return;
    const a = this.portales[k], b = this.portales[a.to], x0 = s.x, z0 = s.z;
    s.x = b.x + b.nx * (PR + 0.35); s.z = b.z + b.nz * (PR + 0.35);
    const giro = Math.atan2(b.nz, b.nx) - Math.atan2(-a.nz, -a.nx), c = Math.cos(giro), n = Math.sin(giro);
    const wx = s.vx, wz = s.vz;
    s.vx = wx * c - wz * n; s.vz = wx * n + wz * c;
    const dx = J.dashX, dz = J.dashZ;
    J.dashX = dx * c - dz * n; J.dashZ = dx * n + dz * c;
    s.face = angNorm(s.face + giro); s.aim = angNorm(s.aim + giro);
    J.portalCd = this.def.portal.cooldown;
    s.invuln = Math.max(s.invuln, 0.35); // nadie te caza en la boca de salida (se pierde al atacar)
    this._usa(k, a.to, { who: 'player', i: J.i, x: x0, z: z0, x2: s.x, z2: s.z });
  }

  /** Las gorras en vuelo también pasan (menos las llamadas, que vienen por arriba). */
  portalGorra(C) {
    const s = C.s;
    if (s.st !== 'out' && s.st !== 'return' && s.st !== 'deflect') return false;
    const v = Math.sqrt(s.vx * s.vx + s.vz * s.vz) || 1;
    const k = this._boca(s.x, s.z, Math.min(s.r, 0.5) + 0.1, s.vx / v, s.vz / v);
    if (k < 0) return false;
    const a = this.portales[k], b = this.portales[a.to], x0 = s.x, z0 = s.z;
    const giro = Math.atan2(b.nz, b.nx) - Math.atan2(-a.nz, -a.nx), c = Math.cos(giro), n = Math.sin(giro);
    s.x = b.x + b.nx * (s.r + 0.15); s.z = b.z + b.nz * (s.r + 0.15);
    const wx = s.vx, wz = s.vz;
    s.vx = wx * c - wz * n; s.vz = wx * n + wz * c;
    C.portal = 0.35;
    this._usa(k, a.to, { who: 'cap', i: s.owner, x: x0, z: z0, x2: s.x, z2: s.z });
    return true;
  }

  _usa(a, b, ev) {
    const P = this.m.state.hazards.portals;
    P[a] = 1; P[b] = 1;
    ev.a = a; ev.b = b;
    this.m.emit('portal', ev);
  }

  // ── Para bots y reapariciones ──
  /** >0 si el punto está (o va a estar en ~1 s) en una zona mortal. */
  riesgo(x, z, m) {
    if (this.apagado) return 0;
    const D = this.def, H = this.m.state.hazards;
    if (D.laser) return H.laser.st !== 'off' && Math.abs(z - H.laser.z) < 0.65 + m ? 1 : 0;
    if (D.goat) {
      const G = H.goat;
      if (G.st === 'idle') return 0;
      const L = D.goat.lanes[G.lane], a = L.ax === 'x' ? x : z, b = L.ax === 'x' ? z : x, g = L.ax === 'x' ? G.x : G.z;
      if (Math.abs(b - L.at) > D.goat.half + 0.35 + m) return 0;
      return (a - g) * G.dir > -1.5 ? 1 : 0; // ya pasó: deja de ser peligro
    }
    if (D.presses) {
      for (let k = 0; k < H.presses.length; k++) {
        if (H.presses[k].st !== 'warn') continue;
        const q = D.presses[k];
        if (Math.abs(x - q.x) < q.w / 2 + m && Math.abs(z - q.z) < q.d / 2 + m) return 1;
      }
    }
    return 0;
  }
}
