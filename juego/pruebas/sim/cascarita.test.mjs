// Cascarita: goles, autogoles, postes, huecos, reloj, gol de oro y que el balón jamás se quede encerrado.
import test from 'node:test';
import { createMatch, lista, corre, de, bots, humanos, inp, revisa, pon, assert, ARENA_IDS } from './ayuda.mjs';
import { FUT, canchaDe, defDe } from '../../src/sim/cascarita.js';
import { Escenario } from '../../src/sim/arenas.js';
import { Rng } from '../../src/sim/rng.js';

const eq = (i) => i % 2;
const L = (cfg = {}, pos) => lista({ mode: 'cascarita', arena: 'popup', equipo: eq, ...cfg }, pos || [[-3, 6], [3, 6], [-3, -6], [3, -6]].slice(0, cfg.n || 2));
const balon = (m, x, z, vx = 0, vz = 0) => Object.assign(m.state.ball, { x, z, vx, vz, y: 0, st: 'juego', t: 0 });

test('gol: cuenta para el equipo y para quien lo metió, y luego hay saque', () => {
  const m = L(); m.state.freeze = 0;
  m.fut._toque(0, 'gorra'); balon(m, 8, 0, 14, 0);
  const ev = corre(m, 60), g = de(ev, 'goal');
  assert.equal(g.length, 1); assert.equal(g[0].team, 0); assert.equal(g[0].i, 0); assert.equal(g[0].own, false); assert.deepEqual(g[0].score, [1, 0]);
  assert.deepEqual(m.state.teamScore, [1, 0]); assert.equal(m.state.players[0].score, 1); assert.equal(m.state.phase, 'roundEnd'); assert.equal(m.state.ball.gol, 0); assert.equal(m.state.ball.st, 'gol');
  assert.equal(de(ev, 'roundEnd').length, 0, 'roundEnd solo al final del partido');
  const t = m.state.timeLeft, e2 = corre(m, 60 * 6);
  assert.equal(de(e2, 'countdown').length, 3); assert.equal(m.state.phase, 'play'); assert.equal(m.state.round, 2);
  assert.ok(m.state.timeLeft < t && m.state.timeLeft > t - 4, 'el reloj se detiene entre el gol y el saque');
  assert.equal(m.state.ball.x, 0); assert.equal(m.state.ball.st, 'saque');
  assert.ok(m.state.players[0].x < 0 && m.state.players[1].x > 0, 'cada quien en su mitad');
});

test('autogol: cuenta para los otros y no para quien la regó', () => {
  const m = L(); m.fut._toque(0, 'zaz'); balon(m, -8, 0.5, -14, 0);
  const g = de(corre(m, 60), 'goal')[0];
  assert.equal(g.own, true); assert.equal(g.i, 0); assert.equal(g.team, 1); assert.deepEqual(m.state.teamScore, [0, 1]); assert.equal(m.state.players[0].score, 0);
});

test('si a quien defiende solo le rebotó, el gol es de quien tiró', () => {
  const m = L(); m.fut._toque(1, 'gorra'); m.fut._toque(0, 'cuerpo'); balon(m, -8, 0.5, -14, 0);
  const g = de(corre(m, 60), 'goal')[0];
  assert.equal(g.own, false); assert.equal(g.i, 1); assert.equal(g.con, 'gorra'); assert.equal(m.state.players[1].score, 1);
});

test('poste: rebota y no es gol', () => {
  const m = L(), d = m.fut.def, z = d.bocas[1] / 2 + FUT.poste;
  balon(m, 7, z, 15, 0);
  const ev = corre(m, 30);
  assert.ok(de(ev, 'ballBounce').some((e) => e.what === 'poste')); assert.equal(de(ev, 'goal').length, 0); assert.ok(m.state.ball.vx < 0);
});

test('hueco: cae, regresa del cielo al centro y se sigue jugando', () => {
  const m = L({ arena: 'museo' }), v = m.fut.def.voids[0];
  m.fut._toque(0, 'cuerpo'); balon(m, v.x, v.z, 0.5, 0);
  const ev = corre(m, 60 * 3);
  assert.equal(de(ev, 'ballFall')[0].i, 0); assert.equal(de(ev, 'ballDrop')[0].why, 'hueco'); assert.ok(de(ev, 'ballLand').length);
  assert.equal(m.state.phase, 'play'); assert.equal(m.state.ball.st, 'juego'); assert.ok(Math.hypot(m.state.ball.x, m.state.ball.z) < 0.6);
  const n = L({ arena: 'museo' }); balon(n, v.x - 2, v.z, 13, 0); // un cañonazo lo brinca
  assert.equal(de(corre(n, 40), 'ballFall').length, 0);
});

test('atorado: primero brinca y si ni así, vuelve al centro', () => {
  const m = L(); balon(m, 5, 0);
  const ev = corre(m, 60 * 11, (k, q) => { if (k < 60 * 9.8 && q.state.ball.st === 'juego') Object.assign(q.state.ball, { x: 5, z: 0, vx: 0, vz: 0 }); return null; });
  assert.ok(de(ev, 'kick').some((e) => e.tipo === 'brinco' && e.i === -1)); assert.equal(de(ev, 'ballStuck').length, 1); assert.equal(de(ev, 'ballDrop')[0].why, 'atorado');
});

test('tiempo: gana quien lleva más', () => {
  const m = L({ time: 2 }); m.fut._toque(1, 'gorra'); balon(m, -8, 0, -14, 0);
  const ev = corre(m, 60 * 14);
  assert.equal(m.state.phase, 'matchEnd'); assert.equal(m.state.result.team, 1); assert.equal(m.state.result.reason, 'tiempo'); assert.equal(m.state.result.order[0], 1); assert.equal(de(ev, 'roundEnd').length, 1);
});

test('empate: gol de oro, y si nadie anota pierde quien tenga el balón en su lado', () => {
  const m = L({ time: 1 }); let ev = corre(m, 90);
  assert.equal(de(ev, 'golden').length, 1); assert.equal(m.state.ball.oro, true); assert.equal(m.state.phase, 'play'); assert.equal(m.state.timeLeft, 0);
  m.fut._toque(0, 'zaz'); balon(m, 8, 0, 14, 0); ev = corre(m, 60 * 5);
  assert.equal(de(ev, 'goal')[0].oro, true); assert.equal(m.state.result.team, 0); assert.equal(m.state.result.reason, 'oro'); assert.equal(m.state.phase, 'matchEnd');
  const n = L({ time: 1 }); corre(n, 90); balon(n, -5, 0); corre(n, 60 * 60, (k, q) => { if (q.state.phase === 'play') balon(q, -5, 0); return null; });
  assert.equal(n.state.result.reason, 'lado'); assert.equal(n.state.result.team, 1);
});

test('un tiro que ya va en camino cuenta aunque suene el silbatazo', () => {
  const m = L({ time: 1.2 }); corre(m, 60); pon(m, 0, 4, 0, 0); balon(m, 6, 0); m.fut.patea(0, 0, 14, 0, 'gorra');
  corre(m, 60 * 6); assert.equal(m.state.result.team, 0); assert.equal(m.state.result.reason, 'tiempo'); assert.deepEqual(m.state.teamScore, [1, 0]);
});

test('tres goles y se acaba; quien metió más va primero en su equipo', () => {
  const m = L({ n: 4 });
  for (const i of [2, 0, 2]) { while (m.state.phase !== 'play') m.step(null); for (const p of m.state.players) pon(m, p.i, p.team ? 5 : -5, p.i < 2 ? 5 : -5); m.fut._toque(i, 'gorra'); balon(m, 8, 0, 14, 0); corre(m, 40); }
  corre(m, 60 * 5); assert.equal(m.state.phase, 'matchEnd'); assert.equal(m.state.result.reason, 'puntos'); assert.deepEqual(m.state.result.order.slice(0, 2), [2, 0]);
});

test('la gorra cargada es cañonazo, la suave no, y de regreso lo jala', () => {
  const v = (carga) => { const m = L({ arena: 'cafe' }, [[-3.2, 0, 0], [8, 6]]); balon(m, 0, 0); const ev = corre(m, 90, (k) => [inp({ ax: 1, fire: k < carga }), null]); return de(ev, 'kick').find((e) => e.tipo === 'gorra'); };
  const f = v(70), s = v(3); assert.ok(f.fuerte && f.v > 16, `cargada ${f.v}`); assert.ok(!s.fuerte && s.v < f.v - 4, `suave ${s.v}`); assert.ok(Math.abs(f.ang) < 0.1);
  const m = L({ arena: 'cafe' }, [[-6, 0, 0], [8, 6]]), b = m.state.ball; let puesto = false, min = 0; balon(m, 9, -4);
  const ev = corre(m, 120, (k, q) => { const c = q.state.caps[0]; if (!puesto && c && c.st === 'return') { puesto = true; balon(q, c.x - 0.9, 0.2); } if (puesto) min = Math.min(min, b.vx); return [inp({ ax: 1, fire: k < 40 }), null]; });
  assert.equal(de(ev, 'ballPull')[0].i, 0); assert.ok(min < -2.5, `lo jala hacia su dueño (${min})`);
});

test('caminar lo lleva, el golpe y el dash lo patean', () => {
  for (const [tipo, e] of [['cuerpo', inp({ mx: 1 })], ['zaz', inp({ mx: 0.3, hit: true })], ['dash', inp({ mx: 1, dash: true })]]) {
    const m = L({ arena: 'cafe' }, [[-2.2, 0, 0], [8, 6]]); balon(m, -0.5, 0);
    corre(m, 40, [e, null]); assert.ok(m.state.ball.x > 0.8, `${tipo}: ${m.state.ball.x}`); assert.equal(m.state.ball.by, 0);
  }
});

test('balonazo: un cañonazo avienta a quien se atraviesa, sin tumbarlo', () => {
  const m = L({ arena: 'cafe' }, [[-6, 0], [2, 0]]); m.fut._toque(0, 'gorra'); balon(m, -2, 0, 18, 0);
  const ev = corre(m, 40); assert.equal(de(ev, 'ballHit')[0].v, 1); assert.equal(de(ev, 'ko').length, 0); assert.ok(m.state.players[1].x > 2.8);
});

test('un gorrazo tumba 2.5 s y reaparece en su mitad', () => {
  const m = L({ n: 4 }); m.ko(m.J[0], 1, 'gorrazo', 1, 0);
  assert.ok(Math.abs(m.state.players[0].respawnT - 2.5) < 0.02); const ev = corre(m, 170), r = de(ev, 'respawn')[0];
  assert.equal(r.i, 0); assert.ok(r.x < -3);
});

test('porterías: quien va solito cuida una más chica; todas caben y están libres', () => {
  assert.ok(defDe('cascarita', 'cafe', humanos(2)).bocas[0] < 3.8); const d = defDe('cascarita', 'cafe', [{ team: 0 }, { team: 1 }, { team: 1 }]);
  assert.ok(d.bocas[0] < d.bocas[1]); assert.equal(defDe('gorrazo', 'cafe').goles, undefined);
  for (const id of ARENA_IDS) for (const n of [[1, 1], [1, 2], [2, 1], [2, 3], [4, 3], [4, 4]]) {
    const c = canchaDe(id, n), e = new Escenario(c);
    assert.equal(c, canchaDe(id, n), 'se reutiliza');
    for (const s of [-1, 1]) assert.ok(e.holgura(s * (c.xg - 1.2), 0) >= FUT.r && e.orilla(s * (c.xg - 1.5), 0) > 1, `${id}: algo tapa la portería`);
    for (const [x, z] of c.saque) assert.ok(e.holgura(x, z) >= FUT.r + 0.5 && e.orilla(x, z) > 1, `${id}: saque tapado`);
  }
});

test('el balón nunca se queda encerrado: 270 tiros al azar en las nueve arenas', () => {
  for (const arena of ARENA_IDS) {
    const m = L({ arena, n: 2 }), r = new Rng(77), b = m.state.ball, e = m.esc;
    for (let q = 0; q < 30; q++) {
      m.state.players.forEach((p) => { p.alive = false; p.respawnT = 0; }); m.state.phase = 'play'; m.state.timeLeft = 99; m.state.result = null; m.state.teamScore = [0, 0]; m.fut.tiro = null;
      const [x, z] = e.puntoLibre(r, 0.8, 0.9); balon(m, x, z, r.range(-20, 20), r.range(-20, 20));
      let fin = ''; for (let k = 0; k < 60 * 7 && !fin; k++) { m.step(null); m.state.freeze = 0; assert.ok(Math.abs(b.x) <= e.hw && Math.abs(b.z) <= e.hd, `${arena}: se salió`); if (b.st !== 'juego') fin = b.st; }
      m.takeEvents();
      if (!fin && Math.hypot(b.vx, b.vz) < 1) assert.ok(e.holgura(b.x, b.z) >= FUT.r + 0.2 || Math.abs(b.x) > m.fut.xg - 1.6, `${arena}: se quedó en (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) con ${e.holgura(b.x, b.z).toFixed(2)} m, v ${Math.hypot(b.vx, b.vz).toFixed(1)}, tiro ${q}`);
      else { m.state.phase = 'play'; b.st = 'juego'; m.fut.reinicia(); }
    }
  }
});

test('de 2 a 8 jugadores, las cuatro dificultades y las nueve arenas: estado sano y siempre termina', () => {
  const D = ['facil', 'normal', 'dificil', 'experto'];
  ARENA_IDS.forEach((arena, k) => {
    const n = 2 + k % 7, m = createMatch({ mode: 'cascarita', arena, seed: 40 + k, intro: 0, slots: bots(n, D[k % 4], eq) });
    let t = 0; for (; m.state.phase !== 'matchEnd' && t < 60 * 60 * 5; t++) { m.step(null); m.takeEvents(); if (t % 60 === 0) revisa(m, `${arena} ${n}`); }
    assert.equal(m.state.phase, 'matchEnd', `${arena} no terminó`); assert.equal(m.state.players.filter((p) => p.team === m.state.result.team).every((p) => p.wins === 1), true);
  });
});

test('con número impar, el equipo con uno más no arrasa', () => {
  const g = [0, 0]; for (let k = 0; k < 72; k++) {
    const n = [3, 5, 7][k % 3], m = createMatch({ mode: 'cascarita', arena: ARENA_IDS[k % 9], seed: 400 + k * 31, intro: 0, slots: Array.from({ length: n }, (_, i) => ({ kind: 'bot', team: (i + k) % 2, difficulty: 'normal' })) });
    for (let t = 0; t < 60 * 420 && m.state.phase !== 'matchEnd'; t++) { m.step([]); m.takeEvents(); } g[m.state.result.team === k % 2 ? 0 : 1]++;
  }
  assert.ok(g[0] <= 50 && g[1] <= 46, `ganó el equipo grande ${g[0]} y el chico ${g[1]}`);
});
