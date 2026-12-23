// JEFES: uno por archivo en ./jefes/.
import { Borrabardas } from './jefes/borrabardas.js';
import { Calcomania } from './jefes/calaca.js';
import { Zumbona } from './jefes/zumbona.js';

const J = { borrabardas: Borrabardas, zumbona: Zumbona, calaca: Calcomania };
export const JEFES = Object.keys(J);
export const crearJefe = (tipo, c) => new (J[tipo] || Borrabardas)(c);
