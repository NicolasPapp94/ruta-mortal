# Pedido de imágenes para Ruta Mortal

Cómo usarlo:
1. Abrí un chat nuevo en ChatGPT, adjuntá la imagen del 147 (`public/img/cars/f147.webp`) y pegá todo el bloque de abajo.
2. ChatGPT va a generar una imagen por mensaje. Cuando termine cada una, escribile "seguí".
3. Guardá cada imagen en esta carpeta (`assets_nuevos`) con el nombre de archivo que figura en la lista.
4. Si alguna sale con fondo blanco o con un patrón de cuadritos, pedile que la repita con fondo transparente real.
5. Si se empieza a ir del estilo, volvé a adjuntarle el 147 y recordale las reglas generales.

```text
Vas a hacer las imágenes de un juego de carreras con autos argentinos, visto desde arriba (estilo Death Rally). Te adjunto el Fiat 147 que ya está en el juego: es la referencia de estilo para todo lo que hagas.

REGLAS GENERALES (valen para todas las imágenes):
- Estilo: igual al 147 de referencia. Ilustración tipo pixel art detallado, contorno oscuro marcado, colores saturados, sombreado suave y brillos en la chapa.
- Vista cenital exacta (desde arriba, a 90°). Nada de perspectiva, nada de vista isométrica ni de costado.
- Fondo transparente REAL (PNG con canal alfa). No dibujes un patrón de cuadritos, ni un fondo blanco, ni piso.
- Sin sombra proyectada (el juego dibuja su propia sombra), sin texto, sin logos ni marcas y sin marca de agua.
- Un solo objeto por imagen, centrado, ocupando cerca del 85% del lienzo y con margen transparente alrededor.
- En el juego todo se ve chico (un auto mide unos 50 píxeles), así que tiene que leerse bien en miniatura: siluetas claras y sin detalles diminutos.
- Hacé UNA imagen por mensaje, en el orden de la lista. Arriba de cada imagen escribí el nombre de archivo que le corresponde. Cuando te diga "seguí", pasá a la siguiente.

=== FASE 1: AUTOS (lo más importante) ===
Lienzo vertical de 1024x1536. El auto mirando con la TROMPA HACIA ABAJO, igual que el 147. Perfectamente simétrico de izquierda a derecha y con las proporciones reales del modelo (largo y ancho). Patente lisa, sin números.

Autos del jugador: chapa pintada de ROJO PURO y parejo (como el 147), porque el juego los repinta del color que elige cada piloto. Por eso ningún otro detalle del auto puede ser rojo: las luces traseras van en naranja o ámbar, y las franjas, techos y detalles en negro, gris o cromado.
1. autos/r12.png — Renault 12 argentino de los 70/80, sedán 4 puertas: trompa en "línea flecha", faros rectangulares en la parrilla y paragolpes cromados con "uñas".
2. autos/falcon.png — Ford Falcon Futura argentino, sedán grande y cuadrado, techo vinílico NEGRO, paragolpes cromados.
3. autos/torino.png — IKA Torino 380W, coupé fastback de Pininfarina: cuatro faros redondos adelante, luneta inclinada, cola recta.
4. autos/valiant.png — Valiant IV argentino, sedán grande: capot larguísimo y cola cromada.
5. autos/chevy.png — Chevrolet Chevy Serie 2 SS coupé (1973): tomas de aire en el capot y franja NEGRA deportiva.

Autos jefe: estos NO se repintan, van en su color de siempre, sin logos.
6. autos/porsche.png — Porsche 911 Turbo (modelo 930), plateado, con alerón "cola de ballena".
7. autos/stratos.png — Lancia Stratos HF de rally, azul con una franja amarilla, corto y ancho, con faros auxiliares de rally.
8. autos/m1.png — BMW M1, blanco, con tres franjas finas (azul, violeta y rojo) a lo largo del capot.
9. autos/countach.png — Lamborghini Countach, amarillo, forma de cuña, con alerón trasero grande.
10. autos/testarossa.png — Ferrari Testarossa, rojo, con las rejillas laterales bien marcadas.
11. autos/f40.png — Ferrari F40, rojo, con el alerón trasero integrado.

=== FASE 2: EFECTOS ===
Hojas de animación: lienzo cuadrado de 1024x1024 dividido en una grilla de cuadros iguales SIN líneas de grilla. La animación avanza de izquierda a derecha y de arriba hacia abajo. Cada cuadro va centrado en su celda, sin tocar los bordes, y todo con el mismo tamaño y punto central.
12. efectos/explosion_auto.png — Grilla de 4x4 (16 cuadros): explosión de un auto vista desde arriba. Fogonazo blanco y amarillo, bola de fuego naranja y humo negro que se abre y se disipa.
13. efectos/explosion_mina.png — Grilla de 4x4: explosión más chica y seca, con chispas y tierra que salta.
14. efectos/humo.png — Grilla de 4x4: una bocanada de humo gris que crece y se disipa.
15. efectos/humo_negro.png — Grilla de 4x4: igual, pero humo negro y espeso (auto muy dañado).
16. efectos/fuego.png — Grilla de 4x4: llamas vistas desde arriba, en loop (el último cuadro empalma con el primero).
17. efectos/fogonazo.png — Grilla de 2x2: fogonazo de ametralladora apuntando HACIA ABAJO (para el mismo lado que la trompa de los autos).
18. efectos/chispas.png — Grilla de 2x2: chispas de un choque de chapas.
19. efectos/nitro.png — Grilla de 2x2: llama azul del turbo saliendo HACIA ARRIBA (sale por atrás del auto, que mira para abajo), en loop.
20. efectos/polvo.png — Grilla de 2x2: nube de tierra que levanta un auto al salirse de la pista.
21. efectos/bala.png — Una sola imagen de 512x512: bala trazadora brillante, alargada y vertical, apuntando hacia abajo.

=== FASE 3: ÍTEMS Y ARMAS ===
Lienzo cuadrado de 1024x1024, vista desde arriba, con volumen.
22. items/moneda.png — Moneda dorada grande con un signo $.
23. items/reparacion.png — Caja verde con una llave inglesa cruzada.
24. items/balas.png — Caja de municiones con balas doradas a la vista.
25. items/nitro.png — Tubo de nitro azul con una válvula.
26. items/mina_item.png — Mina de regalo para levantar: mina dentro de un aro, con un "+".
27. items/mina.png — Mina antitanque apoyada en el piso, redonda y oscura, con una lucecita roja en el centro.
28. items/sierra.png — Hoja de sierra circular metálica con dientes, vista de frente (se monta girando en la trompa).

=== FASE 4: SUELOS Y DECORACIÓN DE LAS PISTAS ===
Texturas: 1024x1024, vista desde arriba, que se repitan sin costuras al ponerlas una al lado de la otra. Acá SÍ va fondo lleno (no transparente) y sin objetos encima.
29. suelos/asfalto.png — Asfalto gastado con algo de grano.
30. suelos/pasto.png — Pasto de parque.
31. suelos/tierra_colorada.png — Tierra y ripio rojizo del norte (Purmamarca).
32. suelos/adoquines.png — Adoquines de La Boca.
33. suelos/baldosas.png — Vereda de baldosas del centro porteño.
34. suelos/hielo.png — Hielo y nieve compacta de glaciar.
35. suelos/piedra.png — Suelo pedregoso de sierra (Altas Cumbres).
36. suelos/agua.png — Agua de río.
Decoración: 1024x1024, fondo transparente, vista desde arriba.
37. deco/arbol_eucalipto.png, 38. deco/arbol_pino.png, 39. deco/palmera.png, 40. deco/jacaranda.png (en flor, violeta), 41. deco/ombu.png — copas de árboles vistas desde arriba.
42. deco/arbusto.png, 43. deco/roca.png, 44. deco/cardon.png (cactus del norte).
45. deco/neumaticos.png — pila de neumáticos de barrera, 46. deco/cono.png, 47. deco/fardo.png, 48. deco/tacho.png (tacho de aceite).
49. deco/techo_chapa.png, 50. deco/techo_tejas.png — techos de casas vistos desde arriba.
51. deco/tribuna.png — tribuna rectangular llena de hinchas con banderas celestes y blancas (sin escudos de clubes).

=== FASE 5: LUGARES ARGENTINOS (opcional) ===
1024x1024, fondo transparente, vista aérea cenital.
52. lugares/obelisco.png, 53. lugares/bombonera.png (estadio, tribunas azul y oro), 54. lugares/monumental.png (estadio, tribunas rojas y blancas), 55. lugares/monumento_bandera.png, 56. lugares/cabildo.png, 57. lugares/planetario.png, 58. lugares/siete_colores.png (cerro de franjas de colores), 59. lugares/glaciar.png (frente del glaciar sobre el agua).

=== FASE 6: PERSONAJES E ÍCONOS ===
Retratos: busto, de frente, 1024x1024, fondo transparente, mismo estilo ilustrado. Son personajes inventados: que no se parezcan a ninguna persona real.
60. personajes/cronista.png — Cronista de boxes rubio, con auriculares con micrófono y una credencial que dice PRENSA. Simpático, sonriente.
61. personajes/barra.png — "El Bocha", barra brava: piluso, anteojos negros, bigote grueso y bufanda a cuadros blanco y negro. Pícaro.
62. personajes/mecanico.png — "Don Cacho", mecánico veterano: overol manchado de grasa, trapo al hombro, bigote canoso.
63. personajes/jefe_nene.png — "El Nene de Papá": joven cheto, campera cara y anteojos de sol arriba de la cabeza.
64. personajes/jefe_tano.png — "El Tano Rallyman": piloto de rally italiano con casco abierto y antiparras.
65. personajes/jefe_doctor.png — "El Doctor Krüger": alemán serio, peinado perfecto y anteojos finos, frío y calculador.
66. personajes/jefe_toro.png — "El Toro Salvaje": grandote, barba, mirada furiosa y campera de cuero.
67. personajes/jefe_galan.png — "El Galán de Punta": playboy con camisa abierta, cadena de oro y anteojos de sol de noche.
68. personajes/jefe_diablo.png — "El Diablo Rojo": el jefe final, con mono de piloto rojo y casco rojo con detalles de cuernos.
Íconos: 512x512, fondo transparente, estilo ícono con volumen y bien legible en chiquito.
69. iconos/ruedas.png, 70. iconos/carroceria.png (escudo de chapa remachada), 71. iconos/armas.png (ametralladora), 72. iconos/pinchos.png, 73. iconos/minas.png, 74. iconos/motor.png (motor con un rayo de nitro).
75. iconos/copa.png — Trofeo dorado de carrera con adornos de fileteado porteño.

Empezá por la imagen 1 (autos/r12.png).
```
