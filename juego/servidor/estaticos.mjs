// ─────────────────────────────────────────────────────────────
// ARCHIVOS DEL JUEGO. Nunca se arma una ruta con lo que pide el navegador:
// se hace una lista de lo que hay en la carpeta (o dentro del ejecutable) y
// solo se entrega lo que está en esa lista. Lo que no está, no existe.
// ─────────────────────────────────────────────────────────────
import { readdirSync, statSync, createReadStream, readFileSync, realpathSync } from 'node:fs';
import { join, extname } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

export const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.hdr': 'application/octet-stream',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
};
export const COMPRIMIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.glb', '.gltf', '.bin', '.wasm', '.txt', '.ttf', '.wav', '.hdr']);

/** Archivos de una carpeta del disco. */
export class Carpeta {
  constructor(raiz) {
    this.raiz = realpathSync(raiz);
    this.lista = new Map();
    this.gz = new Map();
    this._leida = 0;
    this.refresca();
  }
  refresca() {
    if (Date.now() - this._leida < 1000) return false;
    this._leida = Date.now();
    this.lista.clear();
    const anda = (dir, pre, prof) => {
      if (prof > 12) return;
      for (const d of readdirSync(dir, { withFileTypes: true })) {
        if (d.name.startsWith('.') || d.isSymbolicLink()) continue;
        if (d.isDirectory()) anda(join(dir, d.name), `${pre}${d.name}/`, prof + 1);
        else if (d.isFile() && MIME[extname(d.name).toLowerCase()]) this.lista.set(pre + d.name, join(dir, d.name));
      }
    };
    try { anda(this.raiz, '', 0); } catch { /* carpeta borrada a media lectura */ }
    return true;
  }
  tiene(ruta) { return this.lista.has(ruta); }
  busca(ruta) {
    let f = this.lista.get(ruta);
    if (!f && this.refresca()) f = this.lista.get(ruta);
    if (!f) return null;
    let st;
    try { st = statSync(f); } catch { this.lista.delete(ruta); return null; }
    const ext = extname(f).toLowerCase();
    const marca = `${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}`;
    const r = { ext, largo: st.size, etag: marca, flujo: (a, b) => createReadStream(f, { start: a, end: b }) };
    if (COMPRIMIBLE.has(ext) && st.size > 1024 && st.size < 24 << 20) {
      r.gzip = () => {
        const g = this.gz.get(f);
        if (g && g.marca === marca) return g.datos;
        const datos = gzipSync(readFileSync(f), { level: 6 });
        this.gz.set(f, { marca, datos });
        return datos;
      };
    }
    return r;
  }
}

/** Archivos incrustados en el ejecutable: Map ruta → {datos: Buffer, gz: boolean, largo}. */
export class Incrustados {
  constructor(mapa) { this.lista = mapa; this.abiertos = new Map(); }
  tiene(ruta) { return this.lista.has(ruta); }
  busca(ruta) {
    const f = this.lista.get(ruta);
    if (!f) return null;
    const ext = extname(ruta).toLowerCase();
    f.etag ??= createHash('sha1').update(f.datos).digest('hex').slice(0, 16);
    const entero = () => {
      if (!f.gz) return f.datos;
      let d = this.abiertos.get(ruta);
      if (!d) this.abiertos.set(ruta, (d = gunzipSync(f.datos)));
      return d;
    };
    return { ext, largo: f.largo, etag: f.etag, entero, gzip: f.gz ? () => f.datos : null };
  }
}

/** Limpia lo que pidió el navegador. Regresa la ruta (sin / al inicio) o null si no es válida. */
export function rutaLimpia(url) {
  if (typeof url !== 'string' || url.length > 1024 || url[0] !== '/') return null;
  let p = url.split(/[?#]/, 1)[0];
  try { p = decodeURIComponent(p); } catch { return null; }
  if (/[\0-\x1f\x7f\\:*?"<>|]/.test(p)) return null;
  const partes = p.split('/').slice(1);
  for (let i = 0; i < partes.length; i++) {
    const s = partes[i];
    if (s === '' && i === partes.length - 1) break;      // termina en /
    if (s === '' || s[0] === '.' || /[. ]$/.test(s)) return null;
  }
  return partes.join('/');
}

const RANGO = /^bytes=(\d*)-(\d*)$/;

/** Entrega un archivo con ETag, gzip y rangos (Safari los exige para audio y video). */
export function entrega(req, res, f, { cache = 'no-cache', extra = {} } = {}) {
  const cab = { 'Content-Type': MIME[f.ext] || 'application/octet-stream', 'Cache-Control': cache, ...extra };
  const etag = `"${f.etag}"`;
  cab.ETag = etag;
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, cab); return res.end(); }
  const cabeza = req.method === 'HEAD';
  const rango = req.headers.range;
  const m = typeof rango === 'string' ? RANGO.exec(rango) : null;
  if (!m && f.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    const d = f.gzip();
    res.writeHead(200, { ...cab, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding', 'Content-Length': d.length });
    return res.end(cabeza ? undefined : d);
  }
  let a = 0, b = f.largo - 1, codigo = 200;
  if (!/^(text|application\/j)/.test(cab['Content-Type'])) cab['Accept-Ranges'] = 'bytes';
  if (m && (m[1] || m[2])) {
    if (m[1]) { a = Number(m[1]); if (m[2]) b = Math.min(b, Number(m[2])); }
    else a = Math.max(0, f.largo - Number(m[2]));
    if (!(a <= b) || a >= f.largo) { res.writeHead(416, { 'Content-Range': `bytes */${f.largo}` }); return res.end(); }
    codigo = 206; cab['Content-Range'] = `bytes ${a}-${b}/${f.largo}`;
  }
  cab['Content-Length'] = Math.max(0, b - a + 1);
  res.writeHead(codigo, cab);
  if (cabeza || f.largo === 0) return res.end();
  if (f.entero) return res.end(f.entero().subarray(a, b + 1));
  const s = f.flujo(a, b);
  s.on('error', () => res.destroy());
  res.on('close', () => s.destroy());
  s.pipe(res);
}
