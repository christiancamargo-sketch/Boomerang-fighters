// ─────────────────────────────────────────────────────────────
// GENIO DE CADA PERSONAJE cuando lo maneja un bot. No los hace mejores ni peores: pelean distinto.
//   valor  → qué tanto se acercan [de, a]    latas → ganas de ir por latas    burla → ganas de bailar
//   banda  → qué tan seguido busca el rebote aunque te tenga enfrente
//   lo demás multiplica (o fija, en `bank`) los números de su dificultad
// ─────────────────────────────────────────────────────────────
export const GENIO = {
  lienzo: { valor: [0.45, 0.75], latas: 1, burla: 0.3 },                                        // parejo, va aprendiendo
  osote: { valor: [0.85, 1], latas: 0.7, burla: 0.35, rate: 1.15, aimError: 0.92 },                 // se te viene encima
  michi: { valor: [0.2, 0.4], latas: 0.8, burla: 0.25, rate: 0.85, aimError: 0.88 },            // espera y no falla
  gotita: { valor: [0.4, 0.8], latas: 1.7, burla: 0.8 },                                        // corre por cada lata
  seri: { valor: [0.5, 0.8], latas: 1, burla: 0.4, rate: 1.25, aimError: 1.2 },                 // tira y tira
  zurci: { valor: [0.25, 0.5], latas: 1, burla: 0.15, deflect: 1.2, rate: 0.9 },               // te la regresa
  pegote: { valor: [0.95, 1], latas: 0.8, burla: 0.7, pit: 1.2, rate: 1.1, dodge: 1.12 },                   // pegado a ti, empujando
  axo: { valor: [0.4, 0.8], latas: 1.3, burla: 1, dodge: 1.05 },                                // la fiesta anda
  cabrito: { valor: [0.8, 1], latas: 0.5, burla: 0.3, rate: 1.15, dodge: 1.08 },                   // derecho y sin rodeos
  calaca: { valor: [0.5, 0.9], latas: 0.9, burla: 0.8, dodge: 1.18, banda: 0.25 },           // difícil de pegarle
  espiral: { valor: [0.3, 0.6], latas: 1.1, burla: 0.4, banda: 0.75, bank: 0.2, aimError: 0.9 },                            // puras bandas
  generico: { valor: [0.5, 0.6], latas: 1, burla: 0.05 },                                       // copia sin chiste
};
const TOPE = { dodge: 0.85, deflect: 0.6 };

/** Números de la dificultad `D` con el genio de `char`. Sin personaje regresa los mismos. */
export function conGenio(D, char) {
  const g = GENIO[char];
  if (!g) return D;
  const r = { ...D };
  for (const k of ['rate', 'dodge', 'deflect', 'aimError', 'lead', 'pit']) if (g[k]) r[k] = Math.min(TOPE[k] || 99, D[k] * g[k]);
  if (g.bank && D.bank > 0) r.bank = Math.min(0.75, D.bank + g.bank);
  return r;
}
