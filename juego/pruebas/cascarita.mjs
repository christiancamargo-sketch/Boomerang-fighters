// Mide Cascarita con puros bots: goles por minuto, duración, autogoles, equilibrio de lados y balones atorados.
//   node pruebas/cascarita.mjs [partidas por arena=40] [jugadores=4|mezcla] [dificultad=normal|mezcla] [arena]
import { Partida } from '../src/sim/partida.js';
import { ARENA_IDS as ORDEN_ARENAS } from '../src/sim/index.js';

const [N = 40, J = 'mezcla', DIF = 'normal', SOLO] = process.argv.slice(2);
const DIFS = ['facil', 'normal', 'dificil', 'experto'];

export function juega({ arena, seed, n, dif, tope = 60 * 60 * 6 }) {
  const m = new Partida({ mode: 'cascarita', arena, seed, intro: 0, slots: Array.from({ length: n }, (_, i) => ({ kind: 'bot', team: i % 2, difficulty: dif })) });
  const S = m.state, r = { goles: [0, 0], auto: 0, atorado: 0, hueco: 0, ko: 0, postes: 0, atajadas: 0, golazo: 0, con: {}, evs: {}, quieto: 0, t: 0, pared: 0 };
  let k = 0;
  while (S.phase !== 'matchEnd' && k++ < tope) {
    m.step([]);
    const b = S.ball;
    if (S.phase === 'play') { r.t += 1 / 60; if (b.st === 'juego' && Math.hypot(b.vx, b.vz) < 0.4) r.quieto += 1 / 60; if (Math.abs(b.z) > m.esc.hd - 1.3 || Math.abs(b.x) > m.fut.xg - 0.2) r.pared += 1 / 60; }
    if (!(Math.abs(b.x) <= m.esc.hw && Math.abs(b.z) <= m.esc.hd)) throw new Error(`balón fuera ${arena} ${seed}`);
    for (const e of m.takeEvents()) {
      r.evs[e.e] = (r.evs[e.e] || 0) + 1;
      if (e.e === 'goal') { r.goles[e.team]++; if (e.own) r.auto++; r.con[e.con] = (r.con[e.con] || 0) + 1; if (e.v > 12) r.golazo++; }
      if (e.e === 'ballDrop') r[e.why]++;
      if (e.e === 'ko') r.ko++;
      if (e.e === 'save') r.atajadas++;
      if (e.e === 'ballBounce' && e.what === 'poste') r.postes++;
    }
  }
  return { ...r, fin: S.result?.reason, gana: S.result?.team, dur: S.matchT, tick: S.tick };
}

if (process.argv[1].endsWith('cascarita.mjs')) {
  const t0 = Date.now(), T = [];
  for (const arena of SOLO ? [SOLO] : ORDEN_ARENAS) {
    const R = [];
    for (let k = 0; k < +N; k++) R.push(juega({ arena, seed: 1000 + k * 77, n: J === 'mezcla' ? 2 + (k % 7) : +J, dif: DIF === 'mezcla' ? DIFS[k % 4] : DIF }));
    T.push(...R); pinta(arena, R);
  }
  if (!SOLO) pinta('TODAS', T);
  console.log(((Date.now() - t0) / T.length).toFixed(0), 'ms por partida');
}
function pinta(nombre, R) {
  const s = (f) => R.reduce((a, r) => a + f(r), 0), min = s((r) => r.t) / 60, g = s((r) => r.goles[0] + r.goles[1]), fin = {}, con = {};
  for (const r of R) { fin[r.fin] = (fin[r.fin] || 0) + 1; for (const k in r.con) con[k] = (con[k] || 0) + r.con[k]; }
  const f = (x, d = 2) => x.toFixed(d);
  console.log(nombre.padEnd(9), `goles/min ${f(g / min)} dur ${f(s((r) => r.dur) / R.length, 0)}s auto ${f(s((r) => r.auto) / g * 100, 0)}% izq ${f(s((r) => r.goles[0]) / g * 100, 0)}% (gana ${f(s((r) => +(r.gana === 0)) / R.length * 100, 0)}%) ko/min ${f(s((r) => r.ko) / min, 1)} atorado/min ${f(s((r) => r.atorado) / min)} hueco/min ${f(s((r) => r.hueco) / min)} quieto ${f(s((r) => r.quieto) / min / 60 * 100, 1)}% pared ${f(s((r) => r.pared) / min / 60 * 100, 0)}% postes/min ${f(s((r) => r.postes) / min, 1)} atajadas/min ${f(s((r) => r.atajadas) / min, 1)}`, JSON.stringify(fin), JSON.stringify(con));
}
