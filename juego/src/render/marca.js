// ─────────────────────────────────────────────────────────────
// MARCA INKCAP: logo y estampados reales. Vienen del módulo virtual
// «marca:datos» (plugin de construcción): si faltan los archivos de los
// artistas (no están en git), el juego sigue con diseños de reserva.
// ─────────────────────────────────────────────────────────────
import datos from 'marca:datos';

export const MARCA = { logo: null, arte: {}, lista: false };
const img = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

export async function cargaMarca() {
  if (MARCA.lista) return MARCA;
  const ids = Object.keys(datos.arte || {});
  const [logo, ...arts] = await Promise.all([img(datos.logo), ...ids.map((k) => img(datos.arte[k]))]);
  MARCA.logo = logo; ids.forEach((k, i) => { if (arts[i]) MARCA.arte[k] = arts[i]; });
  try { await Promise.all(['italic 900 40px "Barlow Condensed"', '800 40px "Barlow Condensed"', '700 20px "Barlow Condensed"'].map((f) => document.fonts.load(f, 'ÁÑáñ01'))); } catch { /* sin fuentes: usa la de respaldo */ }
  MARCA.lista = true; return MARCA;
}

const tintas = new Map();
/** Logo INKCAP pintado de un color, recortado a su contorno. */
export function logoTinta(color, w = 600) {
  const im = MARCA.logo; if (!im) return null;
  const k = `${color}@${w}`; if (tintas.has(k)) return tintas.get(k);
  let b = MARCA._caja;
  if (!b) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (let y = 0; y < c.height; y++) for (let q = 0; q < c.width; q++) if (d[(y * c.width + q) * 4 + 3] > 100) { x0 = Math.min(x0, q); x1 = Math.max(x1, q); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } b = MARCA._caja = [x0, y0, x1 - x0 + 1, y1 - y0 + 1]; }
  const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * b[3] / b[2]); const x = c.getContext('2d'); x.drawImage(im, ...b, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); tintas.set(k, c); return c;
}
