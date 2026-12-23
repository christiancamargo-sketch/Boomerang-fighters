// La banqueta: quien cae sigue jugando desde la orilla, molesta, pero no decide la ronda.
import test from 'node:test';
import { lista, corre, inp, de, bots, pon, revisa, assert, createMatch, ARENA_IDS } from './ayuda.mjs';
import { BANQUETA as B, dondeCae, espera } from '../../src/sim/banqueta.js';
import { decodeState, encodeState } from '../../src/sim/foto.js';
import { juega } from './medir-cartas.mjs';

const arma = (pos, mas = {}) => lista({ n: 3, arena: 'cafe', ...mas, rules: { powerUps: false, banqueta: true, suddenDeath: false, ...(mas.rules || {}) } }, pos);
const saca = (m, i) => { m.J[i].s.invuln = 0; m.ko(m.J[i], -1, 'gorrazo', 1, 0); };
const enOrilla = (m, b) => Math.abs(Math.abs(b.x) - (m.state.walls.x1 + B.fuera)) < 1e-6 || Math.abs(Math.abs(b.z) - (m.state.walls.z1 + B.fuera)) < 1e-6;

test('apagada (así viene en la simulación), con dos personas o en La Reta no hay banqueta', () => {
  for (const c of [{ n: 3, rules: { powerUps: false } }, { n: 2, rules: { powerUps: false, banqueta: true } }, { n: 3, mode: 'reta', rules: { banqueta: true } }]) {
    const m = lista(c, [[-6, 0], [6, 0]]); saca(m, 1); assert.equal(de(corre(m, 100), 'banqueta').length, 0); assert.equal(m.state.banqueta.length, 0);
  }
});

test('a los 1.2 s de caer aparece en la orilla más cercana y sigue contando como eliminada', () => {
  const m = arma([[-6, 0], [6, 1], [0, 6]]), S = m.state; saca(m, 1);
  let ev = corre(m, 72); assert.equal(de(ev, 'banqueta').length, 0); ev = corre(m, 20); assert.equal(de(ev, 'banqueta')[0].i, 1);
  const b = S.banqueta[0]; assert.ok(enOrilla(m, b)); assert.ok(b.x > 0); assert.equal(S.players[1].alive, false);
  saca(m, 2); corre(m, 20); assert.equal(S.phase, 'roundEnd', 'con alguien en la orilla la ronda se acaba igual');
});

test('camina por el perímetro, da la vuelta en las esquinas y nunca se mete', () => {
  const m = arma([[-6, 0], [6, 1], [0, 6]]), S = m.state; saca(m, 1); corre(m, 90); const b = S.banqueta[0], lados = new Set();
  for (const [mx, mz] of [[0, 1], [-1, 0], [0, -1], [1, 0], [0, 1]]) for (let k = 0; k < 60 * 4; k++) {
    corre(m, 1, [null, inp({ mx, mz })]); assert.ok(enOrilla(m, b), `${b.x},${b.z}`); lados.add(Math.abs(b.x) > Math.abs(S.walls.x1) ? `x${Math.sign(b.x)}` : `z${Math.sign(b.z)}`);
  }
  assert.equal(lados.size, 4, [...lados].join());
});

test('toque rápido: el globo cae en la persona que tienes enfrente; se ve venir, empuja poquito, mancha y alenta, no elimina', () => {
  const m = arma([[-6, 0], [6, 0], [0, 6]]), S = m.state; saca(m, 1); corre(m, 120); const b = S.banqueta[0];
  const v = S.players[0]; pon(m, 0, 5, 0); const E = [null, inp({ ax: -1 })]; corre(m, 1, E); E[1] = inp({ ax: -1, fire: true }); corre(m, 2, E); E[1] = inp({ ax: -1 });
  let ev = corre(m, 1, E); const g = de(ev, 'globo')[0]; assert.ok(g); assert.ok(g.dur >= 0.7, 'da tiempo de quitarse'); assert.ok(Math.hypot(g.tx - 5, g.tz) < 0.3); assert.ok(b.cd > 2.3);
  ev = corre(m, Math.ceil(g.dur * 60) + 1, E); const c = de(ev, 'globoCae')[0]; assert.deepEqual(c.a, [0]); assert.ok(v.alive); assert.ok(v.slow > 0.5);
  corre(m, 40); const d = Math.hypot(v.x - 5, v.z); assert.ok(d > 0.2 && d < 1.3, `lo movió ${d.toFixed(2)} m`); assert.equal(v.kos, 0); assert.equal(S.players[1].kos, 0);
});

test('cargado: cae más lejos mientras más aprietas, y no se pasa de la pared', () => {
  const caidas = []; for (const n of [16, 34, 60, 120]) { const m = arma([[-6, -6], [8, 0], [0, 6]]); saca(m, 1); corre(m, 130); const b = m.state.banqueta[0]; corre(m, n, [null, inp({ ax: -1, fire: true })]); const g = de(corre(m, 1, [null, inp({ ax: -1 })]), 'globo')[0]; caidas.push(b.x - g.tx); assert.ok(g.tx > m.state.walls.x0); }
  assert.ok(caidas[0] < caidas[1] && caidas[1] < caidas[2] && caidas[2] <= caidas[3] + 1e-6, caidas.map((x) => x.toFixed(1)).join());
});

test('en dash no te mancha y a la misma persona no le pegan seguido', () => {
  const m = arma([[-6, 0], [6, 0], [0, 6]]), S = m.state, q = m.banqueta; saca(m, 1); corre(m, 90); const b = S.banqueta[0], v = S.players[0];
  const tira = () => { S.globos.length = 0; q._avienta(b, [v.x, v.z]); S.globos[0].t = S.globos[0].dur - 0.01; };
  tira(); v.dash = 0.1; assert.deepEqual(de(corre(m, 1), 'globoCae')[0].a, []); corre(m, 60);
  tira(); corre(m, 1); assert.ok(v.slow > 0); v.slow = 0; corre(m, 10); tira(); assert.deepEqual(de(corre(m, 1), 'globoCae')[0].a, [0]); assert.equal(v.slow, 0);
  corre(m, Math.ceil(B.inmune * 60)); tira(); corre(m, 1); assert.ok(v.slow > 0);
});

test('jamás avienta a alguien a un hueco', () => {
  const m = arma([[0, 0], [6, 0], [-6, 6]], { arena: 'azotea' }), S = m.state, h = m.esc.voids[0], v = S.players[0]; saca(m, 1); corre(m, 90);
  for (let k = 0; k < 24; k++) { pon(m, 0, h.x0 - 0.55 - (k % 4) * 0.25, -5); v.slow = 0; m.banqueta.P[0].inm = 0; S.globos.length = 0; m.banqueta._avienta(S.banqueta[0], [v.x - 0.5, v.z]); S.globos[0].t = S.globos[0].dur; const ev = corre(m, 50); assert.equal(de(ev, 'ko').length, 0); }
});

test('entre compañeros no se manchan', () => {
  const m = lista({ mode: 'equipos', arena: 'cafe', n: 4, equipo: (i) => i % 2, rules: { powerUps: false, banqueta: true } }, [[-6, 0], [6, 0], [-6, 5], [6, 5]]); saca(m, 2); corre(m, 90);
  const S = m.state; pon(m, 0, 0, 0); pon(m, 1, 0.8, 0); m.banqueta._avienta(S.banqueta[0], [0, 0]); S.globos[0].t = S.globos[0].dur; assert.deepEqual(de(corre(m, 1), 'globoCae')[0].a, [1]);
});

test('con muchos en la orilla se turnan: no llueve más pintura', () => {
  assert.equal(espera(1), B.cd); assert.equal(espera(3), B.cd); assert.ok(Math.abs(6 / espera(6) - 3 / espera(3)) < 1e-9);
});

test('en la muerte súbita la orilla sigue a las cortinas y al empezar otra ronda ya no hay nadie afuera', () => {
  const m = arma([[-3, 0], [6, 0], [0, 3]], { rules: { suddenDeath: true }, points: 5 }), S = m.state; saca(m, 1); S.playT = 21; corre(m, 60 * 6);
  assert.ok(S.walls.x1 < m.esc.hw0 - 1); assert.ok(enOrilla(m, S.banqueta[0])); m.banqueta._avienta(S.banqueta[0], [0, 0]); saca(m, 2); corre(m, 60 * 4);
  assert.equal(S.round, 2); assert.equal(S.banqueta.length, 0); assert.equal(S.globos.length, 0);
});

test('la mira de la pantalla es la misma cuenta que el tiro', () => {
  const m = arma([[-6, 2], [6, 0], [0, 6]]); saca(m, 1); corre(m, 130); const b = m.state.banqueta[0]; corre(m, 30, [null, inp({ ax: -1, az: 0.3, fire: true })]);
  const [x, z] = dondeCae(m.state, b), g = de(corre(m, 1, [null, inp({ ax: -1, az: 0.3 })]), 'globo')[0]; assert.ok(Math.hypot(g.tx - x, g.tz - z) < 0.05);
});

test('ida y vuelta por la red con gente en la orilla y globos en el aire', () => {
  const m = createMatch({ mode: 'gorrazo', arena: 'azotea', seed: 5, points: 5, slots: bots(8), rules: { cartas: true, banqueta: true } }); let g = 0;
  for (let k = 0; k < 60 * 80 && m.state.phase !== 'matchEnd'; k++) {
    m.step(null); m.takeEvents(); if (k % 7) continue; const s = decodeState(encodeState(m.state));
    assert.equal(s.banqueta.length, m.state.banqueta.length); m.state.banqueta.forEach((b, q) => { for (const c of ['x', 'z', 'cd', 'charge']) assert.ok(Math.abs(b[c] - s.banqueta[q][c]) < 0.003, c); });
    m.state.globos.forEach((b, q) => { g++; for (const c in b) assert.ok(Math.abs(b[c] - s.globos[q][c]) < 0.002, c); });
  }
  assert.ok(g > 50);
});

test('no decide la ronda: el nivel más alto gana casi igual con y sin banqueta, y dura casi lo mismo', () => {
  const mide = (banqueta) => { let e = 0, n = 0, t = 0; for (let k = 0; k < 54; k++) { const r = juega({ arena: ARENA_IDS[k % 9], seed: 300 + k * 13, n: 5, rules: { banqueta }, points: 3 }); assert.ok(r.fin); e += r.gana.experto + r.gana.dificil; n += r.rondas.length; for (const x of r.rondas) t += x; } return [e / n, t / n]; };
  const [a, ta] = mide(false), [b, tb] = mide(true); assert.ok(Math.abs(a - b) < 0.08, `gana ${a.toFixed(2)} → ${b.toFixed(2)}`); assert.ok(Math.abs(ta - tb) < 2.5, `dura ${ta.toFixed(1)} → ${tb.toFixed(1)}`);
});

test('estado sano en todos los escenarios con 3 a 8', () => {
  ARENA_IDS.forEach((arena, k) => { const m = createMatch({ mode: ['gorrazo', 'equipos', 'lata'][k % 3], arena, seed: k + 60, points: 2, slots: bots(3 + (k % 6)), rules: { cartas: true, banqueta: true } }); for (let t = 0; t < 60 * 240 && m.state.phase !== 'matchEnd'; t++) { m.step(null); m.takeEvents(); if (t % 53 === 0) revisa(m, arena); } });
});
