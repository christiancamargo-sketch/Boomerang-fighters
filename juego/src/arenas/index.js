// Lista de escenarios. Cada módulo: { id, nombre, lema, luz, construir(t, def, q, ctx) → { update, evento, avisos, ronda, dispose } }
import callejon from './callejon.js';
import museo from './museo.js';
import azotea from './azotea.js';
import estudio from './estudio.js';
import panteon from './panteon.js';
import cafe from './cafe.js';
import rodeo from './rodeo.js';
export const ESCENARIOS = { callejon, museo, azotea, estudio, panteon, cafe, rodeo };
for (const id of ['museo', 'azotea', 'popup', 'estudio', 'panteon', 'cafe', 'rodeo', 'fabrica']) ESCENARIOS[id] ??= callejon;
