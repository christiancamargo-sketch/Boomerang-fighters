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

test('la lata de Tinta no castiga: revienta donde pega y la gorra vuelve sola con su dueño', () => {
  const m = alYa({ arena: 'cafe' }), a = m.state.players[0]; m.state.players[1].invuln = 99; m.state.players[1].x = 0; m.state.players[1].z = 6; a.x = -9; a.z = 0; a.power = 'tinta';
  corre(m, 1, [inp({ ax: -1, fire: true })]); const ev = corre(m, 60 * 2, [inp({ ax: -1 })]);
  assert.equal(de(ev, 'puddle').filter((e) => e.st === 'boom').length, 1); assert.equal(de(ev, 'capGround').length, 0); assert.ok(a.hasCap, 'ya la trae puesta');
});

test('equipos disparejos: por cada persona que falta, una del equipo chico sale con parche y se turnan', () => {
  const con = (n, team) => { const m = createMatch({ mode: 'equipos', arena: 'cafe', seed: 3, intro: 0, points: 9, rules: { powerUps: false }, slots: humanos(n).map((s, i) => ({ ...s, team: team(i) })) }), v = []; for (let r = 0; r < 3; r++) { v.push(m.state.players.filter((p) => p.shield).map((p) => p.i)); m._nuevaRonda(); } return v; };
  assert.deepEqual(con(3, (i) => (i === 2 ? 1 : 0)), [[2], [2], [2]], 'dos contra una'); assert.deepEqual(con(4, (i) => i % 2), [[], [], []], 'parejos: nadie');
  const v = con(5, (i) => i % 2); assert.ok(v.every((l) => l.length === 1 && l[0] % 2 === 1)); assert.equal(new Set(v.flat()).size, 2, 'se turnan');
});

test('en la muerte súbita ya no caen latas, y recién salidos los bots no se tiran solos al hueco', () => {
  const m = createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 4, intro: 0, rules: { carta: 'latas' }, slots: humanos(3) }); let antes = 0, tarde = 0;
  for (let k = 0; k < 60 * 40; k++) { for (const p of m.state.players) p.invuln = 9; const s = m.state.sudden; m.step(null); const n = de(m.takeEvents(), 'canSpawn').length; if (s) tarde += n; else antes += n; }
  assert.ok(m.state.sudden, 'llegó la muerte súbita'); assert.ok(antes > 5, `antes ${antes}`); assert.equal(tarde, 0);
  let solos = 0; for (let seed = 1; seed <= 30; seed++) { const q = createMatch({ mode: 'gorrazo', arena: 'azotea', seed, intro: 0, slots: bots(4, 'facil') }); while (q.state.phase !== 'play') q.step(null); solos += de(corre(q, 60 * 3), 'ko').filter((e) => e.cause === 'vacio' && e.by < 0).length; }
  assert.equal(solos, 0);
});
