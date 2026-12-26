// Lo que te dicen los jefes durante la carrera. {p} = tu nombre.
//   intro: al largar        pass: te pasó           passed: lo pasaste
//   ahead: va adelante      behind: va atrás tuyo   hit: te metió unos tiros
//   mine: pisaste su mina   ram: te chocó           hurt: le estás pegando
//   rage: le queda poca chapa y se calienta         kill: te destruyó
//   dead: lo destruyeron    win: llegó antes        lose: le ganaste (en los resultados)
//   power: usa su poder     armor: le pegaste con la coraza puesta (no le entra nada)

// Con qué cara lo dice: agrandado, enojado o como siempre.
export const BOSS_MOOD = {
  pass: 'glad', ahead: 'glad', hit: 'glad', mine: 'glad', ram: 'glad', kill: 'glad', win: 'glad', power: 'glad', armor: 'glad',
  passed: 'mad', behind: 'mad', hurt: 'mad', rage: 'mad', dead: 'mad', lose: 'mad',
};

export const BOSS_TALK = {
  // El Nene de Papá: mimado, agrandado y con la tarjeta del padre
  porsche: {
    intro: ['¿Con eso vas a correr? Mi viejo tiene uno así para llevar la basura.', 'Apurate, {p}, que a las ocho me pasan a buscar.'],
    pass: ['¡Chau, {p}! Saludos a tu mecánico.', '¿Viste? Así anda un auto con patente nueva.', '¡Permiso, que este sí es importado!'],
    passed: ['¡Eh! ¡Eso es trampa! ¡Le voy a decir a mi papá!', '¡No, no, no! ¡Yo iba primero!', '¡Me rayaste el Porsche, {p}! ¿Sabés lo que sale la pintura?'],
    ahead: ['Voy tan adelante que me puse a elegir la música.', '¿Todavía estás ahí, {p}? Pensé que te habías ido a tu casa.', 'Esto es más fácil que aprobar con profesor particular.'],
    behind: ['¡Dejame pasar! ¿No sabés quién es mi viejo?', '¡Este auto está fallado! ¡Quiero otro!', '¡Correte, {p}, que estoy apurado!'],
    hit: ['¡Pum, pum! La ametralladora me la regalaron para el cumple.', '¡Tomá! Total, las balas las paga mi viejo.'],
    mine: ['¡Ja! ¿Te gustó el regalito, {p}?', '¡Pisó la mina! ¡Que alguien lo filme!'],
    ram: ['¡Uy, perdón! Mentira.', '¡Correte, que el mío tiene seguro contra todo!'],
    hurt: ['¡Ey, que todavía no lo terminé de pagar! Digo... mi viejo.', '¡Pará, {p}! ¡La chapa no, la chapa no!'],
    rage: ['¡SE ACABÓ! ¡Ahora sí que me hiciste enojar!', '¡Me abollaste el auto nuevo! ¡Te voy a hacer pelota!'],
    kill: ['¡Listo! Mandame la factura, {p}. La paga papá.', '¿Eso era todo? Qué aburrido.'],
    dead: ['¡PAPÁAA! ¡Me rompieron el auto!', '¡No vale! ¡Quiero la revancha con un auto nuevo!'],
    win: ['¡Gané! Obvio. ¿Alguien me saca una foto?', '¿Viste, {p}? La plata sí hace la felicidad.'],
    lose: ['¡No se vale! ¡El sol me daba en los ojos!', 'Bueno... igual mi auto sale más que tu casa.'],
    power: ['¡Regalitos para todos! ¡Mi viejo compró la caja entera!', '¡Mirá cómo te dejo el piso, {p}!', '¡Bailá, {p}, bailá! ¡Cuidado donde pisás!'],
  },
  // El Tano Rallyman: puro corazón, gritos y pastasciutta
  stratos: {
    intro: ['¡Andiamo, {p}! Hoy te muestro cómo se dobla de costado.', 'Mamma mia, qué lindo día para tirarte a la banquina.'],
    pass: ['¡Ciao, {p}! ¡Ci vediamo en la meta!', '¡Así se pasa en el rally, de costado y sin mirar!', '¡Arrivederci! ¡Saludos a la nonna!'],
    passed: ['¡Ma qué hacé! ¡Porca miseria!', '¡No me pasa ni mi suegra y me pasás vos!', '¡Disgraziato! ¡Volvé para acá, {p}!'],
    ahead: ['Voy tan tranquilo que ya puse el agua para los fideos.', '¿Dónde estás, {p}? Con tanta tierra no te veo.', 'Bellissimo. Una curva más y me aplauden solos.'],
    behind: ['¡Correte, {p}, o te paso por arriba!', '¡Madonna santa, qué manera de estorbar!', '¡Te voy a alcanzar aunque sea en marcha atrás!'],
    hit: ['¡Prendi questo! ¡Con salsa y todo!', '¡Tomá, que invita la casa!'],
    mine: ['¡Boom! ¡Como el tuco cuando se pega!', '¡Pisaste el raviol, {p}! ¡Ja!'],
    ram: ['¡Un besito, {p}! ¡Mua!', '¡En el rally esto se llama saludar!'],
    hurt: ['¡Ehhh! ¡El Stratos no se toca!', '¡Ma sos animal! ¡Me agujereaste el capó!'],
    rage: ['¡BASTA! ¡Me hiciste hervir la sangre!', '¡Ahora vas a conocer a la familia, {p}!'],
    kill: ['¡Finito! Arrivederci, {p}.', '¡Al horno con papas te dejé!'],
    dead: ['¡Mamma mia, el Stratos! ¡Era como un hijo!', '¡Porca miseria! ¡Me hicieron albóndiga!'],
    win: ['¡Vittoria! ¡Hoy pago yo los ravioles!', '¡Bravo, Tano, bravo! ¡Vos también corriste lindo, {p}!'],
    lose: ['Ganaste bien, {p}. Pero la salsa me sale mejor a mí.', '¡Ma! ¡Fue la goma! ¡Te juro que fue la goma!'],
    power: ['¡PERMESSO, CHE ARRIVO!', '¡Atenti, {p}, que voy sin frenos!', '¡Hacete a un lado o te llevo de sombrero!'],
  },
  // El Doctor Krüger: frío, preciso, todo lo calcula
  m1: {
    intro: ['Analicé tu auto, {p}. El diagnóstico es reservado.', 'Probabilidad de que ganes: tres por ciento. Procedamos.'],
    pass: ['Sobrepaso ejecutado según lo previsto.', 'Era cuestión de tiempo. Lo tenía cronometrado.', 'Tu trazada tiene un error de cuarenta centímetros, {p}.'],
    passed: ['Imposible. Voy a rehacer las cuentas.', 'Eso no estaba en mis cálculos, {p}.', 'Una anomalía. La voy a corregir.'],
    ahead: ['Todo bajo control. Pulso: sesenta y dos.', 'Mantengo la distancia óptima. Seguí participando.', 'Tu ritmo confirma mi hipótesis, {p}.'],
    behind: ['Me estás haciendo perder la paciencia. Y yo no la pierdo nunca.', 'Correte, {p}. Es una indicación médica.', 'Recalculando la forma de sacarte del medio.'],
    hit: ['Una aplicación cada ocho horas, {p}.', 'Precisión quirúrgica.'],
    mine: ['Exactamente donde calculé que ibas a pisar.', 'Reacción adversa. Era de esperar.'],
    ram: ['Un ajuste menor en tu carrocería.', 'Contacto. Fuerza: suficiente.'],
    hurt: ['Eso fue muy poco profesional, {p}.', 'Daño registrado. Te lo voy a facturar.'],
    rage: ['¡SUFICIENTE! ¡Se terminó el tratamiento suave!', '¡Al diablo con los cálculos!'],
    kill: ['Hora del deceso: ahora mismo.', 'El paciente no resistió. Una pena.'],
    dead: ['Esto... no figuraba... en ninguna planilla.', 'Falla general. Llamen a otro doctor.'],
    win: ['Resultado: el esperado. Buenas tardes.', 'Volvé en un mes para el control, {p}.'],
    lose: ['Tres por ciento. Era poco, pero no era cero.', 'Voy a necesitar una segunda opinión.'],
    power: ['No hace falta apuntar: ellas saben el camino.', 'Corré, {p}. Igual te van a encontrar.', 'Blanco fijado. Esto no va a doler. Mentira.'],
  },
  // El Toro Salvaje: bruto, a los gritos, no frena para nadie
  countach: {
    intro: ['¡MUUUU! ¡Hoy salgo a cornear, {p}!', '¡Ponete algo rojo, {p}, así te encuentro más rápido!'],
    pass: ['¡CORRETE QUE PASA EL TORO!', '¡A un lado, {p}! ¡Este bicho no tiene freno!', '¡Doce cilindros, papá! ¡DOCE!'],
    passed: ['¡AL TORO NO LO PASA NADIE!', '¡Vení para acá, {p}! ¡Te voy a levantar por el aire!', '¡GRRR! ¡Ahora sí que bajo la cabeza!'],
    ahead: ['¡Mirá cómo se levanta la tierra! ¡Ese soy yo!', '¡Apurate, {p}, que me aburro sin nadie para cornear!', '¡Soy una tropilla entera, yo solo!'],
    behind: ['¡Te estoy respirando en la nuca, {p}!', '¡Correte o te llevo puesto!', '¡Veo rojo! ¡VEO TODO ROJO!'],
    hit: ['¡Ahí tenés unas banderillas!', '¡TOMÁ! ¡Y tengo más!'],
    mine: ['¡OLÉ! ¡Volaste, {p}!', '¡Pisaste una bosta! ¡Pero de las que explotan!'],
    ram: ['¡CORNADA!', '¡Eso fue con cariño! ¡Ahora viene en serio!'],
    hurt: ['¡Eso me hace cosquillas!', '¡Seguí pinchando, {p}, que más me enojo!'],
    rage: ['¡SE SOLTÓ EL TORO! ¡AGARRATE, {p}!', '¡AHORA NO ME PARA NI EL ALAMBRADO!'],
    kill: ['¡A la parrilla, {p}!', '¡OREJA Y RABO! ¡Que pase el que sigue!'],
    dead: ['¡Muuu...! ¡Me hicieron asado!', '¡Me carnearon! ¡Pero caí de pie!'],
    win: ['¡GANÓ EL TORO! ¡Abran la tranquera!', '¡Buena corrida, {p}! ¡La próxima traé capote!'],
    lose: ['Me ganaste, {p}. Pero dejé el alambrado hecho un moño.', '¡Bah! ¡Tropecé con una vaca!'],
    power: ['¡FRENADA DE TORO! ¡Comete el paragolpes, {p}!', '¿Tan pegadito venías? ¡TOMÁ!', '¡De atrás no se le entra al toro, {p}!'],
    armor: ['¡JA! ¿Eso era una bala o un mosquito?', '¡CUERO DE TORO, {p}! ¡No entra nada!', '¡Seguí gastando balas, que me rascan el lomo!'],
  },
  // El Galán de Punta: sonrisa, perfume y anteojos de noche
  testarossa: {
    intro: ['Hola, {p}. Tranqui, que autógrafos firmo después de ganar.', 'Mirame bien ahora, porque después solo vas a verme la cola.'],
    pass: ['Con permiso, corazón. Que se me vuela el peinado.', 'Te paso sonriendo, {p}. ¿Viste qué dientes?', 'No es apuro: me esperan en un cóctel.'],
    passed: ['¡Epa! ¡Me despeinaste, {p}!', '¿Me pasaste a mí? ¿Con esa ropa?', '¡Ah, no! ¡Eso sí que no es elegante!'],
    ahead: ['Voy manejando con una mano. Con la otra me peino.', 'Qué linda se ve la carrera desde acá adelante.', '¿Se me escucha bien, {p}? Es que te dejé muy lejos.'],
    behind: ['Me estás tapando la foto, {p}. Correte.', '¡Me llenás de humo la camisa blanca!', 'Nadie deja esperando al Galán. ¡Nadie!'],
    hit: ['Un recuerdito de Punta, corazón.', 'Eso va con dedicatoria, {p}.'],
    mine: ['Te dejé una sorpresita. ¿Te gustó?', '¡Qué entrada explosiva, {p}!'],
    ram: ['Perdón, es que atraigo mucho.', '¡Uy! Un roce, nomás.'],
    hurt: ['¡La cara no, {p}! ¡La cara no!', '¡Eso no sale con pulidor!'],
    rage: ['¡Me rompiste los anteojos! ¡AHORA SÍ!', '¡Se terminó el encanto, {p}!'],
    kill: ['Lo nuestro no podía ser, {p}.', 'Chau, corazón. Llamame cuando consigas auto.'],
    dead: ['¡Mi Testarossa! ¡Mi pelo! ¡MI PELO!', 'Que nadie saque fotos, por favor...'],
    win: ['Y con esto me llevo la copa, las flores y los aplausos.', 'No llores, {p}, que se corre el maquillaje.'],
    lose: ['Me ganaste, {p}. Pero yo salí mejor en las fotos.', 'Está bien. Igual la fiesta es en mi casa.'],
    power: ['Prendí el nitro, corazón. No te despeines.', 'Mirame las luces de atrás, {p}. Es lo único que vas a ver.', 'Ojo con el fuego, {p}, que quema.'],
  },
  // El Diablo Rojo: el jefe final, tranquilo y amenazante
  f40: {
    intro: ['Bienvenido al infierno, {p}. Hoy no hay salida.', 'Muchos corrieron contra mí. Mirá la chatarra al costado.'],
    pass: ['Sentiste el calor, ¿no? Era yo.', 'Las almas lentas quedan atrás, {p}.', 'Te vi en el espejo. Ya no te veo más.'],
    passed: ['Disfrutalo, {p}. Dura poco.', '¿Te animaste? Eso te va a costar caro.', '¡Nadie pasa al Diablo y vive para contarlo!'],
    ahead: ['El camino al infierno lo marco yo.', 'Seguime, {p}. Total, vamos al mismo lugar.', 'Acá adelante hace calor. A vos no te daría.'],
    behind: ['Mirá por el espejo, {p}. Yo siempre estoy.', 'Corré todo lo que quieras. Te huelo el miedo.', '¡Te voy a arrastrar conmigo!'],
    hit: ['Probá el fuego, {p}.', 'Cada bala lleva tu nombre.'],
    mine: ['El suelo también es mío.', '¡Ardé, {p}!'],
    ram: ['Un empujoncito hacia abajo.', '¡Vení, que te presento a los otros!'],
    hurt: ['¿Eso es todo? Yo desayuno plomo.', 'Vas a pagar por cada abolladura, {p}.'],
    rage: ['¡SE ABRIERON LAS PUERTAS DEL INFIERNO!', '¡AHORA CONOCÉS AL DIABLO, {p}!'],
    kill: ['Una más para la colección.', 'Tu lugar ya estaba reservado, {p}.'],
    dead: ['No se puede... matar... al Diablo...', 'Nos vemos abajo, {p}. Te guardo el lugar.'],
    win: ['Todos pierden contra mí. Vos también, {p}.', 'Volvé cuando quieras. Acá el fuego no se apaga.'],
    lose: ['Me ganaste, {p}. Ahora el Diablo sos vos.', 'Llevate la corona. Quema, te aviso.'],
    power: ['Elegí, {p}: fuego, plomo o chatarra.', 'Tengo todos los pecados. Y los uso juntos.', 'El infierno viene con todo incluido.'],
    armor: ['El Diablo no sangra, {p}.', 'Gastá balas, dale. Me gusta el ruidito.'],
  },
};
