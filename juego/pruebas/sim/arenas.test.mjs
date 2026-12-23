// Las 9 arenas: salidas justas, geometría sana, esquinas redondas y la mecánica de cada una.
import test from 'node:test';
import { ARENAS, ARENA_IDS, NIVELES, TUNING, assert, lista, corre, de, inp, pon, createMatch, bots } from './ayuda.mjs';
import { Escenario } from '../../src/sim/arenas.js';
import { ruta } from '../../src/sim/navega.js';

const R = TUNING.player.radius;
const der = (o) => inp({ ax: 1, az: 0, ...o });

test('hay 9 arenas con 8 salidas libres, lejos de huecos, muros y entre sí', () => {
  assert.deepEqual(ARENA_IDS, ['callejon', 'museo', 'azotea', 'popup', 'estudio', 'panteon', 'cafe', 'rodeo', 'fabrica']);
  for (const id of ARENA_IDS) {
    const A = ARENAS[id], e = new Escenario(ARENAS[id]);
    assert.equal(A.spawns.length, 8, id);
    for (const [x, z] of A.spawns) {
      const p = { x, z }; e.resolve(p, R);
      assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-6, `${id}: salida (${x}, ${z}) dentro de algo`);
      assert.ok(e.distVacio(x, z) > 0.8, `${id}: salida (${x}, ${z}) junto a un hueco`);
      for (const [a, b] of A.spawns) if (a !== x || b !== z) assert.ok(Math.hypot(a - x, b - z) > 3, `${id}: salidas pegadas`);
    }
    for (const [x, z] of A.gold) assert.ok(e.distVacio(x, z) > 0.8 && e.holgura(x, z) > 0.4, `${id}: dorada mal puesta`);
  }
});

test('las salidas son simétricas: la mitad de cada lado', () => {
  for (const id of ARENA_IDS) {
    const s = ARENAS[id].spawns;
    for (const [x, z] of s) assert.ok(s.some(([a, b]) => Math.abs(a + x) < 0.3 && Math.abs(b + z) < 0.3), `${id}: (${x}, ${z}) no tiene su espejo`);
  }
});

test('desde cualquier salida se llega caminando a cualquier otra y a la dorada', () => {
  for (const id of ARENA_IDS) {
    const e = new Escenario(ARENAS[id]), [ax, az] = ARENAS[id].spawns[0];
    for (const [x, z] of [...ARENAS[id].spawns.slice(1), ...ARENAS[id].gold]) assert.ok(ruta(e, ax, az, x, z), `${id}: sin camino a (${x}, ${z})`);
  }
});

test('los niveles aparecen a la gente en lugares sanos y los objetos no caen en muros ni huecos', () => {
  for (const n of NIVELES) {
    const e = new Escenario(ARENAS[n.arena]);
    for (const [x, z] of n.spawns || []) { const p = { x, z }; e.resolve(p, R); assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-6 && e.distVacio(x, z) > 0.5, `${n.id}: salida (${x}, ${z})`); }
    for (const [x, z] of n.path || []) assert.ok(e.holgura(x, z) > 0.75 && e.distVacio(x, z) > 0.3, `${n.id}: el carrito choca en (${x}, ${z}) holgura ${e.holgura(x, z).toFixed(2)}`);
    for (const p of n.props || []) for (const s of [-1, 0, 1]) { const m = p.mov || { dx: 0, dz: 0 }, x = p.x + m.dx * s, z = p.z + m.dz * s; assert.ok(e.holgura(x, z) > 0.3, `${n.id}: blanco en muro (${x}, ${z})`); }
  }
});

test('esquinas redondas del rodeo: nadie sale y la gorra rebota hacia adentro', () => {
  const e = new Escenario(ARENAS.rodeo), c = 5;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const p = { x: sx * 12.9, z: sz * 7.9 }; e.resolve(p, R);
    const d = Math.hypot(Math.abs(p.x) - (13 - c), Math.abs(p.z) - (8 - c));
    assert.ok(d <= c - R + 1e-6, `queda a ${d}`);
  }
  const m = lista({ arena: 'rodeo' }, [[7, -2], [-9, 5]]);
  const a = Math.atan2(-1, 1); // derecho a la esquina
  corre(m, 40, [inp({ ax: Math.cos(a), az: Math.sin(a), fire: true })]);
  const ev = corre(m, 60, () => { for (const k of m.state.caps) assert.ok(Math.abs(k.x) < 13 && Math.abs(k.z) < 8); return [inp({ ax: Math.cos(a), az: Math.sin(a) })]; });
  const b = de(ev, 'bounce')[0];
  assert.ok(b && b.nx < 0 && b.nz > 0, 'normal hacia adentro');
});

test('museo: el láser avisa 1.4 s y tumba; con dash también', () => {
  const m = lista({ arena: 'museo' }, [[0, 4], [0, 4.6]]);
  let aviso = -1, prende = -1, ko = null;
  corre(m, 60 * 9, (k) => { const L = m.state.hazards.laser; if (L.st === 'warn' && aviso < 0) aviso = k; if (L.st === 'on') { if (prende < 0) prende = k; if (!ko) pon(m, 0, 2, L.z); } ko = ko || !m.state.players[0].alive; return null; });
  assert.ok(Math.abs((prende - aviso) / 60 - 1.4) < 0.05); assert.ok(ko);
});

test('pop-up: la sombra avisa y la caja tumba a quien se quede; deja una lata', () => {
  const m = lista({ arena: 'popup', rules: { powerUps: true } }, [[-11, 6.3], [11, 6.3]]);
  const ev = corre(m, 60 * 11, () => { const D = m.state.drop; if (D) pon(m, 0, D.x, D.z); else if (m.state.players[0].alive) pon(m, 0, -11, 6.3); return null; });
  assert.ok(de(ev, 'dropWarn').length >= 1 && de(ev, 'dropLand').length >= 1);
  assert.equal(de(ev, 'ko')[0].cause, 'drop');
});

test('estudio: el mandala te arrastra en círculo y avisa antes de cambiar', () => {
  const m = lista({ arena: 'estudio' }, [[2.5, 0], [10, 6]]);
  const ev = corre(m, 60 * 9, null);
  const w = de(ev, 'mandala');
  assert.ok(w.some((e) => e.st === 'warn') && w.some((e) => e.st === 'turn'));
  const k = lista({ arena: 'estudio' }, [[2.5, 0], [10, 6]]); corre(k, 60);
  const p = k.state.players[0];
  assert.ok(Math.abs(p.z) > 1, 'se movió sin tocar nada'); assert.ok(Math.abs(Math.hypot(p.x, p.z) - 2.5) < 0.6, 'gira, no lo avienta');
});

test('panteón: la cripta te saca por la otra, a ti y a tu gorra', () => {
  const m = lista({ arena: 'panteon' }, [[-10.4, 0], [0, 6]]);
  const ev = corre(m, 40, [inp({ mx: -1 })]);
  const p = de(ev, 'portal')[0];
  assert.equal(p.who, 'player'); assert.ok(m.state.players[0].x > 5);
  assert.ok(de(ev, 'portal').length === 1, 'no rebota entre las dos');
  const k = lista({ arena: 'panteon' }, [[-8, 0], [9.5, 0]]);
  corre(k, 40, [inp({ ax: -1, fire: true })]);
  const e2 = corre(k, 60, [inp({ ax: -1 })]);
  assert.ok(de(e2, 'portal').some((e) => e.who === 'cap'));
  assert.deepEqual(de(e2, 'ko').map((e) => [e.v, e.by]), [[1, 0]], 'gorrazo a través del portal');
});

test('café: el chorro avisa 1.2 s, deja charco y en el charco patinas', () => {
  const m = lista({ arena: 'cafe' }, [[-6, 0], [6, 0]]);
  const ev = corre(m, 60 * 10);
  const j = de(ev, 'jet')[0], c = de(ev, 'puddle').find((e) => e.kind === 'coffee');
  assert.ok(Math.abs((c.k - j.k) / 60 - 1.2) < 0.1);
  const frena = (cafe) => { const k = lista({ arena: 'cafe' }, [[-6, 0], [8, 6]]); if (cafe) k.nuevoCharco(-3, 0, 3, -1, 'coffee', 9); corre(k, 30, [inp({ mx: 1 })]); const x = k.state.players[0].x; corre(k, 40); return k.state.players[0].x - x; };
  assert.ok(frena(true) > frena(false) * 2.2, `${frena(true)} vs ${frena(false)}`);
});

test('rodeo: la cabra avisa 1.4 s, embiste y el KO es de quien te aventó', () => {
  const m = lista({ arena: 'rodeo', n: 3 }, [[-6, 0], [6, 4], [0, 6]]);
  let ko = null, aviso = -1, corre0 = -1;
  for (let k = 0; k < 60 * 12 && !ko; k++) {
    const g = m.state.hazards.goat;
    if (g.st === 'warn' && aviso < 0) aviso = k;
    if (g.st === 'run') { if (corre0 < 0) corre0 = k; pon(m, 0, g.x + g.vx * 0.05, g.z + g.vz * 0.05); m.J[0].creditBy = 2; m.J[0].creditT = 1; }
    m.step(null); ko = m.takeEvents().find((e) => e.e === 'ko') || null;
  }
  assert.ok(Math.abs((corre0 - aviso) / 60 - 1.4) < 0.05);
  assert.deepEqual([ko.v, ko.by, ko.cause], [0, 2, 'embestida']);
});

test('fábrica: la banda te lleva, la prensa avisa 1 s y aplasta', () => {
  const B = ARENAS.fabrica.hazards.belts[0], P = ARENAS.fabrica.hazards.presses;
  const m = lista({ arena: 'fabrica' });
  pon(m, 0, B.x, B.z); pon(m, 1, 0, 6);
  const x = m.state.players[0].x; corre(m, 30);
  assert.ok(Math.abs(m.state.players[0].x - x) > 0.6);
  const k = lista({ arena: 'fabrica' }); let ko = null, w = -1, d = -1;
  for (let t = 0; t < 60 * 14 && !ko; t++) {
    const i = k.state.hazards.presses.findIndex((p) => p.st !== 'up');
    if (i >= 0) { const q = P[i]; if (k.state.hazards.presses[i].st === 'warn') { if (w < 0) w = t; } d = t; pon(k, 0, q.x, q.z); } else pon(k, 0, 0, 6);
    k.step(null); ko = k.takeEvents().find((e) => e.e === 'ko') || null;
  }
  assert.equal(ko.cause, 'prensa'); assert.ok(Math.abs((d - w) / 60 - 1) < 0.06, `${(d - w) / 60}`);
});

test('ningún peligro tumba a nadie en los primeros 4 s de la ronda', () => {
  for (const arena of ARENA_IDS) for (let seed = 1; seed < 6; seed++) {
    const m = createMatch({ mode: 'gorrazo', arena, seed, intro: 0, slots: Array.from({ length: 8 }, () => ({ kind: 'human' })) });
    while (m.state.phase !== 'play') m.step(null);
    m.takeEvents();
    assert.equal(de(corre(m, 240), 'ko').length, 0, `${arena} semilla ${seed}`);
  }
});

test('los poderes: cada lata hace lo suyo', () => {
  const con = (power, fn, n = 2) => { const m = lista({ n, rules: { powerUps: true } }, [[-6, 0], [0, 0], [8, 6]].slice(0, n)); m.state.cans.length = 0; m.state.players[0].power = power; return fn(m); };
  con('serigrafia', (m) => { corre(m, 40, [der({ fire: true })]); corre(m, 2, [der()]); assert.equal(m.state.caps.length, 3); assert.equal(m.state.caps.filter((c) => c.ghost).length, 2); });
  con('sticker', (m) => { corre(m, 1, [der({ fire: true })]); corre(m, 1, [der()]); assert.ok(m.state.caps[0].r > 0.7); });
  con('tinta', (m) => { corre(m, 1, [der({ fire: true })]); const ev = corre(m, 60, [der()]); assert.ok(de(ev, 'puddle').some((e) => e.st === 'boom')); assert.notEqual(de(ev, 'ko')[0].cause, 'splash'); }); // 10 ticks más que antes: el gorrazo directo saca, y noquear congela el juego 5
  con('grafiti', (m) => { corre(m, 40, [der({ fire: true })]); const ev = corre(m, 60, [der()]); assert.ok(de(ev, 'tagWall').length + de(ev, 'spray').length >= 1); });
  con('tatuaje', (m) => { pon(m, 1, 1, 1.6); corre(m, 40, [der({ fire: true })]); const ev = corre(m, 40, [der()]); assert.equal(de(ev, 'ko').length, 1); });
  con(null, (m) => { m.ponLata('bordado', -6, 0); corre(m, 3); assert.ok(m.state.players[0].shield); assert.equal(m.dano(m.J[0], 1, 'gorrazo'), 'escudo'); assert.ok(m.state.players[0].alive && !m.state.players[0].shield); });
});

test('latas: aparecen, se recogen y duran un tiro', () => {
  // por minuto, en promedio de cinco partidas: con una sola, 1 de cada 20 semillas fallaba por pura suerte
  let salen = 0, toman = 0;
  for (const seed of [3, 4, 5, 6, 7]) {
    const ev = corre(createMatch({ mode: 'gorrazo', arena: 'callejon', seed, points: 9, slots: bots(4) }), 60 * 60);
    salen += de(ev, 'canSpawn').length / 5; toman += de(ev, 'canTake').length / 5;
  }
  assert.ok(salen > 3 && toman > 2, `por minuto salen ${salen} y toman ${toman}`);
});
