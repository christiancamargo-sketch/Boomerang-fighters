// ─────────────────────────────────────────────────────────────
// LOS 25 NIVELES DE «LA TINTA MADRE»: solo números e ids (nombres y diálogos viven en
// juego/src/historia/). Cada nivel presenta UNA cosa nueva y luego la mezcla con lo de antes;
// nunca hay dos seguidos del mismo tipo.
//
//   waves: { at } = segundos (en escolta, avance 0–1); sin `at` sale al limpiar la anterior.
//   from:  'n'|'s'|'e'|'o'|'lados'|'azar' | [x,z]    meta:'prop' = va por lo que cuidas.
//   n es para 1 jugador: el motor multiplica por ×1 / ×1.35 / ×1.65 / ×1.9 con 1–4.
//   extra = segundo sello.
// ─────────────────────────────────────────────────────────────
const f = (type, n, from = 'azar', o = {}) => ({ type, n, from, ...o });
const blanco = (x, z, o = {}) => ({ type: 'blanco', x, z, ...o });

export const NIVELES = [
  // ── 0 · Pop-up Store ──
  { id: 'c0', cap: 0, arena: 'popup', type: 'tutorial', lives: 0, spawns: [[-1.8, 3.4], [1.8, 3.4], [-1.8, -3.4], [1.8, -3.4]], mods: { peligros: false } },

  // ── 1 · Grafiti: el callejón y la azotea ──
  { id: 'c1n1', cap: 1, arena: 'callejon', type: 'oleadas', lives: 3, nuevo: 'copia',
    waves: [{ foes: [f('copia', 2, 'e')] }, { foes: [f('copia', 3, 'lados')] }, { foes: [f('copia', 4)] }],
    extra: { type: 'regresos', value: 2 } },
  { id: 'c1n2', cap: 1, arena: 'azotea', type: 'blancos', lives: 3, time: 75, nuevo: 'banda',
    props: [
      blanco(-3.2, 0), blanco(3.2, 0), blanco(9.6, -3.2), blanco(-9.6, 3.2),
      blanco(4.6, 6.3, { mov: { dx: 1.8, dz: 0, per: 4.5 } }), blanco(-4.6, -6.3, { mov: { dx: 1.8, dz: 0, per: 4.5 } }),
      blanco(8.9, 0, { solo: 'banda' }), blanco(-8.9, 0, { solo: 'banda' }),
    ],
    extra: { type: 'combo', value: 1 } },
  { id: 'c1n3', cap: 1, arena: 'callejon', type: 'defensa', lives: 3, pos: [0, 0], hp: 8, nuevo: 'caja', spawns: [[-3.5, 0], [3.5, 0], [-3.4, -6.4], [3.4, 6.4]],
    waves: [
      { foes: [f('copia', 2, 'e')] }, { foes: [f('caja', 1, 'o', { meta: 'prop' })] },
      { foes: [f('caja', 1, 'e', { meta: 'prop' }), f('copia', 2, 'o')] }, { foes: [f('caja', 2, 'lados', { meta: 'prop' }), f('copia', 2)] },
    ],
    extra: { type: 'intacto', value: 5 } },
  { id: 'c1j', cap: 1, arena: 'callejon', type: 'jefe', boss: 'borrabardas', lives: 4, extra: { type: 'tiempo', value: 80 } },

  // ── 2 · Tatuaje: estudio Inkspiral ──
  { id: 'c2n1', cap: 2, arena: 'estudio', type: 'carrera', lives: 3, need: 18, time: 70, nuevo: 'mandala',
    waves: [{ at: 8, foes: [f('copia', 1)] }, { at: 20, foes: [f('copia', 2)] }],
    extra: { type: 'tiempo', value: 40 } },
  { id: 'c2n2', cap: 2, arena: 'estudio', type: 'oleadas', lives: 3, nuevo: 'rociador',
    waves: [{ foes: [f('rociador', 1, 'e')] }, { foes: [f('rociador', 2, 'lados'), f('copia', 1)] }, { foes: [f('caja', 2, 'lados'), f('rociador', 1)] }, { foes: [f('rociador', 2), f('copia', 3)] }],
    extra: { type: 'bandas', value: 2 } },
  { id: 'c2n3', cap: 2, arena: 'estudio', type: 'duelo', lives: 3, need: 4, nivel: 0, nuevo: 'clon', extra: { type: 'desvios', value: 1 } },
  { id: 'c2j', cap: 2, arena: 'estudio', type: 'jefe', boss: 'zumbona', lives: 3, extra: { type: 'tiempo', value: 75 } },

  // ── 3 · Sticker: panteón Spooky y museo ──
  { id: 'c3n1', cap: 3, arena: 'panteon', type: 'escolta', lives: 3, hp: 8, nuevo: 'portales', path: [[-10.2, 2], [-7.4, 2.6], [-6.9, 4.7], [-4.2, 6.4], [-0.6, 6.2], [0, 2], [0.2, -0.6], [3, 0], [7.4, 0.6], [10, -2.4], [10, -6]], spawns: [[-11.2, 4], [-9.6, 4.2], [-8.4, 0.2], [-11, -2.6]],
    waves: [{ at: 0.05, foes: [f('copia', 2, 'n')] }, { at: 0.3, foes: [f('caja', 1, 'e', { meta: 'prop' }), f('copia', 1, 's')] }, { at: 0.55, foes: [f('rociador', 1, 'n'), f('caja', 1, 'o', { meta: 'prop' })] }, { at: 0.8, foes: [f('copia', 3, 'e', { meta: 'prop' })] }],
    extra: { type: 'intacto', value: 5 } },
  { id: 'c3n2', cap: 3, arena: 'museo', type: 'blancos', lives: 3, time: 100, nuevo: 'laser',
    props: [
      blanco(0, -5.6), blanco(0, 5.6), blanco(11.6, 0, { mov: { dx: 0, dz: 4, per: 5 } }), blanco(-11.6, 0, { mov: { dx: 0, dz: -4, per: 5 } }),
      blanco(-7.4, 2.8, { solo: 'banda' }), blanco(7.4, -2.8, { solo: 'banda' }), blanco(2.4, -2.8, { mov: { dx: 1.6, dz: 0, per: 3.6 } }), blanco(-2.4, 2.8, { mov: { dx: 1.6, dz: 0, per: 3.6 } }),
    ],
    waves: [{ at: 14, foes: [f('copia', 1, 'n')] }, { at: 34, foes: [f('copia', 2, 'lados')] }],
    extra: { type: 'tiempo', value: 60 } },
  { id: 'c3n3', cap: 3, arena: 'panteon', type: 'oleadas', lives: 3, nuevo: 'escudo',
    waves: [{ foes: [f('escudo', 1, 'e')] }, { foes: [f('escudo', 1, 'o'), f('copia', 2, 'e')] }, { foes: [f('escudo', 2, 'lados')] }, { foes: [f('escudo', 1, 'n'), f('rociador', 2), f('copia', 2)] }],
    extra: { type: 'regresos', value: 4 } },
  { id: 'c3j', cap: 3, arena: 'panteon', type: 'jefe', boss: 'calaca', lives: 3, extra: { type: 'tiempo', value: 75 } },

  // ── 4 · Tinta derramada: Café La Cafeína ──
  { id: 'c4n1', cap: 4, arena: 'cafe', type: 'carrera', lives: 3, need: 22, time: 80, nuevo: 'cafe',
    waves: [{ at: 6, foes: [f('copia', 1)] }, { at: 18, foes: [f('caja', 1), f('copia', 1)] }, { at: 32, foes: [f('rociador', 2)] }],
    extra: { type: 'tiempo', value: 46 } },
  { id: 'c4n2', cap: 4, arena: 'cafe', type: 'defensa', lives: 3, pos: [0, 0], hp: 10, nuevo: 'dron', spawns: [[-2.6, 0], [2.6, 0], [0, -2.6], [0, 2.6]],
    waves: [
      { foes: [f('dron', 1, 'n')] }, { foes: [f('dron', 1, 's', { meta: 'prop' }), f('copia', 2, 'lados')] },
      { foes: [f('caja', 2, 'lados', { meta: 'prop' })] }, { foes: [f('dron', 2, 'lados'), f('rociador', 1, 'n')] }, { foes: [f('dron', 1, 'n', { meta: 'prop' }), f('caja', 1, 'e', { meta: 'prop' }), f('copia', 3)] },
    ],
    extra: { type: 'zaz', value: 4 } },
  { id: 'c4n3', cap: 4, arena: 'cafe', type: 'duelo', lives: 3, need: 5, nivel: 0.8, simul: 1, extra: { type: 'racha', value: 4 } },
  { id: 'c4j', cap: 4, arena: 'cafe', type: 'jefe', boss: 'espresso', lives: 3, extra: { type: 'tiempo', value: 90 } },

  // ── 5 · Bordado: el rodeo ──
  { id: 'c5n1', cap: 5, arena: 'rodeo', type: 'oleadas', lives: 3, nuevo: 'embestida',
    waves: [{ foes: [f('copia', 3, 'lados')] }, { foes: [f('caja', 3)] }, { foes: [f('escudo', 1, 'n'), f('dron', 1, 's'), f('copia', 2, 'lados')] }, { foes: [f('caja', 2, 'lados'), f('rociador', 2), f('copia', 2)] }],
    extra: { type: 'vacios', value: 1 } },
  { id: 'c5n2', cap: 5, arena: 'rodeo', type: 'escolta', lives: 3, hp: 8, vel: 1.25, path: [[-10.8, 0], [-6.4, 0], [-1, 0.2], [0.4, 4.6], [6.4, 4.7], [6.6, 0], [10.6, 0]], spawns: [[-11.4, -2], [-11.4, 2], [-7.6, 0], [-9, -4.6]],
    waves: [{ at: 0.05, foes: [f('copia', 2, 'e')] }, { at: 0.25, foes: [f('caja', 2, 'lados', { meta: 'prop' })] }, { at: 0.5, foes: [f('dron', 1, 'n', { meta: 'prop' }), f('copia', 2, 'e')] }, { at: 0.75, foes: [f('escudo', 1, 'e', { meta: 'prop' }), f('caja', 1, 'o', { meta: 'prop' })] }],
    extra: { type: 'intacto', value: 5 } },
  { id: 'c5n3', cap: 5, arena: 'rodeo', type: 'blancos', lives: 3, time: 95,
    props: [
      blanco(-6.4, -4.75, { mov: { dx: 2.4, dz: 0, per: 4 } }), blanco(6.4, 4.75, { mov: { dx: 2.4, dz: 0, per: 4 } }), blanco(0, -5.4), blanco(0, 5.4),
      blanco(10.9, 0, { mov: { dx: 0, dz: 2, per: 3 } }), blanco(-10.9, 0, { mov: { dx: 0, dz: 2, per: 3 } }),
      blanco(5.4, -2.4, { solo: 'banda' }), blanco(-5.4, 2.4, { solo: 'banda' }), blanco(0, 0, { mov: { dx: 0, dz: 3.4, per: 3.2 } }),
    ],
    waves: [{ at: 10, foes: [f('caja', 1)] }, { at: 28, foes: [f('copia', 2, 'lados')] }, { at: 48, foes: [f('dron', 1)] }],
    extra: { type: 'combo', value: 2 } },
  { id: 'c5j', cap: 5, arena: 'rodeo', type: 'jefe', boss: 'cabra', lives: 3, mods: { peligros: false }, extra: { type: 'tiempo', value: 75 } },

  // ── 6 · Serigrafía: la fábrica GENERIK ──
  { id: 'c6n1', cap: 6, arena: 'fabrica', type: 'carrera', lives: 3, need: 26, time: 90, nuevo: 'bandas',
    waves: [{ at: 5, foes: [f('caja', 1)] }, { at: 18, foes: [f('dron', 1), f('copia', 2)] }, { at: 32, foes: [f('escudo', 1), f('rociador', 1)] }],
    extra: { type: 'tiempo', value: 52 } },
  { id: 'c6n2', cap: 6, arena: 'fabrica', type: 'oleadas', lives: 3, nuevo: 'prensas',
    waves: [
      { foes: [f('copia', 3, 'lados'), f('caja', 1, 'n')] }, { foes: [f('dron', 2), f('rociador', 1)] }, { foes: [f('escudo', 2, 'lados'), f('copia', 2)] },
      { foes: [f('clon', 1, 'e', { nivel: 1 }), f('caja', 2)] }, { foes: [f('escudo', 1), f('dron', 1), f('rociador', 1), f('copia', 3)] },
    ],
    extra: { type: 'vacios', value: 2 } },
  { id: 'c6n3', cap: 6, arena: 'fabrica', type: 'duelo', lives: 4, need: 6, nivel: 1.1, simul: 2, extra: { type: 'desvios', value: 2 } },
  { id: 'c6j', cap: 6, arena: 'fabrica', type: 'jefe', boss: 'copiadora', boss2: 'generico', lives: 5, extra: { type: 'tiempo', value: 130 } },
];

export const nivel = (id) => NIVELES.find((n) => n.id === id) || null;
