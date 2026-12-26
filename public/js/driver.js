// Cuánto manejás, medido con tus propias vueltas, para que los rivales te peleen la carrera.
// La vara es la vuelta límite: lo más rápido que da ese auto, con esas mejoras, en esa pista y con ese piso
// (game/pace.js). Tu ritmo es cuánto más tardás vos: 1.05 es un 5% más. Así da igual si corriste con un 147 pelado
// o con una Chevy al mango. Lo mojado se mide aparte: manejar bajo la lluvia es otra cosa.
// Queda guardado en el navegador.
import { CARS_BY_ID } from '/shared/cars.js';
import { UPGRADE_KEYS } from '/shared/upgrades.js';
import { TRACKS_BY_ID } from '/shared/tracks.js';
import { limit } from './game/pace.js';
import * as History from './history.js';

const KEY = 'rm.driver';
const VERSION = 2;
const FIRST = 1.14;                 // lo que se supone hasta que corras la primera
const HARDER = 0.06, SOFTER = -0.05; // hasta dónde aprietan o aflojan según cómo te viene yendo
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Tu ritmo en una carrera: entre tu mejor vuelta y una de las del medio. La primera no cuenta, que es
// con el auto parado y con todos encima.
export function paceOf(lapTimes) {
  const laps = (lapTimes || []).slice(1).filter((t) => t > 5).sort((a, b) => a - b);
  return laps.length ? (laps[0] + laps[Math.floor((laps.length - 1) / 2)]) / 2 : null;
}

// Esas vueltas contra la vuelta límite (null si no se puede saber).
export function ratioOf(trackId, carId, upgrades, lapTimes, wet = false) {
  const pace = paceOf(lapTimes);
  if (!pace || !TRACKS_BY_ID[trackId] || !CARS_BY_ID[carId]) return null;
  const { t } = limit(trackId, carId, upgrades, wet);
  return t ? clamp(pace / t, 0.98, 1.5) : null;
}

let me = null;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(me)); } catch {}
}

// Si fuiste más rápido que de costumbre, lo aprende enseguida. Si fuiste más lento, de a poquito: puede ser que te
// hayan chocado toda la carrera, o que fueras paseando porque ibas solo.
function learn(ratio, wet = false) {
  if (ratio == null) return;
  const now = pace(wet), known = (wet ? me.nWet : me.n) > 0;
  let next = known ? now + (ratio - now) * (ratio < now ? 0.5 : 0.2) : ratio;
  if (known) next = Math.min(next, now + 0.012);
  if (wet) { me.wet = next; me.nWet++; } else { me.dry = next; me.n++; }
}

// Hasta que corras la primera mojada, se calcula que ahí andás un poco peor que en seco.
const pace = (wet) => (wet ? me.wet ?? me.dry + 0.04 : me.dry);

export function load() {
  if (me) return me;
  let old = null;
  try { old = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (old?.v === VERSION) { me = old; return me; }
  // La primera vez se aprende de las carreras que ya estaban en el historial (las de antes del límite
  // de agarre no sirven: se doblaba a fondo).
  me = { v: VERSION, dry: FIRST, n: 0, wet: null, nWet: 0, heat: 0, boss: 0 };
  for (const wet of [false, true]) {
    const past = History.list().filter((e) => e.at > '2026-10-18T04:00' && !!e.wet === wet && !e.wrecked && paceOf(e.lapTimes)).slice(0, 8).reverse();
    for (const e of past) learn(ratioOf(e.trackId, e.car, parseTag(e.upgrades), e.lapTimes, wet), wet);
  }
  save();
  return me;
}

// "R1 C0 A2 P0 M1 T1" → { ruedas: 1, ... }
function parseTag(tag) {
  const n = String(tag || '').match(/\d+/g) || [];
  return Object.fromEntries(UPGRADE_KEYS.map((k, i) => [k, Number(n[i]) || 0]));
}

// Carrera profesional nueva: lo que manejás no se pierde, pero se arranca sin presión extra.
export function fresh() {
  load().heat = 0;
  me.boss = 0;
  save();
}

// A qué ritmo se arman los rivales (o el jefe): el tuyo, más o menos cómo te viene yendo.
export function target(wet = false, boss = false) {
  load();
  return Math.max(1.005, pace(wet) * (1 - me.heat * (boss ? 0.5 : 1) - (boss ? me.boss : 0)));
}

// Tu nivel de 0 a 100, para mostrar: 100 es andar pegado al límite del auto.
export const score = (wet = false) => { load(); return clamp(Math.round(100 - (pace(wet) - 1.02) * 320), 0, 100); };

// Aprende de una carrera. Si ganaste cómodo, la próxima aprietan más (cuanto más cómodo, más); si te ganaron,
// aflojan un poco. Al jefe se lo mide aparte. Devuelve { before, after } (el nivel contra el que se arman, 0 a 100).
export function record({ trackId, carId, upgrades, results, counts, wet = false }) {
  load();
  const r = results.find((x) => x.isPlayer), boss = results.find((x) => x.isBoss);
  const shown = () => clamp(Math.round(100 - (target(wet, !!boss) - 1.02) * 320), 0, 100), before = shown();
  if (!r.wrecked) learn(ratioOf(trackId, carId, upgrades, r.lapTimes, wet), wet);
  if (counts) {
    // por cuánto, en fracción de carrera
    const versus = (o) => (r.wrecked ? -0.03 : !o || o.time == null ? 0.02 : (o.time - r.time) / r.time);
    const nudge = (lead) => (lead > 0 ? clamp(lead * 0.4, 0.002, 0.015) : clamp(lead * 0.4, -0.012, -0.003));
    if (boss) me.boss = clamp(me.boss + nudge(versus(boss)), SOFTER, HARDER);
    else me.heat = clamp(me.heat + nudge(versus(results.filter((x) => !x.isPlayer && x.time != null).sort((a, b) => a.time - b.time)[0])), SOFTER, HARDER);
  }
  save();
  return { before, after: shown() };
}
