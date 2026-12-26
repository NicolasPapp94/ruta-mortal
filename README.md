# Ruta Mortal

Rally de combate 2D para navegador, inspirado en **Death Rally** (1996), con fierros argentinos:
Fiat 147, Renault 12, Ford Falcon, Chevrolet Chevy, Valiant IV e IKA Torino. Estética de fileteado porteño.

- **Carrera profesional (1 jugador): 6 copas**, una por categoría de auto: Copa Franco Colapinto (147),
  Cocho López (R12), Pechito López (Falcon), Flaco Traverso (Torino), Juan Gálvez (Valiant) y Lole
  Reutemann (Chevy). Cada copa es una **escalera de 4 carreras**: ganás una y se habilita la siguiente; las
  ya ganadas se pueden volver a correr para hacer plata. Termina en una **final con el jefe**, de 6 autos
  (Porsche 911 Turbo, Lancia Stratos, BMW M1, Lamborghini Countach, Ferrari Testarossa y Ferrari F40).
  Al jefe se le gana llegando antes que él o destruyéndolo, y vencerlo abre la copa siguiente. El progreso se
  guarda en el navegador (las partidas de la versión anterior se convierten solas).
- **Jefes que te cazan:** largan primeros y te quieren a vos (`boss.js`). Si te tienen adelante te vienen a buscar:
  se te alinean, te tiran y te chocan; al lado, te tiran el auto encima; si venís atrás te tapan. No se te despegan
  (si quedan atrás aprietan, si se escapan te esperan) hasta el último tramo, que corren a ganar. Recuperan balas y
  minas solos y cuando les queda menos de la mitad de la chapa se calientan. Los demás rivales no les tiran. Si el
  jefe sale de la pantalla, una flecha te dice para dónde está y a cuántos metros. Están calibrados para que alguien
  que maneja como vos, con las mejoras de esa altura, les gane más o menos 1 de cada 3.
- **Cada jefe tiene su poder** (`POWERS` en `shared/cars.js`) y todos avisan antes de usarlo, así que se esquivan:
  - **Porsche 911 — campo minado:** tira las minas de a tres. Los rayos rojos marcan dónde caen: pasá por el hueco.
  - **Lancia Stratos — embestida:** toca bocina, marca el camino en rojo y sale disparado a chocarte. Correte.
  - **BMW M1 — balas que doblan:** te pone la mira encima y la ráfaga te sigue. Volantazo a último momento.
  - **Lamborghini Countach — indestructible:** no le entra nada y te clava los frenos si vas pegado a la cola. Se le
    gana llegando antes.
  - **Ferrari Testarossa — nitro infinito:** más fuerte y casi sin fin; el fuego del escape quema al que va atrás.
  - **Ferrari F40 — todo junto**, con la coraza prendida de a ratos: cuando se le apaga es el momento de tirarle.
- **Jefes que hablan:** cada uno tiene su personalidad y te contesta durante la carrera: se agranda cuando te
  pasa o te pega, y se calienta cuando lo pasás o lo lastimás. Usa el mismo cartel que Fossaroli, en rojo.
  Los textos están en `public/js/game/bosstalk.js`.
- **Rivales a tu altura:** en cada copa los rivales corren con el auto de esa categoría (alguno con uno mejor) y
  nunca con más mejoras de las que vos podés comprar ahí. Las tres primeras carreras son para agarrarle la mano;
  desde la cuarta corren a tu ritmo. La vara es la **vuelta límite**: lo más rápido que da ese auto, con esas mejoras,
  en esa pista y con ese piso (`pace.js` la calcula manejándola). El juego mide cuánto más tardás vos
  (`public/js/driver.js`, de 0 a 100) y arma cinco rivales escalonados alrededor de ese ritmo. Si ganás cómodo
  aprietan un poco más, y si te destrozan aflojan; al jefe se lo mide aparte. Las mejoras igual cuentan: ellos se
  acomodan a tu auto solo en parte. Los números se tocan en `ROOKIE`, `RIVALS` y `BOSS` (`shared/economy.js`).
- **Cómo maneja la compu:** como una persona, va a fondo y levanta el pie solo si ve que no le da. Varias veces por
  segundo se imagina el próximo segundo y pico con la misma física que mueve los autos (`planner.js` y `physics.js`),
  prueba unas cuantas maniobras y se queda con la que más avanza sin irse de la pista, esquivando autos, minas y
  charcos. Qué quiere hacer lo decide `ai.js`: se abre para pasar al que va más lento, se alinea y tira ráfagas al que
  tiene adelante, se la devuelve al que le pegó, usa el nitro donde le rinde y se desvía a buscar las cajas de lo que
  le falta (nitro, balas, chapa o minas).
- **Pista mojada:** hay carreras con lluvia y ahí el auto patina mucho más: se va de cola al doblar, tarda más en
  frenar y las ruedas giran en falso al salir de abajo. Los charcos caen en lugares distintos cada vez y mientras
  los cruzás el auto flota. Las ruedas buenas se notan más que nunca. En las copas el clima de cada carrera se ve
  antes de largar y cambia cada vez que la corrés; siempre hay por lo menos una mojada por copa, menos en las tres
  primeras carreras y en Perito Moreno, que ya es hielo. En el arcade y en el multijugador se elige. El juego mide
  aparte cómo manejás con lluvia. Los números están en `WET` y `PUDDLE` (`physics.js`) y `RAIN` (`shared/economy.js`).
- **La barra brava:** antes de algunas carreras El Bocha, de La Banda del Caño de Escape, te ofrece un
  trato (destruir autos, ganar, ganar sin disparar, podio con el auto entero, juntar monedas). Si aceptás
  y cumplís cobrás el doble de todo; si no, se llevan todo. Siempre podés rechazarlo. Están pensados para que un
  buen piloto los cumpla la mitad de las veces o menos; lo que piden cambia según la copa y el largo de la carrera
  (`MISSIONS` en `shared/economy.js`).
- **El préstamo de la barra:** si ninguno de tus autos llega al 30% de chapa y no te alcanza para arreglarlo, El
  Bocha te presta $200. Si no lo agarrás, se termina tu carrera profesional y arrancás de cero. Se devuelven
  $300 si pagás todo junto o 4 cuotas de $100 ($400); si pagás alguna cuota y después cancelás, cada cuota que
  falte sale $75. Vienen a cobrar después de cada carrera y hay que pagar algo, salvo que la cuota te deje sin
  poder largar. Si te volvés a fundir debiendo, perdés. Los montos están en `LOAN` (`shared/economy.js`).
- **Triunfo por KO:** si nadie llegó todavía y queda un solo auto entero, gana ese (también en el
  multijugador, decidido por el servidor).
- **Tu auto, a la vista:** al largar tiene un aro amarillo y un cartel con tu nombre; después, un
  triangulito amarillo arriba.
- **Juan Fossaroli te explica el juego y comenta las carreras:** la primera vez que entrás a la carrera
  profesional, un cronista de boxes (rubio) te cuenta cómo es todo (se puede omitir y volver a ver). Durante
  la carrera aparece abajo con su foto comentando: la largada ("¡Saludos desde Rosario!"), los sobrepasos,
  las bajas, las minas, los palos contra el muro, la última vuelta, la llegada y el clima ("Parece que se
  viene la lluvia aquí en…"). Es un homenaje: el dibujo es genérico y los textos son inventados.
- **Concesionaria:** arrancás con un Fiat 147 y con la plata que ganás vas comprando el resto: R12
  ($1.200), Falcon ($2.400), Torino ($3.600), Valiant ($4.800) y Chevy ($6.000). Están escalonados: el 147
  es el más básico (lento, patina y la dirección responde tarde) y cada uno es claramente mejor que el
  anterior; en La Boca una vuelta tarda 47 s con el 147, 42 s con el R12 y 34 s con la Chevy. Los
  autos salen de fábrica: las mejoras y la chapa son de cada auto y no se pasan a otro.
- **Manejo:** cada curva tiene un límite de agarre: si entrás pasado el auto no dobla y se va de largo,
  así que hay que frenar antes (las ruedas suben ese límite: es la mejora que más se nota). La dirección
  no responde al instante y si derrapás de más las cubiertas se van de cola. La compu calcula su velocidad
  de curva con el mismo límite.
- **Historial de carreras:** desde el menú (o la pantalla de copas) ves tus últimas 200 carreras con el
  tiempo de cada vuelta, tu auto y mejoras, el puesto y el mejor rival. "Copiar historial" las deja en texto
  para pegarlas y comparar tiempos.
- **Vueltas rápidas:** ranking con la mejor vuelta de cada piloto en cada pista (vos, rivales, jefes y los del
  multijugador), desde el menú o la pantalla de copas. La vuelta récord aparece también en cada carrera de la
  copa, en el arcade y en los resultados, y si la bajás corriendo te avisa en el momento. Se guarda en el
  navegador (`rm.laps`).
- **Registro de manejo:** cada carrera contra la compu queda anotada (por dónde vas, velocidad, qué apretás,
  distancia a los rivales y golpes, 5 veces por segundo) en la carpeta `registros/`, para ajustar la dificultad
  con datos. Lo guarda el servidor solo si jugás en la misma compu donde corre; no se manda a ningún otro lado,
  no va al repositorio y quedan las últimas 150 carreras. Se puede borrar cuando quieras.
- **Tiempos en carrera:** arriba a la izquierda se ve el tiempo total, el de la vuelta en curso y tu mejor vuelta
  de esa carrera. Al cruzar la línea queda clavado unos segundos lo que hiciste, con la diferencia contra tu
  mejor vuelta (verde si mejoraste, naranja si no, dorado si es récord). En los resultados figura la mejor
  vuelta de cada piloto.
- **Minas inmediatas:** se arman apenas caen (`MINE_ARM` en `race.js`), así que al que viene pegado atrás le
  explotan en la trompa. La compu tampoco llega a esquivar una recién tirada.
- **Ítems al azar:** monedas y cajas (chapa, balas, nitro y minas) cambian de lugar en cada carrera y cada vez
  que reaparecen. Todo sale de una semilla que en el multijugador manda el servidor, así todos ven lo mismo.
- **Arcade · Carrera rápida:** una carrera suelta, sin plata ni daño que quede. Elegís pista (o al azar),
  hora, piso seco o mojado, vueltas, auto, color y cada mejora; y para los rivales cantidad (0 = contra reloj), dificultad, autos,
  mejoras y si aparece alguno de los 6 jefes. Guarda tu mejor tiempo por pista. También existe en el
  multijugador: el anfitrión elige el modo Arcade y cada piloto arma sus mejoras en la sala.
- **Multijugador (Gran Premio Juan Manuel Fangio):** salas de hasta 6 pilotos con código de 4 letras, bots opcionales para
  completar la grilla (con autos parejos a los de los humanos) y taller entre carrera y carrera. En modo
  progresivo las pistas rotan entre un GP y otro pero siempre van de menos a más difíciles, y los bots se
  ponen más picantes carrera a carrera. El anfitrión elige cuántas carreras, qué pistas, si hay noches y si
  aparece el jefe en la final.
- **9 pistas con lugares argentinos:** Bosques de Palermo (Planetario), Costanera Norte (El Monumental),
  Rosario (Monumento a la Bandera), Purmamarca (Cerro de los Siete Colores), La Boca (La Bombonera),
  Microcentro (Obelisco y Cabildo), Altas Cumbres, Perito Moreno (piso helado) y Conurbano. Cada una con
  sus colores en cordones y muros (azul y oro en La Boca, rojo y blanco en Núñez, celeste y blanco en
  Rosario, los Siete Colores en Purmamarca...), banderas argentinas y de los clubes del barrio que
  flamean, carteles, tribuna con hinchas y el nombre del lugar pintado en el asfalto.
- **Arte en imágenes:** autos, explosiones, humo, fuego, disparos, ítems, árboles, techos, suelos,
  monumentos, personajes e íconos están en `public/img/` (PNG con transparencia; los suelos se repiten como
  textura). Los autos de los jugadores vienen pintados de rojo y se repintan del color de cada piloto; los
  de los jefes conservan sus colores. `public/js/game/assets.js` carga todo al arrancar, y si falta alguna
  imagen el juego dibuja la versión hecha por código, así que se puede reemplazar o sacar cualquiera.
  Los autos están en `ART` (`sprites.js`); las animaciones son grillas de 4x4 o 2x2 cuadros.
- **Sonido:** `public/js/game/audio.js` sintetiza todo con WebAudio. El motor se arma explosión por
  explosión según los cilindros de cada auto (el 147 no suena como la Chevy), con caja de cuatro marchas,
  cambios y petardeo al soltar. Si en `public/sfx/` hay archivos con los nombres de
  `public/sfx/LEEME.txt`, el juego usa esos en lugar del sonido sintetizado; qué pedir está en
  `assets_nuevos/PEDIDO_SONIDOS.md`. Los archivos de `public/sfx/` se generaron con
  [ElevenLabs](https://elevenlabs.io) (plan gratis: uso no comercial y con mención).
- **Choques con forma de auto:** cada auto choca como un rectángulo redondeado (no como un círculo), con
  rebote, rozamiento y giro si el golpe es descentrado.
- **Chatarra en la pista:** los autos destruidos quedan como obstáculo pesado: se pueden empujar y frenan
  las balas, pero al chocarlos sólo se daña el auto sano (y no cuenta como baja para nadie).
- **Las carreras no esperan a los bots:** cuando todos los humanos llegaron o quedaron afuera, se cierra.
  A los que seguían corriendo se les calcula un tiempo según lo que les faltaba y su ritmo.
- **Homenajes:** carteles en las pistas y datos en la pantalla de carga sobre Fangio, Reutemann, el Flaco
  Traverso, Cocho y Pechito López y Franco Colapinto; las copas llevan nombres de pilotos argentinos.
- **Noche:** cualquier pista puede correrse de noche; los autos tienen faros, luces traseras y de freno.
- **Economía:** premio por posición + monedas que juntás en la pista + plata por cada rival que destruís
  + bonus por ganarle al jefe (completo la primera vez, 40% si lo volvés a correr).
- **Taller:** reparar la chapa y mejorar ruedas, carrocería, armas, pinchos (alambre de púas, pinchos de
  chapa, sierras), minas y motor y turbo. Las **ruedas** se notan mucho: de fábrica el auto patina y dobla
  feo (60% de agarre); con slicks agarra casi el doble. El **motor y turbo** da la velocidad: cada nivel suma
  3,5% de velocidad final y 4% de empuje, además del nitro. La **carrocería** da vida y además blinda contra
  choques, balas y minas. Los niveles altos se habilitan a medida que abrís copas (en el GP, a medida que se
  corren carreras).
- **Daño persistente:** el daño queda de una carrera a otra. Los choques siempre sacan vida y más cuanto
  más rápido pegás. Si la chapa llega a cero, quedás afuera sin premio. Reparar sale $2 por punto de
  vida. Con menos del 30% de chapa no te dejan largar: en la carrera profesional, si no te alcanza, aparece la
  barra con el préstamo; en el Grand Prix, "los muchachos del barrio" te emparchan gratis hasta el 30%.
- **Rivales a la vista:** cada rival muestra su barra de vida arriba del auto y en la tabla de posiciones.
- **FPS a la vista:** arriba a la derecha, siempre: el promedio del último segundo y el peor momento de los últimos
  cinco ("mín"). El de cada carrera queda también en su registro. La noche y la lluvia se dibujan con imágenes ya
  hechas (`lights.js`): no volver a usar degradés ni trazos sueltos por cuadro, en 4K se comen los FPS.

## Controles

| Tecla | Acción |
|---|---|
| ↑ / W | Acelerar |
| ↓ / S | Frenar / marcha atrás |
| ← → / A D | Doblar |
| Espacio | Ametralladora |
| Shift | Turbo |
| X / M | Tirar mina |
| Esc / P | Pausa |

También anda con joystick (gatillos, A dispara, B mina, X turbo).

## Correrlo en tu compu

Necesitás [Node.js](https://nodejs.org) 18 o más nuevo.

```bash
git clone https://github.com/NicolasPapp94/ruta-mortal.git
cd ruta-mortal
npm install
npm start
```

Abrí http://localhost:3000. Para probar el multijugador abrí dos pestañas (o entrá desde otra compu de tu red
con `http://IP-DE-TU-PC:3000`).

`npm run check` revisa la sintaxis de todo el código y la geometría de las 9 pistas (radio mínimo de curva y
separación entre tramos). Es lo mismo que corre GitHub antes de deployar.

## Deploy en Oracle Cloud (opcional)

Para jugar en tu compu no hace falta nada de esto, y subir cambios al repo no publica el juego.

El servidor corre en Docker: un contenedor con el juego (Node) y otro con **Caddy**, que atiende el
puerto 80 y, si tenés dominio, saca el certificado HTTPS solo.

### 1. Una sola vez: preparar el servidor

1. En la consola de Oracle Cloud, en la VCN de tu instancia: **Security List → Add Ingress Rules**, TCP
   puertos **80** y **443** desde `0.0.0.0/0`.
2. Desde la carpeta del proyecto, en PowerShell:

   ```powershell
   .\scripts\deploy.ps1 -Setup -Server ubuntu@TU_IP -Key C:\ruta\a\tu\clave.key
   ```

   Esto instala Docker, abre el firewall del sistema operativo (las imágenes de Oracle vienen cerradas) y
   hace el primer deploy. El usuario es `ubuntu` en Ubuntu y `opc` en Oracle Linux.

Para no escribir los datos cada vez, copiá `scripts/deploy.config.example.ps1` como
`scripts/deploy.config.ps1` y completalo. Después alcanza con `.\scripts\deploy.ps1`.

### 2. Deploy desde GitHub, a mano

1. En el repo: **Settings → Secrets and variables → Actions → New repository secret**:
   - `ORACLE_HOST`: la IP pública del servidor
   - `ORACLE_USER`: `ubuntu` (u `opc`)
   - `ORACLE_SSH_KEY`: el contenido completo de tu clave privada SSH
2. En la pestaña **Actions**: **Deploy a Oracle → Run workflow**. Corre los chequeos y, si pasan, sube el código
   y reinicia los contenedores (`.github/workflows/deploy.yml`).

### Dominio y HTTPS (opcional)

Si tenés un dominio apuntando a la IP del servidor, en el servidor:

```bash
echo "SITE_ADDRESS=rutamortal.tudominio.com.ar" > /opt/ruta-mortal/.env
cd /opt/ruta-mortal && sudo docker compose up -d
```

Caddy saca el certificado automáticamente. Sin dominio, entrás por `http://TU_IP`.

### Ver logs en el servidor

```bash
cd /opt/ruta-mortal && sudo docker compose logs -f game
```

## Cómo está armado

```
shared/            Datos que usan cliente y servidor: autos, mejoras, economía, pistas
public/            El juego (HTML + Canvas 2D, sin build)
  js/main.js       Menús, carrera profesional, taller, lobby y resultados
  js/career.js     Carrera profesional: copas, escaleras, tratos con la barra y guardado (localStorage)
  js/art.js        Ilustraciones en SVG (fileteado, Fossaroli, El Bocha)
  js/history.js    Historial de carreras (tiempos por vuelta, localStorage)
  js/laps.js       Ranking de vueltas rápidas por pista (localStorage)
  js/driver.js     A qué nivel manejás, según tus vueltas (localStorage): de ahí salen los rivales
  js/recorder.js   Registro de manejo que guarda el servidor en registros/
  js/net.js        Cliente WebSocket
  js/game/         Motor: race.js (la carrera: armas, red, HUD), physics.js (cómo se mueve un auto),
                   trackgeo.js (geometría de pista), trackrender.js (dibujo y decoración),
                   landmarks.js (monumentos), trackdeco.js (banderas, carteles y pintadas),
                   sprites.js (autos), assets.js (carga y dibujo de imágenes),
                   ai.js (qué quiere hacer la compu), planner.js (cómo maneja), pace.js (vuelta límite),
                   boss.js (jefes y sus poderes), bossfx.js (cómo se ven), bosstalk.js (lo que dicen),
                   particles.js, lights.js (noche y lluvia), fps.js, audio.js
  img/             Imágenes del juego: autos, efectos, items, deco, suelos, lugares, personajes, iconos
  sfx/             Sonidos opcionales (mp3, ogg o wav); los que falten se sintetizan
server/index.js    Servidor HTTP + WebSocket: salas, Grand Prix y economía del multijugador
deploy/            Caddyfile y scripts que corren en el servidor
scripts/           Chequeos y deploy desde Windows
```

**Red:** cada navegador simula sus propios autos (y el anfitrión, los bots) y manda su estado 20 veces por
segundo; el servidor reparte los estados, decide quién agarra cada ítem, lleva el orden de llegada y la plata.
Los impactos los detecta quien dispara y el servidor se los pasa al dueño del auto golpeado.

**Pistas:** cada pista es una lista de puntos (`shared/tracks.js`). Las orgánicas se suavizan con Chaikin y las
urbanas son polígonos con esquinas redondeadas. Si agregás o cambiás una, corré `npm run check`.
