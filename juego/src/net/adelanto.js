// ─────────────────────────────────────────────────────────────
// TU TIRO, SIN ESPERAR AL WI-FI. Al soltar el botón la gorra sale en tu pantalla en ese instante,
// con su sonido y su gesto. La de verdad la decide la compu anfitriona y llega un poco después:
// mientras, la adelantada vuela a media velocidad para que la alcance y las dos se vuelven una,
// sin brincar ni echarse para atrás. A quién le pega lo decide siempre el anfitrión.
// ─────────────────────────────────────────────────────────────
import { TUNING } from '../sim/datos.js';
import { angDelta, clamp, lerp } from '../sim/mate.js';

const CT = TUNING.cap, DT = 1 / 60;
const PASO = 0.5;       // qué tan rápido vuela la adelantada mientras llega la de verdad
const PACIENCIA = 1200; // ms sin confirmación: no hubo tiro
const VENCE = 1500;     // ms en los que un aviso adelantado tapa al del anfitrión

export class Adelanto {
  constructor(i, esc) { this.i = i; this.esc = esc; this.g = null; this.avisos = []; this.debe = []; this.prendido = false; this.datos = { tiros: 0, negados: 0 }; }

  avisa(t, ev) { this.avisos.push(ev); this.debe.push([t, ev]); }
  saca() { return this.avisos.length ? this.avisos.splice(0) : this.avisos; }

  /** ¿Este aviso del anfitrión ya se enseñó aquí? */
  yaSeVio(ev, t) {
    if (ev.e === 'ko' && ev.v === this.i) this.prendido = false;
    if (ev.i !== this.i) return false;
    if (ev.e === 'burlaFin' && ev.premio) this.prendido = true; else if (ev.e === 'throw') this.prendido = false;
    this.debe = this.debe.filter((d) => t - d[0] < VENCE);
    const k = this.debe.findIndex((d) => d[1].e === ev.e); if (k < 0) return false;
    const [[, mio]] = this.debe.splice(k, 1);
    return !ev.prendido || !!mio.prendido; // si iba prendida y aquí no se sabía, que se vea
  }

  dash(t, s) { this.avisa(t, { e: 'dash', i: this.i, x: s.x, z: s.z, ang: Math.atan2(s.dz, s.dx) }); }

  /** Se soltó el botón. `s` = tu muñeco predicho, `apunta` = traía puntería a mano, `estado` = última foto. */
  tira(t, seq, s, carga, apunta, estado, K) {
    if (K.doble) return; // «Dos por uno» lleva otra cuenta: que la cuente el anfitrión
    const prendido = this.prendido; carga = prendido ? 1 : Math.max(CT.tapCharge, carga);
    const pw = s.power, v0 = lerp(CT.speedMin, CT.speedMax, carga) * K.gv * (pw === 'sticker' ? TUNING.power.stickerSpeed : 1), ang = apunta ? s.aim : this._ayuda(s, estado, v0);
    const c = Math.cos(ang), z = Math.sin(ang), off = TUNING.player.radius + CT.radius * 0.6;
    this.g = { seq, t, ult: t, tick: -1, desde: 0, vuela: 0, resto: 0, ang, v0, x: s.x + c * off, z: s.z + z * off, dx: c, dz: z, out: K.rebote || lerp(CT.outMin, CT.outMax, carga) * K.ga, fija: K.rebote ? 0.8 : 0, r: CT.radius * (pw === 'sticker' ? TUNING.power.stickerScale : 1) * K.gr, power: pw };
    this.prendido = false; this.datos.tiros++;
    this.avisa(t, { e: 'throw', i: this.i, x: s.x, z: s.z, ang, charge: carga, power: pw, ...(prendido ? { prendido } : {}) });
  }

  /** La misma ayuda de puntería que da la simulación a quien solo se mueve. */
  _ayuda(s, S, v0) {
    let best = null, bs = 1e9; const yo = S.players.find((p) => p.i === this.i);
    const mira = (o, extra) => {
      const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz) - extra, a = Math.abs(angDelta(s.aim, Math.atan2(dz, dx))), q = a * 6 + d * 0.15;
      if (d <= CT.assistRange && a <= CT.assistMax && q < bs && this.esc.los(s.x, s.z, o.x, o.z)) { bs = q; best = o; }
    };
    for (const o of S.players) if (o.alive && o.i !== this.i && o.team !== yo?.team) mira(o, 0);
    for (const o of S.foes || []) if (o.alive) mira(o, 0);
    if (S.ball && S.ball.st !== 'cae' && S.ball.st !== 'entra') mira(S.ball, S.ball.r);
    if (S.boss && S.boss.hp > 0) { mira(S.boss, S.boss.r); for (const p of S.boss.parts || []) if (p.alive) mira(p, 0); }
    for (const o of S.props || []) if (o.hp > 0 && /^(blanco|muneco|lanzador)$/.test(o.type)) mira(o, 0);
    if (!best) return s.aim;
    const l = Math.hypot(best.x - s.x, best.z - s.z) / v0 * 0.5, e = angDelta(s.aim, Math.atan2(best.z + (best.vz || 0) * l - s.z, best.x + (best.vx || 0) * l - s.x)), a = Math.abs(e);
    return s.aim + e * (a <= CT.assistFull ? 1 : clamp((CT.assistMax - a) / (CT.assistMax - CT.assistFull), 0, 1));
  }

  /** Llegó una foto: si el anfitrión ya usó el botón que soltaste, ahí está (o no) el tiro. */
  foto(p, ack, estado) {
    const g = this.g; if (!g || g.tick >= 0 || ((ack - g.seq) & 0xffff) >= 0x7fff) return;
    if (p.hasCap && !estado.caps.some((c) => c.owner === this.i && !c.ghost)) { this.g = null; this.datos.negados++; } else g.tick = estado.tick;
  }

  /** La gorra que se dibuja en `t`, o null si manda la del anfitrión. `s` = estado interpolado. */
  gorra(t, s, pausada) {
    const g = this.g; if (!g) return null;
    const yo = s.players.find((p) => p.i === this.i), dt = pausada ? 0 : Math.min(100, Math.max(0, t - g.ult)) / 1000; g.ult = t;
    if (!yo || !yo.alive || (g.tick < 0 && (yo.stun > 0 || t - g.t > PACIENCIA))) { this.g = null; return null; }
    let real = null;
    if (g.tick >= 0 && s.tick >= g.tick) {
      real = s.caps.find((c) => c.owner === this.i && !c.ghost); if (!real) { this.g = null; return null; }
      g.desde += real.st === 'out' ? dt : dt * 2.5; // si ya viene de regreso, que la alcance antes
    }
    for (g.resto += dt * PASO; g.resto >= DT; g.resto -= DT) this._vuela(g);
    const va = g.vuela + g.resto; if (real && !g.lleva) g.lleva = Math.max(0.001, va - g.desde); // lo que le sacaba de ventaja
    const u = real ? clamp(1 - (va - g.desde) / g.lleva, 0, 1) : 0, w = u * u; if (w >= 1) { // al cuadrado: con una mezcla pareja la gorra se frenaba y se echaba para atrás
      this.g = null; return null; }
    const sp = this._rapidez(g), x = g.x + g.dx * sp * g.resto, z = g.z + g.dz * sp * g.resto;
    const m = { id: this.i + 1, owner: this.i, y: CT.y, st: 'out', ghost: false, r: g.r, power: g.power, by: -1, bounced: false, ...real, vx: g.dx * sp, vz: g.dz * sp };
    m.x = real ? lerp(x, real.x, w) : x; m.z = real ? lerp(z, real.z, w) : z; return m;
  }

  _rapidez(g) { return g.v0 * (0.3 + 0.7 * (g.fija || clamp(1 - g.vuela / g.out, 0, 1))); }

  _vuela(g) {
    g.vuela += DT; if (g.vuela > g.out) { g.vuela = g.out; return; }
    const sp = this._rapidez(g), fx = g.x, fz = g.z; g.x += g.dx * sp * DT; g.z += g.dz * sp * DT;
    if (!this.esc.capHit(g.x, g.z, g.r, this.i, fx, fz)) return;
    const e = this.esc, d = g.dx * e.nx + g.dz * e.nz; g.x = e.px; g.z = e.pz; if (d < 0) { g.dx -= 2 * d * e.nx; g.dz -= 2 * d * e.nz; }
  }
}
