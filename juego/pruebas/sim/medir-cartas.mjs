// ─────────────────────────────────────────────────────────────
// MEDIR CARTAS Y BANQUETA: juega muchas rondas de bots con cada carta fija y dice cómo salen.
//   node pruebas/sim/medir-cartas.mjs [partidas] [jugadores] [cartas] [modos]
//   node pruebas/sim/medir-cartas.mjs banqueta [partidas] [jugadores]
// Metas: ronda de 6 a 30 s (p10–p90 cerca de eso), nada se traba, y el más hábil sigue ganando casi igual.
// ─────────────────────────────────────────────────────────────
import { createMatch, ARENA_IDS, CARTA_IDS, BANQUETA } from '../../src/sim/index.js';

const NIV = ['facil', 'normal', 'dificil', 'experto'];
const q = (l, p) => { if (!l.length) return 0; const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

/** Mezcla de niveles que va girando de lugar: así ninguna ventaja viene de dónde se sienta cada quien. */
export function juega({ mode = 'gorrazo', arena, seed, n = 4, rules = {}, points = 3, igual = null }) {
  const slots = Array.from({ length: n }, (_, i) => ({ kind: 'bot', difficulty: igual || NIV[(i + seed) % 4], team: mode === 'equipos' ? i % 2 : undefined }));
  const m = createMatch({ mode, arena, seed, slots, intro: 0, points, rules });
  const r = { rondas: [], causas: {}, empates: 0, gana: { facil: 0, normal: 0, dificil: 0, experto: 0 }, fin: false, ticks: 0, globos: 0, pega: 0, m, max: 0 };
  while (m.state.phase !== 'matchEnd' && r.ticks < 60 * 1500) {
    m.step(null); r.ticks++;
    for (const p of m.state.players) if (!Number.isFinite(p.x + p.z + p.vx)) throw new Error(`NaN en ${arena} ${JSON.stringify(rules)}`);
    for (const e of m.takeEvents()) {
      if (e.e === 'ko') r.causas[e.cause] = (r.causas[e.cause] || 0) + 1;
      else if (e.e === 'globo') r.globos++;
      else if (e.e === 'globoCae') r.pega += e.a.length;
      else if (e.e === 'roundEnd') { r.rondas.push(m.state.playT); if (e.winner < 0) r.empates++; else r.gana[slots[e.winner].difficulty]++; }
    }
  }
  r.fin = m.state.phase === 'matchEnd';
  return r;
}

export function junta(cfg, partidas) {
  const T = { rondas: [], causas: {}, empates: 0, sin: 0, globos: 0, pega: 0, gana: { facil: 0, normal: 0, dificil: 0, experto: 0 } };
  for (let k = 0; k < partidas; k++) {
    const r = juega({ ...cfg, arena: cfg.arena || ARENA_IDS[k % ARENA_IDS.length], seed: 700 + k * 31 });
    T.rondas.push(...r.rondas); T.empates += r.empates; T.globos += r.globos; T.pega += r.pega; if (!r.fin) T.sin++;
    for (const c in r.causas) T.causas[c] = (T.causas[c] || 0) + r.causas[c];
    for (const d in r.gana) T.gana[d] += r.gana[d];
  }
  return T;
}

function linea(nombre, T) {
  const n = T.rondas.length, w = Object.values(T.gana).reduce((a, b) => a + b, 0) || 1, k = Object.values(T.causas).reduce((a, b) => a + b, 0) || 1;
  console.log(`${nombre.padEnd(11)} ${q(T.rondas, 0.1).toFixed(1).padStart(5)} ${q(T.rondas, 0.5).toFixed(1).padStart(5)} ${q(T.rondas, 0.9).toFixed(1).padStart(5)} ${Math.max(...T.rondas).toFixed(0).padStart(4)} | ${(100 * T.empates / n).toFixed(0).padStart(3)} % | ${NIV.map((d) => `${(100 * T.gana[d] / w).toFixed(0).padStart(3)}`).join(' ')} | ${Object.entries(T.causas).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, v]) => `${c} ${Math.round(100 * v / k)}`).join(' · ')}${T.globos ? `  globos/ronda ${(T.globos / n).toFixed(1)}, pegan ${(100 * T.pega / T.globos).toFixed(0)} %` : ''}${T.sin ? `  SIN TERMINAR ${T.sin}` : ''}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cab = 'carta         p10   p50   p90  máx | empate | gana % fác nor dif exp | causas %';
  if (process.argv[2] === 'banqueta') {
    const N = +(process.argv[3] || 90), n = +(process.argv[4] || 4);
    console.log(`Banqueta: ${N} partidas, ${n} bots de los cuatro niveles\n${cab}`);
    for (const mode of ['gorrazo', 'equipos', 'lata']) { linea(`${mode} no`, junta({ mode, n, points: 3 }, N)); linea(`${mode} sí`, junta({ mode, n, points: 3, rules: { banqueta: true } }, N)); const b = { ...BANQUETA.bot }; Object.assign(BANQUETA.bot, { error: 0.15, duda: [0, 0.1] }); linea(`${mode} fino`, junta({ mode, n, points: 3, rules: { banqueta: true } }, N)); Object.assign(BANQUETA.bot, b); } // «fino»: todos en la orilla avientan perfecto y sin descanso, lo peor que puede pasar
  } else {
    const N = +(process.argv[2] || 27), n = +(process.argv[3] || 4), l = (process.argv[4] || 'all') === 'all' ? [null, ...CARTA_IDS] : process.argv[4].split(',');
    for (const mode of (process.argv[5] || 'gorrazo').split(',')) {
      console.log(`${mode}: ${N} partidas por carta, ${n} bots de los cuatro niveles\n${cab}`);
      for (const c of l) linea(c || 'sin carta', junta({ mode, n, points: 3, rules: c ? { cartas: true, carta: c } : {} }, N));
    }
  }
}
