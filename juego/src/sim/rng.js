// ─────────────────────────────────────────────────────────────
// Azar con semilla (xorshift32). Mismo algoritmo que el prototipo web y el
// núcleo C#. Nada en la simulación usa Math.random ni el reloj.
// ─────────────────────────────────────────────────────────────
export class Rng {
  constructor(seed) { this.s = (seed >>> 0) || 0x9e3779b9; }

  u32() {
    let s = this.s;
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    this.s = s;
    return s;
  }

  /** [0, 1) con 24 bits */
  next() { return (this.u32() >>> 8) * (1 / 16777216); }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return n <= 0 ? 0 : this.u32() % n; }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[this.int(arr.length)]; }
  /** Campana aproximada (−1 a 1, casi todo cerca de 0) */
  bell() { return (this.next() + this.next() + this.next()) / 1.5 - 1; }
}

/** Revuelve la semilla para que 1, 2, 3… no den partidas parecidas. */
export function mezcla(a, b = 0) {
  let h = (a ^ 0x9e3779b9 ^ Math.imul(b + 1, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return (h ^ (h >>> 14)) >>> 0;
}
