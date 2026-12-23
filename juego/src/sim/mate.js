// ─────────────────────────────────────────────────────────────
// Matemática mínima de la simulación (plano del piso: x derecha, z hacia la cámara).
// Ángulos: a → (cos a, sin a) = (x, z). 0 = derecha, +π/2 = hacia la cámara.
// ─────────────────────────────────────────────────────────────
export const DT = 1 / 60;
export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const EPS = 1e-6;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const hyp = (x, z) => Math.sqrt(x * x + z * z);
export const dist = (ax, az, bx, bz) => Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));
export const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);

/** Diferencia de ángulo más corta de "a" a "b" (−π a π). */
export function angDelta(a, b) {
  let d = b - a;
  while (d > PI) d -= TAU;
  while (d < -PI) d += TAU;
  return d;
}

/** Deja el ángulo entre −π y π. */
export function angNorm(a) {
  while (a > PI) a -= TAU;
  while (a < -PI) a += TAU;
  return a;
}

/** Gira "a" hacia "b" como máximo "paso" radianes. */
export function angHacia(a, b, paso) {
  return angNorm(a + clamp(angDelta(a, b), -paso, paso));
}

/** Cuenta atrás limpia: nunca negativa y sin el tick de más del redondeo. */
export function baja(t, dt = DT) {
  t -= dt;
  return t > EPS ? t : 0;
}

/** Distancia² de un punto al segmento a→b. */
export function distSeg2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 1e-9 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return qx * qx + qz * qz;
}

/** ¿El segmento a→b toca el rectángulo [x0,x1]×[z0,z1]? */
export function segRect(ax, az, bx, bz, x0, x1, z0, z1) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  // eje x
  if (Math.abs(dx) < 1e-9) { if (ax < x0 || ax > x1) return false; } else {
    let a = (x0 - ax) / dx, b = (x1 - ax) / dx;
    if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  if (Math.abs(dz) < 1e-9) { if (az < z0 || az > z1) return false; } else {
    let a = (z0 - az) / dz, b = (z1 - az) / dz;
    if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  return true;
}
