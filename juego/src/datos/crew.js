// LA CREW: quién es quién. El modelo sale de recursos/modelos/personajes.
export const CREW = [
  { id: 'lienzo', nombre: 'Lienzo', apodo: 'El que falta por dibujar', tecnica: 'Boceto', playera: 'lienzo', gorra: 'lienzo', color: '#f4efe4', bio: 'Salió de fábrica sin diseño. Trae un lápiz en la oreja por si alguien se anima.', libre: true, girada: 0 },
  { id: 'osote', nombre: 'Osote', apodo: 'Pulmón de acero', tecnica: 'Grafiti', playera: 'basic-negra', gorra: 'inkcap-negra', color: '#c98a4b', bio: 'Pinta bardas desde cachorro. Nunca se quita el respirador, ni para comer.', libre: true, girada: 0 },
  { id: 'michi', nombre: 'Michi', apodo: 'Uñas y tinta', tecnica: 'Tatuaje', playera: 'spooky', gorra: 'inkcap-azul-marino', color: '#8f7bff', bio: 'Tatúa a mano alzada. Si parpadeas, ya terminó.', libre: true, girada: Math.PI },
  { id: 'gotita', nombre: 'Gotita', apodo: 'La derramada', tecnica: 'Tinta', playera: 'basic-blanca', gorra: 'inkcap-azul-rey', color: '#3f7bff', bio: 'Se cayó de un tintero y no ha dejado de correr.', libre: true, girada: .5 },
  { id: 'seri', nombre: 'Seri', apodo: 'Dos pasadas', tecnica: 'Serigrafía', playera: 'registro', gorra: 'inkcap-roja', color: '#ff5fa2', bio: 'Imprime todo dos veces, por si la primera no cayó en registro.', nivel: 2, girada: 0 },
  { id: 'zurci', nombre: 'Zurci', apodo: 'Costura fina', tecnica: 'Bordado', playera: 'puntadas', gorra: 'sarape', color: '#e0a33f', bio: 'Mitad retazo, mitad orgullo. El botón lo escogió Zurci.', nivel: 4, girada: 0 },
  { id: 'pegote', nombre: 'Pegote', apodo: 'Donde no lo llaman', tecnica: 'Sticker', playera: 'cafeina', gorra: 'flamas', color: '#ff5a3c', bio: 'Aparece pegado en postes, puertas y refris. Nadie sabe cómo entra.', historia: 'c4j', girada: Math.PI },
  { id: 'axo', nombre: 'Axo', apodo: 'De Xochimilco', tecnica: 'Acuarela', playera: 'tintazo', gorra: 'chorreada', color: '#ff8fae', bio: 'Si se le cae algo, le vuelve a crecer. La gorra no, esa la cuida.', nivel: 7, girada: 0 },
  { id: 'cabrito', nombre: 'Cabrito', apodo: 'Terco de nacimiento', tecnica: 'Bordado', playera: 'cabra', gorra: 'cuernitos', color: '#ff9a1f', bio: 'Tres ojos, cuatro patas de más y ninguna intención de quitarse.', historia: 'c5j', girada: Math.PI },
  { id: 'calaca', nombre: 'Calaquita', apodo: 'Puro hueso', tecnica: 'Sticker', playera: 'huesitos', gorra: 'neon', color: '#ff2f87', bio: 'Vino por la ofrenda y se quedó por la fiesta.', historia: 'c3j', girada: -.5 },
  { id: 'espiral', nombre: 'Espiral', apodo: 'No es de aquí', tecnica: 'Tatuaje', playera: 'mandala', gorra: 'estrellas', color: '#3ccf91', bio: 'Aterrizó buscando el centro de un mandala. Sigue buscando.', historia: 'c2j', girada: 0 },
  { id: 'generico', nombre: 'Don Genérico', apodo: 'Uno de uno', tecnica: 'Copia', playera: 'generik', gorra: 'generik', color: '#b7b4ab', bio: 'Copiaba porque nadie lo había dibujado. Ya tiene cara propia.', historia: 'c6j', girada: 0 },
];
export const PERSONAJE = Object.fromEntries(CREW.map((c) => [c.id, c]));

// Color de jugador: aro, rastro y HUD (paleta apta para daltonismo). Nunca en la ropa.
export const COLORES = [
  { nombre: 'Naranja', css: '#ff9f1a' }, { nombre: 'Celeste', css: '#4cc3ff' }, { nombre: 'Rosa', css: '#ff6fb5' }, { nombre: 'Limón', css: '#d7ff3a' },
  { nombre: 'Verde', css: '#1fd08a' }, { nombre: 'Morado', css: '#9d7bff' }, { nombre: 'Rojo', css: '#ff4b3e' }, { nombre: 'Blanco', css: '#f1f1f4' },
];
export const EQUIPOS = [{ nombre: 'Crew Tinta', css: '#4cc3ff' }, { nombre: 'Crew Neón', css: '#d7ff3a' }];
const NEON = EQUIPOS[1], GENERIK = { nombre: 'GENERIK', css: '#ff4b3e' };
/** En la historia, el equipo de enfrente son los GENERIK (nombre y color); en lo demás, la Crew Neón. */
export const rivales = (generik) => { EQUIPOS[1] = generik ? GENERIK : NEON; };
