// Cada modo termina, con bots, en cada arena; el resultado cuadra con el marcador; nada se atora.
import test from 'node:test';
import { createMatch, bots, corre, de, revisa, assert, ARENA_IDS, MODES, lista, inp, pon, TUNING } from './ayuda.mjs';

const DIFS = ['normal', 'facil', 'experto', 'dificil'];
const TOPE = 60 * 60 * 12;

function juega(cfg, cada = 6) {
  const m = createMatch({ intro: 0, ...cfg }), ev = [], donde = `${cfg.mode}/${cfg.arena}/${cfg.seed}`;
  const quieto = m.state.players.map(() => ({ x: 0, z: 0, t: 0 }));
  let k = 0;
  for (; k < TOPE && m.state.phase !== 'matchEnd'; k++) {
    m.step(null);
    for (const e of m.takeEvents()) ev.push(e);
    if (k % cada) continue;
    revisa(m, donde);
    if (m.state.phase !== 'play') continue;
    for (const p of m.state.players) { // nadie se queda clavado (un bot trabado contra algo)
      const q = quieto[p.i];
      if (!p.alive || p.benched || Math.hypot(p.x - q.x, p.z - q.z) > 0.6) { q.x = p.x; q.z = p.z; q.t = m.state.tick; } else if (m.state.tick - q.t > 60 * 14) assert.fail(`${donde}: bot ${p.i} lleva 14 s en (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    }
  }
  assert.equal(m.state.phase, 'matchEnd', `${donde}: no terminó en 12 minutos`);
  const S = m.state, R = S.result;
  assert.ok(R && R.order.length === S.players.length, `${donde}: orden`);
  assert.deepEqual([...R.order].sort(), S.players.map((p) => p.i), `${donde}: orden completo`);
  if (R.winner >= 0) assert.equal(R.order[0], R.winner, `${donde}: el primero del orden es el ganador`);
  for (const e of de(ev, 'ko')) {
    assert.ok(e.by >= -1 && e.by < S.players.length && e.by !== e.v || e.by === -1, `${donde}: autor raro ${JSON.stringify(e)}`);
    assert.ok(Number.isInteger(e.v) && typeof e.cause === 'string');
  }
  return { m, ev };
}

test('gorrazo en las 9 arenas: gana quien llega a los puntos', () => {
  ARENA_IDS.forEach((arena, k) => {
    const { m } = juega({ mode: 'gorrazo', arena, seed: 40 + k, points: 3, slots: bots(4, DIFS) });
    assert.equal(m.state.players[m.state.result.winner].score, 3);
  });
});

test('gorrazo con 2, 6 y 8', () => {
  [2, 6, 8].forEach((n, k) => { const { m } = juega({ mode: 'gorrazo', arena: ARENA_IDS[k * 2 + 1], seed: 90 + k, points: 3, slots: bots(n, DIFS) }); assert.equal(Math.max(...m.state.players.map((p) => p.score)), 3); });
});

test('equipos en las 9 arenas: sin fuego amigo y gana el equipo', () => {
  ARENA_IDS.forEach((arena, k) => {
    const n = [4, 6, 8][k % 3];
    const { m, ev } = juega({ mode: 'equipos', arena, seed: 60 + k, points: 3, slots: bots(n, DIFS, (i) => i % 2) });
    for (const e of de(ev, 'ko')) if (e.by >= 0) assert.notEqual(e.by % 2, e.v % 2, `${arena}: fuego amigo ${JSON.stringify(e)}`);
    assert.equal(m.state.teamScore[m.state.result.team], 3);
  });
});

test('fuego amigo apagado: la gorra, el golpe y la tinta atraviesan al compañero', () => {
  const m = lista({ mode: 'equipos', n: 4, equipo: (i) => i % 2 }, [[-4, 0], [9, 6], [0, 0], [9, -6]]);
  corre(m, 1, [inp({ ax: 1, fire: true })]);
  let ev = corre(m, 40, [inp({ ax: 1 })]);
  assert.equal(de(ev, 'ko').length, 0);
  pon(m, 2, m.state.players[0].x + 1.5, 0);
  ev = corre(m, 20, (k) => [inp({ ax: 1, hit: k === 0 })]);
  assert.equal(de(ev, 'ko').length, 0);
});

test('pinta en 4 arenas: 90 s, reaparecen y gana quien más pintó', () => {
  ['callejon', 'cafe', 'rodeo', 'fabrica'].forEach((arena, k) => {
    const { m, ev } = juega({ mode: 'pinta', arena, seed: 70 + k, slots: bots(4 + k, DIFS) }, 12);
    const S = m.state, cuenta = S.players.map(() => 0);
    for (const c of S.paint.cells) if (c) cuenta[c - 1]++;
    assert.equal(cuenta[S.result.winner], Math.max(...cuenta), arena);
    assert.ok(Math.abs(S.matchT - 90) < 0.1, `duró ${S.matchT}`);
    const total = S.share.reduce((a, b) => a + b, 0);
    assert.ok(total > 60 && total <= 100.5, `${arena}: cubierto ${total}`);
    assert.ok(de(ev, 'respawn').length >= de(ev, 'ko').length - S.players.length);
    assert.ok(Math.min(...S.share) > 1.5, `${arena}: todos pintan (${S.share})`);
  });
});

test('pinta por equipos: share es por equipo', () => {
  const { m } = juega({ mode: 'pinta', arena: 'museo', seed: 7, time: 30, slots: bots(4, 'normal', (i) => i % 2) }, 12);
  assert.equal(m.state.share.length, 2); assert.ok(m.state.result.team >= 0);
});

test('dorada en 5 arenas: 30 s con ella y ganas', () => {
  ['callejon', 'museo', 'estudio', 'panteon', 'rodeo'].forEach((arena, k) => {
    const { m, ev } = juega({ mode: 'dorada', arena, seed: 80 + k, slots: bots(4, DIFS) }, 12);
    assert.ok(m.state.players[m.state.result.winner].score >= MODES.dorada.points, arena);
    assert.ok(de(ev, 'goldTake').length >= 2);
  });
});

test('dorada: pasado un rato cada segundo vale doble y luego triple', () => {
  const D = TUNING.dorada, m = lista({ mode: 'dorada', arena: 'cafe', points: 90 }, [[-6, 0], [6, 0]]), S = m.state;
  pon(m, 0, S.gold.x, S.gold.z); corre(m, 2); assert.equal(S.gold.holder, 0);
  const gana = (n) => { const a = S.players[0].score; corre(m, n * 60); return S.players[0].score - a; };
  assert.ok(Math.abs(gana(4) - 4) <= 1);
  S.playT = D.prisa[0][0]; assert.ok(Math.abs(gana(4) - 8) <= 1);
  S.playT = D.prisa[1][0]; assert.ok(Math.abs(gana(4) - 12) <= 1);
});

test('dorada: el que la trae no lanza; al caer la suelta', () => {
  const m = lista({ mode: 'dorada', arena: 'cafe' }, [[-6, 0], [6, 0]]);
  const S = m.state; pon(m, 0, S.gold.x, S.gold.z);
  let ev = corre(m, 3);
  assert.equal(de(ev, 'goldTake').length, 1); assert.ok(S.players[0].gold); assert.equal(S.gold.holder, 0);
  ev = corre(m, 30, (k) => [inp({ ax: 1, fire: k < 10 })]);
  assert.equal(de(ev, 'throw').length, 0);
  S.players[0].invuln = 0; m.ko(m.J[0], 1, 'gorrazo');
  ev = corre(m, 2);
  assert.equal(de(ev, 'goldLose').length + (S.gold.holder === -1 ? 1 : 0) > 0, true);
});

test('lata en 5 arenas: siempre truena alguien y termina', () => {
  ['popup', 'azotea', 'panteon', 'cafe', 'fabrica'].forEach((arena, k) => {
    const { m, ev } = juega({ mode: 'lata', arena, seed: 30 + k, points: 2, slots: bots(4 + (k % 2) * 2, DIFS) });
    assert.ok(de(ev, 'hotBoom').length > 0, arena); assert.ok(de(ev, 'hotPass').length > 3);
    const w = m.state.result.winner, max = Math.max(...m.state.players.map((p) => p.score));
    assert.ok(max >= 2); assert.equal(m.state.players[w].score, max, 'gana quien lleva más puntos');
  });
});

test('lata: 1 punto a quien se la dejó a quien le tronó, 2 a quien queda en pie', () => {
  const m = lista({ mode: 'lata', n: 3, points: 9 }, [[-4, 0], [0, 0], [8, 6]]), S = m.state, de1 = S.hot.holder, a = (de1 + 1) % 3, c = (de1 + 2) % 3;
  pon(m, de1, -4, 0); pon(m, a, 0, 0); pon(m, c, 8, 6); corre(m, 40);
  const E = []; E[de1] = inp({ ax: 1, fire: true }); corre(m, 1, E); E[de1] = inp({ ax: 1 });
  const p = de(corre(m, 40, E), 'hotPass')[0]; assert.equal(p.to, a);
  S.hot.t = 0.02; let ev = corre(m, 3);
  assert.deepEqual(de(ev, 'ko').map((k) => [k.v, k.by, k.cause]), [[a, de1, 'lata']]);
  assert.equal(S.players[de1].score, 1); assert.equal(S.players[a].score, 0);
  // a quien le truena sin que nadie se la pasara no le da puntos a nadie
  corre(m, 40); const h = S.hot.holder, otro = h === de1 ? c : de1, antes = S.players.map((q) => q.score);
  S.hot.t = 0.02; ev = corre(m, 12); assert.equal(de(ev, 'ko')[0].by, -1);
  const fin = de(ev, 'roundEnd')[0]; assert.equal(fin.winner, otro); assert.equal(S.players[otro].score, antes[otro] + 2);
});

test('lata: puede ganar la partida alguien que ya tronó, si lleva más puntos', () => {
  const m = lista({ mode: 'lata', n: 3, points: 4 }, [[-4, 0], [0, 0], [8, 6]]), S = m.state, h = S.hot.holder;
  S.players[h].score = 5; S.hot.t = 0.02; corre(m, 45); S.hot.t = 0.02; corre(m, 400);
  assert.equal(S.phase, 'matchEnd'); assert.equal(S.result.winner, h); assert.equal(S.result.order[0], h);
});

test('lata: con más gente en pie la mecha es más corta', () => {
  const L = TUNING.lata.mecha; for (let n = 3; n <= 8; n++) assert.ok(L[n][0] <= L[n - 1][0] && L[n][1] <= L[n - 1][1]);
  for (const n of [3, 5, 8]) { const m = lista({ mode: 'lata', n }, []), [a, b] = L[n]; assert.ok(m.state.hot.max >= a && m.state.hot.max <= b, `${n}: ${m.state.hot.max}`); }
});

test('lata: la gorra pasa la lata y no noquea', () => {
  const m = lista({ mode: 'lata', n: 3 }, [[-4, 0], [0, 0], [8, 6]]);
  const S = m.state, h = S.hot.holder;
  pon(m, h, -4, 0); const o = (h + 1) % 3; pon(m, o, 0, 0); pon(m, (h + 2) % 3, 8, 6);
  corre(m, 40); // pasa la inmunidad del reparto
  pon(m, h, -4, 0); pon(m, o, 0, 0);
  const E = []; E[h] = inp({ ax: 1, fire: true });
  corre(m, 1, E); E[h] = inp({ ax: 1 });
  const ev = corre(m, 40, E);
  assert.equal(de(ev, 'ko').length, 0); assert.equal(de(ev, 'hotPass')[0].to, o); assert.equal(S.hot.holder, o);
});

test('reta en 5 arenas: el que gana se queda, 3 seguidas o 10 rondas', () => {
  ['callejon', 'museo', 'azotea', 'panteon', 'rodeo'].forEach((arena, k) => {
    const { m, ev } = juega({ mode: 'reta', arena, seed: 50 + k, slots: bots(3 + k, DIFS) });
    assert.ok(m.state.round <= 10);
    let gana = -1;
    for (const e of ev) {
      if (e.e === 'roundEnd') gana = e.winner;
      if (e.e === 'retaNext' && gana >= 0) assert.notEqual(e.out, gana, 'el ganador no sale');
    }
    const enBanca = m.state.players.filter((p) => p.benched).length;
    assert.equal(enBanca, m.state.players.length - 2);
  });
});

test('diario usa la misma pelea que gorrazo con la semilla dada', () => {
  const { m } = juega({ mode: 'diario', arena: 'popup', seed: 20260731, points: 3, slots: bots(4, 'normal') });
  assert.equal(m.state.players[m.state.result.winner].score, 3);
});

test('reaparecer: lejos de rivales, con gorra y 1.5 s de protección', () => {
  const m = lista({ mode: 'pinta', arena: 'cafe', n: 2 }, [[-8, -6], [0, 0]]);
  m.state.players[1].invuln = 0; m.ko(m.J[1], 0, 'gorrazo');
  let r = null;
  for (let k = 0; k < 60 * 4 && !r; k++) { m.step(null); r = m.takeEvents().find((e) => e.e === 'respawn') || r; }
  const v = m.state.players[1], p = m.state.players[0];
  assert.ok(r && v.alive && v.hasCap && v.invuln > 1.3);
  assert.ok(Math.hypot(v.x - p.x, v.z - p.z) > 8);
  assert.equal(m.dano(m.J[1], 0, 'gorrazo'), 'nada'); assert.ok(v.alive, 'protegido');
});

test('con 8 jugadores el tick cuesta mucho menos de 0.3 ms', () => {
  for (const mode of ['gorrazo', 'pinta', 'dorada']) {
    const m = createMatch({ mode, arena: 'fabrica', seed: 4, points: 99, slots: bots(8, 'experto') });
    for (let k = 0; k < 1200; k++) { m.step(null); m.takeEvents(); }
    const t0 = performance.now(); let n = 0;
    for (; n < 3000 && m.state.phase !== 'matchEnd'; n++) { m.step(null); m.takeEvents(); }
    const ms = (performance.now() - t0) / n;
    assert.ok(ms < 0.3, `${mode}: ${ms.toFixed(3)} ms por tick`);
  }
});
