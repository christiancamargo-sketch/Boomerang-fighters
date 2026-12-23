// ─────────────────────────────────────────────────────────────────────────────
// GORRAZO · ambiente de cada cancha: lluvia, grillos, viento, murmullo, máquinas.
// Se teje por código la primera vez que se pide (no pesa en la descarga) y se repite sin costura.
// Es cama: va muy por debajo de la música. Puro cálculo, sin WebAudio, para poder medirlo en pruebas.
// ─────────────────────────────────────────────────────────────────────────────
const azar = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const TAU = Math.PI * 2;

/** Filtro de dos polos (Chamberlin): regresa { b: bajos, m: medios, a: agudos } de cada muestra. */
function filtro(sr, f, q = 0.8) { const k = 2 * Math.sin(Math.PI * Math.min(f, sr / 6.5) / sr), r = 1 / q, o = { b: 0, m: 0, a: 0 }; return (x) => { o.b += k * o.m; o.a = x - o.b - r * o.m; o.m += k * o.a; return o; }; }
/** Gotita, chispa o nota corta que se suma en su lugar; da la vuelta al final para que no haya corte. */
function nota(d, sr, t, f, dur, v, cae = 0) { const n = (dur * sr) | 0, i0 = (t * sr) | 0; let fase = 0; for (let i = 0; i < n; i++) { const u = i / n; fase += TAU * f * (1 - cae * u) / sr; d[(i0 + i) % d.length] += Math.sin(fase) * v * Math.min(1, i / (sr * 0.0015)) * (1 - u) * (1 - u); } }

const HAZ = {
  /** Llovizna: cortina pareja más goteo cercano. */
  lluvia(d, sr, r) { const A = filtro(sr, 1100, 0.6), B = filtro(sr, 6200, 0.6); for (let i = 0; i < d.length; i++) { const a = A(r() * 2 - 1).a; d[i] += B(a).b * 0.34; } const s = d.length / sr; for (let k = 0; k < s * 26; k++) nota(d, sr, r() * s, 1500 + r() * 3200, 0.012 + r() * 0.02, 0.05 + 0.16 * r() * r(), 0.35); for (let k = 0; k < s * 1.6; k++) nota(d, sr, r() * s, 520 + r() * 420, 0.05, 0.12, -0.6); },
  /** Noche: grillos lejanos que se contestan. */
  grillos(d, sr, r) { const s = d.length / sr; for (let g = 0; g < 4; g++) { const f = 3900 + g * 290 + r() * 120, v = 0.05 + 0.05 * r(); let t = r() * 0.8; while (t < s) { const n = 3 + (r() * 3 | 0); for (let k = 0; k < n; k++) nota(d, sr, t + k * 0.055, f, 0.045, v * (0.6 + 0.4 * r())); t += 0.7 + r() * 1.3; } } },
  /** Aire de azotea: soplo grave que va y viene. */
  viento(d, sr, r) { const A = filtro(sr, 420, 0.9), n = d.length, f1 = r() * TAU, f2 = r() * TAU; for (let i = 0; i < n; i++) { const u = i / n; d[i] += A(r() * 2 - 1).m * (0.34 + 0.2 * Math.sin(TAU * u + f1) + 0.12 * Math.sin(TAU * 3 * u + f2)); } },
  /** Gente platicando: varias «bocas» de ruido con su propio ritmo de sílabas. */
  gente(d, sr, r) { const n = d.length; for (let g = 0; g < 9; g++) { const f = 260 + 90 * g + r() * 60, A = filtro(sr, f, 5), B = filtro(sr, f * 2.7, 6), v = 0.05 + 0.035 * r(); let sil = 0, meta = 0, falta = 0; for (let i = 0; i < n; i++) { if (--falta <= 0) { falta = sr * (0.08 + 0.16 * r()); meta = r() < 0.34 ? 0 : 0.35 + 0.65 * r(); } sil += (meta - sil) * 0.0018; const x = r() * 2 - 1; d[i] += (A(x).m + B(x).m * 0.45) * sil * v * Math.min(1, Math.min(i, n - i) / (sr * 0.05)); } } },
  /** Fábrica: zumbido con una prensa lejana que marca el paso. */
  maquinas(d, sr, r) { const n = d.length, s = n / sr, A = filtro(sr, 240, 1.2); for (let i = 0; i < n; i++) { const t = i / sr, h = Math.round(58 * s) / s; d[i] += (Math.sin(TAU * h * t) * 0.10 + Math.sin(TAU * 2 * h * t + 0.6) * 0.07 + Math.sin(TAU * 3 * h * t) * 0.03) * (0.85 + 0.15 * Math.sin(TAU * 4 * i / n)) + A(r() * 2 - 1).b * 0.05; } for (let k = 0; k < 4; k++) { nota(d, sr, k * s / 4, 92, 0.22, 0.22, 0.4); nota(d, sr, k * s / 4 + 0.09, 700, 0.05, 0.035, 0.2); } },
  /** Cuarto grande y cerrado: aire acondicionado bajito. */
  sala(d, sr, r) { const A = filtro(sr, 180, 0.7), B = filtro(sr, 900, 0.7), n = d.length; for (let i = 0; i < n; i++) { const x = r() * 2 - 1; d[i] += A(x).b * 0.30 + B(x).b * 0.035; } },
  /** Trueno lejano: rueda y se apaga (no se repite). */
  trueno(d, sr, r) { const A = filtro(sr, 95, 0.9), B = filtro(sr, 260, 0.8), n = d.length; let e = 0, m = 0; for (let i = 0; i < n; i++) { if (i % ((sr * 0.11) | 0) === 0) m = 0.4 + 0.6 * r(); e += (m - e) * 0.0009; const t = i / sr, k = Math.min(1, t / 0.25) * Math.exp(-t * 1.15) * Math.min(1, (n - i) / (sr * 0.4)), x = r() * 2 - 1; d[i] += (A(x).b * 1.5 + B(x).b * 0.35) * e * k; } },
};
const DURA = { lluvia: 5.2, grillos: 9, viento: 11, gente: 8, maquinas: 6, sala: 5, trueno: 4.6 };
const RMS = { lluvia: 0.1, grillos: 0.05, viento: 0.1, gente: 0.1, maquinas: 0.1, sala: 0.1, trueno: 0.12 }; // todos salen parejos: el volumen se decide en AMBIENTE
export const TIPOS = Object.keys(HAZ);

/** Dos canales de la cama `k`, ya cerrados en círculo y con sonoridad pareja. */
export function teje(k, sr, semilla = 7) {
  const cierra = k !== 'trueno', cruz = cierra ? Math.round(sr * 0.35) : 0, n = Math.round(sr * DURA[k]), out = [];
  for (let c = 0; c < 2; c++) {
    const w = new Float32Array(n + cruz); HAZ[k](w, sr, azar(semilla * 977 + c * 131)); const d = new Float32Array(n);
    for (let i = 0; i < n; i++) d[i] = i < cruz ? w[i] * Math.sqrt(i / cruz) + w[n + i] * Math.sqrt(1 - i / cruz) : w[i];
    out.push(d);
  }
  let e = 0, pico = 0; for (const d of out) for (let i = 0; i < n; i++) e += d[i] * d[i]; const g = RMS[k] / Math.sqrt(e / (2 * n) || 1);
  for (const d of out) for (let i = 0; i < n; i++) { d[i] *= g; pico = Math.max(pico, Math.abs(d[i])); }
  if (pico > 0.95) for (const d of out) for (let i = 0; i < n; i++) d[i] *= 0.95 / pico;
  return out;
}

/** Qué se oye de fondo en cada cancha (y encima, según la hora o el clima). Volumen de 0 a 1. */
const FONDO = { popup: { gente: 0.15 }, callejon: { sala: 0.10 }, azotea: { viento: 0.16 }, museo: { sala: 0.14 }, estudio: { sala: 0.10 }, panteon: { viento: 0.12, grillos: 0.10 }, cafe: { gente: 0.13 }, rodeo: { gente: 0.16, viento: 0.06 }, fabrica: { maquinas: 0.13 } };
const TOQUE = {
  callejon: { noche: { grillos: 0.09 } }, azotea: { noche: { grillos: 0.11, viento: 0.10 } }, popup: { inauguracion: { gente: 0.17 }, dia: { gente: 0.16 } },
  museo: { gala: { gente: 0.16 }, domingo: { gente: 0.10 } }, cafe: { lluvia: { lluvia: 0.09 }, velada: { gente: 0.15 } }, rodeo: { feria: { gente: 0.17, grillos: 0.05 } }, panteon: { llovizna: { grillos: 0 } },
};
export function camaDe(arena, amb) { const o = { ...FONDO[arena], ...TOQUE[arena]?.[amb?.id] }; if (amb?.lluvia) o.lluvia = 0.18 * amb.lluvia; for (const k in o) if (!o[k]) delete o[k]; return o; }
