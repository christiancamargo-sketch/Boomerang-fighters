// Sala completa: servidor de verdad, un anfitrión que simula y clientes por un «Wi-Fi malo».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { espera, hasta, WifiMalo } from './ayuda.mjs';
import { faltan, createMatch, codec } from './partida.mjs';
import { creaServidor } from '../../servidor/servidor.mjs';
import { SalaHost, SalaCliente, senalPara } from '../../src/net/sala.js';
import { Memoria } from '../../src/net/conexion.js';
import { Prediccion } from '../../src/net/prediccion.js';
import { entradaVacia } from '../../src/net/protocolo.js';

if (faltan.length) console.log(`# sim incompleta, relleno: ${faltan.join(', ')}`);
let srv;
const abiertos = [];
const url = (p = srv.puerto) => `ws://127.0.0.1:${p}/ws`;
/** Un almacén por «aparato», como el sessionStorage de cada celular. */
const caja = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const memoria = () => new Memoria({ sesion: caja(), local: caja() });
const anfitrion = async (o = {}) => { const h = new SalaHost({ url: url(), codec }); abiertos.push(() => h.close()); await h.create({ nombre: 'Prueba', jugadores: [{ name: 'Compu' }], ...o }); return h; };
const cliente = async (h, o = {}) => {
  const c = new SalaCliente({ url: url(o.puerto), codec, memoria: o.memoria || memoria(), predice: (cfg, i) => new Prediccion(cfg, i) });
  abiertos.push(() => c.con.para());
  await c.join({ codigo: h.codigo, ...o.join, jugadores: o.jugadores || [{ name: o.name || 'Cel' }] });
  return c;
};
/** Ciclo del anfitrión a 60 por segundo, como lo hará main.js. */
function corre(h, m, locales = () => null) {
  let t = performance.now(), ac = 0, vivo = true; const q = { ticks: 0, eventos: [] };
  const v = () => {
    if (!vivo) return;
    const a = performance.now(); ac = Math.min(0.25, ac + (a - t) / 1000); t = a;
    while (ac >= 1 / 60) { ac -= 1 / 60; if (!h.pausada) { m.step(h.inputs(locales())); const e = m.takeEvents(); q.eventos.push(...e); q.ticks++; h.sendState(m.state, e); } }
    setTimeout(v, 4);
  };
  v(); q.para = () => { vivo = false; }; abiertos.push(q.para);
  return q;
}
before(async () => { srv = creaServidor({ limites: { gracia: 1500, graciaAnfitrion: 1500 } }); await srv.escucha(0, '127.0.0.1'); });
after(async () => { for (const f of abiertos.reverse()) try { f(); } catch { /* ya cerrado */ } await espera(100); await srv.cierra(); });

test('sala: entrar, perfiles, nombres repetidos, listo, sacar, vetar y sala llena', async () => {
  const h = await anfitrion({ max: 4 });
  const a = await cliente(h, { jugadores: [{ name: 'Ana', char: 'michi' }, { name: 'Ana', char: 'seri' }] });
  await hasta(() => a.mios.length === 2);
  assert.deepEqual(h.players.map((p) => p.name), ['Compu', 'Ana', 'Ana 2']);
  assert.deepEqual(a.misAsientos, [1, 2]);
  a.setPerfil({ name: 'La <b>Ana</b> con nombre larguísimo', look: { gorra: 'sarape' } }); a.setListo(true); a.setListo(true, 1);
  await hasta(() => h.todosListos && h.slots[1].look?.gorra === 'sarape');
  assert.ok(Array.from(h.slots[1].name).length <= 14);
  h.addBot(); await espera(60);
  const b = await cliente(h, { name: 'Beto' }); // la sala está llena, pero un amigo saca al bot
  await hasta(() => b.yo); assert.equal(b.yo.i, 3); assert.equal(h.players.some((p) => p.tipo === 'bot'), false);
  let lleno = 0; const d = await cliente(h, { name: 'Dani' }); d.on('lleno', () => lleno++);
  await espera(100); assert.equal(d.yo, null); assert.equal(h.players.length, 4);
  let fin = null; b.on('cerrada', (e) => { fin = e; }); h.kick(3, { vetar: true });
  await hasta(() => fin); assert.equal(fin.motivo, 'echado'); assert.match(fin.texto, /sacó/);
  await hasta(() => d.yo); assert.equal(d.yo.i, 3, 'quien esperaba lugar se sienta solo'); assert.deepEqual(h.players.map((p) => p.name).slice(2), ['Ana 2', 'Dani']); // (vetar es por dirección y nunca aplica a la propia compu del anfitrión)
  await assert.rejects(cliente({ codigo: 'ZZZZ' }), (e) => e.codigo === 'noSala' && /sala/i.test(e.message));
  h.close();
});

test('partida: 8 aparatos con retraso, variación y cortes', { timeout: 60_000 }, async (t) => {
  const h = await anfitrion({ jugadores: [] });
  const redes = [], cs = [];
  for (let i = 0; i < 8; i++) {
    const w = await new WifiMalo(srv.puerto, { retraso: 3 + i * 4, variacion: i < 4 ? 8 : 30 }).abre(); abiertos.push(() => w.cierra()); redes.push(w); // ida; la vuelta suma otro tanto
    cs.push(await cliente(h, { name: `J${i}`, puerto: w.puerto }));
  }
  await hasta(() => h.players.length === 8);
  const m = createMatch(h.start({ mode: 'gorrazo', arena: 'azotea', points: 20, seed: 7, intro: 0 })); h.attach(m);
  await hasta(() => cs.every((c) => c.cfg));
  const ciclo = corre(h, m), RAP = 60; // m/s máximos aceptables entre cuadros de un muñeco normal
  const med = cs.map(() => ({ cuadros: 0, nulos: 0, brincos: 0, atras: 0, atraso: [], ev: 0, lista: [], ult: null, tick: 0 }));
  await hasta(() => cs.every((c) => c.stateAt()), 5000, 'primera foto');
  redes.forEach((r) => { r.sube = r.baja = 0; }); const t0 = performance.now(); cs.forEach((c, i) => { med[i].ev = 0; });
  let n = 0;
  while (performance.now() - t0 < 14_000) {
    n++;
    cs.forEach((c, i) => {
      const a = n / 50 + i, q = med[i];
      const inp = { ...entradaVacia(), mx: Math.cos(a), mz: Math.sin(a * 1.3), ax: Math.cos(a * 2), az: Math.sin(a * 2), fire: (n + i * 13) % 70 < 25, dash: (n + i * 7) % 150 < 3 };
      c.sendInput(inp);
      const s = c.stateAt(), ev = c.takeEvents(); q.ev += ev.length; q.lista.push(...ev);
      if (!s) { q.nulos++; return; }
      q.cuadros++; if (c.linea.tick < q.tick) q.atras++; q.tick = c.linea.tick; q.atraso.push((m.state.tick - c.linea.tick) * 16.67);
      const ahora = performance.now();
      if (q.ult && q.ult.r === s.round) for (const p of s.players) { const o = q.ult.p[p.i]; if (o && o.alive && p.alive) { const v = Math.hypot(p.x - o.x, p.z - o.z) / Math.max(0.012, (ahora - q.ult.t) / 1000); if (v > RAP) q.brincos++; } }
      q.ult = { t: ahora, r: s.round, p: s.players.map((p) => ({ x: p.x, z: p.z, alive: p.alive })) };
    });
    if (n === 300) redes[7].congela(400); // un tropezón de Wi-Fi
    await espera(16);
  }
  const seg = (performance.now() - t0) / 1000; ciclo.para();
  const med50 = (l, p = 0.5) => l.sort((a, b) => a - b)[Math.floor(l.length * p)] | 0;
  for (let i = 0; i < 8; i++) {
    const s = cs[i].stats(), q = med[i], pr = s.prediccion[0];
    t.diagnostic(`J${i} ida ${redes[i].retraso}+${redes[i].variacion}ms · baja ${(redes[i].baja / seg / 1024).toFixed(1)} KB/s · sube ${(redes[i].sube / seg / 1024).toFixed(1)} KB/s · se ve ${med50(q.atraso)} ms atrás (p95 ${med50(q.atraso, 0.95)}) · colchón ${s.colchon} · secos ${s.secos}/${s.cuadros} · brincos ${q.brincos} · predicción med ${pr.mediana} p95 ${pr.p95} máx ${pr.max} m · ${q.ev} eventos`);
  }
  const st = h.stats(); t.diagnostic(`foto: ${st.porFoto.toFixed(0)} bytes de ${st.crudoPorFoto.toFixed(0)} · ${(st.fotos / seg).toFixed(1)} por segundo · ${(ciclo.ticks / seg).toFixed(1)} ticks/s`);
  for (let i = 0; i < 8; i++) {
    const s = cs[i].stats(), q = med[i];
    assert.equal(q.atras, 0, `J${i}: el tiempo nunca regresa`);
    assert.equal(s.malas, 0);
    assert.ok(redes[i].baja / seg < 80 * 1024, 'menos de 80 KB/s por aparato');
    assert.ok(s.secos / s.cuadros < 0.06, `J${i}: ${s.secos} cuadros sin datos de ${s.cuadros}`);
    assert.ok(q.brincos < q.cuadros * 0.01, `J${i}: ${q.brincos} brincos`);
  }
  // Los eventos llegan completos y en orden
  const mando = ciclo.eventos.map((e) => JSON.stringify(e)); assert.ok(mando.length > 20);
  // Tu propio tiro y tu dash salen en tu pantalla al apretar, antes de que conteste el anfitrión (adelanto.js): ésos se cuentan aparte.
  const mio = (e, i) => e.i === i && (e.e === 'throw' || e.e === 'dash'), ajenos = (l, i) => l.filter((e) => !mio(e, i)).map((e) => JSON.stringify(e)), cuantos = (l, i, k) => l.filter((e) => mio(e, i) && e.e === k).length;
  await hasta(() => { cs.forEach((c, i) => { c.stateAt(); med[i].lista.push(...c.takeEvents()); }); return med.every((q, i) => ajenos(q.lista, i).length >= ajenos(ciclo.eventos, i).length); }, 2000, 'últimos eventos');
  med.forEach((q, i) => {
    assert.deepEqual(ajenos(q.lista, i), ajenos(ciclo.eventos, i));
    for (const k of ['throw', 'dash']) {
      const hubo = cuantos(ciclo.eventos, i, k), vio = cuantos(q.lista, i, k); if (vio !== hubo) t.diagnostic(`J${i}: ${k} suyos ${vio} en su pantalla, ${hubo} en la anfitriona`);
      assert.ok(vio >= hubo, `J${i}: no se pierde ningún ${k} suyo (${vio} de ${hubo})`); assert.ok(vio <= hubo + 2 + hubo * 0.15, `J${i}: ni salen de más (${vio} de ${hubo})`);
    }
  });
  h.close();
});

test('se corta el Wi-Fi: un bot juega y al volver recupera su muñeco', { timeout: 30_000 }, async () => {
  const h = await anfitrion(); const w = await new WifiMalo(srv.puerto, { retraso: 5 }).abre(); abiertos.push(() => w.cierra());
  const mem = memoria(), c = await cliente(h, { name: 'Ana', puerto: w.puerto, memoria: mem }); await hasta(() => h.players.length === 2);
  const m = createMatch(h.start({ mode: 'gorrazo', arena: 'callejon', seed: 3, intro: 0 })); h.attach(m); const ciclo = corre(h, m);
  const manda = setInterval(() => c.sendInput({ ...entradaVacia(), mx: 1 }), 16); abiertos.push(() => clearInterval(manda));
  await hasta(() => c.stateAt()); assert.equal(m.state.players[1].kind, 'human');
  const av = []; for (const e of ['ausente', 'vuelve', 'sale']) h.on(e, () => av.push(e)); for (const e of ['reconectando', 'reconectado']) c.on(e, () => av.push(e));
  for (let k = 0; k < 3; k++) { // tres cortes seguidos
    w.corta(); await hasta(() => m.state.players[1].kind === 'bot', 2500, 'bot'); await hasta(() => c.conectado && m.state.players[1].kind === 'human', 5000, 'vuelve');
  }
  assert.equal(c.yo.i, 1); assert.ok(av.includes('vuelve') && av.includes('reconectado') && !av.includes('sale'));
  const t1 = c.linea.tick; await espera(300); c.stateAt(); assert.ok(c.linea.tick > t1, 'sigue llegando la partida');
  // Recargar la página (aparato nuevo con la misma memoria) también regresa al mismo asiento
  c.con.para(1001); await hasta(() => !h.slots[1].conectado);
  const c2 = await cliente(h, { name: 'Ana', memoria: mem }); await hasta(() => c2.yo && c2.stateAt()); assert.equal(c2.yo.i, 1); assert.equal(h.players.length, 2);
  // Si no vuelve en el tiempo de gracia, se libera el asiento al terminar
  c2.con.para(1001); await hasta(() => h.slots[1]?.fuera, 4000, 'gracia'); assert.equal(m.state.players[1].kind, 'bot');
  ciclo.para(); h.finish({}); assert.equal(h.players.length, 1);
  h.close();
});

test('pausa, fin, volver a la sala y segunda partida; quien entra a media partida espera', { timeout: 20_000 }, async () => {
  const h = await anfitrion(); const c = await cliente(h, { name: 'Ana' }); const av = []; for (const e of ['inicio', 'pausa', 'fin', 'sala', 'app']) c.on(e, (d) => av.push([e, d]));
  await hasta(() => h.players.length === 2);
  let m = createMatch(h.start({ mode: 'gorrazo', arena: 'azotea', seed: 1, intro: 0 })); h.attach(m); let ciclo = corre(h, m);
  await hasta(() => c.stateAt());
  let pide = null; h.on('pidePausa', (e) => { pide = e; }); c.pedirPausa(); await hasta(() => pide); assert.equal(pide.nombre, 'Ana');
  h.pausar(true, pide.nombre); await hasta(() => c.pausada); await espera(250); c.stateAt(); const k = c.linea.tick; await espera(150); c.stateAt(); assert.equal(c.linea.tick, k, 'congelado');
  h.pausar(false); await hasta(() => { c.stateAt(); return c.linea.tick > k + 10; });
  const d = await cliente(h, { name: 'Tarde' }); await hasta(() => d.yo); assert.equal(d.yo.espera, true); assert.equal(d.cfg.slots.length, 2); await hasta(() => d.stateAt(), 3000, 'mira la partida');
  h.broadcast('copa', { tabla: [1, 2] }); ciclo.para(); h.finish({ winner: 1 }, { x: 1 }); await hasta(() => c.fase === 'fin');
  h.backToLobby(); await hasta(() => c.fase === 'sala' && d.fase === 'sala');
  m = createMatch(h.start({ mode: 'gorrazo', arena: 'azotea', seed: 2, intro: 0 })); h.attach(m); ciclo = corre(h, m);
  await hasta(() => d.stateAt()?.players.length === 3); assert.deepEqual(d.misAsientos, [2]); ciclo.para();
  assert.deepEqual(av.map((x) => x[0]), ['inicio', 'pausa', 'pausa', 'app', 'fin', 'sala', 'inicio']); assert.deepEqual(av[4][1], { resultado: { winner: 1 }, extra: { x: 1 } });
  h.close();
});

test('el anfitrión se cae y vuelve; si no vuelve o cierra, todos se enteran', { timeout: 20_000 }, async () => {
  const h = await anfitrion(); const c = await cliente(h, { name: 'Ana' }); await hasta(() => h.players.length === 2);
  const m = createMatch(h.start({ mode: 'gorrazo', arena: 'azotea', seed: 1, intro: 0 })); h.attach(m); const ciclo = corre(h, m); await hasta(() => c.stateAt());
  const av = []; c.on('anfitrion', (e) => av.push(e.presente)); let fin = null; c.on('cerrada', (e) => { fin = e; });
  h.con.ws.close(); await hasta(() => av.length === 2, 4000, 'se fue y volvió'); assert.deepEqual(av, [false, true]);
  const k = c.linea.tick; await hasta(() => { c.stateAt(); return c.linea.tick > k + 20; }, 3000, 'sigue'); assert.equal(m.state.players[1].kind, 'human');
  ciclo.para(); h.close(); await hasta(() => fin, 3000, 'aviso'); assert.match(fin.texto, /sala|anfitri|cerr/i);
  const h2 = await anfitrion(), c2 = await cliente(h2, { name: 'Ana' }); let f2 = null; c2.on('cerrada', (e) => { f2 = e; });
  h2.con.para(1001); await hasta(() => f2, 5000, 'gracia del anfitrión'); assert.ok(f2.texto.length > 10);
});

test('Cascarita por la red: equipos, balón, gol, resultado y regreso a la sala', { timeout: 30_000 }, async () => {
  const h = await anfitrion(); h.addBot(); h.addBot(); const c = await cliente(h, { name: 'Ana', jugadores: [{ name: 'Ana', team: 1 }] }); await hasta(() => h.players.length === 4 && c.yo);
  h.players.forEach((s, i) => { s.team = i % 2; }); const m = createMatch(h.start({ mode: 'cascarita', arena: 'popup', points: 2, seed: 5, intro: 0 })), S = m.state; h.attach(m); await hasta(() => c.cfg?.mode === 'cascarita' && c.fase === 'partida');
  assert.deepEqual(c.cfg.slots.map((s) => s.team), [0, 1, 0, 1]); const ciclo = corre(h, m), ev = []; await hasta(() => c.stateAt()?.ball && S.phase === 'play', 8000, 'saque');
  let lejos = 0, n = 0; const t0 = Date.now(); while (Date.now() - t0 < 1500) { const q = c.stateAt(); ev.push(...c.takeEvents()); if (q?.ball && S.ball.st === 'juego' && q.ball.st === 'juego') { n++; assert.ok(Number.isFinite(q.ball.x + q.ball.z + q.ball.y)); lejos = Math.max(lejos, Math.hypot(q.ball.x - S.ball.x, q.ball.z - S.ball.z)); } await espera(16); }
  assert.ok(n > 5, 'el balón viaja'); assert.ok(lejos < 6, `el invitado ve el balón a ${lejos.toFixed(1)} m de donde está`); // va unas décimas atrás y un cañonazo corre a 21 m/s
  const gol = async (k) => { await hasta(() => S.phase === 'play', 9000, 'que siga el juego'); S.players.forEach((p, i) => { p.x = i % 2 ? 4 : -4; p.z = -6; }); m.fut.tiro = null; m.fut.ult = [{ i: 0, t: 0, tipo: 'gorra' }]; Object.assign(S.ball, { x: 10.4, z: 0, y: 0, vx: 12, vz: 0, st: 'juego', by: 0 }); await hasta(() => { const q = c.stateAt(); ev.push(...c.takeEvents()); return q.teamScore[0] >= k; }, 5000, `gol ${k}`); };
  await gol(1); assert.equal(c.stateAt().ball.st, 'gol'); await gol(2); await hasta(() => { c.stateAt(); ev.push(...c.takeEvents()); return S.phase === 'matchEnd' && ev.some((e) => e.e === 'matchEnd'); }, 9000, 'final'); ciclo.para();
  const G = ev.filter((e) => e.e === 'goal' && e.team === 0); assert.ok(G.length >= 2 && G.at(-1).fin, 'los goles llegan con su autor'); assert.equal(G.at(-1).i, 0); assert.equal(S.result.team, 0);
  h.finish({ team: 0, order: S.result.order }, { modo: 'cascarita', teamScore: S.teamScore }); await hasta(() => c.fase === 'fin'); h.backToLobby(); await hasta(() => c.fase === 'sala'); h.close();
});

test('Cascarita: lo que siente el control en la mano', () => {
  const g = { e: 'goal', i: 0, team: 0, own: false }; assert.deepEqual(senalPara(g, 0, 0), ['gol']); assert.deepEqual(senalPara({ ...g, own: true, team: 1 }, 0, 0), ['autogol']); assert.deepEqual(senalPara(g, 2, 0), ['golazo', 1]); assert.deepEqual(senalPara(g, 1, 1), ['golazo', 0]);
  assert.deepEqual(senalPara({ e: 'kick', i: 3, fuerte: true }, 3, 1), ['canonazo']); assert.equal(senalPara({ e: 'kick', i: 3, fuerte: false }, 3, 1), null);
});
