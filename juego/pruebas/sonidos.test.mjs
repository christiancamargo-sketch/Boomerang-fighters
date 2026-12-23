// Ningún nombre de sonido escrito en el código puede faltar en el manifiesto.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path';
const R = new URL('..', import.meta.url).pathname, man = JSON.parse(readFileSync(join(R, 'recursos/audio/manifiesto.json'), 'utf8')), hay = new Set(man.sprites.flatMap((s) => s.sounds.map((x) => x.name)));
const archivos = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(d, e.name)) : e.name.endsWith('.js') ? [join(d, e.name)] : []));
test('todo sonido pedido por nombre existe', () => {
  const faltan = []; for (const f of archivos(join(R, 'src'))) for (const m of readFileSync(f, 'utf8').matchAll(/(?:\bsnd|audio\.play|audio\.loop|\btoca|\blazo)\(\s*'([a-z_0-9]+)'(?!\s*\+)/g)) if (!hay.has(m[1])) faltan.push(`${f.slice(R.length)}: ${m[1]}`);
  assert.deepEqual(faltan, []);
});
test('los gestos de la vitrina usan sonidos que existen', () => { for (const m of readFileSync(join(R, 'src/app/gestos.js'), 'utf8').matchAll(/\['([a-z_]+)', \{/g)) assert.ok(hay.has(m[1]), m[1]); });
