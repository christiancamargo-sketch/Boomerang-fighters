// ─────────────────────────────────────────────────────────────
// ELENCO: enemigos GENERIK, jefes y objetos de los niveles.
//   crearEnemigo / crearJefe / crearProp (tipo, { mundo, s })
//     → { root, update(dt, s, tiempo), evento(e, S), fuera(dt)?, dispose() }
// Se esculpen en herramientas/modelos/elenco*.py; la animación vive en ./elenco/.
// ─────────────────────────────────────────────────────────────
import { crearEnemigo as enemigo } from './elenco/enemigos.js';
import { crearJefe as jefe } from './elenco/jefes.js';
import { crearProp as objeto } from './elenco/objetos.js';
import { conSenal, conPico } from './elenco/senales.js';
import { conMomento } from './elenco/jefes/momentos.js';
/** Un pico neón brinca sobre el jefe (o su válvula, o sus calquitas) cuando ahí sí le duele. */
export const crearJefe = (tipo, c) => conPico(conMomento(jefe(tipo, c), tipo), c.mundo);
export const crearEnemigo = (tipo, c) => conSenal(enemigo(tipo, c), c.mundo, 'foe');
export const crearProp = (tipo, c) => conSenal(objeto(tipo, c), c.mundo, tipo);
