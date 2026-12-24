# Castefa City · Verano

Una tarde de verano en Castelldefels. El juego abre en tercera persona en la playa de Lluminetes, junto a El Péndulo y las pistas de vóley.

## Presentación

Abre **Castefa-City.html** en un navegador de escritorio con WebGL 2 y aceleración gráfica. El archivo incluye el juego, la cartografía, las fuentes y los créditos. Puede copiarse por separado y funciona sin conexión. El sonido empieza desactivado. Pulsa **V** o toca el altavoz para activarlo.

Para mostrar las tres experiencias en un par de minutos, empieza caminando hacia las redes con **W**. Mantén **Mayús** para correr. Pulsa **E** junto a la pista y **Espacio** para sacar. Sal del partido con **Esc**. Pulsa **M** y elige **Coche** para arrancar en Ribera de Sant Pere. Después, usa **M** para ir al centro o al castillo. Desde el menú de pausa puedes volver a la playa.

## Controles

| Acción | Teclado y ratón |
| --- | --- |
| Moverse o conducir | W, A, S, D o flechas |
| Girar la cámara y cambiar la distancia | Arrastrar y usar la rueda |
| Correr | Mantener Mayús |
| Saltar a pie o frenar en coche | Espacio |
| Jugar en la pista más próxima, subir o bajar del coche | E |
| Sacar o devolver el balón | Espacio |
| Pasarle el balón a Darío | Q |
| Golpear con el bate de béisbol | F o botón «Bate» |
| Clavar el punzón de cocina (5 pinchazos matan) | H o botón «Punzón» |
| Abrir o cerrar el mapa de viaje rápido | M o clic en el minimapa |
| Pausar la exploración, salir del partido o cerrar el mapa | Esc |
| Pausar durante el partido | Botón de pausa |
| Ocultar o recuperar la interfaz de exploración | H |
| Activar o silenciar el sonido | V |

En pantalla táctil usa el mando de la izquierda y el botón de acción de la derecha. Arrastra la vista para orientar la cámara. Toca el minimapa para viajar. Durante la exploración, el mando permite correr al llevarlo hasta el borde.

El partido es individual contra la máquina. Corre al círculo de recepción y pulsa el botón de golpeo. Anticipar el golpe prepara una devolución y esperar al último momento permite rematar. Gana quien llegue a cinco puntos. Al terminar, vuelve a pulsar para repetir.

## Alcance

La demo incluye la playa, el paseo, calles transitables, la Plaça de l’Església, Santa Maria, el Ayuntamiento y el castillo. Las huellas de edificios y los ejes de las vías proceden de OpenStreetMap. Las plantas combinan etiquetas de OpenStreetMap y estimaciones del Catastro. La escala horizontal está comprimida para facilitar el recorrido, especialmente entre el paseo y la orilla. Los cuatro campos de vóley interpretan la zona deportiva cartografiada como un conjunto.

Se han recreado las fachadas, las terrazas y el paisaje con geometría propia. El terreno jugable es esencialmente plano. Las carreteras y vías se representan a nivel, el tráfico es ambiental y la demo se limita a exteriores en verano. La hora y la temperatura pertenecen al juego.

[Fuentes geográficas y regeneración de los datos](geo/README.md) · [Créditos cartográficos](public/geo/creditos.txt) · [Licencias de fuentes y software](public/licencias.txt)

## Desarrollo y comprobaciones

Si eres un agente codificador, empieza por [AGENTS.md](AGENTS.md).

Para trabajar con el código fuente se ha usado Node.js 22 con npm.

```sh
npm ci
npm run dev
```

| Comando | Resultado |
| --- | --- |
| `npm test` | Comprueba datos, colisiones, física, orientación, animaciones y partidos a distintas frecuencias. |
| `npm run check` | Tests, demo compilada y prueba de funcionalidades en navegador (escritorio y móvil). Ver [docs/FUNCIONALIDADES.md](docs/FUNCIONALIDADES.md). |
| `npm run build` | Compila la web en `dist/` para servir desde la raíz de un sitio. |
| `npm run demo` | Regenera la web y el archivo autónomo `Castefa-City.html`. |
| `npm run smoke` | Abre la demo autónoma en Chromium sin conexión y recorre la playa, el partido, el coche y los destinos. |
| `npm run smoke -- --mobile` | Repite los controles principales con emulación táctil y rotación. |

Las pruebas del navegador requieren Chromium de Playwright. Usa `npx playwright install chromium` o indica una instalación existente mediante `CHROMIUM_PATH`. Genera primero el HTML con `npm run demo`. Las capturas se guardan en `test-results/`. La compilación conserva un módulo JavaScript único para poder incrustarlo en la demo.
