// Autos clásicos argentinos. Unidades del mundo: px y px/s.
// Este archivo lo usan tanto el navegador como el servidor.
// Están escalonados: cada auto de la concesionaria es claramente mejor que el anterior.
// "steer" es qué tan rápido responde la dirección (giros de volante por segundo).

export const CARS = [
  {
    id: 'f147', name: 'Fiat 147', short: '147', color: '#e63946', price: 0,
    desc: 'El más básico: motorcito chico, cubiertas finitas y dirección floja. Patina, dobla con desgano y la chapa es de papel.',
    accel: 400, maxSpeed: 370, turn: 2.45, grip: 7.3, steer: 3.4, hp: 60, mass: 0.8,
    shape: { len: 42, wid: 20 },
  },
  {
    id: 'r12', name: 'Renault 12', short: 'R12', color: '#5fa8d9', price: 1200,
    desc: 'El Doce: línea flecha y uñas en los paragolpes. Más motor y mucho más estable que el 147: un salto claro.',
    accel: 440, maxSpeed: 398, turn: 2.6, grip: 7.8, steer: 4.4, hp: 74, mass: 1.0,
    shape: { len: 50, wid: 18.9 },
  },
  {
    id: 'falcon', name: 'Ford Falcon', short: 'Falcon', color: '#2f5d9a', price: 2400,
    desc: 'Futura de techo vinílico. Un tanque: le cuesta arrancar, pero se banca cualquier palo.',
    accel: 455, maxSpeed: 422, turn: 2.65, grip: 8.0, steer: 4.8, hp: 104, mass: 1.35,
    shape: { len: 56, wid: 21.2 },
  },
  {
    id: 'torino', name: 'IKA Torino', short: 'Torino', color: '#e9e4d4', price: 3600,
    desc: 'El 380W de Pininfarina, cuatro faros y luneta fastback. Leyenda de las 84 horas: dobla finito y empuja fuerte.',
    accel: 495, maxSpeed: 446, turn: 2.85, grip: 8.4, steer: 5.8, hp: 86, mass: 1.12,
    shape: { len: 55, wid: 20.0 },
  },
  {
    id: 'valiant', name: 'Valiant IV', short: 'Valiant', color: '#b8322b', price: 4800,
    desc: 'Coronado de capot eterno y cola cromada. Pesado, potente y duro de voltear.',
    accel: 515, maxSpeed: 466, turn: 2.85, grip: 8.5, steer: 6.0, hp: 102, mass: 1.28,
    shape: { len: 57, wid: 20.0 },
  },
  {
    id: 'chevy', name: 'Chevrolet Chevy', short: 'Chevy', color: '#e8702a', price: 6000,
    desc: 'Cupé SS con tomas en el capot y franja escorpión. La mejor de todas: la más rápida y la más fina para manejar.',
    accel: 540, maxSpeed: 490, turn: 3.0, grip: 8.9, steer: 6.8, hp: 94, mass: 1.18,
    shape: { len: 55, wid: 20.5 },
  },
];

// El poder de cada jefe: cómo se llama, qué hace y cómo se lo pelea (lo que pasa en la pista está en
// public/js/game/boss.js).
export const POWERS = {
  minas: {
    name: 'Campo minado', does: 'Tira las minas de a tres y siembra toda la pista.',
    tip: 'Los rayos rojos marcan dónde van a caer: metete por el hueco. Y pasalo rápido, que adelante suyo no te puede minar.',
  },
  embestida: {
    name: 'Embestida', does: 'Toca bocina, te apunta y sale disparado a chocarte. A él los choques casi no le hacen nada.',
    tip: 'Cuando toca bocina te marca el camino en rojo: correte a tiempo y pasa de largo.',
  },
  balas: {
    name: 'Balas que doblan', does: 'Te pone la mira encima y tira una ráfaga que te persigue.',
    tip: 'Cuando te aparece la mira, volantazo a último momento: las balas doblan, pero no tanto.',
  },
  blindado: {
    name: 'Indestructible', does: 'No le entra nada: ni balas, ni minas, ni choques. Y si te le pegás atrás, te clava los frenos.',
    tip: 'No gastes balas en él: se le gana llegando antes. Pasalo por el costado, nunca pegado a la cola.',
  },
  nitro: {
    name: 'Nitro infinito', does: 'Tiene un nitro mucho más fuerte que casi no se le termina, y el fuego del escape quema.',
    tip: 'En las rectas se va: recuperá en las curvas y guardate nitro para el final. No te le pegues atrás, que te prende fuego.',
  },
};

// Jefes: no se pueden elegir. En la carrera profesional cada copa termina con una final en la
// que corre su jefe; en el multijugador aparecen en la final (según la dificultad).
// Largan primeros. Además de ser mejores autos, manejan distinto (boss.js): te cazan, te tiran, te chocan, y
// cuando les queda poca chapa se calientan. Cada uno tiene su poder; el último, todos. También hablan (bosstalk.js).
// ai.pace es a qué parte del límite corren en el arcade y el multijugador; en las copas se acomodan a tu ritmo (career.js).
export const BOSSES = [
  {
    id: 'porsche', name: 'Porsche 911 Turbo', short: '911', color: '#c3c8ce', boss: true,
    driver: 'El Nene de Papá', face: 'jefe_nene', cup: 1, level: 'facil',
    desc: 'Le compraron el auto antes que el registro. Rápido, blindado y agrandado.',
    accel: 471, maxSpeed: 403, turn: 2.52, grip: 7.6, steer: 3.9, hp: 108, mass: 1.2,
    upgrades: { ruedas: 1, carroceria: 1, armas: 1, pinchos: 0, minas: 1, turbo: 2 },
    powers: ['minas'],
    ai: { pace: 0.9, accuracy: 0.5, aggression: 0.75 },
    shape: { len: 48, wid: 17.7 },
  },
  {
    id: 'stratos', name: 'Lancia Stratos', short: 'Stratos', color: '#2a6fd6', boss: true,
    driver: 'El Tano Rallyman', face: 'jefe_tano', cup: 2,
    desc: 'Una cuña cortita hecha para el rally. Dobla en una baldosa y te tira el auto encima.',
    accel: 535, maxSpeed: 448, turn: 2.68, grip: 8.1, steer: 5.1, hp: 133, mass: 1.1,
    upgrades: { ruedas: 2, carroceria: 1, armas: 2, pinchos: 1, minas: 2, turbo: 2 },
    powers: ['embestida'],
    ai: { pace: 0.91, accuracy: 0.58, aggression: 0.82 },
    shape: { len: 44, wid: 20.0 },
  },
  {
    id: 'm1', name: 'BMW M1', short: 'M1', color: '#f1f1ee', boss: true,
    driver: 'El Doctor Krüger', face: 'jefe_doctor', cup: 3,
    desc: 'Motor de seis en línea atrás y cero emociones. Calcula cada curva y cada tiro.',
    accel: 516, maxSpeed: 443, turn: 2.89, grip: 8.95, steer: 5.5, hp: 143, mass: 1.25,
    upgrades: { ruedas: 2, carroceria: 2, armas: 2, pinchos: 2, minas: 2, turbo: 3 },
    powers: ['balas'],
    ai: { pace: 0.92, accuracy: 0.66, aggression: 0.82 },
    shape: { len: 50, wid: 19.6 },
  },
  {
    id: 'countach', name: 'Lamborghini Countach', short: 'Countach', color: '#e3cf1c', boss: true,
    driver: 'El Toro Salvaje', face: 'jefe_toro', cup: 4, level: 'medio',
    desc: 'Una cuña de 12 cilindros que no frena para nadie.',
    accel: 588, maxSpeed: 491, turn: 3.11, grip: 9.4, steer: 6.7, hp: 171, mass: 1.35,
    upgrades: { ruedas: 3, carroceria: 2, armas: 3, pinchos: 2, minas: 3, turbo: 3 },
    powers: ['blindado'],
    ai: { pace: 0.93, accuracy: 0.72, aggression: 0.88 },
    shape: { len: 50, wid: 21.1 },
  },
  {
    id: 'testarossa', name: 'Ferrari Testarossa', short: 'Testarossa', color: '#c8102e', boss: true,
    driver: 'El Galán de Punta', face: 'jefe_galan', cup: 5,
    desc: 'Rejillas a los costados, cadena de oro y anteojos de sol de noche. Te pasa sonriendo.',
    accel: 630, maxSpeed: 528, turn: 3.11, grip: 9.5, steer: 6.9, hp: 175, mass: 1.35,
    upgrades: { ruedas: 4, carroceria: 3, armas: 3, pinchos: 2, minas: 3, turbo: 4 },
    powers: ['nitro'],
    ai: { pace: 0.93, accuracy: 0.78, aggression: 0.9 },
    shape: { len: 54, wid: 22.4 },
  },
  {
    id: 'f40', name: 'Ferrari F40', short: 'F40', color: '#d10f0f', boss: true,
    driver: 'El Diablo Rojo', face: 'jefe_diablo', cup: 6, level: 'dificil',
    desc: 'El jefe final. Si lo pasás, sos leyenda.',
    accel: 624, maxSpeed: 524, turn: 3.09, grip: 9.3, steer: 7.8, hp: 206, mass: 1.35,
    upgrades: { ruedas: 4, carroceria: 3, armas: 4, pinchos: 3, minas: 4, turbo: 4 },
    powers: ['minas', 'embestida', 'balas', 'nitro', 'blindado'],
    ai: { pace: 0.95, accuracy: 0.86, aggression: 0.95 },
    shape: { len: 52, wid: 22.7 },
  },
];

export const CARS_BY_ID = Object.fromEntries([...CARS, ...BOSSES].map((c) => [c.id, c]));
// Jefe de la final del Grand Prix según la dificultad de la pista.
export const BOSS_BY_LEVEL = Object.fromEntries(BOSSES.filter((b) => b.level).map((b) => [b.level, b]));

// Sólo los autos argentinos se pueden elegir.
export function isPlayable(id) {
  return CARS.some((c) => c.id === id);
}

// Autos parejos para los rivales: la mayoría lleva el mismo auto que el de referencia y
// alguno uno un escalón mejor (o, para variar, uno peor). En el multijugador la referencia
// son los autos de los humanos. Si la referencia es un jefe, se toma el mejor de los nuestros.
export function rivalCars(base, n, rand = Math.random) {
  const refs = [].concat(base).map((id) => {
    const i = CARS.findIndex((c) => c.id === id);
    return i >= 0 ? i : CARS.length - 1;
  });
  if (!refs.length) refs.push(0);
  const same = Math.ceil(n * 0.6);
  const out = [];
  for (let k = 0; k < n; k++) {
    let i = refs[Math.floor(rand() * refs.length)];
    if (k >= same) {
      const r = rand();
      i += r < 0.6 ? 1 : r < 0.85 ? 0 : -1;
    }
    out.push(CARS[Math.max(0, Math.min(CARS.length - 1, i))].id);
  }
  for (let k = out.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [out[k], out[j]] = [out[j], out[k]];
  }
  return out;
}

// Valores 1..5 para las barritas de la interfaz.
export function carRatings(c) {
  const norm = (v, lo, hi) => Math.max(1, Math.min(5, 1 + (4 * (v - lo)) / (hi - lo)));
  return {
    velocidad: norm(c.maxSpeed, 355, 495),
    aceleracion: norm(c.accel, 385, 550),
    manejo: norm(c.turn * c.grip * Math.sqrt(c.steer || 5), 30, 72),
    resistencia: norm(c.hp, 55, 110),
  };
}
