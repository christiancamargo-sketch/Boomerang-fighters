# Contrato de la simulación (`juego/src/sim/`)

Módulos ES sin three, sin DOM, sin reloj y sin `Math.random`. Tick fijo de 60 Hz, determinista: misma `cfg` + mismas entradas = misma partida (`hash()`).

```js
import { createMatch, ARENAS, ARENA_IDS, MODES, TUNING, RULES, POWERUPS, FOES, BOSSES, STAGE_TYPES, EXTRAS, TUTORIAL,
         DIFFICULTY, STORY_DIFFICULTY, KO_CAUSES, NIVELES, nivel, JEFE_ID, FOE_ID0 } from './sim/index.js';
import { encodeState, decodeState, fotoCompleta } from './sim/foto.js';

const m = createMatch({
  mode: 'gorrazo', arena: 'callejon', seed: 123,
  points,            // meta; si falta, MODES[mode].points
  time,              // solo pinta: segundos (90)
  rules: {},         // RULES: suddenDeath, shove, deflectReturn, graffitiWall, powerUps, soloBanda (false: «Puras bandas», derecho solo empuja), cartas y banqueta (false las dos; §12 y §13)
  cansEvery,         // [min, max] s entre latas (TUNING.cans.every = [6, 10])
  slots: [{ kind: 'human'|'bot', team, difficulty, ... }],   // lo demás (name, char, look) se ignora
  stage: 'c1n1',     // historia: id de NIVELES u objeto. aguante/practica: opcional (sin él, 'infinito' / 'libre')
  difficulty: 'normal', // historia/aguante: facil | normal | dificil (STORY_DIFFICULTY)
  intro: 1.4,        // s de fase 'intro' antes del 3-2-1 (0 = sin intro)
});
m.step(inputs);      // inputs[i] = Input | null; null = nada apretado. Los bots se manejan solos
m.takeEvents();      // [{ e, … }] desde la última llamada
m.hash();            // entero de 32 bits
m.setKind(i, 'bot' | 'human', difficulty); // se fue / volvió un jugador a media partida
```

**Ángulos:** `a → (x, z) = (cos a, sin a)`: 0 = derecha, `+π/2` = hacia la cámara. En three.js, para un modelo que mira a +Z: `rotation.y = π/2 − a`.
**Tiempos:** segundos. Los contadores de jugador son **cuenta atrás** (0 = no aplica). `actT` es **transcurrido** y `actDur` lo que dura ese acto (0 = indefinido).
**Quién:** `0..7` jugador · `99` el jefe · `100, 101…` enemigo (`foes[].id`) · `−1` nadie. Vale en `caps[].owner`, `caps[].by`, `ko.by`, `tele.by`, `puddles[].owner`…
Pausar = no llamar `step`. `inputs` se lee cada tick; un botón apretado durante el congelado de KO no se pierde.

## 1. `state`

Es el dato vivo (no una copia): léelo, no lo cambies. Es JSON puro en cualquier tick.

| campo | |
|---|---|
| `tick` | ticks desde que se creó |
| `phase` | `intro` → `countdown` → `play` → `roundEnd` → (`carta` si hay cartas locas) → (`countdown` otra vez) → `matchEnd` |
| `phaseT` | s que **faltan** de la fase (0 en `play` y `matchEnd`) |
| `playT` · `matchT` | s de juego de esta ronda · de toda la partida |
| `freeze` | ticks de congelado que faltan (*hitstop*); mientras es >0 nada se mueve |
| `round` | 1, 2, 3… |
| `timeLeft` | s o `null` (pinta, cascarita y niveles con tiempo) |
| `mode, arena, points, stage` | `stage` = id del nivel o `null` |
| `walls {x0,x1,z0,z1}` | muros vivos; en muerte súbita `x0/x1` se cierran |
| `sudden` | 0 no · 1 aviso (1 s) · 2 cerrando |
| `players[]` | abajo |
| `caps[]` | solo gorras **sueltas**; la puesta es `players[i].hasCap` |
| `cans[]` | `{id,x,z,type,t}` `t` = s que lleva; se va a los 18 s |
| `puddles[]` | `{id,x,z,r,owner,t,dur,kind}` `ink`: crece y truena en `t=dur` (0.4 s) · `coffee`: resbala · `gray`: alenta (pintura de GENERIK) |
| `tags[]` | muros de Grafiti `{id,x,z,ang,len,owner,t}` `ang` = dirección del muro, `t` = s que le quedan (3); un jefe que lo toca lo tumba al instante |
| `drop` | `null` o `{x,z,t}`: sombra de la caja DROP, `t` = s para caer |
| `hazards` | §3 |
| `gold` | `null` o `{x,z,holder,t}`; con `holder ≥ 0` va en la cabeza de ese jugador; `t` = s tirada (a los 9 s cambia de lugar) |
| `hot` | `null` o `{holder,t,max}` |
| `ball` | `null` o `{x,z,y,r,vx,vz,by,st,t,gol,oro}` el balón de Cascarita §14 |
| `paint` | `null` o `{w,h,cell,rev,cells,dirty}` §2 |
| `share[]` | % de piso (1 decimal) por dueño: jugador, o equipo si hay equipos |
| `teamScore` | `null` o puntos por equipo |
| `reta` | `null` o `{fight:[a,b], queue:[…], streak}` |
| `carta` | `null` o `{quien, ops:[id,id,id], sel, id}` §12 |
| `banqueta[]` · `globos[]` | `{i,x,z,face,cd,charge}` · `{id,by,x,z,x0,z0,t,dur}` §13 |
| `foes[]`, `boss`, `tele[]`, `props[]`, `objective`, `wave` | §4–6 |
| `result` | `null` o `{winner, team, order:[del 1.º al último], stars:[b,b,b], reason}`. Aparece al acabar la partida (en pinta/dorada/niveles desde `roundEnd`) |

**`players[]`**: `i, team, kind, x, z, vx, vz, face, aim, alive, benched, hasCap, charging, charge(0–1), dash, dashCd, hit, hitCd, shove, stun, push, shield, power(null|lata), slow, slip, marked, invuln, gold, hot, lives, score, kos, falls, wins, streak, respawnT`
`team` siempre es un número: sin equipos cada quien es el suyo; en cooperativo todos son 0. `benched` = esperando turno en La Reta (se paran fuera del muro norte, `z < walls.z0`). `hit`/`shove` duran 0.217 s (la animación). `push` = lo van aventando. `invuln` = parpadea; se pierde al atacar. `score` según el modo: rondas, puntos de lata (1 y 2, §10), % de piso, segundos con la dorada o puntos de nivel.

**`caps[]`**: `{id, owner, x, z, y, vx, vz, st, ghost, r, power, by, bounced}` · `st`: `out` va · `return` vuelve sola · `recall` la llamó (vuela alto) · `ground` tirada · `deflect` desviada por `by` (**ya es de `by`**: noquea a su dueño). `ghost` = copia de Serigrafía. `id` de la gorra principal = `owner + 1` siempre; las demás, 40+. `r` 0.38 (0.76 con Sticker).

## 2. Pinta la Barda

`cells[fila*w + col]` = 0 nadie, `d+1` = dueño `d`. Celda `(col,fila)` → centro `x = walls0.x0 + (col+.5)*cell`, `z = z0 + (fila+.5)*cell` con los muros originales (`-ARENAS[a].w/2`, `-d/2`). `cell` 0.25 m.
`rev` = cuántos cambios de celda van en total; `dirty` = índices de los últimos. Si ya dibujaste hasta `rev0`: con `n = rev − rev0`, repinta los últimos `n` de `dirty`; si `n > dirty.length`, repinta todo. Funciona igual con el estado que llega por red.

## 3. Arenas y `hazards`

`ARENAS[id] = {id,w,d,corner,obstacles,voids,spawns[8],gold,hazards}`. Un obstáculo con `r` es un **círculo** de ese radio. `h ≥ 1` detiene gorras; `h < 1` solo detiene muñecos. `corner` = radio de esquinas (rodeo 5).

| arena | `state.hazards` | tiempos |
|---|---|---|
| callejon, azotea | `{}` | |
| museo | `laser {st:'off'\|'warn'\|'on', z, t}` barre todo el ancho en `z` | aviso 1.4 s, prendido 1.6 s, cada 9 s (el 1.º a los 5 s) |
| popup | `{}` (la caja es `state.drop`) | 1.ª a los 8 s, cada 20 s, sombra 1.5 s, radio 1.1 |
| estudio | `mandala {ang, w, t, warn}` `ang` = giro acumulado para rotar el disco (r 4.2) **con signo de la sim** (`rotation.y = −ang`), `t` = s para cambiar de sentido | aviso 1.2 s, cada 8 s |
| panteon | `portals [t0,t1,t2,t3]` brillo tras usarse (1 → 0). Bocas en `ARENAS.panteon.hazards.portals`; pares 0↔1 y 2↔3 | enfriamiento 1 s por jugador; al salir hay 0.35 s de protección |
| cafe | `jets [{x,z,r,t,dur}]` chorro anunciado; al cumplirse nace un `puddle` `coffee` | aviso 1.2 s, cada 9 s, charco 6 s |
| rodeo | `goat {st:'idle'\|'warn'\|'run', lane, dir, x, z, vx, vz, t}`; carriles en `ARENAS.rodeo.hazards.goat.lanes` | aviso 1.4 s, 17 m/s, cada 11 s (1.ª a los 7 s) |
| fabrica | `presses [{st:'up'\|'warn'\|'down', t}]` en el orden de `ARENAS.fabrica.hazards.presses`; bandas fijas en `.belts` `{x,z,w,d,vx,vz}` (2 m/s) | aviso 1 s, abajo 0.45 s, cada 5 s caen 2 |

Con `stage.mods.peligros === false` el peligro no se mueve (`c0`, `c5j`). Quien muere por un peligro tras un empujón (≤ 2 s) se le cuenta a quien lo empujó.

## 4. Enemigos

`foes[]`: `{id, type, x, z, y, vx, vz, face, alive, hp, maxHp, act, actT, actDur, hasCap, stun, invuln, of}` · `of` = índice del jugador al que copia el `clon` (−1 en los demás). Con `alive:false` y `act:'ko'` se queda 0.5 s para la animación.

Actos comunes: `nace` 0.8 (inofensivo e inmune) · `camina` · `avisa` (telégrafo, con su `tele`) · `ataca` · `recupera` · `aturdido` 0.55–1.3 · `esquiva` 0.15 (clon) · `ko` 0.5.

| tipo | vida | avisa | ataca | qué hace y cómo se le gana |
|---|---|---|---|---|
| copia | 1 | 0.7 (línea) | tira gorra a 10.5 m/s | la gorra regresa a él; mientras no la trae no ataca |
| caja | 2 | 0.75 (línea) | 0.85 embiste a 10 m/s | si choca queda `aturdido` 1.3 (`foeCrash`) |
| rociador | 1 | 0.65 (cono) | 0.5 rocía | no mata: quita el poder y alenta; deja charcos `gray` |
| escudo | 1 | 0.7 (línea) | 0.32 empujón mortal | de frente (±1.35 rad) rebota todo (`foeBlock`). Entra por atrás, gorra **de regreso, de banda o devuelta**, tinta o tras empujarlo |
| dron | 1 | 0.95 (círculo) | cae el sello r 1.25 | vuela a `y` 1.7; en `recupera` baja a 1.0. Las gorras le pegan siempre; no se le puede empujar al vacío |
| clon | 1 | 0.42 (0.38 golpe) | gorra a 14.5 m/s o golpe r 1.9 | esquiva a veces; en el golpe se puede contestar con golpe (clank) |

Los avisos se alargan en `facil` ×1.3 y se acortan en `dificil` ×0.88 y un poco en oleadas altas de aguante.

## 5. Jefes

`boss`: `{type, x, z, y, vx, vz, r, face, hp, maxHp, phase 1–3, act, actT, actDur, stun, invuln, vuln, pres, parts[]}`. `vuln` = ahora le duele por donde sea (la vista debe gritarlo: brillo, estrellitas). Fases al 66 % y 33 % de vida. Todo lo que mata se avisa ≥ 0.6 s con `tele`. El evento `bossAct{type,act,dur,ang}` sale al empezar cada acto. Regresarle una gorra (`teLaRegreso`) siempre entra y vale 2.

Actos de todos: `entra` 1.6 (inmune) · `fase` 1.3 (inmune; avienta a los cercanos sin matar) · `burla` 0.8 (nadie vivo) · `rendido` (hp 0).

| jefe | truco | actos (duración en fase 1 / «vuln» marcado con ★) |
|---|---|---|
| borrabardas | de frente rebota; por la espalda entra (también la gorra **de regreso**) | `camina` 1.1–1.7 · `apunta` 1.15 → `rueda` hasta chocar (10.8 m/s, encadena 1/2/3 según la fase, deja `gray`) → `atorado` 2.1 (casi todo entra menos por delante) · `barrido` 1.0 (círculo 3.1) → `mareado` 1.5★ · `brochazos` 0.9 (3–5 círculos) |
| zumbona | las patas rebotan; al clavar la aguja se atora | `acecha` · `salta` 0.95 (`y` hasta 2.4, círculo 1.9; encadena 1/2/3 con `rebote` 0.32) → `clavada` 2.3★ · `trazo` 0.85 (1/3/5 líneas) → `recarga` 1.3★ · `aguijones` 0.8 (5–7 círculos) |
| calaca | siempre le entra mientras `flota`★; al golpearla se aplana y se muda (`pega` 1.0, intocable) | `avisaMordida` 0.9 → `mordida` 14.5 m/s → `mareada` 1.9★ · `calcas` 0.9 (4–6 círculos) · al subir de fase `separa` (hasta 16 s): parts `mini` y la grande no recibe daño; al romper todas `despegada` 3.4★ |
| espresso | no se mueve; hay que abrir válvulas (parts `valvula`: 2 en las fases 1 y 2, 3 en la 3; con 3+ jugadores siempre 3) | `espera` · `chorro` 0.95 (1/2/3 conos) → `sopla` 0.6 · `tazas` 0.9 (3–5 círculos que dejan café) · `estrella` 1.0 (5–7 líneas) · `pres` 0→1 en 24/21/18 s: a 1 hace `presion` 1.9 (círculo 6.2) → `enfria` 2.0★ · `desfogue` 3.6★ |
| cabra | los cuernos rebotan; ponte delante de un barril o paca y quítate | `trota` · `rasca` 1.0 → `embiste` 15 m/s (encadena 1/2/3) → contra obstáculo `aturdida` 3.0★ (evento `gore{st:'crash'}`), contra pared `frena` 1.1★ · `salto` 1.05 (círculo 2.05) → `frena`★ · `coz` 0.7 (cono hacia atrás) → `frena`★ |
| copiadora | tapa cerrada = coraza; se abre al imprimir | `espera` · `imprime` 2.4★ (a los 1.1 s salen clones; si le pegas antes → `atascada` 2.6★ y no salen) · `hojas` 0.95 (3/5/7 líneas) → `traga` 1.4★ · `escaneo` 1.05 + 1.7 (línea que barre; se puede cruzar con dash) → `traga`★ |
| generico | de frente bloquea; roba gorras y hay que empujarlo o pegarle para que las suelte | `pasea` · `avisaGorras` 0.9 → 3 o 5 gorras grises → `cansado` 1.3★ · `robo` 1.2 (círculo 4.6) → `cargado` 4.5★ (parts `gorra` con `of` = dueño, giran alrededor) · `salto` 0.95 → `atorado` 1.9★ · fase 2+: `avisaRueda` 0.95 → `rueda` → `cansado` 1.9★ · llama clones |

**Su momento** (`momentos.js`): acto `momento`, solo en fases 2 y 3 (al entrar a la fase y luego cada 6 ataques). Llega por tandas, 2 en la fase 2 y 3 en la fase 3; cada tanda vuelve a emitir `bossAct` con `ola` 0, 1, 2. Siempre deja un lugar seguro al que da tiempo de llegar caminando, y al acabar el jefe queda abierto★.

| borrabardas | zumbona | espresso | cabra | copiadora | generico | calaca |
|---|---|---|---|---|---|---|
| media calle a franjas, luego la otra media → `mareado` 2.4★ | círculos en caracol → `recarga` 2.2★ | anillos de tazas que se abren → `enfria` 2.2★ | 2 o 3 brincos seguidos sobre ti → `aturdida` 2.8★ | estrella de 8 hojas y otra por los huecos → `traga` 2.4★ | copia los de los demás → `cansado` 2.8★ | no lo usa: se parte en calquitas (`separa`) |

Las duraciones de aviso se multiplican por 1 / 0.93 / 0.86 por fase y por la dificultad (piso 0.6 s); los descansos por 1 / 0.88 / 0.76.

`parts[]`: `{id, kind, x, z, r, face, hp, alive, act, actT, …}` · `mini` (+`vx,vz`): `nace` 0.6 → `sigue` → `avisa` 0.75 → `salta` 0.4 → `ko` 0.5 · `valvula` (+`k, ang, t`): `cerrada` | `abierta` (en fase 3 se cierra sola a los 11 s) · `gorra` (+`of`): `robada`.

`tele[]`: `{id, kind, x, z, r, ang, len, w, t, dur, on, by}` · `circle` usa `r`; `line` sale de `(x,z)` hacia `ang`, largo `len`, ancho `w` (m); `cone` sale igual, largo `len`, abertura **total** `w` (rad). Se llena con `t/dur`; `on` = ya cayó y sigue activo. Puede moverse mientras `t < dur/2` (te sigue y luego se clava).

## 6. Niveles

```js
{ id, cap, arena, type, lives /* 0 = infinitas */, time, spawns, nuevo /* lo que presenta */,
  waves: [{ at?, foes: [{ type, n, from, nivel?, meta? }] }],
  boss, boss2, need, hp, pos, path, vel, nivel, simul, props, extra: { type, value },
  carta /* carta loca fija todo el nivel */, aliado /* cascarita: quién te completa */,
  mods: { peligros, latas:[min,max]|false, tipos, ritmo, cupo, jefeHp, escudo } }
```

`waves[].at` = segundos (en escolta, avance 0–1); sin `at`, sale 1.3 s después de limpiar la anterior. `from`: `n s e o lados azar` o `[x,z]`. `n` es para 1 jugador y se multiplica ×1/1.35/1.65/1.9 (`FOE_SCALE`); la vida de los jefes ×1/1.4/1.8/2.2 (`BOSS_SCALE`); gotas +45 % y clones +50 % por jugador extra. `meta:'prop'` = va por lo que cuidas.

| tipo | se gana | `objective.have / need` |
|---|---|---|
| oleadas · infinito | sin enemigos · nunca (récord de oleadas, sellos a las 5/10/15) | enemigos · oleadas limpias / 0 |
| duelo | noqueando `need` clones | clones |
| blancos | rompiendo todos antes de `time` | blancos |
| escolta | el `carrito` llega (se mueve si hay alguien a < 3 m y ningún enemigo a < 2.2 m) | avance % / 100 |
| defensa | pasan todas las oleadas y la `tinta` sigue viva | oleadas / total |
| carrera | juntando `need` gotas antes de `time` | gotas |
| jefe | tumbando a `boss` (y luego a `boss2`) | daño / vida |
| cascarita | ganarle al equipo GENERIK (`need` goles o `time`). La partida corre en modo `cascarita` (`state.stage` es `null`); al cerrar salen `stars` y el evento `stage`. `planteles(st, n, dif)` dice quién completa: en fácil la crew lleva a alguien de más (hasta 4) en vez de quitarle gente al otro equipo. Si se pierde: `reason: 'goles'` | — |
| tutorial | los 9 pasos de `TUTORIAL` | del paso; además `step, idx, total` |
| libre | nunca; muñecos que se levantan a los 2 s | — |

`objective = {type, have, need, t, extra: null | {type, value, have, done}}`; `wave = {n, total}` (total 0 en aguante).
`extra.type` (`EXTRAS`): `tiempo` ≤ value s · `intacto` vida ≥ value · y contadores: `bandas, regresos, desvios, zaz, vacios` (enemigos tirados a un hueco, o que cayeron por prensa, láser o cabra), `combo` (2+ con una gorra), `latas`, `racha` (KO sin caer). `desvios` cuenta en cuanto le pegas a la gorra de alguien más (como en la práctica), la tumbe o no de regreso. Solo en `cascarita`: `goleada` (ganar por `value` goles o más).
Sellos: `[terminarlo, extra, sin perder puntadas]`. `reason`: `completo` · `sinPuntadas` · `objeto` · `tiempo` · `goles`.

`props[]`: `{id, type, x, z, r, hp, maxHp, ang, solo, t}` · `blanco` (`solo:'banda'` = solo cuenta de rebote; el «así no» sale una vez por tiro y no la protege, y una gorra que ya rebotó se va tantito hacia ella: `IMAN` en etapa.js) · `muneco` (`solo`: `zaz`, `vacio`) · `marca` · `gota` · `carrito` (`ang` = hacia dónde va) · `tinta`. Con `hp 0` se queda 0.5 s.

En el tutorial nadie cae: en lugar de `ko` sale `oops`. Cada paso pone y quita sus objetos (`objective{step, idx, ok:false}` al empezar, `ok:true` al lograrlo). En `desviar`, si después de 10 s no le sale, la gorra va llegando más despacio (de 9.5 a 6.5 m/s).

## 7. Eventos

`i` = quien lo hace, `v` = a quien le pasa.

| evento | datos |
|---|---|
| `countdown` · `go` | `n` (3,2,1) · `round` |
| `throw` | `i, x, z, ang, charge, power, prendido?` (`i` puede ser enemigo o 99; `prendido:true` = lo ganó con la burla) |
| `burla` · `burlaFin` | `i,x,z` empieza a bailar · `i,ok,premio,x,z` (`ok:false` = se la cortaron o se movió; `premio:true` = quedó prendido) |
| `catch` · `recall` · `capGround` · `bounce` | `i,x,z,dash` · `i,x,z` · `owner,x,z` · `owner,x,z,nx,nz` |
| `clank` | `x,z,a,b` (dueños; `b −1` = contra algo duro) |
| `deflect` | `i, owner, x, z, ret` (`ret:true` = ¡Te la regreso!) |
| `dash` · `hit` | `i,x,z,ang` |
| `shove` | `i, v, x, z, what, ang?` · `what` 0 = el gesto, 1 = aventó a alguien (`v`), 2 = pateó una gorra (`v` = dueño) |
| `ko` | `v, by, cause, x, z, dx, dz` (dirección del golpe). Causas en `KO_CAUSES` |
| `fall` | `v, x, z, kind` (además del `ko`; `v` puede ser enemigo) |
| `shieldBreak` · `powerLost` · `marked` | `v,by,x,z` · `i,x,z` · `v,by` |
| `respawn` · `lives` · `oops` | `i,x,z` · `i,lives` · `i,cause,x,z` |
| `canSpawn` · `canTake` · `canGone` | `id,x,z,type` · `i,id,type,x,z` · `id,x,z` |
| `puddle` | `id,x,z,r,owner,kind,st` · `st`: `start` (+`dur`), `boom` (tinta), `end` |
| `tagWall` · `spray` | `id,x,z,ang,owner` · `owner,x,z` (solo con `graffitiWall:false`) |
| `dropWarn` · `dropLand` | `x,z,t` · `x,z,r,type` |
| `hotPass` · `hotBoom` | `to,from(−1 = recién pegada),t,x,z` · `v,x,z` |
| `goldTake` · `goldLose` · `goldReset` | `i,x,z` · `i,x,z` · `x,z,x0,z0` |
| `paintKo` | `owner` (1..n), `x,z,r` manchón |
| `sudden` · `roundEnd` · `matchEnd` | `st` · `winner,team,reason,round` · `winner,team,order` |
| `retaNext` | `in,out` |
| `cartas` · `cartaSel` · `cartaElige` | `quien,ops` (empieza la fase `carta`) · `quien,sel` · `quien,id,sel,azar` (`azar:true` = no contestó) |
| `truena` | `by,x,z,r` (carta «Gorra tronadora») |
| `banqueta` · `globo` · `globoCae` | `i,x,z` (ya está en la orilla) · `i,id,x,z,tx,tz,dur` · `i,id,x,z,r,a:[a quiénes manchó]` |
| `kick` · `ballBounce` · `ballLand` | `i(−1 = la cabra, la prensa, la caja…),tipo,x,z,ang,v,fuerte` · `x,z,nx,nz,v,what('muro'\|'mueble'\|'poste'\|'red'\|'tag')` · `x,z,v` |
| `ballPull` · `ballHit` · `save` | `i,x,z,ang` (la gorra lo viene jalando) · `v,by,x,z,ang,s` ¡balonazo! · `i,by,x,z` (la sacó de la raya) |
| `ballFall` · `ballStuck` · `ballDrop` | `x,z,kind,i` · `x,z` · `x,z,t,why('hueco'\|'atorado')` viene cayendo del cielo |
| `goal` · `golden` | `team,i,own,asist,con,x,z,v,score:[a,b],oro,fin` (`own`: autogol de `i`) · `st` empieza el gol de oro |
| `laser` · `mandala` · `jet` · `press` · `portal` | `st,z,t` · `st('warn'\|'turn'),w,t` · `x,z,r,t` · `k,st,x,z,t` · `who('player'\|'cap'),i,a,b,x,z,x2,z2` |
| `gore` | `st('warn'\|'run'\|'end'\|'crash'),lane,dir,x,z,ang` |
| `tele` · `teleHit` | lo mismo que `state.tele` al nacer · al caer |
| `foeSpawn` · `foeHit` · `foeBlock` · `foeCrash` · `foeKo` | `id,type,x,z` · `id,type,by,hp,x,z` · `id,x,z,by` · `id,x,z` · `id,type,by,cause,x,z,dx,dz` |
| `bossAct` · `bossHit` · `bossStun` · `bossPhase` · `bossKo` | `type,act,dur,ang` · `by,dmg,hp,block,x,z` (`block:true` = rebotó) · `type,dur` · `type,phase,x,z` · `type,x,z,by` |
| `partKo` · `steal` | `id,kind,by,x,z,cause` (válvula abierta o calquita rota) · `i,x,z` |
| `wave` · `objective` · `combo` · `stage` | `n,total` · `type,step?,idx?,ok?,have?` · `i` · `ok,stars,reason` |
| `propSpawn` · `propHit` · `propKo` · `propNo` · `propTake` | `id,type,x,z` · `+hp,by` · `+by,cause` · `+solo` (así no vale) · `i,id,type,x,z,have,need` |

`roundEnd.reason`: `ganador` · `dobleKo` · `tiempo` · `puntos` · en Cascarita también `oro` y `lado` · los de nivel. `winner −1` = empate.

## 8. Foto de red (`foto.js`)

`encodeState(state)` → `Uint8Array` con el estado **completo** (4 jugadores ≈ 220 B; Pinta ≈ 3.6 KB). `decodeState(bytes)` → un `state` con las mismas llaves. Cada dato cae en el mismo lugar entre fotos, así que las diferencias byte a byte de `src/net/protocolo.js` salen de ≈ 60–110 B (gorrazo) y 370–540 B (pinta) por foto.
También trae diferencias propias: `encodeState(state, baseBytes)` y `decodeState(dif, prevState, baseBytes)`; sin la base correcta lanza `falta la base`. `fotoCompleta(dif, base)` da los bytes completos.
Lo que llega redondeado: posición 1 mm, ángulos 10⁻⁴, contadores de jugador en ticks exactos.

## 9. Cómo se siente (reglas finas)

- **Botones con memoria:** dash, golpe y lanzar apretados hasta 0.117 s antes de poder, salen en cuanto se puede.
- **Lanzar sale en el tick en que se suelta.** Toque rápido = carga 0.3. Si traes `fire` apretado cuando atrapas la gorra, empieza a cargar.
- **Burla (`burla.js`):** `call` con la gorra puesta baila 1.15 s sin moverse. Caminar, atacar o recibir un golpe la corta. Si la termina con un rival vivo a menos de 6.5 m queda «prendido»: su siguiente tiro sale a toda la carga. Se pierde al tirar o al caer. No está en `state`, solo en eventos.
- **Genio de los bots (`genios.js`):** si `slots[i].char` es un personaje, su bot pelea a su manera (más pegado, más bandas, más latas…). En la historia no aplica.
- **`fire` con la gorra fuera la llama** (igual que `call`). Con la dorada puesta, `fire` = golpe.
- **La puntería aguanta** `player.aimKeep` = 5 ticks (0.08 s) después de que `ax/az` vuelven a 0: quien suelta el clic, el dedo o la palanca derecha junto con el botón tira a donde apuntó, no hacia donde corre.
- **Ayuda de puntería** solo si `ax/az` son 0 (y ya pasó ese tiempo): completa hasta 0.36 rad de error y se apaga a los 0.66; adelanta la mitad.
- **Orilla con perdón:** caminando, 5 ticks sobre el hueco antes de caer (2 si te empujaron); en dash o mientras vas aventado no caes.
- **En dash** el cuerpo cuenta 28 % menos para las gorras. Atrapar en dash recarga el dash.
- **Golpe contra golpe** rebota a los dos. **Desviar** manda la gorra a su dueño a 14–22 m/s; se puede devolver otra vez y cada vez va más rápido (tope 27).
- La gorra que **vuelve** gira cada vez más cerrado (nunca se queda orbitando) y resbala por las esquinas en lugar de caerse.
- Al reaparecer hay 1.5 s de protección que se pierde al atacar; el punto es el más lejano a rivales, gorras y peligros.
- Cancelar una carga: `hit`.

## 10. Números que cambiaron contra v0.2/v0.3 y por qué

| número | antes | ahora | razón |
|---|---|---|---|
| aceleración / frenado | 10.9 / igual | 14.5 / 19 (1/s) | arranca y para cuando lo pides |
| radio para atrapar | 0.95 | 1.05 (1.3 en dash) | fallar la atrapada no es divertido |
| velocidad al cargar | ×0.55 | ×0.6 | apuntar sin sentirte clavado al piso |
| ayuda de puntería | 0.6 rad pareja | completa a 0.36, se apaga a 0.66 | sin el brinco de «a 34° sí, a 35° no» |
| giro de regreso | 8.5 rad/s fijo | 8.5 + 14/s, tope 22 | no orbita alrededor de ti |
| cuerpo que cuenta contra gorras | 0.85 | igual, ×0.72 en dash | el quiebre se siente justo |
| perdón de orilla | 0 | 5 ticks (2 empujado) | menos caídas «yo ni pisé» |
| protección al reaparecer | — | 1.5 s | modos con reaparición |
| protección de salida | 0.6 s, gastada en el 3-2-1 | 2.5 s desde el «¡ya!» (no en Lata Caliente) | con 8, en 48 % de las rondas alguien caía antes de 2 s; con protección de 2 s, 10 a 14 %. Los 2.5 alcanzan a cubrir el primer cruce: de a dos, las rondas de menos de 3 s bajan de 11 a 5 % |
| cuenta entre rondas | 1.8 s | 1.5 s (`countdownNext`; la primera de la partida sigue en 2.1); festejo con carta 1.9 → 1.5 y estampa 0.85 → 0.7 | de cada 100 s de gorrazo de 4, 32 no se jugaban; ahora 30 (de a dos, 39 → 34 con la carta cada dos rondas) |
| perder la protección | al atacar, pasado 0.3 s | al atacar, siempre | nadie tira y se queda protegido |
| salida de dos personas | a 13 m o más | a 20 m o más (`lejosDeDos`), como La Reta | las rondas de dos de menos de 3 s bajan de 16 a 10 % |
| salir de una cripta | — | 0.35 s de protección | nadie te caza en la boca |
| Gorra Dorada con mucha gente | cada segundo vale 1 | desde 0:50 vale 2 y desde 1:30 vale 3 (`dorada.prisa`, `valeDorada(playT)`) | con 8 siempre se acababan los 3 min sin que nadie llegara a 30 |
| Lata Caliente: mecha | 10–20 s | según cuántos quedan en pie: 4–6 s con 7–8, 5.5–9 con 4, 7–12 con 2 (`lata.mecha`) | la ronda de 8 baja de 73 a 46 s |
| Lata Caliente: puntos | 1 a quien queda en pie | **1** a quien se la dejó a quien le tronó (o lo sacó: `ko.by`), **2** a quien queda en pie; se revisa la meta al acabar la ronda y gana quien lleve más (si empata quien quedó en pie, es suya) | con 8 la partida duraba 8–15 min a 3 puntos y quien tronaba se quedaba mirando sin nada; ahora 2–4.5 min a 8 puntos |
| latas a la vez | 2 | 3 con 6+ jugadores | alcanza para todos |
| latas en muerte súbita | seguían cayendo | ya no caen | con la carta «latas» de 4, 5.9 % de las rondas acababan en empate; ahora 0.9 % |
| descuidos de los bots con el hueco | desde el primer segundo | a partir del segundo 4 | ninguno se tira solo al hueco al salir |
| lata de Tinta | la gorra se quedaba tirada y pegar de lleno no sacaba | pegar de lleno saca, el charco es para los de junto y la gorra regresa sola | salir con ella valía 0.76 (peor que nada); ahora 1.19 |
| equipos disparejos (gorrazo en equipos) | sin ayuda | por cada persona que falta, una del equipo chico sale con parche, por turnos (`_empareja`) | el equipo chico ganaba 4–6 % de las partidas; ahora 27–40 % |

Antes de mover un número: `node pruebas/sim/ritmo.mjs [todo|ritmo|justo|tension|parejo|bots|novato|copa] [modos] [gente] [partidas por cancha]`, antes y después. Marca con ⚠ lo que se sale de sus metas.

## 11. Bots (`bots.js`)

`Cerebro.piensa()` devuelve un `Input` normal; no toca la física. `DIFFICULTY`: `facil, normal, dificil, experto` (también `easy, medio, hard, expert`). Tiempo de reacción 0.48 / 0.32 / 0.25 / 0.2 s (la mitad si ya vio que le apuntaban, pero nunca menos de 0.17: el límite de una persona atenta). Fijarse en quién trae protección también depende del nivel: el fácil ni cuenta se da. Se distraen, dudan, a veces no se fijan dónde cae su dash. No le tiran todos al mismo.

## 12. Cartas locas (`cartas.js`)

Con `rules.cartas` en gorrazo, equipos y lata, al acabar cada ronda (menos la última) sigue la fase `carta`: quien va hasta abajo escoge 1 de 3 y la ronda que sigue cambia para **todos**. La primera ronda va sin carta. Con dos personas hay carta una ronda sí y una no (`Cartas.toca`): la 2, la 4, la 6…; en las otras `carta` es `null`.

- **Quién:** menos puntos; si empatan, a quien menos le ha tocado, luego una persona antes que un bot, luego al azar. En equipos, alguien del equipo que va perdiendo.
- **Cómo:** por `inputs`, como todo. `mx` a los lados cambia de carta (sostenerla repite), `fire`, `dash` o `hit` escoge; con `ax/az` se señala directo (izquierda, arriba o abajo = la de en medio, derecha): así llega el toque sobre una carta. El botón que ya venía apretado no cuenta.
- **Tiempos** (`CARTAS_T`): 0.45 s para que caigan, 5 s para escoger, 0.7 s de estampa. Si no contesta vale la que alcanzó a señalar, o una al azar. Los bots se deciden en 1.1–1.9 s. A cambio, el festejo de la ronda baja de 2.6 a 1.5 s.
- **Empujoncito** (`MUY_ATRAS`, `Cartas.apoya`): si quien escogió va a media partida o más del primero (3 de 5, 2 de 3), sale además con un parche Bordado (`shield`). Escoger, solito, no ayudaba: ganaba esa ronda 0.94 veces lo que le tocaba; ahora 1.18 (con niveles mezclados, 0.60 → 0.81). En Lata Caliente no.
- **Mazo:** con solo dos jugadores no salen `metiche` ni `turbo` (acababan la ronda en un parpadeo); en lata no salen `escudo`, `latas` ni `truena`, y `latas` tampoco sale con `powerUps` apagado.
- `carta.id` es `null` mientras escoge; luego, la carta puesta hasta que acaba su ronda. `phaseT` = lo que falta.
- **Efectos:** cada carta son números sobre `NEUTRO`; la partida los lee de `this.K`, la pantalla y la predicción del celular con `modsDe(state)`. `rules.carta: 'hielo'` deja una fija toda la partida y sin fase de escoger (pruebas y retos).
- En «Dos por uno» se traen dos gorras: `hasCap` sigue en `true` al lanzar la primera; trae las dos si `hasCap` y su gorra (`id = i + 1`) no está en `caps`. La segunda viaja como `ghost`.

`node pruebas/sim/medir-cartas.mjs 45 4` (4 bots de los cuatro niveles, todos los escenarios): mediana de ronda entre 6.8 s (Doble café) y 15.4 s (Bien parchados), sin carta 8.7; ninguna pasa de 45 s ni tiene más de 2 % de empates, y el orden de quién gana más sigue siendo el de los niveles.

## 13. La banqueta (`banqueta.js`)

Con `rules.banqueta` en gorrazo, equipos y lata de 3 personas en adelante: a los 1.2 s de caer, quien quedó fuera aparece en la orilla (`banqueta[]`), camina por el perímetro con la palanca y avienta un globo cada 2.5 s (con más de 3 en la orilla se turnan: `espera(n)`).

- `fire` rápido = al bulto, a la persona más cercana a donde apunta; sostenido = manda la distancia (0.95 s la máxima). `dondeCae(state, b)` da el punto: es la misma cuenta para el tiro y para la mira en pantalla.
- El globo tarda 0.72 s + 0.05 s/m; en `t = dur` salpica 1.3 m: empujoncito de unos 0.7 m, 0.75 s lento, y 1.8 s sin que otro le haga nada. En dash no mancha. Jamás empuja hacia un hueco, no da crédito de KO ni cuenta para ganar; `players[i].alive` sigue en `false`.
- **Medido** (`medir-cartas.mjs banqueta 90 4` y `60 8`): con o sin banqueta el nivel más alto gana 57 y 55 % (con 8: 57 y 58 %) y la ronda dura lo mismo (±0.5 s), aun con toda la orilla aventando perfecto y sin descanso.

## 14. Cascarita (`cascarita.js`, `cascarita_bots.js`)

Futbol callejero entre dos equipos en las nueve arenas. Primero a `points` (3) o el que lleve más en `time` s (120, solo corre en `play`); empate = gol de oro (`ball.oro`), y si en 45 s nadie anota pierde quien tenga el balón en su mitad (`reason 'lado'`).

- **Cancha:** `defDe(modo, arena, slots)` da la arena con porterías; úsala siempre en lugar de `ARENAS[arena]`. Trae `xg` (línea de gol en `x = ±xg`), `bocas [izq, der]` (ancho de cada portería), `cancha {xr, R}` (esquinas redondas de llantas) y `saque`. Las piezas nuevas de `obstacles` llevan `gol: true` (`poste`, `red`, `llantas`). El equipo 0 cuida la izquierda y el 1 la derecha, siempre.
- **Equipos disparejos:** quien va solito cuida una portería más chica; el equipo con menos gente la tiene todavía más chica, ataca una más grande y se levanta más rápido (`respawnT`). Así, con bots, el equipo con uno más gana cerca de 55 %.
- **`ball.st`:** `saque` quieto en el centro · `juego` · `cae` por un hueco · `entra` viene del cielo (`y` baja de 8 a 0) · `gol` en la red. `by` = último que lo tocó; `gol` = equipo que acaba de anotar (−1).
- **Qué lo mueve:** caminar lo lleva; golpe 13 m/s, dash 13.5, empujón 9.5, gorra 4 a 19 según con cuánto llegue (con Sticker ×1.2, tope 21). Desde 14.5 es cañonazo (`kick.fuerte`). La gorra de regreso lo jala. Hay un imán leve hacia la portería contraria. A más de 12.5 m/s le da un balonazo a quien se atraviese (lo avienta, no lo tumba).
- **Nunca se queda atorado:** la orilla y el bordo de los huecos lo escupen tantito; a los 5 s en el mismo lugar brinca solo y a los 9.5 vuelve al centro.
- **Goles:** `players[i].score` = goles de cada quien, `teamScore` los del equipo. Si a quien defiende solo le rebotó en el cuerpo y un rival lo había tocado en los últimos 3 s, el gol es del rival; si no, autogol.
- Cada gol: 9 ticks de congelado, `roundEnd` 3.2 s (se puede celebrar corriendo) y otra ronda con su 3-2-1. El evento `roundEnd` solo sale al acabar el partido.
- **Bots:** papeles cada 0.3 s por equipo (`ataca`, `cuida`, `apoya`, `solo`). `node pruebas/cascarita.mjs 40 4 normal` mide goles por minuto, duración, autogoles, lados y atorones.
