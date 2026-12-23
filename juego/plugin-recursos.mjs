// Plugin de esbuild: resuelve «marca:datos» y los binarios del juego.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = dirname(fileURLToPath(import.meta.url));
const MIME = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
export const dataUri = (f) => `data:${MIME[extname(f)]};base64,${readFileSync(f).toString('base64')}`;
export const loaders = { '.bin': 'binary', '.png': 'dataurl', '.webp': 'dataurl', '.jpg': 'dataurl', '.svg': 'text', '.css': 'text' };
export function marcaDatos() {
  const M = join(RAIZ, 'recursos/marca'), A = join(M, 'artistas'), arte = {};
  if (existsSync(A) && !process.env.SIN_ARTISTAS) for (const f of readdirSync(A)) if (f.endsWith('.webp')) arte[f.slice(0, -5)] = dataUri(join(A, f));
  const logo = join(M, 'logo-inkcap.png'); return { logo: existsSync(logo) ? dataUri(logo) : null, arte };
}
/** Fotos de cada escenario para los menús (recursos/ui/postales/<arena>.webp). */
export function postales() { const D = join(RAIZ, 'recursos/ui/postales'), r = {}; if (existsSync(D)) for (const f of readdirSync(D)) if (f.endsWith('.webp')) r[f.slice(0, -5)] = dataUri(join(D, f)); return r; }
export const recursos = { name: 'recursos', setup(b) { b.onResolve({ filter: /^marca:/ }, (a) => ({ path: a.path, namespace: 'gz' })); b.onLoad({ filter: /.*/, namespace: 'gz' }, (a) => ({ contents: JSON.stringify(a.path === 'marca:postales' ? postales() : marcaDatos()), loader: 'json' })); } };
/** @font-face con las fuentes incrustadas (funciona sin internet). */
export function fuentesCss() {
  const D = join(RAIZ, 'recursos/ui/fuentes'); if (!existsSync(D)) return ''; const N = JSON.parse(readFileSync(join(D, 'fuentes.json'), 'utf8'));
  return N.map((f) => `@font-face{font-family:"${f.familia}";font-style:${f.estilo};font-weight:${f.peso};font-display:block;src:url(${dataUri(join(D, f.archivo))}) format("woff2")}`).join('\n');
}
