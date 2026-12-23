// `node --test pruebas/sim/` llega aquí: corre toda la suite en un solo proceso (~20 s).
// Por partes: `node --test pruebas/sim/reglas.test.mjs`, etc.
import './contrato.test.mjs';
import './reglas.test.mjs';
import './arenas.test.mjs';
import './modos.test.mjs';
import './determinismo.test.mjs';
import './jefes.test.mjs';
import './historia.test.mjs';
import './foto.test.mjs';
