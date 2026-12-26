// La vuelta límite: lo más rápido que se puede ir con ese auto en esa pista, sin nitro y sin nadie adelante.
// Es la vara con la que se mide todo: cuánto manejás vos (driver.js) y a qué ritmo corre cada rival.
import { CARS_BY_ID } from '/shared/cars.js';
import { computeStats } from '/shared/upgrades.js';
import { TRACKS_BY_ID } from '/shared/tracks.js';
import { buildTrack } from './trackgeo.js';
import { drive, floorOf } from './physics.js';
import { plan, pedal } from './planner.js';

const tracks = new Map(), laps = new Map();
export function trackOf(id) {
  if (!tracks.has(id)) tracks.set(id, buildTrack(TRACKS_BY_ID[id]));
  return tracks.get(id);
}

// Una vuelta solo, a la parte del límite que se pida (contra la velocidad "ref" de la vuelta límite). En mojado, que
// no salen dos iguales, da dos y promedia. Devuelve { t: segundos, v: a cuánto iba en cada punto de la pista }.
export function soloLap(tr, st, wet, ref = null, pace = 1) {
  const g = tr.posAt(0), v0 = st.maxSpeed * 0.8 * pace, inp = { throttle: 1, brake: 0, steer: 0 };
  const car = {
    stats: st, x: g.x, y: g.y, a: g.a, vx: Math.cos(g.a) * v0, vy: Math.sin(g.a) * v0, steer: 0, spin: 0, av: 0, idx: g.i,
    turboOn: false, rush: 0, offroad: false, aqua: false, wrecked: false, weak: false,
  };
  const race = { track: tr, ...floorOf(tr.def, wet) }, v = new Float32Array(tr.n);
  const job = { ref, pace, edge: 8, lane: 0, laneW: 0, things: [], box: null, boost: false };
  const from = 0.35 * tr.n; // el primer tramo es para tomar ritmo
  let go = 0, t0 = 0, foot = 0;
  for (let k = 0; k < 60 * 180; k++) {
    if (k % 5 === 0) { const b = plan(car, race, job, inp.steer); inp.steer = b.steer; foot = b.foot; }
    const speed = Math.hypot(car.vx, car.vy);
    if (foot === 0) pedal(inp, speed, (ref ? ref[car.idx] : st.maxSpeed) * pace);
    else { inp.throttle = 0; inp.brake = foot === 2 ? 1 : 0; }
    drive(car, st, inp, race, 1 / 60);
    const i = tr.nearest(car.x, car.y, car.idx, 12);
    let d = i - car.idx;
    if (d < -tr.n / 2) d += tr.n; else if (d > tr.n / 2) d -= tr.n;
    const was = go;
    go += d;
    car.idx = i;
    car.offroad = Math.abs((car.x - tr.xs[i]) * tr.nx[i] + (car.y - tr.ys[i]) * tr.ny[i]) > tr.halfW + 4;
    if (was < from && go >= from) t0 = k;
    if (go >= from) v[i] = Math.max(v[i], speed);
    if (go >= from + tr.n * (wet ? 2 : 1)) {
      for (let q = 1; q < tr.n * 2; q++) { const j = q % tr.n; if (!v[j]) v[j] = v[(j - 1 + tr.n) % tr.n]; }
      return { t: (k - t0) / 60 / (wet ? 2 : 1), v };
    }
  }
  return { t: null, v: null };
}

// La vuelta límite de un auto con sus mejoras (solo importan las ruedas y el motor). Se calcula una vez y queda.
export function limit(trackId, carId, upgrades = {}, wet = false) {
  const r = upgrades.ruedas || 0, t = upgrades.turbo || 0, key = `${trackId}|${carId}|${r}|${t}|${wet ? 1 : 0}`;
  let l = laps.get(key);
  if (!l) {
    const tr = trackOf(trackId), st = computeStats(CARS_BY_ID[carId], { ruedas: r, turbo: t });
    l = soloLap(tr, st, wet);
    l.curve = [[1, l.t]];
    l.lap = (pace) => soloLap(tr, st, wet, l.v, pace).t;
    laps.set(key, l);
  }
  return l;
}

// Qué ritmo hay que pedirle a ese auto para que dé la vuelta en ese tiempo (1 = al límite). Pedirle ir un 10% más
// despacio no da siempre una vuelta un 10% más larga (en mojado menos lo limita el motor que las cubiertas), así que
// se prueba con vueltas cada vez más tranquilas hasta pasarse y se saca la cuenta entre las dos últimas.
const SLOWER = [0.93, 0.86, 0.79, 0.72, 0.64, 0.55];
export function paceFor(l, time) {
  if (!l.t || !(time > 0)) return 0.9;
  if (time <= l.t) return 1;
  for (let k = 0; ; k++) {
    if (k + 1 >= l.curve.length) {
      if (k >= SLOWER.length) return SLOWER[SLOWER.length - 1];
      l.curve.push([SLOWER[k], Math.max(l.curve[k][1] * 1.002, l.lap(SLOWER[k]) || l.curve[k][1] * 1.1)]);
    }
    const [p0, t0] = l.curve[k], [p1, t1] = l.curve[k + 1];
    if (time <= t1) return p0 + ((time - t0) / (t1 - t0)) * (p1 - p0);
  }
}
