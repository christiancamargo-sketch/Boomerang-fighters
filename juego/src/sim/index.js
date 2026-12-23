// ─────────────────────────────────────────────────────────────
// PUERTA DE ENTRADA de la simulación. No importa three ni toca el DOM: corre igual en el
// navegador, en Node y en las pruebas. Contrato completo en CONTRATO.md.
// ─────────────────────────────────────────────────────────────
import { Partida } from './partida.js';

/** Crea una partida: { step(inputs), state, takeEvents(), hash(), setKind(i, 'bot'|'human', dificultad) } */
export const createMatch = (cfg) => new Partida(cfg);

export { ARENAS, ARENA_IDS } from './arenas.js';
export { NIVELES, nivel, planteles } from './niveles.js';
export {
  TUNING, MODES, RULES, POWERUPS, FOES, BOSSES, STAGE_TYPES, DIFFICULTY, STORY_DIFFICULTY,
  KO_CAUSES, EXTRAS, TUTORIAL, JEFE_ID, FOE_ID0,
} from './datos.js';
export { encodeState, decodeState } from './foto.js';
export { CARTAS, CARTA_IDS, CARTAS_T, MODOS_CARTA, modsDe } from './cartas.js';
export { BANQUETA, dondeCae } from './banqueta.js';
