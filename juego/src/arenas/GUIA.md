# Guía de escenarios y elenco — GORRAZO by INKCAP

Referencia obligada: **`src/arenas/callejon.js`** y su captura (`VISOR=pruebas/escena.js node pruebas/visor.mjs pruebas/capturas/x.png '{"arena":"callejon"}' 1600x900`). Todo debe verse **igual de caro o mejor**.

## Dirección de arte
- El mundo es un **playset de juguete de colección**: formas gordas, cantos redondeados, plásticos y vinilos limpios, color saturado pero ordenado. Nada «low-poly sin pulir», nada realista ni sucio.
- **Silueta primero.** Cada escenario se reconoce en un segundo por 2 o 3 piezas héroe (grandes, atrás), no por muchos triques chiquitos.
- **Paleta por escenario:** un color dominante, uno de apoyo y un acento. El piso va en valor medio y tranquilo (los muñecos, aros y gorras mandan). Nada de patrones ruidosos bajo los pies ni blancos quemados: el brillo (bloom) se reserva para neones y focos.
- **La cámara** está al frente (+Z), inclinada ~47°, y ve completo el cuarto. Se ven ~3.5 m de la pared del fondo (z = −D/2): ahí va lo bonito. La pared del **frente y su barda no pasan de 0.35 m**. Los costados pueden subir hasta ~3 m. Nunca pongas algo que tape la cancha.
- **Luz propia** en `luz` (fondo, niebla, sol, cielo, ambiente, contorno, tono). Dos escenarios seguidos no se deben parecer en hora ni en color.
- **INKCAP en todo:** logo real (`logo`, `grafitiLogo`, `letrero`), productos (`poster` con estampados reales, cajas, gorras de `hacerGorra`, tazas `PACK_OBJ` 'taza'), frase «DISEÑADO POR ARTISTAS · HECHO EN MÉXICO». Textos SIEMPRE en español de México, con acentos y sin faltas. Nada de marcas ajenas ni personas reales.
- Los datos de la marca están en el dossier (no se copia al repo, es público): `/tmp/claude-0/-home-user-Boomerang-fighters/9e0ddef3-3dbd-56c7-93d9-0e5a92cdf709/scratchpad/inkcap/DOSSIER.md`.

## Contrato de una arena
`export default { id, nombre, lema, luz, construir(t, def, q, { mundo }) → { update(dt, tiempo, state, eventos), evento(e, state), avisos(V, state, tiempo), ronda(state), dispose() } }` (todo lo regresado es opcional). `this.fx` (la clase `Efectos`) queda disponible dentro de `update`/`evento`.
- `def` son los datos de la simulación (`src/sim/arenas.js`): **los obstáculos y huecos se dibujan exactamente donde dicen** (mismo centro, ancho, fondo; altura visual parecida a `h`). Un obstáculo con `r` es redondo. No cambies nada de `src/sim/`.
- `state.hazards` y sus datos fijos (`def.hazards`) están documentados arriba de `src/sim/peligros.js`. Lo peligroso se tiene que **leer clarísimo** antes de pegar: usa `avisos(V, …)` con `V.circulo/linea/cono(…, progreso 0..1)` además de animación propia.
- `pisoArena` hace el piso con huecos reales, sombras de contacto y pozos. Los huecos llevan marco y algo adentro (nunca un rectángulo negro pelón).
- `t` es el `Taller` (`src/render/taller.js`, lee su cabecera): todo se junta en pocas mallas. Lo que se mueve va en `t.grupo(nombre, fn, {pos, rot})`.
- Piezas orgánicas o héroe: escúlpelas con `herramientas/modelos/kit.py` (mira `objetos.py`; se corre con `/opt/bl/venv/bin/python`) y ponlas con `t.modelo(PACK, 'nombre', {pos, rot, esc})`. Un pack por escenario: `recursos/modelos/arena_<id>.{json,bin}`, ≤ 350 KB.
- Presupuesto por arena: ≤ 60 llamadas de dibujo sin contar muñecos, ≤ 150 mil triángulos, atlas de 2048 sin llenarse (si sale «atlas lleno», baja `px`). Debe verse bien también con `"calidad":"baja"` y sin las imágenes de artistas (`SIN_ARTISTAS=1`).

## Contrato del elenco (enemigos, jefes, objetos de nivel)
`crearEnemigo(type, { mundo, s })`, `crearJefe(type, { mundo, s })`, `crearProp(type, { mundo, s })` → `{ root: THREE.Group, update(dt, s, tiempo), evento(e, S), fuera(dt)?, dispose() }`.
- El mundo mueve `root.position.x/z` (ya interpolado) y tú animas lo demás a partir de `s` (`act`, `actT`, `actDur`, `face`, `hp`, `stun`, `invuln`, `y`, `parts`…; ver `src/sim/enemigos.js`, `src/sim/jefes.js`, `CONTRATO.md`). Ángulos: `rotation.y = Math.PI/2 − s.face` para un modelo que mira a +Z.
- Los avisos de ataque (`state.tele`) ya los dibuja el mundo. Tú pones la **anticipación del cuerpo**: agacharse, inflarse, temblar, brillo; golpe con aplastar-y-estirar; y recuperación. Al recibir daño: destello (`mat.userData.u.uFlash`), sacudida y pedazos con `mundo.fx`.
- `evento(e, S)` recibe foeSpawn/foeHit/foeBlock/foeKo/foeCrash, bossAct/bossHit/bossStun/bossPhase/bossKo/partKo/steal. Muerte de enemigo: se desarma o se arruga como cartón; `fuera(dt)` regresa `true` cuando ya terminó de irse.
- Materiales con `vinil()`/`tela()` de `src/render/materiales.js`; una malla por parte animada, con la pieza ya unida (`PACK.geometry([...])`).

## Cómo revisar
`VISOR=pruebas/escena.js node pruebas/visor.mjs pruebas/capturas/<tuyo>.png '<json>' 1600x900`. Opciones en `pruebas/escena.js`: `arena, n, calidad, jug, estado, evs, toma:{x,z,d,incl,y,giro}, cuadros`. **Mira cada captura con la herramienta Read, critícala como director de arte y corrige; mínimo 4 rondas por escenario/personaje**, con vista completa y con acercamientos. Entrega solo lo que presumirías en la portada de la tienda.
Son 4 núcleos compartidos entre varios equipos: máximo 2 capturas al mismo tiempo, borra tus capturas viejas, y cierra lo que abras.
No uses comandos de git que cambien estado (yo hago los commits). No edites archivos de otros equipos; si necesitas un cambio en un archivo común, dilo en tu reporte.
