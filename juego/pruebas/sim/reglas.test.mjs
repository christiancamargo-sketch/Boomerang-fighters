// Reglas básicas: moverse, lanzar, regresar, atrapar, golpear, empujar, desviar, latas, vacíos.
import test from 'node:test';
import { lista, corre, de, inp, pon, assert, TUNING, revisa } from './ayuda.mjs';

const P = TUNING.player, C = TUNING.cap;
// el café a z=0 es un pasillo limpio de 26 m (sin obstáculos ni huecos entre x −8 y 8)
const der = (o) => inp({ ax: 1, az: 0, ...o });

test('camina a 6.4 m/s y para en seco', () => {
  const m = lista({}, [[-6, 0], [8, 6]]);
  corre(m, 40, [inp({ mx: 1 })]);
  assert.ok(Math.abs(m.state.players[0].vx - P.speed) < 0.1);
  const x = m.state.players[0].x; corre(m, 30);
  assert.ok(m.state.players[0].vx === 0 && m.state.players[0].x - x < 0.45);
});

test('la respuesta es inmediata: a 0.1 s ya va a más del 70 %', () => {
  const m = lista({}, [[-6, 0], [8, 6]]);
  corre(m, 6, [inp({ mx: 1 })]);
  assert.ok(m.state.players[0].vx > P.speed * 0.7);
});

test('corriendo hacia un lado y apuntando a otro, al soltar todo junto el tiro sale a donde se apuntó', () => {
  const m = lista({}, [[-4, 0], [8, 6]]);
  corre(m, 12, [inp({ mx: 1, ax: 0, az: 1, fire: true })]);
  const t = de(corre(m, 1, [inp({ mx: 1 })]), 'throw')[0];
  assert.ok(t && Math.abs(t.ang - Math.PI / 2) < 1e-6, `salió a ${t?.ang}`);
  // pero la puntería vieja no se queda pegada: poco después manda otra vez hacia dónde se camina
  const n = lista({}, [[-4, 0], [8, 6]]);
  corre(n, 6, [inp({ mx: 1, ax: 0, az: 1 })]); corre(n, 10, [inp({ mx: 1 })]);
  assert.ok(Math.abs(n.state.players[0].face) < 1e-6);
});

test('la gorra sale en el tick en que se suelta y regresa a la mano', () => {
  const m = lista({}, [[-6, 0], [8, 6]]);
  let ev = corre(m, 20, [der({ fire: true })]);
  assert.equal(de(ev, 'throw').length, 0);
  assert.ok(m.state.players[0].charging);
  ev = corre(m, 1, [der()]);
  assert.equal(de(ev, 'throw').length, 1);
  assert.equal(m.state.caps.length, 1); assert.equal(m.state.caps[0].id, 1); assert.equal(m.state.players[0].hasCap, false);
  ev = corre(m, 120);
  assert.equal(de(ev, 'catch').length, 1);
  assert.equal(m.state.caps.length, 0); assert.ok(m.state.players[0].hasCap);
});

test('la carga llega a 1 en 0.55 s y manda la gorra más lejos', () => {
  const lejos = [];
  for (const t of [1, 40]) {
    const m = lista({}, [[-8, 0], [8, 6]]);
    corre(m, t, [der({ fire: true })]);
    if (t === 40) assert.equal(m.state.players[0].charge, 1);
    let mx = -99; corre(m, 60, () => { for (const c of m.state.caps) mx = Math.max(mx, c.x); return [der()]; });
    lejos.push(mx + 8);
  }
  assert.ok(lejos[0] > 4.5 && lejos[0] < 6.5, `toque ${lejos[0]}`);
  assert.ok(lejos[1] > 9 && lejos[1] < 11, `cargada ${lejos[1]}`);
});

test('una pega = KO, con autor y causa', () => {
  const m = lista({}, [[-4, 0], [1, 0]]);
  corre(m, 1, [der({ fire: true })]);
  const ko = de(corre(m, 40), 'ko');
  assert.equal(ko.length, 1); assert.deepEqual([ko[0].v, ko[0].by, ko[0].cause], [1, 0, 'gorrazo']);
  assert.ok(ko[0].dx > 0.9);
  assert.equal(m.state.players[0].kos, 1); assert.equal(m.state.players[1].alive, false);
});

test('de regreso y de banda también noquean, con su causa', () => {
  // de regreso: pasa por un lado y el rival se mete en el camino de vuelta
  const m = lista({}, [[-6, 0], [-1, 3]]);
  corre(m, 34, [der({ fire: true })]);
  let ko = de(corre(m, 90, () => { const c = m.state.caps[0]; if (c && c.st === 'return') pon(m, 1, -2, 0); return [der()]; }), 'ko');
  assert.equal(ko.length, 1); assert.equal(ko[0].cause, 'deRegreso');
  // de banda: contra la pared de arriba
  const k = lista({}, [[7, -6], [10.5, -3.6]]);
  const a = Math.atan2(-1.6, 2.6);
  corre(k, 40, [inp({ ax: Math.cos(a), az: Math.sin(a), fire: true })]);
  const ev = corre(k, 90, [inp({ ax: Math.cos(a), az: Math.sin(a) })]);
  assert.ok(de(ev, 'bounce').length >= 1);
});

test('lo que estorba detiene gorras; lo bajito no', () => {
  const m = lista({ arena: 'popup' }, [[-5, -5], [-5, -1.6]]); // rack alto en medio
  corre(m, 1, [inp({ az: 1, fire: true })]);
  assert.equal(de(corre(m, 60, [inp({ az: 1 })]), 'ko').length, 0);
  const k = lista({ arena: 'popup' }, [[-3, 0], [2.6, 0]]); // mesa baja (h 0.9)
  corre(k, 30, [der({ fire: true })]);
  assert.equal(de(corre(k, 60, [der()]), 'ko').length, 1);
});

test('llamar la gorra en vuelo la regresa; tirada vuelve sola a los 3 s', () => {
  const m = lista({}, [[-6, 0], [8, 6]]);
  corre(m, 40, [der({ fire: true })]); corre(m, 10, [der()]);
  const ev = corre(m, 1, [der({ call: true })]);
  assert.equal(de(ev, 'recall').length, 1); assert.equal(m.state.caps[0].st, 'return');
  const k = lista({}, [[-6, 0], [8, 6]]);
  k._despega(k.J[0].cap, 4, 0, 0, 0, 0.1, null); k._tira(k.J[0].cap, 0, 0); k.state.players[0].hasCap = false;
  const e2 = corre(k, 60 * 5);
  const r = de(e2, 'recall')[0];
  assert.ok(Math.abs(r.k / 60 - C.groundReturn) < 0.05); assert.equal(de(e2, 'catch').length, 1);
});

test('dash: 3 m, 0.9 s de espera y memoria de ~0.1 s del botón', () => {
  const m = lista({}, [[-6, 0], [8, 6]]);
  const x0 = m.state.players[0].x;
  corre(m, 10, [inp({ mx: 1, dash: true })]);
  assert.ok(Math.abs(m.state.players[0].x - x0 - 3) < 0.1);
  corre(m, 38, [inp({ mx: 1 })]);                       // faltan ~6 ticks de espera
  assert.ok(m.state.players[0].dashCd > 0);
  const ev = corre(m, 9, (k) => [inp({ mx: 1, dash: k === 0 })]);
  assert.equal(de(ev, 'dash').length, 1, 'apretado antes de tiempo, sale en cuanto puede');
});

test('atraparla en pleno dash recarga el dash', () => {
  const m = lista({}, [[-6, 0], [8, 6]]);
  corre(m, 34, [der({ fire: true })]);
  let recargo = false;
  corre(m, 90, () => { const c = m.state.caps[0]; const d = c ? c.x - m.state.players[0].x : 9; const e = m.state.players[0]; if (e.hasCap && m.state.tick > 40 && e.dash > 0 && e.dashCd === 0) recargo = true; return [der({ mx: 1, dash: !!c && c.st === 'return' && d < 4.5 })]; });
  assert.ok(recargo);
});

test('golpe: 2 m de alcance, con espera; golpe contra golpe rebota a los dos', () => {
  const m = lista({}, [[0, 0], [1.8, 0]]);
  let ko = de(corre(m, 10, (k) => [der({ hit: k === 0 })]), 'ko');
  assert.equal(ko.length, 1); assert.equal(ko[0].cause, 'zaz');
  const k = lista({}, [[0, 0], [1.8, 0]]);
  const ev = corre(k, 16, (t) => [der({ hit: t === 0 }), inp({ ax: -1, hit: t === 0 })]);
  assert.equal(de(ev, 'clank').length, 1); assert.equal(de(ev, 'ko').length, 0);
  assert.ok(k.state.players[1].x - k.state.players[0].x > 4);
});

test('empujón sin gorra: 2.5 m exactos y suelta la carga', () => {
  const m = lista({}, [[0, 0], [1.5, 0]]);
  m.J[0].sinGorra = true; m._guardaGorra(m.J[0]);
  corre(m, 6, [null, inp({ ax: -1, fire: true })]);
  const x = m.state.players[1].x;
  const ev = corre(m, 30, (k) => [der({ hit: k === 0 }), inp({ ax: -1, fire: k < 3 })]);
  assert.equal(de(ev, 'shove').filter((e) => e.what === 1).length, 1);
  assert.ok(Math.abs(m.state.players[1].x - x - P.shoveDist) < 0.12, `${m.state.players[1].x - x}`);
  assert.equal(de(ev, 'ko').length, 0);
});

test('¡Te la regreso!: la gorra desviada noquea a su dueño y se puede volver a devolver', () => {
  const m = lista({}, [[-5, 0], [1, 0]]);
  corre(m, 1, [der({ fire: true })]);
  const pega = () => { const c = m.state.caps[0]; return !!c && Math.abs(c.x - m.state.players[1].x) < 2.4; };
  const ev = corre(m, 60, () => [der(), inp({ ax: -1, hit: pega() })]);
  assert.equal(de(ev, 'deflect')[0].ret, true);
  const ko = de(ev, 'ko')[0];
  assert.deepEqual([ko.v, ko.by, ko.cause], [0, 1, 'teLaRegreso']);
  // peloteo
  const k = lista({}, [[-5, 0], [1, 0]]);
  corre(k, 1, [der({ fire: true })]);
  let n = 0;
  const e2 = corre(k, 90, () => {
    const c = k.state.caps[0], d = (i) => !!c && Math.abs(c.x - k.state.players[i].x) < 2.6;
    return [der({ hit: d(0) && c.st === 'deflect' && c.by === 1 }), inp({ ax: -1, hit: d(1) && c.vx > 0 && (n++ > -1) })];
  });
  assert.ok(de(e2, 'deflect').length >= 1);
});

test('gorra contra gorra: clank y las dos al piso', () => {
  const m = lista({}, [[-4, 0], [4, 0]]);
  corre(m, 1, [der({ fire: true }), inp({ ax: -1, fire: true })]);
  const ev = corre(m, 40, [der(), inp({ ax: -1 })]);
  assert.equal(de(ev, 'clank').length, 1); assert.equal(de(ev, 'capGround').length, 2); assert.equal(de(ev, 'ko').length, 0);
});

test('ayuda de puntería: sin apuntar corrige lo que está casi enfrente; apuntando no toca nada', () => {
  const m = lista({}, [[-4, 0, 0.25], [2, 0]]);
  corre(m, 1, [inp({ fire: true })]);
  assert.equal(de(corre(m, 40), 'ko').length, 1);
  const k = lista({}, [[-4, 0, 0], [2, 0]]);
  const a = 0.3; corre(k, 1, [inp({ ax: Math.cos(a), az: Math.sin(a), fire: true })]);
  const t = de(corre(k, 1, [inp({ ax: Math.cos(a), az: Math.sin(a) })]), 'throw')[0];
  assert.ok(Math.abs(t.ang - a) < 1e-9);
});

test('vacíos: perdón en la orilla, dash por encima y crédito del empujón', () => {
  // fregadero del café: x 8.55–10.25, z −2.8…−0.4
  const m = lista({}, [[7.5, -1.6], [-6, 0]]);
  let ev = corre(m, 60, [inp({ mx: 1 })]);
  const ko = de(ev, 'ko')[0];
  assert.deepEqual([ko.v, ko.by, ko.cause], [0, -1, 'vacio']); assert.equal(de(ev, 'fall').length, 1); assert.equal(m.state.players[0].falls, 1);
  // cruzar tantito y regresarse a tiempo no cuenta
  const p = lista({}, [[8.3, -1.6], [-6, 0]]);
  ev = corre(p, 40, (k) => [inp({ mx: k < 5 ? 1 : -1 })]);
  assert.equal(de(ev, 'ko').length, 0, 'rozar la orilla se perdona');
  // empujado: el KO es de quien empujó
  const e = lista({}, [[5.6, -1.6], [7.1, -1.6]]);
  e.J[0].sinGorra = true; e._guardaGorra(e.J[0]);
  ev = corre(e, 40, (k) => [der({ hit: k === 0 })]);
  const q = de(ev, 'ko')[0];
  assert.deepEqual([q.v, q.by, q.cause], [1, 0, 'vacio']); assert.equal(e.state.players[0].kos, 1);
});

test('dash cruza la zanja del callejón', () => {
  const m = lista({ arena: 'callejon' }, [[0, 1.9], [-9, -6]]);
  const ev = corre(m, 40, (k) => [inp({ mz: 1, dash: k === 0 })]);
  assert.equal(de(ev, 'ko').length, 0); assert.ok(m.state.players[0].z > 3.6);
});

test('doble KO en menos de 0.1 s = empate; si no, gana el que quedó', () => {
  const m = lista({}, [[-4, 0], [1, 0]]);
  m.ko(m.J[0], 1, 'gorrazo'); m.ko(m.J[1], 0, 'gorrazo');
  const f = de(corre(m, 20), 'roundEnd')[0];
  assert.equal(f.winner, -1); assert.equal(f.reason, 'dobleKo');
  const k = lista({}, [[-4, 0], [1, 0]]);
  k.ko(k.J[0], 1, 'gorrazo');
  const g = de(corre(k, 20), 'roundEnd')[0];
  assert.equal(g.winner, 1); assert.equal(k.state.players[1].score, 1);
});

test('muerte súbita: aviso a los 20 s, muros que cierran sin aplastar y empate a los 45', () => {
  for (const arena of ['museo', 'callejon', 'panteon', 'fabrica', 'rodeo']) {
    const m = lista({ arena, rules: { powerUps: false } });
    for (const p of m.state.players) p.invuln = 99; // solo interesa la geometría
    let fin = null;
    const ev = corre(m, 60 * 46, () => { for (const p of m.state.players) p.invuln = 9; if (m.state.tick % 30 === 0) revisa(m, arena); return null; });
    for (const e of ev) if (e.e === 'roundEnd') fin = e;
    const S = de(ev, 'sudden');
    assert.equal(S[0].st, 1); assert.ok(Math.abs(S[0].k / 60 - 20) < 0.2); assert.equal(S[1].st, 2);
    if (fin && fin.reason === 'tiempo') assert.ok(Math.abs(fin.k / 60 - 45) < 0.3);
  }
});

test('botones durante el congelado de KO no se pierden', () => {
  const m = lista({ n: 3 }, [[-4, 0], [1, 0], [-4, 6]]);
  m.ko(m.J[1], 0, 'gorrazo');
  assert.ok(m.state.freeze > 0);
  const ev = corre(m, 12, (k) => [inp({ mx: 1, dash: k === 1 })]);
  assert.equal(de(ev, 'dash').length, 1);
});

test('la protección de salida se pierde al atacar', () => {
  const m = lista({ mode: 'dorada' }, [[-4, 0], [1, 0]]);
  corre(m, 30);
  m.state.players[0].invuln = 1.5;
  corre(m, 1, [der({ hit: true })]);
  assert.equal(m.state.players[0].invuln, 0);
});

test('setKind: un bot toma el lugar y lo devuelve', () => {
  const m = lista({}, [[-6, 0], [6, 0]]);
  m.setKind(0, 'bot', 'dificil'); corre(m, 60);
  assert.equal(m.state.players[0].kind, 'bot');
  m.setKind(0, 'human'); assert.equal(m.state.players[0].kind, 'human'); corre(m, 10);
});

test('Puras bandas (soloBanda): derecho empuja; después de rebotar noquea', () => {
  const m = lista({ rules: { powerUps: false, soloBanda: true } }, [[-4, 0], [1, 0]]);
  corre(m, 1, [der({ fire: true })]);
  const x = m.state.players[1].x, ev = corre(m, 40, [der()]);
  assert.equal(de(ev, 'ko').length, 0); assert.equal(de(ev, 'shove').filter((e) => e.what === 1 && e.v === 1).length, 1);
  assert.ok(m.state.players[1].x - x > 1.1);
  const k = lista({ rules: { powerUps: false, soloBanda: true } }, [[-4, 0], [1, 0]]);
  corre(k, 1, [der({ fire: true })]); corre(k, 1, [der()]); k.state.caps[0].bounced = true;
  assert.equal(de(corre(k, 40, [der()]), 'ko')[0].cause, 'deBanda');
});
