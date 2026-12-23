// El contrato (spec v1.0 §4.1 y CONTRATO.md): nombres exactos del estado, eventos y tablas.
import test from 'node:test';
import fs from 'node:fs';
import * as sim from '../../src/sim/index.js';
import { createMatch, bots, assert, ARENA_IDS } from './ayuda.mjs';

const CAMPOS = 'tick phase phaseT playT round timeLeft freeze mode arena points walls players caps cans puddles tags drop hazards gold hot ball paint share foes boss tele props objective wave result carta banqueta globos'.split(' ');
const JUGADOR = 'i team kind x z vx vz face aim alive benched hasCap charging charge dash dashCd hit shove stun push shield power slow slip marked invuln gold hot lives score kos falls wins respawnT'.split(' ');

test('exporta lo prometido', () => {
  for (const k of ['createMatch', 'ARENAS', 'MODES', 'TUNING', 'FOES', 'BOSSES', 'STAGE_TYPES', 'DIFFICULTY', 'POWERUPS', 'NIVELES', 'encodeState', 'decodeState']) assert.ok(sim[k], k);
  assert.deepEqual(Object.keys(sim.FOES).sort(), ['caja', 'clon', 'copia', 'dron', 'escudo', 'rociador']);
  assert.deepEqual(Object.keys(sim.BOSSES).sort(), ['borrabardas', 'cabra', 'calaca', 'copiadora', 'espresso', 'generico', 'zumbona']);
  for (const d of ['facil', 'normal', 'dificil', 'experto']) assert.ok(sim.DIFFICULTY[d]);
});

test('el estado trae todos los campos, siempre y con el mismo tipo', () => {
  for (const c of [{ mode: 'gorrazo', arena: 'callejon' }, { mode: 'pinta', arena: 'cafe' }, { mode: 'dorada', arena: 'museo' }, { mode: 'lata', arena: 'popup' }, { mode: 'reta', arena: 'rodeo' }, { mode: 'cascarita', arena: 'estudio' }, { mode: 'historia', stage: 'c2j' }]) {
    const m = createMatch({ ...c, seed: 2, slots: bots(4) }); const llaves = Object.keys(m.state).join();
    for (let k = 0; k < 900; k++) m.step(null);
    for (const f of CAMPOS) assert.ok(f in m.state, `${c.mode}: falta ${f}`);
    for (const f of JUGADOR) assert.ok(f in m.state.players[0], `${c.mode}: falta players.${f}`);
    assert.equal(Object.keys(m.state).join(), llaves, 'no aparecen ni desaparecen campos');
    assert.equal(!!m.state.gold, c.mode === 'dorada'); assert.equal(!!m.state.ball, c.mode === 'cascarita'); assert.equal(!!m.state.paint, c.mode === 'pinta'); assert.equal(!!m.state.boss, c.mode === 'historia');
  }
});

test('todos los eventos que salen están en CONTRATO.md', () => {
  const doc = fs.readFileSync(new URL('../../src/sim/CONTRATO.md', import.meta.url), 'utf8').split('## 7. Eventos')[1].split('## 8.')[0];
  const vistos = new Set();
  const casos = [...ARENA_IDS.map((arena, k) => ({ mode: ['gorrazo', 'lata', 'dorada', 'pinta', 'reta'][k % 5], arena })), ...sim.NIVELES.map((n) => ({ mode: 'historia', stage: n.id })), ...ARENA_IDS.map((arena) => ({ mode: 'cascarita', arena })), { mode: 'aguante', arena: 'cafe' }, { mode: 'gorrazo', arena: 'cafe', rules: { cartas: true, banqueta: true } }, { mode: 'gorrazo', arena: 'cafe', rules: { cartas: true, carta: 'truena' } }];
  casos.forEach((c, k) => { const m = createMatch({ ...c, seed: k + 1, slots: bots(3) }); for (let q = 0; q < 60 * 60 && m.state.phase !== 'matchEnd'; q++) { m.step(null); for (const e of m.takeEvents()) vistos.add(e.e); } });
  for (const e of vistos) assert.ok(doc.includes('`' + e + '`'), `evento sin documentar: ${e}`);
  assert.ok(vistos.size > 50, `solo salieron ${vistos.size}`);
});

test('todos los actos de enemigos, jefes y partes están en CONTRATO.md', () => {
  const doc = fs.readFileSync(new URL('../../src/sim/CONTRATO.md', import.meta.url), 'utf8'), vistos = new Set();
  sim.NIVELES.forEach((n, k) => { const m = createMatch({ mode: 'historia', stage: n.id, seed: k + 3, slots: bots(2, 'dificil') }); for (let q = 0; q < 60 * 120 && m.state.phase !== 'matchEnd'; q++) { m.step(null); m.takeEvents(); for (const f of m.state.foes) vistos.add(f.act); if (m.state.boss) { vistos.add(m.state.boss.act); for (const p of m.state.boss.parts) { vistos.add(p.act); vistos.add(p.kind); } } } });
  for (const a of vistos) assert.ok(doc.includes('`' + a + '`'), `acto sin documentar: ${a}`);
  assert.ok(vistos.size > 45, `${vistos.size}`);
});

test('nada de Math.random, Date ni DOM en la simulación', () => {
  const dir = new URL('../../src/sim/', import.meta.url);
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.js')) {
    const t = fs.readFileSync(new URL(f, dir), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/Math\.random|Date\.|performance\.|document\.|window\.|from 'three/.test(t), f);
  }
});
