// Cascarita: miles de balonazos al azar sin nadie que los toque. ¿Queda algún rincón de donde no se pueda sacar?
//   node pruebas/cascarita_tiros.mjs [tiros por arena=600] [arena|todas] [equipos=1-1]   (4-3: cuatro contra tres, con sus porterías)
import { createMatch, ARENA_IDS } from '../src/sim/index.js';
import { FUT } from '../src/sim/cascarita.js';
import { Rng } from '../src/sim/rng.js';

const [N = 600, CUAL = 'todas', EQ = '1-1'] = process.argv.slice(2), SOLO = CUAL === 'todas' ? '' : CUAL, EQUIPOS = EQ.split('-').flatMap((n, t) => Array(+n).fill(t)), PR = 0.45; let malos = 0, tot = 0;
for (const arena of SOLO ? [SOLO] : ARENA_IDS) {
  const m = createMatch({ mode: 'cascarita', arena, seed: 5, intro: 0, slots: EQUIPOS.map((team) => ({ kind: 'human', team })) }), S = m.state, b = S.ball, e = m.esc, r = new Rng(4242), c = { gol: 0, hoyo: 0, reposo: 0, rueda: 0 }, enc = []; let minimo = 9;
  for (let q = 0; q < +N; q++) {
    m.takeEvents(); S.players.forEach((p) => { p.alive = false; p.respawnT = 0; }); S.phase = 'play'; S.timeLeft = 99; S.result = null; S.teamScore = [0, 0]; S.freeze = 0; m.fut.reinicia(); m.fut.tiro = null;
    const [x, z] = e.puntoLibre(r, 0.8, 0.9), v = r.range(3, FUT.vmax), a = r.range(0, 6.2832); Object.assign(b, { x, z, y: 0, vx: Math.cos(a) * v, vz: Math.sin(a) * v, st: 'juego', t: 0 });
    let fin = '', quieto = 0; for (let k = 0; k < 60 * 9 && !fin; k++) { m.step(null); S.freeze = 0; if (Math.abs(b.x) > e.hw || Math.abs(b.z) > e.hd || !Number.isFinite(b.x + b.z)) { fin = 'fuera'; malos++; console.log('FUERA', arena, q); } else if (b.st === 'gol') fin = 'gol'; else if (b.st !== 'juego') fin = 'hoyo'; else if ((quieto = Math.hypot(b.vx, b.vz) < 0.15 ? quieto + 1 : 0) > 30) fin = 'reposo'; }
    c[fin || 'rueda']++; tot++; if (fin && fin !== 'reposo') continue;
    // ¿por cuántos lados se le puede pegar? hace falta que quepa un muñeco atrás y que el balón avance metro y medio
    let lados = 0; for (let k = 0; k < 24; k++) { const g = k * 0.2618, cx = Math.cos(g), cz = Math.sin(g), px = b.x - cx * (FUT.r + PR), pz = b.z - cz * (FUT.r + PR); if (e.holgura(px, pz) < PR * 0.95 || e.orilla(px, pz) < 0.05) continue; let ok = true; for (let d = 0.25; d <= 1.5 && ok; d += 0.25) ok = e.holgura(b.x + cx * d, b.z + cz * d) >= FUT.r * 0.97; if (ok) lados++; }
    minimo = Math.min(minimo, lados); // pegado a la portería cualquier toque es gol: ahí no cuenta
    if (lados < 3 && Math.abs(b.x) < m.fut.xg - 1.6) { malos++; enc.push(`(${b.x.toFixed(1)}, ${b.z.toFixed(1)}) ${lados} lados`); }
  }
  console.log(arena.padEnd(9), JSON.stringify(c), `lados para pegarle, mínimo ${minimo} de 24`, enc.length ? `ENCERRADO ×${enc.length}: ${enc.slice(0, 5).join(' ')}` : 'libre siempre');
}
console.log(malos ? `CON ${malos} PROBLEMAS` : 'TODO BIEN', tot, 'tiros'); process.exit(malos ? 1 : 0);
