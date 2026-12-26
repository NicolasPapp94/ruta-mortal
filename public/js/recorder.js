// Registro de manejo: anota cómo corrés (por dónde vas, a qué velocidad, qué apretás, a qué distancia
// tenés a los rivales, qué golpes te comés) para poder ajustar la dificultad con datos de verdad.
// Se lo manda solo al servidor de esta misma compu, que lo guarda en la carpeta "registros" del proyecto
// (server/index.js). No sale de ahí; si jugás contra un servidor de otro lado, no se guarda nada.
import * as History from './history.js';
import * as Laps from './laps.js';
import { fps } from './game/fps.js';

const EVERY = 0.2; // una muestra cada 0,2 s
const r1 = (v) => Math.round(v * 10) / 10;

export class Recorder {
  constructor(race) {
    this.race = race;
    this.t = 0;
    this.rows = [];
    this.events = [];
    this.start = race.cars.map((c) => ({
      id: c.id, name: c.name, car: c.def.id, upgrades: c.upgrades, hp: Math.round(c.hp), maxHp: c.maxHp,
      boss: c.isBoss, ai: c.ai ? { pace: r1(c.ai.pace * 100), accuracy: c.ai.accuracy, aggression: c.ai.aggression } : null, powers: c.isBoss ? Object.keys(c.powers) : undefined,
    }));
  }

  step(dt) {
    const { race } = this, p = race.player;
    if (p.finished || p.wrecked) return;
    if (!this.rows.length) fps.startRace();
    this.t -= dt;
    if (this.t > 0) return;
    this.t += EVERY;
    const i = p.in;
    this.rows.push([
      r1(race.raceTime), Math.round(p.dist), Math.round(p.lat || 0), Math.round(Math.hypot(p.vx, p.vy)), Math.round(p.a * 100) / 100,
      i.throttle ? 1 : 0, i.brake ? 1 : 0, r1(i.steer), p.turboOn ? 1 : 0, p.firing ? 1 : 0, Math.round(p.hp), p.place,
      ...race.cars.filter((c) => c !== p).map((c) => (c.wrecked ? null : Math.round(c.dist - p.dist))),
    ]);
  }

  event(type, data) {
    this.events.push({ t: r1(this.race.raceTime), type, ...data });
  }

  data(meta) {
    const p = this.race.player;
    return {
      v: 1, at: new Date().toISOString(), ...meta,
      trackId: this.race.def.id, laps: this.race.laps, night: this.race.night, wet: this.race.wet, fps: fps.endRace(), trackLength: Math.round(this.race.track.length),
      grid: this.start, lapTimes: (p.lapTimes || []).map((t) => Math.round(t * 100) / 100),
      cols: ['t', 'dist', 'lat', 'vel', 'ang', 'acel', 'freno', 'giro', 'nitro', 'tiro', 'chapa', 'puesto',
        ...this.race.cars.filter((c) => c !== p).map((c) => `dif:${c.id}`)],
      rows: this.rows, events: this.events,
    };
  }
}

const here = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(location.hostname);

async function post(name, data) {
  if (!here()) return false;
  try {
    const r = await fetch(`/api/registro?tipo=${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
    return r.ok;
  } catch { return false; }
}

export const saveRace = (rec, meta) => (rec?.rows.length > 20 ? post('carrera', rec.data(meta)) : Promise.resolve(false));

// Al abrir el juego se guarda también una copia de lo que ya había en el navegador: historial, vueltas
// rápidas, nivel y cómo viene la carrera profesional.
export function saveProfile(career, driver) {
  const history = History.list();
  if (!history.length && !career) return Promise.resolve(false);
  return post('perfil', { v: 1, at: new Date().toISOString(), career, driver, history, laps: Laps.all() });
}
