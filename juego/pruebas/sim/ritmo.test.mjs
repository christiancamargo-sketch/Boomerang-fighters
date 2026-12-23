// Salida pareja, reacción humana y ritmo: lo que se midió con ritmo.mjs, en chiquito, para que no se pierda.
import test from 'node:test';
import { corre, de, inp, bots, humanos, assert, TUNING, ARENA_IDS, createMatch } from './ayuda.mjs';
import { Cerebro } from '../../src/sim/bots.js';

const P = TUNING.player;
const alYa = (cfg) => { const m = createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 5, intro: 0, slots: humanos(2), rules: { powerUps: false }, ...cfg }); for (let k = 0; m.state.phase !== 'play' && k < 600; k++) m.step(null); assert.equal(m.state.phase, 'play'); return m; };

test('la protección de salida empieza en el «¡ya!», dura y se va con el primer ataque', () => {
  for (const mode of ['gorrazo', 'equipos', 'pinta', 'dorada', 'reta', 'cascarita']) {
    const m = alYa({ mode }), [a, b] = m.state.players;
    assert.ok(a.invuln > P.spawnInvuln - 0.05 && b.invuln > P.spawnInvuln - 0.05, mode);
    corre(m, 2, [inp({ ax: 1, fire: true })]); corre(m, 1, [inp({ ax: 1 })]); // ni soltándola en el primer instante se queda con ella
    assert.equal(a.invuln, 0, `${mode}: atacó`); assert.ok(b.invuln > 1, `${mode}: el otro la conserva`);
    corre(m, Math.ceil(P.spawnInvuln * 60)); assert.equal(b.invuln, 0, `${mode}: se acaba sola`);
  }
  assert.ok(alYa({ mode: 'lata', slots: humanos(3) }).state.players.every((p) => p.invuln === 0), 'en Lata Caliente nadie se salva de que se la peguen');
});

test('de a dos se sale de punta a punta en las nueve canchas', () => {
  for (const arena of ARENA_IDS) {
    const lugares = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      const [a, b] = createMatch({ mode: 'gorrazo', arena, seed, intro: 0, slots: humanos(2) }).state.players;
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= P.lejosDeDos, arena); lugares.add(`${a.x},${a.z}`);
    }
    assert.ok(lugares.size >= 4, `${arena}: no siempre las mismas esquinas (${lugares.size})`);
  }
});

test('ningún bot reacciona a una gorra antes que una persona atenta', () => {
  const de0 = Cerebro.prototype._percibe; let n = 0, min = 9;
  Cerebro.prototype._percibe = function () { const antes = new Set(this.visto.keys()); de0.call(this); for (const [k, q] of this.visto) if (!antes.has(k)) { n++; min = Math.min(min, q.t - this.t); } };
  try { for (const arena of ['cafe', 'museo']) corre(createMatch({ mode: 'gorrazo', arena, seed: 8, intro: 0, points: 9, slots: bots(4, 'experto') }), 60 * 60); } finally { Cerebro.prototype._percibe = de0; }
  assert.ok(n > 20, `solo ${n} gorras vistas`); assert.ok(min >= 0.17 - 1e-9, `reaccionó en ${min.toFixed(3)} s`);
});
