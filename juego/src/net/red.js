// ─────────────────────────────────────────────────────────────
// PUERTA DE ENTRADA para la interfaz y el ciclo del juego: la sala ya conectada
// con la simulación de verdad (fotos compactas y predicción).
//
//   import { SalaHost, SalaCliente, hayServidor, qrSVG } from './net/red.js';
// ─────────────────────────────────────────────────────────────
import { encodeState, decodeState } from '../sim/foto.js';
import { usaCodec, SalaHost, SalaCliente as Cliente, ErrorSala, EMOTES, GRITOS, PAPEL, LIMITES } from './sala.js';
import { Prediccion } from './prediccion.js';
import { qrSVG, qrCanvas } from './qr.js';

usaCodec({ encodeState, decodeState });

export class SalaCliente extends Cliente {
  constructor(o = {}) { super({ predice: (cfg, i) => new Prediccion(cfg, i), ...o }); }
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

export { SalaHost, ErrorSala, EMOTES, GRITOS, PAPEL, LIMITES, qrSVG, qrCanvas };
