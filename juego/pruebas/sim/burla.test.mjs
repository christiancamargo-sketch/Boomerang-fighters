// La burla: riesgo, premio y que no estorbe a llamar la gorra.   node --test pruebas/sim/burla.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { createMatch } from '../../src/sim/index.js';
import { GENIO, conGenio } from '../../src/sim/genios.js'; import { dificultad } from '../../src/sim/datos.js'; import { CREW } from '../../src/datos/crew.js';

const nada = { mx: 0, mz: 0, ax: 0, az: 0, fire: false, dash: false, hit: false, call: false };
function pone(x2 = 3) {
  const m = createMatch({ mode: 'gorrazo', arena: 'popup', seed: 5, intro: 0, rules: { powerUps: false }, slots: [{ kind: 'human' }, { kind: 'human' }] });
  const ev = []; const pasa = (n, a = {}, b = {}) => { for (let k = 0; k < n; k++) { m.step([{ ...nada, ...a }, { ...nada, ...b }]); ev.push(...m.takeEvents()); } };
  while (m.state.phase !== 'play') pasa(1);
  const [p, q] = m.state.players; p.x = -2; p.z = 3.2; q.x = -2 + x2; q.z = 3.2; pasa(2); ev.length = 0;
  return { m, ev, pasa, p, q, hay: (e) => ev.filter((v) => v.e === e) };
}

test('burla completa junto a un rival: el siguiente tiro sale a toda la carga, una sola vez', () => {
  const { ev, pasa, hay } = pone(3);
  pasa(1, { call: true }); pasa(80);
  assert.equal(hay('burla').length, 1); assert.deepEqual(hay('burlaFin').map((e) => [e.ok, e.premio]), [[true, true]]);
  pasa(2, { fire: true, ax: 0, az: -1 }); pasa(2, { ax: 0, az: -1 });
  const t = hay('throw')[0]; assert.equal(t.prendido, true); assert.equal(t.charge, 1);
  pasa(200); ev.length = 0; pasa(2, { fire: true, ax: 0, az: -1 }); pasa(2, { ax: 0, az: -1 });
  assert.ok(hay('throw').length === 1 && !hay('throw')[0].prendido && hay('throw')[0].charge < 1);
});
test('burla lejos de todos: baila, pero sin premio', () => { const { pasa, hay } = pone(9); pasa(1, { call: true }); pasa(80); assert.deepEqual(hay('burlaFin').map((e) => [e.ok, e.premio]), [[true, false]]); });
test('caminar, lanzar, golpear o hacer dash la corta', () => {
  for (const b of [{ mx: 1 }, { fire: true }, { hit: true }, { dash: true }]) { const { pasa, hay } = pone(3); pasa(1, { call: true }); pasa(20); pasa(4, b); pasa(80); assert.deepEqual(hay('burlaFin').map((e) => [e.ok, e.premio]), [[false, false]], JSON.stringify(b)); }
});
test('corriendo espera a que sueltes la palanca; si no la sueltas, no pasa nada', () => {
  const a = pone(3); a.pasa(1, { call: true, mx: -1 }); a.pasa(6, { mx: -1 }); a.pasa(5); assert.equal(a.hay('burla').length, 1);
  const b = pone(3); b.pasa(1, { call: true, mz: -1 }); b.pasa(40, { mz: -1 }); b.pasa(5); assert.equal(b.hay('burla').length, 0);
});
test('sin gorra, el mismo botón la sigue llamando', () => { const { pasa, hay } = pone(9); pasa(2, { fire: true, ax: 0, az: -1 }); pasa(8, { ax: 0, az: -1 }); pasa(1, { call: true }); assert.equal(hay('recall').length, 1); assert.equal(hay('burla').length, 0); });
test('cada personaje tiene genio y ninguno se sale de lo humano', () => {
  for (const c of CREW) { assert.ok(GENIO[c.id], c.id); for (const d of ['facil', 'normal', 'dificil', 'experto']) { const D = dificultad(d), G = conGenio(D, c.id); assert.equal(G.reaction, D.reaction); assert.ok(G.aimError > .05 && G.dodge <= .85 && G.deflect <= .6 && G.bank <= .75); } }
});
test('los bots bailan de vez en cuando y a veces les sale', () => {
  let n = 0, ok = 0, kos = 0; for (let s = 1; s <= 10; s++) { const m = createMatch({ mode: 'gorrazo', arena: 'popup', seed: s, intro: 0, slots: ['axo', 'gotita', 'calaca', 'pegote'].map((char) => ({ kind: 'bot', difficulty: 'normal', char })) }); while (m.state.phase !== 'matchEnd' && m.state.tick < 40000) { m.step(null); for (const e of m.takeEvents()) { if (e.e === 'burla') n++; if (e.e === 'burlaFin' && e.ok) ok++; if (e.e === 'ko') kos++; } } }
  assert.ok(n > 5 && n < kos * .5, `${n} burlas en ${kos} noqueos`); assert.ok(ok > n * .3, `${ok} de ${n}`);
});
