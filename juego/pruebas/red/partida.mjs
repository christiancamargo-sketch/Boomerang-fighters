// La partida para las pruebas de red: usa la simulación de verdad (sim/index.js + sim/foto.js).
// Mientras alguna pieza no exista todavía, rellena SOLO lo que falta (bots quietos, sin niveles,
// y un empaquetado genérico de fotos más pesado que el definitivo).
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';

const sim = new URL('../../src/sim/', import.meta.url);
const hay = (f) => existsSync(new URL(f, sim));
export const faltan = ['bots.js', 'jefes.js', 'etapa.js', 'niveles.js', 'index.js', 'foto.js'].filter((f) => !hay(f));

const RELLENO = {
  'bots.js': 'export class Cerebro { constructor(m, i) { this.i = i; this.n = 0; } piensa() { this.n++; return { mx: Math.cos(this.n / 40), mz: Math.sin(this.n / 40), ax: 0, az: 0, fire: this.n % 90 < 30, dash: false, hit: false, call: false }; } }',
  'jefes.js': 'export class Jefe {}', 'etapa.js': 'export class Etapa {}', 'niveles.js': 'export const NIVELES = [];',
  'foto.js': `export * from ${JSON.stringify(new URL('./foto-generica.mjs', import.meta.url).href)};`,
  'index.js': "export * from './datos.js'; export { ARENAS } from './arenas.js'; import { Partida } from './partida.js'; export const createMatch = (c) => new Partida(c);",
};
if (faltan.length) registerHooks({
  resolve(s, c, sig) {
    const n = s.split('/').pop();
    if (RELLENO[n] && faltan.includes(n) && (c.parentURL?.startsWith(sim.href) || c.parentURL === import.meta.url)) return { url: new URL(n, sim).href + '?relleno', format: 'module', shortCircuit: true };
    return sig(s, c);
  },
  load(u, c, sig) {
    if (u.endsWith('?relleno')) return { format: 'module', source: RELLENO[u.split('/').pop().replace('?relleno', '')], shortCircuit: true };
    return sig(u, c);
  },
});

const idx = await import('../../src/sim/index.js');
export const createMatch = idx.createMatch;
export const { encodeState, decodeState, fotoCompleta } = await import('../../src/sim/foto.js');
export const codec = { encodeState, decodeState, fotoCompleta };
