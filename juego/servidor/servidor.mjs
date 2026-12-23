// ─────────────────────────────────────────────────────────────
// SERVIDOR DE GORRAZO PARA JUGAR EN EL MISMO WI-FI
// Un solo archivo que se abre con doble clic: sirve el juego, abre el
// navegador y conecta los celulares. Sin dependencias y sin internet.
//
//   node servidor/servidor.mjs [--puerto 7777] [--sin-navegador] [--carpeta ruta] [--solo-aqui]
// ─────────────────────────────────────────────────────────────
import http from 'node:http';
import { existsSync, realpathSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hostname } from 'node:os';
import { ConexionWS, claveValida, claveDeAceptacion } from './websocket.mjs';
import { Salas } from './salas.mjs';
import { Carpeta, Incrustados, rutaLimpia, entrega } from './estaticos.mjs';
import { direccionesLocales, hostPermitido, esPropia } from './red.mjs';
import { abreNavegador } from './abrir.mjs';
import { qrTexto } from '../src/net/qr.js';
import { VERSION, RUTA_WS } from '../src/net/protocolo.js';

export const PUERTO = 7777;
const PUERTOS = 11; // si 7777 está ocupado se prueba hasta 7787
const MARCA = 'gorrazo';

const PAGINA = (titulo, texto) => `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GORRAZO</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0d;color:#f6f4ee;font:500 18px/1.5 "Barlow",system-ui,sans-serif;text-align:center}h1{font:italic 900 clamp(40px,9vw,84px)/.9 "Barlow Condensed",Impact,sans-serif;color:#ccff00;margin:0 0 .3em;text-transform:uppercase}p{max-width:32em;margin:0 auto;padding:0 24px;opacity:.8}a{color:#ccff00}</style>
<main><h1>${titulo}</h1><p>${texto}</p></main></html>`;

function politica(host) {
  // El navegador tiene prohibido hablar con cualquier lado que no sea esta computadora.
  return `default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; connect-src 'self' data: blob: ws://${host}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'`;
}

/**
 * Crea el servidor sin arrancarlo. `archivos` es Carpeta o Incrustados (o null).
 * Regresa { http, salas, escucha(puerto, dir), cierra() }.
 */
export function creaServidor({ archivos = null, controlHtml = null, bitacora = () => {}, limites = {}, version = '1.0.0' } = {}) {
  let puerto = 0;
  const salas = new Salas({ bitacora, limites, direcciones: direccionesLocales, puerto: () => puerto });
  const visitas = new Map(); // ip → { v, u } ritmo de peticiones HTTP
  const limpieza = setInterval(() => { if (visitas.size > 500) visitas.clear(); }, 30_000); limpieza.unref();
  const vistos = new Set();

  const pasa = (ip) => {
    const a = Date.now();
    let c = visitas.get(ip);
    if (!c) visitas.set(ip, (c = { v: 1500, u: a }));
    c.v = Math.min(1500, c.v + ((a - c.u) / 1000) * 120); c.u = a;
    return --c.v >= 0;
  };

  const srv = http.createServer({ maxHeaderSize: 8192, requestTimeout: 15_000, headersTimeout: 8_000, keepAliveTimeout: 5_000, connectionsCheckingInterval: 2_000, insecureHTTPParser: false }, (req, res) => {
    atiende(req, res).catch((e) => {
      if (process.env.GORRAZO_DEPURA) console.error(e);
      if (!res.headersSent) res.writeHead(500); res.end();
    });
  });
  srv.maxConnections = 400;
  srv.maxHeadersCount = 60;

  const manda = (res, codigo, tipo, cuerpo, extra = {}) => {
    const d = Buffer.from(cuerpo);
    res.writeHead(codigo, { 'Content-Type': tipo, 'Content-Length': d.length, 'Cache-Control': 'no-store', ...extra });
    res.end(res.req.method === 'HEAD' ? undefined : d);
  };
  const html = (res, codigo, cuerpo) => manda(res, codigo, 'text/html; charset=utf-8', cuerpo);

  async function infoSala(req) {
    const propia = esPropia(req.socket.remoteAddress);
    const dirs = (await direccionesLocales()).map((d) => ({ ip: d.ip, tipo: d.tipo, url: `http://${d.ip}:${puerto}` }));
    // Un celular ya sabe por cuál dirección entró: esa es la buena para invitar a otros.
    const h = String(req.headers.host || '').replace(/:\d+$/, '');
    const principal = !propia && /^\d+(\.\d+){3}$/.test(h) ? `http://${h}:${puerto}` : dirs[0]?.url ?? `http://localhost:${puerto}`;
    return { juego: MARCA, v: VERSION, version, ...(propia ? { equipo: hostname() } : {}), propia, // el nombre de la compu no se le cuenta a los demás
      puerto, principal, direcciones: dirs, salas: salas.info() };
  }

  async function atiende(req, res) {
    const ip = req.socket.remoteAddress || '';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (!pasa(ip)) return manda(res, 429, 'text/plain; charset=utf-8', 'Demasiadas peticiones', { 'Retry-After': '5' });
    if (!hostPermitido(req.headers.host)) return manda(res, 421, 'text/plain; charset=utf-8', 'Dirección no válida');
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Connection', 'close'); return manda(res, 405, 'text/plain; charset=utf-8', 'No permitido', { Allow: 'GET, HEAD' }); }
    res.setHeader('Content-Security-Policy', politica(req.headers.host));
    if (!esPropia(ip) && !vistos.has(ip)) { vistos.add(ip); if (vistos.size < 200) bitacora('aparato', `Se conectó un aparato nuevo (${ip.replace('::ffff:', '')})`); }

    const ruta = rutaLimpia(req.url);
    if (ruta === null) return manda(res, 400, 'text/plain; charset=utf-8', 'Dirección no válida');
    const q = req.url.indexOf('?') < 0 ? '' : req.url.slice(req.url.indexOf('?'));

    if (ruta === 'sala') return manda(res, 200, 'application/json; charset=utf-8', JSON.stringify(await infoSala(req)));
    if (ruta === 'e' || ruta === 'entrar' || ruta === 'control') {
      const f = archivos?.busca('control.html');
      if (f) return entrega(req, res, f);
      const c = controlHtml && await controlHtml();
      if (c) return html(res, 200, c);
      return html(res, 503, PAGINA('Falta compilar', 'Corre <b>node build.mjs</b> en la carpeta juego/.'));
    }
    if (ruta === '') {
      // Quien escribe la dirección a mano en su celular también cae en la entrada de la sala.
      const movil = /iPhone|iPod|Android|Mobi/i.test(req.headers['user-agent'] || '');
      if (movil && !esPropia(ip) && !q && salas.info().length) { res.writeHead(302, { Location: '/entrar', 'Cache-Control': 'no-store' }); return res.end(); }
      const f = archivos?.busca('index.html');
      if (f) return entrega(req, res, f);
      return html(res, 503, PAGINA('Falta compilar', 'El servidor ya funciona, pero no encuentro el juego. Corre <b>node build.mjs</b> en la carpeta juego/.'));
    }
    const f = archivos?.busca(ruta.endsWith('/') ? `${ruta}index.html` : ruta);
    if (!f) return html(res, 404, PAGINA('Aquí no hay nada', '<a href="/">Volver al juego</a>'));
    const fijo = /[-.][0-9a-zA-Z]{8,}\.\w+$/.test(ruta); // nombre con huella: nunca cambia
    return entrega(req, res, f, { cache: fijo ? 'public, max-age=31536000, immutable' : 'no-cache' });
  }

  srv.on('upgrade', (req, socket, cabeza) => {
    socket.on('error', () => socket.destroy());
    const ip = req.socket.remoteAddress || '';
    const no = (codigo, texto) => { socket.end(`HTTP/1.1 ${codigo} ${texto}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); setTimeout(() => socket.destroy(), 500).unref(); };
    const host = req.headers.host;
    if (!pasa(ip)) return no(429, 'Too Many Requests');
    if (!hostPermitido(host)) return no(421, 'Misdirected Request');
    const origen = req.headers.origin;
    if (origen !== undefined && origen !== `http://${host}`) return no(403, 'Forbidden');
    if (req.url.split('?')[0] !== RUTA_WS) return no(404, 'Not Found');
    const clave = claveValida(req);
    if (!clave) return no(400, 'Bad Request');
    if (!salas.cabe(ip, esPropia(ip))) return no(503, 'Service Unavailable');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${claveDeAceptacion(clave)}\r\n\r\n`);
    const { avisos, listo } = salas.nueva(ip, esPropia(ip));
    const ws = new ConexionWS(socket, avisos);
    listo(ws);
    ws.arranca(cabeza);
  });
  srv.on('clientError', (e, s) => { if (s.writable) s.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); s.destroy(); });

  const intenta = (p, dir) => new Promise((ok, mal) => {
    const err = (e) => { srv.off('listening', bien); mal(e); };
    const bien = () => { srv.off('error', err); ok(srv.address().port); };
    srv.once('error', err); srv.once('listening', bien);
    srv.listen({ port: p, host: dir, exclusive: true });
  });

  return {
    http: srv, salas,
    get puerto() { return puerto; },
    /** Escucha en el puerto pedido o en los siguientes si está ocupado. */
    async escucha(p = PUERTO, dir = '0.0.0.0') {
      const lista = p === 0 ? [0] : [...Array.from({ length: PUERTOS }, (_, i) => p + i), 0];
      for (const x of lista) {
        try { puerto = await intenta(x, dir); return puerto; }
        catch (e) { if (e.code !== 'EADDRINUSE' && e.code !== 'EACCES') throw e; }
      }
      throw new Error('No encontré ningún puerto libre');
    },
    info: () => infoSala({ socket: { remoteAddress: '127.0.0.1' }, headers: {} }),
    async cierra() {
      clearInterval(limpieza);
      salas.cierraTodo();
      await new Promise((ok) => { srv.close(() => ok()); setTimeout(() => { srv.closeAllConnections?.(); ok(); }, 300).unref(); });
    },
  };
}

/** ¿Ya hay un GORRAZO abierto en ese puerto? (doble clic dos veces) */
export function yaEstaAbierto(puerto) {
  return new Promise((ok) => {
    const r = http.get({ host: '127.0.0.1', port: puerto, path: '/sala', timeout: 800 }, (res) => {
      let t = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { t += d; if (t.length > 65536) res.destroy(); });
      res.on('end', () => { try { ok(JSON.parse(t).juego === MARCA); } catch { ok(false); } });
      res.on('error', () => ok(false));
    });
    r.on('timeout', () => { r.destroy(); ok(false); });
    r.on('error', () => ok(false));
  });
}

/**
 * Puerto donde ya hay un GORRAZO, o 0. Si 7777 lo tenía otro programa, el juego se abrió en uno de los siguientes:
 * buscar solo en el primero dejaba abrir dos, cada uno con sus salas.
 */
export async function dondeEstaAbierto(p = PUERTO) {
  const r = await Promise.all(Array.from({ length: PUERTOS }, (_, i) => (p + i < 65536 ? yaEstaAbierto(p + i) : false)));
  const i = r.indexOf(true); return i < 0 ? 0 : p + i;
}

// ── Arranque con doble clic ──────────────────────────────────

/* global __EMPAQUETADO__ */
const EMPAQUETADO = typeof __EMPAQUETADO__ !== 'undefined' && __EMPAQUETADO__;

async function archivosDelEjecutable() {
  const sea = process.getBuiltinModule?.('node:sea');
  if (!sea?.isSea?.()) return null;
  const lista = JSON.parse(sea.getAsset('lista.json', 'utf8'));
  const mapa = new Map();
  for (const f of lista.archivos) mapa.set(f.r, { datos: Buffer.from(sea.getRawAsset(f.r)), gz: f.gz, largo: f.n });
  return { archivos: new Incrustados(mapa), version: lista.version };
}

function opciones(argv) {
  const o = { puerto: PUERTO, navegador: true, carpeta: null, dir: '0.0.0.0' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--puerto' || a === '-p') o.puerto = Math.max(0, Math.min(65535, Number(argv[++i]) || 0));
    else if (a === '--sin-navegador') o.navegador = false;
    else if (a === '--carpeta') o.carpeta = argv[++i];
    else if (a === '--solo-aqui') o.dir = '127.0.0.1';
    else if (a === '--ayuda' || a === '-h') { console.log('GORRAZO: [--puerto N] [--sin-navegador] [--carpeta ruta] [--solo-aqui]'); process.exit(0); }
  }
  return o;
}

// Si el programa se abre sin consola (tarea programada, otro programa que lo lanza), pedir
// process.stdout truena. El juego funciona igual sin letrero.
function salida() { try { return process.stdout; } catch { return null; } }
function escribe(t, fin = '\n') { try { process.stdout.write(t + fin); } catch { /* no hay dónde */ } }

export async function principal(argv = process.argv.slice(2)) {
  const o = opciones(argv);
  const color = salida()?.isTTY || process.env.FORCE_COLOR;
  const c = (n, t) => (color ? `\x1b[${n}m${t}\x1b[0m` : t);
  // (colores de 256: la Terminal de la Mac no entiende los de 24 bits)
  const neon = (t) => c('1;38;5;190', t), gris = (t) => c('90', t), blanco = (t) => c('1', t);
  if (color) escribe('\x1b]0;GORRAZO by INKCAP\x07', '');

  let archivos = null, version = '1.0.0', controlHtml = null;
  const exe = EMPAQUETADO ? await archivosDelEjecutable() : null;
  if (o.carpeta) archivos = new Carpeta(o.carpeta);
  else if (exe) ({ archivos, version } = exe);
  else if (!EMPAQUETADO) {
    const aqui = dirname(fileURLToPath(import.meta.url));
    const dist = join(aqui, '..', 'dist');
    if (existsSync(dist)) archivos = new Carpeta(dist);
    controlHtml = async () => {
      try { return await (await import('./construir-control.mjs')).armaControl(); }
      catch (e) { if (process.env.GORRAZO_DEPURA) console.error(e); return null; }
    };
  }

  const abierto = o.puerto ? await dondeEstaAbierto(o.puerto) : 0;
  if (abierto) {
    escribe(`\n  ${neon('GORRAZO')} ya estaba abierto en esta computadora. Te llevo ahí.\n`);
    if (o.navegador) await abreNavegador(`http://localhost:${abierto}/`);
    setTimeout(() => process.exit(0), 2500);
    return null;
  }

  // En la consola de Windows, si alguien hace clic en la ventana, escribir en ella detiene TODO el
  // programa hasta que presione Enter. Por eso ahí ya no se escribe nada después del arranque.
  const callado = process.platform === 'win32' && !process.env.GORRAZO_DEPURA;
  const srv = creaServidor({ archivos, controlHtml, version, bitacora: (_, t) => callado || escribe(`  ${gris(new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }))}  ${t}`) });
  await srv.escucha(o.puerto, o.dir);
  const info = await srv.info();
  const local = `http://localhost:${srv.puerto}/`;
  const L = [];
  L.push('', `  ${neon('G O R R A Z O')}  ${gris('by INKCAP')}`, '');
  if (info.direcciones.length) {
    L.push(`  Para que entren tus amigos (en el ${blanco('mismo Wi-Fi')}):`, '');
    L.push(`     ${neon(info.principal)}`, '');
    if (color && salida()?.columns >= 48) L.push(...qrTexto(`${info.principal}/entrar`).map((r) => `     ${r}`), '');
    if (info.direcciones.length > 1) L.push(gris(`  Si esa no abre, prueba: ${info.direcciones.slice(1, 4).map((d) => d.url.slice(7)).join('  ·  ')}`), '');
  } else L.push('  Esta computadora no está en ninguna red. Conéctala al Wi-Fi para jugar con amigos.', '');
  L.push(`  En esta computadora: ${blanco(local)}`, '');
  if (process.platform === 'win32') {
    L.push(`  ${blanco('¿Windows pregunta por el firewall?')} Marca ${blanco('Redes privadas')} y toca ${blanco('Permitir acceso')}.`,
      gris('  Sin ese permiso tus amigos no pueden entrar. Solo pregunta la primera vez.'), '');
  } else if (process.platform === 'darwin') {
    L.push(`  Si la Mac pregunta si aceptas conexiones entrantes, toca ${blanco('Permitir')}.`, '');
  }
  L.push(gris('  Deja esta ventana abierta mientras juegan. Para apagar el juego, ciérrala.'), '');
  escribe(L.join('\n'));
  if (o.navegador && !(await abreNavegador(local))) escribe(`  No pude abrir el navegador. Ábrelo tú y escribe: ${blanco(local)}\n`);

  // Un tropiezo no debe apagar la fiesta: se anota y se sigue.
  process.on('uncaughtException', (e) => callado || escribe(`  ${gris('aviso')}  ${e?.message || e}`));

  let saliendo = false;
  const salir = async () => { if (saliendo) return; saliendo = true; await srv.cierra(); process.exit(0); };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) { try { process.on(s, salir); } catch { /* no existe en este sistema */ } }
  return srv;
}

const directo = EMPAQUETADO || (process.argv[1] && import.meta.url && fileURLToPath(import.meta.url) === realpathSync(process.argv[1]));
if (directo) {
  principal().catch((e) => {
    escribe(`\n  No pude arrancar GORRAZO: ${e?.message || e}\n`);
    if (process.platform === 'win32' && process.stdin.isTTY) {
      escribe('  Presiona una tecla para cerrar.');
      process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.once('data', () => process.exit(1));
    } else process.exit(1);
  });
}
