// Servidor: protocolo WebSocket a mano, salas, y todo lo que un aparato malintencionado podría intentar.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { creaServidor, yaEstaAbierto, dondeEstaAbierto } from '../../servidor/servidor.mjs';
import { Carpeta, rutaLimpia } from '../../servidor/estaticos.mjs';
import { ordenaDirecciones, hostPermitido, tipoDeRango } from '../../servidor/red.mjs';
import { ordenParaAbrir } from '../../servidor/abrir.mjs';
import { Crudo, hasta, espera } from './ayuda.mjs';
import { VERSION } from '../../src/net/protocolo.js';

let srv, puerto, dir;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'gorrazo-'));
  const dist = join(dir, 'dist'); mkdirSync(join(dist, 'audio'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>JUEGO</title>');
  writeFileSync(join(dist, 'control.html'), '<!doctype html><title>CONTROL</title>');
  writeFileSync(join(dist, 'app.js'), 'console.log(1);'.repeat(400));
  writeFileSync(join(dist, 'audio', 'a b.mp3'), Buffer.from(Array.from({ length: 1000 }, (_, i) => i & 255)));
  writeFileSync(join(dist, '.secreto'), 'no'); writeFileSync(join(dist, 'llave.pem'), 'no');
  writeFileSync(join(dir, 'fuera.txt'), 'SECRETO DE FUERA');
  try { symlinkSync(join(dir, 'fuera.txt'), join(dist, 'enlace.txt')); } catch { /* sin permiso */ }
  srv = creaServidor({ archivos: new Carpeta(dist) });
  puerto = await srv.escucha(0, '127.0.0.1');
});
after(async () => { await srv.cierra(); rmSync(dir, { recursive: true, force: true }); });

const pide = (ruta, { metodo = 'GET', cab = {} } = {}) => new Promise((ok, mal) => {
  const r = http.request({ host: '127.0.0.1', port: puerto, path: ruta, method: metodo, headers: cab, agent: false }, (res) => {
    const t = []; res.on('data', (d) => t.push(d)); res.on('end', () => ok({ codigo: res.statusCode, cab: res.headers, cuerpo: Buffer.concat(t) }));
  });
  r.on('error', mal); r.end();
});
/** Petición tal cual, sin que Node arregle la ruta. */
const crudo = (texto, ms = 1500) => new Promise((ok) => {
  const s = net.connect(puerto, '127.0.0.1'); let t = '';
  s.on('connect', () => s.write(texto)); s.on('data', (d) => { t += d.toString('latin1'); });
  s.on('error', () => {}); s.on('close', () => ok(t)); setTimeout(() => s.destroy(), ms);
});

test('sirve el juego, el control y /sala', async () => {
  assert.match((await pide('/')).cuerpo.toString(), /JUEGO/);
  assert.match((await pide('/control?sala=BCDF')).cuerpo.toString(), /CONTROL/);
  assert.match((await pide('/e?sala=BCDF')).cuerpo.toString(), /CONTROL/);
  const s = JSON.parse((await pide('/sala')).cuerpo);
  assert.equal(s.juego, 'gorrazo'); assert.equal(s.puerto, puerto); assert.equal(s.propia, true); assert.ok(Array.isArray(s.direcciones));
  assert.equal(await yaEstaAbierto(puerto), true);
  assert.equal(await yaEstaAbierto(1), false);
});

test('gzip, ETag y rangos (Safari los exige para el audio)', async () => {
  const g = await pide('/app.js', { cab: { 'accept-encoding': 'gzip' } });
  assert.equal(g.cab['content-encoding'], 'gzip'); assert.ok(g.cuerpo.length < 200);
  assert.equal((await pide('/app.js', { cab: { 'if-none-match': g.cab.etag } })).codigo, 304);
  const r = await pide('/audio/a%20b.mp3', { cab: { range: 'bytes=10-19' } });
  assert.equal(r.codigo, 206); assert.equal(r.cab['content-range'], 'bytes 10-19/1000'); assert.deepEqual([...r.cuerpo], [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  assert.equal((await pide('/audio/a%20b.mp3', { cab: { range: 'bytes=0-1' } })).cuerpo.length, 2);
  assert.equal((await pide('/audio/a%20b.mp3', { cab: { range: 'bytes=-5' } })).cuerpo.length, 5);
  assert.equal((await pide('/audio/a%20b.mp3', { cab: { range: 'bytes=5000-' } })).codigo, 416);
  assert.equal((await pide('/app.js', { metodo: 'HEAD' })).cuerpo.length, 0);
});

test('nunca entrega nada de fuera de la carpeta del juego', async () => {
  const malas = ['/../fuera.txt', '/..%2ffuera.txt', '/%2e%2e/fuera.txt', '/%2e%2e%2ffuera.txt', '/audio/../../fuera.txt', '/..\\fuera.txt', '/..%5cfuera.txt', '//fuera.txt', '/./../fuera.txt',
    '/%c0%ae%c0%ae/fuera.txt', '/%252e%252e/fuera.txt', '/enlace.txt', '/.secreto', '/llave.pem', '/C:/Windows/win.ini', '/index.html::$DATA', '/index.html%00.png', '/index.html.', '/%', '/audio', '/audio/', '/etc/passwd', '/servidor.mjs', '/__proto__', '/constructor'];
  for (const m of malas) {
    const r = await crudo(`GET ${m} HTTP/1.1\r\nHost: 127.0.0.1:${puerto}\r\nConnection: close\r\n\r\n`);
    assert.match(r, /^HTTP\/1\.1 (400|404)/, m);
    assert.ok(!r.includes('SECRETO') && !r.includes('root:'), m);
  }
  assert.equal(rutaLimpia('/a/b.js?x=../../'), 'a/b.js');
  assert.equal(rutaLimpia('http://otro/x'), null);
});

test('rechaza métodos, Host ajeno (DNS rebinding) y Origin ajeno', async () => {
  assert.equal((await pide('/', { metodo: 'POST' })).codigo, 405);
  assert.equal((await pide('/', { metodo: 'DELETE' })).codigo, 405);
  assert.equal((await pide('/sala', { cab: { host: 'malo.example.com' } })).codigo, 421);
  assert.equal((await Crudo.abre(puerto, { cabeceras: { Origin: 'http://malo.example.com' } })).estado, 403);
  assert.equal((await Crudo.abre(puerto, { cabeceras: { Origin: 'null' } })).estado, 403);
  assert.equal((await Crudo.abre(puerto, { host: 'malo.example.com' })).estado, 421);
  const bien = await Crudo.abre(puerto, { cabeceras: { Origin: `http://127.0.0.1:${puerto}` } });
  assert.equal(bien.estado, 101); bien.fin();
  assert.equal((await Crudo.abre(puerto, { ruta: '/otra' })).estado, 404);
  assert.equal((await Crudo.abre(puerto, { cabeceras: { 'Sec-WebSocket-Version': '8' } })).estado, 400);
  assert.equal((await Crudo.abre(puerto, { cabeceras: { 'Sec-WebSocket-Key': 'corta' } })).estado, 400);
  assert.ok(hostPermitido('192.168.1.20:7777') && hostPermitido('localhost:7777') && hostPermitido('[::1]:7777'));
  assert.ok(!hostPermitido('192.168.1.20.malo.com') && !hostPermitido(undefined) && !hostPermitido('999.1.1.1'));
});

test('la página no puede hablar con internet (CSP)', async () => {
  const c = (await pide('/')).cab['content-security-policy'];
  assert.match(c, /default-src 'self'/); assert.ok(!/https?:|\*/.test(c));
});

const crea = async () => {
  const h = await Crudo.abre(puerto);
  h.json({ s: 'crear', v: VERSION, nombre: 'Prueba' });
  const m = await hasta(() => h.mensajes().find((x) => x.s === 'creada'));
  return { h, codigo: m.codigo, token: m.token };
};
const entra = async (codigo, extra = {}) => {
  const c = await Crudo.abre(puerto);
  c.json({ s: 'entrar', v: VERSION, codigo, papel: 'pantalla', ...extra });
  await hasta(() => c.mensajes().length);
  return { c, m: c.mensajes()[0] };
};

test('WebSocket: ping, texto partido con control en medio y binario grande', async () => {
  const { h, codigo } = await crea();
  const { c } = await entra(codigo);
  c.marco(9, 'hola'); await hasta(() => c.marcos.some((m) => m.op === 10 && m.d.toString() === 'hola'));
  const t = Buffer.from(JSON.stringify({ t: 'app', n: 'ñandú', d: '😀'.repeat(30) }));
  c.marco(1, t.subarray(0, 18), { fin: false }); c.marco(9, 'x'); c.marco(0, t.subarray(18, 60), { fin: false }); c.marco(0, t.subarray(60));
  const m = await hasta(() => h.mensajes().find((x) => x.t === 'app'));
  assert.equal(m.n, 'ñandú'); assert.equal(m.d, '😀'.repeat(30)); assert.equal(m.p, 1);
  const gordo = randomBytes(40_000); gordo[0] = 255; gordo[1] = 2;
  h.marco(2, gordo);
  const g = await hasta(() => c.marcos.find((x) => x.op === 2));
  assert.deepEqual(g.d, gordo.subarray(1));
  c.marco(8, Buffer.from([0x03, 0xe8])); await hasta(() => c.cierre() === 1000); await hasta(() => c.cerrado);
  h.json({ s: 'cerrar' }); await hasta(() => srv.salas.salas.size === 0);
});

test('WebSocket: cada violación se corta con el código correcto', async () => {
  const casos = [
    ['sin máscara', (c) => c.marco(1, '{}', { mascara: false }), 1002],
    ['bits reservados', (c) => c.marco(1, '{}', { rsv: 4 }), 1002],
    ['código raro', (c) => c.marco(5, 'x'), 1002],
    ['control raro', (c) => c.marco(11, 'x'), 1002],
    ['ping partido', (c) => c.marco(9, 'x', { fin: false }), 1002],
    ['ping de 126', (c) => c.marco(9, Buffer.alloc(126)), 1002],
    ['continuación suelta', (c) => c.marco(0, 'x'), 1002],
    ['mensaje encimado', (c) => { c.marco(1, 'x', { fin: false }); c.marco(1, 'y'); }, 1002],
    ['UTF-8 roto', (c) => c.marco(1, Buffer.from([0x7b, 0xff, 0xfe, 0x7d])), 1007],
    ['UTF-8 cortado', (c) => c.marco(1, Buffer.from([0xf0, 0x9f])), 1007],
    ['marco gigante (4 GB anunciados)', (c) => c.marco(2, 'x', { largo: 2 ** 32 + 5 }), 1009],
    ['marco de 1 MB', (c) => c.marco(2, 'x', { largo: 1 << 20 }), 1009],
    ['grande a pedacitos', (c) => { c.marco(2, Buffer.alloc(3000), { fin: false }); c.marco(0, Buffer.alloc(3000)); }, 1009],
    ['mil partes vacías', (c) => { c.marco(1, '', { fin: false }); for (let i = 0; i < 200; i++) c.marco(0, '', { fin: false }); }, 1008],
    ['cierre de 1 byte', (c) => c.marco(8, 'x'), 1002],
    ['cierre 1005', (c) => c.marco(8, Buffer.from([0x03, 0xed])), 1002],
  ];
  for (const [nombre, fn, codigo] of casos) {
    const c = await Crudo.abre(puerto); fn(c);
    await hasta(() => c.cerrado, 3000, nombre);
    assert.equal(c.cierre(), codigo, nombre);
  }
});

test('basura al azar: 300 conexiones con bytes locos y el servidor sigue en pie', async () => {
  const antes = process.memoryUsage().rss;
  for (let k = 0; k < 300; k++) {
    const c = await Crudo.abre(puerto);
    if (k % 3 === 0) c.s.write(randomBytes(1 + (k * 37) % 3000));
    else if (k % 3 === 1) c.marco(1 + (k & 1), randomBytes((k * 13) % 500));
    else c.json([{ s: 'entrar', v: VERSION, codigo: { a: 1 } }, { s: 'crear', v: 'x' }, { s: 'echar', id: 1 }, { t: 'lista' }, { s: '__proto__' }, { s: 'entrar', v: VERSION, codigo: 'ZZZZ', token: 'x'.repeat(32) }][(k / 3 | 0) % 6]);
    if (k % 10 === 9) await espera(3);
    c.fin();
  }
  await espera(200);
  assert.equal((await pide('/')).codigo, 200);
  await hasta(() => srv.salas.con.size === 0, 2500, 'conexiones liberadas');
  assert.ok(process.memoryUsage().rss - antes < 80e6);
});

test('límites: ritmo de mensajes, conexiones por aparato y salas', async () => {
  const { h, codigo } = await crea();
  const { c } = await entra(codigo);
  for (let i = 0; i < 1500; i++) c.json({ t: 'nada' });
  await hasta(() => c.cerrado, 3000, 'corte por ritmo');
  assert.equal(c.cierre(), 1008);
  // el remitente lo pone el servidor
  const { c: d } = await entra(codigo); d.json({ t: 'app', n: 'soy-otro', p: 99 });
  const m = await hasta(() => h.mensajes().find((x) => x.n === 'soy-otro')); assert.notEqual(m.p, 99);
  // un aparato no puede usar las órdenes del anfitrión
  d.json({ s: 'cerrar' }); d.json({ s: 'echar', id: 1 }); await espera(60);
  assert.equal(srv.salas.salas.size, 1);
  h.json({ s: 'cerrar' }); await hasta(() => srv.salas.salas.size === 0);
  await hasta(() => d.mensajes().some((x) => x.s === 'cerrada'));
  const L = srv.salas; // por IP (se simula una dirección ajena)
  const falsas = Array.from({ length: L.lim.porIp }, () => ({ ip: '192.168.1.9', ws: { ultimo: Date.now(), cierra() {}, corta() {}, ping() {} }, desde: Date.now() }));
  falsas.forEach((f) => L.con.add(f)); assert.equal(L.cabe('192.168.1.9', false), false); assert.equal(L.cabe('192.168.1.10', false), true); falsas.forEach((f) => L.con.delete(f));
  const abiertas = []; for (let i = 0; i < 8; i++) abiertas.push(await crea());
  const x = await Crudo.abre(puerto); x.json({ s: 'crear', v: VERSION }); await hasta(() => x.mensajes().some((q) => q.c === 'muchasSalas'));
  for (const a of abiertas) a.h.json({ s: 'cerrar' }); await hasta(() => srv.salas.salas.size === 0);
});

test('peticiones lentas o rotas no se quedan colgadas', async () => {
  assert.match(await crudo('BASURA\r\n\r\n'), /^HTTP\/1\.1 400/);
  assert.match(await crudo(`GET / HTTP/1.1\r\nHost: x\r\nX: ${'a'.repeat(20_000)}\r\n\r\n`), /^HTTP\/1\.1 4\d\d/);
  // Slowloris: 60 conexiones a medio escribir; el juego sigue respondiendo
  const lentas = Array.from({ length: 60 }, () => { const s = net.connect(puerto, '127.0.0.1'); s.on('error', () => {}); s.write('GET / HTTP/1.1\r\nHo'); return s; });
  await espera(50); const t = performance.now(); assert.equal((await pide('/')).codigo, 200); assert.ok(performance.now() - t < 500);
  lentas.forEach((s) => s.destroy());
});

test('direcciones: gana el Wi-Fi de casa sobre VPN, Docker, WSL y VirtualBox', () => {
  const d = (address, mac = 'a4:83:e7:00:00:01', netmask = '255.255.255.0') => [{ address, mac, netmask, family: 'IPv4', internal: false }, { address: 'fe80::1', family: 'IPv6', internal: false }];
  const win = ordenaDirecciones({ 'vEthernet (WSL)': d('172.28.64.1', '00:15:5d:01:02:03'), 'VirtualBox Host-Only Network': d('192.168.56.1', '0a:00:27:00:00:05'), 'Tailscale': d('100.101.1.2', '', '255.255.255.255'), 'Wi-Fi': d('192.168.1.20'), 'Loopback Pseudo-Interface 1': [{ address: '127.0.0.1', family: 'IPv4', internal: true }] });
  assert.equal(win[0].ip, '192.168.1.20'); assert.equal(win.length, 1);
  const esp = ordenaDirecciones({ 'Conexión de red inalámbrica': d('10.0.0.7'), Ethernet: d('169.254.3.4') });
  assert.equal(esp[0].ip, '10.0.0.7'); assert.equal(esp[0].tipo, 'wifi');
  const mac = ordenaDirecciones({ utun3: d('10.8.0.2', '', '255.255.255.255'), bridge100: d('192.168.64.1'), en0: d('172.20.10.3') }, '10.8.0.2');
  assert.equal(mac[0].ip, '172.20.10.3'); // punto de acceso del iPhone
  const lin = ordenaDirecciones({ docker0: d('172.17.0.1', '02:42:aa:bb:cc:dd'), 'br-12ab': d('172.18.0.1', '02:42:11:22:33:44'), enp3s0: d('192.168.0.5'), wlp2s0: d('192.168.0.9') }, '192.168.0.5');
  assert.deepEqual(lin.map((x) => x.ip), ['192.168.0.5', '192.168.0.9']);
  assert.equal(ordenaDirecciones({ 'vEthernet (WSL)': d('172.28.64.1', '00:15:5d:01:02:03') })[0].ip, '172.28.64.1'); // si es lo único que hay
  assert.deepEqual(ordenaDirecciones({}), []); assert.equal(tipoDeRango('300.1.1.1'), 'invalida');
});

test('el navegador solo se abre en nuestra propia dirección', () => {
  assert.ok(ordenParaAbrir('http://localhost:7777/', 'win32')[1].includes('http://localhost:7777/'));
  for (const u of ['http://localhost:7777/&calc', 'http://malo.com/', 'file:///etc/passwd', 'http://localhost:7777/"&calc']) {
    const o = ordenParaAbrir(u, 'win32'); assert.ok(o === null || !/[|"<>^]/.test(o[1].join(' ')), u);
  }
  assert.equal(ordenParaAbrir('http://malo.com/', 'linux'), null);
});

test('puerto ocupado: usa el siguiente', async () => {
  const a = creaServidor({}), b = creaServidor({});
  const p = await a.escucha(39777, '127.0.0.1'), q = await b.escucha(39777, '127.0.0.1');
  assert.ok(q > p && q <= p + 11); await a.cierra(); await b.cierra();
});
test('doble clic dos veces con el puerto ocupado por otro programa: encuentra el GORRAZO que ya estaba abierto', async () => {
  const otro = http.createServer((q, r) => r.end('impresora')); await new Promise((k) => otro.listen(39800, '127.0.0.1', k));
  assert.equal(await dondeEstaAbierto(39800), 0, 'otro programa no es GORRAZO'); const a = creaServidor({}), p = await a.escucha(39800, '127.0.0.1'); assert.equal(p, 39801);
  assert.equal(await dondeEstaAbierto(39800), p); await a.cierra(); otro.closeAllConnections?.(); otro.close(); assert.equal(await dondeEstaAbierto(39800), 0);
});
