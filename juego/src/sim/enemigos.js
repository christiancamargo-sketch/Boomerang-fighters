// ─────────────────────────────────────────────────────────────
// ENEMIGOS GENERIK. Todos usan los mismos actos para que la vista los anime igual:
//   nace (0.8 s, inofensivo) → camina → avisa (telégrafo) → ataca → recupera → camina…
//   aturdido (golpeado o estrellado) · esquiva (clon) · ko (alive=false, 0.5 s y desaparece)
// actT = segundos que lleva el acto; actDur = cuánto dura (0 = indefinido).
// ─────────────────────────────────────────────────────────────
import { DT, clamp, hyp, dist, dist2, angDelta, angHacia, baja } from './mate.js';
import { TUNING, FOES, JEFE_ID } from './datos.js';
import { ruta, caminable } from './navega.js';

const PT = TUNING.player;

export function crearEnemigo(m, type, x, z, extra = {}) {
  const def = FOES[type];
  if (!def) throw new Error(`Enemigo desconocido: ${type}`);
  const s = {
    id: m.nextFoe++, type, x, z, y: def.y || 0, vx: 0, vz: 0, face: Math.atan2(-z, -x), alive: true,
    hp: def.hp, maxHp: def.hp, act: 'nace', actT: 0, actDur: extra.nace ?? TUNING.stage.foeSpawn,
    hasCap: type === 'copia' || type === 'clon', stun: 0, invuln: 0, of: extra.of ?? -1,
  };
  const F = {
    s, def, golpe: 0, creditBy: -1, creditT: 0, push: 0, pushX: 0, pushZ: 0,
    descanso: m.rng.range(0.3, 1.1), ang: 0, tele: null, cap: null, capT: 0, ladoT: 0, lado: m.rng.int(2) ? 1 : -1,
    camino: null, caminoT: m.rng.next() * 0.4, directo: true, presaI: null, presaT: 0, esqCap: null, esqT: 0, esqX: 0, esqZ: 0, golpeo: 0,
    nivel: extra.nivel ?? 1, meta: extra.meta || null, valor: def.value, dist: 0,
    empujon(dx, dz, d, by) {
      if (s.act === 'nace') return;
      F.push = PT.shoveTime; F.pushX = dx * d / PT.shoveTime; F.pushZ = dz * d / PT.shoveTime;
      F.creditBy = by; F.creditT = TUNING.void.credit;
      cancela(m, F);
      acto(F, 'aturdido', 0.55);
      s.stun = 0.55;
    },
  };
  m.F.push(F); m.state.foes.push(s);
  m.emit('foeSpawn', { id: s.id, type, x, z });
  return F;
}

function acto(F, act, dur = 0) { F.s.act = act; F.s.actT = 0; F.s.actDur = dur; }

function cancela(m, F) { if (F.tele) { m.quitaAviso(F.tele); F.tele = null; } }

/** Resultado: 'ko' | 'dano' | 'bloqueo' | 'nada'. */
export function golpeaEnemigo(m, F, h) {
  const s = F.s;
  if (!s.alive || s.act === 'nace' || (s.invuln > 0 && !h.area)) return 'nada';
  if (s.type === 'escudo' && !h.area && s.act !== 'aturdido') {
    // de frente no entra nada, salvo lo que viene de regreso, de banda o devuelto
    const frente = Math.abs(angDelta(s.face, Math.atan2(h.z - s.z, h.x - s.x))) < F.def.half;
    if (frente && (h.causa === 'gorrazo' || h.causa === 'tiraje' || h.causa === 'zaz')) {
      s.invuln = 0.2;
      m.emit('foeBlock', { id: s.id, x: s.x, z: s.z, by: h.by });
      return 'bloqueo';
    }
  }
  s.hp -= h.causa === 'teLaRegreso' || h.area ? 2 : 1;
  if (s.hp > 0) {
    s.invuln = 0.45;
    cancela(m, F); acto(F, 'aturdido', 0.6); s.stun = 0.6;
    if (h.by >= 0) { F.creditBy = h.by; F.creditT = TUNING.void.credit; }
    m.emit('foeHit', { id: s.id, type: s.type, by: h.by, hp: s.hp, x: s.x, z: s.z });
    return 'dano';
  }
  mataEnemigo(m, F, h.by, h.causa, h.vx, h.vz);
  return 'ko';
}

export function mataEnemigo(m, F, by, causa, kx = 0, kz = 0) {
  const s = F.s;
  if (!s.alive) return;
  cancela(m, F);
  s.alive = false; s.hp = 0; s.vx = s.vz = 0; s.stun = 0;
  acto(F, 'ko', 0.5);
  if (by >= 0 && by < m.n) { const p = m.state.players[by]; p.kos++; p.score += Math.round(F.valor * 10); }
  const l = hyp(kx, kz) || 1;
  m.emit('foeKo', { id: s.id, type: s.type, by, cause: causa, x: s.x, z: s.z, dx: kx / l, dz: kz / l });
  if (m.state.phase === 'play') m.state.freeze = Math.max(m.state.freeze, TUNING.round.freezeFoe);
  if (m.etapa) m.etapa.cayoEnemigo(F, by, causa);
}

export function tickEnemigos(m) {
  const S = m.state, play = S.phase === 'play';
  let atacando = 0;
  for (const F of m.F) if (F.s.act === 'avisa' || F.s.act === 'ataca') atacando++;
  const cupo = 1 + m.n + (m.etapa ? m.etapa.cupoExtra : 0);
  for (let k = m.F.length - 1; k >= 0; k--) {
    const F = m.F[k], s = F.s;
    s.actT += DT;
    if (!s.alive) { if (s.actT >= s.actDur) { m.F.splice(k, 1); S.foes.splice(k, 1); } continue; }
    if (!play) { s.vx = s.vz = 0; continue; }
    s.invuln = baja(s.invuln); s.stun = baja(s.stun);
    F.creditT = baja(F.creditT); if (F.creditT <= 0) F.creditBy = -1;
    if (s.act === 'nace') { if (s.actT >= s.actDur) acto(F, 'camina'); continue; }
    recuperaGorra(m, F);
    if (F.push > 0) { s.vx = F.pushX; s.vz = F.pushZ; F.push = baja(F.push); }
    else {
      if (F.pushX || F.pushZ) { F.pushX = F.pushZ = 0; s.vx = s.vz = 0; }
      const antes = s.act;
      piensa(m, F, atacando < cupo);
      if (s.act === 'avisa' && antes !== 'avisa') atacando++;
    }
    if (!s.alive) continue;
    const fx = s.x, fz = s.z;
    s.x += s.vx * DT; s.z += s.vz * DT;
    if (F.def.y) { // vuela: solo lo detienen los muros del cuarto
      const hw = m.esc.hw - F.def.r, hd = m.esc.hd - F.def.r;
      s.x = clamp(s.x, -hw, hw); s.z = clamp(s.z, -hd, hd);
      continue;
    }
    m.peligros.arrastra(s, false);
    const choco = m.esc.resolve(s, F.def.r);
    if (s.type === 'caja' && s.act === 'ataca' && choco) {
      const v = hyp((s.x - fx) / DT, (s.z - fz) / DT);
      if (v < F.def.charge * 0.6) { acto(F, 'aturdido', 1.3); s.stun = 1.3; s.vx = s.vz = 0; m.emit('foeCrash', { id: s.id, x: s.x, z: s.z }); }
    }
    if (F.push <= 0 && m.esc.voids.length) {
      const v = m.esc.enVacio(s.x, s.z, 0.1);
      if (v >= 0) { m.emit('fall', { v: s.id, x: s.x, z: s.z, kind: 'vacio' }); mataEnemigo(m, F, F.creditT > 0 ? F.creditBy : -1, 'vacio'); }
    }
  }
  // que no se encimen
  for (let i = 0; i < m.F.length; i++) for (let j = i + 1; j < m.F.length; j++) {
    const A = m.F[i], B = m.F[j], a = A.s, b = B.s;
    if (!a.alive || !b.alive || !!A.def.y !== !!B.def.y || a.act === 'nace' || b.act === 'nace') continue;
    const r = A.def.r + B.def.r + 0.1, dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    const d = Math.sqrt(d2) || 1, k = (r - d) / 2 * 0.5;
    a.x -= dx / d * k; a.z -= dz / d * k; b.x += dx / d * k; b.z += dz / d * k;
    if (!A.def.y) { m.esc.resolve(a, A.def.r); m.esc.resolve(b, B.def.r); }
  }
}

/** Los que lanzan gorra la atrapan al volver; si la perdieron, les sale otra al rato. */
function recuperaGorra(m, F) {
  const s = F.s;
  if (F.def.capSpeed === undefined || s.hasCap) return;
  F.capT += DT;
  const C = F.cap;
  if (C && C.viva) {
    if (C.s.owner !== s.id) { F.cap = null; return; }
    if ((C.s.st === 'return' || C.s.st === 'recall') && dist2(C.s.x, C.s.z, s.x, s.z) < 1.1) { C.s.st = 'ground'; C.fade = 99; s.hasCap = true; }
    return;
  }
  if (F.capT > 1.6) s.hasCap = true;
}

/** A quién ataca: el jugador más cercano, o el objeto del nivel si le toca. */
function presa(m, F) {
  F.presaT -= DT;
  const ok = F.presaI && F.presaI.alive !== false && (F.presaI.hp === undefined || F.presaI.hp > 0);
  if (ok && F.presaT > 0) return F.presaI;
  F.presaT = 0.7;
  const s = F.s;
  let best = null, bd = 1e9;
  for (const p of m.state.players) if (p.alive) { const d = dist(p.x, p.z, s.x, s.z) - (p === F.presaI ? 1.5 : 0); if (d < bd) { bd = d; best = p; } }
  if (F.meta && m.etapa && m.etapa.valioso) {
    const v = m.etapa.valioso, d = dist(v.x, v.z, s.x, s.z) - 3;
    if (v.hp > 0 && (F.meta === 'prop' || d < bd)) best = v;
  }
  F.presaI = best;
  return best;
}

/** Camina hacia un punto rodeando lo que estorbe. */
export function andar(m, F, gx, gz, vel, volando = false) {
  const s = F.s;
  let tx = gx, tz = gz;
  if (!volando) {
    F.caminoT -= DT;
    if (F.caminoT <= 0) {
      F.caminoT = 0.35;
      F.directo = caminable(m.esc, s.x, s.z, gx, gz);
      F.camino = F.directo ? null : ruta(m.esc, s.x, s.z, gx, gz);
    }
    if (!F.directo && F.camino && F.camino.length) {
      if (F.camino.length > 1 && dist2(F.camino[0][0], F.camino[0][1], s.x, s.z) < 0.4) F.camino.shift();
      tx = F.camino[0][0]; tz = F.camino[0][1];
    }
  }
  const dx = tx - s.x, dz = tz - s.z, d = hyp(dx, dz);
  const k = 1 - Math.exp(-9 * DT), v = d > 0.15 ? vel : 0;
  let wx = d > 1e-4 ? dx / d * v : 0, wz = d > 1e-4 ? dz / d * v : 0;
  // espera a que pase el láser, la prensa o la cabra
  if (!volando && v > 0 && m.peligros.riesgo(s.x + dx / d * 0.9, s.z + dz / d * 0.9, 0.3) > 0 && m.peligros.riesgo(s.x, s.z, 0.3) === 0) { wx = wz = 0; }
  s.vx += (wx - s.vx) * k; s.vz += (wz - s.vz) * k;
  return d;
}

function frena(s) { const k = Math.exp(-12 * DT); s.vx *= k; s.vz *= k; }

function piensa(m, F, puede) {
  const s = F.s, D = F.def, dif = m.dif, rit = m.etapa ? m.etapa.ritmo : 1;
  F.descanso -= DT;
  if (s.act === 'aturdido') { frena(s); if (s.actT >= s.actDur) { acto(F, 'camina'); F.descanso = Math.max(F.descanso, 0.35); } return; }
  if (s.act === 'recupera') { frena(s); if (s.actT >= s.actDur) acto(F, 'camina'); return; }
  const t = presa(m, F);
  if (!t) { frena(s); if (s.act !== 'camina') { cancela(m, F); acto(F, 'camina'); } return; }
  const dx = t.x - s.x, dz = t.z - s.z, d = hyp(dx, dz) || 0.01, a = Math.atan2(dz, dx);
  F.dist = d;
  const vel = D.speed * dif.speed * (0.9 + 0.1 * rit);
  const wind = (D.wind * dif.tele) / (0.75 + 0.25 * rit);
  const listo = puede && F.descanso <= 0;
  const descansa = () => { F.descanso = m.rng.range(D.rest[0], D.rest[1]) * dif.rest / rit; };

  switch (s.type) {
    case 'copia': {
      if (s.act === 'camina') {
        s.face = angHacia(s.face, a, 6 * DT);
        F.ladoT -= DT; if (F.ladoT <= 0) { F.lado = -F.lado; F.ladoT = m.rng.range(1.2, 2.6); }
        const ve = m.esc.los(s.x, s.z, t.x, t.z, 0.35);
        if (d > D.range - 1.5 || !ve) andar(m, F, t.x, t.z, vel);
        else if (F.quieto) frena(s);
        else { const r = d < 3.5 ? -1.4 : 0; andar(m, F, s.x - dz / d * F.lado * 1.6 + dx / d * r, s.z + dx / d * F.lado * 1.6 + dz / d * r, vel * 0.7); }
        if (listo && s.hasCap && d < D.range && ve) { F.ang = a; avisa(m, F, wind, { kind: 'line', len: Math.min(8, d + 2.5), w: 0.7 }); }
      } else if (s.act === 'avisa') {
        frena(s);
        if (s.actT < s.actDur * 0.6) { F.ang = angHacia(F.ang, a, 3.2 * DT); if (F.tele) { F.tele.s.ang = F.ang; F.tele.s.x = s.x; F.tele.s.z = s.z; } }
        s.face = F.ang;
        if (s.actT >= s.actDur) { lanzaGris(m, F, F.ang, D.capSpeed * (0.9 + 0.1 * rit), 0.78); acto(F, 'recupera', 0.45); descansa(); }
      }
      return;
    }
    case 'caja': {
      if (s.act === 'camina') {
        s.face = angHacia(s.face, a, 5 * DT);
        andar(m, F, t.x, t.z, d < 2.2 ? vel * 0.3 : vel);
        if (listo && d < D.range && m.esc.los(s.x, s.z, t.x, t.z, 0.5) && caminable(m.esc, s.x, s.z, t.x, t.z, true)) { F.ang = a; avisa(m, F, wind, { kind: 'line', len: D.charge * D.chargeTime + 0.5, w: 1.3 }); }
      } else if (s.act === 'avisa') {
        frena(s);
        if (s.actT < s.actDur * 0.55) { F.ang = angHacia(F.ang, a, 3 * DT); if (F.tele) { F.tele.s.ang = F.ang; F.tele.s.x = s.x; F.tele.s.z = s.z; } }
        s.face = F.ang;
        if (s.actT >= s.actDur) acto(F, 'ataca', D.chargeTime);
      } else {
        s.vx = Math.cos(F.ang) * D.charge; s.vz = Math.sin(F.ang) * D.charge;
        atropella(m, F, D.r + TOCA, 'embestida');
        if (s.actT >= s.actDur) { acto(F, 'recupera', 0.65); descansa(); }
      }
      return;
    }
    case 'rociador': {
      if (s.act === 'camina') {
        s.face = angHacia(s.face, a, 5 * DT);
        andar(m, F, t.x, t.z, d < 2.4 ? 0.2 : vel);
        if (listo && d < D.range && m.esc.los(s.x, s.z, t.x, t.z, 0.2)) { F.ang = a; avisa(m, F, wind, { kind: 'cone', len: D.len, w: D.half * 2, on: D.spray }); }
      } else if (s.act === 'avisa') {
        frena(s);
        if (s.actT < s.actDur * 0.5) { F.ang = angHacia(F.ang, a, 2.4 * DT); if (F.tele) { F.tele.s.ang = F.ang; F.tele.s.x = s.x; F.tele.s.z = s.z; } }
        s.face = F.ang;
        if (s.actT >= s.actDur) {
          acto(F, 'ataca', D.spray); F.tele = null;
          for (const q of [1.7, 3.5]) {
            const x = s.x + Math.cos(F.ang) * q, z = s.z + Math.sin(F.ang) * q;
            if (Math.abs(x) < m.esc.hw - 0.5 && Math.abs(z) < m.esc.hd - 0.5) m.nuevoCharco(x, z, q < 2 ? 1 : 1.5, s.id, 'gray', 4.5);
          }
        }
      } else {
        frena(s);
        for (const V of m.J) {
          const v = V.s;
          if (!v.alive || v.dash > 0 || v.invuln > 0) continue;
          const ex = v.x - s.x, ez = v.z - s.z, e = hyp(ex, ez);
          if (e < D.len && Math.abs(angDelta(F.ang, Math.atan2(ez, ex))) < D.half + 0.1) {
            if (v.power) { v.power = null; m.emit('powerLost', { i: V.i, x: v.x, z: v.z }); }
            v.slow = Math.max(v.slow, 1.8);
          }
        }
        if (s.actT >= s.actDur) { acto(F, 'recupera', 0.7); descansa(); }
      }
      return;
    }
    case 'escudo': {
      if (s.act === 'camina') {
        s.face = angHacia(s.face, a, D.turn * DT); // gira lento: hay que rodearlo
        andar(m, F, t.x, t.z, d < 1.8 ? 0.2 : vel);
        if (listo && d < D.range && Math.abs(angDelta(s.face, a)) < 0.4 && m.esc.los(s.x, s.z, t.x, t.z, 0.4)) { F.ang = a; avisa(m, F, wind, { kind: 'line', len: D.lunge * D.lungeTime + 0.7, w: 1.4 }); }
      } else if (s.act === 'avisa') {
        frena(s); s.face = angHacia(s.face, F.ang, 6 * DT);
        if (F.tele) { F.tele.s.x = s.x; F.tele.s.z = s.z; }
        if (s.actT >= s.actDur) acto(F, 'ataca', D.lungeTime);
      } else {
        s.vx = Math.cos(F.ang) * D.lunge; s.vz = Math.sin(F.ang) * D.lunge; s.face = F.ang;
        atropella(m, F, D.r + TOCA, 'zaz');
        if (s.actT >= s.actDur) { acto(F, 'recupera', 1.0); descansa(); }
      }
      return;
    }
    case 'dron': {
      const alto = s.act === 'recupera' ? 1.0 : D.y;
      s.y += (alto - s.y) * Math.min(1, DT * 6);
      if (s.act === 'camina') {
        s.face = angHacia(s.face, a, 6 * DT);
        andar(m, F, t.x + (t.vx || 0) * 0.35, t.z + (t.vz || 0) * 0.35, vel, true);
        if (listo && d < D.range) avisa(m, F, wind, { kind: 'circle', r: D.stamp, letal: true, causa: 'sello' });
      } else if (s.act === 'avisa') {
        frena(s);
        if (s.actT >= s.actDur) { F.tele = null; acto(F, 'recupera', 0.9); descansa(); }
      } else acto(F, 'camina');
      return;
    }
    default: { // clon: pelea como jugador
      const nivel = F.nivel;
      if (s.act === 'esquiva') {
        s.vx = F.esqX * 15; s.vz = F.esqZ * 15;
        if (s.actT >= s.actDur) { acto(F, 'camina'); s.vx *= 0.3; s.vz *= 0.3; }
        return;
      }
      if (s.act === 'camina') {
        if (esquiva(m, F, nivel)) return;
        s.face = angHacia(s.face, a, 9 * DT);
        F.ladoT -= DT; if (F.ladoT <= 0) { F.lado = -F.lado; F.ladoT = m.rng.range(0.7, 1.8); }
        const ve = m.esc.los(s.x, s.z, t.x, t.z, 0.3), lejos = s.hasCap ? 5.5 : 7.5;
        if (!ve && s.hasCap) andar(m, F, t.x, t.z, vel);
        else {
          const r = d > lejos + 1 ? 2 : d < lejos - 1.5 ? -2 : 0;
          andar(m, F, s.x - dz / d * F.lado * 2 + dx / d * r, s.z + dx / d * F.lado * 2 + dz / d * r, vel * (r ? 1 : 0.85));
        }
        if (d < 1.9 && s.hasCap && F.descanso < 0.6) { F.ang = a; F.golpeo = 1; avisa(m, F, 0.38 * dif.tele, { kind: 'circle', r: 1.9 }); }
        else if (listo && s.hasCap && ve && d < D.range) {
          const lead = d / D.capSpeed * (0.25 + 0.25 * nivel);
          F.ang = Math.atan2(t.z + (t.vz || 0) * lead - s.z, t.x + (t.vx || 0) * lead - s.x) + m.rng.bell() * (0.22 - 0.06 * nivel);
          F.golpeo = 0;
          avisa(m, F, wind, { kind: 'line', len: Math.min(8.5, d + 2), w: 0.6 });
        }
      } else if (s.act === 'avisa') {
        const k = Math.exp(-5 * DT); s.vx *= k; s.vz *= k;
        s.face = angHacia(s.face, F.ang, 14 * DT);
        if (F.tele) { F.tele.s.x = s.x; F.tele.s.z = s.z; }
        if (s.actT < s.actDur) return;
        if (F.golpeo) {
          m.emit('hit', { i: s.id, x: s.x, z: s.z, ang: F.ang });
          for (const V of m.J) if (V.s.alive && dist2(V.s.x, V.s.z, s.x, s.z) < 4 && Math.abs(angDelta(F.ang, Math.atan2(V.s.z - s.z, V.s.x - s.x))) < 1.1) {
            if (V.swingT > 0) { m.emit('clank', { x: (V.s.x + s.x) / 2, z: (V.s.z + s.z) / 2, a: V.i, b: s.id }); m.empujar(V, (V.s.x - s.x) / d, (V.s.z - s.z) / d, 1.5, s.id); } else m.dano(V, s.id, 'zaz', V.s.x - s.x, V.s.z - s.z);
          }
          acto(F, 'recupera', 0.5);
        } else { lanzaGris(m, F, F.ang, D.capSpeed, 0.62); acto(F, 'recupera', 0.22); }
        descansa();
      }
    }
  }
}

function avisa(m, F, dur, o) {
  const s = F.s;
  acto(F, 'avisa', dur);
  F.tele = m.aviso({ x: s.x, z: s.z, ang: F.ang, dur, by: s.id, causa: o.causa || 'jefe', letal: !!o.letal, ...o });
  if (!o.letal && !o.on) F.tele.fin = () => { F.tele = null; };
}

function lanzaGris(m, F, ang, vel, out) {
  const s = F.s, C = m._nuevaGorra(s.id, false);
  C.propia = false;
  F.tele = null;
  m._despega(C, s.x + Math.cos(ang) * 0.75, s.z + Math.sin(ang) * 0.75, Math.cos(ang) * vel, Math.sin(ang) * vel, out, null);
  s.hasCap = false; F.cap = C; F.capT = 0;
  m.emit('throw', { i: s.id, x: s.x, z: s.z, ang, charge: 0.5, power: null });
}

/** Contacto mortal de una embestida (jugadores y el objeto del nivel). */
/** Radio de contacto al embestir: un pelito más que donde los cuerpos ya se separan solos (PT.radius + r). */
export const TOCA = TUNING.player.radius + 0.07;
/** Solo atropella lo que va adelante: tocarle la espalda al que pasa no es KO. */
export const deFrente = (s, v) => (v.x - s.x) * s.vx + (v.z - s.z) * s.vz > 0;

function atropella(m, F, r, causa) {
  const s = F.s;
  for (const V of m.J) if (V.s.alive && dist2(V.s.x, V.s.z, s.x, s.z) < r * r && deFrente(s, V.s)) m.dano(V, s.id, causa, s.vx, s.vz);
  if (m.etapa) m.etapa.choqueGris(s.x, s.z, F.def.r, s.id);
}

/** El clon a veces ve venir la gorra y se quita. */
function esquiva(m, F, nivel) {
  const s = F.s;
  if (F.esqT > 0) {
    F.esqT -= DT;
    if (F.esqT <= 0) {
      const sx = s.x + F.esqX * 2.6, sz = s.z + F.esqZ * 2.6;
      if (caminable(m.esc, s.x, s.z, sx, sz)) { acto(F, 'esquiva', 0.15); m.emit('dash', { i: s.id, x: s.x, z: s.z, ang: Math.atan2(F.esqZ, F.esqX) }); return true; }
    }
    return false;
  }
  for (const C of m.C) {
    const c = C.s;
    if (c.st === 'ground' || C === F.esqCap || c.owner >= JEFE_ID) continue;
    const v2 = c.vx * c.vx + c.vz * c.vz;
    if (v2 < 9) continue;
    const rx = s.x - c.x, rz = s.z - c.z, tt = (rx * c.vx + rz * c.vz) / v2;
    if (tt < 0.1 || tt > 0.5) continue;
    const px = c.x + c.vx * tt - s.x, pz = c.z + c.vz * tt - s.z;
    if (px * px + pz * pz > 1.2) continue;
    F.esqCap = C;
    if (!m.rng.chance(F.def.dodge * (0.5 + 0.5 * nivel))) return false;
    const v = Math.sqrt(v2); let nx = -c.vz / v, nz = c.vx / v;
    if (nx * px + nz * pz > 0) { nx = -nx; nz = -nz; }
    F.esqX = nx; F.esqZ = nz; F.esqT = 0.12;
    return false;
  }
  return false;
}
