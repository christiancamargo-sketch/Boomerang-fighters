// ─────────────────────────────────────────────────────────────
// CATÁLOGO DE ROPA. Solo datos: el dibujo vive en render/telas.js.
// «real»: existe en www.inkcap.com.mx (precio en MXN, revisado el 23-dic-2026).
// corte: 'oversize' = hombro caído, manga al codo y largo a la cadera (250 g); sin corte = regular (180 g). En «spooky» la ficha no lo dice: por confirmar.
// rareza: comun | rara | epica | legendaria. gotas: precio en el juego.
// ─────────────────────────────────────────────────────────────
import { RASTRO } from './rastros.js';

export const TIENDA = 'https://www.inkcap.com.mx/tienda';
/** Página de una prenda real en la tienda (`real.liga` es su dirección allá). */
export const paginaDe = (p) => (p?.real?.liga ? `https://www.inkcap.com.mx/producto/${p.real.liga}` : TIENDA);

export const PLAYERAS = [
  { id: 'basic-negra', nombre: 'Negra Logo INKCAP', tela: '#17171a', real: { precio: 299, liga: 'negra-logo-inkcap' }, rareza: 'comun', gotas: 0, arte: 'basic', tinta: '#f4f2ec', desc: 'La de todos los días. Logo al pecho y otro más grande atrás.' },
  { id: 'basic-blanca', nombre: 'Blanca Logo INKCAP', tela: '#f3f1ea', rareza: 'comun', gotas: 150, arte: 'basic', tinta: '#141416', desc: 'Logo al pecho y logo grande atrás.' },
  { id: 'cabra', nombre: 'Bapho-heart', tela: '#17171a', real: { precio: 349, liga: 'bapho-heart', artista: 'Chava Chavs' }, rareza: 'epica', gotas: 600, arte: 'cabra', desc: 'Cadena, corazón y cuatro cuernos.' },
  { id: 'cafeina', nombre: 'La Cafeína me Domina', tela: '#f6f4ee', real: { precio: 449, liga: 'la-cafeina-me-domina', artista: 'Jotch' }, corte: 'oversize', rareza: 'epica', gotas: 600, arte: 'cafeina', desc: 'Un café más y ya. Bueno, dos.' },
  { id: 'mandala', nombre: 'Geometría Sagrada', tela: '#5a555b', real: { precio: 449, liga: 'geometria-sagrada', artista: 'Alien Inkspiral' }, corte: 'oversize', rareza: 'epica', gotas: 600, arte: 'mandala', luce: 1, desc: 'Diez pétalos, trazo de tatuaje.' },
  { id: 'spooky', nombre: 'Bubble Gum Pink', tela: '#c07ec4', real: { precio: 449, liga: 'bubble-gum-pink', artista: 'Joann Spooky' }, corte: 'oversize', rareza: 'epica', gotas: 600, arte: 'spooky', luce: 1, desc: 'Rosa, cuernitos y letras que escurren.' },
  { id: 'lienzo', nombre: 'En Blanco', tela: '#f7f4ec', rareza: 'comun', gotas: 0, arte: 'nada', desc: 'Todavía no la dibuja nadie.' },
  { id: 'neon', nombre: 'Neón', tela: '#131316', rareza: 'rara', gotas: 300, arte: 'neon', tinta: '#ccff00', desc: 'Se ve hasta con la luz apagada.' },
  { id: 'registro', nombre: 'Fuera de Registro', tela: '#f3f1ea', rareza: 'rara', gotas: 300, arte: 'registro', desc: 'Tres tintas que nunca cayeron en su lugar.' },
  { id: 'huesitos', nombre: 'Huesitos', tela: '#1b1a22', rareza: 'rara', gotas: 320, arte: 'huesitos', desc: 'Radiografía oficial de la crew.' },
  { id: 'sarape', nombre: 'Sarape', tela: '#b3202c', rareza: 'rara', gotas: 350, arte: 'sarape', desc: 'Todos los colores, ninguna disculpa.' },
  { id: 'tintazo', nombre: 'Tintazo', tela: '#f3f1ea', rareza: 'rara', gotas: 280, arte: 'tintazo', desc: 'Le tocó el gorrazo de cerca.' },
  { id: 'crew', nombre: 'La Crew 01', tela: '#0f3d36', rareza: 'comun', gotas: 180, arte: 'crew', tinta: '#f4f2ec', desc: 'Jersey del equipo.' },
  { id: 'rayas', nombre: 'Rayas', tela: '#f3f1ea', rareza: 'comun', gotas: 120, arte: 'rayas', tinta: '#cc1111', desc: 'Clásica de barrio.' },
  { id: 'puntadas', nombre: 'Puntadas', tela: '#2f3f8f', rareza: 'rara', gotas: 260, arte: 'puntadas', desc: 'Remendada a mano, con cariño.' },
  { id: 'generik', nombre: 'GENERIK', tela: '#a9a7a0', rareza: 'comun', gotas: null, arte: 'generik', desc: 'Diseñado por nadie.', historia: true },
];

export const GORRAS = [
  { id: 'inkcap-negra', nombre: 'Snapback Negra', tela: '#1a1a1d', bajo: '#1f6b43', puff: '#f7f6f2', parche: true, real: { precio: 499, liga: 'gorra-inkcap-negroblanco' }, rareza: 'rara', gotas: 300, desc: 'Bordado en relieve, reverso verde.' },
  { id: 'inkcap-roja', nombre: 'Snapback Roja', tela: '#c4122c', puff: '#f7f6f2', parche: true, real: { precio: 499, liga: 'gorra-inkcap-rojoblanco' }, rareza: 'rara', gotas: 300, desc: 'La que se ve desde la otra banqueta.' },
  { id: 'inkcap-azul-rey', nombre: 'Snapback Azul Rey', tela: '#1f3fae', puff: '#f7f6f2', parche: true, real: { precio: 499, liga: 'gorra-inkcap-azul-reyblanco' }, rareza: 'rara', gotas: 300, desc: 'Azul de los que no se despintan.' },
  { id: 'inkcap-azul-marino', nombre: 'Snapback Azul Marino', tela: '#1d2342', puff: '#f7f6f2', parche: true, real: { precio: 499, liga: 'gorra-inkcap-azul-marinoblanco' }, rareza: 'rara', gotas: 300, desc: 'Seria, pero pega igual.' },
  { id: 'inkcap-gris', nombre: 'Snapback Gris', tela: '#56555b', bajo: '#1f6b43', puff: '#f7f6f2', parche: true, real: { precio: 499, liga: 'gorra-inkcap-grisblanco' }, rareza: 'rara', gotas: 300, desc: 'Combina con todo, perdona a nadie.' },
  { id: 'inkcap-jaspe', nombre: 'Snapback Jaspe', tela: '#aaa8a6', jaspe: true, puff: '#4c4f5e', parche: true, real: { precio: 499, liga: 'gorra-inkcap-jaspegris' }, rareza: 'rara', gotas: 300, desc: 'Tela jaspeada, bordado oscuro.' },
  { id: 'lienzo', nombre: 'En Blanco', tela: '#f4f1e8', bajo: '#d9d5c8', rareza: 'comun', gotas: 0, desc: 'Lista para que la rayes.' },
  { id: 'neon', nombre: 'Neón', tela: '#141417', visera: '#ccff00', puff: '#ccff00', rareza: 'epica', gotas: 500, desc: 'Para que la vean venir.' },
  { id: 'cuadros', nombre: 'Cuadros', tela: '#f3f1ea', dibujo: 'cuadros', visera: '#141417', emblema: { txt: '01', color: '#cc1111', borde: '#fff' }, rareza: 'comun', gotas: 120, desc: 'Bandera de meta en la cabeza.' },
  { id: 'flamas', nombre: 'Flamas', tela: '#17161a', dibujo: 'flamas', visera: '#17161a', rareza: 'rara', gotas: 260, desc: 'Va más rápido. (No va más rápido.)' },
  { id: 'chorreada', nombre: 'Chorreada', tela: '#ff4fa3', dibujo: 'chorreo', visera: '#2a1030', bajo: '#ff4fa3', rareza: 'rara', gotas: 260, desc: 'Pintura fresca, no tocar.' },
  { id: 'camuflaje', nombre: 'Camuflaje', tela: '#4e5a3a', dibujo: 'camuflaje', visera: '#2d3524', emblema: { txt: 'INK', color: '#e9e3cf' }, rareza: 'rara', gotas: 220, desc: 'Nadie te ve. Todos ven la gorra.' },
  { id: 'sarape', nombre: 'Sarape', tela: '#b3202c', dibujo: 'sarape', visera: '#17171a', rareza: 'epica', gotas: 450, desc: 'Fiesta en seis paneles.' },
  { id: 'cafe', nombre: 'Taza Manchada', tela: '#efe4d0', dibujo: 'cafe', visera: '#5a3420', emblema: { txt: 'CAFÉ', color: '#5a3420' }, rareza: 'rara', gotas: 240, desc: 'Aquí se apoyó una taza.' },
  { id: 'estrellas', nombre: 'Noche', tela: '#1a1440', dibujo: 'estrellas', visera: '#6a4bff', emblema: { txt: '✦', color: '#ffe27a' }, rareza: 'rara', gotas: 260, desc: 'Para ver platillos desde la azotea.' },
  { id: 'cuernitos', nombre: 'Cornuda', tela: '#1b1a1f', dibujo: 'cuernos', visera: '#ff9a1f', rareza: 'epica', gotas: 480, desc: 'Con cuernos bordados a los lados.' },
  { id: 'dorada', nombre: 'La Dorada', tela: '#e8b019', visera: '#e8b019', bajo: '#a87708', puff: '#fff3c4', metal: true, rareza: 'legendaria', gotas: null, desc: 'Solo para quien ganó la Copa INKCAP.' },
  { id: 'generik', nombre: 'GENERIK', tela: '#a9a7a0', visera: '#93918a', emblema: { txt: 'GENERIK', color: '#4a4a4c' }, rareza: 'comun', gotas: null, historia: true, desc: 'Talla única. Le queda mal a todos.' },
];

const idx = (l) => Object.fromEntries(l.map((x) => [x.id, x]));
export const PLAYERA = idx(PLAYERAS), GORRA = idx(GORRAS);
/** Todo lo que se consigue con gotas, por tipo. */
export const PRENDA = { gorras: GORRA, playeras: PLAYERA, rastros: RASTRO };
