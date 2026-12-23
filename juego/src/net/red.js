// ─────────────────────────────────────────────────────────────
// PUERTA DE ENTRADA para la interfaz y el ciclo del juego: la sala ya conectada
// con la simulación de verdad (fotos compactas y predicción).
//
//   import { SalaHost, SalaCliente, hayServidor, qrSVG } from './net/red.js';
// ─────────────────────────────────────────────────────────────
import { encodeState, decodeState, fotoCompleta } from '../sim/foto.js';
import { usaCodec, SalaHost as Host, SalaCliente as Cliente, ErrorSala, EMOTES, GRITOS, PAPEL, LIMITES } from './sala.js';
import { Prediccion } from './prediccion.js';
import { botonesDe, VERSION } from './protocolo.js';
import { ARENAS } from '../sim/arenas.js';
import { MODES, TUNING } from '../sim/datos.js';
import { CARTA_IDS } from '../sim/cartas.js';
import { CREW } from '../datos/crew.js';
import { qrSVG, qrCanvas } from './qr.js';

usaCodec({ encodeState, decodeState, fotoCompleta });

/** Resumen de lo que trae este juego (modos, escenarios, personajes y números). Si dos aparatos no coinciden, uno está viejo. */
export const HUELLA = (() => {
  let h = 2166136261;
  const t = JSON.stringify([VERSION, MODES, TUNING, CARTA_IDS, Object.keys(ARENAS), Object.values(ARENAS).map((a) => [a.w, a.d]), CREW.map((c) => c.id)]);
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
})();
const laHuella = () => globalThis.__HUELLA__ || HUELLA; // (las pruebas la cambian para fingir un aparato viejo)

export class SalaHost extends Host { constructor(o = {}) { super({ huella: laHuella(), ...o }); } }

const PASO = 1000 / 60;

export class SalaCliente extends Cliente {
  constructor(o = {}) { super({ predice: (cfg, i) => new Prediccion(cfg, i), huella: laHuella(), ...o }); this._pasos = []; this._cuadro = 0; }

  /**
   * Una vez por cuadro dibujado, con pantallas de 30, 60 o 120 Hz. Manda exactamente 60 entradas por segundo:
   * con una por cuadro, a 120 Hz tu muñeco corría al doble y el anfitrión lo regresaba; a 30, a la mitad.
   */
  sendInput(input, sub = 0) {
    const y = this.ahora(), r = (this._pasos[sub] ||= { t: y - PASO, b: 0 });
    let e = input || {}, n = 0, ok = true;
    const b = botonesDe(e);
    r.b |= b; // un toque más corto que un tick no se pierde
    if (y - r.t > 250 || r.t > y) r.t = y - PASO;
    while (y - r.t >= PASO - 0.01) {
      if (++n > 6) { r.t = y; break; }
      r.t += PASO;
      if (r.b !== b) e = { ...e, fire: !!(r.b & 1), dash: !!(r.b & 2), hit: !!(r.b & 4), call: !!(r.b & 8) }; else e = input || {};
      r.b = b;
      ok = super.sendInput(e, sub, r.t);
    }
    return ok;
  }

  /** El mundo 3D guarda la posición anterior cuando cambia `tick`: aquí cada cuadro trae uno nuevo, si no se dibujaba a brincos. */
  stateAt(t) { const s = super.stateAt(t); return s && { ...s, tick: ++this._cuadro }; }
}

/** ¿El juego se abrió con el programa de GORRAZO? Regresa los datos de /sala o null (p. ej. abierto desde un archivo). */
export async function hayServidor() {
  if (!/^https?:$/.test(globalThis.location?.protocol || '')) return null;
  try {
    const r = await fetch('/sala', { cache: 'no-store' });
    const o = r.ok ? await r.json() : null;
    return o && o.juego === 'gorrazo' ? o : null;
  } catch { return null; }
}

/** Código que venía en el QR (?sala=B7KM) o null. */
export function codigoDeLaDireccion(loc = globalThis.location) {
  try { return new URLSearchParams(loc.search).get('sala')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || null; } catch { return null; }
}

export { ErrorSala, EMOTES, GRITOS, PAPEL, LIMITES, qrSVG, qrCanvas };
