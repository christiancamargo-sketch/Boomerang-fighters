// Cartas locas y banqueta por Wi-Fi: lo que ve y siente quien juega desde su propia pantalla.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, codec } from './partida.mjs';
import { interpola } from '../../src/net/interpolacion.js';
import { Prediccion } from '../../src/net/prediccion.js';

const partida = (carta, n = 4) => createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 12, points: 5, intro: 0, slots: Array.from({ length: n }, () => ({ kind: 'human' })), rules: { cartas: true, carta, banqueta: true, powerUps: false } });
const copia = (S) => JSON.parse(JSON.stringify(S));

test('la calcomanía y el globo se mueven suave entre dos fotos', () => {
  const m = partida('hielo'), quieto = Array(4).fill(null); for (let k = 0; k < 130; k++) m.step(quieto);
  m.ko(m.J[1], 0, 'gorrazo', 1, 0); for (let k = 0; k < 110; k++) m.step(quieto);
  const b = m.state.banqueta[0]; assert.equal(b?.i, 1); b.cd = 0; const tira = (fire) => [null, { mx: 1, mz: 0, fire }, null, null];
  for (let k = 0; k < 12; k++) m.step(tira(true)); m.step(tira(false)); for (let k = 0; k < 4 && !m.state.globos.length; k++) m.step(tira(false));
  const A = copia(m.state); assert.equal(A.globos.length, 1); for (let k = 0; k < 3; k++) m.step(tira(false)); const B = copia(m.state), I = interpola(A, B, 0.5);
  assert.ok(Math.abs(I.banqueta[0].x - (A.banqueta[0].x + B.banqueta[0].x) / 2) < 1e-6); assert.ok(Math.abs(I.globos[0].t - (A.globos[0].t + B.globos[0].t) / 2) < 1e-6); assert.equal(I.carta.id, 'hielo');
});

test('la foto que viaja conserva carta, banqueta y globos', () => {
  const m = partida('luna'); for (let k = 0; k < 130; k++) m.step([]); m.ko(m.J[2], 0, 'gorrazo', 1, 0); for (let k = 0; k < 100; k++) m.step([]);
  const f = codec.decodeState(codec.encodeState(m.state)); assert.deepEqual(f.carta, m.state.carta); assert.equal(f.banqueta.length, 1); assert.equal(f.banqueta[0].i, 2);
});

test('la predicción usa los números de la carta: 25 cuadros adelantados caen donde dice el anfitrión', () => {
  const e = { mx: -1, mz: 0.3, ax: 0, az: 0, fire: false, dash: false, hit: false }, aire = { ...e, mx: 0, mz: 0 };
  const lejos = (carta, sinCarta) => {
    const m = partida(carta); for (let k = 0; k < 130; k++) m.step([]); assert.equal(m.state.phase, 'play');
    const p = new Prediccion({ mode: 'gorrazo', arena: 'cafe', slots: [] }, 0), F = copia(m.state); if (sinCarta) F.carta = null; p.foto(F.players[0], 0, F); let max = 0;
    for (let k = 1; k <= 25; k++) { const I = k > 18 ? aire : k === 9 ? { ...e, dash: true } : e; p.entrada(k, I); m.step([I]); const h = m.state.players[0]; max = Math.max(max, Math.hypot(p.e.x - h.x, p.e.z - h.z)); assert.ok(sinCarta || Math.abs(p.e.dashCd - h.dashCd) < 1e-6, `${carta}: recarga del dash`); }
    return max;
  };
  for (const c of ['hielo', 'luna', 'chiquitos', 'turbo', 'golpe']) assert.ok(lejos(c) < 0.05, `${c}: ${lejos(c).toFixed(3)} m`);
  assert.ok(lejos('hielo', true) > 0.3, 'y sin saber de la carta sí se iría lejos');
});
