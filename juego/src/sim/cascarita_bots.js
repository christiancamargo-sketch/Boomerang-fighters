// ─────────────────────────────────────────────────────────────
// BOTS DE CASCARITA. Aquí solo se decide QUÉ quiere hacer cada quien; caminar, esquivar, apuntar
// y apretar botones lo sigue haciendo el Cerebro de siempre (bots.js), con los mismos errores.
//
//   ataca  → se pone del lado bueno del balón y lo patea, lo lleva o le suelta el gorrazo
//   cuida  → tapa la portería, adivina por dónde viene el tiro, se avienta y despeja
//   apoya  → se abre para el rebote y le amarga el día a los rivales
//   solo   → uno contra uno: un poco de todo
// ─────────────────────────────────────────────────────────────
import { DT, TAU, clamp, hyp, dist, dist2, angDelta, angHacia } from './mate.js';
import { TUNING } from './datos.js';
import { FUT } from './cascarita.js';

const PT = TUNING.player, CT = TUNING.cap, N = 16, PIE = FUT.r + PT.radius;
const CX = [], CZ = [];
for (let k = 0; k < N; k++) { CX.push(Math.cos(k / N * TAU)); CZ.push(Math.sin(k / N * TAU)); }

/** Reparte papeles por equipo cada 0.3 s. Con tantita terquedad, para que no se los estén cambiando. */
export function roles(F) {
  const m = F.m, S = m.state, b = F.b;
  if (S.tick < F.rolT) return F.rol;
  F.rolT = S.tick + 18;
  for (const t of [0, 1]) {
    const q = F.dir(t), vivos = S.players.filter((p) => p.team === t && p.alive), total = S.players.reduce((n, p) => n + (p.team === t ? 1 : 0), 0);
    if (vivos.length === 1) { F.rol[vivos[0].i] = total > 1 ? 'cuida' : 'solo'; if (total > 1 && Math.abs(b.x + q * F.xg) > 7) F.rol[vivos[0].i] = 'solo'; continue; }
    let at = null, bs = 1e9;
    for (const p of vivos) {
      const tarde = q * (p.x - b.x) > 0 ? 1.1 : 0; // ya se le pasó el balón: tiene que darle la vuelta
      const sc = dist(p.x, p.z, b.x + b.vx * 0.35, b.z + b.vz * 0.35) / PT.speed + tarde - (F.rol[p.i] === 'ataca' ? 0.35 : 0) - (p.kind === 'human' ? 0.2 : 0);
      if (sc < bs) { bs = sc; at = p; }
    }
    let po = null; bs = 1e9;
    for (const p of vivos) if (p !== at) {
      const sc = dist(p.x, p.z, -q * F.xg, 0) - (F.rol[p.i] === 'cuida' ? 2.5 : 0) + (p.kind === 'human' ? 2 : 0);
      if (sc < bs) { bs = sc; po = p; }
    }
    for (const p of vivos) F.rol[p.i] = p === at ? 'ataca' : p === po ? 'cuida' : 'apoya';
  }
  return F.rol;
}

/** Plan de un bot (lo llama Cerebro._planea). */
export function planFut(c) {
  const m = c.m, F = m.fut, b = F.b, s = c.s, D = c.D, q = F.dir(s.team);
  const rol = c.papel = roles(F)[c.i] || 'solo';
  c.tiroB = 0;
  if (!(c.t < c.futT)) { // cada ratito cambia de idea (y de error)
    c.futT = c.t + c.rng.range(0.8, 1.9);
    c.futErr = c.rng.bell() * D.aimError * 1.1; c.futZ = c.rng.range(-1, 1) * Math.max(0.3, F.media(q) - 1.4);
    c.descuido = c.rng.chance(D.torpe * 0.2);          // le pega como caiga: de aquí salen los autogoles
    c.terco = c.rng.chance(0.25 + c.valor * 0.35);     // prefiere llevarla pegada al pie
    c.bravo = c.rng.chance(rol === 'apoya' ? 0.4 : 0.05 + c.valor * 0.15); // anda buscando a quién tumbar
  }
  if (b.st === 'cae' || b.st === 'entra') { // esperar a que caiga, sin ponerse abajo
    c.meta = rol === 'cuida' ? [-q * (F.xg - 2.2), 0] : F.libre(b.st === 'entra' ? b.x - q * 2.2 : -q * 2.2, rol === 'apoya' ? 3 * c.lado : 0.8 * c.lado);
    c.quiere = !!c.obj && dist(c.obj.x, c.obj.z, s.x, s.z) < 7; c.pega = c.obj; return;
  }
  const saque = b.st === 'saque';
  if (!saque && (rol === 'cuida' || rol === 'solo') && ataja(c, q)) return;
  if (rol === 'cuida') cuida(c, q);
  else if (rol === 'apoya') apoya(c, q);
  else ataca(c, q, false);
}

/** ¿Viene un tiro a mi portería? Correr (o aventarse) a donde va a cruzar. */
function ataja(c, q) {
  const F = c.m.fut, b = F.b, s = c.s, D = c.D, gx = -q * (F.xg - 0.7);
  if (b.vx * q > -3.2) return false;
  const t = (gx - b.x) / b.vx; if (t < 0 || t > 1.5) return false;
  let z = b.z + b.vz * t; if (Math.abs(z) > F.esc.hd - 0.8) z = Math.sign(z) * 2 * (F.esc.hd - 0.8) - z; // una banda
  const mb = F.media(-q); if (Math.abs(z) > mb + 0.6) return false;
  const v = hyp(b.vx, b.vz); if (v > 11 && c.t < (c.susto || 0)) return false;
  if (!(c.visT > c.t - 0.6)) { c.visT = c.t; c.reaT = c.t + D.reaction * c.rng.range(0.6, 1.3); c.adivina = c.rng.bell() * D.aimError * 3.2; } else c.visT = c.t;
  if (c.t < c.reaT) return false;
  z = clamp(z + c.adivina, 0.4 - mb, mb - 0.4);
  // meterse en la línea del balón lo más adelante que alcance
  const ux = b.vx / v, uz = b.vz / v, ad = clamp((s.x - b.x) * ux + (s.z - b.z) * uz, 0.5, v * t), px = b.x + ux * ad, pz = b.z + uz * ad;
  const cerca = dist(px, pz, s.x, s.z), ta = ad / v, llega = cerca / PT.speed < ta;
  c.meta = llega && Math.abs(px) < F.xg ? [px, pz] : [gx, z];
  // si voy corriendo de espaldas detrás del balón, primero hay que rebasarlo: tocarlo así es autogol
  const atras = (s.x - b.x) * q > -0.15;
  if (atras) { const k = Math.sign(s.z - b.z) || c.lado; c.meta = [clamp(b.x + b.vx * 0.35 - q * 1.2, -F.xg + 0.4, F.xg - 0.4), clamp(b.z + b.vz * 0.35 + k * (PIE + 0.3), -F.esc.hd + 0.6, F.esc.hd - 0.6)]; c.correr = true; c.pega = null; return true; }
  c.pega = b; c.derechito = true;
  const falta = dist(c.meta[0], c.meta[1], s.x, s.z);
  c.vuela = falta > 0.9 && falta / PT.speed > t - 0.12 && t < 0.75;
  if (s.hasCap && dist(b.x, b.z, s.x, s.z) > 2.6 && (b.x - s.x) * q > 0) c.tiroB = 0.35; // gorrazo al balón para pararlo
  return true;
}

function cuida(c, q) {
  const F = c.m.fut, b = F.b, s = c.s, D = c.D, gx = -q * F.xg, d = dist(b.x, b.z, gx, 0);
  const mia = dist(b.x, b.z, s.x, s.z), otro = cercano(c, b.x, b.z);
  // está cerca y llego primero: a despejar
  if (d < 5.2 + c.valor * 1.6 && (mia < otro + 1.2 || d < 3.4)) { ataca(c, q, true); return; }
  if (d < 4 && (s.x - b.x) * q > 0.2) { ataca(c, q, true); return; } // se le coló: a sacarla de la raya
  const k = clamp((d - 3) / 12, 0, 1), sale = 1.15 + k * (1.6 + c.valor * 1.8), l = d || 1;
  c.meta = [gx + (b.x - gx) / l * sale + q * 0.2, clamp((b.z) / l * sale * 1.15, 0.5 - F.media(-q), F.media(-q) - 0.5)];
  // desde la portería también se juega a gorrazos
  const o = c.obj, od = o ? dist(o.x, o.z, s.x, s.z) : 99;
  if (od < 2.8 && c.bravo) c.pega = o;
  if (s.hasCap) {
    const a = Math.atan2(b.z - s.z, b.x - s.x);
    if (mia < 9 && Math.cos(a) * q > 0.35 && c.m.esc.los(s.x, s.z, b.x, b.z)) c.tiroB = 1;
    else if (od < 7.5 && c.bravo) c.quiere = true;
  }
}

function apoya(c, q) {
  const m = c.m, F = m.fut, b = F.b, s = c.s, D = c.D;
  if (!(c.t < c.abreT) || !c.sitio) { // desmarcarse: adelante del balón y del otro lado
    c.abreT = c.t + c.rng.range(0.9, 1.8);
    const lado = Math.abs(b.z) > 1 ? -Math.sign(b.z) : c.lado, x = clamp(b.x + q * c.rng.range(0.5, 5.5), -F.xg + 2.5, F.xg - 2.2);
    c.sitio = F.libre(x, lado * c.rng.range(1.6, 4.2));
  }
  c.meta = c.sitio;
  const mia = dist(b.x, b.z, s.x, s.z);
  if (mia < 2.6) { ataca(c, q, false); return; }
  // rival que estorba: el más cercano al balón
  let o = null, bd = 1e9;
  for (const p of m.state.players) if (p.alive && p.team !== s.team && p.invuln <= 0.3) { const e = dist(p.x, p.z, b.x, b.z) * 0.6 + dist(p.x, p.z, s.x, s.z) * 0.7; if (e < bd) { bd = e; o = p; } }
  if (o && c.bravo) { c.obj = o; c.quiere = true; if (dist(o.x, o.z, s.x, s.z) < 3) c.pega = o; }
  if (s.hasCap && c.rng.chance(D.rate * 0.35)) { const u = patada(c, q, false); if (u && derecho(c, u) > 0.93) { c.tiroB = 0.8; c.futU = u; } }
}

/** Distancia del rival vivo más cercano a un punto. */
function cercano(c, x, z) { let d = 99; for (const p of c.m.state.players) if (p.alive && p.team !== c.s.team) d = Math.min(d, dist(p.x, p.z, x, z)); return d; }

/** Qué tan derecho saldría el balón hacia u si le pego desde aquí (1 = perfecto). */
function derecho(c, u) { const b = c.m.fut.b, s = c.s, dx = b.x - s.x, dz = b.z - s.z, d = hyp(dx, dz) || 1; return dx / d * u.x + dz / d * u.z; }

/**
 * Hacia dónde conviene mandar el balón: de 16 rumbos, el que más acerca al gol contando el rodeo
 * que hay que dar para ponerse detrás. despeja = basta con alejarlo de mi portería.
 */
export function patada(c, q, despeja) {
  const m = c.m, F = m.fut, M = F.mapa, b = F.b, s = c.s, e = m.esc, gol = M.gol[q > 0 ? 1 : 0].d, mio = M.gol[q > 0 ? 0 : 1].d;
  const t = Math.min(0.6, dist(b.x, b.z, s.x, s.z) / PT.speed * 0.6) * Math.min(1, c.D.lead + 0.15), hx = e.hw - FUT.r, hz = e.hd - FUT.r;
  const x = clamp(b.x + b.vx * t, -hx, hx), z = clamp(b.z + b.vz * t, -hz, hz), k0 = M.cel(x, z), d0 = Math.min(gol[k0], 80), m0 = Math.min(mio[k0], 80);
  let best = null, bs = -1e9;
  const prueba = (ux, uz, tiro) => {
    const px = x - ux * (PIE + 0.2), pz = z - uz * (PIE + 0.2);
    if (e.holgura(px, pz) < 0.48 || e.orilla(px, pz) < 0.25) return;
    let l = 0, fx = x, fz = z; const tope = tiro ? 0 : 4.5;
    while (l < tope && F.rueda(fx, fz, fx + ux * 0.5, fz + uz * 0.5)) { fx += ux * 0.5; fz += uz * 0.5; l += 0.5; }
    let sc;
    if (tiro) sc = 9 + Math.max(0, 9 - Math.abs(q * F.xg - x)) * 0.6; else {
      const k = M.cel(fx, fz);
      sc = (d0 - Math.min(gol[k], 80)) * 0.5 * (despeja ? 0.6 : 1) + (Math.min(mio[k], 80) - m0) * (despeja ? 0.55 : 0.12);
      if (l < 1) sc -= 2.5;
      if (e.voids.length && l < tope && e.enVacio(fx + ux * 0.9, fz + uz * 0.9) >= 0) sc -= 3; // se va por el hueco
      if (ux * q < -0.5 && Math.abs(z + uz / Math.abs(ux) * Math.abs(-q * F.xg - x)) < 2.6 && !c.descuido) sc -= 12; // para allá está mi portería
      for (const p of m.state.players) if (p.alive && p.team !== s.team) { const ax = p.x - x, az = p.z - z, ad = ax * ux + az * uz; if (ad > 0.6 && ad < 4 && Math.abs(-ax * uz + az * ux) < 0.9) sc -= 1.2; }
    }
    // rodeo: caminar hasta quedar detrás sin atravesar el balón
    const dx = x - s.x, dz = z - s.z, d = hyp(dx, dz) || 0.01, al = (dx * ux + dz * uz) / d;
    sc -= dist(px, pz, s.x, s.z) * 0.45 + (al < 0.2 ? 1.6 * (0.2 - al) : 0);
    if (c.futU) sc += (c.futU.x * ux + c.futU.z * uz) * 0.9;
    sc += c.rng.next() * c.D.aimError * 3;
    if (sc > bs) { bs = sc; best = { x: ux, z: uz, tiro, bx: x, bz: z }; }
  };
  for (let k = 0; k < N; k++) prueba(CX[k], CZ[k], false);
  const gx = q * (F.xg + 0.3), ax = gx - x, az = c.futZ - z, l = hyp(ax, az) || 1;
  if (l < 15 && F.rueda(x, z, q * (F.xg - 0.3), z + az * ((q * (F.xg - 0.3) - x) / ax))) prueba(ax / l, az / l, true);
  return best;
}

function ataca(c, q, despeja) {
  const m = c.m, F = m.fut, b = F.b, s = c.s, D = c.D, e = m.esc;
  const u = patada(c, q, despeja);
  if (!u) { c.meta = [b.x - q * 1.6, b.z]; c.pega = derecho(c, { x: q, z: 0 }) > 0 ? b : null; c.futU = null; return; }
  c.futU = u;
  const er = c.futErr * (u.tiro ? 0.55 : 0.8), cs = Math.cos(er), sn = Math.sin(er), ux = u.x * cs - u.z * sn, uz = u.x * sn + u.z * cs;
  const dx = u.bx - s.x, dz = u.bz - s.z, d = hyp(dx, dz) || 0.01, al = (dx * ux + dz * uz) / d;
  const pide = despeja ? 0.35 : c.descuido ? 0.15 : u.tiro ? 0.86 : 0.72;
  const o = c.obj, od = o ? dist(o.x, o.z, s.x, s.z) : 99;
  if (al > pide) {
    c.derechito = true;
    if (d < 3.4) c.meta = [u.bx + ux * 1.4, u.bz + uz * 1.4]; // encarrerado: que lo empuje con el cuerpo
    else c.meta = [u.bx - ux * (PIE + 0.1), u.bz - uz * (PIE + 0.1)];
    c.pega = u.tiro || despeja || !c.terco || cercano(c, b.x, b.z) < 2.2 ? b : null;
    if (s.hasCap && d > 1.9 && d < 9 && al > (u.tiro ? 0.93 : 0.88) && e.los(s.x, s.z, b.x, b.z)) c.tiroB = u.tiro ? 1 : 0.7;
    c.correr = d > 4.5; c.patea = d < 2.6 && !s.hasCap && s.dashCd <= 0 && (u.tiro || despeja);
  } else {
    // darle la vuelta sin empujarlo para el lado malo
    const lat = -(s.x - u.bx) * uz + (s.z - u.bz) * ux; let lado = Math.abs(lat) > 0.15 ? Math.sign(lat) : c.lado;
    const punto = (k) => { const w = al < 0.1 ? 1 : 0.35; return [u.bx - uz * k * (PIE + 0.55) * w - ux * (al < 0.1 ? 0.35 : PIE + 0.35), u.bz + ux * k * (PIE + 0.55) * w - uz * (al < 0.1 ? 0.35 : PIE + 0.35)]; };
    let p = punto(lado); if (e.holgura(p[0], p[1]) < 0.5 || e.orilla(p[0], p[1]) < 0.3) { const p2 = punto(-lado); if (e.holgura(p2[0], p2[1]) >= 0.5 && e.orilla(p2[0], p2[1]) >= 0.3) p = p2; }
    c.meta = p; c.correr = d > 5;
    if (c.descuido && d < 2.4) c.pega = b;
  }
  // el rival que llega primero se lleva su gorrazo
  if (!c.tiroB && o && s.hasCap && od < 7 && c.bravo && dist(o.x, o.z, b.x, b.z) < 3.2 && d > 2.4) c.quiere = true;
  if (o && c.bravo && od < 1.9 && dist(o.x, o.z, b.x, b.z) < 2.6) c.pega = o;
}

/** Gorrazo al balón: carga, corrige y suelta cuando de verdad va para donde quiere. true = manos ocupadas. */
export function tiraBalon(c, o) {
  const m = c.m, F = m.fut, b = F.b, s = c.s, D = c.D;
  const mio = c.carga && c.modoTiro === 'balon';
  if (!s.hasCap) { if (mio) c.carga = 0; return false; }
  if (!mio) {
    if (c.carga || !c.tiroB || c.t < c.sigTiro) return false;
    c.carga = c.tiroB; c.modoTiro = 'balon'; c.cargaT = 0; c.tv = null; c.err = c.rng.bell() * D.aimError * 0.45;
  }
  o.fire = true; c.cargaT += DT;
  const d = dist(b.x, b.z, s.x, s.z), f = c.constructor.vuelo(Math.max(0.8, d - b.r), Math.max(CT.tapCharge, s.charge)) * D.lead;
  const tx = b.x + b.vx * f, tz = b.z + b.vz * f, a = Math.atan2(tz - s.z, tx - s.x);
  if (c.cargaT <= DT * 1.5) c.apunta = angHacia(s.aim, a, 1.2);
  c.apunta = angHacia(c.apunta, a + c.err, D.turn * DT);
  c._pon(o, c.apunta);
  if (c.cargaT < Math.max(0.07, c.carga * CT.chargeTime) || Math.abs(angDelta(c.apunta, a + c.err)) > 0.09) return true;
  const q = F.dir(s.team), u = c.futU, bien = u ? Math.cos(a) * u.x + Math.sin(a) * u.z > (u.tiro ? 0.94 : 0.86) : Math.cos(a) * q > 0.3;
  const paraca = Math.cos(a) * q < -0.4; // para allá está mi portería
  if (((!bien && c.cargaT < 1.1) || (paraca && !c.descuido && c.cargaT < 2.4)) || (d > 9.5 && c.cargaT < 1.6)) return true;
  o.fire = false; c.carga = 0; c.tiroB = 0;
  c.sigTiro = c.t + 0.2 + c.rng.range(0.25, 0.9) / Math.max(0.5, D.rate);
  return true;
}

/** ¿Pegarle desde aquí lo mandaría a mi propia portería? (el descuidado ni se fija) */
export function paraMiPorteria(c) {
  const F = c.m.fut, b = F.b, s = c.s, q = F.dir(s.team), dx = b.x - s.x, dz = b.z - s.z;
  if (c.descuido || dx * q > -0.2) return false;
  return Math.abs(b.z + dz / Math.abs(dx) * Math.abs(-q * F.xg - b.x)) < F.media(-q) + 0.6;
}

/** Dash para atajar o para patear cuando no trae gorra. */
export function dashFut(c, o) {
  const s = c.s, F = c.m.fut, b = F.b;
  if (s.dashCd > 0 || c.carga || o.dash) return;
  if (c.vuela && c.meta) {
    const dx = c.meta[0] - s.x, dz = c.meta[1] - s.z, l = hyp(dx, dz) || 1;
    if (c._dashSeguro(dx / l, dz / l, 2)) { o.dash = true; c.ux = dx / l; c.uz = dz / l; c.vuela = false; }
  } else if (c.patea && c.futU && dist2(b.x, b.z, s.x, s.z) < 6.5 && derecho(c, c.futU) > 0.85 && c.rng.chance(0.1)) {
    const dx = b.x - s.x, dz = b.z - s.z, l = hyp(dx, dz) || 1;
    if (c._dashSeguro(dx / l, dz / l, 2.4)) { o.dash = true; c.ux = dx / l; c.uz = dz / l; c.patea = false; }
  }
}
