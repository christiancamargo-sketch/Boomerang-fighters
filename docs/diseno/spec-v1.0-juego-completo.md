# Spec v1.0 · GORRAZO by INKCAP, el juego completo

**Pedido (dic-2026):** juego completo, muy pulido y divertido; local con amigos por Wi-Fi y contra la PC; con historia; centrado en INKCAP y sus productos; menús que se vean caros; personajes bonitos; playeras y gorras bien hechas; todas las mecánicas terminadas. Primero se termina todo y luego vueltas de revisar y corregir.

Este documento manda. Si el código y la spec no coinciden, se corrige uno de los dos y se anota aquí.

## 0. Decisiones de dirección

1. **El juego vive en `juego/`** (JavaScript + Three.js, un solo código). `prototipo/` queda como referencia y `unity/` congelado: no se borra ni se actualiza en esta etapa.
2. **Simulación separada de la vista.** `juego/src/sim/` no importa three ni toca el DOM. Corre igual en el navegador, en Node y en las pruebas.
3. **Estilo: juguete de vinil de colección** (*art toy*). Cabeza grande, cuerpo chico, acabado de vinil suave con brillo, ropa de tela mate, luz de estudio, sombras suaves. Todo lo que se ve de cerca (muñecos, gorras, playeras, taza, latas, jefes) se modela en Blender por script y se exporta a GLB.
4. **Color de marca:** negro `#0b0b0d`, blanco papel `#f6f4ee`, neón `#ccff00`, rojo `#cc1111`. Tipografía Barlow Condensed (itálica 800/900) y Barlow. El color del jugador vive en el aro del piso, el rastro y el HUD; nunca en la ropa.
5. **La gorra puesta es la gorra que se lanza.** El radio de golpe es siempre 0.38 aunque el diseño cambie.

## 1. Modos

| id | Nombre | Regla corta | Jugadores |
|---|---|---|---|
| `gorrazo` | ¡Gorrazo! | Último en pie gana la ronda. A N puntos. | 2–8 |
| `equipos` | Crew vs Crew | Igual, por equipos (2v2, 3v3, 4v4). Sin fuego amigo. | 2–8 |
| `pinta` | Pinta la Barda | 90 s. Tu gorra pinta el piso por donde vuela; un KO suelta un manchón grande de tu color. Se reaparece a los 2 s. Gana quien tenga más piso. | 2–8 (solos o equipos) |
| `cascarita` | Cascarita | Futbol de la calle por equipos: un balón gigante que se mueve con el cuerpo, el golpe y a gorrazos. A 3 goles o 2 minutos; empate = gol de oro. Quien cae se levanta a los 2.5 s. | 2–8 |
| `dorada` | La Gorra Dorada | Una gorra dorada en el centro. Quien la trae puesta suma 1 punto por segundo, pero no puede lanzar (solo golpe/empujón y dash). KO = la suelta. Gana quien llegue a 30. Se reaparece a los 2 s. | 2–8 |
| `lata` | Lata Caliente | La lata se pega a alguien y explota; gorrazos y golpes la pasan. A 8 puntos, sin importar cuánta gente: con 6 o más dura 3 o 4 rondas. | 3–8 |
| `reta` | La Reta | 1 contra 1, el ganador se queda. | 2–8 |
| `copa` | Copa INKCAP | Torneo: 6 pruebas que mezclan modos y arenas, con cartas locas en las que van por rondas; puntos por lugar (gana la copa quien junte más). Metas: Gorrazo a 3, La Pinta 60 s, Cascarita a 2, Gorra Dorada 20 s, Lata Caliente a 5 (a 8 con 6 o más) y Gorrazo final a 4; con 4 personas dura unos 11 min. La maneja la capa de juego: la sim solo corre cada partida. | 2–8 |
| `diario` | Reto del Día | Tú contra 3 bots difíciles, misma arena y regla para todos hoy. | 1 |
| `aguante` | Aguante | Cooperativo, oleadas sin fin de Genéricos; ¿cuánto duran? | 1–4 |
| `historia` | Historia | Campaña, 1–4 en cooperativo. | 1–4 |
| `practica` | Entrenamiento | Tutorial guiado + arena libre con muñecos de prueba. | 1 |

Se conservan todas las reglas de v0.2/v0.3: una pega = KO, la gorra regresa, muerte súbita a los 20 s (solo en `gorrazo`, `equipos`, `reta`), empujón sin gorra, "Te la regreso", clank, gorra caída que vuelve a los 3 s, atraparla en dash recarga el dash, vacíos con crédito, caja DROP, 6 latas de técnica.

### 1.1 Lo que se agregó en la segunda etapa

- **Cartas locas** (`src/sim/cartas.js`, `src/datos/cartas.js`): 15 cartas. Entre rondas, quien va en último lugar escoge una de tres y la siguiente ronda cambia para todos. La primera ronda va sin carta; con 2 personas hay carta una ronda sí y una no. Entre rondas, la cuenta es de 1.5 s y el festejo con carta también. Encendidas de fábrica en `gorrazo` y en la Copa.
- **La banqueta:** quien queda fuera camina por la orilla y avienta globos de pintura que manchan, empujan poquito y alentan; no eliminan. Medido con bots, no cambia quién gana.
- **La burla** (`src/sim/burla.js`): 1.15 s de baile sin defensa. Terminarla con un rival a menos de 6.5 m deja el siguiente tiro a tope.
- **La jugada** (`src/app/jugada.js`): repetición de unos 4 s del mejor golpe. Por Wi-Fi se salta por votos.
- **Premios chistosos** (`src/app/chistes.js`): hasta 4 por partida, uno por persona, calculados de lo que pasó.
- **Escenarios vivos** (`src/render/publico.js`, `vivos.js`, `clima.js`): público de juguete, animalitos que reaccionan y tres ambientes de hora y clima por arena. La semilla de la partida decide cuál, así todos ven lo mismo.
- **Ambiente sonoro** (`src/audio/ambiente.js`): lluvia, grillos, viento, gente y máquinas tejidos por código según arena y clima.
- **Bots con genio propio** (`src/sim/genios.js`): cada personaje pelea distinto dentro de la misma dificultad.

## 2. Historia: «La Tinta Madre»

Idea central: **lo original contra la copia.** Los muñecos de la tienda INKCAP despiertan de noche. **Don Genérico**, dueño de la fábrica GENERIK, se roba la **Tinta Madre** la noche del gran drop: playeras y gorras quedan grises y sin diseño. **Lienzo**, un muñeco en blanco al que nadie ha dibujado, sale con la crew a recuperar las seis tintas. Giro final: Don Genérico también es un muñeco en blanco; copiaba porque nadie lo dibujó nunca. No se le destruye: se le da un plumón.

Capítulos (cada uno: 3 niveles + jefe). El mundo empieza **desteñido** y **recupera el color** al ganar.

| Cap. | Mundo (arena) | Tinta | Inspirado en | Jefe |
|---|---|---|---|---|
| 0 | Pop-up Store (`popup`) | (tutorial) | La tienda | (ninguno) |
| 1 | Callejón (`callejon`), Azotea (`azotea`) | Grafiti | La calle | **El Borrabardas**: rodillo gigante que pinta todo de gris |
| 2 | Estudio Inkspiral (`estudio`) | Tatuaje | Alien Inkspiral | **La Zumbona**: máquina de tatuar con patas de araña |
| 3 | Panteón Spooky (`panteon`), Museo (`museo`) | Sticker | Joann Spooky | **La Calaca Pegote**: calavera que se despega y se multiplica |
| 4 | Café La Cafeína (`cafe`) | Tinta derramada | Jotch | **Don Espresso**: cafetera a presión |
| 5 | Rodeo de la Cabra (`rodeo`) | Bordado | Chava Chavs | **La Cabra Brava**: embiste; hay que hacerla chocar |
| 6 | Fábrica GENERIK (`fabrica`) | Serigrafía | GENERIK | **La Copiadora** (imprime copias grises de tu crew) y luego **Don Genérico** |

Vidas: cada jugador tiene 3 **puntadas** por nivel. Reaparece a los 2.5 s. Si todos se quedan sin puntadas, se repite el nivel. Cada nivel da hasta 3 **sellos**: (1) terminarlo, (2) objetivo propio del nivel, (3) sin perder puntadas. Los sellos desbloquean ropa, gorras y personajes.

**Segunda etapa.** Tres niveles usan lo nuevo: c4n1 lleva la carta de hielo, c5n3 la de gorra gigante y c5n2 es una Cascarita contra los GENERIK. Cada jefe tiene un ataque propio en las fases 2 y 3, con aviso de 0.6 s o más y un lugar seguro al que se llega caminando. Perder tiene su escena («Salió chueca») y desde el segundo intento se ofrece «En tranqui», sin perder sellos. En los diálogos los jefes cambian de gesto.

El texto (diálogos, nombres, descripciones) vive en `juego/src/historia/`; la sim solo recibe números y ids.

## 3. Arenas (9)

Coordenadas: `x` a la derecha, `z` hacia la cámara. Datos de colisión en `juego/src/sim/arenas.js`; la vista lee esos mismos datos.

Las 4 de v0.3 conservan medidas, obstáculos, vacíos y spawns (`docs/diseno/spec-v0.3-escenarios.md` §B). Nuevas:

| id | Tamaño | Mecánica propia |
|---|---|---|
| `estudio` | 26×16 | **Mandala giratorio**: disco central r 4.2 que gira y arrastra a quien esté encima (0.7 rad/s, cambia de sentido cada 8 s con aviso). Las gorras en el piso también giran. |
| `panteon` | 26×16 | **Tumbas-portal**: 2 pares de criptas; entrar por una te saca por su par (1 s de enfriamiento, las gorras también pasan). Lápidas bajas como cobertura. |
| `cafe` | 26×16 | **Café derramado**: charcos resbalosos (casi sin fricción) que aparecen con chorros anunciados cada 9 s y duran 6 s. Tazas gigantes como obstáculo. |
| `rodeo` | 26×16, esquinas redondeadas (r 5) | **Embestida**: cada 11 s una cabra mecánica cruza la arena por un carril anunciado 1.4 s antes; golpea = KO sin crédito (o crédito del que te empujó). |
| `fabrica` | 26×16 | **Bandas transportadoras** (2 m/s) hacia trituradoras (vacíos) y **prensas** que caen sobre placas marcadas cada 5 s con aviso de 1 s. |

## 4. Contratos de código

### 4.1 Simulación (`juego/src/sim/`)

```js
import { createMatch, ARENAS, MODES, TUNING } from './sim/index.js';
const m = createMatch({
  mode, arena, seed,
  points,                      // meta (según el modo)
  rules,                       // interruptores de v0.2 + powerUps
  slots: [{ name, kind: 'human'|'bot', char, look, team, difficulty }], // look es opaco para la sim
  stage,                       // solo historia/aguante/practica (ver 4.2)
});
m.step(inputs);                // UN tick de 1/60 s. inputs[i] = Input | null
m.state;                       // datos planos y serializables (JSON), nada de clases ni ciclos
m.takeEvents();                // eventos desde la última llamada
m.hash();                      // para pruebas de determinismo
```

`Input = { mx, mz, ax, az, fire, dash, hit, call }`. `mx/mz` movimiento (−1..1), `ax/az` puntería (0,0 = usar movimiento/orientación), `fire` botón de lanzar **mantenido** (se carga; suelta = lanza; con la gorra en vuelo = la llama), `dash`, `hit` (golpe/empujón) y `call` son botones mantenidos: la sim detecta el flanco.

`state` (nombres exactos; los números en metros, segundos y radianes):

```
{ tick, phase: 'intro'|'countdown'|'play'|'roundEnd'|'matchEnd', phaseT, playT, round, timeLeft|null,
  mode, arena, points,
  walls: { x0, x1, z0, z1 },               // muros vivos (muerte súbita)
  sudden: 0|1|2,                           // 0 no, 1 aviso, 2 cerrando
  players: [{ i, team, kind, x, z, vx, vz, face, aim, alive, benched, hasCap, charging, charge,
              dash, dashCd, hit, shove, stun, push, shield, power, slow, slip, marked, invuln,
              gold, hot, lives, score, kos, falls, wins, respawnT }],
  caps: [{ id, owner, x, z, y, vx, vz, st: 'out'|'return'|'recall'|'ground'|'deflect', ghost, r, power, by }],
  cans: [{ id, x, z, type, t }],           // latas de técnica
  puddles: [{ id, x, z, r, owner, t, kind: 'ink'|'coffee' }],
  tags: [{ id, x, z, ang, len, owner, t }],
  drop: null | { x, z, t },
  hazards: { … }                           // propio de la arena, documentado en sim/arenas.js
  gold: null | { x, z, holder },           // Gorra Dorada
  hot: null | { holder, t, max },
  paint: null | { w, h, rev, cells },      // Pinta la Barda: Uint8Array o arreglo, 0 = nadie, 1..n = dueño/equipo+1
  share: [ … ],                            // Pinta la Barda: % por dueño
  foes: [{ id, type, x, z, vx, vz, face, alive, hp, maxHp, act, actT, hasCap, stun, invuln }],
  boss: null | { type, x, z, y, face, hp, maxHp, phase, act, actT, stun, invuln, parts: [...] },
  tele: [{ id, kind: 'circle'|'line'|'cone', x, z, r, ang, len, w, t, dur }],  // avisos de ataque
  props: [{ id, type, x, z, hp, ... }],    // blancos, cajas, carritos de los niveles
  objective: null | { type, have, need, t, extra },
  result: null | { winner, team, order: [i…], stars: [bool,bool,bool], reason } }
```

`events`: arreglo de `{ e, ... }`. Los que usa la vista/sonido: `throw, catch, bounce, clank, deflect, recall, capGround, dash, hit, shove, ko{v,by,cause,x,z}, fall, shieldBreak, canSpawn, canTake, puddle, tagWall, dropWarn, dropLand, hotPass, hotBoom, goldTake, goldLose, paintKo, respawn, sudden, countdown{n}, go, roundEnd, matchEnd, foeSpawn, foeKo, bossAct, bossHit, bossStun, bossPhase, bossKo, objective, wave, tele, portal, press, gore(embestida), stage{ok}`.

### 4.2 Niveles (`stage`)

```js
{ id, arena, type: 'oleadas'|'duelo'|'blancos'|'escolta'|'defensa'|'carrera'|'jefe'|'tutorial'|'infinito',
  lives: 3, time: null|segundos,
  waves: [{ at|afterClear, foes: [{ type, n, from }] }],
  boss: 'borrabardas'|…, need, props, extra: { type, value }, mods: { … } }
```

Enemigos GENERIK: `copia` (camina y lanza gorra lenta), `caja` (caja con patas, embiste), `rociador` (pinta gris y alenta), `escudo` (solo se le gana por atrás, de regreso o con rebote), `dron` (vuela y suelta sellos), `clon` (copia gris del personaje del jugador, se porta como bot).

### 4.3 Red local (`juego/src/net/`, `juego/servidor/`)

La compu corre un servidor chiquito (un ejecutable, sin instalar nada) que sirve el juego y reparte mensajes por WebSocket. Quien crea la sala simula; los demás mandan `Input` y reciben fotos del `state`. Dos formas de entrar desde el celular escaneando un QR:
- **Pantalla propia:** cada quien ve el juego en su celular.
- **Celular como control:** el juego se ve en la tele o la compu y el celular es el mando.

### 4.4 Vista (`juego/src/render/`)

`World` recibe `state` y eventos, sin importar si vienen de la sim local o de la red. Calidad alta/media/baja con ajuste automático. Presupuesto: 60 fps en celular de gama media en «media»; ≤ 200 llamadas de dibujo.

### 4.5 Marca

Los diseños de artistas y todo lo que se arme con ellos se quedan fuera de git (el repositorio es público) y se preparan con `juego/herramientas/preparar_marca.py`. Si faltan, el juego funciona con diseños de reserva.

## 5. Calidad mínima para decir «terminado»

- Cero errores de consola en todos los flujos; todas las pruebas en verde.
- Cada pantalla revisada a ojo en escritorio, celular horizontal y celular vertical.
- Cada modo jugado de principio a fin por bots y con entradas simuladas; cada nivel de la historia se puede ganar.
- Sala Wi-Fi probada con varios navegadores a la vez.
- Bitácora de vueltas de pulido en `docs/BITACORA-PULIDO.md`: qué se revisó, qué se encontró, qué se corrigió.
