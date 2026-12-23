// ─────────────────────────────────────────────────────────────
// ARMA LOS PROGRAMAS DE DOBLE CLIC en juego/dist-lan/
//   node servidor/empaquetar.mjs [--solo windows,mac,linux] [--sin-zip] [--de dist] [--a dist-lan]
//
//   GORRAZO-Windows.exe   un solo archivo: Node oficial + servidor + juego adentro (Node SEA)
//   GORRAZO-Mac/          carpeta con GORRAZO.command y el Node oficial SIN tocar: así conserva la
//                         firma y la notarización de Apple (inyectarle cosas la rompería)
//   GORRAZO-Linux         un solo archivo, sirve para las pruebas
//   *.zip y LEEME.txt     para compartir
//
// Primero hay que compilar el juego (node build.mjs → dist/). Baja los Node oficiales de nodejs.org
// una sola vez, los revisa con su huella SHA-256 y los guarda en una carpeta temporal.
// Herramientas (postject y resedit) desde npm, fuera del repo. GORRAZO_CACHE cambia esa carpeta.
// ─────────────────────────────────────────────────────────────
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crc32, deflateRawSync, gunzipSync, gzipSync } from 'node:zlib';
import { armaControl } from './construir-control.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), JUEGO = join(AQUI, '..'), ARG = process.argv.slice(2);
const dato = (k, si) => { const i = ARG.indexOf(k); return i >= 0 && ARG[i + 1] ? ARG[i + 1] : si; };
const DIST = resolve(JUEGO, dato('--de', 'dist')), SALIDA = resolve(JUEGO, dato('--a', 'dist-lan'));
const CACHE = process.env.GORRAZO_CACHE || join(tmpdir(), 'gorrazo-empaque');
const NODE = 'v22.23.5', FUSIBLE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';
// De https://nodejs.org/dist/v22.23.5/SHASUMS256.txt
const NODES = {
  'win-x64': ['win-x64/node.exe', '247e9693d316da9857e44990e5e11709f596f18112251b8026ec6eed80bdf38a'],
  'darwin-arm64': [`node-${NODE}-darwin-arm64.tar.gz`, 'e7131995759b61a0170b646010d2ad35a5d37b4cb0d471f3e8317eac6f742f3d'],
  'darwin-x64': [`node-${NODE}-darwin-x64.tar.gz`, 'c53383238206b9ae4db23c5d8a63645e2e753bec8ab51a49cc81939aa64e9422'],
  'linux-x64': [`node-${NODE}-linux-x64.tar.gz`, 'c54118104acc524633b5abe106bbf44a53126ec8b4e5fa105cb92b5d7de8a1a1'],
};
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const di = (t) => console.log(`  ${t}`);

// ── Materiales ───────────────────────────────────────────────

/** Binario oficial de Node para esa plataforma (bajado y revisado). */
function nodeDe(plat) {
  const [ruta, huella] = NODES[plat], d = join(CACHE, NODE, plat), bin = join(d, plat.startsWith('win') ? 'node.exe' : 'node');
  if (existsSync(bin) && existsSync(`${bin}.ok`)) return bin;
  rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true });
  const baja = join(d, basename(ruta));
  di(`Bajando Node ${NODE} para ${plat}…`);
  execFileSync('curl', ['-fsSL', '--retry', '3', '-o', baja, `https://nodejs.org/dist/${NODE}/${ruta}`], { stdio: 'inherit' });
  const h = createHash('sha256').update(readFileSync(baja)).digest('hex');
  if (h !== huella) { rmSync(baja); throw new Error(`La huella de ${ruta} no coincide: ${h}`); }
  if (ruta.endsWith('.tar.gz')) {
    const t = gunzipSync(readFileSync(baja));
    let ok = false;
    for (let o = 0; o + 512 <= t.length;) {
      const n = t.toString('latin1', o, o + 100).replace(/\0.*$/s, ''); if (!n) break;
      const largo = parseInt(t.toString('latin1', o + 124, o + 136), 8) || 0;
      if (/^[^/]+\/bin\/node$/.test(n)) { writeFileSync(bin, t.subarray(o + 512, o + 512 + largo)); ok = true; }
      if (/^[^/]+\/LICENSE$/.test(n)) writeFileSync(join(d, 'LICENSE'), t.subarray(o + 512, o + 512 + largo));
      o += 512 + Math.ceil(largo / 512) * 512;
    }
    if (!ok) throw new Error(`No encontré bin/node en ${ruta}`);
    rmSync(baja);
  }
  chmodSync(bin, 0o755); writeFileSync(`${bin}.ok`, huella);
  return bin;
}

/** postject y resedit, instalados fuera del repo. */
function herramienta(nombre) {
  const lugares = [process.env.GORRAZO_HERR, join(CACHE, 'herr', 'node_modules')].filter(Boolean);
  const hay = () => lugares.map((l) => join(l, nombre)).find((l) => existsSync(l));
  if (!hay()) {
    const d = join(CACHE, 'herr'); mkdirSync(d, { recursive: true }); if (!existsSync(join(d, 'package.json'))) writeFileSync(join(d, 'package.json'), '{"private":true}');
    di('Instalando herramientas de empaque…');
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--prefix', d, '--ignore-scripts', '--no-audit', '--no-fund', 'postject@1.0.0-alpha.6', 'resedit@2.0.3'], { stdio: 'inherit', shell: process.platform === 'win32' });
  }
  return hay();
}
async function trae(nombre) {
  const d = herramienta(nombre), pk = JSON.parse(readFileSync(join(d, 'package.json'), 'utf8'));
  const e = pk.exports?.['.'], f = (typeof e === 'string' ? e : e?.import?.default || e?.import || e?.default) || pk.main;
  try { return await import(pathToFileURL(join(d, f)).href); } catch { return createRequire(import.meta.url)(d); }
}

const COMPRIME = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.wasm', '.glb', '.gltf', '.webmanifest']);
function camina(d, f = []) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name.endsWith('.map')) continue;
    const r = join(d, e.name); if (e.isDirectory()) camina(r, f); else if (e.isFile()) f.push(r);
  }
  return f;
}
/** Archivos del juego: [{ r: ruta web, datos }]. */
async function losDelJuego() {
  const l = existsSync(DIST) ? camina(DIST).map((f) => ({ r: relative(DIST, f).split(sep).join('/'), datos: readFileSync(f) })) : [];
  const c = l.findIndex((x) => x.r === 'control.html'); if (c >= 0) l.splice(c, 1);
  l.push({ r: 'control.html', datos: Buffer.from(await armaControl()) });
  if (!l.some((x) => x.r === 'index.html')) {
    di(`⚠ Falta ${relative(JUEGO, DIST)}/index.html: corre antes «node build.mjs». Sigo con una página provisional.`);
    l.push({ r: 'index.html', datos: Buffer.from('<!doctype html><html lang="es"><meta charset="utf-8"><title>GORRAZO</title><body style="background:#0b0b0d;color:#ccff00;font:900 italic 9vw Impact,sans-serif;display:grid;place-items:center;height:95vh">GORRAZO') });
  }
  return l;
}

async function codigoServidor(tmp) {
  const f = join(tmp, 'servidor.cjs');
  await build({
    entryPoints: [join(AQUI, 'servidor.mjs')], outfile: f, bundle: true, platform: 'node', target: 'node22', format: 'cjs', minify: true, legalComments: 'none',
    define: { __EMPAQUETADO__: 'true', 'import.meta.url': 'undefined' }, external: ['./construir-control.mjs'], logLevel: 'error',
  });
  return f;
}

/** Paquete que se mete en el ejecutable. Un mismo paquete sirve para Windows y Linux. */
function haceBlob(tmp, js, archivos, version) {
  const assets = {}, lista = [];
  archivos.forEach((a, i) => {
    const gz = COMPRIME.has(extname(a.r).toLowerCase()), f = join(tmp, `a${i}`);
    writeFileSync(f, gz ? gzipSync(a.datos, { level: 9 }) : a.datos);
    assets[a.r] = f; lista.push({ r: a.r, gz, n: a.datos.length });
  });
  assets['lista.json'] = join(tmp, 'lista.json'); writeFileSync(assets['lista.json'], JSON.stringify({ version, archivos: lista }));
  const cfg = join(tmp, 'sea.json'), blob = join(tmp, 'gorrazo.blob');
  writeFileSync(cfg, JSON.stringify({ main: js, output: blob, disableExperimentalSEAWarning: true, useSnapshot: false, useCodeCache: false, assets }));
  const yo = `${process.platform === 'win32' ? 'win' : process.platform}-${process.arch}`;
  execFileSync(NODES[yo] ? nodeDe(yo) : process.execPath, ['--experimental-sea-config', cfg], { stdio: ['ignore', 'ignore', 'inherit'] });
  return blob;
}

// ── Cada sistema ─────────────────────────────────────────────

async function windows(blob, version) {
  const { NtExecutable, NtExecutableResource, Data, Resource } = await trae('resedit');
  const base = Buffer.from(readFileSync(nodeDe('win-x64'))), marca = base.indexOf(`${FUSIBLE}:0`);
  if (marca < 0 || base.indexOf(`${FUSIBLE}:0`, marca + 1) >= 0) throw new Error('No encontré el fusible SEA en node.exe');
  base[marca + FUSIBLE.length + 1] = 0x31; // «este Node trae un programa adentro»
  const exe = NtExecutable.from(base, { ignoreCert: true }), res = NtExecutableResource.from(exe);
  const ico = Data.IconFile.from(readFileSync(join(AQUI, 'icono.ico')));
  const grupo = Resource.IconGroupEntry.fromEntries(res.entries)[0];
  Resource.IconGroupEntry.replaceIconsForResource(res.entries, grupo?.id ?? 1, grupo?.lang ?? 1033, ico.icons.map((x) => x.data));
  const v = Resource.VersionInfo.fromEntries(res.entries)[0] || Resource.VersionInfo.createEmpty();
  const [a, b, c] = version.split('.').map(Number);
  v.setFileVersion(a, b, c, 0, 1033); v.setProductVersion(a, b, c, 0, 1033);
  v.setStringValues({ lang: 1033, codepage: 1200 }, { FileDescription: 'GORRAZO by INKCAP', ProductName: 'GORRAZO', CompanyName: 'INKCAP', LegalCopyright: 'INKCAP', InternalName: 'GORRAZO', OriginalFilename: 'GORRAZO-Windows.exe' });
  v.outputToResourceEntries(res.entries);
  // El paquete va como recurso RCDATA, donde Node lo busca. (postject también puede, pero reescribe todo el .exe)
  const paq = readFileSync(blob);
  res.entries.push({ type: 10, id: 'NODE_SEA_BLOB', lang: 1033, codepage: 0, bin: paq.buffer.slice(paq.byteOffset, paq.byteOffset + paq.length) });
  res.outputResource(exe);
  const f = join(SALIDA, 'GORRAZO-Windows.exe');
  const sale = Buffer.from(exe.generate()); // sin la firma vieja, que ya no valdría
  sumaPE(sale); writeFileSync(f, sale);
  return f;
}

/** Suma de comprobación del encabezado (algunos antivirus desconfían si no cuadra). */
function sumaPE(b) {
  const o = b.readUInt32LE(0x3c) + 88; b.writeUInt32LE(0, o);
  let s = 0;
  for (let i = 0; i + 1 < b.length; i += 2) { s += b[i] | (b[i + 1] << 8); if (s > 0xffff) s = (s & 0xffff) + (s >>> 16); }
  if (b.length & 1) s += b[b.length - 1];
  s = (s & 0xffff) + (s >>> 16); s = (s + (s >>> 16)) & 0xffff;
  b.writeUInt32LE((s + b.length) >>> 0, o);
}

async function linux(blob) {
  const { inject } = await trae('postject'), f = join(SALIDA, 'GORRAZO-Linux');
  copyFileSync(nodeDe('linux-x64'), f);
  try { execFileSync('strip', ['-S', f]); } catch { /* sin strip pesa un poco más */ }
  await inject(f, 'NODE_SEA_BLOB', readFileSync(blob), { sentinelFuse: FUSIBLE });
  chmodSync(f, 0o755);
  return f;
}

const LANZADOR = `#!/bin/bash
# GORRAZO by INKCAP. Doble clic para jugar. Todo corre en esta Mac; no usa internet.
cd "$(dirname "$0")" || exit 1
printf '\\033[8;40;92t'; clear
# Quita la marca de «bajado de internet» solo a esta carpeta, para que no vuelva a preguntar.
xattr -dr com.apple.quarantine . 2>/dev/null
case "$(sysctl -n hw.optional.arm64 2>/dev/null)" in 1) MOTOR=motor/node-apple ;; *) MOTOR=motor/node-intel ;; esac
chmod +x "$MOTOR" 2>/dev/null
"$MOTOR" motor/servidor.cjs --carpeta juego "$@"
E=$?
if [ $E -ne 0 ]; then echo; echo "  GORRAZO se cerró con un problema ($E). Toma foto de esta ventana."; read -r -n 1 -p "  Presiona una tecla para cerrar."; fi
`;
function mac(js, archivos) {
  const d = join(SALIDA, 'GORRAZO-Mac'); rmSync(d, { recursive: true, force: true }); mkdirSync(join(d, 'motor'), { recursive: true });
  for (const [p, n] of [['darwin-arm64', 'node-apple'], ['darwin-x64', 'node-intel']]) { copyFileSync(nodeDe(p), join(d, 'motor', n)); chmodSync(join(d, 'motor', n), 0o755); }
  copyFileSync(join(dirname(nodeDe('darwin-arm64')), 'LICENSE'), join(d, 'motor', 'LICENCIA-node.txt'));
  copyFileSync(js, join(d, 'motor', 'servidor.cjs'));
  for (const a of archivos) { const f = join(d, 'juego', ...a.r.split('/')); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, a.datos); }
  writeFileSync(join(d, 'GORRAZO.command'), LANZADOR); chmodSync(join(d, 'GORRAZO.command'), 0o755);
  writeFileSync(join(d, 'LEEME.txt'), leeme());
  return d;
}

const leeme = () => `\ufeff${readFileSync(join(AQUI, 'LEEME.txt'), 'utf8').replace(/\r?\n/g, '\r\n')}`;

// ── Zip (con permisos de ejecución, que la Mac necesita) ─────

function zip(salida, entradas) {
  const partes = [], indice = []; let o = 0;
  const d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const { nombre, datos, exe } of entradas) {
    const n = Buffer.from(nombre), z = deflateRawSync(datos, { level: 9 }), crc = crc32(datos);
    const c = Buffer.alloc(26); c.writeUInt16LE(20, 0); c.writeUInt16LE(0x800, 2); c.writeUInt16LE(8, 4); c.writeUInt16LE(hora, 6); c.writeUInt16LE(dia, 8); c.writeUInt32LE(crc, 10); c.writeUInt32LE(z.length, 14); c.writeUInt32LE(datos.length, 18); c.writeUInt16LE(n.length, 22);
    partes.push(Buffer.from('PK\x03\x04', 'latin1'), c, n, z);
    const p = Buffer.alloc(20); p.writeUInt32LE(((exe ? 0o100755 : 0o100644) << 16) >>> 0, 6); p.writeUInt32LE(o, 10);
    indice.push(Buffer.from('PK\x01\x02', 'latin1'), Buffer.from([20, 3]), c, p.subarray(0, 14), n);
    o += 30 + n.length + z.length;
  }
  const i = Buffer.concat(indice), f = Buffer.alloc(22); f.write('PK\x05\x06', 'latin1'); f.writeUInt16LE(entradas.length, 8); f.writeUInt16LE(entradas.length, 10); f.writeUInt32LE(i.length, 12); f.writeUInt32LE(o, 16);
  writeFileSync(salida, Buffer.concat([...partes, i, f]));
  return salida;
}

// ─────────────────────────────────────────────────────────────

async function principal() {
  const solo = dato('--solo', 'windows,mac,linux').split(','), conZip = !ARG.includes('--sin-zip');
  const { version } = JSON.parse(readFileSync(join(JUEGO, 'package.json'), 'utf8')), tmp = join(CACHE, `armado-${process.pid}`);
  mkdirSync(SALIDA, { recursive: true }); mkdirSync(tmp, { recursive: true });
  try {
    const archivos = await losDelJuego(), js = await codigoServidor(tmp), hechos = [];
    di(`Juego: ${archivos.length} archivos, ${mb(archivos.reduce((s, a) => s + a.datos.length, 0))}`);
    writeFileSync(join(SALIDA, 'LEEME.txt'), leeme());
    const nota = { nombre: 'LEEME.txt', datos: Buffer.from(leeme()) };
    const blob = solo.includes('windows') || solo.includes('linux') ? haceBlob(tmp, js, archivos, version || '1.0.0') : null;
    if (solo.includes('windows')) { const f = await windows(blob, version || '1.0.0'); hechos.push(f); if (conZip) hechos.push(zip(join(SALIDA, 'GORRAZO-Windows.zip'), [{ nombre: 'GORRAZO-Windows.exe', datos: readFileSync(f), exe: true }, nota])); }
    if (solo.includes('mac')) { const d = mac(js, archivos); if (conZip) hechos.push(zip(join(SALIDA, 'GORRAZO-Mac.zip'), camina(d).map((f) => ({ nombre: `GORRAZO-Mac/${relative(d, f).split(sep).join('/')}`, datos: readFileSync(f), exe: !!(statSync(f).mode & 0o100) })))); }
    if (solo.includes('linux')) hechos.push(await linux(blob));
    for (const f of hechos) di(`${basename(f).padEnd(22)} ${mb(statSync(f).size)}`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
await principal();
