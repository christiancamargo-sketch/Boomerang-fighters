// ─────────────────────────────────────────────────────────────
// LA JUGADA POR WI-FI: quien simula escoge la jugada y se la manda ya hecha a cada pantalla.
// Así todos ven exactamente la misma, aunque hayan entrado tarde o se les haya ido la señal,
// y el celular no gasta memoria grabando su propia cinta.
//
// Viaja como: [largo del texto u32][texto JSON con la ficha del golpe][cuadros: largo u32 + bytes de la foto].
// El primer cuadro va completo; los demás, solo lo que cambió. Son unos 6 a 16 KB en total.
// ─────────────────────────────────────────────────────────────
// (La simulación llega por `codec`: si se importara aquí, el celular que solo es control la cargaría entera.)

const MAX_CUADROS = 150;
const texto = (v) => String(v ?? '').replace(/[<>&"'`]/g, '').slice(0, 40);
const n = (v, r = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : r);

/** `p` = lo que regresa Cinta.mejor(): { f:[{t, S, evs}], t, by, v, x, z, dx, … } */
export function empacaJugada(p, codec) {
  const cuadros = [], F = p.f.slice(0, MAX_CUADROS), entera = codec.fotoCompleta;
  let base = null;
  for (const q of F) { const b = codec.encodeState(q.S, base); cuadros.push(b); if (entera) base = entera(b, base); }
  const ficha = { t: p.t, by: p.by, v: p.v, x: p.x, z: p.z, dx: p.dx, causa: p.causa, doble: !!p.doble, balon: !!p.balon, titulo: p.titulo, f: F.map((q) => [Math.round(q.t * 1e4) / 1e4, q.evs]) };
  const j = new TextEncoder().encode(JSON.stringify(ficha)), out = new Uint8Array(4 + j.length + cuadros.reduce((a, b) => a + 4 + b.length, 0)), v = new DataView(out.buffer);
  v.setUint32(0, j.length); out.set(j, 4);
  let o = 4 + j.length;
  for (const b of cuadros) { v.setUint32(o, b.length); out.set(b, o + 4); o += 4 + b.length; }
  return out;
}

/** Regresa lo mismo que Cinta.mejor(), o null si llegó mal (entonces simplemente no hay jugada). */
export function desempacaJugada(b, codec) {
  try {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), nj = v.getUint32(0), d = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + nj))), f = [];
    let o = 4 + nj, base = null, ant = null;
    for (const [t, evs] of d.f.slice(0, MAX_CUADROS)) {
      const k = v.getUint32(o), c = b.subarray(o + 4, o + 4 + k); o += 4 + k;
      if (c.length !== k) return null;
      const S = ant = codec.decodeState(c, ant, base); if (codec.fotoCompleta) base = codec.fotoCompleta(c, base);
      f.push({ t: n(t), S, evs: Array.isArray(evs) ? evs : [] });
    }
    if (f.length < 2) return null;
    return { t: n(d.t), by: n(d.by, -1), v: n(d.v, -1), x: n(d.x), z: n(d.z), dx: n(d.dx), causa: texto(d.causa), doble: !!d.doble, balon: !!d.balon, ...(d.titulo ? { titulo: texto(d.titulo) } : {}), f };
  } catch { return null; }
}
