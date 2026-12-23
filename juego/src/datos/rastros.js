// ─────────────────────────────────────────────────────────────
// RASTROS: lo que suelta tu gorra cuando vuela y lo que truena cuando pega.
// Solo datos: el dibujo vive en render/rastros.js. Es puro adorno: no cambia
// ni la velocidad ni el alcance, y la cinta conserva SIEMPRE el color del
// jugador para que se sepa de quién es la gorra.
//   dibujos: qué suelta · colores: 'jugador' o lista · paso: metros entre una y otra
//   tam: metros · vida: segundos · cae: gravedad (+ baja, − sube) · abre: cuánto se riega a los lados
//   gira: vueltas · brilla: 0–1 aditivo · luz: intensidad · remate: cuántas truenan con el gorrazo
// rareza: comun | rara | epica | legendaria. gotas: precio en el juego (null = solo de premio).
// ─────────────────────────────────────────────────────────────
export const RASTROS = [
  { id: 'tinta', nombre: 'Pura Tinta', rareza: 'comun', gotas: 0, desc: 'La gorra pasa y el color se queda tantito.' },
  { id: 'gis', nombre: 'Gis', rareza: 'comun', gotas: 150, desc: 'Polvo de banqueta recién rayada.', dibujos: ['gis', 'gis', 'punto'], colores: ['#ffffff', '#f3f1ea', 'jugador'], paso: .34, tam: .30, vida: .62, cae: -.4, abre: .5, gira: 1, crece: 1.7, al: .75, remate: 16 },
  { id: 'chorreo', nombre: 'Chorreada', rareza: 'comun', gotas: 200, desc: 'Va goteando tu color. Trapea quien pierda.', dibujos: ['gota', 'gota', 'punto'], colores: ['jugador'], paso: .36, tam: .23, vida: .60, cae: 9, abre: .5, crece: .8, remate: 18 },
  { id: 'pixel', nombre: '8 Bits', rareza: 'rara', gotas: 300, desc: 'De cuando las gorras tenían cuatro colores.', dibujos: ['pixel', 'pixel', 'marciano'], colores: ['#19c8ff', '#ff2f87', '#ccff00', '#ffffff'], paso: .36, tam: .24, vida: .55, cae: 0, abre: .7, crece: .5, remate: 20 },
  { id: 'cafe', nombre: 'Recién Hecho', rareza: 'rara', gotas: 300, desc: 'Vapor, granos y cero sueño.', dibujos: ['vapor', 'grano', 'vapor'], colores: ['#fff6e6', '#8a4f2a', '#fff6e6'], pares: true, paso: .40, tam: .30, vida: .70, cae: -1.4, abre: .4, gira: .6, crece: 1.3, remate: 18 },
  { id: 'estrellas', nombre: 'Estrellado', rareza: 'rara', gotas: 350, desc: 'Las mismas que ve a quien le pegas.', dibujos: ['estrella', 'estrella', 'destello'], colores: ['#ffe27a', '#ffffff', '#ffc52e'], paso: .38, tam: .27, vida: .62, cae: 1.5, abre: .9, gira: 2, crece: .4, luz: 1.25, remate: 18 },
  { id: 'notas', nombre: 'Sonidero', rareza: 'rara', gotas: 350, desc: '¡Un saludo para quien se deje pegar!', dibujos: ['nota', 'corchea', 'nota'], colores: ['#ff4fa3', '#19c8ff', '#ffd34d', '#ffffff'], paso: .52, tam: .36, vida: .78, cae: -1.6, abre: .8, gira: .35, crece: 1.1, remate: 14 },
  { id: 'papel', nombre: 'Papel Picado', rareza: 'epica', gotas: 500, desc: 'Donde pega hay fiesta.', dibujos: ['papel', 'papelillo', 'papel'], colores: ['#ff2f87', '#19c8ff', '#ffc52e', '#7a3cff', '#22c55e', '#ff6b1a'], paso: .36, tam: .31, vida: .85, cae: 2.6, abre: 1.2, gira: .8, crece: .9, voltea: true, remate: 24 },
  { id: 'flamas', nombre: 'Lumbre', rareza: 'epica', gotas: 550, desc: 'No quema. Tantito sí.', dibujos: ['flama', 'flama', 'punto'], colores: ['#ff7a1a', '#ffc52e', '#ff3b1a'], paso: .24, tam: .40, vida: .42, cae: -3.2, abre: .5, gira: .15, crece: .2, brilla: .75, luz: 1.35, remate: 22 },
  { id: 'cempasuchil', nombre: 'Cempasúchil', rareza: 'epica', gotas: 600, desc: 'Para que nadie se pierda de regreso.', dibujos: ['petalo', 'flor', 'petalo', 'petalo'], colores: ['#ff9a1f', '#ffb52e', '#ff7a1a'], paso: .34, tam: .32, vida: .90, cae: 1.8, abre: 1, gira: 1.2, crece: .8, voltea: true, remate: 24 },
  { id: 'rayo', nombre: 'Toque', rareza: 'epica', gotas: 650, desc: 'Como los de la cantina, pero volando.', dibujos: ['rayo', 'rayo', 'destello'], colores: ['#8fe8ff', '#ffffff', '#c9a6ff'], paso: .30, tam: .46, vida: .24, cae: 0, abre: .7, gira: 3, crece: .9, brilla: .85, luz: 1.8, remate: 20 },
  { id: 'calaveritas', nombre: 'Calaveritas', rareza: 'legendaria', gotas: 900, desc: 'Salen riéndose. Regresan riéndose más.', dibujos: ['calavera', 'destello', 'calavera'], colores: ['#ffffff', '#ff4fa3', '#f6f4ee', '#19c8ff'], paso: .50, tam: .37, vida: .80, cae: -1.1, abre: .8, gira: .25, crece: .9, remate: 18 },
  { id: 'oro', nombre: 'Hoja de Oro', rareza: 'legendaria', gotas: null, desc: 'Solo para quien llegó al nivel 40.', dibujos: ['hoja', 'destello', 'hoja'], colores: ['#ffd34d', '#fff3c4', '#e8b019'], paso: .28, tam: .30, vida: .85, cae: 1.4, abre: 1, gira: 1.4, crece: .7, brilla: .35, luz: 1.6, voltea: true, remate: 28 },
];
export const RASTRO = Object.fromEntries(RASTROS.map((r) => [r.id, r]));
/** Uno al azar que no traiga nadie de la mesa: las visitas llegan estrenando (el de nivel 40 no se presta). */
export function rastroPrestado(usados = []) { const l = RASTROS.filter((r) => r.gotas > 0), q = l.filter((r) => !usados.includes(r.id)), de = q.length ? q : l; return de[Math.random() * de.length | 0].id; }
