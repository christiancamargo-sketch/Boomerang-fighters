// El control del celular, probado con un navegador de verdad en modo iPhone/Android.
// Toma fotos en pruebas/capturas/red/ para revisarlas a ojo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deFuera, espera, hasta } from './ayuda.mjs';
import { creaServidor } from '../../servidor/servidor.mjs';
import { armaControl } from '../../servidor/construir-control.mjs';
import { SalaHost } from '../../src/net/sala.js';
import { createMatch } from './partida.mjs';

const pw = deFuera('playwright');
const FOTOS = join(dirname(fileURLToPath(import.meta.url)), '..', 'capturas', 'red');
const salta = pw ? false : 'falta playwright';
let srv, host, nav, base, html;

/** Estado mínimo con la forma del contrato, para mover el tablero del control a mano. */
const estado = (o = {}) => ({
  tick: 1, phase: 'playing', round: 1,
  players: host.players.map((s) => ({ i: s.i, alive: true, benched: false, hasCap: true, score: 0, kos: 0, lives: null, power: null, shield: false, dashCd: 0, stun: 0, team: s.i, respawnT: 0 })),
  caps: [], ...o,
});
let tick = 1;
const manda = (cambia = () => {}, ev = []) => { const s = estado(); s.tick = ++tick; cambia(s.players[1], s); host._hudMs = -1e9; host.sendState(s, ev); };

before(async () => {
  if (salta) return;
  mkdirSync(FOTOS, { recursive: true });
  html = await armaControl();
  srv = creaServidor({ controlHtml: async () => html });
  await srv.escucha(0, '127.0.0.1');
  base = `http://127.0.0.1:${srv.puerto}`;
  host = new SalaHost({ url: `ws://127.0.0.1:${srv.puerto}/ws` });
  await host.create({ nombre: 'Taller INKCAP', jugadores: [{ name: 'Compu', char: 'axo' }], config: { mode: 'todos' } });
  nav = await pw.chromium.launch();
});
after(async () => { await nav?.close(); host?.close(); await srv?.cierra(); });

async function celular(nombre, { horizontal = false } = {}) {
  const d = { ...pw.devices[nombre] };
  delete d.defaultBrowserType;
  if (horizontal) { const { width: w, height: h } = d.screen || d.viewport; d.viewport = { width: Math.max(w, h) - 94, height: Math.min(w, h) - 21 - 0 }; }
  const ctx = await nav.newContext({ ...d, locale: 'es-MX' });
  const p = await ctx.newPage(); p.setDefaultTimeout(4000);
  p.fallas = [];
  p.on('pageerror', (e) => { p.fallas.push(e.message); console.log('# FALLA', e.stack?.slice(0, 300)); });
  p.on('console', (m) => { if (m.type() === 'error') { p.fallas.push(m.text()); console.log('# CONSOLA', m.text().slice(0, 400)); } });
  const cdp = await ctx.newCDPSession(p);
  // Con touchEnd se nombran los dedos que se levantan (vacío = todos)
  p.dedos = (tipo, l) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: l.map(([id, x, y]) => ({ id, x, y })) });
  return p;
}
const foto = (p, n) => p.screenshot({ path: join(FOTOS, `${n}.png`) });
const centro = (p, sel) => p.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });

test('entrar, elegir y jugar desde un iPhone (vertical y horizontal)', { skip: salta }, async () => {
  const p = await celular('iPhone 13');
  await p.goto(`${base}/e?sala=${host.codigo}`);
  await p.waitForSelector('.modo'); await espera(150);
  await foto(p, '01-elige-vertical');
  await p.tap('[data-m=control]');
  await p.waitForSelector('.sala .listo');
  await hasta(() => host.players.length === 2, 3000, 'que se siente');
  await espera(400); await foto(p, '02-sala-vertical');
  await p.tap('.der'); await p.tap('.der');
  await p.fill('.nombre input', 'Beto'); await p.keyboard.press('Enter');
  await p.locator('[data-g=sarape]').click();
  await hasta(() => host.players[1].name === 'Beto' && host.players[1].look?.gorra === 'sarape', 3000, 'perfil');
  await p.tap('.listo');
  await hasta(() => host.players[1].listo, 2000, 'listo');
  await espera(500); await foto(p, '03-sala-listo');
  assert.ok(host.todosListos);

  host.start({ mode: 'todos', arena: 'patio' });
  await p.waitForSelector('.mando'); manda(); await espera(300);
  await foto(p, '04-mando-vertical');

  // Horizontal
  await p.setViewportSize({ width: 750, height: 342 }); await espera(250);
  await foto(p, '05-mando-horizontal');

  const [lx, ly] = await centro(p, '.lanza'), [dx, dy] = await centro(p, '.bdash'), [gx, gy] = await centro(p, '.bgolpe');
  const saca = () => host.inputs()[1];
  const mira = async (fn, txt) => { let u; await hasta(() => { u = saca() || u; return u && fn(u); }, 1500, txt); return u; };

  // Palanca a la derecha y al mismo tiempo apuntar hacia arriba con el otro pulgar
  await p.dedos('touchStart', [[1, 150, 220]]);
  await p.dedos('touchMove', [[1, 210, 220]]);
  await mira((u) => u.mx > 0.95 && Math.abs(u.mz) < 0.05, 'palanca');
  await p.dedos('touchStart', [[1, 210, 220], [2, lx, ly]]);
  await mira((u) => u.fire && u.mx > 0.95, 'cargar mientras corre');
  await p.dedos('touchMove', [[1, 210, 220], [2, lx - 5, ly - 60]]);
  const a = await mira((u) => u.fire && u.az < -0.9, 'apuntar');
  assert.ok(Math.abs(a.ax) < 0.15);
  await espera(420); await foto(p, '06-mando-apuntando');
  await p.dedos('touchEnd', [[2, lx - 5, ly - 60]]);
  const s = await mira((u) => !u.fire, 'soltar');
  assert.ok(s.az < -0.9, 'al soltar conserva la puntería');
  manda((y) => { y.hasCap = false; y.kos = 1; y.score = 1; y.dashCd = 0.8; }, [{ e: 'throw', i: 1, charge: 1 }]);
  await espera(120); await foto(p, '07-mando-gorra-vuela');
  await espera(500); await foto(p, '08-mando-sin-gorra');
  // Llamar a la gorra es tocar el mismo lugar
  await p.dedos('touchStart', [[1, 210, 220], [3, lx, ly]]); await mira((u) => u.fire, 'llamar');
  await p.dedos('touchEnd', [[3, lx, ly]]);
  await p.dedos('touchStart', [[1, 210, 220], [4, dx, dy]]); await mira((u) => u.dash, 'dash'); await p.dedos('touchEnd', [[4, dx, dy]]);
  await p.dedos('touchStart', [[1, 210, 220], [5, gx, gy]]); await mira((u) => u.hit, 'golpe'); await espera(60); await foto(p, '09-mando-golpe'); await p.dedos('touchEnd', []);
  const q = await mira((u) => !u.mx && !u.hit && !u.dash && !u.fire, 'todo suelto');
  assert.equal(q.mz, 0);

  manda((y) => { y.power = 'tinta'; y.kos = 2; y.score = 2; }, [{ e: 'ko', v: 0, by: 1 }]);
  await espera(190); await foto(p, '10-mando-gorrazo');
  manda((y) => { y.alive = false; y.kos = 2; y.score = 2; }, [{ e: 'ko', v: 1, by: 0, cause: 'cap' }]);
  await espera(700); await foto(p, '11-noqueado-horizontal');
  let grito = null; host.on('emote', (e) => { grito = e; });
  await p.tap('[data-k=risa]'); await hasta(() => grito, 1500, 'grito'); assert.deepEqual(grito, { i: 1, id: 'risa' });
  await p.setViewportSize({ width: 390, height: 664 }); await espera(250); await foto(p, '12-noqueado-vertical');

  host.pausar(true, 'Compu'); await p.waitForSelector('[data-capa=pausa]'); await espera(100); await foto(p, '13-pausa');
  let pide = null; host.on('pidePausa', (e) => { pide = e; }); await p.tap('[data-capa=pausa] button'); await hasta(() => pide, 1500, 'seguir'); assert.equal(pide.si, false);
  host.pausar(false);
  manda((y) => { y.kos = 5; y.score = 5; }); await espera(80);
  host.finish({ ganador: 1 }); await p.waitForSelector('[data-capa=fin]'); await espera(150); await foto(p, '14-fin');
  host.backToLobby(); await p.waitForSelector('.sala .listo');
  await p.setViewportSize({ width: 750, height: 342 }); await espera(300); await foto(p, '15-sala-horizontal');
  await p.goto(`${base}/e?sala=${host.codigo}`); await p.waitForSelector('.modo'); await espera(200); await foto(p, '16-elige-horizontal');
  assert.deepEqual(p.fallas, []);
  await p.context().close();
});

test('se va el Wi-Fi y vuelve: mismo asiento, sin tocar nada', { skip: salta }, async () => {
  const p = await celular('Pixel 7');
  await p.goto(`${base}/control?sala=${host.codigo}`);
  await p.waitForSelector('.sala .listo');
  const yo = await p.evaluate(() => window.GORRAZO_CONTROL.cliente.yo.i);
  await p.context().setOffline(true);
  await p.evaluate(() => window.GORRAZO_CONTROL.cliente.con.ws.close());
  await p.waitForSelector('[data-capa=red]'); await espera(100); await foto(p, '17-sin-wifi');
  await p.context().setOffline(false);
  await p.waitForSelector('[data-capa=red]', { state: 'detached', timeout: 12_000 });
  assert.equal(await p.evaluate(() => window.GORRAZO_CONTROL.cliente.yo.i), yo);
  // Recargar la página también recupera el lugar
  await p.reload(); await p.waitForSelector('.sala .listo');
  await hasta(() => p.evaluate(() => window.GORRAZO_CONTROL.cliente.yo?.i ?? -1).then((i) => i === yo), 3000, 'mismo asiento');
  // Lo sacan: mensaje claro
  host.kick(yo); await p.waitForSelector('[data-capa=fallo]'); await foto(p, '18-echado');
  await p.context().close();
});

test('con la simulación de verdad: lanzar y recuperar la gorra desde el celular, y otros tamaños de pantalla', { skip: salta }, async (t) => {
  for (const q of host.players) if (q.tipo === 'remoto') host.kick(q.i); // lugares guardados de las pruebas de antes
  const p = await celular('iPhone 13'); await p.setViewportSize({ width: 750, height: 342 });
  await p.goto(`${base}/control?sala=${host.codigo}`); await p.waitForSelector('.sala .listo'); await hasta(() => host.players.length === 2); host.addBot({ name: 'Bot' });
  const m = createMatch(host.start({ mode: 'dorada', arena: 'azotea', points: 99, seed: 5, intro: 0 })); host.attach(m); const ev = [];
  const r = setInterval(() => { m.step(host.inputs()); const e = m.takeEvents(); ev.push(...e); host.sendState(m.state, e); }, 1000 / 60);
  try {
    await p.waitForSelector('.mando'); await hasta(() => m.state.phase === 'play', 6000, 'arranque'); await espera(250);
    const [x, y] = await centro(p, '.lanza'), gorra = () => p.getAttribute('.lanza', 'data-gorra');
    const t0 = performance.now(); await p.dedos('touchStart', [[1, x, y]]); await hasta(() => m.state.players[1].charging, 2000, 'cargando'); t.diagnostic(`del toque a la simulación: ${(performance.now() - t0).toFixed(0)} ms`);
    await p.dedos('touchMove', [[1, x + 50, y + 8]]); await espera(200); await p.dedos('touchEnd', []);
    const tiro = await hasta(() => ev.find((e) => e.e === 'throw' && e.i === 1), 1500, 'tiro'); assert.ok(Math.abs(tiro.ang - Math.atan2(8, 50)) < 0.06, `salió hacia ${tiro.ang}`);
    await hasta(async () => (await gorra()) !== 'puesta', 1500, 'gorra fuera'); await hasta(async () => (await gorra()) === 'puesta' || !m.state.players[1].alive, 9000, 'regresa');
    for (const [n, w, h] of [['20-se-horizontal', 568, 320], ['21-se-vertical', 320, 548], ['22-tableta', 810, 1080], ['23-android-ancho', 915, 380]]) { await p.setViewportSize({ width: w, height: h }); await espera(160); await foto(p, n); }
  } finally { clearInterval(r); }
  host.backToLobby(); await p.waitForSelector('.sala .listo');
  for (const [n, w, h] of [['24-sala-se-horizontal', 568, 320], ['25-sala-se-vertical', 320, 548], ['26-sala-tableta', 810, 1080]]) { await p.setViewportSize({ width: w, height: h }); await espera(160); await foto(p, n); }
  assert.deepEqual(p.fallas, []); await p.context().close();
});

test('el marcador del control dice lo mismo que el de la pantalla en Pinta, La reta y la Dorada', async () => {
  const { resumenJugador } = await import('../../src/net/sala.js'), p = (i, o) => ({ i, alive: true, hasCap: true, score: 0, streak: 0, kos: 0, lives: 0, ...o });
  const S = (mode, players, o = {}) => ({ mode, players, caps: [], phase: 'play', share: [], ...o });
  const pinta = S('pinta', [p(0), p(1), p(2)], { share: [12.4, 33.6, 5] }), l = [0, 1, 2].map((i) => resumenJugador(pinta, i));
  assert.deepEqual(l.map((x) => x.score), [12, 34, 5]); assert.deepEqual(l.map((x) => x.lugar), [2, 1, 3]);
  assert.equal(resumenJugador(S('reta', [p(0, { streak: 2, score: 9 }), p(1)]), 0).score, 2); assert.equal(resumenJugador(S('dorada', [p(0, { score: 14.8 })]), 0).score, 14);
});
