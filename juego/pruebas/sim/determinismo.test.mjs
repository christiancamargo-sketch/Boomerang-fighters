// Misma semilla + mismas entradas = misma partida, y el estado es JSON puro.
import test from 'node:test';
import { createMatch, bots, inp, assert, ARENA_IDS } from './ayuda.mjs';
import { Rng } from '../../src/sim/rng.js';

const CASOS = [
  ...ARENA_IDS.map((arena, k) => ({ mode: ['gorrazo', 'pinta', 'dorada', 'lata', 'reta'][k % 5], arena, seed: 500 + k, slots: bots(4, ['normal', 'experto']) })),
  { mode: 'historia', stage: 'c3j', seed: 3, slots: bots(2) }, { mode: 'historia', stage: 'c6j', seed: 4, slots: bots(3) }, { mode: 'aguante', arena: 'cafe', seed: 5, slots: bots(2) },
  { mode: 'cascarita', arena: 'panteon', seed: 6, slots: bots(4, ['normal', 'experto']) }, { mode: 'cascarita', arena: 'rodeo', seed: 7, slots: bots(5) },
];

/** Entradas «humanas» pseudoaleatorias iguales en las dos corridas. */
function dedos(seed) {
  const r = new Rng(seed); let a = inp();
  return (k) => { if (k % 9 === 0) { const g = r.next() * 6.283; a = inp({ mx: Math.cos(g), mz: Math.sin(g), ax: r.chance(0.5) ? Math.cos(g + 1) : 0, az: r.chance(0.5) ? Math.sin(g + 1) : 0, fire: r.chance(0.5), dash: r.chance(0.2), hit: r.chance(0.2), call: r.chance(0.1) }); } return a; };
}

test('hash idéntico tick por tick en dos corridas', () => {
  for (const c of CASOS) {
    const cfg = () => ({ ...c, slots: c.slots.map((s, i) => (i === 1 ? { kind: 'human' } : { ...s })) });
    const a = createMatch(cfg()), b = createMatch(cfg()), da = dedos(c.seed), db = dedos(c.seed);
    for (let k = 0; k < 60 * 30; k++) {
      a.step([null, da(k)]); b.step([null, db(k)]);
      const ea = a.takeEvents(), eb = b.takeEvents();
      if (k % 10 === 0) { assert.equal(a.hash(), b.hash(), `${c.mode}/${c.arena || c.stage} tick ${k}`); assert.deepEqual(ea, eb); }
    }
    assert.equal(JSON.stringify(a.state), JSON.stringify(b.state));
  }
});

test('otra semilla, otra partida', () => {
  const h = [1, 2, 3].map((seed) => { const m = createMatch({ mode: 'gorrazo', arena: 'callejon', seed, slots: bots(4) }); for (let k = 0; k < 900; k++) m.step(null); return m.hash(); });
  assert.equal(new Set(h).size, 3);
});

test('dos partidas intercaladas no se estorban (sin estado global)', () => {
  const nueva = () => createMatch({ mode: 'gorrazo', arena: 'panteon', seed: 77, slots: bots(4) });
  const sola = nueva(); for (let k = 0; k < 1500; k++) sola.step(null);
  const a = nueva(), otra = createMatch({ mode: 'pinta', arena: 'fabrica', seed: 9, slots: bots(8) });
  for (let k = 0; k < 1500; k++) { a.step(null); otra.step(null); if (k % 3 === 0) otra.step(null); }
  assert.equal(a.hash(), sola.hash());
});

test('el estado sobrevive JSON en cualquier tick, en todos los modos', () => {
  for (const c of CASOS) {
    const m = createMatch(c);
    for (let k = 0; k < 60 * 25; k++) { m.step(null); if (k % 97 === 0) assert.deepEqual(JSON.parse(JSON.stringify(m.state)), JSON.parse(JSON.stringify(structuredClone(m.state)))); }
    const s = JSON.parse(JSON.stringify(m.state));
    assert.deepEqual(s, structuredClone(m.state), `${c.mode}: algo del estado no es dato plano`);
  }
});

test('leer eventos o no leerlos no cambia la partida', () => {
  const f = (lee) => { const m = createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 12, slots: bots(4) }); for (let k = 0; k < 1200; k++) { m.step(null); if (lee) m.takeEvents(); } return m.hash(); };
  assert.equal(f(true), f(false));
});

test('entradas raras no rompen nada', () => {
  const m = createMatch({ mode: 'gorrazo', arena: 'museo', seed: 1, intro: 0, slots: [{ kind: 'human' }, { kind: 'human' }, { kind: 'bot' }] });
  const raras = [null, undefined, {}, { mx: NaN, mz: 5, ax: Infinity, az: 'x', fire: 1 }, { mx: 99, mz: -99 }, { mx: '1', mz: null, dash: 'si' }];
  for (let k = 0; k < 1200; k++) { m.step([raras[k % 6], raras[(k * 5 + 1) % 6]]); for (const p of m.state.players) assert.ok(Number.isFinite(p.x + p.z + p.vx + p.vz + p.face), `tick ${k}`); assert.ok(Math.hypot(m.state.players[0].vx, m.state.players[0].vz) < 30); }
  m.step(); m.step([]);
});
