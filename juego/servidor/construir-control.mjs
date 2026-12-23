// ─────────────────────────────────────────────────────────────
// Arma la página del control en UN solo archivo HTML (código, estilos, fuentes y retratos adentro).
//   node servidor/construir-control.mjs [salida.html]     → por omisión dist/control.html
// build.mjs también puede importarlo:  import { armaControl } from './servidor/construir-control.mjs'
// ─────────────────────────────────────────────────────────────
import { build } from 'esbuild';
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url)), JUEGO = join(AQUI, '..'), NET = join(JUEGO, 'src', 'net');
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const uri = (f) => `data:${MIME[extname(f)]};base64,${readFileSync(f).toString('base64')}`;
const FUENTES = ['Barlow-500', 'BarlowCondensed-700', 'BarlowCondensed-800i', 'BarlowCondensed-900i', 'PermanentMarker-400'];

function fuentes() {
  const d = join(JUEGO, 'recursos', 'ui', 'fuentes'), lista = join(d, 'fuentes.json');
  if (!existsSync(lista)) return '';
  return JSON.parse(readFileSync(lista, 'utf8')).filter((f) => FUENTES.includes(f.archivo.replace('.woff2', '')))
    .map((f) => `@font-face{font-family:"${f.familia}";font-style:${f.estilo};font-weight:${f.peso};font-display:block;src:url(${uri(join(d, f.archivo))}) format("woff2")}`).join('\n');
}
function retratos() {
  const d = join(NET, 'retratos'), r = {};
  if (existsSync(d)) for (const f of readdirSync(d).sort()) if (MIME[extname(f)]) r[f.replace(extname(f), '')] = uri(join(d, f));
  return r;
}

export async function armaControl({ minificar = true } = {}) {
  const datos = { 'control:retratos': () => retratos(), 'control:logo': () => { const f = join(JUEGO, 'recursos', 'marca', 'logo-inkcap.png'); return existsSync(f) ? uri(f) : ''; } };
  const r = await build({
    entryPoints: [join(NET, 'control.js')], bundle: true, write: false, minify: minificar, format: 'iife', target: ['safari14', 'chrome87'], charset: 'utf8', legalComments: 'none', logLevel: 'silent',
    plugins: [{ name: 'datos', setup(b) { b.onResolve({ filter: /^control:/ }, (a) => ({ path: a.path, namespace: 'datos' })); b.onLoad({ filter: /.*/, namespace: 'datos' }, (a) => ({ contents: `export default ${JSON.stringify(datos[a.path]())}`, loader: 'js' })); } }],
  });
  const css = await build({ stdin: { contents: readFileSync(join(NET, 'control.css'), 'utf8'), loader: 'css' }, write: false, minify: minificar, target: ['safari14', 'chrome87'], logLevel: 'silent' });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  return readFileSync(join(NET, 'control.html'), 'utf8').replace('/*@css*/', () => `${fuentes()}\n${css.outputFiles[0].text}`).replace('/*@js*/', () => js);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const salida = process.argv[2] || join(JUEGO, 'dist', 'control.html');
  mkdirSync(dirname(salida), { recursive: true });
  const h = await armaControl();
  writeFileSync(salida, h);
  console.log(`Control listo: ${salida} (${(h.length / 1024).toFixed(0)} KB)`);
}
