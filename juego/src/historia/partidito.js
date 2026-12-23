// Cascarita dentro de la historia: a quien juega se le suma alguien de la crew y enfrente van los GENERIK.
import { planteles } from '../sim/index.js';
import { PERSONAJE, COLORES } from '../datos/crew.js';

/** Todos los que entran a un nivel. J = las personas; en los niveles normales regresa las mismas. */
export function elencoNivel(st, J, dif) {
  if (st.type !== 'cascarita') return J;
  const libre = [st.aliado, 'osote', 'michi'].find((c) => !J.some((j) => j.char === c)) || st.aliado; let copia = 0;
  return [...J.map((j) => ({ ...j, team: 0 })), ...planteles(st, J.length, dif).map((b, k) => {
    const i = J.length + k, p = PERSONAJE[b.team ? b.char : libre], n = b.team ? `Copia ${++copia}` : p.nombre;
    return { i, kind: 'bot', dev: null, char: p.id, look: { playera: p.playera, gorra: p.gorra }, color: COLORES[i % 8].css, nombre: n, team: b.team, difficulty: b.difficulty, local: false };
  })];
}
