# GORRAZO by INKCAP · juego 1.0

Juego completo en JavaScript + Three.js. Corre en cualquier navegador (computadora, iPhone, Android) y se juega contra la computadora, varios en la misma pantalla, o varios celulares en el mismo Wi-Fi.

## Probarlo

```bash
cd juego && npm install
node build.mjs               # deja dist/index.html (un solo archivo) y dist/control.html
node servidor/servidor.mjs   # abre el juego y permite jugar por Wi-Fi (puerto 7777)
node servidor/empaquetar.mjs # arma los programas de doble clic para Windows, Mac y Linux
```

- `dist/index.html` abre con doble clic, sin internet (contra la computadora y en la misma pantalla).
- Para Wi-Fi hace falta el servidor: un navegador no puede recibir conexiones de otros aparatos por sí solo.
- El arte de los artistas y las fotos de producto **no** están en el repositorio (es público). Sin ellos el juego compila igual, con diseños de reserva. `SIN_ARTISTAS=1` fuerza esa versión.

## Cómo está hecho

| Carpeta | Qué hace |
|---|---|
| `src/sim/` | Las reglas. JavaScript puro, 60 pasos por segundo, sin gráficos. Contrato completo en `src/sim/CONTRATO.md` |
| `src/render/` | Todo lo que se ve: `mundo.js` (partida), `muneco.js` (personajes), `telas.js` (estampados), `fx.js` (efectos), `marcas.js` (aros y avisos en el piso), `elenco/` (enemigos y jefes), `vitrina.js` (menús en 3D), `post.js`, `calidad.js` |
| `src/arenas/` | Los nueve escenarios, armados con `render/taller.js` |
| `src/app/` | El director: `app.js` (flujo), `sesion.js` (una partida), `cine.js` (escenas de la historia), `mesa.js` (asientos), `progreso.js` (XP, gotas, misiones), `entrada.js` (teclado, mouse, mandos, táctil), `retratos.js`, `guardado.js` |
| `src/ui/` | Pantallas (HTML sobre el 3D): `nucleo.js` (pila, foco, cortina), `inicio.js`, `partida.js`, `ropa.js`, `historia.js`, `wifi.js`, `hud.js`, `estilo.css` |
| `src/audio/` | Música y sonidos (`recursos/audio`, sintetizados con `herramientas/audio`) |
| `src/net/`, `servidor/` | Sala Wi-Fi, control en el celular y servidor sin dependencias |
| `src/historia/`, `src/datos/` | Guion, niveles, textos, personajes, ropa |
| `herramientas/` | Scripts que esculpen modelos y sintetizan audio; `fotos.mjs` toma las fotos de los menús |

Convenciones: ángulos en la simulación `a → (x, z) = (cos a, sin a)`; en three.js `rotation.y = π/2 − a`. Ids: 0–7 jugadores, 99 jefe, 100+ enemigos, −1 nadie. El color del jugador va **solo** en aro, estela y marcador, nunca en su ropa.

## Revisarlo

```bash
npm test                                      # todo: reglas, red, guardado y sonido (259 pruebas)
node --test pruebas/sim/                       # solo reglas · pruebas/red/ solo red
node pruebas/maraton.mjs modos                 # todos los modos con bots en la app real
node pruebas/maraton.mjs historia              # los 25 niveles
node pruebas/fuga.mjs gorrazo:callejon aguante:cafe   # memoria entre partidas
node pruebas/wifi.mjs                          # servidor + anfitrión + invitado + celular de control
# Manejar la app y sacar capturas (quedan en pruebas/capturas/app/PREFIJO-nombre.png):
node pruebas/app.mjs PREFIJO 1600x900 "app.ui.ir('modos')" +2500 =modos k:Enter +2000 =mesa
TOQUE=1 node pruebas/app.mjs PREFIJO 844x390 +1500 =portada      # celular acostado, con toque
```

Pasos de `app.mjs`: `'código'` corre en la página · `+ms` espera · `=nombre` captura · `k:Tecla` · `'?expr'` imprime. Variables: `TOQUE=1`, `GUARDADO='{json}'`, `HTML=ruta`, `URLJ=url`.
En la página: `app.ui.ir(id, params)`, `app.ui.modal(id, params)`, `app.pasa(id, params)`, `app.jugar({modo, arena, puntos, jugadores})`, `app.mesaNueva().jugadores()`, `app.nivel('c1n1')`, `app.sesion.S` (estado de la simulación).
