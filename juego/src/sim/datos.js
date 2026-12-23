// ─────────────────────────────────────────────────────────────
// NÚMEROS E IDS DEL JUEGO. Aquí no hay textos para mostrar: los nombres,
// letreros y descripciones viven en juego/src/historia/ y juego/src/ui/.
// Los cambios contra v0.2/v0.3 están justificados en CONTRATO.md §«Números».
// ─────────────────────────────────────────────────────────────
import { DT } from './mate.js';

const ticks = (n) => n * DT;

export const TUNING = {
  dt: DT,
  player: {
    radius: 0.55,
    speed: 6.4,
    accel: 14.5,          // 1/s: qué tan rápido alcanza la velocidad pedida (antes 10.9)
    brake: 19,            // 1/s: al soltar el stick frena más rápido de lo que arranca
    chargeMove: 0.6,
    dashSpeed: 18,
    dashTime: ticks(10),  // 3 m
    dashCd: 0.9,
    dashSlide: 13,        // 1/s: qué tan rápido se apaga la inercia del dash
    dashHitMult: 0.72,    // en pleno dash el cuerpo cuenta un poco menos para las gorras
    hitRange: 2.02,       // centro a centro
    hitArc: Math.PI * 0.62,
    hitActive: ticks(8),
    hitTime: ticks(13),
    hitCd: 0.45,
    parryPush: 1.5,       // golpe contra golpe: rebotan los dos
    shoveDist: 2.5,
    shoveTime: ticks(12),
    shoveActive: ticks(5),
    shoveAnim: ticks(13),
    shoveCd: 0.8,
    shoveKick: 4,         // m que patea una gorra ajena caída
    slowMult: 0.5,
    spawnInvuln: 2.5,     // desde el «¡ya!»; se pierde en cuanto ataca. Alcanza a cubrir el primer cruce (el primer tiro sale a los 2.3 s)
    lejosDeDos: 20,       // m: con solo dos jugadores salen por lo menos a esto
    respawnInvuln: 1.5,   // se pierde en cuanto ataca
    hitBody: 0.85,        // fracción del radio del cuerpo que cuenta contra gorras
    buffer: ticks(7),     // botón apretado hasta ~0.11 s antes: sí cuenta
    aimKeep: ticks(5),    // al soltar el clic, el dedo o la palanca, la puntería aguanta ~0.08 s: el tiro sale a donde se apuntó
    slipAccel: 1.5,       // 1/s: sobre café casi no hay fricción
    slipSpeed: 7.6,
    goldSpeed: 0.93,      // quien trae la gorra dorada va un poco más lento
  },
  cap: {
    radius: 0.38,
    y: 1.05,
    speedMin: 13, speedMax: 22,
    chargeTime: 0.55,
    tapCharge: 0.3,
    outMin: 0.34, outMax: 0.62,
    returnSpeed: 17, returnAccel: 45,
    turnRate: 8.5, turnRamp: 14, turnMax: 22, // el giro crece con el tiempo: nunca se queda orbitando
    recallSpeed: 15,
    catchRadius: 1.05, catchDash: 1.3, groundPick: 1.05,
    earlyCatch: 0.12,
    friction: 6,
    assistFull: 0.36, assistMax: 0.66, assistRange: 11, // ayuda de puntería (solo con ax/az en 0)
    groundReturn: 3,
    fade: 1.2,
    clank: 0.85,
    deflectMult: 1.2, deflectMax: 22, deflectTime: 0.6, rallyMax: 27,
  },
  power: {
    tirajeGap: 0.85,
    homingTurn: 4.5, homingRange: 11,
    puddleR: 2, puddleGrow: 0.4,
    stickerScale: 2, stickerSpeed: 0.9,
    tagLen: 2.5, tagThick: 0.4, tagLife: 3,
    sprayR: 0.65, sprayLife: 4.5, sprayEvery: 0.07, // respaldo: grafitiWall apagado
  },
  round: {
    intro: 1.4, countdown: 2.1, countdownNext: 1.5, end: 2.6, stageEnd: 2.4,
    freezeKo: 5, freezeRespawn: 3, freezeFoe: 2, freezeBoss: 10,
    doubleKoTicks: 6,
    suddenAt: 20, suddenWarn: 1, suddenSpeed: 0.5, suddenWidth: 8, tieAt: 45,
  },
  void: { inset: 0.15, coyote: ticks(5), coyotePush: ticks(2), credit: 2, margin: 0.8 },
  cans: { first: 4, every: [6, 10], max: 2, pick: 1.0, life: 18 },
  drop: { first: 8, every: 20, warn: 1.5, radius: 1.1 },
  // mecha [min, max] s según cuántos quedan en pie: con mucha gente truena seguido, el final a dos se alarga.
  // puntos: 1 a quien se la dejó a quien le tronó (o lo sacó), `queda` a quien sobrevive.
  lata: { immune: 0.5, queda: 2, mecha: { 2: [7, 12], 3: [6.5, 11], 4: [5.5, 9], 5: [5, 8], 6: [4.5, 7], 7: [4, 6], 8: [4, 6] } },
  reta: { streak: 3, maxRounds: 10 },
  diario: { ko: 100, win: 300 },
  pinta: {
    time: 90, cell: 0.25, brush: 0.75, brushXl: 1.25, splat: 2.4, puddle: 2.2, respawn: 2,
  },
  dorada: { points: 30, respawn: 2, pick: 1.15, lock: 0.45, idle: 9, maxTime: 180,
    prisa: [[50, 2], [90, 3]] }, // [segundo, cuánto vale]: con mucha gente nadie la aguanta; pasado un rato cada segundo vale doble y luego triple
  stage: { lives: 3, respawn: 2.5, foeSpawn: 0.8 },
};

/** Latas de técnica. El orden es fijo (la foto de red manda el índice). */
export const POWERUPS = ['serigrafia', 'tatuaje', 'tinta', 'grafiti', 'bordado', 'sticker'];

/** Modos: jugadores, meta por defecto y banderas de reglas. */
export const MODES = {
  gorrazo:  { id: 'gorrazo',  min: 2, max: 8, points: 5,  rounds: true,  respawn: false, sudden: true,  cans: true },
  equipos:  { id: 'equipos',  min: 2, max: 8, points: 5,  rounds: true,  respawn: false, sudden: true,  cans: true, teams: true },
  pinta:    { id: 'pinta',    min: 2, max: 8, points: 90, rounds: false, respawn: true,  sudden: false, cans: true, teams: 'opcional' },
  dorada:   { id: 'dorada',   min: 2, max: 8, points: 30, rounds: false, respawn: true,  sudden: false, cans: true, teams: 'opcional' },
  lata:     { id: 'lata',     min: 3, max: 8, points: 3,  rounds: true,  respawn: false, sudden: true,  cans: false },
  reta:     { id: 'reta',     min: 2, max: 8, points: 3,  rounds: true,  respawn: false, sudden: true,  cans: true },
  cascarita: { id: 'cascarita', min: 2, max: 8, points: 3, rounds: false, respawn: true, sudden: false, cans: true, teams: true },
  diario:   { id: 'diario',   min: 2, max: 8, points: 5,  rounds: true,  respawn: false, sudden: true,  cans: true },
  aguante:  { id: 'aguante',  min: 1, max: 4, points: 0,  rounds: false, respawn: true,  sudden: false, cans: true, coop: true },
  historia: { id: 'historia', min: 1, max: 4, points: 0,  rounds: false, respawn: true,  sudden: false, cans: true, coop: true },
  practica: { id: 'practica', min: 1, max: 4, points: 0,  rounds: false, respawn: true,  sudden: false, cans: true, coop: true },
};

/** Interruptores de reglas (v0.2 §A–B). */
export const RULES = {
  suddenDeath: true, shove: true, deflectReturn: true, graffitiWall: true, powerUps: true,
  cartas: false,    // cartas locas entre rondas (cartas.js). La app las enciende de fábrica en Gorrazo y en la Copa
  banqueta: false,  // quien cae avienta globos desde la orilla (banqueta.js). La app la enciende de fábrica en los modos por rondas
  soloBanda: false, // «Puras bandas»: la gorra solo noquea después de rebotar (o devuelta); derecho nada más empuja
};

/** Causas de KO. Las 10 primeras son las de v0.3; el resto son nuevas en 1.0. */
export const KO_CAUSES = [
  'gorrazo', 'deRegreso', 'deBanda', 'teLaRegreso', 'zaz', 'zap', 'splash', 'tiraje', 'vacio', 'drop',
  'embestida', 'prensa', 'trituradora', 'lata', 'sello', 'jefe', 'mordida', 'tiempo', 'truena',
];

/**
 * Bots. reaction: s que tardan en responder; aimError: rad (1σ aprox.); dodge/deflect: probabilidad por gorra;
 * rate: tiros/s cuando podrían tirar; lead: qué tanto adelantan; dist: a cuántos metros pelean;
 * pit/pitChance: alcance y ganas del «empujón al vacío»; torpe: probabilidad de no fijarse dónde cae su dash;
 * lapse: probabilidad por segundo de distraerse; turn: rad/s con los que mueven la puntería; bank: usa tiros de banda.
 */
export const DIFFICULTY = {
  facil:   { id: 'facil',   reaction: 0.48, aimError: 0.45, dodge: 0.3,  deflect: 0.08, rate: 0.28, lead: 0.2,  dist: 7.8, pit: 5, pitChance: 0.35, torpe: 0.75, lapse: 0.18, turn: 6,  bank: 0,    speed: 0.92, plan: 0.24 },
  normal:  { id: 'normal',  reaction: 0.32, aimError: 0.34, dodge: 0.55, deflect: 0.2,  rate: 0.45, lead: 0.45,  dist: 7.6, pit: 8, pitChance: 0.8,  torpe: 0.7,  lapse: 0.09, turn: 9,  bank: 0.1,  speed: 1,    plan: 0.16 },
  dificil: { id: 'dificil', reaction: 0.25, aimError: 0.19, dodge: 0.64, deflect: 0.33, rate: 0.68, lead: 0.7,  dist: 7.3, pit: 9, pitChance: 1,    torpe: 0.45, lapse: 0.04, turn: 13, bank: 0.3,  speed: 1,    plan: 0.12 },
  experto: { id: 'experto', reaction: 0.2,  aimError: 0.12, dodge: 0.52, deflect: 0.48, rate: 1.0,  lead: 0.95,   dist: 7,   pit: 9, pitChance: 1,    torpe: 0.08, lapse: 0,    turn: 18, bank: 0.5,  speed: 1,    plan: 0.1 },
};
const ALIAS = { easy: 'facil', hard: 'dificil', expert: 'experto', medio: 'normal' };
export const dificultad = (id) => DIFFICULTY[id] || DIFFICULTY[ALIAS[id]] || DIFFICULTY.normal;

/** Dificultad de historia/aguante (cfg.difficulty): multiplica avisos, descansos, velocidad y vidas extra. */
export const STORY_DIFFICULTY = {
  facil:   { tele: 1.3, rest: 1.35, speed: 0.88, hp: 0.8, lives: 2, time: 1.3 },
  normal:  { tele: 1,   rest: 1,    speed: 1,    hp: 1,   lives: 0, time: 1 },
  dificil: { tele: 0.88, rest: 0.8, speed: 1.1,  hp: 1.15, lives: 0, time: 1 },
};

/** Los dueños de gorras y KOs que no son jugadores: enemigos 100, 101…; el jefe es 99. */
export const JEFE_ID = 99;
export const FOE_ID0 = 100;

/** Enemigos GENERIK. wind = aviso (s), rest = descanso entre ataques (s). */
export const FOES = {
  copia:     { id: 'copia',     hp: 1, r: 0.55, speed: 2.7, wind: 0.7,  rest: [1.6, 2.6], capSpeed: 10.5, range: 7.5, value: 1 },
  caja:      { id: 'caja',      hp: 2, r: 0.65, speed: 2.5, wind: 0.75, rest: [1.0, 1.8], charge: 10, chargeTime: 0.85, range: 6.5, value: 2 },
  rociador:  { id: 'rociador',  hp: 1, r: 0.55, speed: 2.9, wind: 0.65, rest: [1.4, 2.2], len: 4.6, half: 0.5, spray: 0.5, range: 3.8, value: 1.5 },
  escudo:    { id: 'escudo',    hp: 1, r: 0.6,  speed: 2.3, wind: 0.7,  rest: [1.2, 2.0], lunge: 9.5, lungeTime: 0.32, range: 3.4, turn: 2.6, half: 1.35, value: 2 },
  dron:      { id: 'dron',      hp: 1, r: 0.5,  speed: 3.6, wind: 0.95, rest: [1.5, 2.4], stamp: 1.25, y: 1.7, range: 1.2, value: 2 },
  clon:      { id: 'clon',      hp: 1, r: 0.55, speed: 5.0, wind: 0.42, rest: [1.1, 2.0], capSpeed: 14.5, range: 8.5, dodge: 0.35, value: 2.5 },
};

/** Jefes. hp es para 1 jugador; se multiplica por BOSS_SCALE[n−1]. */
export const BOSSES = {
  borrabardas: { id: 'borrabardas', hp: 10,  r: 1.25, speed: 2.5 },
  zumbona:     { id: 'zumbona',     hp: 16,  r: 1.1,  speed: 3.2 },
  calaca:      { id: 'calaca',      hp: 18,  r: 1.15, speed: 3.1 },
  espresso:    { id: 'espresso',    hp: 8,  r: 1.45, speed: 0 },
  cabra:       { id: 'cabra',       hp: 18,  r: 1.1,  speed: 4.4 },
  copiadora:   { id: 'copiadora',   hp: 8,  r: 1.5,  speed: 1.2 },
  generico:    { id: 'generico',    hp: 10, r: 0.85, speed: 4.0 },
};
export const BOSS_SCALE = [1, 1.4, 1.8, 2.2];
/** Los enemigos por oleada se multiplican por esto según cuántos juegan. */
export const FOE_SCALE = [1, 1.35, 1.65, 1.9];

export const STAGE_TYPES = ['oleadas', 'duelo', 'blancos', 'escolta', 'defensa', 'carrera', 'jefe', 'tutorial', 'infinito', 'libre', 'cascarita'];

/** Objetivo propio del nivel (segundo sello). value = meta. */
export const EXTRAS = ['tiempo', 'bandas', 'regresos', 'desvios', 'zaz', 'vacios', 'combo', 'latas', 'racha', 'intacto', 'goleada'];

/** Pasos del tutorial en orden (la interfaz los narra). */
export const TUTORIAL = ['mover', 'lanzar', 'atrapar', 'llamar', 'dash', 'golpe', 'desviar', 'vacio', 'lata'];

/** Gorra Dorada: cuánto vale cada segundo con ella, según el tiempo de juego. */
export const valeDorada = (t) => TUNING.dorada.prisa.reduce((v, [s, x]) => (t >= s ? x : v), 1);
