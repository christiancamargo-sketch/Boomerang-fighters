// Historia: los 25 niveles se pueden ganar (bots competentes), con 1 y con 4, y el motor cuenta bien.
import test from 'node:test';
import { createMatch, bots, corre, de, revisa, assert, NIVELES, ARENAS, humanos, inp, pon, TUNING } from './ayuda.mjs';
import { FOES, BOSSES, STAGE_TYPES, EXTRAS, STORY_DIFFICULTY, planteles } from '../../src/sim/index.js';

function juega(stage, seed, n, bot = 'experto', difficulty = 'normal', tope = 300) {
  const m = createMatch({ mode: 'historia', stage, seed, difficulty, intro: 0, slots: bots(n, bot) });
  const ev = [];
  for (let k = 0; k < 60 * tope && m.state.phase !== 'matchEnd'; k++) { m.step(null); for (const e of m.takeEvents()) ev.push(e); if (k % 10 === 0) revisa(m, `${stage}×${n}`); }
  return { m, ev, r: m.state.result };
}

test('25 niveles bien formados, sin dos seguidos del mismo tipo', () => {
  assert.equal(NIVELES.length, 25); assert.equal(NIVELES[0].id, 'c0');
  for (let c = 1; c <= 6; c++) assert.deepEqual(NIVELES.filter((n) => n.cap === c).map((n) => n.id), [`c${c}n1`, `c${c}n2`, `c${c}n3`, `c${c}j`]);
  NIVELES.forEach((n, k) => {
    assert.ok(ARENAS[n.arena] && STAGE_TYPES.includes(n.type), n.id);
    if (k) assert.notEqual(n.type, NIVELES[k - 1].type, `${n.id} repite tipo`);
    if (n.type !== 'tutorial') assert.ok(EXTRAS.includes(n.extra.type), `${n.id}: sello ${n.extra && n.extra.type}`);
    for (const w of n.waves || []) for (const f of w.foes) assert.ok(FOES[f.type], n.id);
    if (n.type === 'jefe') assert.ok(BOSSES[n.boss], n.id);
  });
  // cada enemigo se presenta antes de mezclarse
  const vistos = new Set(['copia']);
  for (const n of NIVELES) { const aqui = new Set((n.waves || []).flatMap((w) => w.foes.map((f) => f.type)).concat(n.type === 'duelo' ? ['clon'] : [])); const nuevos = [...aqui].filter((t) => !vistos.has(t)); assert.ok(nuevos.length <= 1, `${n.id} presenta ${nuevos}`); nuevos.forEach((t) => vistos.add(t)); }
});

for (const cap of [0, 1, 2, 3, 4, 5, 6]) test(`capítulo ${cap}: cada nivel se gana con 1 jugador`, () => {
  for (const n of NIVELES.filter((q) => q.cap === cap)) {
    let ok = false; const raz = [];
    for (let s = 0; s < 4 && !ok; s++) { const { r, ev } = juega(n.id, 200 + s * 7, 1); ok = !!r && r.reason === 'completo'; raz.push(r ? r.reason : 'sin fin'); if (ok) { assert.equal(r.stars[0], true); assert.equal(de(ev, 'stage')[0].ok, true); } }
    assert.ok(ok, `${n.id}: ${raz}`);
  }
});

test('todos los niveles se ganan entre 4 (bots normales)', () => {
  for (const n of NIVELES) {
    let ok = false;
    for (let s = 0; s < 3 && !ok; s++) { const { r } = juega(n.id, 300 + s * 11, 4, 'normal'); ok = !!r && r.reason === 'completo'; }
    assert.ok(ok, n.id);
  }
});

test('dificultad: fácil da más puntadas y avisos más largos', () => {
  const f = createMatch({ mode: 'historia', stage: 'c1n1', difficulty: 'facil', slots: bots(1) }), d = createMatch({ mode: 'historia', stage: 'c1n1', difficulty: 'dificil', slots: bots(1) });
  corre(f, 2); corre(d, 2);
  assert.ok(f.state.players[0].lives > d.state.players[0].lives);
  assert.ok(STORY_DIFFICULTY.facil.tele > STORY_DIFFICULTY.dificil.tele);
});

test('puntadas: cada caída quita una; sin puntadas se pierde', () => {
  const m = createMatch({ mode: 'historia', stage: 'c1n1', seed: 1, intro: 0, slots: humanos(1) });
  while (m.state.phase !== 'play') m.step(null);
  const p = m.state.players[0]; assert.equal(p.lives, 3);
  for (let q = 2; q >= 0; q--) { p.invuln = 0; m.ko(m.J[0], -1, 'vacio'); assert.equal(p.lives, q); if (q) { corre(m, 60 * 3); assert.ok(p.alive, 'reaparece'); } }
  corre(m, 60 * 6);
  assert.equal(m.state.phase, 'matchEnd'); assert.equal(m.state.result.reason, 'sinPuntadas'); assert.deepEqual(m.state.result.stars, [false, false, false]);
});

test('cooperativo: nadie se noquea entre compañeros y si uno se queda sin puntadas los demás siguen', () => {
  const m = createMatch({ mode: 'historia', stage: 'c1n1', seed: 2, intro: 0, slots: humanos(2) });
  while (m.state.phase !== 'play') m.step(null);
  pon(m, 0, -8, 0); pon(m, 1, -5, 0); for (const p of m.state.players) p.invuln = 0;
  corre(m, 1, [inp({ ax: 1, fire: true })]); const ev = corre(m, 30, [inp({ ax: 1 })]);
  assert.equal(de(ev, 'ko').filter((e) => e.by === 0).length, 0);
  m.state.players[1].lives = 1; m.state.players[1].invuln = 0; m.ko(m.J[1], -1, 'vacio');
  corre(m, 200); assert.notEqual(m.state.phase, 'matchEnd'); assert.equal(m.state.players[1].alive, false);
});

test('tutorial: 9 pasos en orden y nadie cae', () => {
  const { r, ev } = juega('c0', 5, 1, 'facil');
  assert.equal(r.reason, 'completo');
  const pasos = de(ev, 'objective').filter((e) => e.ok === true).map((e) => e.step);
  assert.deepEqual(pasos, ['mover', 'lanzar', 'atrapar', 'llamar', 'dash', 'golpe', 'desviar', 'vacio', 'lata']);
  assert.equal(de(ev, 'ko').length, 0);
});

test('contrarreloj, defensa y escolta también se pierden si no haces nada', () => {
  for (const [stage, por] of [['c1n2', ['tiempo']], ['c2n1', ['tiempo', 'sinPuntadas']], ['c1n3', ['objeto', 'sinPuntadas']], ['c3n1', ['objeto', 'sinPuntadas']]]) {
    const m = createMatch({ mode: 'historia', stage, seed: 6, intro: 0, slots: humanos(1) });
    for (let k = 0; k < 60 * 200 && m.state.phase !== 'matchEnd'; k++) { if (stage === 'c3n1' && m.state.players[0].alive && m.etapa.valioso) pon(m, 0, m.etapa.valioso.x, m.etapa.valioso.z + 1.6); m.step(null); }
    assert.equal(m.state.phase, 'matchEnd', stage); assert.ok(por.includes(m.state.result.reason), `${stage}: ${m.state.result.reason}`);
  }
});

test('segundo sello: cada contador sube cuando debe', () => {
  // c1n2 pide un combo: dos blancos con la misma gorra
  const m = createMatch({ mode: 'historia', stage: 'c1n2', seed: 1, intro: 0, slots: humanos(1) });
  while (m.state.phase !== 'play') m.step(null);
  const [a, b] = m.etapa.P; a.s.x = a.x0 = -2; a.s.z = a.z0 = 6; b.s.x = b.x0 = 0; b.s.z = b.z0 = 6;
  for (const q of m.etapa.P) if (q !== a && q !== b) { q.mov = null; q.s.x = q.x0 = 11; q.s.z = q.z0 = -6; }
  pon(m, 0, -5, 6); corre(m, 34, [inp({ ax: 1, fire: true })]); const ev = corre(m, 90, [inp({ ax: 1 })]);
  assert.equal(de(ev, 'propKo').length, 2); assert.equal(de(ev, 'combo').length, 1); assert.equal(m.state.objective.extra.done, true);
});

test('dianas de rebote: tirando contra la barda de atrás sí caen, y derecho no', () => {
  for (const lado of [1, -1]) {
    const m = createMatch({ mode: 'historia', stage: 'c1n2', seed: 1, intro: 0, slots: humanos(1) });
    while (m.state.phase !== 'play') m.step(null);
    const T = m.etapa.P.find((q) => q.s.solo === 'banda' && Math.sign(q.s.x) === lado); let caen = 0, n = 0;
    for (const dx of [2.2, 3, 3.8]) for (const dz of [-1.5, 0, 1.5]) { // de cerca, apuntándole tal cual
      const q = createMatch({ mode: 'historia', stage: 'c1n2', seed: 1, intro: 0, slots: humanos(1) });
      while (q.state.phase !== 'play') q.step(null);
      const x = T.s.x - lado * dx, z = T.s.z + dz, a = Math.atan2(T.s.z - z, T.s.x - x), en = inp({ ax: Math.cos(a), az: Math.sin(a) });
      pon(q, 0, x, z, a); corre(q, 40, [{ ...en, fire: true }]); const ev = corre(q, 80, [en]); n++;
      const ko = de(ev, 'propKo').filter((e) => e.id === T.s.id); if (ko.length) { caen++; assert.equal(ko[0].cause === 'zaz', false); assert.ok(de(ev, 'bounce').length > 0, 'cayó sin rebotar'); }
      assert.ok(de(ev, 'propNo').filter((e) => e.id === T.s.id).length <= 1, 'el «así no» sale una vez por tiro');
    }
    assert.ok(caen >= n * 0.6, `cayeron ${caen} de ${n}`);
  }
});

test('práctica «Regrésasela»: la gorra de la copia te llega estés donde estés', () => {
  for (const [x, z] of [[-10, 0], [-9, -6], [0, 5.5], [3, -5.5], [9, 6], [-4.5, 0]]) {
    const m = createMatch({ mode: 'historia', stage: 'c0', seed: 1, intro: 0, slots: humanos(1) });
    while (m.state.phase !== 'play') m.step(null);
    m.step(null); m.etapa._paso(6); let llega = false;
    for (let k = 0; k < 60 * 10 && !llega; k++) { pon(m, 0, x, z); m.state.players[0].invuln = 9; m.step(null); llega = m.state.caps.some((c) => c.owner >= 100 && c.st !== 'ground' && Math.hypot(c.x - x, c.z - z) < 1.3); }
    assert.ok(llega, `no llega a ${x},${z}`);
  }
});

test('aguante: oleadas que crecen, jefe cada 5 y se acaba solo cuando caen todos', () => {
  const m = createMatch({ mode: 'aguante', arena: 'callejon', seed: 11, slots: bots(2, 'dificil') }), ev = [];
  for (let k = 0; k < 60 * 900 && m.state.phase !== 'matchEnd'; k++) { m.step(null); for (const e of m.takeEvents()) ev.push(e); if (k % 15 === 0) revisa(m, 'aguante'); }
  assert.equal(m.state.phase, 'matchEnd');
  const n = Math.max(...de(ev, 'wave').map((e) => e.n)); assert.ok(n >= 5, `llegó a ${n}`);
  assert.ok(de(ev, 'bossAct').some((e) => e.act === 'entra')); assert.equal(m.state.result.stars[0], m.state.objective.have >= 5);
});

test('práctica: los muñecos se levantan y nunca se acaba', () => {
  const m = createMatch({ mode: 'practica', arena: 'callejon', seed: 3, slots: bots(1) }), ev = corre(m, 60 * 60);
  assert.ok(de(ev, 'propKo').length > 5 && de(ev, 'propSpawn').length > 5); assert.equal(m.state.phase, 'play');
});

test('carta fija: el nivel la trae puesta desde el principio, no se vota y también afecta a los malos', () => {
  const de0 = NIVELES.filter((n) => n.carta); assert.ok(de0.length >= 1 && de0.length <= 3, 'pocas, para que sean sorpresa');
  for (const n of de0) {
    const { m, ev } = juega(n.id, 41, 1);
    assert.equal(m.state.carta.id, n.carta, n.id); assert.equal(m.state.carta.quien, -1); assert.equal(de(ev, 'cartas').length, 0, 'nadie la escoge');
  }
  // sin carta en el nivel, la historia sigue sin cartas
  assert.equal(juega('c1n1', 41, 1).m.state.carta, null);
});

test('Cascarita en la historia: de 1 a 4 personas, la crew contra los GENERIK, y el marcador se vuelve sellos', () => {
  const N = NIVELES.find((n) => n.type === 'cascarita');
  for (const n of [1, 2, 3, 4]) {
    const m = createMatch({ mode: 'historia', stage: N.id, seed: 3, intro: 0, slots: humanos(n) }), S = m.state;
    assert.equal(S.mode, 'cascarita'); assert.equal(S.points, N.need);
    assert.ok(S.players.slice(0, n).every((p) => p.team === 0 && p.kind === 'human'), 'las personas van juntas');
    const mios = S.players.filter((p) => p.team === 0).length, suyos = S.players.filter((p) => p.team === 1); assert.equal(mios, suyos.length); assert.ok(mios >= 2 && suyos.every((p) => p.kind === 'bot'));
  }
  for (const [goles, ok, st] of [[[3, 0], true, [true, true, true]], [[3, 2], true, [true, false, false]], [[1, 3], false, [false, false, false]]]) {
    const m = createMatch({ mode: 'historia', stage: N.id, seed: 3, intro: 0, slots: humanos(1) }), ev = [];
    while (m.state.phase !== 'play') m.step(null);
    m.state.teamScore[0] = goles[0]; m.state.teamScore[1] = goles[1]; m.fut.fin(ok ? 0 : 1, 'puntos');
    for (let k = 0; k < 600 && m.state.phase !== 'matchEnd'; k++) { m.step(null); ev.push(...m.takeEvents()); }
    const R = m.state.result; assert.deepEqual(R.stars, st); assert.equal(R.reason, ok ? 'completo' : 'goles'); assert.equal(R.winner >= 0, ok);
    assert.deepEqual(de(ev, 'stage').map((e) => [e.ok, e.reason]), [[ok, R.reason]]);
  }
});

test('Cascarita en la historia: en fácil les falta uno y en normal se gana casi siempre', () => {
  const N = NIVELES.find((n) => n.type === 'cascarita'), f = createMatch({ mode: 'historia', stage: N.id, seed: 1, difficulty: 'facil', slots: humanos(2) });
  assert.equal(f.state.players.filter((p) => p.team === 1).length, f.state.players.filter((p) => p.team === 0).length - 1);
  let g = 0; for (let s = 0; s < 10; s++) g += juega(N.id, 500 + s * 13, 1, 'normal').r.stars[0]; assert.ok(g >= 7, `ganó ${g} de 10`);
});

test('Cascarita en fácil: la crew lleva a alguien de más, sin quitarle gente al otro equipo', () => {
  const N = NIVELES.find((n) => n.type === 'cascarita');
  for (const n of [1, 2, 3, 4]) {
    const de = (dif) => { const L = planteles(N, n, dif); return [n + L.filter((b) => !b.team).length, L.filter((b) => b.team).length]; };
    const [c, r] = de('facil'), [cn, rn] = de('normal'); assert.equal(r, rn, `${n}: rivales`); assert.equal(c, Math.min(4, cn + 1), `${n}: crew`);
  }
});

test('sello de regresar gorras: cuenta el golpe a la gorra, y una sola vez aunque luego tumbe a alguien', () => {
  const m = createMatch({ mode: 'historia', stage: 'c6j', seed: 2, intro: 0, slots: humanos(1) }); m.step(null);
  m.etapa.anota('desvio', 0); assert.equal(m.etapa.cuenta.desvios, 1);
  m.etapa._cuentaCausa('teLaRegreso', 0); assert.equal(m.etapa.cuenta.desvios, 1);
});

test('el momento de cada jefe: sale en las fases 2 y 3, avisa a tiempo y siempre se puede llegar a un lugar seguro', () => {
  for (const [stage, tipo] of [['c1j', 'borrabardas'], ['c2j', 'zumbona'], ['c4j', 'espresso'], ['c5j', 'cabra'], ['c6j', 'copiadora'], ['c6j', 'generico']]) {
    const vistas = { 1: 0, 2: 0, 3: 0 }, olas = new Set();
    for (const seed of [5, 41]) {
      const m = createMatch({ mode: 'historia', stage, seed, intro: 0, slots: bots(1, 'dificil') }); const S = m.state, E = m.esc;
      for (let k = 0; k < 60 * 240 && S.phase !== 'matchEnd'; k++) {
        m.step(null); const B = S.boss;
        for (const e of m.takeEvents()) {
          if (e.e !== 'bossAct' || e.act !== 'momento' || e.type !== tipo) continue;
          vistas[B.phase]++; olas.add(`${B.phase}:${e.ola}`);
          assert.ok(S.tele.length, `${tipo}: momento sin aviso`);
          const T = S.tele.filter((t) => t.by === 99), dur = Math.min(...T.map((t) => t.dur)); assert.ok(dur >= 0.6, `${tipo}: aviso de ${dur}`);
          const seguro = (x, z) => !T.some((t) => m.enAviso(t, x, z, TUNING.player.radius * 0.45)), L = [];
          for (let x = -E.hw + 0.6; x < E.hw; x += 0.5) for (let z = -E.hd + 0.6; z < E.hd; z += 0.5) if (E.libre ? E.libre(x, z, 0.4) : true) L.push([x, z, seguro(x, z)]);
          const S1 = L.filter((p) => p[2]); let peor = 0;
          for (const p of L) if (!p[2]) peor = Math.max(peor, Math.min(...S1.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))));
          assert.ok(peor <= TUNING.player.speed * (dur - 0.35), `${stage} ${tipo} tanda ${e.ola}: lo seguro queda a ${peor.toFixed(1)} m con ${dur.toFixed(2)} s`);
        }
      }
    }
    assert.equal(vistas[1], 0, `${tipo}: en la fase 1 no hay momento`);
    assert.ok(vistas[2] >= 2 && vistas[3] >= 3, `${tipo}: ${JSON.stringify(vistas)}`);
    assert.ok(olas.has('2:1') && olas.has('3:2'), `${tipo}: tandas ${[...olas]}`);
  }
});
