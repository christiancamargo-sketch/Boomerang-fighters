// Rastros y cinta de la gorra: catálogo sano, y la cinta sale igual a 30, 60, 120 y 144 cuadros por segundo.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RASTROS, RASTRO } from '../src/datos/rastros.js';
import { PRENDA } from '../src/datos/ropa.js';

test('cada rastro trae lo que necesita para dibujarse', () => {
  const dib = readFileSync(new URL('../src/render/rastros.js', import.meta.url), 'utf8').match(/NOMBRES = \[([^\]]+)\]/)[1].match(/\w+/g), ids = new Set();
  for (const r of RASTROS) {
    assert.ok(!ids.has(r.id), r.id); ids.add(r.id); assert.ok(r.nombre && r.desc && ['comun', 'rara', 'epica', 'legendaria'].includes(r.rareza), r.id); if (r.id === 'tinta') continue;
    assert.ok(r.dibujos.length && r.dibujos.every((d) => dib.includes(d)), `${r.id}: dibujo que no existe`); assert.ok(r.colores.every((c) => c === 'jugador' || /^#[0-9a-f]{6}$/.test(c)), r.id); if (r.pares) assert.equal(r.colores.length, r.dibujos.length, r.id);
    // que no estorbe: ni dibujos más grandes que la gorra ni nubes que se queden a tapar
    assert.ok(r.tam <= .5 && r.vida <= .95 && r.paso >= .2 && r.remate <= 30, `${r.id}: estorba`);
  }
  assert.equal(PRENDA.rastros, RASTRO);
});
test('la cinta de la gorra se ve completa sin importar los cuadros por segundo', async () => {
  const src = readFileSync(new URL('../src/render/marcas.js', import.meta.url), 'utf8'), m = src.match(/\n {2}punto\(id, x, y, z, color, ancho = \.30\) \{.*\}\n/)[0].trim();
  const Est = new Function(`return class { constructor() { this.h = new Map(); this.max = 28; this.L = 26; } ${m} }`)();
  const largo = (hz, v) => { const e = new Est(), dt = 1 / hz; for (let i = 0; i < hz; i++) { e.punto(1, i * v * dt, 1, 0, null); const q = e.h.get(1).q; for (const o of q) o.t += dt; while (q.length && q.at(-1).t > .34) q.pop(); } const q = e.h.get(1).q; return q.length < 2 ? 0 : q[0].x - q.at(-1).x; };
  for (const hz of [30, 60, 120, 144, 240]) for (const v of [4, 8, 14]) assert.ok(largo(hz, v) > v * .34 * .5, `a ${hz} cuadros y ${v} m/s la cinta mide ${largo(hz, v).toFixed(2)} m`);
});
