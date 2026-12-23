// ─────────────────────────────────────────────────────────────
// COLA DE ENTRADAS (del lado de quien simula)
// Las entradas llegan por Wi-Fi a brincos: a veces ninguna, a veces cuatro juntas.
// La cola entrega exactamente una por tick, con el menor retraso que permita la red,
// y nunca se come un botón apretado aunque tenga que saltarse entradas viejas.
// ─────────────────────────────────────────────────────────────
import { entradaVacia, seqNueva } from './protocolo.js';

const VENTANA = 30;      // ticks para decidir si sobra colchón
const SUELTA = 15;       // ticks sin noticias → suelta el stick
const NEUTRA = 45;       // ticks sin noticias → suelta también los botones

export class ColaEntradas {
  constructor({ inmediata = false } = {}) {
    this.inmediata = inmediata; // celular como control: siempre lo más nuevo
    this.q = [];
    this.ultima = entradaVacia();
    this.botones = 0;
    this.ack = 0; this.vista = null;
    this.vacios = 0;
    this.minimo = Infinity; this.cuenta = 0;
    this.saltadas = 0; this.repetidas = 0; this.recibidas = 0;
  }

  mete({ seq, botones, input }) {
    if (this.vista !== null && !seqNueva(seq, this.vista)) return false;
    this.vista = seq; this.recibidas++;
    this.q.push({ seq, botones, input });
    if (this.q.length > 120) this.q.splice(0, this.q.length - 120);
    return true;
  }

  /**
   * Quita la entrada más vieja que se pueda sin perder nada: ni un cambio de botón ni la puntería
   * que venía con él (al soltar «lanzar», esa entrada trae hacia dónde).
   */
  _salta() {
    let antes = this.botones;
    for (let i = 0; i < this.q.length - 1; i++) {
      const b = this.q[i].botones;
      if (b === antes && b === this.q[i + 1].botones) { this.q.splice(i, 1); this.saltadas++; return true; }
      antes = b;
    }
    return false;
  }

  /** La entrada de este tick. */
  saca() {
    const n = this.q.length;
    if (this.inmediata) while (this.q.length > 1 && this._salta()) { /* hasta quedar al día */ }
    else {
      this.minimo = Math.min(this.minimo, n);
      if (++this.cuenta >= VENTANA) {
        // en medio segundo nunca bajó de `minimo`: ese colchón sobra (se deja 1)
        for (let k = this.minimo - 1; k > 0 && this._salta(); k--) { /* sobra */ }
        this.minimo = Infinity; this.cuenta = 0;
      }
      if (n > 10) while (this.q.length > 4 && this._salta()) { /* se juntó un montón: ponte al día */ }
    }
    const e = this.q.shift();
    if (e) {
      this.ultima = e.input; this.botones = e.botones; this.ack = e.seq; this.vacios = 0;
      return e.input;
    }
    this.vacios++; this.repetidas++;
    if (this.vacios > NEUTRA) this.ultima = entradaVacia();
    else if (this.vacios > SUELTA && !this.inmediata) this.ultima = { ...this.ultima, mx: 0, mz: 0 };
    return this.ultima;
  }

  /** Se cortó y regresó: empieza de cero. */
  olvida() { this.q.length = 0; this.vista = null; this.vacios = 0; this.minimo = Infinity; this.cuenta = 0; this.ultima = entradaVacia(); this.botones = 0; }
}
