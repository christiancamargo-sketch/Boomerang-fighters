// El ambiente tejido por código: sin tronidos en la vuelta, sin saturar y siempre por debajo de la música.
import test from 'node:test'; import assert from 'node:assert/strict';
import { teje, camaDe, TIPOS } from '../src/audio/ambiente.js';
import { AMBIENTES } from '../src/render/clima.js';
const SR = 24000;
test('cada cama cierra en círculo, no satura y no trae basura', () => {
  for (const k of TIPOS) for (const d of teje(k, SR)) {
    let pico = 0, salto = 0; for (let i = 0; i < d.length; i++) { assert.ok(Number.isFinite(d[i]), k); pico = Math.max(pico, Math.abs(d[i])); if (i) salto = Math.max(salto, Math.abs(d[i] - d[i - 1])); }
    assert.ok(pico > 0.02 && pico <= 0.96, `${k} pico ${pico}`); if (k !== 'trueno') assert.ok(Math.abs(d[0] - d[d.length - 1]) <= salto * 1.05 + 1e-3, `${k} truena al dar la vuelta`);
  }
});
test('todas las canchas tienen fondo y con lluvia se oye llover', () => {
  for (const [a, L] of Object.entries(AMBIENTES)) for (const amb of L) { const c = camaDe(a, amb), l = Object.entries(c); assert.ok(l.length, `${a}/${amb.id} mudo`); for (const [k, v] of l) { assert.ok(TIPOS.includes(k), k); assert.ok(v > 0 && v <= 0.3, `${a}/${amb.id} ${k}`); } if (amb.lluvia) assert.ok(c.lluvia > 0.1, `${a}/${amb.id} llueve en silencio`); }
});
