// ─────────────────────────────────────────────────────────────
// ARENAS: datos + geometría (choques, visibilidad, vacíos, puntos libres).
// Las 4 primeras conservan las medidas de spec v0.3 §B. La vista lee estos mismos datos.
//
// obstacles: {x,z,w,d,h,kind} rectángulo centrado; si trae `r` es un CÍRCULO de ese radio (w=d=2r).
//            h ≥ 1 detiene gorras; h < 1 solo detiene muñecos (las gorras pasan por encima).
// voids:     {x,z,w,d,kind} huecos por donde te caes.
// corner:    radio de las esquinas redondeadas (0 = esquinas rectas).
// spawns:    8 puntos [x,z]; el 0 y el 1 son esquinas opuestas (La Reta).
// gold:      puntos donde aparece la Gorra Dorada.
// hazards:   datos fijos del peligro propio (lo que se mueve va en state.hazards).
// ─────────────────────────────────────────────────────────────
import { clamp, dist2, segRect } from './mate.js';
import { TUNING } from './datos.js';

const caja = (x, z, w, d, h, kind) => ({ x, z, w, d, h, kind });
const bola = (x, z, r, h, kind) => ({ x, z, w: r * 2, d: r * 2, h, kind, r });
const hoyo = (x, z, w, d, kind) => ({ x, z, w, d, kind });

export const ARENAS = {
  callejon: {
    id: 'callejon', w: 26, d: 16, corner: 0,
    obstacles: [
      caja(-6.5, -3.2, 2.6, 1.3, 1.4, 'dumpster'), caja(6.5, 3.2, 2.6, 1.3, 1.4, 'dumpster'),
      caja(0, 0, 1.2, 1.2, 1.2, 'crate'),
      caja(-2.4, 4.6, 1, 1, 0.7, 'crate-low'), caja(2.4, -4.6, 1, 1, 0.7, 'crate-low'),
      caja(-10.2, 3.8, 1, 2.4, 1.3, 'crate-stack'), caja(10.2, -3.8, 1, 2.4, 1.3, 'crate-stack'),
    ],
    voids: [
      hoyo(-5.6, 4.9, 1.4, 1.4, 'coladera'), hoyo(5.6, -4.9, 1.4, 1.4, 'coladera'),
      hoyo(0, 3, 3.4, 0.9, 'zanja'), hoyo(0, -3, 3.4, 0.9, 'zanja'),
    ],
    spawns: [[-11, -6.3], [11, 6.3], [11, -6.3], [-11, 6.3], [-3.5, 0], [3.5, 0], [-3.4, -6.4], [3.4, 6.4]],
    gold: [[-2.4, 0], [2.4, 0]],
    hazards: {},
  },
  museo: {
    id: 'museo', w: 26, d: 16, corner: 0,
    obstacles: [
      caja(-5.5, -2.8, 1.4, 1.4, 1.5, 'pedestal'), caja(5.5, 2.8, 1.4, 1.4, 1.5, 'pedestal'),
      caja(-5.5, 2.8, 1.4, 1.4, 1.5, 'pedestal'), caja(5.5, -2.8, 1.4, 1.4, 1.5, 'pedestal'),
      caja(0, 0, 3.2, 0.7, 0.55, 'bench'),
    ],
    voids: [hoyo(-9.2, 0, 1.8, 3.2, 'foso'), hoyo(9.2, 0, 1.8, 3.2, 'foso')],
    spawns: [[-11, -6.3], [11, 6.3], [11, -6.3], [-11, 6.3], [0, -6.6], [0, 6.6], [-3.6, 0], [3.6, 0]],
    gold: [[0, -1.8], [0, 1.8]],
    hazards: { laser: { period: 9, warn: 1.4, active: 1.6, first: 5, half: 0.15 } },
  },
  azotea: {
    id: 'azotea', w: 26, d: 16, corner: 0,
    obstacles: [
      caja(-6.5, 0, 1.6, 1.6, 1.8, 'tinaco'), caja(6.5, 0, 1.6, 1.6, 1.8, 'tinaco'),
      caja(-6.5, -4.4, 2.6, 0.5, 0.6, 'planter'), caja(6.5, 4.4, 2.6, 0.5, 0.6, 'planter'),
      caja(-10.8, -5.6, 1.1, 1.1, 1, 'gas'), caja(10.8, 5.6, 1.1, 1.1, 1, 'gas'),
    ],
    voids: [hoyo(0, -4.75, 1.8, 6.5, 'hueco'), hoyo(0, 4.75, 1.8, 6.5, 'hueco')],
    spawns: [[-10, 0], [10, 0], [-4, -6.2], [4, 6.2], [-4, 6.2], [4, -6.2], [-10.6, 5.8], [10.6, -5.8]],
    gold: [[0, 0]],
    hazards: {},
  },
  popup: {
    id: 'popup', w: 24, d: 15, corner: 0,
    obstacles: [
      caja(-5, -3.2, 2.6, 0.6, 1.4, 'rack'), caja(5, 3.2, 2.6, 0.6, 1.4, 'rack'),
      caja(-5, 3.2, 2.6, 0.6, 1.4, 'rack'), caja(5, -3.2, 2.6, 0.6, 1.4, 'rack'),
      caja(0, 0, 2.2, 1.2, 0.9, 'table'),
    ],
    voids: [hoyo(-9.6, 4.6, 1.6, 2.2, 'escalera'), hoyo(9.6, -4.6, 1.6, 2.2, 'escalera')],
    spawns: [[-9.5, -5.5], [9.5, 5.5], [6.5, -5.5], [-6.5, 5.5], [0, -5.8], [0, 5.8], [-10, 0], [10, 0]],
    gold: [[0, -1.9], [0, 1.9]],
    hazards: { drop: { first: 8, every: 20, warn: 1.5, radius: 1.1 } },
  },

  // Estudio Inkspiral: mandala que gira alrededor de una aguja gigante; tinteros abiertos arriba y abajo.
  // Los biombos dan tiros de banda cortos y las camillas (bajas) dejan pasar gorras de lado a lado.
  estudio: {
    id: 'estudio', w: 26, d: 16, corner: 0,
    obstacles: [
      bola(0, 0, 0.65, 2.2, 'aguja'),
      caja(-6.3, -4.4, 0.6, 2.6, 1.6, 'biombo'), caja(6.3, 4.4, 0.6, 2.6, 1.6, 'biombo'),
      caja(-6.9, 4.6, 2.6, 0.8, 1.4, 'mueble'), caja(6.9, -4.6, 2.6, 0.8, 1.4, 'mueble'),
      caja(-9.4, 0, 1.2, 2.6, 0.7, 'camilla'), caja(9.4, 0, 1.2, 2.6, 0.7, 'camilla'),
    ],
    voids: [hoyo(0, -6, 2.4, 1.2, 'tintero'), hoyo(0, 6, 2.4, 1.2, 'tintero')],
    spawns: [[-11, -6.3], [11, 6.3], [11, -6.3], [-11, 6.3], [-11.5, 0], [11.5, 0], [-3.8, -6.4], [3.8, 6.4]],
    gold: [[0, -2.4], [0, 2.4]],
    hazards: { mandala: { x: 0, z: 0, r: 4.2, w: 0.7, every: 8, warn: 1.2 } },
  },

  // Panteón Spooky: 2 pares de criptas-portal (oeste↔este, norte↔sur), dos fosas y lápidas chaparras de cobertura.
  panteon: {
    id: 'panteon', w: 26, d: 16, corner: 0,
    obstacles: [
      caja(-12.3, 0, 1.4, 2.2, 2.2, 'cripta'), caja(12.3, 0, 1.4, 2.2, 2.2, 'cripta'),
      caja(-6, -7.3, 2.2, 1.4, 2.2, 'cripta'), caja(6, 7.3, 2.2, 1.4, 2.2, 'cripta'),
      caja(-3.2, -2.6, 1.3, 0.5, 1.05, 'lapida'), caja(3.2, 2.6, 1.3, 0.5, 1.05, 'lapida'),
      caja(-8.8, -3.4, 1.3, 0.5, 1.05, 'lapida'), caja(8.8, 3.4, 1.3, 0.5, 1.05, 'lapida'),
      caja(-2.6, 5.2, 1.3, 0.5, 1.05, 'lapida'), caja(2.6, -5.2, 1.3, 0.5, 1.05, 'lapida'),
      bola(-8.4, 5.3, 0.7, 1.8, 'arbol'), bola(8.4, -5.3, 0.7, 1.8, 'arbol'),
    ],
    voids: [hoyo(-5, 2.1, 1.5, 2.4, 'fosa'), hoyo(5, -2.1, 1.5, 2.4, 'fosa')],
    spawns: [[-11, -6.3], [11, 6.3], [11, -6.3], [-11, 6.3], [0, -6.8], [0, 6.8], [-9.6, 1.8], [9.6, -1.8]],
    gold: [[0, 0]],
    // x,z = centro de la boca (en la cara de la cripta); nx,nz = hacia dónde sales; to = índice del par
    hazards: {
      portals: [
        { x: -11.6, z: 0, nx: 1, nz: 0, to: 1 }, { x: 11.6, z: 0, nx: -1, nz: 0, to: 0 },
        { x: -6, z: -6.6, nx: 0, nz: 1, to: 3 }, { x: 6, z: 6.6, nx: 0, nz: -1, to: 2 },
      ],
      portal: { half: 0.75, cooldown: 1 },
    },
  },

  // Café La Cafeína: tazas gigantes redondas (rebotes en ángulo), barras arriba y abajo, dos fregaderos abiertos.
  cafe: {
    id: 'cafe', w: 26, d: 16, corner: 0,
    obstacles: [
      bola(-4.8, -2.8, 1.1, 1.5, 'taza'), bola(4.8, 2.8, 1.1, 1.5, 'taza'),
      bola(-4.2, 4.2, 0.75, 1.2, 'tarro'), bola(4.2, -4.2, 0.75, 1.2, 'tarro'),
      caja(0, -5.7, 3.2, 0.8, 1.3, 'barra'), caja(0, 5.7, 3.2, 0.8, 1.3, 'barra'),
      caja(-9.6, -3.8, 1.2, 1.2, 0.7, 'azucarera'), caja(9.6, 3.8, 1.2, 1.2, 0.7, 'azucarera'),
    ],
    voids: [hoyo(-9.4, 1.6, 1.7, 2.4, 'fregadero'), hoyo(9.4, -1.6, 1.7, 2.4, 'fregadero')],
    spawns: [[-11, -6.3], [11, 6.3], [11, -6.3], [-11, 6.3], [0, -3.2], [0, 3.2], [-6.6, 6.5], [6.6, -6.5]],
    gold: [[0, 0]],
    hazards: { coffee: { first: 4, every: 9, warn: 1.2, life: 6, r: 1.9, n: 3 } },
  },

  // Rodeo de la Cabra: esquinas redondas (r 5) y 5 carriles por donde cruza la cabra mecánica.
  // Barriles y pacas quedan SIEMPRE entre carriles: son cobertura y nunca estorban la embestida.
  rodeo: {
    id: 'rodeo', w: 26, d: 16, corner: 5,
    obstacles: [
      bola(-3.1, -2.4, 0.7, 1.2, 'barril'), bola(3.1, 2.4, 0.7, 1.2, 'barril'),
      caja(3.2, -2.4, 2, 1, 1.1, 'paca'), caja(-3.2, 2.4, 2, 1, 1.1, 'paca'),
      bola(-9.6, -2.3, 0.7, 1.2, 'barril'), bola(9.6, 2.3, 0.7, 1.2, 'barril'),
      caja(-9.4, 2.4, 1, 1.6, 1.1, 'paca'), caja(9.4, -2.4, 1, 1.6, 1.1, 'paca'),
      bola(0, -6.9, 0.6, 1.2, 'barril'), bola(0, 6.9, 0.6, 1.2, 'barril'),
    ],
    voids: [],
    spawns: [[-10.4, -4.9], [10.4, 4.9], [10.4, -4.9], [-10.4, 4.9], [-11.7, 0], [11.7, 0], [-3, -6.6], [3, 6.6]],
    gold: [[0, 0]],
    hazards: {
      goat: {
        first: 7, every: 11, warn: 1.4, speed: 17, half: 0.85,
        // ax: 'x' cruza de izquierda a derecha en z = at; 'z' cruza de arriba a abajo en x = at
        lanes: [{ ax: 'x', at: -4.75 }, { ax: 'x', at: 0 }, { ax: 'x', at: 4.75 }, { ax: 'z', at: -6.4 }, { ax: 'z', at: 6.4 }],
      },
    },
  },

  // Fábrica GENERIK: dos bandas en sentidos contrarios que terminan en trituradoras y 4 prensas al centro.
  fabrica: {
    id: 'fabrica', w: 26, d: 16, corner: 0,
    obstacles: [
      caja(-8.2, -1.7, 1.6, 1.6, 1.4, 'tarima'), caja(8.2, 1.7, 1.6, 1.6, 1.4, 'tarima'),
      bola(-2.7, 2.4, 0.5, 2.2, 'tubo'), bola(2.7, -2.4, 0.5, 2.2, 'tubo'),
      caja(-7.4, 2.2, 1.3, 1, 0.7, 'tablero'), caja(7.4, -2.2, 1.3, 1, 0.7, 'tablero'),
    ],
    voids: [hoyo(8.6, -5.2, 2, 1.9, 'trituradora'), hoyo(-8.6, 5.2, 2, 1.9, 'trituradora')],
    spawns: [[-11.6, -6.3], [11.6, 6.3], [11.3, -6.6], [-11.3, 6.6], [-11.4, 0], [11.4, 0], [-5.2, -2.9], [5.2, 2.9]],
    gold: [[0, 0]],
    hazards: {
      belts: [{ x: -1.45, z: -5.2, w: 18.1, d: 1.9, vx: 2, vz: 0 }, { x: 1.45, z: 5.2, w: 18.1, d: 1.9, vx: -2, vz: 0 }],
      presses: [{ x: -4.2, z: 0, w: 2.2, d: 2.2 }, { x: 4.2, z: 0, w: 2.2, d: 2.2 }, { x: 0, z: -2.6, w: 2.2, d: 2.2 }, { x: 0, z: 2.6, w: 2.2, d: 2.2 }],
      press: { first: 5, every: 5, warn: 1, down: 0.45, n: 2 },
    },
  },
};

export const ARENA_IDS = Object.keys(ARENAS);

// ── Campos fijos por arena (se calculan una sola vez) ─────────
const NAV = 0.5;   // celda de navegación
const cacheCampos = new Map();

function sdObst(o, x, z) {
  if (o.r) return Math.sqrt(dist2(x, z, o.x, o.z)) - o.r;
  const dx = Math.max(Math.abs(x - o.x) - o.w / 2, 0), dz = Math.max(Math.abs(z - o.z) - o.d / 2, 0);
  if (dx === 0 && dz === 0) return -Math.min(o.w / 2 - Math.abs(x - o.x), o.d / 2 - Math.abs(z - o.z));
  return Math.sqrt(dx * dx + dz * dz);
}

/** Distancia a la pared del cuarto (positiva adentro). Respeta esquinas redondas. */
function sdMuro(def, x, z) {
  const hw = def.w / 2, hd = def.d / 2, K = def.cancha, R = K ? K.R : def.corner, hx = K ? K.xr : hw; // Cascarita: esquinas de llantas a ras de la portería
  const ax = Math.abs(x), az = Math.abs(z);
  if (R > 0 && ax > hx - R && az > hd - R) return R - Math.sqrt((ax - hx + R) ** 2 + (az - hd + R) ** 2);
  return Math.min(hw - ax, hd - az);
}

/**
 * libre[k]: metros hasta lo más cercano que estorba (muro u obstáculo) en el centro de la celda;
 * hueco[k]: metros hasta la orilla del vacío más cercano (≤0 adentro; 99 si no hay).
 */
export function camposDe(def) {
  let c = cacheCampos.get(def.id);
  if (c && c.def === def) return c;
  const nx = Math.round(def.w / NAV), nz = Math.round(def.d / NAV);
  const libre = new Float32Array(nx * nz), hueco = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = -def.w / 2 + (i + 0.5) * NAV, z = -def.d / 2 + (j + 0.5) * NAV;
    let l = sdMuro(def, x, z);
    for (const o of def.obstacles) l = Math.min(l, sdObst(o, x, z));
    let h = 99;
    for (const v of def.voids) h = Math.min(h, sdObst(v, x, z));
    libre[j * nx + i] = l; hueco[j * nx + i] = h;
  }
  c = { def, nx, nz, cell: NAV, libre, hueco };
  cacheCampos.set(def.id, c);
  return c;
}

// ── Geometría en juego ────────────────────────────────────────
export class Escenario {
  constructor(def) {
    this.def = def;
    this.hw = def.w / 2;      // media anchura jugable (la muerte súbita la encoge)
    this.hw0 = def.w / 2;
    this.hd = def.d / 2;
    this.R = def.cancha ? def.cancha.R : def.corner;
    this.xr = def.cancha ? def.cancha.xr : def.w / 2; // hasta dónde llegan las esquinas redondas
    this.tags = [];           // muros de tag vivos: {s, ux, uz, hl, ht}
    this.campos = camposDe(def);
    this.obs = def.obstacles.map((o) => ({
      x: o.x, z: o.z, x0: o.x - o.w / 2, x1: o.x + o.w / 2, z0: o.z - o.d / 2, z1: o.z + o.d / 2,
      r: o.r || 0, alto: o.h >= 1, fuera: false,
    }));
    this.voids = def.voids.map((o) => ({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, z0: o.z - o.d / 2, z1: o.z + o.d / 2, kind: o.kind }));
    // salida de las consultas de choque (para no crear objetos)
    this.nx = 0; this.nz = 0; this.px = 0; this.pz = 0; this.tag = null;
  }

  /** Muerte súbita: mueve los muros de los lados cortos. */
  setInset(inset) {
    this.hw = this.hw0 - inset;
    for (const o of this.obs) o.fuera = inset > 0 && (o.x0 >= this.hw - 0.02 || o.x1 <= -this.hw + 0.02);
  }

  _muros(o, r) {
    let hit = false;
    const hx = this.hw - r, hz = this.hd - r;
    if (o.x < -hx) { o.x = -hx; hit = true; } else if (o.x > hx) { o.x = hx; hit = true; }
    if (o.z < -hz) { o.z = -hz; hit = true; } else if (o.z > hz) { o.z = hz; hit = true; }
    const R = this.R;
    if (R > 0) {
      const cx = this.xr - R, cz = this.hd - R;
      const ax = Math.abs(o.x) - cx, az = Math.abs(o.z) - cz;
      if (ax > 0 && az > 0) {
        const d = Math.sqrt(ax * ax + az * az), lim = R - r;
        if (d > lim) {
          const k = lim / d;
          o.x = Math.sign(o.x) * (cx + ax * k);
          o.z = Math.sign(o.z) * (cz + az * k);
          hit = true;
        }
      }
    }
    return hit;
  }

  /** Saca un círculo (objeto con x,z) de muros, obstáculos y muros de tag. solid = los vacíos también empujan. */
  resolve(o, r, solid = false) {
    let any = this._muros(o, r);
    for (let pasada = 0; pasada < 3; pasada++) {
      let hit = false;
      // los muros de Grafiti primero: si no cabe entre uno y un obstáculo, manda el obstáculo
      for (let k = 0; k < this.tags.length; k++) if (this._sacarTag(o, r, this.tags[k])) hit = true;
      for (let k = 0; k < this.obs.length; k++) {
        const b = this.obs[k];
        if (b.fuera) continue;
        if (o.x < b.x0 - r || o.x > b.x1 + r || o.z < b.z0 - r || o.z > b.z1 + r) {
          if (this.hw === this.hw0) continue;
        }
        if (this._sacar(o, r, b)) hit = true;
      }
      if (solid) for (let k = 0; k < this.voids.length; k++) if (sacarRect(o, r, this.voids[k])) hit = true;
      if (!hit) break;
      any = true;
      if (!this._muros(o, r) && pasada > 0) break;
    }
    return any;
  }

  _sacar(o, r, b) {
    // Muerte súbita: si entre el muro y el obstáculo ya no cabe el muñeco, ese pasillo se cierra
    if (this.hw < this.hw0) {
      const der = this.hw - b.x1 < 2 * r + 0.05 && b.x1 > 0;
      const izq = this.hw + b.x0 < 2 * r + 0.05 && b.x0 < 0;
      if ((der && o.x > b.x) || (izq && o.x < b.x)) {
        const x0 = b.x0 - r, x1 = b.x1 + r, z0 = b.z0 - r, z1 = b.z1 + r;
        if (o.z <= z0 || o.z >= z1) return false;
        const aIn = der ? o.x - x0 : x1 - o.x, up = o.z - z0, dn = z1 - o.z;
        if (aIn <= 0) return false;
        if (aIn <= up && aIn <= dn) o.x = der ? x0 : x1;
        else if (up < dn) o.z = z0; else o.z = z1;
        return true;
      }
    }
    if (b.r) {
      const dx = o.x - b.x, dz = o.z - b.z, m = b.r + r, d2 = dx * dx + dz * dz;
      if (d2 >= m * m) return false;
      const d = Math.sqrt(d2);
      if (d > 1e-5) { o.x = b.x + dx / d * m; o.z = b.z + dz / d * m; } else o.x = b.x + (b.x > 0 ? -m : m);
      return true;
    }
    return sacarRect(o, r, b);
  }

  _sacarTag(o, r, w) {
    if (!this._vsTag(o.x, o.z, r, w)) return false;
    let dx = this.px - o.x, dz = this.pz - o.z;
    if (w.s.t > TUNING.power.tagLife - 0.15) { // recién salió encima de alguien: lo empuja con calma, no de un brinco
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > 0.07) { dx *= 0.07 / d; dz *= 0.07 / d; }
    }
    o.x += dx; o.z += dz;
    return true;
  }

  _vsTag(x, z, r, w) {
    const s = w.s, ux = w.ux, uz = w.uz;
    const dx = x - s.x, dz = z - s.z;
    const lx = dx * ux + dz * uz, ly = -dx * uz + dz * ux;
    const cx = clamp(lx, -w.hl, w.hl), cy = clamp(ly, -w.ht, w.ht);
    const ex = lx - cx, ey = ly - cy, d2 = ex * ex + ey * ey;
    if (d2 >= r * r) return false;
    let nx, ny, px, py;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2); nx = ex / d; ny = ey / d; px = cx + nx * r; py = cy + ny * r;
    } else if (w.ht - Math.abs(ly) <= w.hl - Math.abs(lx)) {
      nx = 0; ny = ly >= 0 ? 1 : -1; px = lx; py = ny * (w.ht + r);
    } else { ny = 0; nx = lx >= 0 ? 1 : -1; py = ly; px = nx * (w.hl + r); }
    this.nx = ux * nx - uz * ny; this.nz = uz * nx + ux * ny;
    this.px = s.x + ux * px - uz * py; this.pz = s.z + uz * px + ux * py;
    return true;
  }

  /**
   * ¿Una gorra (círculo) choca con muro u obstáculo alto? Deja la normal en nx,nz y el punto corregido en px,pz.
   * owner: los muros de tag de ese dueño la dejan pasar. fx,fz: de dónde venía.
   */
  capHit(x, z, r, owner, fx, fz) {
    this.tag = null;
    const hx = this.hw - r, hz = this.hd - r;
    if (x < -hx) return this._pared(1, 0, -hx, z);
    if (x > hx) return this._pared(-1, 0, hx, z);
    if (z < -hz) return this._pared(0, 1, x, -hz);
    if (z > hz) return this._pared(0, -1, x, hz);
    const R = this.R;
    if (R > 0) {
      const cx = this.xr - R, cz = this.hd - R;
      const ax = Math.abs(x) - cx, az = Math.abs(z) - cz;
      if (ax > 0 && az > 0) {
        const d = Math.sqrt(ax * ax + az * az), lim = R - r;
        if (d > lim) {
          const sx = Math.sign(x), sz = Math.sign(z), ux = ax / d, uz = az / d;
          return this._pared(-sx * ux, -sz * uz, sx * (cx + ux * lim), sz * (cz + uz * lim));
        }
      }
    }
    for (let k = 0; k < this.obs.length; k++) {
      const b = this.obs[k];
      if (!b.alto || b.fuera) continue;
      if (b.r) {
        const dx = x - b.x, dz = z - b.z, m = b.r + r, d2 = dx * dx + dz * dz;
        if (d2 >= m * m) continue;
        const d = Math.sqrt(d2) || 1;
        return this._pared(dx / d, dz / d, b.x + dx / d * m, b.z + dz / d * m);
      }
      if (x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue;
      const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1);
      const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); return this._pared(dx / d, dz / d, cx + dx / d * r, cz + dz / d * r); }
      // el centro quedó dentro: salir por la cara por la que llegó
      const iz = x - b.x0, de = b.x1 - x, ar = z - b.z0, ab = b.z1 - z, m = Math.min(iz, de, ar, ab);
      if (m === iz) return this._pared(-1, 0, b.x0 - r, z);
      if (m === de) return this._pared(1, 0, b.x1 + r, z);
      if (m === ar) return this._pared(0, -1, x, b.z0 - r);
      return this._pared(0, 1, x, b.z1 + r);
    }
    for (let k = 0; k < this.tags.length; k++) {
      const w = this.tags[k];
      if (w.s.owner === owner || !this._vsTag(x, z, r, w)) continue;
      // el muro es delgado: rebota del lado por el que llegó
      const lx = (x - w.s.x) * w.ux + (z - w.s.z) * w.uz;
      if (Math.abs(lx) <= w.hl) {
        const lado = -(fx - w.s.x) * w.uz + (fz - w.s.z) * w.ux >= 0 ? 1 : -1;
        this.nx = -w.uz * lado; this.nz = w.ux * lado;
        this.px = w.s.x + w.ux * lx + this.nx * (w.ht + r);
        this.pz = w.s.z + w.uz * lx + this.nz * (w.ht + r);
      }
      this.tag = w;
      return true;
    }
    return false;
  }

  _pared(nx, nz, px, pz) { this.nx = nx; this.nz = nz; this.px = px; this.pz = pz; return true; }

  /** ¿Se ven? (obstáculos altos y muros de tag tapan) */
  los(ax, az, bx, bz, pad = 0.25) {
    for (let k = 0; k < this.obs.length; k++) {
      const b = this.obs[k];
      if (!b.alto || b.fuera) continue;
      if (b.r) { if (segCirc(ax, az, bx, bz, b.x, b.z, b.r + pad)) return false; continue; }
      if (segRect(ax, az, bx, bz, b.x0 - pad, b.x1 + pad, b.z0 - pad, b.z1 + pad)) return false;
    }
    for (let k = 0; k < this.tags.length; k++) {
      const w = this.tags[k], s = w.s;
      const lax = (ax - s.x) * w.ux + (az - s.z) * w.uz, laz = -(ax - s.x) * w.uz + (az - s.z) * w.ux;
      const lbx = (bx - s.x) * w.ux + (bz - s.z) * w.uz, lbz = -(bx - s.x) * w.uz + (bz - s.z) * w.ux;
      if (segRect(lax, laz, lbx, lbz, -w.hl - 0.1, w.hl + 0.1, -w.ht - 0.1, w.ht + 0.1)) return false;
    }
    return true;
  }

  /** Índice del vacío que contiene el punto (reducido "inset" por lado) o −1. */
  enVacio(x, z, inset = 0) {
    for (let k = 0; k < this.voids.length; k++) {
      const v = this.voids[k];
      if (x > v.x0 + inset && x < v.x1 - inset && z > v.z0 + inset && z < v.z1 - inset) return k;
    }
    return -1;
  }

  distVacio(x, z) {
    let best = 1e9;
    for (let k = 0; k < this.voids.length; k++) {
      const v = this.voids[k];
      const dx = x < v.x0 ? v.x0 - x : x > v.x1 ? x - v.x1 : 0, dz = z < v.z0 ? v.z0 - z : z > v.z1 ? z - v.z1 : 0;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) best = d2;
    }
    return best === 1e9 ? 99 : Math.sqrt(best);
  }

  /** ¿El tramo pasa sobre un vacío agrandado "pad"? */
  cruzaVacio(ax, az, bx, bz, pad = 0) {
    for (let k = 0; k < this.voids.length; k++) {
      const v = this.voids[k];
      if (segRect(ax, az, bx, bz, v.x0 - pad, v.x1 + pad, v.z0 - pad, v.z1 + pad)) return true;
    }
    return false;
  }

  /** ¿Cabe un círculo sin tocar nada? (los vacíos cuentan, agrandados "margen") */
  libre(x, z, r, margen = 0) {
    if (Math.abs(x) > this.hw - r || Math.abs(z) > this.hd - r) return false;
    if (this.R > 0) {
      const ax = Math.abs(x) - (this.hw0 - this.R), az = Math.abs(z) - (this.hd - this.R);
      if (ax > 0 && az > 0 && ax * ax + az * az > (this.R - r) * (this.R - r)) return false;
    }
    for (let k = 0; k < this.obs.length; k++) {
      const b = this.obs[k];
      if (b.fuera) continue;
      if (b.r) { if (dist2(x, z, b.x, b.z) < (b.r + r) * (b.r + r)) return false; continue; }
      const dx = x - clamp(x, b.x0, b.x1), dz = z - clamp(z, b.z0, b.z1);
      if (dx * dx + dz * dz < r * r) return false;
    }
    for (let k = 0; k < this.voids.length; k++) {
      const v = this.voids[k], m = r + margen;
      const dx = x - clamp(x, v.x0, v.x1), dz = z - clamp(z, v.z0, v.z1);
      if (dx * dx + dz * dz < m * m) return false;
    }
    for (let k = 0; k < this.tags.length; k++) if (this._vsTag(x, z, r, this.tags[k])) return false;
    return true;
  }

  /** Punto libre al azar, lejos de vacíos. "ok(x,z)" es un filtro opcional. */
  puntoLibre(rng, r, margen, ok = null) {
    const w = Math.max(1, this.hw * 2 - 3), d = this.def.d - 3;
    let rx = 0, rz = 0, hay = false;
    for (let i = 0; i < 60; i++) {
      const x = (rng.next() - 0.5) * w, z = (rng.next() - 0.5) * d;
      if (!this.libre(x, z, r, margen - r)) continue;
      if (!ok || ok(x, z)) return [x, z];
      if (!hay) { rx = x; rz = z; hay = true; }
    }
    if (hay) return [rx, rz];
    for (let rr = r; rr > 0.2; rr -= 0.3) for (let z = 0; z <= this.hd - 1; z += 0.5) for (let x = 0; x <= this.hw - 1; x += 0.5) {
      for (let q = 0; q < 4; q++) {
        const px = q & 1 ? -x : x, pz = q & 2 ? -z : z;
        if (this.libre(px, pz, rr, 0.2)) return [px, pz];
      }
    }
    return [0, 2];
  }

  // ── campos precalculados (para bots y enemigos) ──
  _celda(x, z) {
    const c = this.campos;
    const i = clamp(Math.floor((x + this.hw0) / c.cell), 0, c.nx - 1), j = clamp(Math.floor((z + this.hd) / c.cell), 0, c.nz - 1);
    return j * c.nx + i;
  }

  /** Metros libres de muro/obstáculo alrededor del punto (aprox. por celda). */
  holgura(x, z) {
    const h = this.campos.libre[this._celda(x, z)];
    return this.hw < this.hw0 ? Math.min(h, this.hw - Math.abs(x)) : h;
  }

  /** Metros a la orilla del vacío más cercano (aprox. por celda; negativo adentro). */
  orilla(x, z) { return this.campos.hueco[this._celda(x, z)]; }
}

function sacarRect(o, r, b) {
  const cx = clamp(o.x, b.x0, b.x1), cz = clamp(o.z, b.z0, b.z1);
  const dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    o.x = cx + dx / d * r; o.z = cz + dz / d * r;
    return true;
  }
  const iz = o.x - b.x0, de = b.x1 - o.x, ar = o.z - b.z0, ab = b.z1 - o.z, m = Math.min(iz, de, ar, ab);
  if (m === iz) o.x = b.x0 - r; else if (m === de) o.x = b.x1 + r; else if (m === ar) o.z = b.z0 - r; else o.z = b.z1 + r;
  return true;
}

function segCirc(ax, az, bx, bz, cx, cz, r) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 1e-9 ? ((cx - ax) * dx + (cz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return dist2(ax + dx * t, az + dz * t, cx, cz) < r * r;
}
