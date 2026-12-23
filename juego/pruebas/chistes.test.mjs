// node --test pruebas/chistes.test.mjs — los premios chistosos salen de partidas de verdad.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createMatch } from '../src/sim/index.js'; import { Chistes } from '../src/app/chistes.js';
const N = ['Lienzo', 'Osote', 'Michi', 'Gotita', 'Seri', 'Zurci', 'Pegote', 'Axo'];
function juega(mode, n, seed, arena = 'callejon') {
  const m = createMatch({ mode, arena, seed, slots: Array.from({ length: n }, (_, i) => ({ name: N[i], kind: 'bot', char: 'lienzo', difficulty: 'normal', team: i % 2 })) }), c = new Chistes(n), cuenta = Array.from({ length: n }, () => ({ kos: 0, caidas: 0 })), ko = [], tiro = Array(n).fill(0);
  for (let k = 0; k < 60 * 400 && m.state.phase !== 'matchEnd'; k++) { m.step([]); for (const e of m.takeEvents()) { c.oye(e); if (e.e === 'throw' && tiro[e.i] !== undefined) tiro[e.i]++; if (e.e === 'ko') { ko.push(e); if (cuenta[e.v]) cuenta[e.v].caidas++; if (cuenta[e.by] && e.by !== e.v) cuenta[e.by].kos++; } } }
  const jugadores = N.slice(0, n).map((nombre, i) => ({ i, nombre, kind: i ? 'bot' : 'human', local: !i })); return { l: c.saca({ jugadores, cuenta, modo: mode }), cuenta, ko, tiro, c };
}
test('de 2 a 4 etiquetas, una por persona y sin repetir', () => {
  for (const [mode, n, seed] of [['gorrazo', 2, 1], ['gorrazo', 4, 2], ['gorrazo', 8, 3], ['equipos', 6, 4], ['pinta', 4, 5], ['dorada', 4, 6], ['lata', 5, 7], ['reta', 4, 8], ['cascarita', 4, 9], ['cascarita', 6, 10]]) {
    const { l } = juega(mode, n, seed); if (process.env.VER) console.log(mode, n, l.map((q) => `${N[q.i]}: ${q.t} (${q.d})`).join(' · ')); assert.ok(l.length >= 1 && l.length <= 4, `${mode} ${n}: ${l.length}`); assert.equal(new Set(l.map((q) => q.i)).size, l.length); assert.equal(new Set(l.map((q) => q.id)).size, l.length); for (const q of l) { assert.ok(q.t.length <= 34, q.t); assert.ok(!/undefined|NaN|-1/.test(q.t + q.d), q.t + q.d); }
  }
});
test('las cifras coinciden con lo que pasó', () => {
  const { c, ko, tiro } = juega('gorrazo', 6, 11); c.c.forEach((q, i) => { assert.equal(q.tiro, tiro[i]); assert.equal(q.meDieron, ko.filter((e) => e.v === i && e.by >= 0 && e.by < 6 && e.by !== i).length); assert.equal(q.contra.reduce((a, b) => a + b, 0), ko.filter((e) => e.by === i && e.v !== i).length); });
});
test('en Cascarita los goles y autogoles se cuentan bien', () => {
  for (const seed of [1, 2, 3]) { const m = createMatch({ mode: 'cascarita', arena: 'callejon', seed, slots: Array.from({ length: 4 }, (_, i) => ({ name: N[i], kind: 'bot', char: 'lienzo', difficulty: 'normal', team: i % 2 })) }), c = new Chistes(4); for (let k = 0; k < 60 * 400 && m.state.phase !== 'matchEnd'; k++) { m.step([]); for (const e of m.takeEvents()) c.oye(e); } assert.deepEqual(c.c.map((q) => q.gol), m.state.players.map((p) => p.score)); assert.ok(c.c.reduce((s, q) => s + q.gol + q.autogol, 0) <= m.state.teamScore[0] + m.state.teamScore[1]); }
});
test('sin partida no hay chiste', () => { const c = new Chistes(2), jugadores = [{ nombre: 'A' }, { nombre: 'B' }]; assert.deepEqual(c.saca({ jugadores, cuenta: [{ kos: 0, caidas: 0 }, { kos: 0, caidas: 0 }], modo: 'gorrazo' }), []); });
