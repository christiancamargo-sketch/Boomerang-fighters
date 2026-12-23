// La playera es una prenda que se vende: que conserve su proporción y que la malla salga sana en los dos cortes.
import test from 'node:test'; import assert from 'node:assert/strict';
import { creaPlayera, corteDe, molde } from '../../src/render/playera.js';
import { PLAYERA } from '../../src/datos/ropa.js';

test('la prenda de catálogo es más larga que ancha y la puesta llega a la cadera', () => {
  for (const id of ['basic-negra', 'cafeina']) {
    const M = molde(corteDe(PLAYERA[id], 'catalogo')), r = (.83 - M.bajo) / (M.w * 2); assert.ok(r > 1.2 && r < 1.5, `${id}: largo/ancho ${r.toFixed(2)}`);
    assert.ok(molde(corteDe(PLAYERA[id])).bajo < .32, `${id}: la orilla queda abajo de la cadera (.40)`);
  }
  const R = molde('catalogo'), O = molde('catalogo-oversize'); assert.ok(O.w > R.w && O.ml > R.ml && O.my < R.my && O.bajo < R.bajo, 'el oversize es más ancho y largo, con hombro caído');
});

test('los cuatro cortes salen sin picos, sin NaN y con pesos que suman completo', () => {
  for (const c of ['puesta', 'puesta-oversize', 'catalogo', 'catalogo-oversize']) for (const lod of [0, 1]) {
    const g = creaPlayera(lod, c), p = g.attributes.position.array, ix = g.index.array, w = g.attributes.skinWeight?.array, de = (a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]); assert.ok(p.every(Number.isFinite), `${c} ${lod}: NaN`);
    let mx = 0; for (let i = 0; i < ix.length; i += 3) mx = Math.max(mx, de(ix[i], ix[i + 1]), de(ix[i + 1], ix[i + 2]), de(ix[i + 2], ix[i])); assert.ok(mx < .17, `${c} ${lod}: arista de ${mx.toFixed(3)} m`);
    assert.equal(!!w, c.startsWith('puesta')); if (w) for (let i = 0; i < w.length; i += 4) assert.equal(w[i] + w[i + 1] + w[i + 2] + w[i + 3], 255, `${c} ${lod}: punto ${i / 4}`);
  }
});
