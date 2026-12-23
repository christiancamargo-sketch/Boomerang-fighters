// ─────────────────────────────────────────────────────────────
// CÓDIGO QR PROPIO: modo de bytes, versiones 1 a 10, corrección M.
// Alcanza para direcciones de hasta 213 bytes. Sin dependencias.
//
//   qrMatriz(texto)            → { n, m: [[0|1]…], version }
//   qrSVG(texto, opciones)     → texto SVG (nítido a cualquier tamaño)
//   qrCanvas(texto, canvas, o) → lo dibuja en un <canvas>
//   qrTexto(texto)             → renglones para la consola
// ─────────────────────────────────────────────────────────────

// Por versión (corrección M): [bytes de corrección por bloque, [bloques, datos por bloque]…]
const BLOQUES = [null,
  [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]],
  [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]],
];
const ALINEA = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

// Campo de Galois GF(256), polinomio 0x11d
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function generador(n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const s = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) { s[j] ^= g[j]; s[j + 1] ^= mul(g[j], EXP[i]); }
    g = s;
  }
  return g;
}
function correccion(datos, n) {
  const g = generador(n), r = new Uint8Array(n);
  for (const d of datos) {
    const f = d ^ r[0];
    r.copyWithin(0, 1); r[n - 1] = 0;
    for (let i = 0; i < n; i++) r[i] ^= mul(g[i + 1], f);
  }
  return r;
}

const capacidad = (v) => BLOQUES[v].slice(1).reduce((s, [b, d]) => s + b * d, 0);

function codigos(bytes, v) {
  const total = capacidad(v);
  const bits = [];
  const pon = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); };
  pon(4, 4); pon(bytes.length, v < 10 ? 8 : 16);
  for (const b of bytes) pon(b, 8);
  pon(0, Math.min(4, total * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const datos = [];
  for (let i = 0; i < bits.length; i += 8) datos.push(bits.slice(i, i + 8).reduce((s, b) => (s << 1) | b, 0));
  for (let i = 0; datos.length < total; i++) datos.push(i % 2 ? 0x11 : 0xec);
  const [nEc, ...grupos] = BLOQUES[v];
  const bd = [], be = [];
  let p = 0;
  for (const [cuantos, d] of grupos) for (let k = 0; k < cuantos; k++) {
    const t = datos.slice(p, p + d); p += d;
    bd.push(t); be.push(correccion(t, nEc));
  }
  const out = [];
  const mayor = Math.max(...bd.map((b) => b.length));
  for (let i = 0; i < mayor; i++) for (const b of bd) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < nEc; i++) for (const b of be) out.push(b[i]);
  return out;
}

const MASCARAS = [
  (f, c) => (f + c) % 2 === 0, (f) => f % 2 === 0, (f, c) => c % 3 === 0, (f, c) => (f + c) % 3 === 0,
  (f, c) => (Math.floor(f / 2) + Math.floor(c / 3)) % 2 === 0, (f, c) => ((f * c) % 2) + ((f * c) % 3) === 0,
  (f, c) => (((f * c) % 2) + ((f * c) % 3)) % 2 === 0, (f, c) => (((f + c) % 2) + ((f * c) % 3)) % 2 === 0,
];

function bch(dato, gen, gradoGen, corr) {
  let x = dato << corr;
  for (let i = 31 - Math.clz32(x); i >= gradoGen; i = 31 - Math.clz32(x)) x ^= gen << (i - gradoGen);
  return (dato << corr) | x;
}

/** Qué tan mal se ve una máscara (reglas del estándar): menos es mejor. */
function castigo(m) {
  const n = m.length;
  let p = 0, negros = 0;
  const linea = (get) => {
    for (let a = 0; a < n; a++) {
      let igual = 1, bits = 0;
      for (let b = 0; b < n; b++) {
        const x = get(a, b);
        if (b && x === get(a, b - 1)) { igual++; if (igual === 5) p += 3; else if (igual > 5) p++; } else igual = 1;
        bits = ((bits << 1) | x) & 0x7ff;
        if (b >= 10 && (bits === 0x5d0 || bits === 0x05d)) p += 40;
      }
    }
  };
  linea((a, b) => m[a][b]); linea((a, b) => m[b][a]);
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) {
    negros += m[f][c];
    if (f && c && m[f][c] === m[f - 1][c] && m[f][c] === m[f][c - 1] && m[f][c] === m[f - 1][c - 1]) p += 3;
  }
  return p + Math.floor(Math.abs((negros * 20) / (n * n) - 10)) * 10;
}

export function qrMatriz(texto) {
  const bytes = new TextEncoder().encode(String(texto));
  let v = 1;
  while (v <= 10 && bytes.length + (v < 10 ? 2 : 3) > capacidad(v)) v++;
  // cabecera: 4 bits de modo + 8 o 16 de largo → 12 o 20 bits
  if (v > 10) throw new Error('El texto es demasiado largo para el QR');
  const n = 17 + v * 4;
  const m = Array.from({ length: n }, () => new Uint8Array(n));
  const fijo = Array.from({ length: n }, () => new Uint8Array(n));
  const pon = (f, c, x) => { if (f >= 0 && c >= 0 && f < n && c < n) { m[f][c] = x ? 1 : 0; fijo[f][c] = 1; } };
  for (const [f0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    for (let f = -1; f <= 7; f++) for (let c = -1; c <= 7; c++) {
      const d = Math.max(Math.abs(f - 3), Math.abs(c - 3));
      pon(f0 + f, c0 + c, d !== 2 && d !== 4);
    }
  }
  for (let i = 8; i < n - 8; i++) { pon(6, i, i % 2 === 0); pon(i, 6, i % 2 === 0); }
  const al = ALINEA[v];
  for (const f of al) for (const c of al) {
    if ((f === 6 && c === 6) || (f === 6 && c === n - 7) || (f === n - 7 && c === 6)) continue;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) pon(f + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  }
  if (v >= 7) {
    const x = bch(v, 0x1f25, 12, 12);
    for (let i = 0; i < 18; i++) { const b = (x >> i) & 1, a = n - 11 + (i % 3), k = Math.floor(i / 3); pon(a, k, b); pon(k, a, b); }
  }
  const formato = (mt, mascara) => {
    const x = bch((0 << 3) | mascara, 0x537, 10, 10) ^ 0x5412; // corrección M = 00
    const q = (f, c, i) => { mt[f][c] = (x >> i) & 1; fijo[f][c] = 1; };
    for (let i = 0; i <= 5; i++) q(i, 8, i);
    q(7, 8, 6); q(8, 8, 7); q(8, 7, 8);
    for (let i = 9; i < 15; i++) q(8, 14 - i, i);
    for (let i = 0; i < 8; i++) q(8, n - 1 - i, i);
    for (let i = 8; i < 15; i++) q(n - 15 + i, 8, i);
    mt[n - 8][8] = 1; fijo[n - 8][8] = 1;
  };
  formato(m, 0);
  const cod = codigos(bytes, v);
  let k = 0;
  for (let der = n - 1; der >= 1; der -= 2) {
    if (der === 6) der = 5;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const c = der - j, arriba = ((der + 1) & 2) === 0, f = arriba ? n - 1 - i : i;
      if (!fijo[f][c]) { m[f][c] = k < cod.length * 8 ? (cod[k >> 3] >> (7 - (k & 7))) & 1 : 0; k++; }
    }
  }
  let mejor = null, menos = Infinity;
  for (let q = 0; q < 8; q++) {
    const t = m.map((fila, f) => fila.map((x, c) => (fijo[f][c] ? x : x ^ (MASCARAS[q](f, c) ? 1 : 0))));
    formato(t, q);
    const p = castigo(t);
    if (p < menos) { menos = p; mejor = t; }
  }
  return { n, version: v, m: mejor.map((f) => Array.from(f)) };
}

/** ¿Es parte de uno de los tres ojos? */
const esOjo = (n, f, c) => (f < 7 && c < 7) || (f < 7 && c >= n - 7) || (f >= n - 7 && c < 7);

/**
 * SVG del QR. Opciones: { oscuro, claro, margen, redondo (0–0.5), ojos: color de los ojos }.
 * Con `redondo` los puntos llevan esquinas suaves; se sigue leyendo igual.
 */
export function qrSVG(texto, { oscuro = '#0b0b0d', claro = '#ffffff', margen = 4, redondo = 0.28, ojos = null, clase = '' } = {}) {
  const { n, m } = qrMatriz(texto);
  const t = n + margen * 2;
  const on = (f, c) => f >= 0 && c >= 0 && f < n && c < n && m[f][c] === 1 && !esOjo(n, f, c);
  const r = Math.max(0, Math.min(0.5, redondo));
  let d = '';
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) {
    if (!on(f, c)) continue;
    const x = c + margen, y = f + margen;
    const a = on(f - 1, c), b = on(f, c + 1), e = on(f + 1, c), i = on(f, c - 1);
    const q1 = a || i ? 0 : r, q2 = a || b ? 0 : r, q3 = e || b ? 0 : r, q4 = e || i ? 0 : r;
    d += `M${x + q1} ${y}H${x + 1 - q2}${q2 ? `a${r} ${r} 0 0 1 ${r} ${r}` : ''}V${y + 1 - q3}${q3 ? `a${r} ${r} 0 0 1 -${r} ${r}` : ''}H${x + q4}${q4 ? `a${r} ${r} 0 0 1 -${r} -${r}` : ''}V${y + q1}${q1 ? `a${r} ${r} 0 0 1 ${r} -${r}` : ''}z`;
  }
  const ro = r * 4;
  const caja = (x, y, l, rr) => `M${x + rr} ${y}h${l - 2 * rr}a${rr} ${rr} 0 0 1 ${rr} ${rr}v${l - 2 * rr}a${rr} ${rr} 0 0 1 -${rr} ${rr}h-${l - 2 * rr}a${rr} ${rr} 0 0 1 -${rr} -${rr}v-${l - 2 * rr}a${rr} ${rr} 0 0 1 ${rr} -${rr}z`;
  let o = '';
  for (const [f, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const x = c + margen, y = f + margen;
    o += caja(x, y, 7, ro * 1.5) + caja(x + 1, y + 1, 5, ro) + caja(x + 2, y + 2, 3, ro * 0.7);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}"${clase ? ` class="${clase}"` : ''} role="img" aria-label="Código QR para entrar a la sala"><rect width="${t}" height="${t}" fill="${claro}"/><path d="${d}" fill="${oscuro}"/><path d="${o}" fill="${ojos || oscuro}" fill-rule="evenodd"/></svg>`;
}

/** Dibuja el QR en un canvas con cuadros enteros (sin borrones). Regresa el canvas. */
export function qrCanvas(texto, canvas, { tam = 512, oscuro = '#0b0b0d', claro = '#ffffff', margen = 4 } = {}) {
  const { n, m } = qrMatriz(texto);
  const px = Math.max(1, Math.floor(tam / (n + margen * 2)));
  canvas.width = canvas.height = px * (n + margen * 2);
  const g = canvas.getContext('2d');
  g.fillStyle = claro; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = oscuro;
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) if (m[f][c]) g.fillRect((c + margen) * px, (f + margen) * px, px, px);
  return canvas;
}

/** Renglones para la consola: dos filas del QR por renglón de texto. */
export function qrTexto(texto, margen = 2) {
  const { n, m } = qrMatriz(texto);
  const on = (f, c) => (f >= 0 && c >= 0 && f < n && c < n ? m[f][c] : 0);
  const out = [];
  for (let f = -margen; f < n + margen; f += 2) {
    let s = '\x1b[38;5;231;48;5;16m';
    for (let c = -margen; c < n + margen; c++) {
      const a = !on(f, c), b = !on(f + 1, c) && f + 1 < n + margen;
      s += a && b ? '█' : a ? '▀' : b ? '▄' : ' ';
    }
    out.push(`${s}\x1b[0m`);
  }
  return out;
}
