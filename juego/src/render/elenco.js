// ─────────────────────────────────────────────────────────────
// ELENCO: enemigos GENERIK, jefes y objetos de los niveles.
//   crearEnemigo / crearJefe / crearProp (tipo, { mundo, s })
//     → { root, update(dt, s, tiempo), evento(e, S), fuera(dt)?, dispose() }
// Se esculpen en herramientas/modelos/elenco*.py; la animación vive en ./elenco/.
// ─────────────────────────────────────────────────────────────
import { crearEnemigo } from './elenco/enemigos.js';
import { crearJefe } from './elenco/jefes.js';
import { crearProp } from './elenco/objetos.js';
export { crearEnemigo, crearJefe, crearProp };
