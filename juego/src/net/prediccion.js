// ─────────────────────────────────────────────────────────────
// PREDICCIÓN DE TU MUÑECO en pantalla propia: se mueve al instante, sin esperar al Wi-Fi.
// Usa los mismos números y la misma geometría que la simulación. Cuando llega la foto del
// anfitrión se corrige: se parte de la posición oficial, se repiten las entradas que el
// anfitrión aún no había visto y la diferencia se disuelve en ~100 ms (no se ve el jalón).
// Predice movimiento, dash, puntería y cómo sale tu tiro (adelanto.js). Los golpes y KOs siempre los decide el anfitrión.
// ─────────────────────────────────────────────────────────────
import { TUNING } from '../sim/datos.js';
import { ARENAS, Escenario } from '../sim/arenas.js';
import { defDe } from '../sim/cascarita.js';
import { NEUTRO, modsDe } from '../sim/cartas.js';
import { Adelanto } from './adelanto.js';
import { baja } from '../sim/mate.js'; // la misma de la simulación: con otra cuenta el dash duraba un cuadro de más y al soltar se veía un jalón

const P = TUNING.player, DT = 1 / 60;
const SUAVE = 0.13;   // s: constante de tiempo con la que se disuelve el error (más corto se ve como tirón con Wi-Fi disparejo)
const SALTO = 2.2;    // m: más que esto no se disuelve, se coloca

export class Prediccion {
  constructor(cfg, i) {
    this.i = i;
    this.esc = new Escenario(defDe(cfg.mode, cfg.arena, cfg.slots) || ARENAS.callejon);
    this.e = null;            // estado predicho
    this.pend = [];           // entradas que el anfitrión no ha confirmado
    this.activo = false;
    this.K = NEUTRO;          // lo que cambia la carta loca de esta ronda
    this.ex = 0; this.ez = 0; // error que se está disolviendo
    this.vx = null; this.vz = null; // última posición enseñada
    this.t = 0; this.tIn = 0;
    this.ultDash = false;
    this.peligro = null;
    this.errores = []; this.colocadas = 0; this.fotos = 0;
    this.adelanto = new Adelanto(i, this.esc); this.estado = null; this.aimT = 0; // aimT: la puntería aguanta tantito al soltar, igual que en la simulación
  }

  /** Un tick local (lo llama sendInput). `t` = momento que le toca a ese tick, no cuándo se dibujó. */
  entrada(seq, input, t = performance.now()) {
    this.pend.push({ seq, input });
    if (this.pend.length > 90) this.pend.shift();
    this.tIn = t;
    this.ultima = input;
    if (!this.activo) return;
    const e = this.e, dash = e.dash, tiene = e.hasCap, carga = e.charge;
    this._paso(e, input);
    if (tiene && !e.hasCap) this.adelanto.tira(t, seq, e, carga, e.aimT > 0, this.estado, this.K);
    if (e.dash > dash) this.adelanto.dash(t, e);
  }

  _paso(s, I) {
    const K = this.K;
    let mx = I.mx, mz = I.mz, ml = Math.sqrt(mx * mx + mz * mz);
    if (ml > 1) { mx /= ml; mz /= ml; ml = 1; }
    if (ml < 0.08) mx = mz = ml = 0;
    const apunta = I.ax * I.ax + I.az * I.az > 0.04;
    if (apunta) { s.aim = Math.atan2(I.az, I.ax); s.aimT = P.aimKeep; } else { s.aimT = baja(s.aimT); if (s.aimT <= 0 && ml > 0.2) s.aim = Math.atan2(mz, mx); }
    s.dashCd = baja(s.dashCd); s.slow = baja(s.slow); s.slip = baja(s.slip); s.hit = baja(s.hit);
    if ((s.aimT > 0 || ml > 0.2) && s.hit <= 0) s.face = s.aim;
    if (I.dash && !s.pDash) s.buf = P.buffer;
    s.pDash = I.dash;
    if (s.juega && s.buf > 0 && s.dashCd <= 0) {
      s.buf = 0; s.dash = P.dashTime * K.dashT; s.dashCd = P.dashCd * K.dashCd + P.dashTime * (K.dashT - 1);
      if (ml > 0.2) { s.dx = mx / ml; s.dz = mz / ml; } else { s.dx = Math.cos(s.face); s.dz = Math.sin(s.face); }
    }
    s.buf = baja(s.buf);
    // carga: se ve al instante aunque el tiro lo decida el anfitrión
    if (I.fire && s.hasCap && s.juega && !s.gold && (s.charging || !s.pFire)) { s.charging = true; s.charge = Math.min(1, s.charge + DT / (TUNING.cap.chargeTime * K.carga)); }
    else if (!I.fire) { if (s.charging && s.hasCap && s.juega && !s.gold && !K.doble) s.hasCap = false; s.charging = false; s.charge = 0; }
    if (I.hit && !s.pHit && s.charging) { s.charging = false; s.charge = 0; } // el golpe cancela la carga
    s.pFire = I.fire; s.pHit = I.hit;

    if (s.dash > 0) {
      s.vx = s.dx * P.dashSpeed * K.dashV; s.vz = s.dz * P.dashSpeed * K.dashV; s.dash = baja(s.dash); s.resbala = 0.12;
    } else {
      let sp = P.speed * K.vel;
      if (s.charging) sp *= P.chargeMove;
      if (s.slow > 0) sp *= P.slowMult;
      if (s.gold) sp *= P.goldSpeed;
      let r = ml > 0 ? P.accel * K.acel : P.brake * K.freno;
      if (s.resbala > 0) { s.resbala = baja(s.resbala); r = Math.min(r, P.dashSlide); }
      if (s.slip > 0) { r = ml > 0 ? P.slipAccel : P.slipAccel * 0.25; sp = P.slipSpeed; }
      const k = 1 - Math.exp(-r * DT);
      s.vx += (mx * sp - s.vx) * k; s.vz += (mz * sp - s.vz) * k;
      if (ml === 0 && s.slip <= 0 && s.vx * s.vx + s.vz * s.vz < 0.0025) s.vx = s.vz = 0;
    }
    const ax = s.x, az = s.z;
    s.x += s.vx * DT; s.z += s.vz * DT;
    if (this.arrastre && s.dash <= 0) this.arrastre(s);
    if (this.esc.resolve(s, P.radius, !s.juega) && s.dash <= 0) {
      const rx = (s.x - ax) / DT, rz = (s.z - az) / DT;
      if (Math.abs(rx) < Math.abs(s.vx)) s.vx = rx;
      if (Math.abs(rz) < Math.abs(s.vz)) s.vz = rz;
    }
  }

  /** Llegó la palabra del anfitrión: `p` es tu jugador y `ack` la última entrada tuya que usó. */
  foto(p, ack, estado) {
    this.fotos++;
    // entradas ya usadas: fuera (se recuerda la última para saber si el dash venía apretado)
    while (this.pend.length && ((this.pend[0].seq - ack - 1) & 0xffff) >= 0x7fff) { const q = this.ultAck = this.pend.shift().input; this.aimT = q.ax * q.ax + q.az * q.az > 0.04 ? P.aimKeep : baja(this.aimT); }
    this.adelanto.foto(p, ack, estado);
    const movible = p.alive && !p.benched && !(p.push > 0) && !(p.stun > 0) && estado.phase === 'play'; // al final de la ronda el anfitrión va en cámara lenta: adelantarse ahí se ve como tirón
    if (!movible) { this.activo = false; return; }
    this.K = modsDe(estado); this.estado = estado;
    const w = estado.walls;
    if (w) this.esc.setInset(Math.max(0, this.esc.hw0 - w.x1));
    this.esc.tags = (estado.tags || []).map((t) => ({ s: t, ux: Math.cos(t.ang), uz: Math.sin(t.ang), hl: t.len / 2, ht: TUNING.power.tagThick / 2 }));
    this.arrastre = arrastreDe(this.esc.def, estado.hazards, estado.phase);
    const v = this.e, ant = this.activo && v ? { x: v.x, z: v.z } : null;
    const q = this.ultAck || {};
    const n = {
      x: p.x, z: p.z, vx: p.vx, vz: p.vz, face: p.face, aim: p.aim, dash: p.dash || 0, dashCd: p.dashCd || 0, slow: p.slow || 0, slip: p.slip || 0, hit: p.hit || 0,
      hasCap: p.hasCap, gold: p.gold, charging: p.charging, charge: p.charge || 0, juega: estado.phase === 'play',
      pDash: !!q.dash, pFire: !!q.fire, pHit: !!q.hit, aimT: this.aimT, buf: 0, dx: 0, dz: 0, resbala: 0,
    };
    if (n.dash > 0) { const l = Math.hypot(p.vx, p.vz) || 1; n.dx = p.vx / l; n.dz = p.vz / l; }
    else if (n.dashCd > 0) n.resbala = Math.max(0, Math.min(0.12, n.dashCd - (P.dashCd * this.K.dashCd - P.dashTime * this.K.dashT - 0.12)));
    this.e = n; this.activo = true;
    // el juego se congela unos ticks al noquear: esas entradas no mueven a nadie
    let quieto = estado.freeze || 0;
    for (const x of this.pend) { if (quieto > 0) { quieto--; n.pDash = x.input.dash; continue; } this._paso(n, x.input); }
    if (ant) {
      const dx = ant.x - n.x, dz = ant.z - n.z, d = Math.sqrt(dx * dx + dz * dz);
      this.errores.push(d); if (this.errores.length > 600) this.errores.shift();
      if (d > SALTO) { this.ex = this.ez = 0; this.colocadas++; } else { this.ex += dx; this.ez += dz; }
    } else if (this.vx !== null) { // se retoma el control: funde desde lo que se estaba viendo
      const dx = this.vx - n.x, dz = this.vz - n.z;
      if (dx * dx + dz * dz < SALTO * SALTO) { this.ex = dx; this.ez = dz; } else { this.ex = this.ez = 0; }
    }
  }

  /** Lo que se dibuja en el momento `t`. `s` = tu jugador interpolado. null = usa lo interpolado. */
  en(t, s, pausada = false) {
    const dt = Math.min(0.1, Math.max(0, (t - this.t) / 1000)); this.t = t;
    const k = Math.exp(-dt / SUAVE);
    this.ex *= k; this.ez *= k;
    if (!s.alive || s.benched) { this.vx = null; this.ex = this.ez = 0; return null; }
    if (!this.activo || !this.e) {
      // empujado o aturdido: manda el anfitrión, con transición suave
      if (this.vx !== null) {
        const dx = this.vx - s.x, dz = this.vz - s.z;
        if (this.manda !== 'red') { if (dx * dx + dz * dz < SALTO * SALTO) { this.ex = dx; this.ez = dz; } else this.ex = this.ez = 0; }
      }
      this.manda = 'red';
      this.vx = s.x + this.ex; this.vz = s.z + this.ez;
      return { x: this.vx, z: this.vz };
    }
    this.manda = 'yo';
    const e = this.e, ad = pausada ? 0 : Math.min(20, Math.max(-20, t - this.tIn)) / 1000;
    this.vx = e.x + e.vx * ad + this.ex; this.vz = e.z + e.vz * ad + this.ez;
    return { x: this.vx, z: this.vz, vx: e.vx, vz: e.vz, face: s.hit > 0 ? s.face : e.face, aim: e.aim, dash: Math.max(e.dash, 0), dashCd: e.dashCd, charging: e.charging, charge: e.charge };
  }

  medidas() {
    const l = [...this.errores].sort((a, b) => a - b), q = (x) => (l.length ? +l[Math.min(l.length - 1, Math.floor(l.length * x))].toFixed(3) : 0);
    return { fotos: this.fotos, mediana: q(0.5), p95: q(0.95), max: q(1), colocadas: this.colocadas, pendientes: this.pend.length };
  }
}

/** Pisos que se mueven (bandas y mandala): la misma cuenta que hace la simulación. */
function arrastreDe(def, h, fase) {
  if (fase !== 'play' || !def.hazards) return null;
  const { belts, mandala } = def.hazards;
  if (belts) return (s) => { for (const b of belts) if (Math.abs(s.x - b.x) < b.w / 2 && Math.abs(s.z - b.z) < b.d / 2) { s.x += b.vx * DT; s.z += b.vz * DT; } };
  if (mandala) {
    const w = typeof h?.mandala?.w === 'number' ? h.mandala.w : typeof h?.w === 'number' ? h.w : null;
    if (w === null) return null;
    return (s) => {
      const dx = s.x - mandala.x, dz = s.z - mandala.z;
      if (dx * dx + dz * dz > mandala.r * mandala.r) return;
      const a = w * DT, c = Math.cos(a), q = Math.sin(a);
      s.x = mandala.x + dx * c - dz * q; s.z = mandala.z + dx * q + dz * c;
    };
  }
  return null;
}
