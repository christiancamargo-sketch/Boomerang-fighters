// ─────────────────────────────────────────────────────────────
// BALANCE: juega muchas partidas de bots y dice cómo salen.
//   node pruebas/sim/balance.mjs [modos] [arenas] [partidas] [dificultad] [jugadores]
//   node pruebas/sim/balance.mjs gorrazo all 6 mezcla 4
// Meta en gorrazo: ronda de 10 a 25 s (mediana) y KO por vacío entre 4 y 20 % donde hay vacíos.
// ─────────────────────────────────────────────────────────────
import { createMatch, ARENAS, ARENA_IDS } from '../../src/sim/index.js';

const lista = (a, todo) => (!a || a === 'all' ? todo : a.split(','));
const [, , aModos, aArenas, aN, aDif, aJ] = process.argv;
const modos = lista(aModos || 'gorrazo', ['gorrazo', 'equipos', 'pinta', 'dorada', 'lata', 'reta', 'diario']);
const arenas = lista(aArenas, ARENA_IDS), partidas = +(aN || 5), dif = aDif || 'normal', nj = +(aJ || 4);
const MEZCLA = ['facil', 'normal', 'dificil', 'experto'];
const q = (l, p) => { if (!l.length) return 0; const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

export function juega({ mode, arena, seed, n = nj, difficulty = dif, tope = 60 * 900 }) {
  const slots = Array.from({ length: n }, (_, i) => ({ kind: 'bot', difficulty: difficulty === 'mezcla' ? MEZCLA[(i + seed) % 4] : difficulty, team: mode === 'equipos' ? i % 2 : undefined }));
  const m = createMatch({ mode, arena, seed, slots, intro: 0 });
  const r = { rondas: [], causas: {}, kos: 0, empates: 0, ticks: 0, ms: 0, vic: new Array(n).fill(0), fin: false, m };
  const t0 = performance.now();
  while (m.state.phase !== 'matchEnd' && r.ticks < tope) {
    m.step(null); r.ticks++;
    for (const e of m.takeEvents()) {
      if (e.e === 'ko') { r.kos++; const c = e.cause + ((e.cause === 'vacio' || e.cause === 'trituradora') && e.by >= 0 ? '*' : ''); r.causas[c] = (r.causas[c] || 0) + 1; }
      if (e.e === 'roundEnd') { r.rondas.push(m.state.playT); if (e.winner < 0) r.empates++; }
    }
  }
  r.ms = (performance.now() - t0) / r.ticks;
  r.fin = m.state.phase === 'matchEnd';
  if (r.fin) r.vic[m.state.result.winner]++;
  return r;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(`${partidas} partidas · ${nj} bots · ${dif}`);
  for (const mode of modos) {
    console.log(`\n${mode.padEnd(9)} ronda p10  p50  p90 | empate | KO/ronda | vacío (empujados) | causas %            ms/tick`);
    for (const arena of arenas) {
      const T = { rondas: [], causas: {}, kos: 0, empates: 0, ms: 0, sin: 0 };
      for (let k = 0; k < partidas; k++) {
        const r = juega({ mode, arena, seed: 1000 + k * 17 });
        T.rondas.push(...r.rondas); T.kos += r.kos; T.empates += r.empates; T.ms += r.ms / partidas; if (!r.fin) T.sin++;
        for (const c in r.causas) T.causas[c] = (T.causas[c] || 0) + r.causas[c];
      }
      const pct = (c) => 100 * (T.causas[c] || 0) / Math.max(1, T.kos);
      const vac = pct('vacio') + pct('vacio*') + pct('trituradora') + pct('trituradora*'), emp = pct('vacio*') + pct('trituradora*');
      const otras = Object.entries(T.causas).filter(([c]) => !/vacio|tritu/.test(c)).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${Math.round(100 * n / T.kos)}`).join(' · ');
      console.log(`${arena.padEnd(9)} ${q(T.rondas, 0.1).toFixed(1).padStart(9)} ${q(T.rondas, 0.5).toFixed(1).padStart(4)} ${q(T.rondas, 0.9).toFixed(1).padStart(4)} | ${(100 * T.empates / T.rondas.length).toFixed(0).padStart(4)} % | ${(T.kos / T.rondas.length).toFixed(1).padStart(8)} | ${ARENAS[arena].voids.length ? `${vac.toFixed(0).padStart(3)} % (${emp.toFixed(0)} %)` : '   sin huecos'.padEnd(11)} | ${otras}  ${T.ms.toFixed(3)}${T.sin ? `  SIN TERMINAR ${T.sin}` : ''}`);
    }
  }
}
