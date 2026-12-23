// GORRAZO · qué suena y cuándo. Tablas para afinar sin tocar el motor.

/** Prioridad (más alto = nunca se corta), cuántos iguales a la vez, separación mínima (s) y variación de tono. */
export const REGLAS = {
  _:             { pri: 3, max: 3, gap: 0.035, tono: 0.03 },
  ko_final:      { pri: 9, max: 1, gap: 0.4, tono: 0 },
  hot_boom:      { pri: 9, max: 1, gap: 0.3, tono: 0.02 },
  boss_ko:       { pri: 9, max: 1, gap: 0.5, tono: 0 },
  ya:            { pri: 9, max: 1, gap: 0.3, tono: 0 },
  cuenta:        { pri: 9, max: 1, gap: 0.2, tono: 0 },
  sudden:        { pri: 9, max: 1, gap: 1, tono: 0 },
  ko:            { pri: 8, max: 3, gap: 0.05, tono: 0.05 },
  paint_ko:      { pri: 7, max: 2, gap: 0.06, tono: 0.05 },
  foe_ko:        { pri: 6, max: 4, gap: 0.04, tono: 0.08 },
  boss_hit:      { pri: 8, max: 2, gap: 0.05, tono: 0.04 },
  boss_phase:    { pri: 9, max: 1, gap: 0.5, tono: 0 },
  drop_warn:     { pri: 7, max: 1, gap: 0.5, tono: 0 },
  drop_land:     { pri: 8, max: 1, gap: 0.2, tono: 0.02 },
  shield_break:  { pri: 7, max: 2, gap: 0.05, tono: 0.03 },
  deflect:       { pri: 7, max: 2, gap: 0.04, tono: 0.04 },
  catch:         { pri: 5, max: 3, gap: 0.03, tono: 0.04 },
  catch_perfecto:{ pri: 7, max: 2, gap: 0.05, tono: 0 },
  clank:         { pri: 6, max: 2, gap: 0.05, tono: 0.05 },
  throw:         { pri: 4, max: 4, gap: 0.03, tono: 0.05 },
  throw_fuerte:  { pri: 5, max: 3, gap: 0.03, tono: 0.04 },
  bounce_muro:   { pri: 3, max: 3, gap: 0.05, tono: 0.07 },
  bounce_metal:  { pri: 3, max: 3, gap: 0.05, tono: 0.07 },
  bounce_madera: { pri: 3, max: 3, gap: 0.05, tono: 0.07 },
  paso_concreto: { pri: 0, max: 2, gap: 0.05, tono: 0.1 },
  paso_madera:   { pri: 0, max: 2, gap: 0.05, tono: 0.1 },
  paso_tierra:   { pri: 0, max: 2, gap: 0.05, tono: 0.1 },
  paso_metal:    { pri: 0, max: 2, gap: 0.05, tono: 0.1 },
  recall:        { pri: 3, max: 2, gap: 0.12, tono: 0.03 },
  tele:          { pri: 5, max: 2, gap: 0.09, tono: 0.02 },
  impacto:       { pri: 6, max: 3, gap: 0.05, tono: 0.06 },
  gold_tick:     { pri: 4, max: 1, gap: 0.2, tono: 0 },
  hot_tick:      { pri: 6, max: 2, gap: 0.03, tono: 0 },
  fall:          { pri: 7, max: 2, gap: 0.08, tono: 0.05 },
  crowd_ooh:     { pri: 5, max: 1, gap: 1.2, tono: 0.03 },
  crowd_cheer:   { pri: 5, max: 1, gap: 2, tono: 0.03 },
  crowd_clap:    { pri: 5, max: 1, gap: 2, tono: 0.03 },
  gota:          { pri: 5, max: 3, gap: 0.04, tono: 0 },
  ui_move:       { pri: 6, max: 2, gap: 0.03, tono: 0.02 },
  ui_type:       { pri: 1, max: 2, gap: 0.03, tono: 0.06 },
};
/** Los de interfaz, los musicales y las voces no varían de tono (salvo que se pida). */
export const reglaDe = (n) => REGLAS[n] || (n.startsWith('ui_') ? { pri: 6, max: 2, gap: 0.03, tono: 0 }
  : /^(pow_|gold_|can_take|shield_up|objective|wave|combo)/.test(n) ? { pri: 6, max: 2, gap: 0.05, tono: 0 }
    : /^(v_|risa_|dolor_|porra_)/.test(n) ? { pri: 5, max: 2, gap: 0.03, tono: 0.02 }
      : /_(ruge|golpe)$/.test(n) ? { pri: 8, max: 1, gap: 0.1, tono: 0.02 } : REGLAS._);

/** Piso, rebote, reverberación (segundos y cuánto) y tema de batalla de cada arena. */
export const ARENA = {
  popup:    { paso: 'paso_madera',   rebote: ['bounce_madera', 'bounce_muro'],  sala: [0.45, 0.08], tema: 'batalla_a' },
  callejon: { paso: 'paso_concreto', rebote: ['bounce_muro', 'bounce_metal'],   sala: [0.7, 0.13],  tema: 'batalla_b' },
  azotea:   { paso: 'paso_concreto', rebote: ['bounce_metal', 'bounce_muro'],   sala: [0.25, 0.04], tema: 'batalla_a' },
  museo:    { paso: 'paso_concreto', rebote: ['bounce_muro', 'bounce_madera'],  sala: [1.7, 0.2],   tema: 'batalla_b' },
  estudio:  { paso: 'paso_madera',   rebote: ['bounce_madera', 'bounce_metal'], sala: [0.55, 0.1],  tema: 'batalla_b' },
  panteon:  { paso: 'paso_tierra',   rebote: ['bounce_muro'],                   sala: [1.4, 0.16],  tema: 'batalla_c' },
  cafe:     { paso: 'paso_madera',   rebote: ['bounce_madera', 'bounce_muro'],  sala: [0.6, 0.1],   tema: 'batalla_a' },
  rodeo:    { paso: 'paso_tierra',   rebote: ['bounce_madera'],                 sala: [0.9, 0.08],  tema: 'batalla_c' },
  fabrica:  { paso: 'paso_metal',    rebote: ['bounce_metal'],                  sala: [1.5, 0.18],  tema: 'batalla_c' },
};

/** Quién presta la voz a quien no tiene una propia: [voz, tono]. */
export const PRESTADAS = {
  borrabardas: ['osote', 0.78], zumbona: ['espiral', 0.86], espresso: ['osote', 0.9], cabra: ['cabrito', 0.72],
  copiadora: ['generico', 1.25], tendero: ['narrador', 1.08], don_generico: ['generico', 1],
};

export const JEFES = ['borrabardas', 'zumbona', 'calaca', 'espresso', 'cabra', 'copiadora', 'generico'];
/** Qué suena cuando pega un ataque avisado de cada jefe. */
export const PEGA_JEFE = {
  borrabardas: 'borrabardas_golpe', zumbona: 'zumbona_pica', calaca: 'calaca_pega', espresso: 'espresso_tiro',
  cabra: 'cabra_choque', copiadora: 'copiadora_imprime', generico: 'generico_golpe',
};
export const TECNICAS = { serigrafia: 'pow_serigrafia', tatuaje: 'pow_tatuaje', tinta: 'pow_tinta', grafiti: 'pow_grafiti', bordado: 'pow_bordado', sticker: 'pow_sticker' };
