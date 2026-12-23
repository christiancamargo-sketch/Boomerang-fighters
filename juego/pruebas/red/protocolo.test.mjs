// Protocolo, interpolación y basura: nada que llegue por la red debe tronar el juego.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { espera, hasta, Crudo } from './ayuda.mjs';
import { createMatch, codec } from './partida.mjs';
import * as P from '../../src/net/protocolo.js';
import { ColaEntradas } from '../../src/net/entradas.js';
import { LineaTiempo, interpola, extrapola, mezclaAngulo } from '../../src/net/interpolacion.js';
import { creaServidor } from '../../servidor/servidor.mjs';
import { SalaHost, SalaCliente } from '../../src/net/sala.js';

const az = (n) => Math.floor(Math.random() * n);
const cierra = []; after(async () => { for (const f of cierra.reverse()) await f(); });

test('entradas: 9 bytes, ida y vuelta, y basura rechazada', () => {
  for (let k = 0; k < 2000; k++) {
    const e = P.redondeaEntrada({ mx: Math.random() * 2 - 1, mz: Math.random() * 2 - 1, ax: Math.random() * 2 - 1, az: Math.random() * 2 - 1, fire: az(2) > 0, dash: az(2) > 0, hit: az(2) > 0, call: az(2) > 0 });
    const b = P.empacaEntrada(az(4), az(65536), e), d = P.desempacaEntrada(b);
    assert.equal(b.length, 9); assert.deepEqual(d.input, e);
  }
  for (let k = 0; k < 20_000; k++) {
    const b = randomBytes(az(14)); if (b.length && az(2)) b[0] = P.BIN.ENTRADA;
    const d = P.desempacaEntrada(b);
    if (d) for (const v of [d.input.mx, d.input.mz, d.input.ax, d.input.az]) assert.ok(v >= -1 && v <= 1);
  }
});

test('fotos: la diferencia reconstruye exacto en una partida entera y nunca truena con basura', () => {
  const m = createMatch({ mode: 'gorrazo', arena: 'callejon', seed: 9, slots: Array.from({ length: 8 }, (_, i) => ({ name: `J${i}`, kind: 'human' })) });
  let base = null, n = 0, chico = 0, crudo = 0;
  for (let t = 0; t < 60 * 60; t++) {
    m.step(Array.from({ length: 8 }, (_, i) => ({ ...P.entradaVacia(), mx: Math.cos(t / 40 + i), mz: Math.sin(t / 31 + i), ax: Math.cos(t / 17), az: Math.sin(t / 17), fire: (t + i * 9) % 60 < 30, dash: (t + i * 5) % 120 < 3 }))); m.takeEvents();
    if (t % 2) continue;
    const d = codec.encodeState(m.state); if (n++ % 30 === 0) { base = Uint8Array.from(d); continue; }
    const x = P.diferencia(base, d); assert.deepEqual(Buffer.from(P.aplicaDiferencia(base, x)), Buffer.from(d)); chico += x.length; crudo += d.length;
    if (t % 200 === 4) { const f = P.desempacaFoto(P.empacaFoto(P.BIN.DELTA, { clave: 7, tick: t, ms: 123.4, acks: [{ peer: 3, sub: 1, seq: 65535 }] }, x)); assert.deepEqual(f.acks, [{ peer: 3, sub: 1, seq: 65535 }]); assert.equal(f.tick, t); }
  }
  assert.ok(chico < crudo);
  for (let k = 0; k < 20_000; k++) {
    try { P.aplicaDiferencia(base, randomBytes(az(60))); } catch (e) { assert.ok(e instanceof Error && !(e instanceof RangeError && /allocation/.test(e.message))); }
    const b = randomBytes(az(40)); if (b.length) b[0] = 2 + az(2); P.desempacaFoto(b);
  }
});

test('textos: nombres, ropa y códigos quedan limpios', () => {
  assert.equal(P.limpiaNombre('  <img src=x>\u0000\u202eAna  '.repeat(3)).length <= 14, true);
  assert.equal(P.limpiaNombre(''), 'Jugador'); assert.equal(P.limpiaNombre({}), 'Jugador'); assert.equal(P.limpiaCodigo('b7-km'), 'B7KM');
  const hondo = {}; let q = hondo; for (let i = 0; i < 40; i++) q = q.a = {}; assert.ok(JSON.stringify(P.limpiaLook(hondo) ?? null).length < 400);
  assert.equal(P.limpiaLook(JSON.parse('{"__proto__":{"x":1}}'))?.x, undefined); assert.equal({}.x, undefined);
  for (const t of ['', '[', '1', 'null', '[]', '{"t":1', 'x'.repeat(99)]) assert.equal(P.leeJSON(t), null);
});

test('cola de entradas: una por tick, no repite, no pierde toques cortos y no acumula retraso', () => {
  const c = new ColaEntradas(); const v = P.entradaVacia(); let s = 65530, dash = 0, unicas = 0;
  for (let t = 0; t < 600; t++) {
    const k = [0, 1, 1, 2][t % 4]; // llegan a brincos
    for (let j = 0; j < k; j++) { s = (s + 1) & 0xffff; unicas++; const input = { ...v, dash: s % 40 === 0, mx: 1 }, e = { sub: 0, seq: s, botones: P.botonesDe(input), input }; c.mete(e); c.mete(e); }
    const i = c.saca(); if (i?.dash) dash++;
  }
  assert.ok(dash >= 13, `toques de dash vistos: ${dash}`); assert.ok(c.q.length <= 6, `en espera: ${c.q.length}`); assert.equal(c.recibidas, unicas);
});

test('interpolación: ángulos por el lado corto, teletransportes de golpe y adivinar con tope', () => {
  assert.ok(Math.abs(mezclaAngulo(3.1, -3.1, 0.5)) > 3.1);
  const J = (o) => ({ i: 0, x: 0, z: 0, vx: 6, vz: 0, face: 0, aim: 0, alive: true, ...o }), E = (tick, o) => ({ tick, phase: 'play', players: [J(o)], caps: [] });
  assert.ok(Math.abs(interpola(E(0), E(2, { x: 0.2 }), 0.5).players[0].x - 0.1) < 1e-9);
  const tp = interpola(E(0), E(2, { x: 9 }), 0.4).players[0].x; assert.ok(tp === 0 || tp === 9, 'portal: no se desliza');
  const s = extrapola(E(0), 0.05).players[0].x; assert.ok(s > 0.2 && s < 0.35);
  const l = new LineaTiempo(); let prev = -1, brinco = 0; // fotos con variación de 40 ms
  const F = []; for (let k = 0; k < 300; k++) F.push([k * 2, k * 33.33, 1000 + k * 33.33 + Math.random() * 40]);
  let j = 0; for (let t = 1000; t < 10_500; t += 16.67) { while (j < F.length && F[j][2] <= t) { l.mete(F[j][0], F[j][1], E(F[j][0], { x: F[j][0] / 10 }), F[j][2]); j++; } const e = l.en(t); if (!e) continue; const x = e.players[0].x; if (prev >= 0 && t > 1500) { assert.ok(x >= prev - 1e-6); brinco = Math.max(brinco, x - prev); } prev = x; }
  assert.ok(brinco < 0.19, `paso máximo ${brinco.toFixed(3)} (ideal 0.1)`);
  const x0 = l.en(10_700)?.players[0].x, x1 = l.en(12_000)?.players[0].x; assert.ok(Math.abs(x1 - x0) < 1e-6, 'sin datos se queda quieto');
});

test('basura por la red: la sala sigue viva y los demás ni se enteran', { timeout: 30_000 }, async () => {
  const srv = creaServidor({}); await srv.escucha(0, '127.0.0.1'); cierra.push(() => srv.cierra());
  const url = `ws://127.0.0.1:${srv.puerto}/ws`, h = new SalaHost({ url, codec }); cierra.push(() => h.close());
  await h.create({ jugadores: [{ name: 'Compu' }] });
  const bueno = new SalaCliente({ url, codec }); cierra.push(() => bueno.con.para()); await bueno.join({ codigo: h.codigo, jugadores: [{ name: 'Ana' }] }); await hasta(() => h.players.length === 2);
  const m = createMatch(h.start({ mode: 'gorrazo', arena: 'callejon', seed: 1, intro: 0 })); h.attach(m);
  const t = setInterval(() => { m.step(h.inputs()); h.sendState(m.state, m.takeEvents()); bueno.sendInput(P.entradaVacia()); }, 16); cierra.push(() => clearInterval(t));
  const claves = ['hola', 'perfil', 'listo', 'mas', 'menos', 'emote', 'pausa', 'app', 'clave', 'inicio', 'fin', '__proto__'], cosa = () => [null, 1e9, -1, 'x'.repeat(az(300)), {}, [], { name: { a: 1 } }, true, [[[[]]]], { char: 'constructor', look: { gorra: '__proto__' } }][az(10)];
  for (let v = 0; v < 6; v++) {
    const c = await Crudo.abre(srv.puerto); c.json({ s: 'entrar', v: P.VERSION, papel: 'pantalla', codigo: h.codigo }); await espera(20);
    for (let k = 0; k < 200 && !c.cerrado; k++) {
      if (az(2)) c.json({ t: claves[az(claves.length)], p: cosa(), sub: cosa(), d: cosa(), jugadores: cosa(), si: cosa(), id: cosa(), n: cosa(), i: cosa() });
      else { const b = randomBytes(1 + az(20)); b[0] = 1 + az(5); c.marco(2, b); }
      if (k % 20 === 0) await espera(2);
    }
    c.fin();
  }
  const k = bueno.linea.tick; await hasta(() => { bueno.stateAt(); return bueno.linea.tick > k + 30; }, 4000, 'la partida sigue');
  assert.equal(bueno.stats().malas, 0); assert.equal(h.slots[1].name, 'Ana'); assert.ok(h.players.length <= 8);
});
