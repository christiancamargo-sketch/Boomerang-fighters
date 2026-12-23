// Lo que le pasa a una familia de verdad: se va la señal, recargan la página, llegan tarde, inundan de mensajes,
// traen otra versión… y la jugada, que todos tienen que ver igual y poder saltar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { espera, hasta, WifiMalo } from './ayuda.mjs';
import { createMatch, codec } from './partida.mjs';
import { creaServidor } from '../../servidor/servidor.mjs';
import { SalaHost, SalaCliente } from '../../src/net/sala.js';
import { SalaHost as HostDelJuego, SalaCliente as ClienteDelJuego, HUELLA } from '../../src/net/red.js';
import { Memoria } from '../../src/net/conexion.js';
import { VERSION } from '../../src/net/protocolo.js';
import { empacaJugada, desempacaJugada } from '../../src/net/repeticion.js';
import { Cinta } from '../../src/app/jugada.js';

let srv;
const abiertos = [], url = (p = srv.puerto) => `ws://127.0.0.1:${p}/ws`;
const caja = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const memoria = () => new Memoria({ sesion: caja(), local: caja() });
const anfitrion = async (o = {}, op = {}) => { const h = new SalaHost({ url: url(), codec, ...op }); abiertos.push(() => h.close()); await h.create({ nombre: 'Prueba', jugadores: [{ name: 'Compu' }], ...o }); return h; };
const cliente = async (h, o = {}) => { const c = new SalaCliente({ url: url(o.puerto), codec, memoria: o.memoria || memoria(), ...o.op }); abiertos.push(() => c.con.para()); await c.join({ codigo: h.codigo, papel: o.papel, jugadores: [{ name: o.name || 'Cel', ...o.perfil }] }); return c; };
const partida = (h, extra = {}) => { const m = createMatch(h.start({ mode: 'gorrazo', arena: 'azotea', seed: 3, intro: 0, points: 1, ...extra })); h.attach(m); return m; };
const avanza = (h, m, n = 30) => { for (let i = 0; i < n; i++) { m.step(h.inputs({})); h.sendState(m.state, m.takeEvents()); } };
before(async () => { srv = creaServidor({ limites: { gracia: 2500, graciaAnfitrion: 2500, salas: 40 } }); await srv.escucha(0, '127.0.0.1'); });
after(async () => { for (const f of abiertos.reverse()) try { f(); } catch { /* ya cerrado */ } await espera(100); await srv.cierra(); });

/** Juega con bots hasta el final y graba la cinta como lo hace la sesión del juego. */
function unaPartida(h, mode = 'gorrazo', extra = {}) {
  const m = partida(h, { mode, ...extra }), ses = { o: { cfg: h.cfg }, tipo: 'anfitrion', S: m.state, jug: h.cfg.slots.map((s, i) => ({ i, kind: 'bot', nombre: s.name })), app: { mundo: { ultimoGolpe: () => false } } }, c = new Cinta(ses);
  for (const p of h.players) m.setKind(p.i, 'bot', 'dificil');
  for (let i = 0; i < 60 * 240 && m.state.phase !== 'matchEnd'; i++) { m.step([]); const e = m.takeEvents(); h.sendState(m.state, e); c.graba(m.state, e, 1 / 60); }
  assert.equal(m.state.phase, 'matchEnd'); return { m, p: c.mejor() };
}

test('se corta justo cuando regresan a la sala: al volver, el invitado llega a la sala y no se queda en la partida', async () => {
  const h = await anfitrion(), w = await new WifiMalo(srv.puerto).abre(), c = await cliente(h, { puerto: w.puerto, name: 'Ana' }); let sala = 0; c.on('sala', () => sala++);
  await hasta(() => h.players.length === 2); const m = partida(h); avanza(h, m); await hasta(() => c.stateAt());
  w.corta(); w.srv.close(); await hasta(() => !c.conectado); h.backToLobby(); await espera(80); w.srv.listen(w.puerto, '127.0.0.1');
  await hasta(() => c.conectado && c.fase === 'sala', 4000, 'regresa a la sala'); assert.equal(sala, 1); assert.equal(c.cfg, null); assert.equal(c.yo.name, 'Ana'); w.cierra();
});

test('se corta justo al terminar: al volver, el invitado ve los resultados completos', async () => {
  const h = await anfitrion(), w = await new WifiMalo(srv.puerto).abre(), c = await cliente(h, { puerto: w.puerto }); let fin = null; c.on('fin', (e) => { fin = e; });
  await hasta(() => h.players.length === 2); const m = partida(h); avanza(h, m); await hasta(() => c.stateAt());
  w.corta(); w.srv.close(); await hasta(() => !c.conectado); const extra = { cuenta: [{ kos: 3 }, { kos: 1 }], chistes: [{ i: 1, id: 'dash', t: 'Puro dash', d: 'x' }], copa: { tabla: [5, 3] } }; h.finish({ winner: 0, order: [0, 1] }, extra); await espera(60); w.srv.listen(w.puerto, '127.0.0.1');
  await hasta(() => fin, 4000, 'le llega el final'); assert.deepEqual(fin.extra, extra); assert.equal(fin.resultado.winner, 0); w.cierra();
});

test('quien creó la sala recarga su página por error: la sala sigue, con la misma gente y sus nombres', async () => {
  const h = await anfitrion(), c = await cliente(h, { name: 'Ana', perfil: { char: 'michi' } }), k = await cliente(h, { name: 'Beto', papel: 'control' }); let sala = 0; c.on('sala', () => sala++);
  await hasta(() => h.players.length === 3); const m = partida(h); avanza(h, m); await hasta(() => c.stateAt()); const ficha = h.ficha; assert.ok(ficha.token);
  h.con.para(1001); clearInterval(h._ping); await hasta(() => !c.anfitrion);
  const h2 = new SalaHost({ url: url(), codec }); abiertos.push(() => h2.close()); const r = await h2.retoma({ ...ficha, jugadores: [{ name: 'Compu' }] }); assert.equal(r.codigo, ficha.codigo);
  await hasta(() => h2.players.length === 3, 3000, 'todos vuelven a presentarse'); assert.deepEqual(h2.players.map((p) => p.name).sort(), ['Ana', 'Beto', 'Compu']); assert.equal(h2.players.find((p) => p.name === 'Ana').char, 'michi');
  await hasta(() => c.fase === 'sala' && k.fase === 'sala' && c.anfitrion); assert.equal(sala, 1); const m2 = partida(h2, { seed: 9 }); avanza(h2, m2); await hasta(() => c.cfg?.seed === 9 && c.stateAt());
  const h3 = new SalaHost({ url: url(), codec }); await assert.rejects(h3.retoma({ token: 'x'.repeat(32) }), (e) => e.codigo === 'noSala');
});

test('pausa: la ve quien llega a media pausa, con el nombre de quien la pidió, y quien solo mira no puede pausar', async () => {
  const h = await anfitrion(), c = await cliente(h, { name: 'Ana' }); const pide = []; h.on('pidePausa', (e) => pide.push(e));
  c.pedirPausa(); await espera(60); assert.equal(pide.length, 0, 'en la sala no hay qué pausar');
  await hasta(() => h.players.length === 2); const m = partida(h); avanza(h, m); await hasta(() => c.stateAt()); c.pedirPausa(); await hasta(() => pide.length === 1); h.pausar(true, 'Ana'); await hasta(() => c.pausada); assert.equal(c.quienPausa, 'Ana');
  const d = await cliente(h, { name: 'Tarde' }); await hasta(() => d.cfg && d.stateAt(), 2000, 've la partida pausada'); assert.equal(d.pausada, true); assert.equal(d.quienPausa, 'Ana'); await hasta(() => d.yo); assert.equal(d.yo.espera, true);
  d.pedirPausa(false); d.pedirPausa(true); await espera(80); assert.equal(pide.length, 1); c.pedirPausa(false); await hasta(() => pide.length === 2); assert.equal(pide[1].si, false);
});

test('asientos: sin huecos cuando alguien sale, y quien esperaba lugar entra al regresar a la sala', async () => {
  const h = await anfitrion({ max: 4 }), a = await cliente(h, { name: 'Ana' }), b = await cliente(h, { name: 'Beto' }), c = await cliente(h, { name: 'Caro' }), d = await cliente(h, { name: 'Dani' }); let lleno = 0; d.on('lleno', () => lleno++);
  await hasta(() => h.players.length === 4); await espera(40); assert.equal(d.yo, null); const m = partida(h); avanza(h, m); a.leave(); await espera(80); assert.equal(h.players.length, 4, 'en partida un bot le cuida el lugar'); assert.equal(d.yo, null);
  h.finish({ winner: 0 }); h.backToLobby(); await hasta(() => d.yo, 2000, 'Dani se sienta'); assert.deepEqual(h.players.map((p) => p.name), ['Compu', 'Beto', 'Caro', 'Dani']); assert.deepEqual(h.players.map((p) => p.i), [0, 1, 2, 3]);
  b.leave(); await hasta(() => h.players.length === 3); assert.deepEqual(h.slots.slice(0, 4).map((s) => s?.name), ['Compu', 'Caro', 'Dani', undefined]); await hasta(() => c.yo.i === 1);
});

test('un celular que inunda de mensajes no atasca a quien simula ni tapa a los demás', async () => {
  const h = await anfitrion(), a = await cliente(h, { name: 'Loco' }), b = await cliente(h, { name: 'Bien' }); await hasta(() => h.players.length === 3); let n = 0; h.on('cambio', () => n++);
  for (let i = 0; i < 280; i++) a.setPerfil({ name: `N${i}` }); await espera(150); assert.ok(n < 60, `solo ${n} cambios de 280`); assert.ok(h.datos.tirados > 200); b.setListo(true); await hasta(() => h.players.find((p) => p.name === 'Bien').listo);
  await espera(1200); a.setPerfil({ name: 'Ya' }); await hasta(() => h.players.some((p) => p.name === 'Ya'), 2000, 'cuando se calma, se le vuelve a hacer caso');
});

test('personaje o ropa que no existe: la interfaz lo cambia antes de sentarlo', async () => {
  const buenos = { osote: 1 }, h = await anfitrion({}, { revisa: (p) => ({ char: Object.hasOwn(buenos, p.char) ? p.char : 'osote', look: {} }) }), a = await cliente(h, { perfil: { char: 'constructor', look: { gorra: '__proto__' } } });
  await hasta(() => h.players.length === 2); assert.equal(h.slots[1].char, 'osote'); assert.deepEqual(h.slots[1].look, {}); a.setPerfil({ char: 'toString' }); await espera(60); assert.equal(h.slots[1].char, 'osote');
});

test('versiones distintas: aviso claro en español, sin entrar a medias', async () => {
  const h = await anfitrion({}, { huella: 'nueva' }), claro = (e) => { assert.equal(e.codigo, 'version'); assert.match(e.message, /otra versión.*carga/i); return true; };
  await assert.rejects(cliente(h, { op: { version: VERSION - 1 } }), claro, 'protocolo viejo'); await assert.rejects(cliente(h, { op: { huella: 'vieja' } }), claro, 'mismo protocolo, otro contenido');
  const c = await cliente(h, { op: { huella: 'nueva' } }); await hasta(() => c.yo); const k = await cliente(h, { papel: 'control' }); await hasta(() => k.yo); // el control no trae el juego: no se compara
  const viejo = new SalaHost({ url: url(), codec, version: VERSION - 1 }); await assert.rejects(viejo.create({}), claro);
  const hj = new HostDelJuego({ url: url() }), cj = new ClienteDelJuego({ url: url(), memoria: memoria() }); assert.equal(hj.huella, HUELLA); assert.equal(cj.huella, HUELLA); assert.match(HUELLA, /^[a-z0-9]{4,8}$/);
});

test('la jugada: todas las pantallas reciben la misma, también quien llega tarde, y se salta por votos', { timeout: 30_000 }, async () => {
  const h = await anfitrion(), a = await cliente(h, { name: 'Ana' }), b = await cliente(h, { name: 'Beto', papel: 'control' }), c = await cliente(h, { name: 'Caro' }); await hasta(() => h.players.length === 4); const avisos = []; b.on('jugada', (e) => avisos.push(e));
  const { m, p } = unaPartida(h); assert.ok(p, 'hubo jugada'); assert.ok(p.f.length > 20); h.jugada(p); await hasta(() => a.rep && c.rep, 3000, 'llega la jugada');
  assert.deepEqual(a.rep, c.rep); assert.equal(a.rep.f.length, p.f.length); assert.equal(a.rep.by, p.by); assert.equal(a.rep.causa, p.causa); assert.deepEqual(a.rep.f.map((q) => q.evs.map((e) => e.e)), p.f.map((q) => q.evs.map((e) => e.e)));
  a.rep.f.forEach((q, k) => q.S.players.forEach((j, i) => assert.ok(Math.hypot(j.x - p.f[k].S.players[i].x, j.z - p.f[k].S.players[i].z) < .003, 'mismo lugar')));
  await hasta(() => a.stateAt()?.phase === 'matchEnd', 3000, 'ven el final'); void m;
  const t = await cliente(h, { name: 'Tarde' }); await hasta(() => t.rep && t.stateAt()?.phase === 'matchEnd', 3000, 'quien llega a media jugada también la ve'); assert.equal(t.rep.f.length, p.f.length);
  let salta = 0; h.on('salta', () => salta++); await hasta(() => avisos.length); assert.deepEqual(avisos[0], { van: 0, de: 2 }); // cuatro personas: hacen falta dos
  a.pedirSalto(); await espera(60); assert.equal(h.rep.votos.size, 0, 'los primeros instantes no cuentan: vienen apretando botones'); await espera(1250); a.pedirSalto(); a.pedirSalto(); t.pedirSalto(); await hasta(() => a.votos.van === 1); await espera(60); assert.equal(salta, 0); assert.equal(h.rep.votos.size, 1, 'un voto por aparato y quien solo mira no vota');
  b.pedirSalto(); await hasta(() => salta === 1); let fin = null; c.on('fin', (e) => { fin = e; }); h.finish({ winner: 0 }, {}); await hasta(() => fin); assert.equal(fin.salto, true);
});

test('la jugada pesa poco en todos los modos y si llega rota no pasa nada', { timeout: 60_000 }, async (t) => {
  const h = await anfitrion(); for (let i = 0; i < 7; i++) h.addBot({ name: `B${i}` });
  for (const [mode, x] of [['gorrazo', {}], ['equipos', {}], ['lata', { points: 2 }], ['pinta', { points: 30 }], ['dorada', { points: 8 }], ['cascarita', { points: 1 }]]) {
    const { p } = unaPartida(h, mode, x); h.finish({}); h.backToLobby(); if (!p) { t.diagnostic(`${mode}: sin jugada`); continue; }
    const b = empacaJugada(p, codec), q = desempacaJugada(b, codec); t.diagnostic(`${mode}: ${p.f.length} cuadros, ${(b.length / 1024).toFixed(1)} KB`); assert.ok(b.length < 90 * 1024, `${mode} pesa ${b.length}`); assert.equal(q.f.length, p.f.length);
    for (let k = 0; k < 60; k++) { const r = b.slice(0, k % 2 ? (Math.random() * b.length) | 0 : b.length); for (let i = 0; i < 6 && r.length; i++) r[(Math.random() * r.length) | 0] = Math.random() * 256; desempacaJugada(r, codec); }
  }
});
