// La sala dentro de un navegador de verdad: una página es el anfitrión (con la simulación real) y
// otra juega con pantalla propia. También se lee el QR tomándole foto, como lo haría un celular.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deFuera, espera } from './ayuda.mjs';
import { faltan } from './partida.mjs';
import { creaServidor } from '../../servidor/servidor.mjs';
import { Incrustados } from '../../servidor/estaticos.mjs';

const pw = deFuera('playwright'), jsQR = deFuera('jsqr'), png = deFuera('pngjs');
const NET = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');

test('anfitrión y pantalla propia en el navegador', { skip: pw ? faltan.length > 0 && 'sim incompleta' : 'falta playwright', timeout: 50_000 }, async (t) => {
  const js = (await build({ stdin: { contents: "export * from './net/red.js'; export { createMatch } from './sim/index.js';", resolveDir: NET }, bundle: true, write: false, format: 'iife', globalName: 'G', minify: true, target: 'safari14' })).outputFiles[0].contents;
  const p = Buffer.from('<!doctype html><html lang="es"><meta charset="utf-8"><title>prueba</title><body style="margin:0;background:#0b0b0d"><script src="/red.js"></script>');
  t.diagnostic(`red + simulación: ${(js.length / 1024).toFixed(0)} KB`);
  const srv = creaServidor({ archivos: new Incrustados(new Map([['index.html', { datos: p, gz: false, largo: p.length }], ['red.js', { datos: Buffer.from(js), gz: false, largo: js.length }]])) });
  await srv.escucha(0, '127.0.0.1');
  const nav = await pw.chromium.launch(), base = `http://127.0.0.1:${srv.puerto}/`, fallas = [];
  try {
    const abre = async (o) => { const x = await (await nav.newContext(o)).newPage(); x.setDefaultTimeout(8000); x.on('pageerror', (e) => fallas.push(e.message)); x.on('console', (m) => m.type() === 'error' && fallas.push(m.text())); await x.goto(base + (o?.q || '')); return x; };
    const a = await abre({ viewport: { width: 700, height: 700 } });
    const codigo = await a.evaluate(async () => {
      window.info = await G.hayServidor(); const h = window.h = new G.SalaHost(); await h.create({ nombre: 'Navegador', jugadores: [{ name: 'Compu' }] });
      document.body.insertAdjacentHTML('beforeend', `<div id="qr" style="width:420px;margin:60px;background:#f6f4ee;padding:0">${G.qrSVG(h.enlace)}</div>`); return h.codigo;
    });
    assert.equal(await a.evaluate(() => window.info.juego), 'gorrazo');
    const enlace = await a.evaluate(() => h.enlace); assert.match(enlace, new RegExp(`^http://\\d+\\.\\d+\\.\\d+\\.\\d+:${srv.puerto}/e\\?sala=${codigo}$`));
    if (jsQR && png) { const f = png.PNG.sync.read(await a.locator('#qr').screenshot()); assert.equal((jsQR.default || jsQR)(new Uint8ClampedArray(f.data), f.width, f.height)?.data, enlace); t.diagnostic('el QR de la pantalla se lee bien'); }
    const b = await abre({ ...pw.devices['iPhone 13'], defaultBrowserType: undefined, q: `?sala=${codigo}` });
    await b.evaluate(async () => { const c = window.c = new G.SalaCliente(); await c.join({ codigo: G.codigoDeLaDireccion(), jugadores: [{ name: 'Ana', char: 'michi' }] }); });
    await a.waitForFunction(() => h.players.length === 2);
    await a.evaluate(() => { const m = window.m = G.createMatch(h.start({ mode: 'gorrazo', arena: 'callejon', intro: 0 })); h.attach(m); let ac = 0, t = performance.now(); const v = (n) => { ac = Math.min(0.2, ac + (n - t) / 1000); t = n; while (ac > 1 / 60) { ac -= 1 / 60; m.step(h.inputs({ 0: { mx: 0, mz: 0, ax: 0, az: 0 } })); h.sendState(m.state, m.takeEvents()); } requestAnimationFrame(v); }; requestAnimationFrame(v); });
    await b.waitForFunction(() => c.stateAt()?.phase === 'play');
    const r = await b.evaluate(async () => { const x0 = c.stateAt().players[1].x; let n = 0; const fin = performance.now() + 1500; await new Promise((ok) => { const v = () => { c.sendInput({ mx: 0, mz: Math.sin(n / 9), ax: 0, az: 0 }); c.stateAt(); c.takeEvents(); n++; performance.now() < fin ? requestAnimationFrame(v) : ok(); }; v(); }); return { x0, n, s: c.stats() }; });
    t.diagnostic(`cliente: ${r.n} cuadros · ${r.s.fotos} fotos · colchón ${r.s.colchon} ms · predicción p95 ${r.s.prediccion[0].p95} m`);
    assert.ok(r.s.fotos > 30); assert.equal(r.s.malas, 0); assert.ok(r.s.prediccion[0].p95 < 0.6);
    // Recargar el celular a media partida: mismo muñeco
    await b.reload(); const i = await b.evaluate(async () => { const c = window.c = new G.SalaCliente(); await c.join({ codigo: G.codigoDeLaDireccion() }); return c.yo?.i; }); assert.equal(i, 1); await b.waitForFunction(() => c.stateAt()); assert.equal(await a.evaluate(() => h.players.length), 2);
    await a.evaluate(() => h.close()); await b.waitForFunction(() => c.fase === 'cerrada');
    assert.deepEqual(fallas, []);
  } finally { await nav.close(); await espera(50); await srv.cierra(); }
});
