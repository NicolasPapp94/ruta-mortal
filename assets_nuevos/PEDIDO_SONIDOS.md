# Pedido de sonidos para Ruta Mortal

## Dónde generarlos

ChatGPT no genera archivos de sonido por sí solo. El que sirve para esto es **ElevenLabs → Sound Effects**
(elevenlabs.io, sección "Sound Effects"): escribís qué sonido querés, elegís la duración (y si es loop) y
bajás el MP3. Las descripciones van en inglés porque así salen mejor; abajo están listas para copiar y pegar.

- Si un resultado no te convence, generá de nuevo: cada intento sale distinto.
- El plan gratis da una cantidad limitada de generaciones por mes: empezá por la **Lista 1**.
- Con el plan gratis los sonidos son para uso personal y piden mencionar a ElevenLabs. Para este juego
  alcanza, porque no se publica; igual lo voy a poner en los créditos.

## Reglas para todos

- **Un sonido por archivo**, sin música, sin voces, sin eco largo y sin silencio al principio.
- **Nombre exacto** (en minúscula, sin acentos), como figura en la tabla. Si bajás varias versiones del
  mismo sonido, numeralas: `disparo.mp3`, `disparo_2.mp3`, `disparo_3.mp3`. El juego elige una al azar en
  cada disparo, así no suenan todos iguales.
- **Motores:** tienen que sonar **parejos**, sin acelerar ni cambiar de marcha. El juego sube y baja las
  vueltas y hace los cambios. Activá la opción **Loop**.
- Cuando los tengas, ponelos todos en una carpeta `Downloads/Sonidos_Ruta` y avisame. También los podés
  copiar directo a `ruta-mortal/public/sfx/`: el juego los toma solo al recargar la página.
- Lo que no consigas no importa: ese sonido lo sigue haciendo el juego como ahora.

## Lista 1 — lo que más se nota

| Archivo | Duración | Loop | Descripción para pegar |
|---|---|---|---|
| `motor_bajo` | 4 s | Sí | Steady idle of a small 1980s four-cylinder car engine at low RPM, around 1500 RPM, recorded close to the exhaust, constant pitch, no revving, no gear changes, no other sounds. |
| `motor_alto` | 4 s | Sí | Small four-cylinder rally car engine held at a steady high RPM, around 4500 RPM, aggressive raspy exhaust, constant pitch, no revving up or down, no gear changes, no other sounds. |
| `disparo` (3 versiones) | 0,5 s | No | Single gunshot from a heavy machine gun mounted on a car, punchy and dry, sharp crack with a deep thump, very short tail, no echo, no shell casings. |
| `impacto` (3 versiones) | 0,5 s | No | Bullet hitting the metal body of a car, sharp metallic ping and clank, very short and dry. |
| `choque` (3 versiones) | 1 s | No | Two cars colliding at medium speed, crunching sheet metal and a heavy thud, short, no breaking glass, no voices. |
| `explosion` (2 versiones) | 2,5 s | No | Car exploding, powerful blast with a deep boom, flying metal debris and fire crackle, short tail. |

## Lista 2 — terminaciones

| Archivo | Duración | Loop | Descripción para pegar |
|---|---|---|---|
| `derrape` | 3 s | Sí | Continuous tire screech of a car sliding sideways on asphalt, steady intensity, no engine sound. |
| `nitro` | 1,5 s | No | Nitrous oxide boost on a race car, sharp pressurized whoosh that rises in intensity. |
| `petardeo` (3 versiones) | 0,5 s | No | Single loud exhaust backfire pop from a race car, sharp crack, very short. |
| `mina` | 0,7 s | No | Heavy metal disc dropped on asphalt, metallic clank followed by a short electronic arming beep. |
| `moneda` | 0,5 s | No | Arcade coin pickup sound, bright and short, classic video game style. |
| `item` | 0,8 s | No | Arcade power-up pickup, short rising chime, classic video game style. |
| `semaforo` | 0,4 s | No | Race start countdown beep, single short electronic tone. |
| `largada` | 1 s | No | Race start "go" signal, one long high electronic beep. |
| `click` | 0,2 s | No | Soft user interface button click. |
| `compra` | 0,8 s | No | Old mechanical cash register "cha-ching". |
| `error` | 0,4 s | No | Short low buzzer for an invalid action. |

## Opcional — que cada auto suene a lo suyo

Con `motor_bajo` y `motor_alto` todos los autos usan esa grabación, cada uno con sus vueltas. Si además
querés que los de seis cilindros y la Chevy suenen distinto, sumá estos (el juego los prefiere cuando están):

| Archivo | Para | Duración | Loop | Descripción para pegar |
|---|---|---|---|---|
| `motor_bajo_6cil` | Falcon, Torino, Valiant | 4 s | Sí | Steady idle of a 1970s American straight-six sedan engine at low RPM, around 1500 RPM, smooth deep exhaust, constant pitch, no revving, no other sounds. |
| `motor_alto_6cil` | Falcon, Torino, Valiant | 4 s | Sí | 1970s straight-six sedan engine held at a steady high RPM, around 4500 RPM, strong smooth exhaust, constant pitch, no revving up or down, no other sounds. |
| `motor_bajo_8cil` | Chevy | 4 s | Sí | Steady idle of a 1970s V8 muscle car at low RPM, around 1500 RPM, deep lumpy rumble, constant pitch, no revving, no other sounds. |
| `motor_alto_8cil` | Chevy | 4 s | Sí | 1970s V8 muscle car engine held at a steady high RPM, around 4500 RPM, loud roaring exhaust, constant pitch, no revving up or down, no other sounds. |
