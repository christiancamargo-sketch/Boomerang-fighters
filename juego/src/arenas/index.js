// Lista de escenarios. Cada módulo: { id, nombre, lema, luz, construir(t, def, q, ctx) → { update, evento, avisos, ronda, dispose } }
import callejon from './callejon.js';
export const ESCENARIOS = { callejon };
for (const id of ['museo', 'azotea', 'popup', 'estudio', 'panteon', 'cafe', 'rodeo', 'fabrica']) ESCENARIOS[id] ??= callejon;
