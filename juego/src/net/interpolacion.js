// ─────────────────────────────────────────────────────────────
// LÍNEA DE TIEMPO: convierte fotos que llegan a brincos en movimiento suave.
// Se dibuja un poquito en el pasado (colchón de 50 a 180 ms que se ajusta solo
// a qué tan disparejo es el Wi-Fi) y se interpola entre dos fotos ya recibidas.
// Si falta la siguiente, se adivina hasta 80 ms y luego se espera quieto.
// ─────────────────────────────────────────────────────────────

export const AJUSTES = {
  colchonMin: 50, colchonMax: 180, holgura: 6,
  adivina: 80,        // ms máximos de extrapolación
  salto: 30,          // m/s: más rápido que esto entre dos fotos = teletransporte
  saltoMin: 0.9,      // m
  ventana: 2500,      // ms de historia para medir el retraso
};

const TAU = Math.PI * 2;
export const mezcla = (a, b, u) => a + (b - a) * u;
export function mezclaAngulo(a, b, u) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
  return a + d * u;
}

const LINEALES = ['vx', 'vz', 'y', 'charge', 'dash', 'dashCd', 'hit', 'shove', 'stun', 'r', 't', 'actT', 'respawnT'];
const ANGULOS = ['face', 'aim'];
const nada = [];

/** Mezcla un objeto con posición. `lim` = distancia a partir de la cual es un salto. */
function mezclaCosa(o, a, b, u, lim) {
  Object.assign(o, u < 0.5 ? a : b);
  const dx = b.x - a.x, dz = b.z - a.z;
  if (dx * dx + dz * dz <= lim * lim) { o.x = a.x + dx * u; o.z = a.z + dz * u; }
  for (const k of LINEALES) if (typeof a[k] === 'number' && typeof b[k] === 'number') {
    // los contadores que se reinician no se mezclan (pasarían por valores que nunca existieron)
    o[k] = Math.abs(b[k] - a[k]) > 0.5 && k !== 'vx' && k !== 'vz' && k !== 'y' ? (u < 0.5 ? a[k] : b[k]) : mezcla(a[k], b[k], u);
  }
  for (const k of ANGULOS) if (typeof a[k] === 'number' && typeof b[k] === 'number') o[k] = mezclaAngulo(a[k], b[k], u);
  return o;
}

function mezclaLista(la, lb, u, dt, lim, clave) {
  la = la || nada; lb = lb || nada;
  const out = [];
  const pon = () => { const o = {}; out.push(o); return o; };
  for (const b of lb) {
    let a = null;
    for (const x of la) if (x[clave] === b[clave]) { a = x; break; }
    if (a) mezclaCosa(pon(), a, b, u, lim);
    else if (u >= 0.5) { // apareció entre las dos fotos
      const o = Object.assign(pon(), b);
      if (typeof b.vx === 'number') { o.x -= b.vx * (1 - u) * dt; o.z -= b.vz * (1 - u) * dt; }
    }
  }
  if (u < 0.5) for (const a of la) {
    let esta = false;
    for (const x of lb) if (x[clave] === a[clave]) { esta = true; break; }
    if (!esta) { // desapareció entre las dos fotos
      const o = Object.assign(pon(), a);
      if (typeof a.vx === 'number') { o.x += a.vx * u * dt; o.z += a.vz * u * dt; }
    }
  }
  return out;
}

const ANG_RE = /^(ang|angle|face|aim|rot|giro)$/i;
/** Peligros de la arena: mezcla los números que cambian poco y respeta los que brincan. */
function mezclaLibre(a, b, u, lim, prof = 0) {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(b - a) <= lim ? mezcla(a, b, u) : (u < 0.5 ? a : b);
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || prof > 4) return u < 0.5 ? a : b;
  if (Array.isArray(a) !== Array.isArray(b)) return u < 0.5 ? a : b;
  if (Array.isArray(a)) return a.length === b.length ? a.map((x, i) => mezclaLibre(x, b[i], u, lim, prof + 1)) : (u < 0.5 ? a : b);
  if (ArrayBuffer.isView(a)) return u < 0.5 ? a : b;
  const o = {};
  const d = u < 0.5 ? a : b;
  for (const k in d) {
    if (ANG_RE.test(k) && typeof a[k] === 'number' && typeof b[k] === 'number') o[k] = mezclaAngulo(a[k], b[k], u);
    else if (Number.isInteger(a[k]) && Number.isInteger(b[k])) o[k] = d[k];
    else o[k] = k in a && k in b ? mezclaLibre(a[k], b[k], u, lim, prof + 1) : d[k];
  }
  return o;
}

const conPos = (v) => v && typeof v.x === 'number' && typeof v.z === 'number';

/** Estado intermedio entre `a` y `b` (u de 0 a 1). No modifica ninguno de los dos. */
export function interpola(a, b, u, { dt = (b.tick - a.tick) / 60, salto = AJUSTES.salto, saltoMin = AJUSTES.saltoMin } = {}) {
  const lim = Math.max(saltoMin, salto * dt);
  const base = u < 0.5 ? a : b;
  const out = { ...base };
  out.tick = Math.floor(mezcla(a.tick, b.tick, u));
  if (a.phase === b.phase) for (const k of ['phaseT', 'playT', 'timeLeft']) {
    if (typeof a[k] === 'number' && typeof b[k] === 'number' && Math.abs(b[k] - a[k]) < 0.5) out[k] = mezcla(a[k], b[k], u);
  }
  if (a.walls && b.walls) out.walls = mezclaLibre(a.walls, b.walls, u, 1.5);
  out.players = mezclaLista(a.players, b.players, u, dt, lim, 'i');
  out.caps = mezclaLista(a.caps, b.caps, u, dt, lim, 'id');
  if (a.foes || b.foes) out.foes = mezclaLista(a.foes, b.foes, u, dt, lim, 'id');
  if (a.props || b.props) out.props = mezclaLista(a.props, b.props, u, dt, lim, 'id');
  // el que revive no se desliza desde donde cayó
  for (const p of out.players) {
    const pa = a.players.find((x) => x.i === p.i), pb = b.players.find((x) => x.i === p.i);
    if (pa && pb && pa.alive !== pb.alive && pb.alive) { p.x = base === a ? pa.x : pb.x; p.z = base === a ? pa.z : pb.z; }
  }
  if (a.boss && b.boss && a.boss.type === b.boss.type) {
    out.boss = mezclaCosa({}, a.boss, b.boss, u, lim);
    if (a.boss.parts && b.boss.parts) out.boss.parts = mezclaLibre(a.boss.parts, b.boss.parts, u, lim);
  }
  for (const k of ['gold', 'drop', 'hot']) if (a[k] && b[k]) out[k] = conPos(a[k]) && conPos(b[k]) ? mezclaCosa({}, a[k], b[k], u, lim) : { ...base[k], ...(typeof a[k].t === 'number' && Math.abs(b[k].t - a[k].t) < 0.5 ? { t: mezcla(a[k].t, b[k].t, u) } : {}) };
  // el balón: si cayó del cielo o a un hueco entre las dos fotos, no se desliza de un lugar al otro
  if (a.ball && b.ball) out.ball = (a.ball.st === 'cae' || a.ball.st === 'entra' || b.ball.st === 'entra') && a.ball.st !== b.ball.st ? { ...base.ball } : mezclaCosa({}, a.ball, b.ball, u, lim);
  if (a.hazards && b.hazards) out.hazards = mezclaLibre(a.hazards, b.hazards, u, lim);
  if (a.tele?.length || b.tele?.length) out.tele = mezclaLista(a.tele, b.tele, u, dt, lim, 'id');
  if (a.banqueta?.length || b.banqueta?.length) out.banqueta = mezclaLista(a.banqueta, b.banqueta, u, dt, lim, 'i');
  if (a.globos?.length || b.globos?.length) out.globos = mezclaLista(a.globos, b.globos, u, dt, lim, 'id');
  return out;
}

/** Adivina hacia adelante moviendo solo lo que tiene velocidad. */
export function extrapola(s, seg) {
  const out = { ...s };
  const mueve = (l) => (l ? l.map((c) => (typeof c.vx === 'number' && c.alive !== false && c.st !== 'ground' ? { ...c, x: c.x + c.vx * seg, z: c.z + c.vz * seg } : { ...c })) : l);
  out.players = mueve(s.players); out.caps = mueve(s.caps);
  if (s.foes) out.foes = mueve(s.foes);
  if (s.ball && s.ball.st !== 'gol') out.ball = mueve([s.ball])[0];
  if (s.walls) for (const p of out.players) {
    p.x = Math.min(Math.max(p.x, s.walls.x0 + 0.5), s.walls.x1 - 0.5);
    p.z = Math.min(Math.max(p.z, s.walls.z0 + 0.5), s.walls.z1 - 0.5);
  }
  return out;
}

export class LineaTiempo {
  constructor(ajustes = {}) {
    this.aj = { ...AJUSTES, ...ajustes };
    this.reinicia();
  }
  reinicia() {
    this.fotos = [];       // {tick, ms, llego, estado}
    this.muestras = [];    // {t, o} o = llegada − reloj del anfitrión
    this.base = null;      // retraso mínimo visto
    this.colchon = 90;     // ms
    this.intervalo = 33;
    this.repro = null;     // reloj de reproducción (ms del anfitrión)
    this.ultT = null;
    this.tick = -1;
    this.congelada = false;
    this.adivinado = 0;    // ms adivinados en el último cuadro
    this.cuadros = 0; this.secos = 0; this.saltos = 0;
  }

  /** Llegó una foto: `ms` es el reloj del anfitrión y `llego` el nuestro. */
  mete(tick, ms, estado, llego) {
    const u = this.fotos[this.fotos.length - 1];
    if (u) {
      if (ms < u.ms - 1000 || tick < u.tick - 120) this.reinicia(); // partida nueva u otro reloj
      else if (tick <= u.tick) return false;                        // vieja o repetida
      else if (ms - u.ms < 150) this.intervalo += (ms - u.ms - this.intervalo) * 0.1;
    }
    this.fotos.push({ tick, ms, estado });
    if (this.fotos.length > 40) this.fotos.shift();
    this.muestras.push({ t: llego, o: llego - ms });
    while (this.muestras.length > 5 && this.muestras[0].t < llego - this.aj.ventana) this.muestras.shift();
    let min = Infinity;
    for (const m of this.muestras) if (m.o < min) min = m.o;
    this.base = min;
    const tarde = this.muestras.map((m) => m.o - min).sort((x, y) => x - y);
    this.variacion = tarde[Math.min(tarde.length - 1, Math.floor(tarde.length * 0.95))];
    const meta = Math.max(this.aj.colchonMin, Math.min(this.aj.colchonMax, this.intervalo + this.variacion + this.aj.holgura));
    // crece rápido, encoge despacio
    this.colchon += (meta - this.colchon) * (meta > this.colchon ? 0.35 : 0.02);
    return true;
  }

  /** Avanza el reloj de reproducción hasta el momento local `t` (ms). */
  _reloj(t) {
    const meta = t - this.base - this.colchon;
    if (this.repro === null || Math.abs(meta - this.repro) > 300) { this.repro = meta; this.saltos++; }
    else {
      const dt = Math.max(0, t - this.ultT);
      const err = meta - (this.repro + dt);
      // corrige hasta ±6 % de velocidad: no se nota
      this.repro += dt + Math.max(-0.06 * dt, Math.min(0.06 * dt, err * 0.1));
    }
    this.ultT = t;
    return this.repro;
  }

  /** Estado para dibujar en el momento local `t`. null si aún no hay fotos. */
  en(t) {
    const f = this.fotos;
    if (!f.length) return null;
    const T = this._reloj(t);
    this.cuadros++; this.adivinado = 0;
    const ult = f[f.length - 1];
    if (T >= ult.ms) {
      const falta = T - ult.ms;
      this.tick = ult.tick;
      if (falta > 1 && !this.congelada) this.secos++;
      while (f.length > 1) f.shift();
      const dt = this.congelada ? 0 : Math.min(falta, this.aj.adivina);
      if (dt <= 0.5) return ult.estado;
      this.adivinado = dt;
      return extrapola(ult.estado, dt / 1000);
    }
    while (f.length > 2 && f[1].ms <= T) f.shift();
    const a = f[0], b = f[1];
    if (!b || T <= a.ms) { this.tick = Math.max(this.tick, a.tick); return a.estado; }
    const u = Math.max(0, Math.min(1, (T - a.ms) / Math.max(1e-3, b.ms - a.ms)));
    this.tick = Math.max(this.tick, mezcla(a.tick, b.tick, u));
    return interpola(a.estado, b.estado, u, this.aj);
  }
  get ultima() { return this.fotos.length ? this.fotos[this.fotos.length - 1] : null; }
}
