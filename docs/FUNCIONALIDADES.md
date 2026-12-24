# Funcionalidades de Castefa City

Lista de lo que el juego debe hacer siempre. Ningún cambio puede romper una
fila. Cada fila dice cómo se comprueba:

- **unit**: `npm test` (carpeta `test/`).
- **nav**: prueba en navegador `scripts/smoke.mjs`. El paso lleva el
  identificador entre corchetes. Se ejecuta con `npm run check`.
- **visual**: se revisa a ojo en las capturas de `test-results/`.

> AGENTE CODIFICADOR: si añades una funcionalidad, añade su fila aquí con un
> test unit o un paso nav. Si una fila solo es visual, intenta automatizarla.

## Mundo y fidelidad al Castelldefels real

| ID | Funcionalidad | Comprobación |
| --- | --- | --- |
| F-MUN-01 | Los datos OSM cargan: más de 3000 edificios, Passeig Marítim, Avinguda dels Banys | unit `world.test.js` |
| F-MUN-02 | Las pistas de vóley coinciden con la zona deportiva de OSM, entre el paseo y la orilla | unit `world.test.js` |
| F-MUN-03 | El punto de inicio y el coche no están dentro de ningún edificio | unit `world.test.js` |
| F-MUN-04 | El Péndulo desde la playa: tarima elevada, barandilla de vidrio, pérgola de troncos, toldo terracota, lámparas de rafia y ala de piedra con arco (Street View, junio de 2026) | visual `pendulo.jpg`, `playa.jpg` |
| F-MUN-05 | Paseo de losas grises, dunas con cercas de cuerda, lavanda y pasarelas de tablones | visual `playa.jpg`, `pendulo.jpg` |
| F-MUN-06 | Redes con postes de madera y cinta roja en fila a lo largo de la orilla; torre de socorrista amarilla | visual `playa.jpg`, `voley.jpg` |
| F-MUN-07 | La plaza de l’Església, Santa Maria, el Ayuntamiento y el castillo se ven y se nombran | nav (destinos 3 y 4) |
| F-MUN-09 | Texturas procedurales sin imágenes: asfalto con árido, aceras de panot, estuco de fachadas, tejido y piel de los personajes (`surfaces.js`) | visual `coche.jpg`, `plaza.jpg` |
| F-MUN-10 | Pinos piñoneros y árboles de calle con ramas; personajes y coches con sombreado suave | visual |
| F-MUN-11 | El sol baja hacia el oeste (tras el Garraf) de las 17:30 a las 20:00, y cielo, nubes, niebla, agua y luces se vuelven dorados | unit `daylight.test.js`, nav `atardecer.jpg` |
| F-MUN-12 | Vida en la playa: gente tumbada y sentada en toallas y bañistas en el agua; el balón apenas bota en la arena | visual `playa.jpg` |
| F-MUN-13 | Horizonte real: el Garraf calizo al oeste, colinas al norte y el delta del Llobregat llano al este | visual `playa.jpg`, `atardecer.jpg` |
| F-MUN-14 | Azoteas con pretil y aparatos; contenedores de recogida selectiva junto al bordillo, que bloquean el paso | visual `coche.jpg` |
| F-MUN-15 | Coches aparcados en cordón en calles urbanas (nunca en la autovía), que bloquean el paso a pie y en coche | visual `coche.jpg` |
| F-MUN-16 | Cielo fotográfico con nubes que pasa de la tarde a la puesta de sol, con el sol de la foto alineado con el que proyecta las sombras; luz de entorno (IBL) del mismo cielo | visual `playa.jpg`, `atardecer.jpg` |
| F-MUN-17 | Texturas fotográficas PBR: arena, asfalto, acera, césped, estuco y madera, también en la demo sin conexión | visual, demo |
| F-MUN-18 | Mar con reflejo de Fresnel del cielo fotográfico, camino de luz del sol al atardecer, agua transparente en la orilla y espuma donde rompe | visual `mar.jpg`, `atardecer.jpg` |
| F-MUN-19 | Copas de árbol con ramitas fotográficas: pino piñonero de agujas en parasol y árboles de calle de hoja pequeña, sin bordes recortados ni halos de oclusión | visual `coche.jpg`, `plaza.jpg` |
| F-MUN-20 | Matorral de duna con hojas fotográficas y ropa de los personajes con tejido de algodón real (la piel queda sin textura de tela) | visual `pendulo.jpg`, `llegada.jpg` |
| F-MUN-21 | Reserva de dunas continua en toda la playa (también ante El Péndulo y las pistas): orden mar → playa/pistas → reserva con hierbas pequeñas y valla de cuerda → paseo → edificios, con accesos entre pistas | visual `llegada.jpg`, `pendulo.jpg` |
| F-MUN-22 | Dentro de El Péndulo (bar, restaurante y discoteca), tras el ventanal: pista de baldosas de colores, bola de espejos y cabina; bailan jubilados, calvos la mayoría y algo encorvados, y en la barra unos cuantos huelen la harina de pan blanco. Se entra a pie desde la playa por un paso a ras de arena que corta la tarima hasta la puerta del ventanal (rótulo DISCO), y también por el lateral oeste. Suena reguetón sintetizado (dembow a 95 ppm): a tope dentro, tapado y más bajo fuera | unit `club.test.js` |
| F-MUN-23 | En la discoteca de El Péndulo, seis de los jubilados que bailan son una banda: cuando el jugador entra a pie, van a por él corriendo (3,6 m/s, más lentos que el jugador corriendo), lo persiguen también fuera, por las puertas, y le dan puñetazos que lo empujan. Si se aleja más de 45 m o se sube a un vehículo, vuelven a su sitio a bailar. Se les puede pegar con el bate, la motosierra y el punzón | unit `club.test.js` |
| F-JUG-01 | Los puñetazos de la banda de la discoteca hacen sangrar al jugador (`health.js` sobre `blood.js`): cada 5 golpes pierde un brazo (primero el derecho, el bate sigue en la mano izquierda) y al 15.º se muere: cae de espaldas, se queda tirado 5 s y reaparece en la playa limpio y con los dos brazos | unit `health.test.js` |
| F-MUN-08 | El juego funciona sin conexión desde `Castefa-City.html`, sin peticiones externas | nav (modo sin conexión) |

## Física

| ID | Funcionalidad | Comprobación |
| --- | --- | --- |
| F-FIS-01 | El peatón acelera con inercia, corre más rápido que anda y frena al soltar | unit `physics.test.js`, nav |
| F-FIS-02 | La arena seca reduce la velocidad y el agarre frente al paseo | unit `physics.test.js` |
| F-FIS-03 | El salto sigue una parábola con g = 9.81 m/s², aterriza y amortigua | unit `physics.test.js`, nav |
| F-FIS-04 | Sin doble salto; margen de reacción y memoria de pulsación | unit `physics.test.js` |
| F-FIS-05 | Edificios, tarimas, árboles y redes bloquean el paso; el jugador se desliza por las paredes | unit `physics.test.js`, `world.test.js`, nav |
| F-FIS-06 | El coche hace 0-100 km/h en unos 5-7 s y no supera los 100 km/h | unit `physics.test.js` |
| F-FIS-07 | Frenar detiene el coche sin meter la marcha atrás; parado, la misma tecla da marcha atrás | unit `physics.test.js` |
| F-FIS-08 | A más velocidad, menos giro; al chocar, el coche rebota y pierde velocidad | unit `physics.test.js` |
| F-FIS-10 | Se puede entrar andando en el mar hasta ~9 m: el agua frena, el cuerpo se hunde hasta la cintura y no se puede saltar | unit `physics.test.js`, nav `mar.jpg` |
| F-FIS-11 | Al vadear salen ondas en el agua alrededor del jugador, más seguidas al moverse | visual `mar.jpg` |
| F-FIS-09 | El balón de vóley sigue una trayectoria con gravedad y el partido es estable de 15 a 144 fps | unit `world.test.js` |

## Jugador, coche y cámara

| ID | Funcionalidad | Comprobación |
| --- | --- | --- |
| F-PER-10 | Personas de cerca (< 30 m) con malla de detalle alto: cara con ojos (esclerótica, iris, pupila), párpados, cejas, nariz, labios y orejas; manos con dedos; pelo de mechones con textura procedural; piel con poro, rubor y translucidez cálida. De lejos, malla ligera | visual `plaza.jpg`, retrato con `castefa.camera` |
| F-PER-11 | Ropa de baño creíble: bañador corto en hombres (pecho y brazos al aire), biquini o bañador entero de pierna alta en mujeres, y todos descalzos con dedos de los pies; cuerpos femeninos con pecho y cadera; gafas de sol de lentes redondeadas y gorra de visera curva | visual, fila con `castefa.scene` |
| F-PER-12 | Proporciones reales: cabeza ≈ 1/7,5 de la altura (HEAD_SCALE), cuello acorde; zapatillas con suela, puntera, cuello y cordones | visual, fila con `castefa.scene` |
| F-PER-13 | Barba de pocos días en algunos hombres (tipo de superficie 4) con contorno de patilla, mejilla y bigote; iris con su color sin reflejo grisáceo | visual, primer plano con `castefa.camera` |
| F-PER-14 | Tres peinados cortos según la persona (flequillo, corto despuntado, peinado de lado) además de melenas; pantalón corto sin bulto en la entrepierna | visual, fila con `castefa.scene` |
| F-PER-01 | WASD o flechas mueven al jugador relativo a la cámara; Mayús corre; Espacio salta | nav |
| F-PER-02 | El cuerpo se inclina al acelerar y al girar, y flexiona las rodillas al aterrizar | visual |
| F-BAT-01 | F o el botón «Bate»: saca un bate de béisbol y golpea a la persona más cercana (hasta 2,9 m, mejor si está delante); cae de espaldas, se levanta y vuelve a su camino. Solo sangra Darío. No hay bate en el coche ni en el partido | unit `bat.test.js`, nav `bate.jpg` |
| F-SAW-01 | G o el botón «Motosierra»: la arranca (dos tirones de cuerda), petardea al ralentí mientras la lleva en la mano y chilla al cortar (sonido sintetizado en `sound.js`). El tajo tumba a la persona más cercana (hasta 2,4 m), que se levanta y sigue; a Darío le arranca un brazo en cada tajo, desde el primero (F-DAR-07). No hay motosierra en el coche ni en el partido | unit `bat.test.js`, nav `motosierra-golpe.jpg`, `motosierra.jpg` |
| F-ARM-01 | H o el botón «Punzón»: punzón de cocina en la mano. Cada pinchazo hace sangrar a la persona más cercana (hasta 2,2 m) sin tumbarla; al quinto (`STABS`) se muere, cae y se queda tirada. Los muertos reviven cuando el jugador se aleja más de 120 m (`REVIVE`). Vale también con los de la discoteca | unit `bat.test.js` |
| F-ARM-02 | Todos sangran como Darío (`blood.js`, hasta 30 personas con sangre propia): el bate los tumba y, del cuarto batazo en adelante, les arranca un brazo; la motosierra, uno en cada tajo | unit `bat.test.js` |
| F-ARM-03 | Darío también se muere con cinco pinchazos (`DARIO_STABS`): los primeros le hacen sangrar y protestar sin tumbarlo; al quinto cae, se queda callado en el suelo y revive en su sitio cuando el jugador se aleja más de 70 m | unit `bat.test.js` |
| F-CAB-01 | El Cabezón: ser negro azabache con una cabeza enorme (×4,2), ojos que brillan y un anillo de luz girando, que pasea por la arena al este de El Péndulo (X 40–150) y se acerca despacio si te ve. A menos de 14 m te arrastra hacia él (velocidad 30/d, hasta 6,8 m/s: andando no te escapas a 5 m, corriendo sí); a menos de 2,6 m te atrapa y flotas en órbita alrededor de su cabeza 6 s, hasta que te escupe lejos. En un vehículo no le afecta | unit `cabezon.test.js` |
| F-COC-01 | E junto al coche: subir; W acelera (km/h > 8) | nav |
| F-COC-02 | Espacio frena hasta parar; E baja del coche | nav |
| F-COC-03 | La carrocería cabecea al frenar y se inclina en las curvas | visual |
| F-COC-04 | El coche choca con el tráfico y rebota; el tráfico para si tiene delante el descapotable o al jugador a pie | unit `physics.test.js` |
| F-COC-06 | El tráfico frena detrás de otros coches (en un cruce atascado sigue a los 5 s) y ante quien pasea; los paseantes paran ante un coche y, si no se aparta en 2 s, dan media vuelta | unit `life.test.js` |
| F-COC-05 | Atropellos: a más de 2 m/s el coche tumba a quien pilla (se levanta y sigue; Darío sangra); más despacio, la persona lo para | unit `bat.test.js` |
| F-TRA-01 | Tractor con pala en la arena, al este de El Péndulo (también en el mapa, destino «Tractor»): E para subir y bajar; lento (≤ 25 km/h) y solo por la playa y la orilla | unit `tractor.test.js`, nav `tractor.jpg` |
| F-TRA-02 | Pala: F (botón «Pala») la sube o la baja; abajo y avanzando por la arena se llena; G (botón «Vaciar») vuelca el cazo y deja un montón de arena, que se puede volver a cargar | unit `tractor.test.js`, nav `tractor-pala.jpg`, `tractor-monton.jpg` |
| F-TRA-03 | Con la pala abajo arrastra a quien pilla por delante (hasta 6); con la pala arriba los levanta en el cazo; al dar marcha atrás, pararse o vaciar se caen, se levantan y siguen. A Darío lo tumba. Con la pala arriba, el morro tumba a quien atropella | unit `tractor.test.js` |
| F-CAM-01 | Arrastrar gira la cámara; la rueda cambia la distancia; los edificios no la atraviesan | visual |

## Vóley

| ID | Funcionalidad | Comprobación |
| --- | --- | --- |
| F-VOL-01 | Cuatro pistas jugables; E junto a cualquiera empieza el partido desde su línea de saque | unit `world.test.js`, nav |
| F-VOL-02 | Saque, recepción, remate y marcador a cinco puntos; repetir y salir | unit `world.test.js`, nav |
| F-VOL-03 | Pausa durante el partido y salida con Esc | nav |

## Darío

| ID | Funcionalidad | Comprobación |
| --- | --- | --- |
| F-DAR-01 | Darío, argentino flaco de cincuenta y pico con gorro de punto y camiseta amarilla de socorrista, espera junto a las pistas, viene cuando el jugador se acerca a pie, rodea las redes y se vuelve cuando se va | unit `dario.test.js`, nav `dario.jpg` |
| F-DAR-02 | Habla en bocadillos: pide el balón, se felicita en tercera persona, presume de saque (con el gesto) y protesta; con el sonido activado usa una voz local del dispositivo, de hombre si la hay (si no, más grave), y con pronunciación porteña cuando no es argentina (`accent`), sin peticiones externas | unit `dario.test.js`, nav |
| F-DAR-03 | Q o el botón «Pásasela a Darío»: devuelve dos de cada tres pases; el tercero lo falla y la culpa es del jugador | unit `dario.test.js`, nav `dario-pase.jpg` |
| F-DAR-05 | Un batazo tumba a Darío, que es inmortal: insulta desde el suelo (donde también se le puede dar), se levanta y, con cada golpe, insulta más, calla menos, se tambalea y lleva más sangre de dibujos animados (`blood.js`; se quita con `BLOOD=false`) | unit `bat.test.js`, nav `bate.jpg` |
| F-DAR-06 | Con el sonido activado, cada frase suena con su audio grabado (voz arrogante de ElevenLabs, `public/media/voces/dario/`, incrustado en la demo); si un audio no carga, la voz local del dispositivo | unit `dario.test.js`, nav (`clip` del estado se sirve) |
| F-DAR-07 | Del cuarto batazo en adelante, Darío pierde un brazo (primero el izquierdo, luego el derecho): sale volando con un chorro de sangre, rebota y se queda en la arena con su charco; en el hombro queda un muñón y protesta con frases propias (`brazo`). Con bate y motosierra sigue siendo inmortal; el punzón sí lo mata (F-ARM-03). Va con `BLOOD` | unit `bat.test.js`, nav `dario-brazo.jpg` |
| F-DAR-08 | Dos escenas a suertes cada vez que llegas (`?escena=espera` o `?escena=chica` la fija): «espera», Darío solo junto a las pistas; «chica», pelotea por encima de la red con una chica en biquini (`girl.js`) y le dice cosas bonitas; al vernos llegar se luce delante de ella y, al terminar, ella se sienta en la arena y él viene a decirnos, en voz baja y como un baboso, lo que piensa de ella (bocadillo en cursiva, «Darío, en voz baja»). Un batazo acaba con el peloteo | unit `dario.test.js`, nav `dario-chica.jpg`, `dario-susurro.jpg` |
| F-DAR-04 | Durante el partido comenta los puntos desde la banda | unit `dario.test.js`, visual `partido.jpg` |

## Rendimiento

| ID | Funcionalidad | Comprobación |
| --- | --- | --- |
| F-REN-02 | Escritorio: oclusión ambiental (GTAO), bloom y antialiasing; táctil o `?post=0`: render directo con sombras de contacto | nav (`render.post`) |
| F-REN-01 | Menos de 1500 draw calls y 3 millones de triángulos en cada destino (`window.castefa.state().render`). Referencia con GPU, diciembre de 2026: ~190 llamadas, ~650 000 triángulos, 60 fps | nav |

## Interfaz y sonido

| ID | Funcionalidad | Comprobación |
| --- | --- | --- |
| F-HUD-01 | Minimapa, reloj, nombre de la zona y marcador de destino | nav |
| F-HUD-02 | M abre el mapa de viaje rápido y sus destinos funcionan | nav |
| F-HUD-03 | H oculta y recupera la interfaz | nav |
| F-HUD-05 | `?hora=HH:MM` en la URL empieza la tarde a esa hora (17:30-20:00) | nav |
| F-HUD-04 | Esc abre la pausa; «Volver a la playa» devuelve al inicio | nav |
| F-AUD-01 | El sonido empieza activado (suena desde el primer toque, clic o tecla, que el navegador exige) y V o el botón lo silencian o reactivan | nav |
| F-TAC-01 | En móvil: joystick, botón de acción y orientación horizontal | nav `--mobile` |
