// Lista de escenarios. Cada módulo: { id, nombre, lema, luz, construir(t, def, q, ctx) → { update, evento, avisos, ronda, dispose } }
import callejon from './callejon.js';
import museo from './museo.js';
import azotea from './azotea.js';
import popup from './popup.js';
import estudio from './estudio.js';
import panteon from './panteon.js';
import cafe from './cafe.js';
import rodeo from './rodeo.js';
import fabrica from './fabrica.js';
export const ESCENARIOS = { callejon, museo, azotea, popup, estudio, panteon, cafe, rodeo, fabrica };
for (const id of ['museo', 'azotea', 'popup', 'estudio', 'panteon', 'cafe', 'rodeo', 'fabrica']) ESCENARIOS[id] ??= callejon;
