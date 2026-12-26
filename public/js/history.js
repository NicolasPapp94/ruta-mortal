// Historial de carreras: queda guardado en el navegador para comparar tiempos (y pasarlos para
// ajustar la dificultad). Guarda las últimas 200.
import { CARS_BY_ID } from '/shared/cars.js';
import { UPGRADE_KEYS } from '/shared/upgrades.js';
import { TRACKS_BY_ID } from '/shared/tracks.js';
import { fmtTime } from './game/util.js';

const KEY = 'rm.history';
const MAX = 200;
const SHORT = { ruedas: 'R', carroceria: 'C', armas: 'A', pinchos: 'P', minas: 'M', turbo: 'T' };

export function list() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}

export function clear() {
  try { localStorage.removeItem(KEY); } catch {}
}

export function upgradesTag(up = {}) {
  return UPGRADE_KEYS.map((k) => SHORT[k] + (up[k] || 0)).join(' ');
}

// Guarda una carrera. results: lo que devuelve la carrera (o el servidor); meId: tu id.
export function record({ mode, label, trackId, laps, night, wet, results, meId, upgrades, car }) {
  const me = results.find((r) => r.id === meId);
  if (!me) return;
  const rivals = results.filter((r) => r.id !== meId);
  const best = rivals.filter((r) => r.time != null && !r.wrecked && !r.dnf).sort((a, b) => a.time - b.time)[0];
  const lapTimes = me.lapTimes || [];
  const entry = {
    at: new Date().toISOString(),
    mode, label, trackId, laps, night: !!night, wet: !!wet,
    car: car || me.carId, upgrades: upgradesTag(upgrades),
    place: me.place, of: results.length,
    time: me.wrecked || me.dnf ? null : me.time, wrecked: !!(me.wrecked || me.dnf), ko: !!me.ko,
    lapTimes, bestLap: lapTimes.length ? Math.min(...lapTimes) : null,
    rival: best ? { name: best.name, car: best.carId, time: best.time, boss: !!best.isBoss } : null,
  };
  const all = list();
  all.unshift(entry);
  try { localStorage.setItem(KEY, JSON.stringify(all.slice(0, MAX))); } catch {}
}

const fmtDate = (iso) => {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function rows() {
  return list().map((e) => ({
    ...e,
    date: fmtDate(e.at),
    track: TRACKS_BY_ID[e.trackId]?.name || e.trackId,
    carName: CARS_BY_ID[e.car]?.name || e.car,
    timeTxt: e.wrecked ? 'destruido' : e.time != null ? fmtTime(e.time) : '—',
    bestTxt: e.bestLap != null ? fmtTime(e.bestLap) : '—',
    rivalTxt: e.rival ? `${e.rival.name} (${CARS_BY_ID[e.rival.car]?.short || e.rival.car}) ${fmtTime(e.rival.time)}` : '—',
  }));
}

// Texto para copiar y pegar: una línea por carrera, con todo lo que sirve para comparar.
export function toText() {
  return rows().map((r) => [
    r.date, r.label, `${r.track} (${r.laps} v, ${r.night ? 'noche' : 'día'}${r.wet ? ', lluvia' : ''})`,
    `${r.carName} [${r.upgrades}]`, `${r.place}°/${r.of}${r.ko ? ' KO' : ''}`, r.timeTxt,
    `mejor vuelta ${r.bestTxt}`, `vueltas ${r.lapTimes.map((t) => t.toFixed(2)).join(' / ') || '—'}`,
    `mejor rival ${r.rivalTxt}`,
  ].join(' · ')).join('\n');
}
