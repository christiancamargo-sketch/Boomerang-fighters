// Cartas locas: quién escoge, con qué botones, cuánto tarda y que cada carta de verdad cambie la ronda.
import test from 'node:test';
import { lista, corre, inp, de, bots, humanos, pon, revisa, assert, createMatch, ARENA_IDS, TUNING } from './ayuda.mjs';
import { CARTAS, CARTA_IDS, CARTAS_T, modsDe } from '../../src/sim/cartas.js';
import { decodeState, encodeState } from '../../src/sim/foto.js';

const con = (rules = {}, mas = {}) => ({ rules: { powerUps: false, cartas: true, ...rules }, ...mas });
/** Termina la ronda dejando en pie solo a `w`. */
function gana(m, w) {
  for (const J of m.J) if (J.i !== w && J.s.alive) { J.s.shield = false; J.s.invuln = 0; m.ko(J, w, 'gorrazo', 1, 0); }
  const ev = corre(m, 60 * 1); assert.equal(m.state.phase, 'roundEnd'); return ev;
}
/** Avanza hasta la fase de carta. */
function aCarta(m, max = 400) { const ev = []; let k = 0; while (m.state.phase !== 'carta' && k++ < max) ev.push(...corre(m, 1)); assert.equal(m.state.phase, 'carta'); return ev; }

test('apagadas (así vienen en la simulación) no hay cartas ni cambia nada', () => {
  const m = lista({ n: 3 }, []); gana(m, 0);
  const ev = corre(m, 60 * 6); assert.equal(de(ev, 'cartas').length, 0); assert.equal(m.state.carta, null); assert.equal(m.state.round, 2);
});

test('la primera ronda va sin carta y en la segunda escoge quien va hasta abajo', () => {
  const m = lista(con({}, { n: 3, points: 5 }), []), S = m.state;
  assert.equal(S.carta, null); S.players[1].score = 1; gana(m, 0); aCarta(m);
  assert.equal(S.carta.quien, 2); assert.equal(S.carta.id, null); assert.equal(new Set(S.carta.ops).size, 3);
  for (const id of S.carta.ops) assert.ok(CARTAS[id], id);
});

test('con dos personas hay carta una ronda sí y una no; con tres, en todas', () => {
  for (const [n, espera] of [[2, [false, true, false, true, false]], [3, [false, true, true, true, true]]]) {
    const m = lista(con({}, { n, points: 9 }), []), S = m.state, hubo = [];
    for (let r = 1; r <= 5; r++) { hubo.push(!!(S.carta && S.carta.id)); assert.equal(m.K.id, S.carta ? S.carta.id : null); gana(m, 0); let k = 0; while ((S.round === r || S.phase !== 'play') && k++ < 1200) m.step([]); assert.equal(S.round, r + 1); m.takeEvents(); }
    assert.deepEqual(hubo, espera, `${n} personas`);
  }
});

test('palanca a los lados y cualquier botón: se estampa y la ronda sale con esa carta', () => {
  for (const b of ['fire', 'dash', 'hit']) {
    const m = lista(con({}, { n: 2, points: 5 }), []), S = m.state; gana(m, 0); aCarta(m); assert.equal(S.carta.quien, 1);
    const E = [null, inp()]; corre(m, Math.ceil(CARTAS_T.entra * 60) + 2, E); assert.equal(S.carta.sel, 1);
    E[1] = inp({ mx: 1 }); corre(m, 3, E); assert.equal(S.carta.sel, 2);
    E[1] = inp(); corre(m, 2, E); E[1] = inp({ mx: -1 }); corre(m, 2, E); assert.equal(S.carta.sel, 1);
    corre(m, 30, E); assert.equal(S.carta.sel, 0, 'sostener la palanca sigue avanzando'); E[1] = inp(); corre(m, 2, E);
    const pide = S.carta.ops[0]; E[1] = inp({ [b]: true }); const ev = corre(m, 2, E);
    assert.deepEqual(de(ev, 'cartaElige').map((e) => [e.id, e.quien, e.azar]), [[pide, 1, false]]);
    corre(m, Math.ceil(CARTAS_T.estampa * 60) + 2); assert.equal(S.phase, 'countdown'); assert.equal(S.round, 2); assert.equal(S.carta.id, pide); assert.equal(m.K.id, pide);
  }
});

test('con puntería (tocar la carta) se señala de una', () => {
  for (const [ax, az, k] of [[-1, 0, 0], [0, -1, 1], [1, 0, 2]]) {
    const m = lista(con({}, { n: 2, points: 5 }), []), S = m.state; gana(m, 0); aCarta(m); corre(m, 40);
    const pide = S.carta.ops[k]; corre(m, 2, [null, inp({ ax, az, fire: true })]); assert.equal(S.carta.id, pide);
  }
});

test('el botón con el que venías peleando no escoge: hay que soltarlo; y a los demás no se les hace caso', () => {
  const m = lista(con({}, { n: 3, points: 5 }), []), S = m.state; S.players[1].score = 1; S.players[2].score = 1; gana(m, 1);
  let k = 0; while (S.phase !== 'carta' && k++ < 400) m.step([inp({ fire: true }), inp(), inp()]); assert.equal(S.carta.quien, 0);
  corre(m, 90, [inp({ fire: true }), inp({ mx: 1, fire: true }), inp({ dash: true })]); assert.equal(S.carta.id, null); assert.equal(S.carta.sel, 1);
  corre(m, 2, [inp()]); corre(m, 2, [inp({ fire: true })]); assert.ok(S.carta.id);
});

test('si no contesta en 5 segundos sale al azar; si alcanzó a señalar una, vale esa', () => {
  let m = lista(con({}, { n: 2, points: 5 }), []); gana(m, 0); aCarta(m);
  let ev = corre(m, Math.ceil((CARTAS_T.entra + CARTAS_T.tiempo) * 60) + 2); assert.equal(de(ev, 'cartaElige')[0].azar, true);
  m = lista(con({}, { n: 2, points: 5 }), []); gana(m, 0); aCarta(m); corre(m, 30); corre(m, 2, [null, inp({ mx: 1 })]); const pide = m.state.carta.ops[2];
  ev = corre(m, 60 * 5 + 5); assert.deepEqual(de(ev, 'cartaElige').map((e) => [e.id, e.azar]), [[pide, false]]);
});

test('la espera nunca se alarga más de 6 s y con bots es mucho menos', () => {
  assert.ok(CARTAS_T.entra + CARTAS_T.tiempo + CARTAS_T.estampa - (TUNING.round.end - CARTAS_T.fin) <= 6);
  const m = createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 9, points: 6, slots: bots(4), rules: { cartas: true } }); let t = 0, max = 0, n = 0;
  for (let k = 0; k < 60 * 400 && m.state.phase !== 'matchEnd'; k++) { m.step(null); m.takeEvents(); if (m.state.phase === 'carta') t++; else if (t) { max = Math.max(max, t); n++; t = 0; } }
  assert.ok(n >= 5 && max / 60 < 3.3, `${n} cartas, la más larga ${max / 60}s`);
});

test('en equipos escoge alguien del equipo que va perdiendo y se turnan; en empate le toca a una persona', () => {
  const m = createMatch({ mode: 'equipos', arena: 'cafe', seed: 3, points: 7, intro: 0, slots: humanos(4, (i) => i % 2), rules: { cartas: true, powerUps: false } }), S = m.state, q = [];
  while (S.phase !== 'play') m.step(null);
  for (let r = 0; r < 4; r++) { gana(m, 0); aCarta(m); q.push(S.carta.quien); while (S.phase !== 'play') m.step(null); }
  assert.ok(q.every((i) => i % 2 === 1)); assert.deepEqual([...q].sort(), [1, 1, 3, 3]);
  const e = createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 3, points: 7, slots: [{ kind: 'bot' }, { kind: 'bot' }, { kind: 'human' }, { kind: 'bot' }], rules: { cartas: true } });
  e._finRonda(-1, 'x'); e.state.phase = 'roundEnd'; e.finPartida = null; e._cierraRonda(); assert.equal(e.state.carta.quien, 2);
});

test('no se repite la carta que se acaba de jugar y con la partida se ven casi todas', () => {
  const vistas = new Set(); let antes = null;
  const m = createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 21, points: 99, slots: bots(3), rules: { cartas: true } });
  for (let k = 0; k < 14; k++) { m.cartas.abre(); const c = m.state.carta; assert.ok(!c.ops.includes(antes)); c.ops.forEach((id) => vistas.add(id)); m.cartas._elige(false); antes = c.id; }
  assert.equal(vistas.size, CARTA_IDS.length);
});

test('en Lata Caliente no salen las que ahí no tienen chiste; sin latas de técnica no sale el aguacero', () => {
  const m = createMatch({ mode: 'lata', arena: 'cafe', seed: 2, points: 99, slots: bots(3), rules: { cartas: true } }), v = new Set();
  for (let k = 0; k < 40; k++) for (const id of m.cartas._saca()) v.add(id);
  for (const id of ['escudo', 'latas', 'truena']) assert.ok(!v.has(id), id); assert.ok(v.has('gigante'));
  const g = createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 2, slots: bots(3), rules: { cartas: true, powerUps: false } });
  for (let k = 0; k < 40; k++) assert.ok(!g.cartas._saca().includes('latas'));
});

test('de a dos no salen Gorra metiche ni Doble café (acababan la ronda en un parpadeo)', () => {
  const m = createMatch({ mode: 'gorrazo', arena: 'cafe', seed: 5, points: 99, slots: bots(2), rules: { cartas: true } }), v = new Set();
  for (let k = 0; k < 24; k++) for (const id of m.cartas._saca()) v.add(id);
  assert.ok(v.size >= 12); assert.ok(!v.has('metiche') && !v.has('turbo'));
});

test('la Reta, el Reto del día y la historia no llevan cartas aunque se pidan', () => {
  for (const c of [{ mode: 'reta', arena: 'cafe' }, { mode: 'pinta', arena: 'cafe' }, { mode: 'historia', stage: 'c1n1' }]) assert.equal(createMatch({ ...c, seed: 1, slots: bots(2), rules: { cartas: true } }).cartas.toca(), false, c.mode);
});

const fija = (carta, pos, mas = {}) => lista({ rules: { powerUps: carta === 'latas', cartas: true, carta }, ...mas }, pos);

test('cada carta hace lo que dice', () => {
  const tira = (m, a, n = 40, ax = 1) => { corre(m, 36, [inp({ ax, fire: true })]); return corre(m, n, [inp({ ax })]); };
  let m = fija('gigante', [[-6, 0], [9, 6]]); tira(m, 0, 4); assert.ok(m.state.caps[0].r > TUNING.cap.radius * 2);
  m = fija('hielo', [[-6, 0], [9, 6]]); corre(m, 60, [inp({ mx: 1 })]); const x = m.state.players[0].x; corre(m, 45); assert.ok(m.state.players[0].x - x > 1.5, 'se sigue de largo');
  m = fija('turbo', [[-9, 0], [9, 6]]); corre(m, 60, [inp({ mx: 1 })]); assert.ok(m.state.players[0].vx > TUNING.player.speed * 1.2);
  m = fija('chiquitos', [[-6, 0], [9, 6]]); assert.ok(m.K.cuerpo < 0.7 && m.K.vel > 1.1);
  m = fija('escudo', [[-6, 0], [9, 6]]); assert.ok(m.state.players.every((p) => p.shield));
  m = fija('latas', [[-6, 0], [9, 6]]); assert.ok(de(corre(m, 60 * 6), 'canSpawn').length >= 4);
  m = fija('encoge', [[-3, 0], [3, 3]]); corre(m, 60 * 8); assert.ok(m.state.walls.x1 < m.esc.hw0 - 4);
  m = fija('golpe', [[-1, 0], [0.4, 0]]); assert.ok(m.state.players.every((p) => !p.hasCap && p.shield));
  let ev = corre(m, 4, [inp({ ax: 1, fire: true })]); assert.equal(de(ev, 'hit').length, 1); assert.equal(de(ev, 'shieldBreak').length, 1);
  corre(m, 90); pon(m, 0, 0, 0); pon(m, 1, 1.4, 0); ev = corre(m, 20, [inp({ ax: 1, hit: true })]); assert.equal(de(ev, 'ko')[0].cause, 'zaz');
});

test('Dos por uno: sale la tuya, te quedas con la otra, y al atrapar vuelves a traer dos', () => {
  const m = fija('doble', [[-6, 0], [9, 6]]), S = m.state; corre(m, 1, [inp({ ax: 1, fire: true })]); corre(m, 1, [inp({ ax: 1 })]);
  assert.equal(S.caps.length, 1); assert.equal(S.caps[0].ghost, false); assert.equal(S.players[0].hasCap, true);
  corre(m, 1, [inp({ ax: 1, fire: true })]); corre(m, 1, [inp({ ax: 1 })]);
  assert.equal(S.caps.length, 2); assert.ok(S.caps.some((c) => c.ghost)); assert.equal(S.players[0].hasCap, false);
  const ev = corre(m, 120); assert.equal(de(ev, 'catch').length, 1); assert.equal(S.players[0].hasCap, true); assert.equal(S.caps.length, 0);
});

test('Gorra loca: rebota varias veces antes de volver y noquea «de banda»', () => {
  const m = fija('rebote', [[8, 5], [-9, -6]]); corre(m, 36, [inp({ ax: 1, az: 0.4, fire: true })]);
  const ev = corre(m, 150, [inp({ mx: 0 })]); assert.ok(de(ev, 'bounce').length >= 2, `${de(ev, 'bounce').length} rebotes`);
});

test('Gorra metiche: se va hacia quien tenga cerca aunque el tiro iba chueco', () => {
  for (const [c, cae] of [['metiche', 1], [null, 0]]) {
    const m = c ? fija(c, [[-6, 0], [1, 1.9], [9, 6]], { n: 3 }) : lista({ n: 3 }, [[-6, 0], [1, 1.9], [9, 6]]);
    corre(m, 36, [inp({ ax: 1, fire: true })]); assert.equal(de(corre(m, 30, [inp({ ax: 1 })]), 'ko').length, cae, String(c));
  }
});

test('Gorra tronadora: avisa, truena donde da la vuelta, y al llamarla truena antes', () => {
  const m = fija('truena', [[-6, 0], [9, 6], [9, -6]], { n: 3 }); corre(m, 36, [inp({ ax: 1, fire: true })]);
  let ev = corre(m, 50, [inp({ ax: 1 })]); assert.equal(de(ev, 'tele').length, 1); const t = de(ev, 'truena'); assert.equal(t.length, 1); assert.ok(t[0].k - de(ev, 'tele')[0].k >= 14, 'se avisa con tiempo');
  assert.equal(m.state.tele.length, 0); corre(m, 90);
  pon(m, 0, -6, 0); pon(m, 1, -2.6, 1.3); corre(m, 36, [inp({ ax: 1, fire: true })]); corre(m, 9, [inp({ ax: 1 })]);
  ev = corre(m, 2, [inp({ ax: 1, fire: true })]); assert.equal(de(ev, 'truena').length, 1); assert.deepEqual(de(ev, 'ko').map((k) => [k.v, k.by, k.cause]), [[1, 0, 'truena']]);
});

test('la carta solo dura su ronda', () => { // de a tres, que es donde hay carta en dos rondas seguidas
  const m = lista(con({}, { n: 3, points: 9 }), []), S = m.state; S.players[2].score = 1; gana(m, 0); aCarta(m); S.carta.ops[1] = 'golpe'; corre(m, 40); corre(m, 2, [null, inp({ fire: true })]); assert.equal(S.carta.id, 'golpe');
  while (S.phase !== 'play') m.step(null); assert.ok(!S.players[0].hasCap); gana(m, 0); aCarta(m); assert.equal(S.carta.id, null); assert.equal(modsDe(S).id, null); assert.equal(m.K.id, null);
  S.carta.ops[1] = 'turbo'; corre(m, 40); corre(m, 2, [null, inp({ fire: true })]); while (S.phase !== 'play') m.step(null); assert.ok(S.players.every((p) => p.hasCap && !p.shield));
});

test('ninguna carta traba la ronda, saca a nadie de la arena ni rompe a los bots (todas, en todos los escenarios)', () => {
  CARTA_IDS.forEach((carta, c) => {
    for (let k = 0; k < 3; k++) {
      const arena = ARENA_IDS[(c + k * 3) % ARENA_IDS.length], m = createMatch({ mode: 'gorrazo', arena, seed: 40 + c * 7 + k, points: 3, intro: 0, slots: bots([2, 4, 8][k], ['facil', 'normal', 'dificil', 'experto']), rules: { cartas: true, carta, banqueta: true } });
      let t = 0; for (; t < 60 * 600 && m.state.phase !== 'matchEnd'; t++) { m.step(null); for (const e of m.takeEvents()) if (e.e === 'roundEnd') assert.ok(m.state.playT <= 45.1, `${carta} ${arena}: ${m.state.playT}s`); if (t % 61 === 0) revisa(m, `${carta} en ${arena}`); }
      assert.equal(m.state.phase, 'matchEnd', `${carta} en ${arena} no acabó`);
    }
  });
});

test('viaja por Wi-Fi: la foto trae la carta en cualquier momento', () => {
  const m = createMatch({ mode: 'gorrazo', arena: 'popup', seed: 6, points: 5, slots: bots(5), rules: { cartas: true, banqueta: true } }); let v = 0;
  for (let k = 0; k < 60 * 90 && m.state.phase !== 'matchEnd'; k++) { m.step(null); m.takeEvents(); if (k % 5) continue; const s = decodeState(encodeState(m.state)); assert.deepEqual(s.carta, m.state.carta); assert.equal(s.phase, m.state.phase); if (m.state.phase === 'carta') v++; }
  assert.ok(v > 10);
});

test('misma semilla, mismas cartas', () => {
  const f = () => { const m = createMatch({ mode: 'gorrazo', arena: 'museo', seed: 77, points: 4, slots: bots(4), rules: { cartas: true, banqueta: true } }); const l = []; for (let k = 0; k < 60 * 80; k++) { m.step(null); for (const e of m.takeEvents()) if (e.e === 'cartaElige') l.push(e.id); } return [l.join(), m.hash()]; };
  const a = f(); assert.deepEqual(a, f()); assert.ok(a[0].includes(','));
});

test('quien escoge yendo a media partida o más del primero sale además con un parche; si va cerquita, no', () => {
  const ronda2 = (mode, puntos, mas = {}) => {
    const m = lista(con({}, { mode, n: 3, points: 5, ...mas }), []), S = m.state; if (S.teamScore && mode === 'equipos') S.teamScore[0] = puntos; else S.players[0].score = puntos;
    m.cartas.abre(); S.carta.ops[1] = 'hielo'; for (let k = 0; S.phase !== 'play' && k < 900; k++) m.step([1, 2, 3].map((q) => (k > 40 ? inp({ hit: k % 20 > 10 }) : inp())));
    assert.equal(S.carta.id, 'hielo'); return [S.carta.quien, S.players.filter((p) => p.shield).map((p) => p.i)];
  };
  const [q, con3] = ronda2('gorrazo', 3); assert.deepEqual(con3, [q]); assert.notEqual(q, 0);
  assert.deepEqual(ronda2('gorrazo', 2)[1], []);
  assert.deepEqual(ronda2('lata', 4)[1], [], 'en Lata Caliente no hay de qué parar');
});
