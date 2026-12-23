// Herramientas para las pruebas de red. Las bibliotecas de fuera (jsqr, playwright) NO son
// dependencias del juego: se buscan en GORRAZO_HERR o en /opt/node-tools y, si no están, la prueba se salta.
import { createRequire } from 'node:module';
import net from 'node:net';
import { randomBytes } from 'node:crypto';

const req = createRequire(import.meta.url);
export function deFuera(nombre) {
  for (const base of [process.env.GORRAZO_HERR, '/opt/node-tools/node_modules'].filter(Boolean)) {
    try { return req(`${base}/${nombre}`); } catch { /* sigue buscando */ }
  }
  return null;
}
export const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
export async function hasta(fn, ms = 3000, texto = 'condición') {
  const t = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t > ms) throw new Error(`Se acabó el tiempo esperando: ${texto}`);
    await espera(5);
  }
}

/** Cliente WebSocket crudo: permite mandar marcos mal hechos. */
export class Crudo {
  static async abre(puerto, { cabeceras = {}, ruta = '/ws', host = `127.0.0.1:${puerto}` } = {}) {
    const c = new Crudo();
    c.s = net.connect(puerto, '127.0.0.1');
    c.datos = Buffer.alloc(0); c.marcos = []; c.cerrado = false;
    c.s.on('error', () => {});
    c.s.on('close', () => { c.cerrado = true; });
    await new Promise((ok, mal) => { c.s.once('connect', ok); c.s.once('error', mal); });
    const h = { Host: host, Upgrade: 'websocket', Connection: 'Upgrade', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': randomBytes(16).toString('base64'), ...cabeceras };
    c.s.write(`GET ${ruta} HTTP/1.1\r\n${Object.entries(h).filter(([, v]) => v !== null).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`);
    c.respuesta = await new Promise((ok) => {
      const f = (d) => {
        c.datos = Buffer.concat([c.datos, d]);
        const i = c.datos.indexOf('\r\n\r\n');
        if (i >= 0) { c.s.off('data', f); const r = c.datos.subarray(0, i).toString(); c.datos = c.datos.subarray(i + 4); c.s.on('data', (x) => c.#lee(x)); c.#lee(Buffer.alloc(0)); ok(r); }
      };
      c.s.on('data', f); c.s.once('close', () => ok(c.datos.toString()));
    });
    return c;
  }
  get estado() { return Number(/^HTTP\/1\.1 (\d+)/.exec(this.respuesta)?.[1] || 0); }
  #lee(d) {
    this.datos = Buffer.concat([this.datos, d]);
    for (;;) {
      const b = this.datos;
      if (b.length < 2) return;
      let n = b[1] & 127, o = 2;
      if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); o = 4; }
      else if (n === 127) { if (b.length < 10) return; n = b.readUInt32BE(6); o = 10; }
      if (b.length < o + n) return;
      this.marcos.push({ op: b[0] & 15, d: Buffer.from(b.subarray(o, o + n)) });
      this.datos = b.subarray(o + n);
    }
  }
  marco(op, datos = Buffer.alloc(0), { fin = true, mascara = true, rsv = 0, largo = null } = {}) {
    datos = Buffer.from(datos);
    const n = largo ?? datos.length;
    const cab = [ (fin ? 128 : 0) | (rsv << 4) | op ];
    const m = mascara ? 128 : 0;
    if (n < 126) cab.push(m | n);
    else if (n < 65536) cab.push(m | 126, n >> 8, n & 255);
    else { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); cab.push(m | 127, ...b); }
    let k = Buffer.alloc(0);
    if (mascara) { k = randomBytes(4); datos = Buffer.from(datos.map((x, i) => x ^ k[i & 3])); }
    this.s.write(Buffer.concat([Buffer.from(cab), k, datos]));
  }
  json(o) { this.marco(1, JSON.stringify(o)); }
  mensajes() { return this.marcos.filter((m) => m.op === 1).map((m) => JSON.parse(m.d.toString())); }
  cierre() { const m = this.marcos.find((x) => x.op === 8); return m ? (m.d.length >= 2 ? m.d.readUInt16BE(0) : 1005) : null; }
  fin() { this.s.destroy(); }
}

/** Proxy TCP que hace de Wi-Fi malo: retraso, variación, cortes y congelones. */
export class WifiMalo {
  constructor(destino, { retraso = 0, variacion = 0, azar = Math.random } = {}) {
    Object.assign(this, { destino, retraso, variacion, azar, sube: 0, baja: 0, pares: new Set(), congelado: 0 });
    this.srv = net.createServer((a) => {
      const b = net.connect(destino, '127.0.0.1');
      a.setNoDelay(true); b.setNoDelay(true);
      const par = { a, b }; this.pares.add(par);
      const fin = () => { a.destroy(); b.destroy(); this.pares.delete(par); };
      for (const [x, y, q] of [[a, b, 'sube'], [b, a, 'baja']]) {
        let ultimo = 0; const cola = []; // en fila: los relojes de Node pueden cruzarse por 1 ms y TCP nunca desordena
        x.on('error', fin); x.on('close', () => setTimeout(fin, this.retraso + this.variacion));
        x.on('data', (d) => {
          this[q] += d.length;
          const ahora = performance.now();
          ultimo = Math.max(ultimo, ahora + this.retraso + this.azar() * this.variacion, this.congelado);
          cola.push(d); setTimeout(() => { const q = cola.shift(); if (!y.destroyed) y.write(q); }, ultimo - ahora);
        });
      }
    });
  }
  async abre() { await new Promise((ok) => this.srv.listen(0, '127.0.0.1', ok)); this.puerto = this.srv.address().port; return this; }
  /** Se va la señal: corta todas las conexiones sin despedirse. */
  corta() { for (const p of this.pares) { p.a.destroy(); p.b.destroy(); } this.pares.clear(); }
  congela(ms) { this.congelado = performance.now() + ms; }
  cierra() { this.corta(); this.srv.close(); }
}
