// ─────────────────────────────────────────────────────────────
// PINTA LA BARDA: cuadrícula del piso. cells[k] = 0 nadie, 1..n = dueño+1 (jugador o equipo).
// Para dibujar barato: `rev` cuenta cuántas celdas han cambiado en total y `dirty` guarda los
// índices de los últimos cambios. Quien ya vio hasta `rev0` solo repinta los últimos (rev − rev0)
// elementos de `dirty`; si pide más de los que hay, repinta todo.
// ─────────────────────────────────────────────────────────────
import { TUNING } from './datos.js';

const DIRTY_MAX = 3000;

export class Barda {
  constructor(m) {
    const def = m.esc.def, c = TUNING.pinta.cell;
    this.m = m;
    this.w = Math.round(def.w / c); this.h = Math.round(def.d / c);
    this.x0 = -def.w / 2; this.z0 = -def.d / 2; this.c = c;
    const n = this.w * this.h;
    this.pintable = new Uint8Array(n);
    this.total = 0;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const x = this.x0 + (i + 0.5) * c, z = this.z0 + (j + 0.5) * c;
      if (m.esc.libre(x, z, 0.02)) { this.pintable[j * this.w + i] = 1; this.total++; }
    }
    this.nd = m.porEquipos ? m.nEquipos : m.n;
    this.cuenta = new Array(this.nd + 1).fill(0);
    const S = m.state;
    S.paint = { w: this.w, h: this.h, cell: c, rev: 0, cells: new Array(n).fill(0), dirty: [] };
    S.share = new Array(this.nd).fill(0);
    this.espera = 0;
  }

  /** Dueño (1..n) que le toca a un jugador. */
  dueno(i) { return (this.m.porEquipos ? this.m.state.players[i].team : i) + 1; }

  pinta(x, z, r, d) {
    const P = this.m.state.paint, cells = P.cells, dirty = P.dirty, w = this.w, c = this.c;
    const i0 = Math.max(0, Math.floor((x - r - this.x0) / c)), i1 = Math.min(w - 1, Math.floor((x + r - this.x0) / c));
    const j0 = Math.max(0, Math.floor((z - r - this.z0) / c)), j1 = Math.min(this.h - 1, Math.floor((z + r - this.z0) / c));
    const r2 = r * r;
    let nuevas = 0;
    for (let j = j0; j <= j1; j++) {
      const dz = this.z0 + (j + 0.5) * c - z, fila = j * w;
      for (let i = i0; i <= i1; i++) {
        const dx = this.x0 + (i + 0.5) * c - x;
        if (dx * dx + dz * dz > r2) continue;
        const k = fila + i, v = cells[k];
        if (v === d || !this.pintable[k]) continue;
        cells[k] = d; this.cuenta[v]--; this.cuenta[d]++;
        dirty.push(k); nuevas++;
      }
    }
    P.rev += nuevas;
    if (dirty.length > DIRTY_MAX * 2) dirty.splice(0, dirty.length - DIRTY_MAX);
    return nuevas;
  }

  tick() {
    const m = this.m, S = m.state;
    if (S.phase !== 'play') return;
    const K = TUNING.pinta;
    for (const C of m.C) {
      const s = C.s;
      if (s.st === 'ground') continue;
      const q = s.st === 'deflect' ? s.by : s.owner;
      if (q >= 0 && q < m.n) this.pinta(s.x, s.z, s.power === 'sticker' || s.r > 0.5 ? K.brushXl : K.brush, this.dueno(q));
    }
    if (++this.espera >= 10) { this.espera = 0; this.reparte(); }
  }

  /** Actualiza share (% con un decimal) y el score de cada quien. */
  reparte() {
    const S = this.m.state;
    for (let d = 0; d < this.nd; d++) S.share[d] = Math.round(this.cuenta[d + 1] / this.total * 1000) / 10;
    for (const p of S.players) p.score = Math.round(S.share[this.dueno(p.i) - 1]);
    if (S.teamScore) for (let t = 0; t < S.teamScore.length; t++) S.teamScore[t] = Math.round(S.share[t]);
  }
}
