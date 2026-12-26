// Mejoras del auto y costos del taller. Lo usan el navegador y el servidor.

export const UPGRADE_KEYS = ['ruedas', 'carroceria', 'armas', 'pinchos', 'minas', 'turbo'];

// Cada nivel de mejora pide un "tier" (de 1 a 6):
// carrera profesional = copas desbloqueadas; Grand Prix = 2 por carrera corrida.
const T4 = [1, 2, 4, 5];

export const UPGRADES = {
  ruedas: {
    name: 'Ruedas',
    desc: 'Las de fábrica patinan y doblan feo. Cada juego de cubiertas agarra y dobla mejor.',
    prices: [300, 750, 1500, 2800], tiers: T4,
    levels: ['Cubiertas nuevas', 'Radiales deportivas', 'Semislicks', 'Slicks de competición'],
  },
  carroceria: {
    name: 'Carrocería',
    desc: 'Chapa reforzada y blindada: más vida, y los choques, las balas y las minas pegan menos.',
    prices: [450, 1050, 2100, 3900], tiers: T4,
  },
  armas: {
    name: 'Armas',
    desc: 'Ametralladora en el capó: más daño, cadencia y balas.',
    prices: [400, 950, 1900, 3600], tiers: T4,
  },
  pinchos: {
    name: 'Pinchos',
    desc: 'Trompa armada para embestir: más daño al chocar de frente.',
    prices: [350, 900, 2000], tiers: [1, 3, 5],
    levels: ['Alambre de púas', 'Pinchos de chapa', 'Sierras de aserradero'],
  },
  minas: {
    name: 'Minas',
    desc: 'Más minas por carrera y explosiones más fuertes.',
    prices: [250, 650, 1300, 2500], tiers: T4,
  },
  turbo: {
    name: 'Motor y turbo',
    desc: 'Preparación del motor y nitro: más velocidad final, más empuje y más tanque de nitro.',
    prices: [350, 850, 1700, 3100], tiers: T4,
    levels: ['Escape libre', 'Carburador doble', 'Levas de competición', 'Motor de Turismo Carretera'],
  },
};

const RAM_MULT = [1, 1.4, 1.8, 2.3];
const RAM_SELF = [1, 0.85, 0.75, 0.65];
const SCRAPE_DPS = [0, 3, 6, 10];

export const REPAIR_COST_PER_HP = 2;
// Con menos de este porcentaje de chapa el auto no está para largar. Si no te alcanza la plata para llegar:
// en el Grand Prix los muchachos del barrio te lo emparchan gratis; en la carrera profesional
// aparece la barra con un préstamo (career.js).
export const MIN_CHAPA = 0.3;

export function emptyUpgrades() {
  return Object.fromEntries(UPGRADE_KEYS.map((k) => [k, 0]));
}

export function maxLevel(key) {
  return UPGRADES[key]?.prices.length ?? 0;
}

export function maxUpgrades() {
  return Object.fromEntries(UPGRADE_KEYS.map((k) => [k, maxLevel(k)]));
}

// Mejoras al azar entre dos niveles (para los rivales que maneja la compu).
export function randomUpgrades(min, max, rand = Math.random) {
  return Object.fromEntries(UPGRADE_KEYS.map((k) => [k, Math.min(maxLevel(k), min + Math.floor(rand() * (max - min + 1)))]));
}

// Mejoras elegidas a mano (arcade) o guardadas: sólo claves conocidas y niveles válidos.
// El viejo "blindaje" ahora es parte de la carrocería: queda el mayor de los dos.
export function cleanUpgrades(up) {
  const src = { ...up };
  if (src.blindaje != null) src.carroceria = Math.max(Number(src.carroceria) || 0, Number(src.blindaje) || 0);
  return Object.fromEntries(UPGRADE_KEYS.map((k) => {
    const v = Math.floor(Number(src[k]) || 0);
    return [k, Math.max(0, Math.min(maxLevel(k), v))];
  }));
}

export function upgradePrice(key, level) {
  if (!UPGRADES[key] || level >= maxLevel(key)) return null;
  return UPGRADES[key].prices[level];
}

// Tier que pide el próximo nivel, o 0 si ya está disponible con el tier actual.
export function upgradeLock(key, level, tier) {
  const need = UPGRADES[key]?.tiers[level] ?? 0;
  return need > tier ? need : 0;
}

export function repairCost(hp) {
  return Math.ceil(Math.max(0, hp) * REPAIR_COST_PER_HP);
}

// Estadísticas efectivas del auto según sus mejoras.
// Las ruedas se notan mucho: de fábrica el auto patina (poco agarre, tracción floja) y
// dobla con desgano; con cada nivel agarra, dobla y responde bastante mejor.
// El motor (mejora "turbo") es lo que da velocidad: cada nivel suma 3,5% de final y 4% de empuje.
export function computeStats(car, up = {}) {
  const r = up.ruedas || 0, c = up.carroceria || 0, a = up.armas || 0;
  const p = Math.min(3, up.pinchos || 0), m = up.minas || 0, t = up.turbo || 0;
  return {
    accel: car.accel * (0.92 + 0.035 * r) * (1 + 0.04 * t),
    maxSpeed: car.maxSpeed * (1 + 0.035 * t),
    turn: car.turn * (0.84 + 0.06 * r),
    grip: car.grip * (0.6 + 0.13 * r),
    steerRate: (car.steer || 5) * (0.85 + 0.08 * r),
    wheelspin: Math.max(0, 2 - r), // humo de las ruedas al acelerar de abajo
    maxHp: Math.round(car.hp * (1 + 0.2 * c)),
    mass: car.mass * (1 + 0.04 * c),
    crashArmor: 0.06 * c,
    bulletArmor: 0.12 * c,
    mineArmor: 0.08 * c,
    gunDamage: 1.6 + 0.5 * a,
    fireRate: 6 + 1 * a,
    ammo: 40 + 15 * a,
    ramMult: RAM_MULT[p],
    ramSelf: RAM_SELF[p],
    scrapeDps: SCRAPE_DPS[p],
    mines: 2 + m,
    mineDamage: 12 + 3.5 * m, // explotan apenas las pisa el de atrás: pegan seguido, así que un poco menos
    turboMax: 1.6 + 0.8 * t,
    turboPower: 1.55 + 0.1 * t,
    turboSpeed: 1.25 + 0.04 * t,
  };
}

// Compra una mejora sobre un estado {money, hp, upgrades}. Devuelve un error o null.
export function applyUpgrade(state, car, key, tier = 3) {
  const lvl = state.upgrades[key] ?? 0;
  const price = upgradePrice(key, lvl);
  if (price == null) return 'Ya está al máximo';
  const lock = upgradeLock(key, lvl, tier);
  if (lock) return 'Ese nivel todavía no está habilitado';
  if (state.money < price) return 'No te alcanza la plata';
  const before = computeStats(car, state.upgrades).maxHp;
  state.money -= price;
  state.upgrades[key] = lvl + 1;
  const after = computeStats(car, state.upgrades).maxHp;
  state.hp = Math.min(after, state.hp + (after - before));
  return null;
}

// Repara el auto. amount: 'full' o 'quarter'. Si no alcanza, repara lo que se pueda pagar.
export function applyRepair(state, car, amount) {
  const maxHp = computeStats(car, state.upgrades).maxHp;
  let want = maxHp - state.hp;
  if (amount === 'quarter') want = Math.min(want, Math.ceil(maxHp * 0.25));
  if (want <= 0) return 'El auto está impecable';
  const affordable = Math.floor(state.money / REPAIR_COST_PER_HP);
  const hp = Math.min(want, affordable);
  if (hp <= 0) return 'No te alcanza la plata';
  state.money -= repairCost(hp);
  state.hp = Math.min(maxHp, state.hp + hp);
  return null;
}

// Puntos de chapa que faltan para poder largar (0 si ya está).
export function missingToRace(state, car) {
  return Math.max(0, Math.ceil(computeStats(car, state.upgrades).maxHp * MIN_CHAPA) - state.hp);
}

// Arreglo gratis de emergencia (Grand Prix). Devuelve true si se aplicó.
export function applyGauchada(state, car) {
  const need = missingToRace(state, car);
  if (!need || state.money >= repairCost(need)) return false;
  state.hp += need;
  return true;
}
