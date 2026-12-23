// La hora y el clima de cada cancha salen de la semilla: en Wi-Fi todos tienen que ver lo mismo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AMBIENTES, eligeAmbiente, conAmbiente } from '../../src/render/clima.js';
import { ARENAS } from '../../src/sim/arenas.js';

test('cada cancha tiene al menos dos ambientes con nombre y sin repetir', () => {
  for (const a of ['callejon', 'azotea', 'popup', 'museo', 'estudio', 'panteon', 'cafe', 'rodeo', 'fabrica']) { assert.ok(ARENAS[a], a); const L = AMBIENTES[a]; assert.ok(L.length >= 2, a); assert.equal(new Set(L.map((x) => x.id)).size, L.length); for (const x of L) assert.ok(x.nombre, `${a}/${x.id}`); }
});
test('la misma semilla da siempre el mismo ambiente y todos llegan a salir', () => {
  for (const a in AMBIENTES) { const v = new Set(); for (let s = 0; s < 400; s++) { const k = Math.imul(s + 1, 2654435761) >>> 0; const x = eligeAmbiente(a, k); assert.equal(x, eligeAmbiente(a, k)); assert.equal(x, eligeAmbiente(a, k | 0)); v.add(x.id); } assert.equal(v.size, AMBIENTES[a].length, a); }
});
test('sin semilla va el ambiente de siempre, y la mezcla no toca la luz original', () => {
  for (const a in AMBIENTES) assert.equal(eligeAmbiente(a), AMBIENTES[a][0]);
  const base = { sol: { color: '#fff', int: 1 }, tono: { bloom: .5 } }, copia = structuredClone(base); const r = conAmbiente(base, AMBIENTES.callejon[1]); assert.deepEqual(base, copia); assert.equal(r.tono.bloom, .82);
});
