// Prueba los programas ya empaquetados (juego/dist-lan, o la carpeta que diga LAN). Si no existen, se salta.
//   GORRAZO_WINE="ruta/a/wine64" prueba también el .exe de Windows (opcional).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { espera, hasta } from './ayuda.mjs';
import { createMatch, codec } from './partida.mjs';
import { SalaHost, SalaCliente } from '../../src/net/sala.js';
import { entradaVacia } from '../../src/net/protocolo.js';

const D = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', process.env.LAN || 'dist-lan');
const f = (n) => join(D, n), falta = (n) => (existsSync(f(n)) ? false : `falta dist-lan/${n}`);

async function juega(t, cmd, args) {
  const puerto = 21_000 + Math.floor(Math.random() * 9000), t0 = performance.now(), sale = [];
  const p = spawn(cmd, [...args, '--puerto', String(puerto), '--sin-navegador'], { cwd: '/', env: { PATH: process.env.PATH, HOME: process.env.HOME, WINEPREFIX: process.env.WINEPREFIX, WINEDEBUG: '-all' }, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => sale.push(d)); p.stderr.on('data', (d) => sale.push(d));
  try {
    const base = `http://127.0.0.1:${puerto}`, info = await hasta(() => fetch(`${base}/sala`).then((r) => r.json()).catch(() => null), 25_000, 'que arranque');
    t.diagnostic(`arrancó en ${((performance.now() - t0) / 1000).toFixed(2)} s`);
    assert.equal(info.juego, 'gorrazo');
    for (const r of ['/', '/control', '/entrar']) { const x = await fetch(base + r); assert.equal(x.status, 200); assert.match(await x.text(), /GORRAZO/); }
    assert.equal((await fetch(`${base}/..%2f..%2fetc/passwd`)).status >= 400, true);
    const url = `ws://127.0.0.1:${puerto}/ws`, h = new SalaHost({ url, codec }); await h.create({ jugadores: [{ name: 'Compu' }] });
    const c = new SalaCliente({ url, codec }); await c.join({ codigo: h.codigo, jugadores: [{ name: 'Ana' }] }); await hasta(() => h.players.length === 2);
    const m = createMatch(h.start({ mode: 'gorrazo', arena: 'callejon', seed: 1, intro: 0 })); h.attach(m);
    const r = setInterval(() => { m.step(h.inputs()); h.sendState(m.state, m.takeEvents()); c.sendInput({ ...entradaVacia(), mx: 1 }); }, 16);
    await espera(1500); const s = c.stateAt(); assert.ok(s && s.tick > 40); assert.ok(c.stats().fotos > 25);
    t.diagnostic(`latencia ${h.latency(1)} ms · ${c.stats().fotos} fotos`);
    clearInterval(r); h.close(); c.con.para(); await espera(120);
    if (args.length === 0) assert.match(Buffer.concat(sale).toString(), /mismo Wi-Fi|ninguna red/); // (Wine no ve las tuberías de Node)
  } finally { p.kill(); await espera(100); p.kill('SIGKILL'); }
}

test('Linux: un solo archivo, de punta a punta', { skip: falta('GORRAZO-Linux') || (process.platform !== 'linux' && 'solo en Linux'), timeout: 40_000 }, (t) => juega(t, f('GORRAZO-Linux'), []));
test('Windows bajo Wine: de punta a punta', { skip: falta('GORRAZO-Windows.exe') || (!process.env.GORRAZO_WINE && 'sin GORRAZO_WINE'), timeout: 60_000 }, (t) => juega(t, process.env.GORRAZO_WINE, [f('GORRAZO-Windows.exe')]));

test('Windows: estructura del .exe', { skip: falta('GORRAZO-Windows.exe') }, (t) => {
  const b = readFileSync(f('GORRAZO-Windows.exe')), pe = b.readUInt32LE(0x3c), op = pe + 24;
  assert.equal(b.toString('latin1', 0, 2), 'MZ'); assert.equal(b.toString('latin1', pe, pe + 4), 'PE\0\0');
  assert.equal(b.readUInt16LE(pe + 4), 0x8664, 'x64'); assert.equal(b.readUInt16LE(op), 0x20b); assert.equal(b.readUInt16LE(op + 68), 3, 'consola');
  const dir = (i) => [b.readUInt32LE(op + 112 + i * 8), b.readUInt32LE(op + 116 + i * 8)];
  assert.deepEqual(dir(4), [0, 0], 'sin firma rota'); assert.ok(dir(2)[1] > 100_000, 'recursos'); assert.ok(dir(5)[1] > 0, 'reubicaciones');
  let fin = 0; for (let i = 0; i < b.readUInt16LE(pe + 6); i++) { const s = op + b.readUInt16LE(pe + 20) + i * 40; fin = Math.max(fin, b.readUInt32LE(s + 16) + b.readUInt32LE(s + 20)); }
  assert.ok(fin <= b.length, 'secciones completas');
  assert.ok(b.includes('NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2:1')); assert.ok(b.includes(Buffer.from('NODE_SEA_BLOB', 'utf16le')));
  t.diagnostic(`${(b.length / 1048576).toFixed(1)} MB · zip ${(statSync(f('GORRAZO-Windows.zip')).size / 1048576).toFixed(1)} MB`);
});

test('Mac: el Node de Apple va intacto (conserva su firma) y el lanzador es ejecutable', { skip: falta('GORRAZO-Mac') }, () => {
  for (const [n, cpu] of [['node-apple', 0x0100000c], ['node-intel', 0x01000007]]) { const b = readFileSync(f(`GORRAZO-Mac/motor/${n}`)); assert.equal(b.readUInt32LE(0), 0xfeedfacf); assert.equal(b.readUInt32LE(4), cpu); assert.ok(b.includes('Developer ID Application: Node.js Foundation')); assert.ok(createHash('sha256').update(b).digest('hex')); }
  assert.ok(statSync(f('GORRAZO-Mac/GORRAZO.command')).mode & 0o100); assert.match(readFileSync(f('GORRAZO-Mac/GORRAZO.command'), 'utf8'), /^#!\/bin\/bash\n/);
});
