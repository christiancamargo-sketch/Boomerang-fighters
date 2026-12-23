// Foto de red: ida y vuelta, tamaño y entrada a media partida.
import test from 'node:test';
import { createMatch, bots, assert, ARENA_IDS } from './ayuda.mjs';
import { encodeState, decodeState, fotoCompleta } from '../../src/sim/foto.js';

const TOL = { phaseT: 0.001, charge: 0.003, pres: 0.003, y: 0.006, r: 0.006, actT: 0.006, t: 0.006, face: 1e-3, aim: 1e-3, ang: 1e-3 };
function igual(a, b, ruta = 'state') {
  if (typeof a === 'number') {
    const k = ruta.split('.').pop();
    let d = Math.abs(a - b);
    if (k === 'face' || k === 'aim' || k === 'ang') d = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    assert.ok(d <= (TOL[k] ?? 0.0085), `${ruta}: ${a} ≠ ${b}`);
    return;
  }
  if (a === null || typeof a !== 'object') { assert.equal(b, a, ruta); return; }
  if (ruta.endsWith('.cells')) { assert.equal(a.length, b.length); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.fail(`${ruta}[${i}]`); return; }
  if (ruta.endsWith('.dirty')) return;
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), `llaves de ${ruta}`);
  for (const k in a) igual(a[k], b[k], `${ruta}.${k}`);
}

function corre(cfg, cada, seg) {
  const m = createMatch({ seed: 3, ...cfg });
  const largos = [];
  for (let k = 0; k < seg * 60 && m.state.phase !== 'matchEnd'; k++) {
    m.step(null); m.takeEvents();
    if (k % cada) continue;
    const f = encodeState(m.state);
    assert.ok(f instanceof Uint8Array);
    largos.push(f.length);
    igual(m.state, decodeState(f));
  }
  return { m, prom: largos.reduce((a, b) => a + b, 0) / largos.length, max: Math.max(...largos) };
}

test('ida y vuelta en todos los modos y arenas', () => {
  let k = 0;
  for (const mode of ['gorrazo', 'equipos', 'pinta', 'dorada', 'lata', 'reta', 'cascarita']) for (let q = 0; q < 3; q++) {
    const arena = ARENA_IDS[k++ % ARENA_IDS.length];
    const r = corre({ mode, arena, slots: bots(4, 'normal', mode === 'equipos' ? (i) => i % 2 : null) }, 7, 40);
    if (mode !== 'pinta') assert.ok(r.max < 1500, `${mode}: foto completa de ${r.max} bytes`);
  }
});

test('ida y vuelta en la historia (jefes, partes, objetos, avisos)', () => {
  for (const stage of ['c0', 'c1n2', 'c1n3', 'c2j', 'c3n1', 'c3j', 'c4j', 'c5j', 'c6j']) corre({ mode: 'historia', stage, slots: bots(2, 'normal') }, 9, 40);
  corre({ mode: 'aguante', arena: 'popup', slots: bots(3, 'dificil') }, 11, 60);
});

test('30 Hz con diferencias: menos de 1.5 KB por foto con 4 jugadores, también en Pinta', () => {
  for (const mode of ['gorrazo', 'pinta']) {
    const m = createMatch({ mode, arena: 'callejon', seed: 8, slots: bots(4) });
    let base = null, n = 0, total = 0, prev = null;
    for (let k = 0; k < 60 * 60; k++) {
      m.step(null); m.takeEvents();
      if (k % 2) continue;
      if (k % 60 === 0) { base = encodeState(m.state); prev = decodeState(base); continue; }
      const d = encodeState(m.state, base);
      total += d.length; n++;
      const s = decodeState(d, prev, base);
      if (k % 30 === 4) igual(m.state, s);
      prev = s;
    }
    assert.ok(total / n < 700, `${mode}: ${Math.round(total / n)} bytes por foto`);
  }
});

test('una diferencia sin su base avisa en vez de inventar', () => {
  const m = createMatch({ mode: 'pinta', arena: 'museo', seed: 2, slots: bots(4) });
  for (let k = 0; k < 400; k++) m.step(null);
  const a = encodeState(m.state); for (let k = 0; k < 10; k++) m.step(null);
  const b = encodeState(m.state); for (let k = 0; k < 10; k++) m.step(null);
  const d = encodeState(m.state, a);
  assert.throws(() => decodeState(d, null, b), /falta la base/);
  assert.throws(() => decodeState(d), /falta la base/);
  assert.deepEqual([...fotoCompleta(d, a)], [...encodeState(m.state)]);
});

test('paint.dirty del que recibe basta para repintar solo lo nuevo', () => {
  const m = createMatch({ mode: 'pinta', arena: 'cafe', seed: 21, slots: bots(6) });
  let vista = null, rev = 0, enteras = 0, parciales = 0;
  for (let k = 0; k < 60 * 50; k++) {
    m.step(null); m.takeEvents();
    if (k % 2) continue;
    const s = decodeState(encodeState(m.state)), P = s.paint;
    const faltan = P.rev - rev;
    if (!vista || faltan > P.dirty.length) { vista = P.cells.slice(); enteras++; } else { for (let q = P.dirty.length - faltan; q < P.dirty.length; q++) vista[P.dirty[q]] = P.cells[P.dirty[q]]; parciales++; }
    rev = P.rev;
    if (k % 40 === 0) for (let i = 0; i < vista.length; i++) if (vista[i] !== P.cells[i]) assert.fail(`celda ${i} en tick ${k}`);
  }
  assert.ok(enteras < 5 && parciales > 1000, `enteras ${enteras}, parciales ${parciales}`);
});
