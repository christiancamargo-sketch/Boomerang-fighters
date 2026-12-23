// ─────────────────────────────────────────────────────────────
// CASCARITA: futbol callejero. Dos equipos, un balón gigante y gorras que lo patean.
// Aquí viven la cancha de cada arena (porterías, saque y muebles recorridos), la física del
// balón, los goles, el reloj y el gol de oro. Lo que planean los bots está en cascarita_bots.js.
//
// state.ball = { x, z, y, r, vx, vz, by, st, t, gol, oro }
//   st: 'saque' quieto en el centro · 'juego' · 'cae' se fue por un hueco · 'entra' viene cayendo del cielo · 'gol' en la red
//   by: quien lo tocó al último (−1 nadie) · gol: equipo que acaba de anotar (−1 ninguno) · oro: gol de oro
// El equipo 0 cuida la portería izquierda (x < 0) y el 1 la derecha, siempre.
// ─────────────────────────────────────────────────────────────
import { DT, TAU, clamp, hyp, dist, dist2, angDelta, baja } from './mate.js';
import { TUNING } from './datos.js';
import { ARENAS, camposDe } from './arenas.js';

const PT = TUNING.player, CT = TUNING.cap;

/** Números del modo. Metros, segundos y m/s. */
export const FUT = {
  time: 120, oroMax: 45, celebra: 3.2, congela: 9,       // congela: ticks al entrar el gol
  esquina: 3.6, r: 0.8, boca: 5, fondo: 1.6, poste: 0.36,              // balón y portería (media boca = 2.5)
  vmax: 21, fuerte: 14.5,                                // desde «fuerte» es cañonazo
  roce: 0.55, freno: 1.1, grav: 22, bote: 0.5,
  rebote: { muro: 0.8, mueble: 0.72, poste: 0.86, red: 0.12, tag: 0.75 },
  cuerpo: 0, dash: 13.5, zaz: 13, empujon: 9.5,       // patadas sin gorra
  gorra0: 2, gorra1: 17.5, gorraExp: 1.7, sticker: 1.2,   // velocidad = gorra0 + gorra1·(v/22)^exp
  jala: 0.17, jalaVel: 0.62,                             // la gorra de regreso arrastra el balón
  iman: 0.45, imanK: 0.5,                                // ayudita hacia la portería contraria
  balonazo: 12.5, balonazoD: 1.7, balonazoStun: 0.35,
  salta: 4.5, hoyo: 0.34,                               // más rápido que esto brinca los huecos
  cae: 0.9, entra: 0.85, alto: 8,
  pendiente: 5, holgura: 1.5, bordo: 1.3,                // la orilla (y el bordo de los huecos) «escupe» tantito el balón lento
  brinco: 5, atorado: 9.5, zona: 1.4,
};

// ── Canchas ──────────────────────────────────────────────────
const C = (x, z, w, d, h, kind) => ({ x, z, w, d, h, kind });
/**
 * Qué se recorre en cada arena para que quepa la cancha. mueve: { 'clase@signo de x': [x, z] | null (se quita) };
 * huecos: los de la arena, en su nuevo lugar; saque: puntos donde arranca el balón (se turnan).
 */
const CANCHAS = {
  callejon: { quita: ['crate'], mueve: { 'crate-stack': [12.35, 6.8] }, saque: [[0, 0]] },
  museo: { quita: ['bench'], huecos: [[0, 6.1], [0, -6.1]], saque: [[0, 0]] },
  azotea: { mueve: { tinaco: [6.5, 3.1], gas: [12.2, 7] }, huecos: [[0, 5.9, 1.8, 4.2], [0, -5.9, 1.8, 4.2]], saque: [[0, 0]] },
  popup: { boca: 4.5, quita: ['table'], huecos: [[-7.7, 5.7], [7.7, -5.7]], saque: [[0, 0]] },
  estudio: { mueve: { camilla: [12.3, 6.5] }, saque: [[0, 2.6], [0, -2.6]] },
  panteon: { portales: 4.15, mueve: { arbol: [12.1, 7] }, saque: [[0, 0]] },
  cafe: { mueve: { azucarera: [12.2, 7.1] }, huecos: [[7.2, -6.2], [-7.2, 6.2]], saque: [[0, 0]] },
  rodeo: { mueve: { 'barril@9.6': [12.1, 6.9], 'paca@9.4': [12.2, -6.8] }, sinCarril: 0, saque: [[0, 0]] },
  fabrica: { mueve: { tarima: [8.2, 3.2], tablero: [7.4, -3.1] }, saque: [[0, 0]] },
};
const hechas = new Map();

/** Cuántos son en cada equipo (misma regla que la partida: sin equipo elegido se reparten uno y uno). */
export function bandos(slots) {
  const t = slots.map((s, i) => (Number.isInteger(s.team) && s.team >= 0 ? s.team : i % 2)), ids = [...new Set(t)].sort((a, b) => a - b);
  const n = [0, 0]; t.forEach((x, i) => { n[ids.length < 2 ? i % 2 : Math.min(1, ids.indexOf(x))]++; });
  return n;
}

/** Ancho de la portería según cuántos la cuidan: solito, chica; si son menos que los otros se achica más y si son más, crece tantito. */
const bocaDe = (base, cuidan, atacan) => Math.round(base * (cuidan < 2 ? 0.66 : 1) * clamp(Math.sqrt(cuidan / atacan), 0.75, 1.15) * 20) / 20;

/** La arena con porterías. Mismo formato que ARENAS[id], más `xg`, `bocas`, `cancha` y `saque`. n = [cuántos a la izquierda, a la derecha]. */
export function canchaDe(id, n = [2, 2]) {
  const base = (CANCHAS[id] || {}).boca || FUT.boca, bocas = [bocaDe(base, n[0], n[1]), bocaDe(base, n[1], n[0])], clave = `${id} ${bocas}`;
  if (hechas.has(clave)) return hechas.get(clave);
  const A = ARENAS[id], K = CANCHAS[id] || {}, hw = A.w / 2, hd = A.d / 2, xg = hw - FUT.fondo;
  const quita = new Set(K.quita || []);
  const obstacles = [];
  for (const o of A.obstacles) {
    if (quita.has(o.kind)) continue;
    const s = Math.sign(o.x) || Math.sign(o.z) || 1;
    // cada mueble tiene su espejo del otro lado: el lugar nuevo se da para el de la derecha
    const q = (K.mueve || {})[`${o.kind}@${Math.abs(o.x)}`] || (K.mueve || {})[o.kind];
    let n = q ? { ...o, x: q[0] * s, z: q[1] * s } : { ...o };
    if (K.portales && o.kind === 'cripta' && Math.abs(o.x) > 10) n = { ...o, x: s * (hw - 0.8), z: -K.portales * s };
    obstacles.push(n);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const zp = bocas[sx < 0 ? 0 : 1] / 2 + FUT.poste;
    obstacles.push({ x: sx * xg, z: sz * zp, w: FUT.poste * 2, d: FUT.poste * 2, r: FUT.poste, h: 1.3, kind: 'poste', gol: true });
    obstacles.push({ ...C(sx * (hw - FUT.fondo / 2), sz * zp, FUT.fondo, 0.3, 1.2, 'red'), gol: true });
    // junto a cada portería, llantas hasta donde empieza la esquina redonda: así el balón no se encierra detrás de los postes
    const a = zp + 0.15, b = hd - FUT.esquina + 0.05;
    if (!(K.portales && sx * sz < 0)) obstacles.push({ ...C(sx * (hw + xg + 0.1) / 2, sz * (a + b) / 2, hw - xg - 0.1, b - a, 1.2, 'llantas'), gol: true });
  }
  const voids = K.huecos ? A.voids.map((v, k) => { const q = K.huecos[k]; return { ...v, x: q[0], z: q[1], w: q[2] || v.w, d: q[3] || v.d }; }) : A.voids;
  const hazards = { ...A.hazards };
  if (K.portales) hazards.portals = A.hazards.portals.map((p) => (Math.abs(p.nx) ? { ...p, x: -p.nx * (hw - 1.5), z: K.portales * p.nx } : p));
  if (K.sinCarril !== undefined) hazards.goat = { ...A.hazards.goat, lanes: A.hazards.goat.lanes.filter((l) => l.at !== K.sinCarril) };
  const def = { ...A, obstacles, voids, hazards, cancha: { R: FUT.esquina, xr: xg + 0.1 }, xg, bocas, saque: K.saque || [[0, 0]] };
  hechas.set(clave, def);
  return def;
}

/** Definición de la arena según el modo (la usan la simulación, la vista y la predicción por Wi-Fi). */
export const defDe = (modo, arena, slots) => (modo === 'cascarita' && ARENAS[arena] ? canchaDe(arena, slots ? bandos(slots) : undefined) : ARENAS[arena]);

// ── Mapas del balón: hacia dónde rueda si se queda en un rincón y por dónde se llega al gol ──
const mapas = new WeakMap(), PASOS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

function mapaDe(def) {
  let M = mapas.get(def);
  if (M) return M;
  const c = camposDe(def), n = c.nx * c.nz, R = FUT.r, cabe = new Uint8Array(n);
  const X = (k) => (k % c.nx + 0.5) * c.cell - def.w / 2, Z = (k) => (((k / c.nx) | 0) + 0.5) * c.cell - def.d / 2;
  const med = (k) => def.bocas[X(k) < 0 ? 0 : 1] / 2, boca = (k) => Math.abs(Z(k)) < med(k) - 0.4 && Math.abs(X(k)) > def.xg - 2;
  for (let k = 0; k < n; k++) cabe[k] = c.libre[k] >= R - 0.2 || (boca(k) && Math.abs(Z(k)) < med(k) - R + 0.1) ? 1 : 0;
  /** Dijkstra desde varias celdas. costo(k) = extra por pisar esa celda. */
  const corre = (fuentes, costo) => {
    const d = new Float32Array(n).fill(1e9), padre = new Int32Array(n).fill(-1), listo = new Uint8Array(n);
    for (const k of fuentes) d[k] = 0;
    const cubetas = [[...fuentes]]; // costos chicos: cubetas en vez de montículo
    for (let b = 0; b < cubetas.length; b++) {
      const L = cubetas[b]; if (!L) continue;
      for (let q = 0; q < L.length; q++) {
        const k = L[q]; if (listo[k] || Math.floor(d[k] * 4) !== b) continue; listo[k] = 1;
        const i = k % c.nx, j = (k / c.nx) | 0;
        for (const [di, dj, w] of PASOS) {
          const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= c.nx || nj >= c.nz) continue;
          const p = nj * c.nx + ni; if (!cabe[p] || listo[p]) continue;
          const nd = d[k] + w + costo(p);
          if (nd < d[p] - 1e-6) { d[p] = nd; padre[p] = k; const u = Math.floor(nd * 4); (cubetas[u] ||= []).push(p); }
        }
      }
    }
    return { d, padre };
  };
  const abiertas = []; for (let k = 0; k < n; k++) if (cabe[k] && ((c.libre[k] >= R + FUT.holgura && c.hueco[k] >= FUT.bordo) || boca(k))) abiertas.push(k);
  const sale = corre(abiertas, () => 0);
  const fx = new Float32Array(n), fz = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    if (sale.padre[k] < 0) continue;
    let p = k; for (let q = 0; q < 3 && sale.padre[p] >= 0; q++) p = sale.padre[p]; // tres celdas adelante: dirección suave
    const dx = X(p) - X(k), dz = Z(p) - Z(k), l = Math.sqrt(dx * dx + dz * dz) || 1;
    const f = clamp(Math.max((R + FUT.holgura - c.libre[k]) / FUT.holgura, 1 - c.hueco[k] / FUT.bordo), 0.2, 1);
    fx[k] = dx / l * f; fz[k] = dz / l * f;
  }
  const estorba = (k) => (c.hueco[k] < 0.5 ? 6 : c.hueco[k] < 1.1 ? 1.5 : 0) + (c.libre[k] < R + 0.25 ? 1.2 : 0);
  const gol = [-1, 1].map((s) => { const f = []; for (let k = 0; k < n; k++) if (cabe[k] && Math.abs(X(k) - s * def.xg) < 0.51 && Math.abs(Z(k)) < med(k) - 1) f.push(k); return corre(f, estorba); });
  M = { c, X, Z, cabe, fx, fz, gol, cel: (x, z) => clamp(Math.floor((z + def.d / 2) / c.cell), 0, c.nz - 1) * c.nx + clamp(Math.floor((x + def.w / 2) / c.cell), 0, c.nx - 1) };
  mapas.set(def, M);
  return M;
}

export class Cascarita {
  constructor(m) {
    this.m = m; this.esc = m.esc; this.def = m.esc.def; this.xg = this.def.xg; this.mapa = mapaDe(this.def);
    m.state.ball = { x: 0, z: 0, y: 0, r: FUT.r, vx: 0, vz: 0, by: -1, st: 'saque', t: 0, gol: -1, oro: false };
    this.b = m.state.ball; this.saques = 0; this.oroT = 0;
    this.rol = new Array(m.n).fill(null); this.rolT = 0;
    this.vuelta = [0, 1].map((t) => [[8.8, -4.6], [8.8, 4.6], [6.2, -6], [6.2, 6], [5.6, 0]].map(([x, z]) => this.libre(t ? x : -x, t ? z : -z)));
    this.reinicia();
  }

  /** Media boca de la portería de ese lado (signo de x). */
  media(x) { return this.def.bocas[x < 0 ? 0 : 1] / 2; }

  /** +1 si ese equipo ataca hacia la derecha. */
  dir(team) { return team === 0 ? 1 : -1; }

  reinicia() {
    this.vy = 0; this.ult = []; this.tiro = null; this.tipo = ''; this.portalT = 0; this.sobre = 0; this.cajaAntes = null;
    this.ax = this.b.x; this.az = this.b.z; this.quieto = 0; this.brinco = false; this.golpes = new Map(); this.avisoP = 0; this.sonT = 0;
  }

  // ── Saque ────────────────────────────────────────────────
  /** Balón al centro y equipo reacomodado: lo llama la partida al empezar y después de cada gol. */
  ronda() {
    const b = this.b, q = this.def.saque[this.saques++ % this.def.saque.length];
    b.x = q[0]; b.z = q[1]; b.y = 0; b.vx = b.vz = 0; b.by = -1; b.st = 'saque'; b.t = 0; b.gol = -1;
    this.reinicia();
    for (const p of this.m.state.players) p.face = p.aim = Math.atan2(b.z - p.z, b.x - p.x);
  }

  /** Dónde sale cada quien: cada equipo en su mitad, las personas adelante y se van turnando. */
  lugares() {
    const P = this.m.state.players, q = this.def.saque[this.saques % this.def.saque.length], out = new Array(P.length);
    for (const t of [0, 1]) {
      const eq = P.filter((p) => p.team === t).sort((a, b) => (a.kind === 'bot') - (b.kind === 'bot') || a.i - b.i), n = eq.length, s = t ? 1 : -1;
      const F = n === 1 ? [[4.2, 0]] : n === 2 ? [[4.2, 0], [9.6, 0]] : n === 3 ? [[4.2, -1.9], [4.2, 1.9], [9.6, 0]] : [[4.2, -1.9], [4.2, 1.9], [9.6, 0], [7, 0], [6.4, -4], [6.4, 4], [9, -4], [9, 4]];
      const gira = Math.max(1, n - 1), v = this.saques;
      eq.forEach((p, k) => { const f = k < gira ? F[(k + v) % gira] : F[k]; out[p.i] = this.libre(s * f[0], (n > 1 && f[0] < 5 ? q[1] : 0) + s * f[1]); });
    }
    return out;
  }

  /** El punto libre más cercano (sin muebles ni huecos). */
  libre(x, z) {
    const e = this.m.esc;
    for (let r = 0; r < 5; r += 0.4) for (let k = 0; k < (r ? 12 : 1); k++) {
      const a = k / 12 * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (e.libre(px, pz, 0.7, 0.35)) return [px, pz];
    }
    return [x, z];
  }

  // ── Reloj y final ────────────────────────────────────────
  reloj() {
    const S = this.m.state, b = this.b;
    if (S.timeLeft > 0) return;
    const T = S.teamScore;
    if (T[0] !== T[1]) { if (!this.vaAlGol()) this.fin(T[0] > T[1] ? 0 : 1, b.oro ? 'oro' : 'tiempo'); return; }
    if (!b.oro) { if (this.vaAlGol()) return; b.oro = true; this.oroT = 0; this.m.emit('golden', { st: 1 }); return; }
    this.oroT += DT;
    // nadie juega para siempre: último silbatazo, pierde quien tenga el balón en su lado
    if (this.oroT >= FUT.oroMax && b.st === 'juego') this.fin(b.x < 0 ? 1 : b.x > 0 ? 0 : this.m.rng.int(2), 'lado');
  }

  /** Un tiro que ya va en camino cuenta aunque suene el silbatazo. */
  vaAlGol() { return this.b.st === 'juego' && this.tiro !== null && this.tiro.t > 0; }

  /** Segundos en el piso: el equipo con menos gente se levanta más rápido. */
  espera(team) {
    const n = [0, 0]; for (const p of this.m.state.players) n[p.team]++;
    return TUNING.stage.respawn * clamp((n[team] / Math.max(1, n[1 - team])) ** 1.5, 0.45, 1);
  }

  fin(team, reason) {
    const m = this.m, S = m.state;
    const mejor = S.players.filter((p) => p.team === team).sort((a, b) => b.score - a.score || b.kos - a.kos || a.i - b.i)[0];
    const order = m._orden(mejor.i);
    for (const p of S.players) if (p.team === team) p.wins++;
    S.result = { winner: order[0], team, order, stars: [false, false, false], reason };
    S.phase = 'roundEnd'; S.phaseT = FUT.celebra;
    for (const p of S.players) { p.charging = false; p.charge = 0; }
    m.emit('roundEnd', { winner: order[0], team, reason, round: S.round });
  }

  // ── Tick ─────────────────────────────────────────────────
  tick() {
    const m = this.m, S = m.state, b = this.b, play = S.phase === 'play';
    if (!play && S.phase !== 'roundEnd') return;
    b.t += DT; this.portalT = baja(this.portalT);
    if (this.tiro) { this.tiro.t = baja(this.tiro.t); if (this.tiro.t <= 0) this.tiro = null; }
    for (const u of this.ult) u.t += DT;
    if (b.st === 'cae') { this._cayendo(); return; }
    if (b.st === 'entra') { this._entrando(); return; }
    if (play) { if (b.st === 'saque' && (b.vx || b.vz)) { b.st = 'juego'; b.t = 0; } this._gorras(); this._pies(); }
    const v = hyp(b.vx, b.vz), pasos = v * DT > 0.18 ? 2 : 1;
    for (let k = 0; k < pasos; k++) {
      b.x += b.vx * DT / pasos; b.z += b.vz * DT / pasos;
      if (play && this._portal()) break;
      this._muros();
      if (b.st === 'gol') continue;
      this._cuerpos(play);
      if (play && this._gol()) return;
    }
    this._rueda();
    if (play) { if (this._hoyo()) return; this._peligros(); this._atorado(); }
  }

  /** Fricción, botes y la orilla que lo escupe tantito para que nunca se quede pegado. */
  _rueda() {
    const b = this.b, m = this.m;
    if (b.y > 0 || this.vy > 0) {
      this.vy -= FUT.grav * DT; b.y += this.vy * DT;
      if (b.y <= 0) { b.y = 0; if (this.vy < -2.2) { m.emit('ballLand', { x: b.x, z: b.z, v: -this.vy }); this.vy *= -FUT.bote; } else this.vy = 0; }
    }
    const v = hyp(b.vx, b.vz);
    if (b.y < 0.3) {
      const nv = Math.max(0, v * Math.exp(-FUT.roce * DT) - FUT.freno * DT), k = v > 1e-6 ? nv / v : 0;
      b.vx = b.vx * k + 0; b.vz = b.vz * k + 0; // + 0: parado es 0 y no −0, que al pasar por JSON cambia
      m.peligros.arrastra(b, false);
      if (b.st === 'juego' && nv < 6) {
        const q = this.mapa.cel(b.x, b.z), f = FUT.pendiente * DT * (1 - nv / 6 * 0.7);
        b.vx += this.mapa.fx[q] * f; b.vz += this.mapa.fz[q] * f;
      }
    }
    const w = hyp(b.vx, b.vz);
    if (w > FUT.vmax) { b.vx *= FUT.vmax / w; b.vz *= FUT.vmax / w; }
  }

  // ── Choques ──────────────────────────────────────────────
  /** ¿Toca muro, mueble, poste o muro de tag? Deja la normal y el punto corregido en this.h. */
  _toca(x, z) {
    const e = this.m.esc, r = FUT.r, h = this.h ||= { nx: 0, nz: 0, x: 0, z: 0, que: '' }, hx = e.hw - r, hz = e.hd - r;
    const pon = (nx, nz, px, pz, que) => { h.nx = nx; h.nz = nz; h.x = px; h.z = pz; h.que = que; return true; };
    if (Math.abs(x) > hx) return pon(-Math.sign(x), 0, Math.sign(x) * hx, z, Math.abs(z) < this.media(x) ? 'red' : 'muro');
    if (Math.abs(z) > hz) return pon(0, -Math.sign(z), x, Math.sign(z) * hz, 'muro');
    if (e.R > 0) {
      const cx = e.xr - e.R, cz = e.hd - e.R, ax = Math.abs(x) - cx, az = Math.abs(z) - cz;
      if (ax > 0 && az > 0) {
        const d = Math.sqrt(ax * ax + az * az), lim = e.R - r;
        if (d > lim) { const sx = Math.sign(x), sz = Math.sign(z), ux = ax / d, uz = az / d; return pon(-sx * ux, -sz * uz, sx * (cx + ux * lim), sz * (cz + uz * lim), 'muro'); }
      }
    }
    for (let k = 0; k < e.obs.length; k++) {
      const o = e.obs[k];
      if (x < o.x0 - r || x > o.x1 + r || z < o.z0 - r || z > o.z1 + r) continue;
      const kind = this.def.obstacles[k].kind, que = kind === 'poste' || kind === 'red' ? kind : 'mueble';
      const cx = o.r ? o.x : clamp(x, o.x0, o.x1), cz = o.r ? o.z : clamp(z, o.z0, o.z1), m = r + o.r, dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= m * m) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); return pon(dx / d, dz / d, cx + dx / d * m, cz + dz / d * m, que); }
      const l = hyp(x, z) || 1; return pon(-x / l, -z / l, x - x / l * m, z - z / l * m, que); // justo adentro: hacia el centro
    }
    for (let k = 0; k < e.tags.length; k++) if (e._vsTag(x, z, r, e.tags[k])) return pon(e.nx, e.nz, e.px, e.pz, 'tag');
    return false;
  }

  _muros() {
    const b = this.b, m = this.m;
    for (let k = 0; k < 4 && this._toca(b.x, b.z); k++) {
      const h = this.h, dot = b.vx * h.nx + b.vz * h.nz;
      b.x = h.x; b.z = h.z;
      if (dot >= 0) continue;
      const e = FUT.rebote[h.que], v = -dot;
      b.vx -= h.nx * dot * (1 + e); b.vz -= h.nz * dot * (1 + e);
      if (h.que === 'red' && b.st === 'gol') { b.vx *= 0.6; b.vz *= 0.6; }
      if (v > 2.2 && m.state.tick >= this.sonT) { this.sonT = m.state.tick + 7; m.emit('ballBounce', { x: b.x - h.nx * FUT.r, z: b.z - h.nz * FUT.r, nx: h.nx, nz: h.nz, v, what: h.que }); }
      if (v > 9 && b.y < 0.3 && b.st === 'juego') this.vy = Math.max(this.vy, 2.6); // el golpe duro lo levanta
      if (h.que === 'poste' && this.tiro) this.tiro.t = Math.min(this.tiro.t, 0.6);
    }
  }

  /** Cuerpos: caminar lo lleva, el dash lo patea y un cañonazo avienta a quien se atraviese. */
  _cuerpos(play) {
    const b = this.b, m = this.m, R = FUT.r + PT.radius;
    for (const J of m.J) {
      const s = J.s; if (!s.alive) continue;
      let dx = b.x - s.x, dz = b.z - s.z; const d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      const d = Math.sqrt(d2); if (d > 1e-4) { dx /= d; dz /= d; } else { dx = Math.cos(s.face); dz = Math.sin(s.face); }
      const rel = (s.vx - b.vx) * dx + (s.vz - b.vz) * dz, viene = -(b.vx * dx + b.vz * dz), sale = R - d;
      b.x += dx * sale; b.z += dz * sale;
      let nx = 0, nz = 0;
      if (this._toca(b.x, b.z)) { // contra la pared: el que se recorre es el muñeco
        nx = this.h.nx; nz = this.h.nz;
        this._muros();
        const ex = s.x - b.x, ez = s.z - b.z, e = hyp(ex, ez);
        if (e < R && e > 1e-4) { s.x = b.x + ex / e * R; s.z = b.z + ez / e * R; m.esc.resolve(s, PT.radius); }
      }
      if (rel > 0 && nx * dx + nz * dz < -0.15 && s.dash <= 0) { // aplastado contra algo: se escurre hacia un lado, no rebota
        const dot = dx * nx + dz * nz; let tx = dx - nx * dot, tz = dz - nz * dot; const l = hyp(tx, tz);
        if (l > 0.05) { tx /= l; tz /= l; } else { tx = -nz; tz = nx; }
        const q = Math.min(6, rel), va = b.vx * tx + b.vz * tz; if (va < q) { b.vx += tx * (q - va) * 0.5; b.vz += tz * (q - va) * 0.5; }
        if (play) this._toque(J.i, 'cuerpo'); continue;
      }
      if (rel <= 0 || !play) { if (rel > 0) { b.vx += dx * rel; b.vz += dz * rel; } continue; }
      if (s.dash > 0) {
        const l = hyp(s.vx, s.vz) || 1; if ((this.golpes.get(J.i) || 0) > m.state.tick) { b.vx += dx * rel; b.vz += dz * rel; continue; }
        this.patea(J.i, Math.atan2(dz * 0.5 + s.vz / l * 0.5, dx * 0.5 + s.vx / l * 0.5), FUT.dash, 2.8, 'dash'); this.golpes.set(J.i, m.state.tick + 14);
        s.dash = Math.min(s.dash, DT * 2); continue;
      }
      if (viene > FUT.balonazo && !(b.by === J.i && this.ult.length && this.ult[this.ult.length - 1].t < 0.35) && s.invuln <= 0) {
        const v = hyp(b.vx, b.vz) || 1, ux = b.vx / v, uz = b.vz / v, quien = b.by;
        if (s.shield) { s.shield = false; m.emit('shieldBreak', { v: J.i, by: quien, x: s.x, z: s.z }); } else {
          m.empujar(J, ux, uz, FUT.balonazoD, quien); s.stun = FUT.balonazoStun;
          m.emit('ballHit', { v: J.i, by: quien, x: s.x, z: s.z, ang: Math.atan2(uz, ux), s: v });
        }
        b.vx += dx * rel * 1.35; b.vz += dz * rel * 1.35; b.vx *= 0.62; b.vz *= 0.62; this.vy = Math.max(this.vy, 3.4);
        this._toque(J.i, 'cuerpo'); continue;
      }
      b.vx += dx * rel * (1 + FUT.cuerpo); b.vz += dz * rel * (1 + FUT.cuerpo);
      const sv = hyp(s.vx, s.vz);
      if (sv > 2) { // llevarlo derechito: lo que se iría de lado se corrige hacia donde caminas
        const ux = s.vx / sv, uz = s.vz / sv, lado = -b.vx * uz + b.vz * ux, k = 0.4 * Math.max(0, ux * dx + uz * dz);
        b.vx += uz * lado * k; b.vz -= ux * lado * k;
      }
      this._toque(J.i, 'cuerpo');
    }
  }

  /** Golpes y empujones que alcanzan el balón. */
  _pies() {
    const m = this.m, b = this.b, arco = PT.hitArc / 2 + 0.2;
    for (const J of m.J) {
      const s = J.s; if (!s.alive) continue;
      const zaz = J.swingT > 0, emp = J.empuje > 0, id = zaz ? J.swing : J.shoveId;
      if ((!zaz && !emp) || J.balonId === id || !m._enArco(s, b.x, b.z, PT.hitRange + 0.35, arco)) continue;
      J.balonId = id;
      const a = Math.atan2(b.z - s.z, b.x - s.x);
      this.patea(J.i, s.face + angDelta(s.face, a) * 0.35, zaz ? FUT.zaz : FUT.empujon, zaz ? 3 : 1.8, zaz ? 'zaz' : 'empujon');
    }
  }

  /** Gorras: de ida patean, de regreso jalan. */
  _gorras() {
    const m = this.m, b = this.b;
    for (let k = m.C.length - 1; k >= 0; k--) {
      const G = m.C[k], c = G.s; if (c.st === 'ground') continue;
      const R = FUT.r + c.r; if (dist2(c.x, c.z, b.x, b.z) >= R * R) continue;
      const quien = c.st === 'deflect' ? c.by : c.owner, v = hyp(c.vx, c.vz); if (quien < 0 || quien >= m.n || v < 1) continue;
      if (c.st === 'out' || c.st === 'deflect') {
        let dx = b.x - c.x, dz = b.z - c.z; const d = hyp(dx, dz) || 1; dx /= d; dz /= d;
        const fuerza = (FUT.gorra0 + FUT.gorra1 * Math.pow(Math.min(1, v / CT.speedMax), FUT.gorraExp)) * (c.power === 'sticker' ? FUT.sticker : 1);
        this.patea(quien, Math.atan2(c.vz / v * 0.72 + dz * 0.28, c.vx / v * 0.72 + dx * 0.28), fuerza, fuerza > FUT.fuerte ? 4.2 : 2.4, 'gorra');
        G.balonT = m.state.tick + 16; m._rebotaEn(G, b.x, b.z, true);
      } else if (!(G.balonT > m.state.tick)) {
        if (b.st === 'saque') { b.st = 'juego'; b.t = 0; }
        const w = FUT.jalaVel * (c.st === 'recall' ? 0.85 : 1);
        b.vx += (c.vx * w - b.vx) * FUT.jala; b.vz += (c.vz * w - b.vz) * FUT.jala;
        if (G.jalon !== m.state.tick - 1) m.emit('ballPull', { i: quien, x: b.x, z: b.z, ang: Math.atan2(c.vz, c.vx) });
        G.jalon = m.state.tick; this._toque(quien, 'jalon');
      }
    }
  }

  /** Una patada: con imán leve hacia la portería contraria. */
  patea(i, ang, v, vy, tipo) {
    const b = this.b, m = this.m;
    if (i >= 0) ang = this._iman(i, ang);
    v = Math.min(FUT.vmax, v);
    b.vx = Math.cos(ang) * v + b.vx * 0.15; b.vz = Math.sin(ang) * v + b.vz * 0.15;
    this.vy = Math.max(this.vy, vy);
    if (b.st === 'saque') { b.st = 'juego'; b.t = 0; }
    m.emit('kick', { i, tipo, x: b.x, z: b.z, ang, v, fuerte: v >= FUT.fuerte });
    if (i >= 0) this._toque(i, tipo); else this.tipo = tipo;
    // ¿va que vuela para adentro?
    const s = Math.sign(b.vx), t = s ? (s * this.xg - b.x) / b.vx : 9, z = b.z + b.vz * t;
    this.tiro = t > 0 && t < 1.7 && Math.abs(z) < this.media(s) - 0.3 ? { i, lado: s > 0 ? 1 : 0, t: t + 0.5 } : null;
  }

  _iman(i, ang) {
    const b = this.b, s = this.dir(this.m.state.players[i].team), x = s * (this.xg + 0.6), z = clamp(b.z + Math.tan(ang) * (x - b.x), -this.media(s) + 1.1, this.media(s) - 1.1);
    const e = angDelta(ang, Math.atan2(z - b.z, x - b.x)), a = Math.abs(e);
    return a > FUT.iman ? ang : ang + e * FUT.imanK * (1 - a / FUT.iman);
  }

  _toque(i, tipo) {
    const b = this.b, m = this.m, P = m.state.players, team = P[i].team, T = this.tiro;
    if (T && T.i >= 0 && T.i !== i && T.lado === team && P[T.i].team !== team) { // se la quitó de la raya
      if (dist(b.x, b.z, (team ? 1 : -1) * this.xg, 0) < 5.5 && this.avisoP < m.state.tick) { this.avisoP = m.state.tick + 40; m.emit('save', { i, by: T.i, x: b.x, z: b.z }); }
      // si solo le pegó en el cuerpo y de todos modos entra, el gol es de quien tiró
      this.rebote = { i: T.i, t: 1.1 }; if (tipo === 'cuerpo') T.t = Math.min(T.t, 0.5); else this.tiro = null;
    }
    b.by = i; this.tipo = tipo;
    const u = this.ult[this.ult.length - 1];
    if (u && u.i === i) u.t = 0; else { this.ult.push({ i, t: 0 }); if (this.ult.length > 4) this.ult.shift(); }
    u && u.i === i ? (u.tipo = tipo) : (this.ult[this.ult.length - 1].tipo = tipo);
  }

  // ── Gol ──────────────────────────────────────────────────
  _gol() {
    const b = this.b, m = this.m, S = m.state;
    if (Math.abs(b.x) < this.xg + 0.3 || Math.abs(b.z) > this.media(b.x)) return false;
    const de = b.x < 0 ? 0 : 1, team = 1 - de; // el equipo que cuida esta portería y el que anota
    let con = this.tipo, i = b.by, own = i >= 0 && S.players[i].team === de;
    if (own) { // si un rival lo traía encima (o ya lo había tirado) y solo le rebotó en el cuerpo, no es autogol
      const n = this.ult.length, u = this.ult[n - 1];
      if (u && u.tipo === 'cuerpo') for (let k = n - 2; k >= 0; k--) { const w = this.ult[k]; if (S.players[w.i].team !== team) continue; if (w.t < 3) { i = w.i; con = w.tipo; own = false; } break; }
    }
    let asist = -1;
    if (!own && i >= 0) for (let k = this.ult.length - 1; k >= 0; k--) { const u = this.ult[k]; if (u.i === i) continue; if (S.players[u.i].team === team && u.t < 5) asist = u.i; break; }
    S.teamScore[team]++;
    if (i >= 0 && !own) S.players[i].score++;
    b.st = 'gol'; b.t = 0; b.gol = team; this.tiro = null; this.vy = Math.max(this.vy, 2);
    const v = hyp(b.vx, b.vz), fin = b.oro || S.teamScore[team] >= S.points;
    m.emit('goal', { team, i, own, asist, con, x: b.x, z: b.z, v, score: [...S.teamScore], oro: b.oro, fin });
    if (v > 9) { b.vx *= 9 / v; b.vz *= 9 / v; }
    S.freeze = FUT.congela;
    if (fin) { this.fin(team, b.oro ? 'oro' : 'puntos'); return true; }
    S.phase = 'roundEnd'; S.phaseT = FUT.celebra;
    for (const p of S.players) { p.charging = false; p.charge = 0; }
    return true;
  }

  // ── Huecos, portales y peligros ──────────────────────────
  _hoyo() {
    const b = this.b, m = this.m, e = m.esc;
    if (!e.voids.length) return false;
    const k = e.enVacio(b.x, b.z, 0.3);
    if (k < 0) { this.sobre = 0; return false; }
    if (b.y > 0.25) return false;
    if (hyp(b.vx, b.vz) > FUT.salta && this.sobre < FUT.hoyo) { if (this.sobre === 0) { this.vy = Math.max(this.vy, 2.4); m.emit('ballLand', { x: b.x, z: b.z, v: 3 }); } this.sobre += DT; return false; }
    b.st = 'cae'; b.t = 0; this.vy = 0; b.vx *= 0.3; b.vz *= 0.3; this.tiro = null;
    m.emit('ballFall', { x: b.x, z: b.z, kind: e.voids[k].kind, i: b.by });
    this.hueco = e.voids[k];
    return true;
  }

  _cayendo() {
    const b = this.b, v = this.hueco;
    this.vy -= FUT.grav * DT * 0.7; b.y = Math.max(-6, b.y + this.vy * DT);
    b.x += b.vx * DT; b.z += b.vz * DT;
    if (v) { b.x += ((v.x0 + v.x1) / 2 - b.x) * 0.12; b.z += ((v.z0 + v.z1) / 2 - b.z) * 0.12; }
    if (b.t >= FUT.cae && this.m.state.phase === 'play') this.alCentro('hueco');
  }

  /** De regreso al centro: cae del cielo y bota. */
  alCentro(why) {
    const b = this.b, m = this.m, q = this.def.saque[(this.saques + 1) % this.def.saque.length];
    b.x = q[0]; b.z = q[1]; b.vx = b.vz = 0; b.y = FUT.alto; b.st = 'entra'; b.t = 0; b.by = -1;
    this.reinicia();
    m.emit('ballDrop', { x: b.x, z: b.z, t: FUT.entra, why });
  }

  _entrando() {
    const b = this.b, m = this.m, k = Math.min(1, b.t / FUT.entra);
    b.y = FUT.alto * (1 - k * k);
    if (k < 1) return;
    b.y = 0; b.st = 'juego'; b.t = 0; this.vy = 4.6;
    m.emit('ballLand', { x: b.x, z: b.z, v: 9 });
    if (m.state.phase === 'play') for (const J of m.J) { // a quien lo esperaba justo abajo lo hace a un lado, sin tumbarlo
      const s = J.s, d = dist(s.x, s.z, b.x, b.z); if (!s.alive || d > FUT.r + PT.radius) continue;
      const a = d > 0.05 ? Math.atan2(s.z - b.z, s.x - b.x) : s.team ? 0 : Math.PI; m.empujar(J, Math.cos(a), Math.sin(a), 1.5, -1);
    }
  }

  _portal() {
    const m = this.m, P = m.peligros, b = this.b;
    if (!P.portales || this.portalT > 0) return false;
    const v = hyp(b.vx, b.vz); if (v < 0.5) return false;
    const k = P._boca(b.x, b.z, FUT.r + 0.1, b.vx / v, b.vz / v); if (k < 0) return false;
    const a = P.portales[k], q = P.portales[a.to], x0 = b.x, z0 = b.z, giro = Math.atan2(q.nz, q.nx) - Math.atan2(-a.nz, -a.nx), c = Math.cos(giro), n = Math.sin(giro);
    b.x = q.x + q.nx * (FUT.r + 0.25); b.z = q.z + q.nz * (FUT.r + 0.25);
    const wx = b.vx, wz = b.vz, f = Math.max(1, 7 / v); b.vx = (wx * c - wz * n) * f; b.vz = (wx * n + wz * c) * f;
    this.portalT = 0.6; this.tiro = null;
    P._usa(k, a.to, { who: 'ball', i: b.by, x: x0, z: z0, x2: b.x, z2: b.z });
    return true;
  }

  /** La cabra, las prensas y la caja DROP también juegan. */
  _peligros() {
    const m = this.m, b = this.b, S = m.state, H = S.hazards;
    if (this.sustoT > S.tick) { this.cajaAntes = S.drop && { x: S.drop.x, z: S.drop.z, t: S.drop.t }; return; }
    const manda = (ang, v, tipo) => { this.patea(-1, ang, v, 4.5, tipo); this.sustoT = S.tick + 30; };
    if (m.peligros.cabra && m.peligros.tocaCabra(b.x, b.z, FUT.r)) {
      const G = H.goat, a = Math.atan2(G.vz, G.vx), lado = -(b.x - G.x) * Math.sin(a) + (b.z - G.z) * Math.cos(a);
      const centro = angDelta(a, Math.atan2(-b.z, -b.x)); manda(a + (Math.abs(lado) > 0.25 ? Math.sign(lado) : Math.sign(centro) || 1) * 0.45, 18, 'cabra');
    }
    if (H.presses && !m.peligros.apagado) for (let k = 0; k < H.presses.length; k++) {
      const q = this.def.hazards.presses[k]; if (H.presses[k].st !== 'down' || Math.abs(b.x - q.x) > q.w / 2 + 0.25 || Math.abs(b.z - q.z) > q.d / 2 + 0.25) continue;
      const dx = b.x - q.x, dz = b.z - q.z; manda(hyp(dx, dz) > 0.2 ? Math.atan2(dz, dx) : m.rng.next() * TAU, 13, 'prensa');
    }
    const c = this.cajaAntes; // la caja ya cayó
    if (c && !S.drop && c.t < 0.05 && dist2(c.x, c.z, b.x, b.z) < 6) { const dx = b.x - c.x, dz = b.z - c.z; manda(hyp(dx, dz) > 0.2 ? Math.atan2(dz, dx) : m.rng.next() * TAU, 13, 'drop'); }
    this.cajaAntes = S.drop && { x: S.drop.x, z: S.drop.z, t: S.drop.t };
  }

  /** Mucho rato en el mismo lugar: primero brinca solo; si ni así, regresa al centro. */
  _atorado() {
    const b = this.b, m = this.m;
    if (b.st === 'saque') return;
    if (dist2(b.x, b.z, this.ax, this.az) > FUT.zona * FUT.zona) { this.ax = b.x; this.az = b.z; this.quieto = 0; this.brinco = false; return; }
    this.quieto += DT;
    if (this.quieto > FUT.atorado) { m.emit('ballStuck', { x: b.x, z: b.z }); this.alCentro('atorado'); return; }
    if (this.quieto > FUT.brinco && !this.brinco) {
      this.brinco = true;
      const q = this.mapa.cel(b.x, b.z), fx = this.mapa.fx[q], fz = this.mapa.fz[q];
      const a = (fx || fz ? Math.atan2(fz, fx) : Math.atan2(-b.z, -b.x)) + m.rng.bell() * 0.9;
      this.patea(-1, a, 8.5, 5.5, 'brinco');
    }
  }

  // ── Para los bots ────────────────────────────────────────
  /** ¿El balón puede rodar derecho de a → b? (sin muebles ni huecos) */
  rueda(ax, az, bx, bz) {
    const M = this.mapa, c = M.c, d = dist(ax, az, bx, bz), n = Math.max(1, Math.ceil(d / 0.4));
    for (let k = 1; k <= n; k++) { const q = M.cel(ax + (bx - ax) * k / n, az + (bz - az) * k / n); if (!M.cabe[q] || (c.hueco[q] < 0.2 && d > 0.6)) return false; }
    return true;
  }

  /** Punto al que conviene mandar el balón para acercarse a la portería que ataca `team`. */
  haciaGol(team, gz, out) {
    const b = this.b, s = this.dir(team), x = s * (this.xg + 0.4);
    if (this.rueda(b.x, b.z, s * (this.xg - 0.2), gz)) { out.x = x; out.z = gz; out.directo = true; return out; }
    const M = this.mapa, F = M.gol[s > 0 ? 1 : 0]; let k = M.cel(b.x, b.z), ox = x, oz = gz;
    out.directo = false;
    for (let n = 0; n < 40 && F.padre[k] >= 0; n++) { k = F.padre[k]; if (n > 2 && !this.rueda(b.x, b.z, M.X(k), M.Z(k))) break; ox = M.X(k); oz = M.Z(k); }
    out.x = ox; out.z = oz; return out;
  }

  hash(m) { const b = this.b; m(b.x); m(b.z); m(b.y); m(b.vx); m(b.vz); m(b.by); m(b.gol); m(b.t); }
}
