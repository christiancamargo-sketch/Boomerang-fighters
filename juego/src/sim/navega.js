// ─────────────────────────────────────────────────────────────
// RUTAS para bots y enemigos: A* en la cuadrícula de 0.5 m de camposDe(arena), con
// tramos rectos (atajos) y las criptas-portal como puentes. Todo determinista.
// ─────────────────────────────────────────────────────────────
import { clamp } from './mate.js';

const MIN_LIBRE = 0.58, MIN_ORILLA = 0.3;

let N = 0;
let g = null, padre = null, sello = null, cerrado = null, heap = null, prio = null;
let vuelta = 0, hn = 0;

function reserva(n) {
  if (n <= N) return;
  N = n;
  g = new Float32Array(n); padre = new Int32Array(n); sello = new Int32Array(n); cerrado = new Int32Array(n);
  heap = new Int32Array(n * 8); prio = new Float32Array(n * 8);
  vuelta = 0;
}

function mete(k, p) {
  if (hn >= heap.length) return;
  let i = hn++;
  while (i > 0) {
    const q = (i - 1) >> 1;
    if (prio[q] <= p) break;
    heap[i] = heap[q]; prio[i] = prio[q]; i = q;
  }
  heap[i] = k; prio[i] = p;
}

function saca() {
  const r = heap[0];
  hn--;
  if (hn > 0) {
    const k = heap[hn], p = prio[hn];
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= hn) break;
      if (c + 1 < hn && prio[c + 1] < prio[c]) c++;
      if (prio[c] >= p) break;
      heap[i] = heap[c]; prio[i] = prio[c]; i = c;
    }
    heap[i] = k; prio[i] = p;
  }
  return r;
}

const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1], DC = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414];

/** ¿Se puede caminar derecho de a → b sin rozar obstáculos ni orillas? */
export function caminable(esc, ax, az, bx, bz, volando = false) {
  const dx = bx - ax, dz = bz - az, d = Math.sqrt(dx * dx + dz * dz), n = Math.max(1, Math.ceil(d / 0.3));
  for (let k = 1; k <= n; k++) {
    const x = ax + dx * k / n, z = az + dz * k / n;
    if (esc.holgura(x, z) < 0.5) return false;
    if (!volando && esc.orilla(x, z) < 0.22) return false;
  }
  return true;
}

/**
 * Ruta de a → b. Devuelve [[x,z],…] con los puntos de quiebre (sin el inicial) o null.
 * Un punto con tercer elemento `true` es la boca de un portal: hay que caminar hasta meterse.
 */
export function ruta(esc, ax, az, bx, bz, portales = null) {
  const c = esc.campos, nx = c.nx, nz = c.nz, cell = c.cell;
  reserva(nx * nz);
  const cel = (x, z) => clamp(Math.floor((z + esc.hd) / cell), 0, nz - 1) * nx + clamp(Math.floor((x + esc.hw0) / cell), 0, nx - 1);
  const pasa = (k, i) => c.libre[k] >= MIN_LIBRE && c.hueco[k] >= MIN_ORILLA && Math.abs((i + 0.5) * cell - esc.hw0) < esc.hw - 0.5;
  const cerca = (k0) => { // celda pisable más próxima
    const i0 = k0 % nx, j0 = (k0 / nx) | 0;
    if (pasa(k0, i0)) return k0;
    for (let r = 1; r <= 5; r++) {
      let best = -1, bd = 1e9;
      for (let j = Math.max(0, j0 - r); j <= Math.min(nz - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i0 + r); i++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r) continue;
        const k = j * nx + i, d = (i - i0) ** 2 + (j - j0) ** 2;
        if (d < bd && pasa(k, i)) { bd = d; best = k; }
      }
      if (best >= 0) return best;
    }
    return -1;
  };
  const ini = cerca(cel(ax, az)), fin = cerca(cel(bx, bz));
  if (ini < 0 || fin < 0) return null;
  vuelta++; hn = 0;
  const fi = fin % nx, fj = (fin / nx) | 0;
  let puentes = null;
  if (portales) puentes = portales.map((p) => ({ k: cerca(cel(p.x + p.nx * 0.7, p.z + p.nz * 0.7)), to: p.to }));
  const h = (k) => {
    if (puentes) return 0; // con portales la distancia en línea recta ya no es cota
    const di = Math.abs(k % nx - fi), dj = Math.abs(((k / nx) | 0) - fj);
    return di > dj ? di + 0.414 * dj : dj + 0.414 * di;
  };
  g[ini] = 0; sello[ini] = vuelta; padre[ini] = -1; mete(ini, h(ini));
  let ok = false;
  while (hn > 0) {
    const k = saca();
    if (cerrado[k] === vuelta) continue;
    cerrado[k] = vuelta;
    if (k === fin) { ok = true; break; }
    const i = k % nx, j = (k / nx) | 0;
    for (let d = 0; d < 8; d++) {
      const ni = i + DI[d], nj = j + DJ[d];
      if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
      const q = nj * nx + ni;
      if (cerrado[q] === vuelta || !pasa(q, ni)) continue;
      if (d > 3 && (!pasa(j * nx + ni, ni) || !pasa(nj * nx + i, i))) continue;
      const extra = (c.hueco[q] < 0.9 ? 1.2 : 0) + (c.libre[q] < 0.8 ? 0.35 : 0);
      const ng = g[k] + DC[d] + extra;
      if (sello[q] === vuelta && g[q] <= ng) continue;
      g[q] = ng; sello[q] = vuelta; padre[q] = k;
      mete(q, ng + h(q));
    }
    if (puentes) for (let a = 0; a < puentes.length; a++) {
      if (puentes[a].k !== k) continue;
      const q = puentes[puentes[a].to].k, ng = g[k] + 4;
      if (q < 0 || cerrado[q] === vuelta || (sello[q] === vuelta && g[q] <= ng)) continue;
      g[q] = ng; sello[q] = vuelta; padre[q] = k;
      mete(q, ng);
    }
  }
  if (!ok) return null;
  const celdas = [];
  for (let k = fin; k >= 0; k = padre[k]) celdas.push(k);
  celdas.reverse();
  const px = (k) => (k % nx + 0.5) * cell - esc.hw0, pz = (k) => (((k / nx) | 0) + 0.5) * cell - esc.hd;
  // atajos: del punto actual al más lejano al que se llega derecho
  const out = [];
  let x = ax, z = az, n = 0;
  const salto = (a) => { // ¿entre celdas[a] y celdas[a+1] hay un portal?
    if (!puentes || a + 1 >= celdas.length) return -1;
    const k = celdas[a], q = celdas[a + 1];
    if (Math.abs(k % nx - q % nx) <= 1 && Math.abs(((k / nx) | 0) - ((q / nx) | 0)) <= 1) return -1;
    return puentes.findIndex((p) => p.k === k && puentes[p.to].k === q);
  };
  while (n < celdas.length) {
    let tope = celdas.length - 1;
    if (puentes) for (let a = n; a < celdas.length; a++) if (salto(a) >= 0) { tope = a; break; }
    let m = tope;
    while (m > n && !caminable(esc, x, z, px(celdas[m]), pz(celdas[m]))) m--;
    x = px(celdas[m]); z = pz(celdas[m]);
    const p = m === tope ? salto(m) : -1;
    if (p >= 0) {
      const b = portales[p];
      out.push([b.x, b.z, true]);
      const e = portales[b.to];
      x = e.x + e.nx * 0.9; z = e.z + e.nz * 0.9;
    } else out.push([x, z]);
    n = m + 1;
  }
  if (out.length) { // el último tramo va al punto exacto si se puede
    const u = out[out.length - 1];
    if (!u[2] && esc.holgura(bx, bz) >= 0.5 && esc.orilla(bx, bz) >= 0.22) { u[0] = bx; u[1] = bz; }
  }
  return out;
}
