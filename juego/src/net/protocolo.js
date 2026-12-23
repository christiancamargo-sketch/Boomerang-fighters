// ─────────────────────────────────────────────────────────────
// PROTOCOLO DE LA SALA WI-FI (versión 2)
// Lo comparten el servidor, quien crea la sala, los celulares y las pruebas.
// No toca el DOM ni depende de Node: solo bytes y texto.
//
// Hay dos capas:
//   · Servidor  → JSON con campo `s` (crear, entrar, sale…). Lo atiende servidor/salas.mjs.
//   · Jugadores → JSON con campo `t` (lista, listo, inicio, fin…) o binario (entradas y fotos).
//     El servidor solo lo reparte; nunca lo interpreta.
//
// Binario. Cliente→servidor: [tipo][…]; el servidor le antepone el id de quien lo mandó.
//          Anfitrión→servidor: [destino][tipo][…]; el servidor quita el destino y lo reparte.
// ─────────────────────────────────────────────────────────────

/** Súbela cuando cambie lo que viaja por la red (mensajes, entradas o la foto del estado): quien traiga otra ve un aviso, no una pantalla rota. */
export const VERSION = 2;
export const RUTA_WS = '/ws';

export const LIMITES = {
  jugadores: 8,            // asientos por sala
  conexiones: 14,          // aparatos por sala (jugadores + público)
  salas: 6,                // salas abiertas a la vez en el mismo servidor
  textoCliente: 4 * 1024,  // bytes por mensaje JSON de un celular
  textoAnfitrion: 64 * 1024,
  binCliente: 256,
  binAnfitrion: 48 * 1024,
  nombre: 14,
  gracia: 60_000,          // ms que se le guarda el lugar a quien se desconecta
  graciaAnfitrion: 30_000, // ms que se espera al anfitrión antes de cerrar la sala (recargar el juego tarda unos segundos)
  textosPorSeg: 15,        // mensajes por segundo que se le aceptan a un celular…
  textosDeGolpe: 45,       // …y cuántos seguidos
};

/** Tipos de mensaje binario. */
export const BIN = {
  ENTRADA: 1, // celular → anfitrión
  CLAVE: 2,   // foto completa (siempre llega)
  DELTA: 3,   // foto en diferencias contra la última clave (se puede tirar si la red se atora)
  PING: 4,
  PONG: 5,
  JUGADA: 6,  // la jugada en pedazos: [tipo][número][pedazo][de cuántos][datos]
};

/** Destinos especiales del anfitrión (los ids de aparato van de 1 a 250). */
export const PARA = { CONTROLES: 253, PANTALLAS: 254, TODOS: 255 };

export const PAPEL = { PANTALLA: 'pantalla', CONTROL: 'control', PUBLICO: 'publico' };

/** Gritos permitidos (no hay chat: solo estos letreros). id → texto. */
export const GRITOS = { zas: '¡ZAS!', risa: 'JAJAJA', no: '¡NOOO!', orale: '¡ÓRALE!', gorra: '¡MI GORRA!', aguas: '¡AGUAS!', reto: '¿REVANCHA?', gg: 'GG' };
export const EMOTES = Object.keys(GRITOS);

/** Textos de error que puede ver una persona. */
export const ERRORES = {
  version: 'Este aparato trae otra versión del juego. Vuelve a cargar la página.',
  noSala: 'No hay ninguna sala abierta con ese código.',
  variasSalas: 'Hay varias salas abiertas: elige una o escribe el código.',
  llena: 'La sala está llena.',
  vetado: 'Quien creó la sala te sacó.',
  muchasSalas: 'Ya hay demasiadas salas abiertas en esta computadora.',
  cerrada: 'La sala ya no admite más gente.',
  ocupado: 'Este aparato ya está en una sala.',
  formato: 'Mensaje no válido.',
  sinServidor: 'No se pudo conectar. Revisa que estés en el mismo Wi-Fi.',
};

// ── Bytes ────────────────────────────────────────────────────

const clamp1 = (v) => (v > 1 ? 1 : v < -1 ? -1 : v);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** −1..1 → −127..127 (el 0 queda exacto). */
export const cuantiza = (v) => Math.round(clamp1(num(v)) * 127) || 0; // (nunca −0)
export const descuantiza = (b) => b / 127;

export const BOTON = { fire: 1, dash: 2, hit: 4, call: 8 };

export function botonesDe(input) {
  return (input.fire ? 1 : 0) | (input.dash ? 2 : 0) | (input.hit ? 4 : 0) | (input.call ? 8 : 0);
}

export const entradaVacia = () => ({ mx: 0, mz: 0, ax: 0, az: 0, fire: false, dash: false, hit: false, call: false });

/** La misma entrada que verá el anfitrión después de pasar por la red. */
export function redondeaEntrada(input) {
  const i = input || {};
  return {
    mx: descuantiza(cuantiza(i.mx)), mz: descuantiza(cuantiza(i.mz)),
    ax: descuantiza(cuantiza(i.ax)), az: descuantiza(cuantiza(i.az)),
    fire: !!i.fire, dash: !!i.dash, hit: !!i.hit, call: !!i.call,
  };
}

/** Entrada → 9 bytes: [tipo, sub, seq16, botones, mx, mz, ax, az]. */
export function empacaEntrada(sub, seq, input) {
  const b = new Uint8Array(9);
  const i = input || {};
  b[0] = BIN.ENTRADA; b[1] = sub & 0xff;
  b[2] = (seq >> 8) & 0xff; b[3] = seq & 0xff;
  b[4] = botonesDe(i);
  b[5] = cuantiza(i.mx) & 0xff; b[6] = cuantiza(i.mz) & 0xff;
  b[7] = cuantiza(i.ax) & 0xff; b[8] = cuantiza(i.az) & 0xff;
  return b;
}

const i8 = (u) => (u << 24) >> 24;

/** Regresa {sub, seq, botones, input} o null si el mensaje viene mal. `desde` = byte donde empieza el tipo. */
export function desempacaEntrada(b, desde = 0) {
  if (b.length - desde !== 9 || b[desde] !== BIN.ENTRADA) return null;
  const bt = b[desde + 4];
  if (bt > 15) return null;
  return {
    sub: b[desde + 1],
    seq: (b[desde + 2] << 8) | b[desde + 3],
    botones: bt,
    input: {
      mx: clamp1(descuantiza(i8(b[desde + 5]))), mz: clamp1(descuantiza(i8(b[desde + 6]))),
      ax: clamp1(descuantiza(i8(b[desde + 7]))), az: clamp1(descuantiza(i8(b[desde + 8]))),
      fire: !!(bt & 1), dash: !!(bt & 2), hit: !!(bt & 4), call: !!(bt & 8),
    },
  };
}

/** ¿El número de secuencia `a` es más nuevo que `b`? (16 bits, da la vuelta) */
export const seqNueva = (a, b) => ((a - b) & 0xffff) > 0 && ((a - b) & 0xffff) < 0x8000;
export const seqDif = (a, b) => { const d = (a - b) & 0xffff; return d >= 0x8000 ? d - 0x10000 : d; };

// ── Fotos ────────────────────────────────────────────────────
// Cabecera: [tipo][clave u16][tick u32][ms×10 u32][n][n × (aparato, sub, seq u16)] y luego los datos.

export function empacaFoto(tipo, { clave, tick, ms, acks }, datos, destino) {
  const n = acks.length;
  const off = destino === undefined ? 0 : 1;
  const b = new Uint8Array(off + 12 + n * 4 + datos.length);
  const v = new DataView(b.buffer);
  if (off) b[0] = destino;
  b[off] = tipo;
  v.setUint16(off + 1, clave & 0xffff);
  v.setUint32(off + 3, tick >>> 0);
  v.setUint32(off + 7, Math.round(ms * 10) >>> 0);
  b[off + 11] = n;
  let p = off + 12;
  for (const a of acks) { b[p] = a.peer; b[p + 1] = a.sub; v.setUint16(p + 2, a.seq & 0xffff); p += 4; }
  b.set(datos, p);
  return b;
}

export function desempacaFoto(b) {
  if (b.length < 12 || (b[0] !== BIN.CLAVE && b[0] !== BIN.DELTA)) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const n = b[11];
  if (b.length < 12 + n * 4) return null;
  const acks = [];
  let p = 12;
  for (let i = 0; i < n; i++, p += 4) acks.push({ peer: b[p], sub: b[p + 1], seq: v.getUint16(p + 2) });
  return { tipo: b[0], clave: v.getUint16(1), tick: v.getUint32(3), ms: v.getUint32(7) / 10, acks, datos: b.subarray(p) };
}

// Diferencias byte a byte contra una foto clave: [largo varint] y luego pares
// (cuántos bytes quedan igual, cuántos cambian, los que cambian).

export function diferencia(base, act) {
  const out = new Uint8Array(act.length + 16 + (act.length >> 4) * 2);
  let o = 0;
  const vi = (x) => { while (x > 127) { out[o++] = (x & 127) | 128; x >>>= 7; } out[o++] = x; };
  vi(act.length);
  const n = act.length, m = base.length;
  let i = 0;
  while (i < n) {
    const ini = i;
    while (i < n && i < m && act[i] === base[i]) i++;
    if (i === n) break; // lo que falta es igual: se sobreentiende
    const iguales = i - ini;
    const lit = i;
    // sigue siendo «cambio» mientras no haya al menos 4 bytes iguales seguidos
    while (i < n) {
      if (i < m && act[i] === base[i]) {
        let k = 1;
        while (k < 4 && i + k < n && i + k < m && act[i + k] === base[i + k]) k++;
        if (k === 4 || i + k === n) break;
        i += k;
      } else i++;
    }
    vi(iguales); vi(i - lit);
    out.set(act.subarray(lit, i), o); o += i - lit;
  }
  return out.subarray(0, o);
}

/** Rehace la foto. Lanza error si los datos no cuadran (nunca se sale de la memoria). */
export function aplicaDiferencia(base, dif, max = 1 << 20) {
  let o = 0;
  const vi = () => {
    let x = 0, s = 0, c;
    do {
      if (o >= dif.length || s > 28) throw new Error('foto cortada');
      c = dif[o++]; x |= (c & 127) << s; s += 7;
    } while (c & 128);
    return x >>> 0;
  };
  const n = vi();
  if (n > max) throw new Error('foto demasiado grande');
  const out = new Uint8Array(n);
  out.set(base.subarray(0, Math.min(n, base.length)));
  let i = 0;
  while (o < dif.length) {
    i += vi();
    const k = vi();
    if (i + k > n || o + k > dif.length) throw new Error('foto cortada');
    out.set(dif.subarray(o, o + k), i);
    i += k; o += k;
  }
  return out;
}

// ── Limpieza de lo que llega de otros aparatos ───────────────

/** Nombre corto, sin signos que puedan romper la interfaz ni caracteres invisibles. */
export function limpiaNombre(v, respaldo = 'Jugador') {
  if (typeof v !== 'string') return respaldo;
  let s = v.slice(0, 200).normalize('NFC')
    .replace(/[<>&"'`\\\p{C}\p{Zl}\p{Zp}]/gu, '')
    .replace(/(\p{M})\p{M}+/gu, '$1')
    .replace(/\s+/g, ' ').trim();
  s = Array.from(s).slice(0, LIMITES.nombre).join('').trim();
  return s || respaldo;
}

const limpiaId = (v) => (typeof v === 'string' && /^[\w.\-]{1,40}$/.test(v) ? v
  : Number.isInteger(v) && v >= 0 && v < 1e6 ? v : null);

/** Copia plana y acotada: ids, números y booleanos. Nada de textos libres ni objetos profundos. */
export function limpiaLook(v, prof = 0) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') return /^[\w.\-#]{0,40}$/.test(v) ? v : null;
  if (!v || typeof v !== 'object' || prof > 2) return null;
  if (Array.isArray(v)) return v.slice(0, 16).map((x) => limpiaLook(x, prof + 1));
  const o = {};
  for (const k of Object.keys(v).slice(0, 24)) {
    if (/^[A-Za-z][\w]{0,23}$/.test(k) && k !== 'constructor') o[k] = limpiaLook(v[k], prof + 1);
  }
  return o;
}

export function limpiaPerfil(p, respaldo = {}) {
  const o = {};
  const q = p && typeof p === 'object' ? p : {};
  o.name = 'name' in q ? limpiaNombre(q.name, respaldo.name || 'Jugador') : respaldo.name || 'Jugador';
  o.char = 'char' in q ? limpiaId(q.char) ?? respaldo.char ?? 0 : respaldo.char ?? 0;
  o.look = 'look' in q ? limpiaLook(q.look) ?? {} : respaldo.look ?? {};
  const t = 'team' in q ? q.team : respaldo.team;
  o.team = Number.isInteger(t) && t >= 0 && t < 8 ? t : 0;
  return o;
}

/** JSON seguro: regresa un objeto o null, nunca lanza. */
export function leeJSON(txt, max = LIMITES.textoAnfitrion) {
  if (typeof txt !== 'string' || txt.length > max) return null;
  try {
    const o = JSON.parse(txt);
    return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  } catch { return null; }
}

/** Código de sala: 4 signos sin vocales ni parecidos (0/O, 1/I…). */
export const LETRAS_CODIGO = 'BCDFGHJKLMNPQRTVWXYZ2346789';
export function limpiaCodigo(v) {
  if (typeof v !== 'string') return null;
  const s = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 4 && [...s].every((c) => LETRAS_CODIGO.includes(c)) ? s : null;
}
