// Copas, premios, puntos, misiones y nombres. Lo usan el navegador y el servidor.

export const POINTS = [10, 7, 5, 3, 2, 1, 0];

// Dificultad de las pistas (3 pistas por dificultad, de menos a más curvas). La usan el
// multijugador y el arcade para los bots; la carrera profesional usa las copas de abajo.
export const LEVELS = {
  facil: {
    id: 'facil', name: 'Fácil', tracks: ['parque', 'costanera', 'rosario'], coin: 5, wallDamage: 0.75,
    ai: { pace: 0.85, accuracy: 0.3, aggression: 0.3, upgradeMin: 0, upgradeMax: 1 },
  },
  medio: {
    id: 'medio', name: 'Medio', tracks: ['ruta40', 'laboca', 'microcentro'], coin: 10, wallDamage: 0.85,
    ai: { pace: 0.89, accuracy: 0.48, aggression: 0.48, upgradeMin: 1, upgradeMax: 2 },
  },
  dificil: {
    id: 'dificil', name: 'Difícil', tracks: ['cumbres', 'glaciar', 'conurbano'], coin: 15, wallDamage: 1,
    ai: { pace: 0.94, accuracy: 0.68, aggression: 0.68, upgradeMin: 2, upgradeMax: 3 },
  },
};

export const LEVEL_ORDER = ['facil', 'medio', 'dificil'];
export const START_MONEY = 400;

// Carrera profesional: 6 copas, una por categoría de auto. Cada copa es una escalera de
// 4 carreras (ganás una y se habilita la siguiente; las ya ganadas se pueden volver a correr
// para hacer plata) y termina en una final con el jefe ('duel'). Vencerlo abre la copa siguiente.
// Los rivales corren con el auto de la categoría (alguno uno mejor): si venís con el auto
// de la copa anterior y algunas mejoras, estás justo.
// ai.floor es lo más lento que corren los rivales de la copa (1.25 = un 25% más que la vuelta límite del auto): de
// ahí para arriba se acomodan a cómo manejás vos.
export const CUPS = [
  {
    id: 'colapinto', name: 'Copa Franco Colapinto', sub: 'Debutantes', car: 'f147', boss: 'porsche',
    prize: 350, coin: 5, killBonus: 80, bossBonus: 700, wallDamage: 0.75, ups: [0, 1],
    ai: { floor: 1.25, accuracy: 0.32, aggression: 0.32 },
    races: [{ track: 'parque' }, { track: 'costanera' }, { track: 'parque', night: true }, { track: 'rosario' }],
    duel: { track: 'rosario', night: true },
  },
  {
    id: 'cocho', name: 'Copa Cocho López', sub: 'Turismo Nacional', car: 'r12', boss: 'stratos',
    prize: 550, coin: 7, killBonus: 110, bossBonus: 1100, wallDamage: 0.8, ups: [0, 2],
    ai: { floor: 1.21, accuracy: 0.4, aggression: 0.42 },
    races: [{ track: 'costanera', night: true }, { track: 'rosario' }, { track: 'ruta40' }, { track: 'parque', night: true }],
    duel: { track: 'ruta40' },
  },
  {
    id: 'pechito', name: 'Copa Pechito López', sub: 'Turismo Carretera', car: 'falcon', boss: 'm1',
    prize: 800, coin: 9, killBonus: 150, bossBonus: 1600, wallDamage: 0.85, ups: [1, 2],
    ai: { floor: 1.19, accuracy: 0.48, aggression: 0.5 },
    races: [{ track: 'ruta40' }, { track: 'laboca' }, { track: 'rosario', night: true }, { track: 'microcentro' }],
    duel: { track: 'laboca', night: true },
  },
  {
    id: 'traverso', name: 'Copa Flaco Traverso', sub: 'Gran Turismo', car: 'torino', boss: 'countach',
    prize: 1100, coin: 11, killBonus: 190, bossBonus: 2300, wallDamage: 0.9, ups: [1, 3],
    ai: { floor: 1.17, accuracy: 0.56, aggression: 0.58 },
    races: [{ track: 'ruta40', night: true }, { track: 'laboca' }, { track: 'microcentro' }, { track: 'cumbres' }],
    duel: { track: 'microcentro', night: true },
  },
  {
    id: 'galvez', name: 'Copa Juan Gálvez', sub: 'Mecánica Pesada', car: 'valiant', boss: 'testarossa',
    prize: 1450, coin: 13, killBonus: 240, bossBonus: 3200, wallDamage: 0.95, ups: [1, 3],
    ai: { floor: 1.15, accuracy: 0.64, aggression: 0.66 },
    races: [{ track: 'cumbres' }, { track: 'glaciar' }, { track: 'microcentro', night: true }, { track: 'conurbano' }],
    duel: { track: 'conurbano', night: true }, // la de las rectas más largas: el jefe es el del nitro
  },
  {
    id: 'lole', name: 'Copa Lole Reutemann', sub: 'Campeones', car: 'chevy', boss: 'f40',
    prize: 1850, coin: 15, killBonus: 300, bossBonus: 5000, wallDamage: 1, ups: [2, 3],
    ai: { floor: 1.13, accuracy: 0.72, aggression: 0.75 },
    races: [{ track: 'conurbano', night: true }, { track: 'glaciar', night: true }, { track: 'laboca' }, { track: 'cumbres', night: true }],
    duel: { track: 'cumbres', night: true },
  },
];
CUPS.forEach((c, i) => (c.n = i + 1));
export const CUPS_BY_ID = Object.fromEntries(CUPS.map((c) => [c.id, c]));
// Lo que cobra cada puesto, como fracción del premio del ganador.
export const PRIZE_SHARE = [1, 0.6, 0.4, 0.25, 0.15, 0.08, 0];

// Contra quién corrés. La vara es tu ritmo: cuánto más tardás en dar una vuelta que el límite de tu auto (lo mide
// public/js/driver.js con tus propias vueltas). Todo lo de abajo son fracciones de vuelta sobre eso.
// Las tres primeras carreras son para agarrarle la mano: cuánto más lento que vos corre el más rápido de ellos.
export const ROOKIE = [0.02, 0.01, 0];
// De ahí en adelante, cuánto más lento que vos es cada rival de la copa, del más picante al más tranqui. "gear" es
// cuánto se acomodan a tu auto (0 = nada: mandan las mejoras; 1 = del todo). "nitro" es lo que ganan con el nitro:
// tu ritmo ya incluye el que usás vos y el de ellos se suma aparte. "lag" es el tope de lo que te castiga venir con un
// auto de otra categoría: cuesta arriba, no imposible (vale también para el jefe). "first" es lo que aflojan en la
// primera de cada copa y "final" en la del jefe, que ahí el problema es él. "hit" es cuánto pesan sus golpes en cada
// copa: sus armas crecen más rápido que tu chapa.
export const RIVALS = {
  slower: [0, 0.012, 0.024, 0.038, 0.054], gear: 0.65, lag: 0.02, nitro: 0.035, first: 0.008, final: 0.015,
  hit: [1, 0.95, 0.9, 0.85, 0.75, 0.7],
};
// El jefe de cada copa (negativo = más rápido que vos). Encima tiene mejor auto, más nitro y su poder.
export const BOSS = { pace: [-0.002, 0.032, -0.03, -0.03, 0.005, 0.01], gear: 0.7 };

// Lluvia: con la pista mojada el auto patina mucho más (la física está en physics.js, WET). En las copas el clima
// de cada carrera se sabe antes de largar y cambia cada vez que la corrés; en cada copa hay por lo menos una
// mojada. En las tres primeras de todas no llueve, y en el glaciar tampoco: ahí el piso ya es hielo.
export const RAIN = { chance: 0.35 };

// Préstamo de la barra: si no te queda un auto que pueda largar ni plata para arreglarlo, te prestan.
// Después de cada carrera vienen a cobrar: o pagás todo junto (lo que falta de "debt") o una cuota de
// las 4, que en total sale más cara. Si te volvés a fundir mientras debés, se terminó la carrera profesional.
export const LOAN = { cash: 200, debt: 300, parts: 4, part: 100 };

// La barra brava te ofrece un negocio antes de algunas carreras: si aceptás y cumplís,
// cobrás el doble de todo lo que hagas en la carrera; si aceptás y no cumplís, se lo llevan todo.
export const BARRA = { name: 'El Bocha', crew: 'La Banda del Caño de Escape', chance: 0.45 };
// Son un desafío de verdad: con lo que juega un buen piloto salen más o menos la mitad de las veces o menos.
// "n" son las condiciones, según la carrera: cup = número de copa, rookie = una de las tres primeras (los rivales
// aflojan, así que se pide más), dist = largo total en miles. "when" dice en cuáles se ofrece (si no está, en todas).
const usedNitro = (c) => (c.nitro || 0) >= 0.05;
const chapa = (c) => Math.round((c.hp / c.maxHp) * 100);
export const MISSIONS = {
  bajas: {
    n: ({ cup }) => (cup <= 3 ? 2 : 3),
    goal: (n) => `Hacé pelota a ${n} autos`,
    pitch: (n) => `Escuchame una cosa, fenómeno. Los muchachos tienen ganas de ver chapa volando: si hacés pelota a ${n} autos, te duplicamos todo lo que cobres. Si no llegás... la guita es nuestra. ¿Hay trato?`,
    check: (r, n) => r.kills >= n,
    progress: (c, n) => `${Math.min(c.kills, n)}/${n}`,
  },
  ganar: {
    when: ({ rookie }) => !rookie, // en las primeras se gana sin despeinarse: no es ningún desafío
    goal: () => 'Ganá la carrera',
    pitch: () => 'Pusimos toda la plata del bombo a que ganás vos. Si llegás primero, cobrás doble. Si no, la banda se cobra con lo tuyo. ¿Te la bancás?',
    check: (r) => !r.wrecked && r.place === 1,
    progress: (c) => `vas ${c.place}°`,
  },
  // sin tirar: hay que ganar (en las primeras, además, sin nitro); de la copa 3 en adelante alcanza con el segundo
  podio: {
    n: ({ cup, rookie }) => ({ place: cup <= 2 ? 1 : 2, nitro: !rookie }),
    goal: (n) => (n.place > 1 ? 'Llegá primero o segundo sin tirar un solo tiro' : `Ganá sin tirar un solo tiro${n.nitro ? '' : ' ni usar el nitro'}`),
    pitch: (n) => (n.nitro
      ? `Uno de los nuestros dice que sos un tirador y nada más. Callalo: ${n.place > 1 ? 'llegá primero o segundo' : 'ganá'} sin disparar ni una bala y te duplicamos. Si tirás aunque sea una, perdés todo.`
      : 'Uno de los nuestros dice que sin fierros ni nitro no le ganás a nadie. Callalo: ganá a pura muñeca, sin disparar ni una bala y sin tocar el nitro, y te duplicamos. Una bala o un toquecito de nitro y perdés todo.'),
    check: (r, n) => !r.wrecked && r.place <= n.place && r.shots === 0 && (n.nitro || !usedNitro(r)),
    progress: (c, n) => (c.shots ? 'tiraste' : !n.nitro && usedNitro(c) ? 'usaste el nitro' : `vas ${c.place}°, 0 tiros`),
  },
  chapa: {
    n: ({ cup }) => (cup <= 2 ? 85 : cup <= 4 ? 80 : 75),
    goal: (n) => `Subite al podio con más del ${n}% de chapa`,
    pitch: (n) => `El jefe de la barra quiere el auto para una caravana: entero y con copa arriba del capó. Subite al podio con más del ${n}% de chapa y cobrás doble. Si lo traés abollado o llegás del cuarto para atrás, nos quedamos con todo.`,
    check: (r, n) => !r.wrecked && r.finished && r.place <= 3 && chapa(r) > n,
    progress: (c) => `${chapa(c)}%, vas ${c.place}°`,
  },
  // las monedas salen de cuánto se corre (una cada mil de pista: hay que ir a buscarlas en todas las vueltas)
  monedas: {
    n: ({ cup, dist }) => ({ coins: Math.round(dist), podium: cup <= 2 }),
    goal: (n) => `Juntá ${n.coins} monedas${n.podium ? ' y subite al podio' : ' y llegá a la meta'}`,
    pitch: (n) => `Hay que juntar para los trapos nuevos, y son caros. Levantá ${n.coins} monedas en la pista, ${n.podium ? 'subite al podio' : 'llegá a la meta'} y te duplicamos la guita. Si no, la donás a la causa.`,
    check: (r, n) => !r.wrecked && r.finished && r.coinCount >= n.coins && (!n.podium || r.place <= 3),
    progress: (c, n) => `${Math.min(c.coinCount || 0, n.coins)}/${n.coins}${n.podium ? `, vas ${c.place}°` : ''}`,
  },
};

// Todas las pistas, de la más fácil a la más difícil (para el Grand Prix progresivo).
export const TRACK_ORDER = [...LEVELS.facil.tracks, ...LEVELS.medio.tracks, ...LEVELS.dificil.tracks];

// Grand Prix multijugador.
export const MP = {
  name: 'Gran Premio Juan Manuel Fangio',
  maxPlayers: 6,
  startMoney: 500,
  prize: [600, 420, 300, 200, 130, 80, 0],
  coin: 10,
  killBonus: 150,
  bossBonus: 600,
  shopSeconds: 60,
  races: [2, 3, 4, 6, 8],
  modes: { progresivo: 'Progresivo (fácil → difícil)', facil: 'Sólo fáciles', medio: 'Sólo medias', dificil: 'Sólo difíciles' },
  nights: { alternada: 'Alternadas', nunca: 'Nunca', siempre: 'Siempre', azar: 'Al azar' },
  rains: { azar: 'Al azar', nunca: 'Nunca', siempre: 'Siempre' },
  types: { gp: 'Grand Prix (varias carreras y taller)', arcade: 'Arcade (una carrera suelta)' },
};

// Arcade: una carrera suelta, sin plata ni daño que quede. Elegís pista, auto y mejoras.
export const ARCADE = {
  laps: [0, 1, 2, 3, 4, 5], // 0 = las vueltas normales de la pista
  nights: { no: 'De día', si: 'De noche', azar: 'Al azar' },
  rains: { no: 'Seco', si: 'Mojado (llueve)', azar: 'Al azar' },
  rivals: [0, 1, 2, 3, 4, 5],
  rivalCars: { parejos: 'Parejos al tuyo', iguales: 'Igual al tuyo', azar: 'Al azar' },
  rivalUps: { nivel: 'Según dificultad', iguales: 'Como las tuyas', ninguna: 'Sin mejoras', maximo: 'Al máximo' },
};

// Homenaje a los fierreros argentinos: datos para mostrar mientras carga la pista.
export const LEGENDS = [
  'Juan Manuel Fangio, de Balcarce, fue cinco veces campeón del mundo de Fórmula 1.',
  'Carlos "Lole" Reutemann ganó 12 Grandes Premios de Fórmula 1 y en 1981 perdió el título por un punto.',
  'Juan María "Flaco" Traverso ganó 6 campeonatos de Turismo Carretera y 7 de TC2000. Debutó en el TC con un Torino.',
  'Osvaldo "Cocho" López fue campeón de TC2000 en 1979 manejando un Peugeot 504.',
  'José María "Pechito" López ganó tres veces el Mundial de Turismos (WTCC).',
  'Franco Colapinto debutó en la Fórmula 1 en Monza 2024 con Williams: largó 18° y terminó 12°.',
  'En las 84 Horas de Nürburgring de 1969, Fangio dirigió la Misión Argentina con tres IKA Torino. El número 3 fue el que más vueltas dio.',
];

export const PALETTE = [
  '#e63946', '#f2c230', '#2a9d8f', '#3a86ff', '#f77f00',
  '#9b5de5', '#e9e4d4', '#06d6a0', '#ff5d8f', '#8d99ae',
];

export const AI_NAMES = [
  'Cacho Ferreyra', 'Pocho Benítez', 'Tano Pettinari', 'Ruso Kowalski', 'Turco Haddad',
  'Chueco Medina', 'Flaco Zárate', 'Toto Gauna', 'Beto Iturralde', 'Pipo Ledesma',
  'Gringo Bauer', 'Mono Quiroga', 'Nene Acosta', 'Pato Funes', 'Lalo Villalba',
  'Cholo Paredes', 'Colo Ríos', 'Loco Figueroa', 'Chino Ibáñez', 'Petiso Correa',
  'Vasco Echeverría', 'Gallego Otero', 'Pelado Domínguez', 'Rulo Cardozo',
];
