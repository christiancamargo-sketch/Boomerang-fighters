// JEFES: uno por archivo en ./jefes/.
import { Borrabardas } from './jefes/borrabardas.js';
import { Calcomania } from './jefes/calaca.js';
import { Espresso } from './jefes/espresso.js';
import { Cabra } from './jefes/cabra.js';
import { Copiadora } from './jefes/copiadora.js';
import { Generico } from './jefes/generico.js';
import { Zumbona } from './jefes/zumbona.js';

const J = { borrabardas: Borrabardas, zumbona: Zumbona, calaca: Calcomania, espresso: Espresso, cabra: Cabra, copiadora: Copiadora, generico: Generico };
export const JEFES = Object.keys(J);
export const crearJefe = (tipo, c) => new (J[tipo] || Borrabardas)(c);
