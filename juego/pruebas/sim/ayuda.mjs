// Ayudas compartidas de las pruebas de la simulación.
import assert from 'node:assert/strict';
import { createMatch, ARENAS, ARENA_IDS, MODES, NIVELES, TUNING } from '../../src/sim/index.js';

export const DT = 1 / 60;
export const QUIETO = { mx: 0, mz: 0, ax: 0, az: 0, fire: false, dash: false, hit: false, call: false };
export const inp = (o = {}) => ({ ...QUIETO, ...o });
export const bots = (n, difficulty = 'normal', team = null) => Array.from({ length: n }, (_, i) => ({ kind: 'bot', difficulty: Array.isArray(difficulty) ? difficulty[i % difficulty.length] : difficulty, team: team ? team(i) : undefined }));
export const humanos = (n, team = null) => Array.from({ length: n }, (_, i) => ({ kind: 'human', team: team ? team(i) : undefined }));

/** Partida con humanos ya en juego (sin cuenta) y colocados donde se pida: pos = [[x,z],…]. */
export function lista(cfg = {}, pos = []) {
  const m = createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 5, intro: 0, slots: humanos(cfg.n || 2, cfg.equipo || null), rules: { powerUps: false, ...(cfg.rules || {}) }, ...cfg });
  let k = 0;
  while (m.state.phase !== 'play' && k++ < 600) m.step(null);
  assert.equal(m.state.phase, 'play');
  pos.forEach((p, i) => { if (p) pon(m, i, p[0], p[1], p[2]); });
  for (const p of m.state.players) p.invuln = 0;
  m.takeEvents();
  return m;
}
export function pon(m, i, x, z, face = null) {
  const s = m.state.players[i];
  s.x = x; s.z = z; s.vx = s.vz = 0;
  if (face !== null) s.face = s.aim = face;
}
/** Corre `n` ticks con entradas fijas (o función del tick) y junta los eventos. */
export function corre(m, n, entradas = null) {
  const ev = [];
  for (let k = 0; k < n; k++) {
    m.step(typeof entradas === 'function' ? entradas(k, m) : entradas);
    for (const e of m.takeEvents()) { e.k = k; ev.push(e); }
  }
  return ev;
}
export const de = (ev, e) => ev.filter((x) => x.e === e);

/** Revisa que el estado sea sano: sin NaN/Infinity, serializable y nadie adentro de un muro. */
export function revisa(m, donde = '') {
  const S = m.state, R = TUNING.player.radius;
  const ve = (o, ruta) => {
    for (const k in o) {
      const v = o[k];
      if (typeof v === 'number') { if (!Number.isFinite(v)) assert.fail(`${donde}: ${ruta}.${k} = ${v} (tick ${S.tick})`); } else if (v && typeof v === 'object' && k !== 'cells' && k !== 'dirty') ve(v, `${ruta}.${k}`);
      else if (v === undefined || typeof v === 'function') assert.fail(`${donde}: ${ruta}.${k} es ${typeof v}`);
    }
  };
  ve(S, 'state');
  const dentro = (o, r, quien) => {
    const p = { x: o.x, z: o.z }, tags = m.esc.tags;
    m.esc.tags = []; m.esc.resolve(p, r); m.esc.tags = tags; // los muros de Grafiti salen encima de la gente y la empujan con calma
    const d = Math.hypot(p.x - o.x, p.z - o.z);
    if (d > 0.14) assert.fail(`${donde}: ${quien} metido ${d.toFixed(2)} m en un muro (${o.x.toFixed(2)}, ${o.z.toFixed(2)}) tick ${S.tick}`);
  };
  if (S.phase === 'play') {
    for (const p of S.players) if (p.alive) dentro(p, R, `jugador ${p.i}`);
    for (const F of m.F) if (F.s.alive && !F.def.y && F.s.act !== 'nace') dentro(F.s, F.def.r, `enemigo ${F.s.type}`);
    if (S.boss && S.boss.hp > 0 && S.boss.y < 0.1) dentro(S.boss, S.boss.r, `jefe ${S.boss.type}`);
  }
}
export { createMatch, ARENAS, ARENA_IDS, MODES, NIVELES, TUNING, assert };
