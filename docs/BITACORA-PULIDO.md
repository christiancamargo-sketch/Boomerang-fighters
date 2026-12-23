# Bitácora de pulido · GORRAZO 1.0

Cada **vuelta** es: revisar algo concreto en el juego de verdad → anotar lo que está mal → corregirlo → volver a revisar.
Aquí solo se cuentan las vueltas que sí se hicieron. Meta pedida: 50.

| # | Qué se revisó | Qué se encontró | Qué se corrigió |
|---|---|---|---|
| 1 | Menús en celular acostado (844×390) | Tarjetas que tapan botones, textos cortados | Reglas propias para pantalla baja |
| 2 | Menús en celular parado (390×844) | Escenarios y ajustes encimados o fuera de pantalla; cámara lejísimos con niebla rosa | Diseño vertical completo; la cámara sigue al jugador y la niebla se ajusta a la distancia |
| 3 | Vestidor y tienda en celular parado | La ficha tapaba al personaje; las prendas se salían | Personaje arriba, ficha compacta y prendas abajo |
| 4 | Resultados, Copa y modos | Quien quedaba en cuarto se escondía detrás del panel | El podio se recorre a la derecha |
| 5 | Mundo gris de la historia | Todo el cuadro se lavaba, hasta los personajes | Solo el escenario pierde color y lo recupera por zonas conforme avanzas |
| 6 | Diálogos | El logo de la gorra salía al revés (espejo) y el busto se asomaba bajo el globo | Sin espejo y recorte exacto |
| 7 | Retratos | Se veían deslavados: doble conversión de color | Color real; se agregaron las fotos de los siete jefes |
| 8 | Entrada de jefes | El jefe se quedaba flotando fuera de cuadro | Cae, se burla y pelea sin volver a caer |
| 9 | Memoria al cambiar de escenario | Se quedaban geometrías, sombras y fondos sin liberar | Se liberan todos al desmontar |
| 10 | Humo en calidad baja | Destello amarillo | Color y transparencia separados en el sombreador |
| 11 | Sala Wi-Fi de punta a punta (anfitrión, invitado y celular de control) | Las gorras del control salían todas iguales | El control lee bien el catálogo |
| 12 | Avisos de ataque de jefes y trampas | Se vaciaban en vez de llenarse | Ahora se llenan hasta el golpe |
| 13 | Memoria partida tras partida (26 seguidas) | Crecía sin parar: de 59 a 677 piezas en la tarjeta de video | Se sueltan escaparate, mundo y letreros; bardas y escudos comparten piezas. Se estabiliza en unas 90 |
| 14 | Mezcla de sonido grabada en una partida real | Volumen general bajo (−21.6 LUFS) y rebotes casi mudos | Más ganancia antes del limitador: −17.6 LUFS sin saturar |
| 15 | Progreso guardado con datos dañados | Un dato nulo tumbaba el arranque; cerrar rápido perdía lo último | Se valida todo, se guarda copia de lo dañado y se escribe al cerrar (6 pruebas nuevas) |
| 16 | El celular le quita el video al juego | Al volver, todo se veía oscuro | Pausa sola y rehace la luz ambiental |
| 17 | Una partida que no logra arrancar | Se quedaba trabada tras la cortina | Regresa al menú con aviso |
| 18 | Pantalla que se apaga jugando con control | Solo estaba resuelto en el celular de control | El juego también la mantiene encendida |

**Revisado sin encontrar fallas:** motor WebKit (el de iPhone) y Firefox en computadora; costuras de los nueve temas; los 67 sucesos del juego tienen sonido; los 25 niveles y todos los modos terminan sin errores con bots.
