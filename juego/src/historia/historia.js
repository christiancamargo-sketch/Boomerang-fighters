// ─────────────────────────────────────────────────────────────
// «LA TINTA MADRE»: capítulos, niveles, diálogos y viñetas.
// Los números de cada nivel viven en src/sim/niveles.js; aquí solo hay palabras.
// Diálogo: [quien, cara, texto]. quien = id de la crew, un jefe, 'tendero' o 'narrador'.
// ─────────────────────────────────────────────────────────────
export const TITULO = 'La Tinta Madre';

export const VOZ = {
  narrador: { nombre: '', color: '#f6f4ee' }, tendero: { nombre: 'La Tienda', color: '#ccff00' },
  borrabardas: { nombre: 'El Borrabardas', color: '#a9a7a0' }, zumbona: { nombre: 'La Zumbona', color: '#3ccf91' }, calcomania: { nombre: 'La Calcomanía', color: '#ff4fa3' },
  espresso: { nombre: 'Don Espresso', color: '#ff9a1f' }, cabra: { nombre: 'La Cabra Brava', color: '#ffb52e' }, copiadora: { nombre: 'La Copiadora', color: '#a9a7a0' }, don: { nombre: 'Don Genérico', color: '#b7b4ab' },
};

export const JEFES = {
  borrabardas: { nombre: 'El Borrabardas', linea: 'Trabaja de noche. Cobra por metro.', invita: 'Artista invitado: ninguno' },
  zumbona: { nombre: 'La Zumbona', linea: 'Nunca pregunta si duele.', invita: 'Tatuadora sin cita' },
  calaca: { nombre: 'La Calcomanía', linea: 'Se pega, se despega y se multiplica.', invita: 'Edición sin límite' },
  espresso: { nombre: 'Don Espresso', linea: 'Lleva quince años sin dormir.', invita: 'Barista residente' },
  cabra: { nombre: 'La Cabra Brava', linea: 'Pura cadena y puro coraje.', invita: 'Estrella del rodeo' },
  copiadora: { nombre: 'La Copiadora', linea: 'Dos por uno en originalidad.', invita: 'Departamento de ideas' },
  generico: { nombre: 'Don Genérico', linea: 'Director general de nada en particular.', invita: 'Diseñado por nadie' },
};

/** Letreros de las escenas (src/app/cine.js las actúa). txt: [[segundo, letrero], …]. La escena se entiende sin leerlos. */
export const INTRO = [
  { arte: 'tienda', txt: [[0, 'De día son muñecos de mostrador.'], [2.1, 'Cuando baja la cortina de INKCAP, despiertan. Casi todos.']] },
  { arte: 'tinta', txt: [[0, 'Cuidan la Tinta Madre. De ahí sale todo el color del barrio.'], [3.1, 'Se mira. No se toca.']] },
  { arte: 'lienzo', txt: [[0, 'Lienzo es el nuevo. Salió de fábrica en blanco.'], [4.4, 'Nadie se ha animado a dibujarle nada. Ni él.']] },
  { arte: 'robo', txt: [[0, 'La noche del gran drop se metió alguien de gris.'], [2.6, 'Se hizo el maniquí.'], [6.2, 'Y se llevó la Tinta Madre.']] },
  { arte: 'gris', txt: [[0, 'Sin ella, el barrio se quedó sin color.'], [3.3, 'Alguien tenía que ir. Lienzo se acomodó la gorra.']] },
];
export const FINAL = [
  { arte: 'mascara', txt: [[0, 'Se le cayó la etiqueta.'], [3, 'Y no había un monstruo. Estaba en blanco, como Lienzo.']] },
  { arte: 'plumon', txt: [[0, '—A mí nunca me dibujó nadie. ¿A ti no te da pena?'], [3.2, '—Me da curiosidad. Ten.']] },
  { arte: 'cara', txt: [[0, 'La primera línea le salió chueca.'], [3.1, 'Pero era suya.']] },
  { arte: 'color', txt: [[0, 'Regresó la Tinta Madre y pidió perdón, barda por barda.'], [2.6, 'El barrio amaneció de todos los colores.']] },
  { arte: 'crew', txt: [[0, '¡Foto del crew! Nadie se mueva.'], [3.9, 'Don Genérico salió movido. Es su favorita.'], [6, 'Y Lienzo por fin escogió su dibujo: el que tú le pongas.']] },
];

export const CAPITULOS = [
  { n: 0, id: 'c0', nombre: 'Se fue la luz', lugar: 'Pop-up Store', tinta: 'Prólogo', color: '#ccff00', arena: 'popup', gorra: null, lema: 'Aprende a no soltar la gorra.' },
  { n: 1, id: 'c1', nombre: 'Bardas grises', lugar: 'El callejón y la azotea', tinta: 'Tinta Grafiti', color: '#ff4b3e', arena: 'callejon', gorra: 'inkcap-roja', jefe: 'borrabardas', lema: 'Alguien está pintando el barrio de nada.' },
  { n: 2, id: 'c2', nombre: 'Pulso firme', lugar: 'Estudio Inkspiral', tinta: 'Tinta Tatuaje', color: '#3ccf91', arena: 'estudio', gorra: 'inkcap-negra', jefe: 'zumbona', lema: 'El mandala gira. Tú no te marees.' },
  { n: 3, id: 'c3', nombre: 'Pega de noche', lugar: 'Barrio Spooky y el museo', tinta: 'Tinta Sticker', color: '#ff4fa3', arena: 'panteon', gorra: 'inkcap-jaspe', jefe: 'calaca', lema: 'Las paredes te miran y además te siguen.' },
  { n: 4, id: 'c4', nombre: 'Un café más y ya', lugar: 'Café La Cafeína', tinta: 'Tinta Derramada', color: '#ff9a1f', arena: 'cafe', gorra: 'inkcap-azul-marino', jefe: 'espresso', lema: 'Bueno, dos.' },
  { n: 5, id: 'c5', nombre: 'La cabra tira al monte', lugar: 'Rodeo de la Cabra', tinta: 'Hilo Bordado', color: '#ffb52e', arena: 'rodeo', gorra: 'inkcap-gris', jefe: 'cabra', lema: 'Aquí el que se quita, pierde.' },
  { n: 6, id: 'c6', nombre: 'Diseñado por nadie', lugar: 'Fábrica GENERIK', tinta: 'Tinta Serigrafía', color: '#4cc3ff', arena: 'fabrica', gorra: 'inkcap-azul-rey', jefe: 'copiadora', lema: 'Talla única. Idea única. Ninguna.' },
];
export const capituloDe = (id) => CAPITULOS[+id[1]];

const L = 'lienzo', O = 'osote', M = 'michi', G = 'gotita', D = 'don';
export const NIVEL = {
  c0: { nombre: 'Primera noche', meta: 'Aprende lo básico con Osote',
    antes: [[O, 'normal', '¿Estás bien? Se fue la luz… y el color también.'], [L, 'susto', 'Yo ya estaba en blanco. A mí no se me nota.'], [O, 'normal', 'Mira arriba de tu cabeza. ¿Qué traes?'], [L, 'normal', '¿Una gorra?'], [O, 'feliz', 'Una gorra que siempre regresa. Ven, te enseño antes de que nos caigan encima.']],
    despues: [[O, 'feliz', 'Nada mal para tu primera noche.'], [G, 'susto', '¡Se están llevando las bardas! ¡Bueno, el color de las bardas!'], [O, 'enojo', 'Al callejón. Y no suelten la gorra.']] },

  c1n1: { nombre: 'Copias en la banqueta', meta: 'Vence a todas las copias', pista: 'Las copias se alistan antes de tirar. Hazte a un lado y contesta.',
    antes: [[G, 'susto', '¡Mira! ¡Son igualitos a nosotros, pero en feo!'], [M, 'enojo', 'Traen etiqueta: «GENERIK. Diseñado por nadie».'], [L, 'normal', '¿Alguien diseñó nadie?'], [M, 'enojo', 'No le busques. Tírales la gorra.']],
    despues: [[G, 'feliz', '¡Se arrugan como cartón!'], [M, 'normal', 'Son cartón.']] },
  c1n2: { nombre: 'Tiro de azotea', meta: 'Tira todas las dianas antes de que acabe el tiempo', pista: 'A las dianas de flecha doblada tírales por la pared.',
    antes: [[O, 'normal', 'Las dianas del techo marcan por dónde se fueron.'], [O, 'normal', 'Las que traen flecha doblada solo caen si la gorra rebota antes.'], [L, 'normal', '¿Y si me caigo?'], [O, 'feliz', 'No te caigas.']],
    despues: [[L, 'feliz', '¡Le di de rebote!'], [O, 'feliz', 'Dilo como si lo hubieras planeado.']] },
  c1n3: { nombre: 'La cubeta del maestro', meta: 'Cuida la cubeta hasta la última oleada', pista: 'Las cajas van directo a la cubeta. Túmbalas primero.',
    antes: [[G, 'normal', 'Es la última cubeta con color de toda la cuadra.'], [M, 'normal', 'Entonces van a venir por ella. ¿Oyen eso?'], [L, 'susto', 'Suena a… ¿cajas con patas?']],
    despues: [[G, 'feliz', '¡La cubeta está sana y salva!'], [O, 'susto', 'Guarden silencio. Se oye un rodillo.']] },
  c1j: { nombre: 'El Borrabardas', meta: 'Vence al Borrabardas', pista: 'De frente no le entra nada. Rodéalo, o deja que la gorra le pegue al volver.',
    antes: [['borrabardas', 'enojo', 'Orden de trabajo 4,502: barda con dibujo. Se corrige.'], [O, 'enojo', 'Esa barda la pintó mi abuelo.'], ['borrabardas', 'enojo', 'Y quedó muy bonita. Gris va a quedar igual que las demás.'], [L, 'enojo', 'No es un error. Es un dibujo.'], [M, 'normal', 'De frente trae el rodillo. La espalda la trae al aire.']],
    despues: [['borrabardas', 'triste', 'Tantos años borrando… y nunca vi ninguna completa.'], [L, 'normal', 'Esta la puedes ver. Ya no la borres.'], [O, 'feliz', '¡La Tinta Grafiti! Miren la calle: ya regresó el rojo.']] },

  c2n1: { nombre: 'Gotas en espiral', meta: 'Junta las gotas de tinta', pista: 'El mandala da vueltas contigo encima. Camina a favor, no en contra.',
    antes: [[M, 'feliz', 'Bienvenidos a mi estudio favorito. No pisen el mandala.'], [L, 'normal', 'Estamos parados en el mandala.'], [M, 'normal', 'Entonces no se mareen.']],
    despues: [[M, 'feliz', 'Con esto alcanza para un brazo completo.'], [G, 'normal', '¿De quién?']] },
  c2n2: { nombre: 'Gris en aerosol', meta: 'Vence a todos los GENERIK', pista: 'Los del aerosol solo llegan de cerquita. Tírales de lejos.',
    antes: [['espiral', 'normal', 'Saludos. Busco el centro del mandala.'], [L, 'susto', '¿Quién eres?'], ['espiral', 'normal', 'Uno que lleva mucho dando vueltas. Cuidado: esos de atrás rocían.']],
    despues: [['espiral', 'feliz', 'Limpio. Casi encuentro el centro. Se movió.']] },
  c2n3: { nombre: 'Mano contra mano', meta: 'Derrota a tus clones grises', pista: 'Un golpe a tiempo le regresa su gorra al clon.',
    antes: [[L, 'susto', 'Ese soy yo.'], [M, 'normal', 'Ese quisiera ser tú. Fíjate: no trae nada propio.'], [L, 'triste', 'Yo tampoco traigo nada.'], [M, 'normal', 'Todo el mundo empieza copiando. Lo feo es quedarse ahí.']],
    despues: [[L, 'normal', 'Tiraba igual que yo.'], [M, 'feliz', 'Igual que tú ayer. Hoy tiraste distinto.']] },
  c2j: { nombre: 'La Zumbona', meta: 'Vence a La Zumbona', pista: 'Cuando clava la aguja se atora un momento. Ahí, con todo.',
    antes: [['zumbona', 'enojo', 'Bzzz… ¿traen cita?'], [M, 'normal', 'Venimos por la tinta.'], ['zumbona', 'enojo', 'Aquí se tatúa código de barras. Es rápido y a todos les queda igual.'], [M, 'enojo', 'Un tatuaje que le queda igual a todos se llama etiqueta.'], [L, 'susto', '¡Va a clavar la aguja!'], [M, 'feliz', 'Que la clave. Luego no la puede sacar.']],
    despues: [['zumbona', 'triste', 'Bz… antes hacía flores. Me pidieron que ya no.'], [M, 'feliz', 'Vente con nosotros. A mí me urgen flores.'], ['espiral', 'feliz', '¡Encontré el centro! Estaba donde se paró Lienzo.']] },

  c3n1: { nombre: 'Carrito de stickers', meta: 'Acompaña al carrito hasta el otro lado', pista: 'El carrito solo avanza si vas cerca y nadie le estorba.',
    antes: [['calaca', 'feliz', '¡Pásenle, que la noche es joven y yo ni piel tengo!'], [G, 'feliz', '¿Qué traes en el carrito?'], ['calaca', 'normal', 'Stickers. Los últimos con pegamento de verdad. Acompáñenme, que hay mirones.']],
    despues: [['calaca', 'feliz', 'Llegó enterito. ¡Les invito un sticker!'], [L, 'normal', '¿Dónde está el mío?'], ['calaca', 'risa', 'Lo traes pegado en la espalda.']] },
  c3n2: { nombre: 'No tocar las obras', meta: 'Tira todas las dianas del museo', pista: 'El láser avisa antes de pasar. Cruza cuando ya pasó.',
    antes: [[O, 'normal', 'Es un museo. Se camina despacio y no se corre.'], [G, 'normal', '¿Y las gorras?'], [O, 'feliz', 'Las gorras sí corren. Cuidado con el láser.']],
    despues: [[L, 'normal', 'Había un marco vacío.'], [O, 'normal', '¿Y qué viste?'], [L, 'normal', 'No sé. Me vi yo.']] },
  c3n3: { nombre: 'De frente no', meta: 'Vence a todos los GENERIK', pista: 'Los de tapa se cubren de frente. Que la gorra les llegue de regreso.',
    antes: [[M, 'enojo', 'Estos traen tapa. De frente no les entra nada.'], [L, 'normal', '¿Y por atrás?'], [M, 'feliz', 'Por eso la gorra regresa, corazón.']],
    despues: [['calaca', 'feliz', '¡Les pegaron por la espalda! Digo… con mucho estilo.']] },
  c3j: { nombre: 'La Calcomanía', meta: 'Despega a La Calcomanía', pista: 'Cuando se parte en calquitas, primero van las chiquitas.',
    antes: [['calcomania', 'risa', '¡Pega! ¡Pega! ¡Repite!'], ['calaca', 'enojo', 'Ese era un sticker mío. Lo hice una noche, con mucho cariño.'], ['calcomania', 'enojo', '¡Y ya somos diez mil! ¡Todos iguales! ¡Todos pegados!'], ['calaca', 'enojo', 'De los míos solo hice uno. Despéguenle a los chiquitos y se queda sin pegamento.']],
    despues: [['calcomania', 'triste', 'Ya… ya me despego…'], ['calaca', 'feliz', 'Quédate aquí. En esta pared siempre hay lugar para uno.'], [G, 'feliz', '¡La Tinta Sticker! ¡Ya hay rosa otra vez!']] },

  c4n1: { nombre: 'Se tiró el café', meta: 'Junta las gotas antes de que se sequen', pista: 'Hoy resbala todo el piso. Suéltate antes de llegar a la gota y deja que te lleve.',
    antes: [[G, 'feliz', '¡HUELE A CAFÉ! ¡YA TOMÉ TRES! ¡BUENO, OCHO!'], [O, 'susto', 'Quítenle la taza. ¿Y el piso por qué brilla?'], [G, 'feliz', '¡LO TRAPEÉ! ¡CON CAFÉ! ¡SEIS VECES!'], [O, 'susto', 'Nadie va a poder frenar.']],
    despues: [[G, 'normal', '…ya se me pasó.'], [G, 'triste', '¿Queda café?']] },
  c4n2: { nombre: 'La última taza', meta: 'Cuida la taza hasta la última oleada', pista: 'El dron se para arriba de ti antes de sellar. Muévete y tírale.',
    antes: [['pegote', 'risa', 'Psst. Acá, en la servilleta.'], [L, 'susto', '¿Cómo entraste?'], ['pegote', 'feliz', 'Nunca salí. Ahí vienen los drones; traen un sello así de grande.']],
    despues: [['pegote', 'feliz', 'Ni una gota al piso. Bueno, una, pero esa me la tomé.']] },
  c4n3: { nombre: 'Doble carga', meta: 'Derrota a tus clones, que ahora aprendieron', pista: 'Este clon esquiva. Tírale justo después de que él tire.',
    antes: [[L, 'normal', 'Otra vez yo. Pero este esquiva.'], [M, 'normal', 'Copió lo de ayer. ¿Qué vas a hacer tú hoy?'], [L, 'enojo', 'Algo que no me ha visto hacer.']],
    despues: [[L, 'feliz', '¡Le hice una de tres bandas!'], [M, 'susto', '¿Eso fue a propósito?'], [L, 'risa', 'Dilo como si sí.']] },
  c4j: { nombre: 'Don Espresso', meta: 'Vence a Don Espresso', pista: 'Pégale a las válvulas hasta que se destape. Entonces sí, a la olla.',
    antes: [['espresso', 'enojo', '¡SIGUIENTE! ¡SIGUIENTE! ¡SIGUIENTE!'], ['pegote', 'susto', 'No parpadea. Lleva quince años sin parpadear.'], ['espresso', 'enojo', '¡GENERIK pide dos mil cafés iguales por hora! ¡NO HAY TIEMPO DE QUE SEPAN!'], [G, 'enojo', '¡RETIRE LO DICHO!'], ['pegote', 'normal', 'Las válvulas. Destápenle las válvulas y se le baja lo hervido.']],
    despues: [['espresso', 'triste', 'Uf… ¿qué hora es? ¿Qué AÑO es?'], [G, 'feliz', 'La hora de sentarse. Yo invito.'], ['pegote', 'feliz', 'La Tinta Derramada. Y yo me pego a su equipo. Literal.']] },

  c5n1: { nombre: 'Arriba el telón', meta: 'Aguanta todas las oleadas del ruedo', pista: 'La cabra de fierro también atropella a los GENERIK. Pónselos enfrente.',
    antes: [['cabrito', 'enojo', 'De aquí no me quito.'], [L, 'normal', 'Nadie te dijo que te quitaras.'], ['cabrito', 'enojo', 'Por si acaso.'], [O, 'normal', 'Fíjense en la cabra de fierro: avisa, rasca… y luego pasa.']],
    despues: [['cabrito', 'feliz', 'Me caen bien. No se quitan.']] },
  c5n2: { nombre: 'La bola de estambre', meta: 'Gánales la cascarita a los GENERIK: a tres goles', pista: 'Una gorra cargada es un tiro. Y si tumbas a quien defiende, la portería se queda sola.',
    antes: [['zurci', 'triste', 'Se llevaron mi bola de estambre. La grande.'], [D, 'normal', 'La regresamos si nos ganan. Nuestro reglamento dice que no nos ganan.'], ['cabrito', 'enojo', '¿A cuántos goles?'], [L, 'feliz', 'A tres. Tú y yo contra las copias.'], ['cabrito', 'feliz', 'Yo defiendo. De ahí sí no me quito.']],
    despues: [['zurci', 'feliz', 'Quedó un poco pateada. Mejor: ya tiene historia.'], ['cabrito', 'feliz', '¿Vieron? No me quité.'], [L, 'risa', 'Cabrito, te vi correr hasta la otra portería.'], ['cabrito', 'enojo', 'La portería se me acercó.']] },
  c5n3: { nombre: 'Tiro al blanco', meta: 'Tira todas las dianas de la feria', pista: 'La gorrotota barre parejo. Espera a que dos dianas se crucen y tira una sola vez.',
    antes: [['zurci', 'feliz', 'Les cosí gorras de feria. Talla: sí.'], [G, 'susto', '¡Me queda de sombrilla!'], ['cabrito', 'normal', 'El que tire todas las dianas se lleva el premio.'], [G, 'feliz', '¿Cuál es el premio?'], ['cabrito', 'normal', 'Que no me quite.']],
    despues: [['cabrito', 'feliz', 'Está bien. Me hago tantito para allá.'], [M, 'susto', 'Se movió. ¡Se movió!']] },
  c5j: { nombre: 'La Cabra Brava', meta: 'Haz que La Cabra Brava choque', pista: 'Párate frente a un barril y quítate a tiempo. Se estrella sola.',
    antes: [['cabrito', 'triste', 'Es mi hermana. Antes era de carne y hueso. Bueno, de estambre.'], ['cabra', 'enojo', '¡MEEEEH!'], ['cabrito', 'enojo', 'Le pusieron cadena y motor. Hagan que se estrelle: con el golpe se le afloja.'], [L, 'enojo', 'Vamos a soltarla.']],
    despues: [['cabra', 'normal', '…meh.'], ['cabrito', 'feliz', 'Dice que gracias. Y que se cansó de dar vueltas para otros.'], ['zurci', 'feliz', '¡El Hilo Bordado! Con esto le coso la cadena… de adorno.']] },

  c6n1: { nombre: 'Banda sin fin', meta: 'Recupera la tinta de las bandas', pista: 'Las bandas te llevan. Úsalas para correr más rápido.',
    antes: [[D, 'normal', 'Bienvenidos a GENERIK. Tome un número. Todos los números son el mismo.'], [L, 'enojo', '¿Dónde está la Tinta Madre?'], [D, 'normal', 'Diluida. Rinde más. Con una gota hago un millón de cosas que a nadie le importan.']],
    despues: [['seri', 'enojo', 'Esa tinta la conozco. La conozco. Es de primera pasada.']] },
  c6n2: { nombre: 'Control de calidad', meta: 'Vence a todos los GENERIK', pista: 'Las prensas no preguntan: también aplastan a los GENERIK.',
    antes: [['seri', 'normal', 'Las prensas bajan en orden. Cuenten. Cuenten.'], [O, 'normal', '¿Siempre dices todo dos veces?'], ['seri', 'normal', 'Por si la primera no cae en registro.']],
    despues: [[D, 'enojo', '¿Quién autorizó que se divirtieran?']] },
  c6n3: { nombre: 'Todos contra ti', meta: 'Derrota a los clones, de dos en dos', pista: 'No pelees con los dos. Pon un estorbo en medio y ve por uno.',
    antes: [[D, 'normal', 'Te estudié, Lienzo. No tienes nada. Eres el producto perfecto.'], [L, 'triste', '…'], [M, 'enojo', 'Oye. ¿Quién nos trajo hasta aquí?'], [L, 'enojo', 'Yo. Con una gorra en blanco y muchas ganas.']],
    despues: [[L, 'normal', 'No estoy vacío. Estoy por dibujarse.'], [D, 'enojo', 'Eso… eso no viene en el catálogo.']] },
  c6j: { nombre: 'Don Genérico', meta: 'Apaga La Copiadora y enfrenta a Don Genérico', pista: 'La Copiadora se abre cuando imprime. A Don Genérico, búscale la espalda.',
    antes: [[D, 'normal', 'Mi Copiadora los va a dejar en blanco y negro.'], ['copiadora', 'normal', 'Bip. Imprimiendo: crew, borrador, mil tantos.'], ['seri', 'enojo', 'Las copias salen por las bandejas. ¡A las bandejas! ¡A las bandejas!'], [L, 'enojo', 'Regrésanos el color.'], [D, 'enojo', 'Nadie me dibujó a mí. ¿Por qué ustedes sí?']],
    despues: [[D, 'susto', '¡No me vean! ¡Sin la etiqueta no me vean!'], [M, 'normal', 'Ya te vimos.'], [D, 'triste', 'Pues ya. Ándenle, búrlense.']] },
};

/**
 * Lo que Osote explica en cada paso. {mover} {lanzar} {dash} {golpe} se cambian por los botones reales.
 * tactil / mando: { d, k } cuando ahí se hace distinto (k = lo que dice el botón en ese momento).
 */
export const TUTORIAL = {
  mover: { t: 'Muévete', d: 'Pisa las marcas del piso.', ayuda: '{mover}', tactil: { d: 'Pon el pulgar izquierdo donde quieras y arrastra. Pisa las marcas.' } },
  lanzar: { t: 'Lanza la gorra', d: 'Apunta con el ratón. Déjalo apretado y sale más fuerte.', ayuda: '{lanzar}', tactil: { d: 'Un toque y sale. Arrastra el botón para apuntar; déjalo apretado para más fuerza.' }, mando: { d: 'Apunta con la palanca. Déjalo apretado y sale más fuerte.' } },
  atrapar: { t: 'Atrápala', d: 'La gorra regresa sola. Recíbela dos veces.', ayuda: '{lanzar}' },
  llamar: { t: 'Llámala', d: '¿Se quedó tirada? Aprieta lanzar otra vez y vuelve a tu mano.', ayuda: '{lanzar}', tactil: { d: '¿Se quedó tirada? El botón ahora dice LLAMA. Tócalo y vuelve.', k: ['LLAMA'] } },
  dash: { t: 'Dash', d: 'Un jalón rápido para esquivar y cruzar huecos. Haz dos.', ayuda: '{dash}' },
  golpe: { t: '¡Zaz!', d: 'De cerca, pega con la gorra en la mano.', ayuda: '{golpe}' },
  desviar: { t: 'Regrésasela', d: 'Pégale a la gorra que te lanzan, justo antes de que llegue.', ayuda: '{golpe}' },
  vacio: { t: 'Al vacío', d: 'Sin gorra, tu golpe empuja. Avienta el muñeco al hueco.', ayuda: '{golpe}', tactil: { k: ['EMPUJA'] } },
  lata: { t: 'Lata de técnica', d: 'Agárrala. Tu siguiente tiro sale especial.', ayuda: '{lanzar}' },
};

const veces = (v) => (v === 1 ? 'una vez' : `${v} veces`);
// Segundo sello. Los textos sirven igual para enemigos y para jefes (ahí cuentan los golpes que sí le duelen).
export const EXTRA = {
  tiempo: (v) => `Termina en menos de ${v} segundos`, bandas: (v) => `Acierta ${veces(v)} con la gorra rebotada`, regresos: (v) => `Acierta ${veces(v)} con la gorra de regreso`,
  desvios: (v) => (v === 1 ? 'Regrésale su gorra a un rival de un golpe' : `Regresa ${v} gorras de un golpe`), zaz: (v) => `Acierta ${veces(v)} de cerca, a golpes`,
  vacios: (v) => (v === 1 ? 'Tira a un rival con una trampa o un hueco' : `Tira a ${v} rivales con trampas o huecos`), combo: (v) => (v === 1 ? 'Tira 2 dianas con un solo tiro' : `${v} tiros de dos dianas`),
  latas: (v) => (v === 1 ? 'Usa una lata' : `Usa ${v} latas`), racha: (v) => `Acierta ${veces(v)} seguidas sin que te tiren`, intacto: (v) => `Que le queden ${v} de vida o más`, goleada: (v) => `Gana por ${v} goles o más`, sinFallas: () => 'No falles ningún tiro',
};
