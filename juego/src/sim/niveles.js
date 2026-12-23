// ─────────────────────────────────────────────────────────────
// LOS 25 NIVELES DE «LA TINTA MADRE»: solo números e ids (nombres y diálogos viven en
// juego/src/historia/). Cada nivel presenta UNA cosa nueva y luego la mezcla con lo de antes;
// nunca hay dos seguidos del mismo tipo.
//
//   waves: { at } = segundos (en escolta, avance 0–1); sin `at` sale al limpiar la anterior.
//   from:  'n'|'s'|'e'|'o'|'lados'|'azar' | [x,z]    meta:'prop' = va por lo que cuidas.
//   n es para 1 jugador: el motor multiplica por ×1 / ×1.35 / ×1.65 / ×1.9 con 1–4.
//   extra = segundo sello.   mods.ritmo = qué tan seguido atacan (sube capítulo a capítulo).
//   carta = carta loca fija (cartas.js) que rige todo el nivel.
//   vida  = por jefe, ajuste de su vida con 1, 2, 3 y 4 personas (medido para que dure más de un minuto).
// ─────────────────────────────────────────────────────────────
const f = (type, n, from = 'azar', o = {}) => ({ type, n, from, ...o });
const blanco = (x, z, o = {}) => ({ type: 'blanco', x, z, ...o });

export const NIVELES = [
  // ── 0 · Pop-up Store ──
  { id: 'c0', cap: 0, arena: 'popup', type: 'tutorial', lives: 0, spawns: [[-1.8, 3.4], [1.8, 3.4], [-1.8, -3.4], [1.8, -3.4]], mods: { peligros: false } },

  // ── 1 · Grafiti: el callejón y la azotea ──
  { id: 'c1n1', cap: 1, arena: 'callejon', type: 'oleadas', lives: 3, nuevo: 'copia', mods: { ritmo: 0.6 },
    waves: [{ foes: [f('copia', 1, 'e')] }, { foes: [f('copia', 2, 'lados')] }, { foes: [f('copia', 3)] }, { foes: [f('copia', 4, 'lados')] }],
    extra: { type: 'regresos', value: 2 } },
  { id: 'c1n2', cap: 1, arena: 'azotea', type: 'blancos', lives: 3, time: 90, nuevo: 'banda',
    props: [
      blanco(-1.8, 0), blanco(1.8, 0), blanco(9.6, -3.2), blanco(-9.6, 3.2),
      blanco(4.6, 6.3, { mov: { dx: 1.8, dz: 0, per: 4.5 } }), blanco(-4.6, -6.3, { mov: { dx: 1.8, dz: 0, per: 4.5 } }),
      blanco(11, 1.5, { solo: 'banda' }), blanco(-11, -1.5, { solo: 'banda' }), // pegadas a la barda: el rebote se ve y se entiende
    ],
    extra: { type: 'combo', value: 1 } },
  { id: 'c1n3', cap: 1, arena: 'callejon', type: 'defensa', lives: 4, pos: [0, 0], hp: 8, nuevo: 'caja', mods: { ritmo: 0.65 }, spawns: [[-3.5, 0], [3.5, 0], [-3.4, -6.4], [3.4, 6.4]],
    waves: [
      { foes: [f('copia', 2, 'e')] }, { foes: [f('caja', 1, 'o', { meta: 'prop' })] },
      { foes: [f('caja', 1, 'e', { meta: 'prop' }), f('copia', 2, 'o')] }, { foes: [f('caja', 2, 'lados', { meta: 'prop' }), f('copia', 2)] },
    ],
    extra: { type: 'intacto', value: 7 } },
  { id: 'c1j', cap: 1, arena: 'callejon', type: 'jefe', boss: 'borrabardas', lives: 5, vida: [[1.15, 1.6, 1.8, 2]], extra: { type: 'regresos', value: 2 } },

  // ── 2 · Tatuaje: estudio Inkspiral ──
  { id: 'c2n1', cap: 2, arena: 'estudio', type: 'carrera', lives: 3, need: 22, time: 75, nuevo: 'mandala', mods: { ritmo: 0.85 },
    waves: [{ at: 8, foes: [f('copia', 1)] }, { at: 20, foes: [f('copia', 2)] }],
    extra: { type: 'tiempo', value: 40 } },
  { id: 'c2n2', cap: 2, arena: 'estudio', type: 'oleadas', lives: 3, nuevo: 'rociador', mods: { ritmo: 0.85 },
    waves: [{ foes: [f('rociador', 1, 'e')] }, { foes: [f('rociador', 2, 'lados'), f('copia', 1)] }, { foes: [f('caja', 2, 'lados'), f('rociador', 1)] }, { foes: [f('rociador', 2), f('copia', 3)] }],
    extra: { type: 'bandas', value: 1 } },
  { id: 'c2n3', cap: 2, arena: 'estudio', type: 'duelo', lives: 3, need: 5, nivel: 0, nuevo: 'clon', extra: { type: 'desvios', value: 1 } },
  { id: 'c2j', cap: 2, arena: 'estudio', type: 'jefe', boss: 'zumbona', lives: 4, vida: [[1.05, 1, 0.9, 0.8]], extra: { type: 'tiempo', value: 85 } },

  // ── 3 · Sticker: panteón Spooky y museo ──
  { id: 'c3n1', cap: 3, arena: 'panteon', type: 'escolta', lives: 4, hp: 10, nuevo: 'portales', mods: { ritmo: 0.95 }, path: [[-10.2, 2], [-7.4, 2.6], [-6.9, 4.7], [-4.2, 6.4], [-0.6, 6.2], [0, 2], [0.2, -0.6], [3, 0], [7.4, 0.6], [10, -2.4], [10, -6]], spawns: [[-11.2, 4], [-9.6, 4.2], [-8.4, 0.2], [-11, -2.6]],
    waves: [{ at: 0.05, foes: [f('copia', 2, 'n')] }, { at: 0.3, foes: [f('caja', 1, 'e', { meta: 'prop' }), f('copia', 1, 's')] }, { at: 0.55, foes: [f('rociador', 1, 'n'), f('caja', 1, 'o', { meta: 'prop' })] }, { at: 0.8, foes: [f('copia', 3, 'e', { meta: 'prop' })] }],
    extra: { type: 'intacto', value: 6 } },
  { id: 'c3n2', cap: 3, arena: 'museo', type: 'blancos', lives: 3, time: 100, nuevo: 'laser',
    props: [
      blanco(0, -5.6), blanco(0, 5.6), blanco(11.6, 0, { mov: { dx: 0, dz: 4, per: 5 } }), blanco(-11.6, 0, { mov: { dx: 0, dz: -4, per: 5 } }),
      blanco(-7.4, 2.8, { solo: 'banda' }), blanco(7.4, -2.8, { solo: 'banda' }), blanco(2.4, -2.8, { mov: { dx: 1.6, dz: 0, per: 3.6 } }), blanco(-2.4, 2.8, { mov: { dx: 1.6, dz: 0, per: 3.6 } }),
    ],
    waves: [{ at: 14, foes: [f('copia', 1, 'n')] }, { at: 34, foes: [f('copia', 2, 'lados')] }],
    extra: { type: 'tiempo', value: 28 } },
  { id: 'c3n3', cap: 3, arena: 'panteon', type: 'oleadas', lives: 3, nuevo: 'escudo',
    waves: [{ foes: [f('escudo', 1, 'e')] }, { foes: [f('escudo', 1, 'o'), f('copia', 2, 'e')] }, { foes: [f('escudo', 2, 'lados')] }, { foes: [f('escudo', 1, 'n'), f('rociador', 2), f('copia', 2)] }],
    extra: { type: 'regresos', value: 3 } },
  { id: 'c3j', cap: 3, arena: 'panteon', type: 'jefe', boss: 'calaca', lives: 3, vida: [[1.2, 1.3, 1.15, 1]], extra: { type: 'racha', value: 18 } },

  // ── 4 · Tinta derramada: Café La Cafeína ──
  { id: 'c4n1', cap: 4, arena: 'cafe', type: 'carrera', lives: 3, need: 28, time: 85, nuevo: 'cafe', carta: 'hielo', mods: { ritmo: 1.1 },
    waves: [{ at: 6, foes: [f('copia', 1)] }, { at: 18, foes: [f('caja', 1), f('copia', 1)] }, { at: 32, foes: [f('rociador', 2)] }],
    extra: { type: 'tiempo', value: 55 } },
  { id: 'c4n2', cap: 4, arena: 'cafe', type: 'defensa', lives: 4, pos: [0, 0], hp: 13, nuevo: 'dron', mods: { ritmo: 1.05 }, spawns: [[-2.6, 0], [2.6, 0], [0, -2.6], [0, 2.6]],
    waves: [
      { foes: [f('dron', 1, 'n')] }, { foes: [f('dron', 1, 's', { meta: 'prop' }), f('copia', 2, 'lados')] },
      { foes: [f('caja', 2, 'lados', { meta: 'prop' })] }, { foes: [f('dron', 2, 'lados'), f('rociador', 1, 'n')] }, { foes: [f('dron', 1, 'n', { meta: 'prop' }), f('caja', 1, 'e', { meta: 'prop' }), f('copia', 2)] },
    ],
    extra: { type: 'zaz', value: 2 } },
  { id: 'c4n3', cap: 4, arena: 'cafe', type: 'duelo', lives: 4, need: 6, nivel: 0.5, simul: 1, extra: { type: 'racha', value: 5 } },
  { id: 'c4j', cap: 4, arena: 'cafe', type: 'jefe', boss: 'espresso', lives: 4, vida: [[1.1, 1.8, 2, 2.2]], extra: { type: 'tiempo', value: 75 } },

  // ── 5 · Bordado: el rodeo ──
  { id: 'c5n1', cap: 5, arena: 'rodeo', type: 'oleadas', lives: 4, nuevo: 'embestida', mods: { ritmo: 1 },
    waves: [{ foes: [f('copia', 3, 'lados')] }, { foes: [f('caja', 2, 'lados'), f('copia', 1, 'n')] }, { foes: [f('escudo', 1, 'n'), f('dron', 1, 's'), f('copia', 2, 'lados')] }, { foes: [f('caja', 2, 'lados'), f('rociador', 1, 'n'), f('copia', 2)] }],
    extra: { type: 'vacios', value: 1 } },
  // tres contra los GENERIK: la crew (y Cabrito) contra copias, con las reglas de Cascarita tal cual
  { id: 'c5n2', cap: 5, arena: 'rodeo', type: 'cascarita', need: 3, time: 75, aliado: 'cabrito', nuevo: 'cascarita',
    extra: { type: 'goleada', value: 2 } },
  { id: 'c5n3', cap: 5, arena: 'rodeo', type: 'blancos', lives: 3, time: 95, carta: 'gigante',
    props: [
      blanco(-6.4, -4.75, { mov: { dx: 2.4, dz: 0, per: 4 } }), blanco(6.4, 4.75, { mov: { dx: 2.4, dz: 0, per: 4 } }), blanco(0, -5.4), blanco(0, 5.4),
      blanco(10.9, 0, { mov: { dx: 0, dz: 2, per: 3 } }), blanco(-10.9, 0, { mov: { dx: 0, dz: 2, per: 3 } }),
      blanco(5.4, -2.4, { solo: 'banda' }), blanco(-5.4, 2.4, { solo: 'banda' }), blanco(0, 0, { mov: { dx: 0, dz: 3.4, per: 3.2 } }),
    ],
    waves: [{ at: 10, foes: [f('caja', 1)] }, { at: 28, foes: [f('copia', 2, 'lados')] }, { at: 48, foes: [f('dron', 1)] }],
    extra: { type: 'combo', value: 2 } },
  { id: 'c5j', cap: 5, arena: 'rodeo', type: 'jefe', boss: 'cabra', lives: 3, mods: { peligros: false }, vida: [[1.2, 1.1, 1.1, 1]], extra: { type: 'zaz', value: 3 } },

  // ── 6 · Serigrafía: la fábrica GENERIK ──
  { id: 'c6n1', cap: 6, arena: 'fabrica', type: 'carrera', lives: 3, need: 34, time: 95, nuevo: 'bandas', mods: { ritmo: 1.3 },
    waves: [{ at: 5, foes: [f('caja', 1)] }, { at: 18, foes: [f('dron', 1), f('copia', 2)] }, { at: 32, foes: [f('escudo', 1), f('rociador', 1)] }],
    extra: { type: 'tiempo', value: 62 } },
  { id: 'c6n2', cap: 6, arena: 'fabrica', type: 'oleadas', lives: 5, nuevo: 'prensas', mods: { ritmo: 1.2 },
    waves: [
      { foes: [f('copia', 3, 'lados'), f('caja', 1, 'n')] }, { foes: [f('dron', 2), f('rociador', 1)] }, { foes: [f('escudo', 2, 'lados'), f('copia', 2)] },
      { foes: [f('clon', 1, 'e', { nivel: 1 }), f('caja', 2)] }, { foes: [f('escudo', 1), f('dron', 1), f('rociador', 1), f('copia', 3)] },
    ],
    extra: { type: 'vacios', value: 2 } },
  { id: 'c6n3', cap: 6, arena: 'fabrica', type: 'duelo', lives: 5, need: 7, nivel: 0.8, simul: 2, extra: { type: 'regresos', value: 3 } },
  { id: 'c6j', cap: 6, arena: 'fabrica', type: 'jefe', boss: 'copiadora', boss2: 'generico', lives: 6, vida: [[1, 1.3, 1.2, 1.1], [1, 1.3, 1.2, 1.1]], extra: { type: 'desvios', value: 1 } },
];

export const nivel = (id) => NIVELES.find((n) => n.id === id) || null;

// ── Cascarita contra los GENERIK ─────────────────────────────
/**
 * Quién completa un nivel de Cascarita con `n` personas: la crew siempre lleva a alguien más (hasta 4) y enfrente
 * van los mismos. En fácil la crew lleva a alguien de más (hasta 4) y el refuerzo juega mejor: así el otro equipo sigue teniendo uno
 * menos sin quitárselo. Antes se le quitaba, y con menos gente su portería se achica y se levantan más rápido: salía MÁS
 * difícil que en normal (60 % contra 79 %).
 */
export function planteles(st, n, dif = 'normal') {
  const van = Math.max(2, Math.min(4, n + 1)), crew = dif === 'facil' ? Math.min(4, van + 1) : van, out = [];
  for (let k = n; k < crew; k++) out.push({ kind: 'bot', char: st.aliado, team: 0, difficulty: dif === 'facil' ? 'dificil' : 'normal' });
  for (let k = 0; k < van; k++) out.push({ kind: 'bot', char: 'generico', team: 1, difficulty: dif === 'dificil' && k % 2 === 0 ? 'normal' : 'facil' });
  return out;
}
/** Config de Cascarita para un nivel. Si solo vienen las personas, completa los dos equipos. */
export function partidito(st, cfg) {
  const s = cfg.slots || [], lleno = s.some((q) => q.team === 1);
  return { ...cfg, mode: 'cascarita', arena: st.arena, points: st.need, time: st.time, slots: lleno ? s : [...s.map((q) => ({ ...q, team: 0 })), ...planteles(st, s.length, cfg.difficulty)] };
}
/** Sellos de un nivel de Cascarita: ganar · por goleada · portería en cero. */
export const sellosPartidito = (st, S) => { const [a, b] = S.teamScore, g = S.result.team === 0; return [g, g && a - b >= st.extra.value, g && b === 0]; };
