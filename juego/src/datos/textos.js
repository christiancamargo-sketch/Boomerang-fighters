// Palabras del juego que no son de la historia: modos, reglas, latas, causas de KO, escenarios.
export const MODOS = {
  gorrazo: { n: 'Gorrazo', d: 'Un gorrazo y vas para fuera. Gana quien quede en pie; el primero en juntar los puntos se lleva la partida.', corto: 'El clásico. Un golpe y vas para fuera.', color: '#ccff00', gente: '2 a 8', puntos: [3, 5, 7, 10], unidad: 'puntos', icono: 'gorra' },
  equipos: { n: 'Crew contra crew', d: 'Dos equipos. Gana la ronda el equipo que conserve a alguien en pie. Entre compañeros no se pegan.', corto: 'Dos equipos, una barda.', color: '#4cc3ff', gente: '2 a 8', puntos: [3, 5, 7], unidad: 'puntos', icono: 'equipos' },
  cascarita: { n: 'Cascarita', d: 'Futbol de la calle: dos equipos y un balón gigante que se mueve a gorrazos. Al que tumbas se levanta. Primero a los goles o quien lleve más en 2 minutos.', corto: 'Futbol a gorrazos. Mete el balonzote.', color: '#ff8a1f', gente: '2 a 8', puntos: [2, 3, 5], unidad: 'goles', icono: 'balon' },
  pinta: { n: 'Pinta la barda', d: 'Tu gorra va pintando el piso. Cada gorrazo revienta un manchón. Gana quien tenga más barda al acabar el tiempo.', corto: 'Tu gorra pinta. Tapa más que nadie.', color: '#ff6fb5', gente: '2 a 8', puntos: [60, 90, 120], unidad: 'segundos', icono: 'brocha' },
  dorada: { n: 'La gorra dorada', d: 'Quien trae la dorada junta tiempo, pero todos van sobre esa persona. Llega primero a la meta.', corto: 'Póntela y aguanta a todos encima.', color: '#ffc531', gente: '2 a 8', puntos: [20, 30, 45], unidad: 'segundos', icono: 'corona' },
  lata: { n: 'Lata caliente', d: 'Alguien trae una lata a punto de tronar. Pásala de un gorrazo: si le truena a otro, ganas 1 punto. Quien queda al final gana 2.', corto: 'Va a tronar. Que no te toque.', color: '#ff4b3e', gente: '3 a 8', puntos: [5, 8, 12], unidad: 'puntos', icono: 'bomba' },
  reta: { n: 'La reta', d: 'Uno contra uno. Quien pierde se sale y entra quien sigue. Junta tres victorias seguidas.', corto: 'El que pierde, sale. Racha de tres.', color: '#9d7bff', gente: '2 a 8', puntos: null, icono: 'espadas' },
  copa: { n: 'Copa INKCAP', d: 'Seis pruebas seguidas, cada una con otro modo y otro escenario. Al final, una taza de campeonato.', corto: 'Seis pruebas. Una taza.', color: '#ffc531', gente: '2 a 8', puntos: null, icono: 'taza' },
  aguante: { n: 'Aguante', d: 'Oleadas de GENERIK que no se acaban y un jefe cada cinco. De 1 a 4 en equipo.', corto: 'Oleadas sin fin. ¿Hasta dónde llegas?', color: '#1fd08a', gente: '1 a 4', puntos: null, icono: 'escudo' },
  diario: { n: 'Reto del día', d: 'Un escenario y una regla distintos cada día.', corto: 'Uno nuevo cada día.', color: '#ff9f1a', gente: '1', puntos: null, icono: 'calendario' },
  practica: { n: 'Práctica', d: 'Muñecos que se levantan solos. Sin reloj, sin presión.', corto: 'Afina la muñeca.', color: '#c9c5ba', gente: '1 a 4', puntos: null, icono: 'diana' },
  historia: { n: 'Historia', d: 'La Tinta Madre', corto: '', color: '#ccff00', gente: '1 a 4', puntos: null, icono: 'libro' },
};
export const ORDEN_MODOS = ['gorrazo', 'cascarita', 'equipos', 'pinta', 'dorada', 'lata', 'reta', 'copa', 'aguante'];
export const COPA = [['gorrazo', 3], ['pinta', 60], ['cascarita', 2], ['dorada', 20], ['lata', 5, 8], ['gorrazo', 4]]; // [modo, puntos, puntos con 6 o más]: a 5, la Lata de 8 se acababa en una ronda

export const ESCENARIO = {
  callejon: { n: 'El Callejón', d: 'Coladeras abiertas y bardas para rebotar.' }, museo: { n: 'Museo INKCAP', d: 'El láser barre la sala. Avisa, pero no perdona.' }, azotea: { n: 'La Azotea', d: 'Dos techos y un hueco de tres pisos.' }, popup: { n: 'Pop-up Store', d: 'Cae la caja del drop. No te pares debajo.' }, estudio: { n: 'Estudio Inkspiral', d: 'El mandala gira y te lleva.' },
  panteon: { n: 'Barrio Spooky', d: 'Entras por un portal, sales por el otro.' }, cafe: { n: 'Café La Cafeína', d: 'Chorros de café y piso resbaloso.' }, rodeo: { n: 'Rodeo de la Cabra', d: 'La cabra de fierro cruza sin pedir permiso.' }, fabrica: { n: 'Fábrica GENERIK', d: 'Bandas, prensas y trituradoras.' },
};
export const ORDEN_ARENAS = ['callejon', 'popup', 'azotea', 'museo', 'estudio', 'panteon', 'cafe', 'rodeo', 'fabrica'];

export const LATA = {
  serigrafia: { n: 'Serigrafía', d: 'Tres gorras de un tirón.' }, tatuaje: { n: 'Tatuaje', d: 'Marca a un rival y lo sigue.' }, tinta: { n: 'Tinta', d: 'Revienta en un charco que resbala y explota.' },
  grafiti: { n: 'Grafiti', d: 'Deja una barda pintada a su paso.' }, bordado: { n: 'Bordado', d: 'Un parche que aguanta un golpe.' }, sticker: { n: 'Sticker', d: 'Una calcomanía que muerde al que pasa.' },
};

/** Letrero del KO: lo que se grita en pantalla. */
export const CAUSA = {
  gorrazo: '¡Gorrazo!', deRegreso: '¡De regreso!', deBanda: '¡De banda!', teLaRegreso: '¡Te la regreso!', zaz: '¡Zaz!', zap: '¡Zap!', splash: '¡Splash!', tiraje: '¡Triple tiraje!', vacio: '¡Al vacío!', drop: '¡Le cayó el drop!', embestida: '¡Embestida!', prensa: '¡Planchado!', trituradora: '¡Hecho confeti!', lata: '¡Tronó!', sello: '¡Sellado!', jefe: '¡Fuera!', mordida: '¡Mordida!', truena: '¡Le tronó cerca!', tiempo: '¡Se acabó!',
};
export const DIFICULTAD = { facil: { n: 'Tranqui', d: 'Para agarrar la onda' }, normal: { n: 'Normal', d: 'Da pelea' }, dificil: { n: 'Dura', d: 'Rebota y regresa gorras' }, experto: { n: 'Leyenda', d: 'No falla casi nada' } };
export const REGLAS = {
  suddenDeath: { n: 'Muerte súbita', d: 'A los 20 segundos se cierran las cortinas.' }, powerUps: { n: 'Latas de técnica', d: 'Caen latas con tiros especiales.' }, shove: { n: 'Empujón', d: 'Sin gorra, tu golpe empuja.' }, deflectReturn: { n: 'Regresar gorras', d: 'Un golpe a tiempo devuelve la gorra.' },
  cartas: { n: 'Cartas locas', d: 'Quien va perdiendo escoge qué cambia en la siguiente ronda.' }, banqueta: { n: 'La banqueta', d: 'Si te sacan, avientas globos de pintura desde la orilla.' },
};
/** Reglas que solo existen en algunos modos y cómo vienen de fábrica. gente = jugadores mínimos. */
export const REGLA_EN = { cartas: { modos: { gorrazo: true, equipos: false, lata: false } }, banqueta: { modos: { gorrazo: true, equipos: true, lata: true }, gente: 3 } };
export const reglaDeFabrica = (k, modo) => (REGLA_EN[k] ? REGLA_EN[k].modos[modo] === true : true);
export const RARO = { comun: 'Común', rara: 'Rara', epica: 'Épica', legendaria: 'Legendaria' };
/** Lo mismo para lo que es «el»: un rastro. */
export const RARO_M = { comun: 'Común', rara: 'Raro', epica: 'Épico', legendaria: 'Legendario' };
export const CONSEJOS = [
  'Si ya vas cayendo al hueco, un dash a tiempo te salva.', 'La gorra también pega de regreso. Ponte del otro lado del rival.', 'Deja apretado para cargar: la gorra vuela más lejos y más rápido.', 'Sin gorra no estás perdido: tu golpe empuja al vacío.', 'Un golpe justo antes del impacto le regresa la gorra a su dueño.',
  'Las latas brillan dos segundos antes de desaparecer.', 'Rebota la gorra en la pared: «de banda» no se la espera nadie.', 'El dash atrapa tu gorra desde más lejos.', 'En el Barrio Spooky, los portales del mismo color están conectados.', 'Con el parche de Bordado aguantas un gorrazo completo.',
  'En la Cascarita, carga la gorra para sacar un cañonazo. Al regresar, también jala el balón.', 'En la Cascarita, tumba a quien cuida la portería y tira: tarda unos segundos en levantarse.',
];
