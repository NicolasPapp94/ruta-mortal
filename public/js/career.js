// Carrera profesional (single player): se guarda en el navegador (localStorage).
// Seis copas, cada una con una escalera de carreras que se van desbloqueando al ganarlas
// y una final de 6 autos en la que corre el jefe de la copa.
import { CARS_BY_ID, rivalCars } from '/shared/cars.js';
import {
  computeStats, emptyUpgrades, randomUpgrades, cleanUpgrades, missingToRace, repairCost, UPGRADES, UPGRADE_KEYS,
} from '/shared/upgrades.js';
import {
  CUPS, CUPS_BY_ID, START_MONEY, AI_NAMES, PALETTE, PRIZE_SHARE, MISSIONS, BARRA, LOAN, ROOKIE, RIVALS, BOSS, RAIN,
} from '/shared/economy.js';
import { TRACKS_BY_ID, canRain } from '/shared/tracks.js';
import { shuffle } from './game/util.js';
import { limit, paceFor, trackOf } from './game/pace.js';
import * as Driver from './driver.js';

const KEY = 'rutamortal.career.v1';
const LOST = 'rutamortal.career.perdida'; // la última que se perdió con la barra (por si hay que rescatarla)
const VERSION = 2;

export function load() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY));
    if (!c || !CARS_BY_ID[c.carId]) return null;
    if (c.v === 1) migrate(c);
    if (c.v !== VERSION) return null;
    c.upgrades = cleanUpgrades(c.upgrades);
    if (!c.cars) c.cars = { [c.carId]: { hp: c.hp } };
    if (!c.cars.f147) c.cars.f147 = { hp: computeStats(CARS_BY_ID.f147, {}).maxHp };
    // antes las mejoras eran del piloto; ahora son de cada auto: las que había quedan en el que está en uso
    for (const id of Object.keys(c.cars)) {
      const own = c.cars[id];
      own.upgrades = id === c.carId ? c.upgrades : cleanUpgrades(own.upgrades);
      own.hp = Math.min(own.hp, computeStats(CARS_BY_ID[id], own.upgrades).maxHp);
    }
    c.hp = Math.min(c.hp, stats(c).maxHp);
    c.progress = c.progress || {};
    c.rivals = c.rivals || {};
    c.stats = { races: 0, wins: 0, podiums: 0, kills: 0, wrecks: 0, kos: 0, bosses: [], deals: 0, dealsWon: 0, ...c.stats };
    if (!CUPS_BY_ID[c.cup] || !cupUnlocked(c, c.cup)) c.cup = CUPS[0].id;
    // si la copa en la que estabas ya está ganada y la siguiente no la empezaste, vas a esa
    const next = CUPS[CUPS_BY_ID[c.cup].n];
    if (next && cupProgress(c, c.cup).duel && !c.progress[next.id]) c.cup = next.id;
    return c;
  } catch {}
  return null;
}

// Partidas de la versión anterior (3 niveles con campeonatos): se conserva la plata, los
// autos y las mejoras, y cada nivel superado cuenta como una copa ganada.
function migrate(c) {
  const won = Math.min(CUPS.length, (c.stats?.titles || []).length);
  c.progress = {};
  CUPS.slice(0, won).forEach((cup) => (c.progress[cup.id] = { won: cup.races.length, duel: true, best: [] }));
  c.cup = CUPS[Math.min(won, CUPS.length - 1)].id;
  c.rivals = {};
  c.stats = { ...c.stats, bosses: CUPS.slice(0, won).map((cup) => cup.id) };
  delete c.champ;
  delete c.rematch;
  delete c.unlocked;
  c.v = VERSION;
}

export function save(c) {
  if (c.cars) c.cars[c.carId] = { hp: c.hp, upgrades: c.upgrades };
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {}
}

export function clear() {
  try { localStorage.removeItem(KEY); } catch {}
}

// Todos arrancan con el Fiat 147; el resto se compra en la concesionaria.
export function create(name, color) {
  const hp = computeStats(CARS_BY_ID.f147, {}).maxHp, upgrades = emptyUpgrades();
  return {
    v: VERSION, name, carId: 'f147', color,
    money: START_MONEY,
    hp,
    cars: { f147: { hp, upgrades } },
    upgrades, // las del auto en uso (cada auto tiene las suyas)
    loan: null,
    cup: CUPS[0].id,
    progress: {},
    rivals: {},
    stats: { races: 0, wins: 0, podiums: 0, kills: 0, wrecks: 0, kos: 0, bosses: [], deals: 0, dealsWon: 0 },
  };
}

export function stats(c) {
  return computeStats(CARS_BY_ID[c.carId], c.upgrades);
}

export function owns(c, id) {
  return !!c.cars?.[id];
}

// Cambia el auto que usás. Cada auto conserva su chapa y sus mejoras: no se pasan de uno a otro.
export function selectCar(c, id) {
  if (!owns(c, id)) return 'Todavía no es tuyo';
  if (c.carId === id) return null;
  c.cars[c.carId] = { hp: c.hp, upgrades: c.upgrades };
  c.carId = id;
  c.upgrades = c.cars[id].upgrades;
  c.hp = Math.min(c.cars[id].hp, stats(c).maxHp);
  save(c);
  return null;
}

// Compra un auto en la concesionaria: sale 0 km, de fábrica (sin mejoras), y pasa a ser el que usás.
export function buyCar(c, id) {
  const car = CARS_BY_ID[id];
  if (!car || car.boss) return 'Ese auto no está a la venta';
  if (owns(c, id)) return 'Ya es tuyo';
  if (c.money < car.price) return 'No te alcanza la plata';
  c.money -= car.price;
  c.cars[id] = { hp: computeStats(car, {}).maxHp, upgrades: emptyUpgrades() };
  return selectCar(c, id);
}

// ---------------- la plata y el préstamo de la barra ----------------

// ¿Ese auto puede largar? O tiene la chapa mínima, o te alcanza para dejarlo en condiciones.
export function canRace(c, id = c.carId) {
  const own = id === c.carId ? c : c.cars[id];
  const need = missingToRace(own, CARS_BY_ID[id]);
  return !need || c.money >= repairCost(need);
}

// Fundido: ninguno de tus autos puede largar y no hay plata para arreglar ni uno.
export function broke(c) {
  return !Object.keys(c.cars).some((id) => canRace(c, id));
}

export function takeLoan(c) {
  if (c.loan || !broke(c)) return false;
  c.money += LOAN.cash;
  c.loan = { left: LOAN.parts, due: false };
  c.stats.loans = (c.stats.loans || 0) + 1;
  save(c);
  return true;
}

// Lo que falta pagar si cancelás todo ahora (la última cuota ya no tiene descuento).
export function loanTotal(c) {
  return c.loan.left > 1 ? (LOAN.debt / LOAN.parts) * c.loan.left : LOAN.part;
}

// Después de una carrera la barra viene a cobrar. Solo te perdona hasta la próxima si pagar la cuota
// te dejaría sin poder largar.
export function loanDue(c) {
  if (!c.loan?.due) return null;
  return c.money >= LOAN.part && !broke({ ...c, money: c.money - LOAN.part }) ? 'pay' : 'later';
}

export function skipPayment(c) {
  c.loan.due = false;
  save(c);
}

export function payLoan(c, all) {
  const cost = all ? loanTotal(c) : LOAN.part;
  if (c.money < cost) return 'No te alcanza la plata';
  c.money -= cost;
  c.loan.left = all ? 0 : c.loan.left - 1;
  c.loan.due = false;
  if (!c.loan.left) c.loan = null;
  save(c);
  return null;
}

// Se terminó: se borra la partida (el historial y las vueltas rápidas quedan).
export function lose(c) {
  try { localStorage.setItem(LOST, JSON.stringify(c)); } catch {}
  clear();
}

// ---------------- copas ----------------

export function cupProgress(c, cupId) {
  return c.progress[cupId] || { won: 0, duel: false, best: [] };
}

export function cupUnlocked(c, cupId) {
  const i = CUPS.findIndex((x) => x.id === cupId);
  return i === 0 || (i > 0 && cupProgress(c, CUPS[i - 1].id).duel);
}

// Hasta qué nivel de mejora se puede comprar: cuántas copas tenés abiertas (1 a 6).
export function tier(c) {
  return CUPS.filter((cup) => cupUnlocked(c, cup.id)).length;
}

// ¿Ya ganaste todas las copas?
export function allDone(c) {
  return CUPS.every((cup) => cupProgress(c, cup.id).duel);
}

// Las carreras de una copa: las 4 de la escalera y la final con el jefe (índice 4, 'duel').
export function events(cupId) {
  const cup = CUPS_BY_ID[cupId];
  return [...cup.races, { ...cup.duel, duel: true }].map((e, i) => {
    const def = TRACKS_BY_ID[e.track];
    return { idx: i, trackId: e.track, night: !!e.night, duel: !!e.duel, laps: def.laps, name: def.name };
  });
}

// ---------------- el clima ----------------

// ¿Puede llover en esa carrera? En las tres primeras no (son para agarrarle la mano), ni en el hielo.
const rainable = (cupId, i) => rookie(cupId, i) == null && canRain(events(cupId)[i].trackId);

// El pronóstico de cada copa: se arma la primera vez que se mira y queda guardado, así ves antes de largar
// qué carreras van a ser con la pista mojada. Siempre hay por lo menos una.
export function rainy(c, cupId, i) {
  c.sky = c.sky || {};
  let sky = c.sky[cupId];
  if (!Array.isArray(sky)) {
    const all = events(cupId).map((e) => e.idx), can = all.filter((k) => rainable(cupId, k));
    sky = all.map((k) => can.includes(k) && Math.random() < RAIN.chance);
    const ladder = can.filter((k) => k < CUPS_BY_ID[cupId].races.length);
    if (!sky.some(Boolean) && ladder.length) sky[ladder[Math.floor(Math.random() * ladder.length)]] = true;
    c.sky[cupId] = sky;
    save(c);
  }
  return !!sky[i] && rainable(cupId, i);
}

// Después de correrla, el tiempo cambia: la próxima vez puede estar seca o mojada.
function newWeather(c, cupId, i) {
  if (c.sky?.[cupId]) c.sky[cupId][i] = rainable(cupId, i) && Math.random() < RAIN.chance;
}

// 'won' = carrera ganada, 'open' = se puede correr, 'locked' = todavía no.
export function eventState(c, cupId, i) {
  const p = cupProgress(c, cupId);
  const n = CUPS_BY_ID[cupId].races.length;
  if (!cupUnlocked(c, cupId)) return 'locked';
  if (i === n) return p.duel ? 'won' : p.won >= n ? 'open' : 'locked';
  return i < p.won ? 'won' : i === p.won ? 'open' : 'locked';
}

// Lo que cobra el ganador de esa carrera (o el bonus por vencer al jefe).
export function eventPrize(c, cupId, i) {
  const cup = CUPS_BY_ID[cupId];
  if (i === cup.races.length) return cupProgress(c, cupId).duel ? Math.round(cup.bossBonus * 0.4) : cup.bossBonus;
  return cup.prize;
}

// Los rivales de cada copa son siempre los mismos pilotos (cambian los autos y las mejoras).
function cupRivals(c, cupId) {
  if (!c.rivals[cupId]) {
    const names = shuffle(AI_NAMES).slice(0, 5);
    const colors = shuffle(PALETTE.filter((p) => p !== c.color));
    c.rivals[cupId] = names.map((name, i) => ({ id: 'r' + i, name, color: colors[i] }));
  }
  return c.rivals[cupId];
}

// ¿Es de las primeras, para agarrarle la mano? Devuelve cuánto más lentos que vos corren, o null.
const rookie = (cupId, i) => (cupId === CUPS[0].id ? ROOKIE[i] ?? null : null);

// Cuánto se amontona el pelotón (rubberBand en race.js): en las primeras casi nada, después te pelean siempre.
export const packing = (cupId, i) => (rookie(cupId, i) != null ? 0.3 : 1);

// Lo que tarda en dar una vuelta el que te pelea de igual a igual: vos con tu auto (cuánto manejás lo mide
// driver.js con tus vueltas), mezclado con lo que rinde el auto que se espera en la copa. Así, con un auto
// flojo te aflojan un poco pero no te regalan nada, y las mejoras que comprás se notan.
function evenLap(c, cup, trackId, wet, gear, ratio) {
  const lap = (carId, up) => limit(trackId, carId, up, wet).t;
  const all = (n) => Object.fromEntries(UPGRADE_KEYS.map((k) => [k, n]));
  const usual = (lap(cup.car, all(cup.ups[0])) + lap(cup.car, all(cup.ups[1]))) / 2;
  const own = lap(c.carId, c.upgrades);
  return Math.max(own * (1 - RIVALS.lag), own ** gear * usual ** (1 - gear)) * Math.min(cup.ai.floor, ratio);
}

// Arma la grilla de una carrera. Las tres primeras son fáciles. De ahí en más los rivales corren a tu ritmo:
// uno casi igual y los demás escalonados para abajo. En la final corren cuatro rivales de la copa, vos y el
// jefe, que larga primero y no te deja en paz: 6 autos, como siempre.
export function entrants(c, cupId, i) {
  const cup = CUPS_BY_ID[cupId];
  const me = { id: 'player', name: c.name, carId: c.carId, color: c.color, upgrades: c.upgrades, hp: c.hp, controller: 'human' };
  const final = i === cup.races.length;
  const step = final ? 0 : i; // en la final los rivales van como en la primera carrera: el peligro es el jefe
  const { trackId } = events(cupId)[i], wet = rainy(c, cupId, i);
  const easy = rookie(cupId, i);
  // la primera de cada copa afloja un poco y después van apretando
  const ease = easy ?? (final ? 0 : i ? -0.004 * i : RIVALS.first);
  const even = evenLap(c, cup, trackId, wet, easy == null ? RIVALS.gear : 1, Driver.target(wet)) * (1 + ease);
  // el ritmo que le hace falta a ese auto para dar la vuelta en ese tiempo
  const drives = (carId, up, time) => { const l = limit(trackId, carId, up, wet); return { ref: l.v, pace: paceFor(l, time) }; };
  // nunca más mejoras de las que vos podés comprar en esta copa
  const cap = (k) => UPGRADES[k].tiers.filter((t) => t <= cup.n).length;
  // la primera carrera de cada copa es la más accesible: los rivales no traen el extra
  // (después aprietan por ritmo, no por mejoras)
  const top = step === 0 ? Math.max(cup.ups[0], cup.ups[1] - 1) : cup.ups[1];
  const hi = Math.min(Math.max(...UPGRADE_KEYS.map(cap)), top);
  const lo = Math.min(hi, cup.ups[0]);
  // los dos más picantes, además, tienen por lo menos tus ruedas y tu motor: con ellos te medís manejando
  const ups = (r) => {
    const up = randomUpgrades(lo, hi);
    if (easy == null && r < 2) for (const k of ['ruedas', 'turbo']) up[k] = Math.max(up[k], c.upgrades[k]);
    // en las tres primeras nadie viene con algo que vos todavía no hayas comprado
    for (const k of UPGRADE_KEYS) up[k] = Math.min(up[k], cap(k), easy != null ? c.upgrades[k] : Infinity);
    return up;
  };
  // el más tranqui se lleva el mejor auto: así la grilla queda pareja y no se escapa uno solo
  // (en la primera de todas, los cinco con el mismo auto que vos)
  const cars = cupId === CUPS[0].id && i === 0 ? Array(5).fill(cup.car)
    : rivalCars(cup.car, 5).sort((a, b) => CARS_BY_ID[a].price - CARS_BY_ID[b].price);
  const rivals = cupRivals(c, cupId).map((r, k) => {
    const upgrades = ups(k), carId = cars[k], time = even * (1 + RIVALS.slower[k] + RIVALS.nitro + (final ? RIVALS.final : 0));
    // si con ese auto no le da ni manejando al límite, le mete ruedas y motor (hasta donde deja la copa)
    for (const u of ['turbo', 'ruedas', 'turbo', 'ruedas']) if (easy == null && upgrades[u] < cap(u) && limit(trackId, carId, upgrades, wet).t > time) upgrades[u]++;
    return {
      ...r, carId, upgrades, controller: 'ai',
      ai: {
        ...drives(carId, upgrades, time),
        accuracy: Math.min(1, cup.ai.accuracy + 0.04 * step),
        aggression: Math.min(1, cup.ai.aggression + 0.04 * step) * (final ? 0.6 : 1),
      },
    };
  });
  const [r0, r1, r2, r3, r4] = rivals;
  // los más tranquis largan adelante y los dos picantes salen detrás tuyo: pasás a unos y te corren los otros
  if (!final) return [r4, r3, r2, me, r1, r0];
  const b = CARS_BY_ID[cup.boss];
  const time = evenLap(c, cup, trackId, wet, BOSS.gear, Driver.target(wet, true)) * (1 + BOSS.pace[cup.n - 1] + RIVALS.nitro);
  const boss = {
    id: 'boss', name: b.driver, carId: b.id, color: b.color, upgrades: b.upgrades, controller: 'ai', isBot: true,
    ai: { ...b.ai, ...drives(b.id, b.upgrades, time) },
  };
  return [boss, r2, r1, me, r0, r3];
}

// ---------------- misiones de la barra ----------------

// Antes de algunas carreras (no en la final) aparece la barra con un negocio.
export function missionOffer(c, cupId, i) {
  const cup = CUPS_BY_ID[cupId];
  if (i >= cup.races.length || Math.random() > BARRA.chance) return null;
  const ev = events(cupId)[i];
  const race = { cup: cup.n, rookie: rookie(cupId, i) != null, dist: (trackOf(ev.trackId).length * ev.laps) / 1000 };
  const ids = Object.keys(MISSIONS).filter((k) => !MISSIONS[k].when || MISSIONS[k].when(race));
  const id = ids[Math.floor(Math.random() * ids.length)];
  const m = MISSIONS[id];
  const n = m.n ? m.n(race) : null;
  return { id, n, goal: m.goal(n), pitch: m.pitch(n) };
}

// ---------------- resultado ----------------

// Aplica el resultado de una carrera. Devuelve el detalle para mostrar.
export function applyRace(c, cupId, i, results, mission) {
  const cup = CUPS_BY_ID[cupId];
  const p = { ...cupProgress(c, cupId) };
  p.best = p.best ? p.best.slice() : [];
  const duel = i === cup.races.length;
  const me = results.find((r) => r.id === 'player');
  const boss = results.find((r) => r.isBoss);
  const won = !me.wrecked && me.place === 1;
  // al jefe se le gana haciéndolo pelota (aunque después te revienten a vos) o llegando antes
  const beatBoss = duel && !!boss && (
    (boss.wrecked && boss.killedBy === 'player') || (!me.wrecked && (boss.wrecked || me.place < boss.place)));
  const prize = duel ? (beatBoss ? eventPrize(c, cupId, i) : 0) : me.wrecked ? 0 : Math.round(cup.prize * (PRIZE_SHARE[me.place - 1] || 0));
  const killMoney = me.kills * cup.killBonus;
  const base = prize + me.coins + killMoney;
  let earned = base, deal = null;
  if (mission) {
    const ok = MISSIONS[mission.id].check(me, mission.n);
    deal = { ...mission, ok, delta: ok ? base : -base };
    earned = ok ? base * 2 : 0;
    c.stats.deals++;
    if (ok) c.stats.dealsWon++;
  }
  c.money += earned;
  c.hp = Math.max(0, Math.round(me.hp));
  if (c.loan) c.loan.due = true; // a la salida te esperan para cobrar

  // progreso: ganar una carrera abre la siguiente; vencer al jefe abre la próxima copa
  let unlockedRace = null, unlockedCup = null, firstBoss = false;
  if (!duel && won && i === p.won) {
    p.won = i + 1;
    unlockedRace = i + 1;
  }
  if (duel && beatBoss && !p.duel) {
    p.duel = true;
    firstBoss = true;
    const next = CUPS[cup.n];
    if (next) {
      unlockedCup = next.id;
      c.cup = next.id; // la próxima vez que entrás, ya estás en la copa nueva
    }
    c.stats.bosses = [...new Set([...(c.stats.bosses || []), cupId])];
  }
  if (!me.wrecked) p.best[i] = Math.min(p.best[i] || 99, me.place);
  c.progress[cupId] = p;
  newWeather(c, cupId, i);

  c.stats.races++;
  c.stats.kills += me.kills;
  if (me.wrecked) c.stats.wrecks++;
  else if (me.place === 1) c.stats.wins++;
  if (!me.wrecked && me.place <= 3) c.stats.podiums++;
  if (me.ko) c.stats.kos++;
  save(c);
  return {
    duel, won, beatBoss, firstBoss, prize, coins: me.coins, killMoney, kills: me.kills,
    base, earned, deal, unlockedRace, unlockedCup, ko: !!me.ko,
  };
}
