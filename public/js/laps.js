// Ranking de vueltas rápidas: la mejor vuelta de cada piloto en cada pista (vos, los rivales, los
// jefes y los que corran con vos en multijugador). Queda guardado en el navegador.
import { TRACKS_BY_ID } from '/shared/tracks.js';
import { CARS_BY_ID } from '/shared/cars.js';
import * as History from './history.js';

const KEY = 'rm.laps';
const MAX = 10;
const valid = (t) => typeof t === 'number' && t > 5 && t < 600;

// { pista: [{ name, me, boss, car, t, night, mode, at }, ...] } de la más rápida a la más lenta
let db = null;

function load() {
  if (db) return db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (db && typeof db === 'object') return db;
  // la primera vez se arma con las vueltas tuyas que ya estaban en el historial
  db = {};
  for (const e of History.list().reverse()) {
    if (TRACKS_BY_ID[e.trackId]) add(e.trackId, { name: null, me: true, car: e.car, t: e.bestLap, night: e.night, mode: e.mode, at: e.at });
  }
  save();
  return db;
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {}
}

// Un renglón por piloto: solo entra si mejora lo que ya tenía.
function add(trackId, e) {
  if (!valid(e.t)) return;
  const list = db[trackId] || (db[trackId] = []);
  const same = list.findIndex((o) => (e.me ? o.me : !o.me && o.name === e.name));
  if (same >= 0) {
    if (list[same].t <= e.t) return;
    list.splice(same, 1);
  }
  list.push(e);
  list.sort((a, b) => a.t - b.t);
  // tu vuelta se guarda siempre, aunque no entre entre las mejores
  db[trackId] = list.filter((o, k) => k < MAX || o.me);
}

export function top(trackId) {
  return load()[trackId] || [];
}

export const all = () => load();
export const best = (trackId) => top(trackId)[0] || null;
export const mine = (trackId) => top(trackId).find((e) => e.me) || null;

export function clear() {
  db = {};
  save();
}

// La mejor vuelta de un auto en una carrera (null si no completó ninguna).
export const bestOf = (r) => {
  const laps = [...(r.lapTimes || []), r.lap].filter(valid);
  return laps.length ? Math.min(...laps) : null;
};

// Anota las mejores vueltas de una carrera. Devuelve cómo te fue a vos:
// { lap, before: récord anterior de la pista, mineBefore: tu mejor vuelta anterior, now: récord actual }
export function record({ trackId, results, meId, night, wet, mode }) {
  const before = best(trackId), mineBefore = mine(trackId);
  const at = new Date().toISOString();
  let lap = null;
  for (const r of results) {
    const t = bestOf(r), me = r.id === meId;
    if (me) lap = t;
    if (t != null && CARS_BY_ID[r.carId]) add(trackId, { name: r.name, me, boss: !!r.isBoss, car: r.carId, t, night: !!night, wet: !!wet, mode, at });
  }
  save();
  return { lap, before, mineBefore, now: best(trackId) };
}
