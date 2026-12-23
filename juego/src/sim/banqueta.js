// ─────────────────────────────────────────────────────────────
// LA BANQUETA: a quien eliminan no se queda viendo. Se para en la orilla de la arena, camina por
// el perímetro y avienta globos de pintura con su mismo botón de lanzar.
//
//   state.banqueta[] = {i, x, z, face, cd, charge}   dónde está cada quien (fuera de los muros)
//   state.globos[]   = {id, by, x, z, x0, z0, t, dur} va de (x0,z0) a caer en (x,z) cuando t = dur
//
// Un globo empuja tantito, mancha y alenta un instante. No elimina, no avienta a nadie a un hueco
// y no da puntos: estorba y da risa, pero la ronda la siguen decidiendo quienes están adentro.
// ─────────────────────────────────────────────────────────────
import { DT, clamp, hyp, dist2, angDelta, baja } from './mate.js';
import { Rng, mezcla } from './rng.js';
import { TUNING } from './datos.js';

export const BANQUETA = {
  minimo: 3,            // jugadores en la partida
  aparece: 1.2,         // s después de que te sacan
  fuera: 0.6,           // m: qué tan afuera del muro se camina
  vel: 7.5,             // m/s por la orilla
  cd: 2.5,              // s entre globos (con más de 3 en la orilla se reparten: ver `espera`)
  carga: 0.95,          // s para llegar a la distancia máxima
  toque: 0.16,          // s: soltar antes de esto = al bulto (cae donde está quien señalas)
  lejosMin: 2.6, lejosMax: 13,
  aire: [0.72, 0.05],   // s de vuelo: fijos + por metro
  r: 1.3,               // radio de la salpicada
  empuje: 0.75,         // m
  lento: 0.75,          // s caminando lento
  inmune: 1.8,          // s sin que otro globo te haga nada
  bot: { error: 1.5, duda: [0.5, 2.4] }, // m de mala puntería · s que se tarda después de poder
};
const B = BANQUETA;

/** Cuánto espera cada quien: con muchos en la orilla no llueve más pintura, se turnan. */
export const espera = (n) => B.cd * Math.max(1, n / 3);

/** Punto de la orilla más cercano a (x,z). A, D = medio ancho y medio fondo del recorrido. */
function alBorde(x, z, A, D) {
  x = clamp(x, -A, A); z = clamp(z, -D, D);
  if (A - Math.abs(x) < D - Math.abs(z)) return [x < 0 ? -A : A, z];
  return [x, z < 0 ? -D : D];
}

/**
 * Dónde caería el globo si lo soltara ahorita. Es pura: la usan la simulación y la mira en pantalla.
 * Sin carga (o toque rápido) busca a la persona viva más cercana a donde apuntas; con carga manda la distancia.
 */
export function dondeCae(S, b, rapido = b.charge * B.carga < B.toque) {
  const W = S.walls, eq = S.players[b.i].team, c = Math.cos(b.face), n = Math.sin(b.face);
  let d = B.lejosMin + (B.lejosMax - B.lejosMin) * Math.min(1, b.charge), ang = b.face;
  if (rapido) {
    let bs = 1e9; d = 5.5;
    for (const p of S.players) {
      if (!p.alive || p.team === eq) continue;
      const dx = p.x - b.x, dz = p.z - b.z, l = hyp(dx, dz), a = Math.abs(angDelta(b.face, Math.atan2(dz, dx)));
      const sc = a * 7 + l * 0.25;
      if (a < 1.25 && sc < bs) { bs = sc; d = l; ang = Math.atan2(dz, dx); }
    }
    return [clamp(b.x + Math.cos(ang) * d, W.x0 + 0.4, W.x1 - 0.4), clamp(b.z + Math.sin(ang) * d, W.z0 + 0.4, W.z1 - 0.4)];
  }
  // cargado: sale justo a donde apuntas y no se pasa de la pared de enfrente
  const tope = (o, v, a, z) => (v > 1e-4 ? (z - 0.4 - o) / v : v < -1e-4 ? (a + 0.4 - o) / v : 1e9);
  d = Math.min(d, Math.max(1.2, Math.min(tope(b.x, c, W.x0, W.x1), tope(b.z, n, W.z0, W.z1))));
  return [clamp(b.x + c * d, W.x0 + 0.4, W.x1 - 0.4), clamp(b.z + n * d, W.z0 + 0.4, W.z1 - 0.4)];
}

export class Banqueta {
  constructor(m) {
    this.m = m; this.id = 1;
    this.on = !!m.rules.banqueta && m.modo.rounds && !m.modo.coop && m.modo.id !== 'reta' && m.n >= B.minimo;
    this.P = m.state.players.map((_, i) => ({ pf: true, ang: 0, inm: 0, rng: new Rng(mezcla(m.cfg.seed >>> 0 || 1, 501 + i * 13)), t: 0, ux: 0, uz: 0, tiro: 0 }));
  }

  reset() {
    const S = this.m.state;
    S.banqueta.length = 0; S.globos.length = 0;
    for (const p of this.P) { p.inm = 0; p.pf = true; }
  }

  tick() {
    if (!this.on) return;
    const m = this.m, S = m.state, play = S.phase === 'play';
    if (play) for (const J of m.J) if (!J.s.alive && J.deadT >= B.aparece && !S.banqueta.some((b) => b.i === J.i)) this._entra(J);
    for (const p of this.P) p.inm = baja(p.inm);
    for (const b of S.banqueta) this._mueve(b, play);
    for (let k = S.globos.length - 1; k >= 0; k--) {
      const g = S.globos[k];
      g.t += DT;
      if (g.t + 1e-6 < g.dur) continue;
      S.globos.splice(k, 1);
      this._cae(g, play);
    }
  }

  _entra(J) {
    const S = this.m.state, W = S.walls, [x, z] = alBorde(J.s.x, J.s.z, W.x1 + B.fuera, W.z1 + B.fuera), p = this.P[J.i];
    S.banqueta.push({ i: J.i, x, z, face: Math.atan2(-z, -x), cd: 0.5, charge: 0 });
    p.pf = true; p.ang = 0; p.t = 0; p.tiro = p.rng.range(0.6, 1.8);
    this.m.emit('banqueta', { i: J.i, x, z });
  }

  _mueve(b, play) {
    const m = this.m, S = m.state, J = m.J[b.i], W = S.walls, A = W.x1 + B.fuera, D = W.z1 + B.fuera, p = this.P[b.i];
    const I = J.brain ? this._piensa(b, J, play) : J.in;
    b.cd = baja(b.cd);
    // caminar: la palanca se proyecta sobre la orilla; en la esquina da la vuelta solo
    let mx = I.mx, mz = I.mz; const l = hyp(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    if (l > 0.15) {
      const paso = B.vel * DT, enX = D - Math.abs(b.z) < 1e-3, enZ = A - Math.abs(b.x) < 1e-3;
      if (enX && (Math.abs(mx) >= Math.abs(mz) || !enZ)) b.x = clamp(b.x + mx * paso, -A, A);
      else if (enZ) b.z = clamp(b.z + mz * paso, -D, D);
    }
    [b.x, b.z] = alBorde(b.x, b.z, A, D); // los muros se cierran en la muerte súbita: la orilla los sigue
    // apuntar: a donde digas; si no dices, a la persona más cercana hacia adentro
    if (I.ax * I.ax + I.az * I.az > 0.04) { b.face = Math.atan2(I.az, I.ax); p.ang = 0.4; } else if (p.ang > 0 && !I.fire) p.ang = baja(p.ang);
    else if (p.ang <= 0) this._auto(b);
    if (!play) { b.charge = 0; p.pf = true; return; }
    if (I.fire && !p.pf && b.cd <= 0) b.charge = Math.min(1, b.charge + DT / B.carga);
    if (!I.fire) { if (b.charge > 0) this._avienta(b); p.pf = false; }
  }

  _auto(b) {
    const S = this.m.state, eq = S.players[b.i].team;
    let best = null, bd = 1e9;
    for (const p of S.players) if (p.alive && p.team !== eq) { const d = dist2(p.x, p.z, b.x, b.z); if (d < bd) { bd = d; best = p; } }
    const a = best ? Math.atan2(best.z - b.z, best.x - b.x) : Math.atan2(-b.z, -b.x);
    b.face += clamp(angDelta(b.face, a), -9 * DT, 9 * DT);
  }

  _avienta(b, cae = dondeCae(this.m.state, b)) {
    const S = this.m.state, [x, z] = cae, d = hyp(x - b.x, z - b.z), dur = B.aire[0] + B.aire[1] * d, id = this.id++ % 60000;
    b.charge = 0; b.cd = espera(S.banqueta.length);
    S.globos.push({ id, by: b.i, x, z, x0: b.x, z0: b.z, t: 0, dur });
    this.m.emit('globo', { i: b.i, id, x: b.x, z: b.z, tx: x, tz: z, dur });
  }

  _cae(g, play) {
    const m = this.m, S = m.state, a = [];
    if (play) for (const V of m.J) {
      const v = V.s, p = this.P[V.i];
      if (!v.alive || v.dash > 0 || !m.rival(g.by, V.i)) continue;
      const dx = v.x - g.x, dz = v.z - g.z, d = hyp(dx, dz);
      if (d > B.r + 0.3) continue;
      a.push(V.i);
      if (p.inm > 0) continue; // ya trae pintura: solo se mancha
      p.inm = B.inmune;
      v.slow = Math.max(v.slow, B.lento);
      const ux = d > 0.05 ? dx / d : Math.cos(v.face), uz = d > 0.05 ? dz / d : Math.sin(v.face);
      // jamás hacia un hueco: ahí solo salpica
      let libre = v.push <= 0;
      for (let k = 1; k <= 3 && libre; k++) if (m.esc.distVacio(v.x + ux * B.empuje * k / 2, v.z + uz * B.empuje * k / 2) < 0.6) libre = false;
      if (libre) this._empuja(V, ux, uz);
    }
    m.emit('globoCae', { i: g.by, id: g.id, x: g.x, z: g.z, r: B.r, a });
  }

  /** Empujoncito: mueve, pero no quita la carga ni el control, y no cuenta para nadie. */
  _empuja(V, ux, uz) { const v = B.empuje * TUNING.player.accel * this.m.K.acel; V.s.vx += ux * v; V.s.vz += uz * v; }

  // ── Bots en la orilla ────────────────────────────────────
  /** Pasean, escogen a alguien al azar y avientan con mala puntería y sin prisa. */
  _piensa(b, J, play) {
    const m = this.m, S = m.state, p = this.P[b.i], o = SAL;
    o.mx = o.mz = o.ax = o.az = 0; o.fire = false;
    if (!play) return o;
    p.t -= DT;
    if (p.t <= 0) { p.t = p.rng.range(0.7, 2.2); const a = p.rng.next() * 6.283, k = p.rng.chance(0.3) ? 0 : 0.75; p.ux = Math.cos(a) * k; p.uz = Math.sin(a) * k; }
    o.mx = p.ux; o.mz = p.uz;
    if (b.cd > 0) return o;
    p.tiro -= DT;
    if (p.tiro > 0) return o;
    p.tiro = p.rng.range(...B.bot.duda);
    const l = S.players.filter((q) => q.alive && m.rival(b.i, q.i));
    if (!l.length) return o;
    const q = p.rng.pick(l), W = S.walls, e = B.bot.error;
    this._avienta(b, [clamp(q.x + q.vx * 0.5 + p.rng.bell() * e, W.x0 + 0.4, W.x1 - 0.4), clamp(q.z + q.vz * 0.5 + p.rng.bell() * e, W.z0 + 0.4, W.z1 - 0.4)]);
    return o;
  }
}
const SAL = { mx: 0, mz: 0, ax: 0, az: 0, fire: false, dash: false, hit: false, call: false };
