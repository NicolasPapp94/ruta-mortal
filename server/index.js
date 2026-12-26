// Servidor de Ruta Mortal: sirve el juego y maneja las salas multijugador (Grand Prix).
// Cada cliente simula sus propios autos y el servidor reparte los estados, arbitra los
// ítems y lleva la economía (plata, daño y mejoras) del Grand Prix.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { CARS_BY_ID, BOSS_BY_LEVEL, isPlayable, rivalCars } from '../shared/cars.js';
import {
  computeStats, emptyUpgrades, maxLevel, applyUpgrade, applyRepair, applyGauchada, cleanUpgrades, UPGRADE_KEYS,
} from '../shared/upgrades.js';
import { TRACKS_BY_ID, canRain } from '../shared/tracks.js';
import { LEVELS, POINTS, MP, ARCADE, RAIN, AI_NAMES, PALETTE, TRACK_ORDER } from '../shared/economy.js';
import { buildTrack } from '../public/js/game/trackgeo.js';

// Largo de cada carrera (para estimar el tiempo de los que no llegan a terminar).
const trackLength = new Map();
function raceLength(trackId, laps) {
  if (!trackLength.has(trackId)) trackLength.set(trackId, buildTrack(TRACKS_BY_ID[trackId]).length);
  return trackLength.get(trackId) * laps;
}

const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATIC = [
  ['/shared/', path.join(ROOT, 'shared')],
  ['/', path.join(ROOT, 'public')],
];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};

const log = (...a) => console.log(new Date().toISOString(), ...a);

// ---------------- archivos estáticos ----------------

function serveStatic(req, res) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch { res.writeHead(400); return res.end('Bad request'); }
  if (pathname === '/health') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
  // lista de sonidos que hay en public/sfx (el juego sintetiza los que falten)
  if (pathname === '/api/sfx') {
    return fs.readdir(path.join(ROOT, 'public', 'sfx'), (err, files) => {
      const list = err ? [] : files.filter((f) => /\.(mp3|ogg|wav)$/i.test(f)).sort();
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-cache' });
      res.end(JSON.stringify(list));
    });
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  for (const [prefix, dir] of STATIC) {
    if (!pathname.startsWith(prefix)) continue;
    const file = path.normalize(path.join(dir, pathname.slice(prefix.length)));
    if (!file.startsWith(dir + path.sep)) break;
    return fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('No encontrado'); }
      res.writeHead(200, {
        'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'content-length': st.size,
        'cache-control': 'no-cache',
      });
      fs.createReadStream(file).pipe(res);
    });
  }
  res.writeHead(404);
  res.end('No encontrado');
}

// ---------------- registros de manejo ----------------

// El juego manda cómo corriste (public/js/recorder.js) y acá se guarda en la carpeta "registros", para
// ajustar la dificultad con datos. Solo se acepta de esta misma compu: ni de la red ni de otra página web.
const RECORDS = path.join(ROOT, 'registros');
const MAX_RECORDS = 150, MAX_BODY = 4 * 1024 * 1024;

function fromHere(req) {
  const plain = (a) => String(a || '').replace(/^::ffff:/, '');
  const ip = plain(req.socket.remoteAddress);
  const mine = ['127.0.0.1', '::1', ...Object.values(os.networkInterfaces()).flat().map((n) => n.address)];
  // la página que lo manda tiene que ser el juego, abierto con la dirección de esta compu
  const host = String(req.headers.host || '');
  const name = host.replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
  return mine.includes(ip) && !req.headers['x-forwarded-for'] && (name === 'localhost' || mine.includes(name)) && req.headers.origin === `http://${host}`;
}

function saveRecord(req, res) {
  const end = (code, msg) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); res.end(msg); };
  if (!fromHere(req)) { req.resume(); return end(403, 'Solo desde esta compu'); }
  if (!String(req.headers['content-type']).startsWith('application/json')) { req.resume(); return end(415, 'Tiene que ser JSON'); }
  const kind = new URL(req.url, 'http://x').searchParams.get('tipo');
  if (kind !== 'carrera' && kind !== 'perfil') { req.resume(); return end(400, 'Tipo desconocido'); }
  const parts = [];
  let size = 0;
  req.on('data', (d) => { size += d.length; if (size <= MAX_BODY) parts.push(d); });
  req.on('end', () => {
    if (size > MAX_BODY) return end(413, 'Demasiado grande');
    let data;
    try { data = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { return end(400, 'JSON inválido'); }
    const track = TRACKS_BY_ID[data?.trackId]?.id;
    if (kind === 'carrera' && !track) return end(400, 'Falta la pista');
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
    // del perfil alcanza con el último; de las carreras quedan las últimas
    const file = kind === 'perfil' ? 'perfil.json' : `carrera_${stamp}_${track}.json`;
    try {
      fs.mkdirSync(RECORDS, { recursive: true });
      fs.writeFileSync(path.join(RECORDS, file), JSON.stringify(data));
      const old = fs.readdirSync(RECORDS).filter((f) => /^carrera_[\w-]+\.json$/.test(f)).sort().slice(0, -MAX_RECORDS);
      for (const f of old) fs.unlinkSync(path.join(RECORDS, f));
    } catch (e) {
      log('no se pudo guardar el registro', e.message);
      return end(500, 'No se pudo guardar');
    }
    end(200, 'ok');
  });
  req.on('error', () => {});
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/api/registro')) return saveRecord(req, res);
  return serveStatic(req, res);
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });

// ---------------- salas ----------------

const rooms = new Map();
const clients = new Set();

function send(client, msg) {
  if (client.ws.readyState === 1) client.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
}

function reply(client, msg, data) {
  if (msg.rid) send(client, { t: 'res', rid: msg.rid, ok: true, ...data });
}

function fail(client, msg, error) {
  if (msg.rid) send(client, { t: 'res', rid: msg.rid, ok: false, error });
  else send(client, { t: 'error', msg: error });
}

function broadcast(room, msg, exceptId = null) {
  const s = JSON.stringify(msg);
  for (const p of room.players.values()) if (p.id !== exceptId) send(p.client, s);
}

function cleanName(n) {
  return String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Piloto';
}

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += A[crypto.randomInt(A.length)];
    if (!rooms.has(c)) return c;
  }
}

function freeColor(room, from = null) {
  const used = new Set([...room.players.values()].map((p) => p.color));
  const start = from ? PALETTE.indexOf(from) + 1 : 0;
  for (let k = 0; k < PALETTE.length; k++) {
    const c = PALETTE[(start + k) % PALETTE.length];
    if (!used.has(c)) return c;
  }
  return PALETTE[0];
}

function snapshot(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    settings: room.settings,
    players: [...room.players.values()].map((p) => ({
      id: p.id, name: p.name, carId: p.carId, color: p.color, ready: p.ready, connected: true, upgrades: p.upgrades,
    })),
    gp: room.gp ? { raceIndex: room.gp.raceIndex, total: room.gp.tracks.length } : null,
  };
}

function sendRoom(room) {
  broadcast(room, { t: 'room', room: snapshot(room) });
}

function addPlayer(room, client, name, carId) {
  const p = { id: client.id, name, carId, color: freeColor(room), ready: false, upgrades: emptyUpgrades(), client };
  room.players.set(p.id, p);
  client.room = room;
  return p;
}

function clearRoomTimers(room) {
  for (const t of room.timers) clearTimeout(t);
  room.timers = [];
}

function later(room, ms, fn) {
  const t = setTimeout(() => {
    room.timers = room.timers.filter((x) => x !== t);
    if (rooms.has(room.code)) fn();
  }, ms);
  room.timers.push(t);
  return t;
}

function leaveRoom(client) {
  const room = client.room;
  if (!room) return;
  client.room = null;
  room.players.delete(client.id);
  log(`[${room.code}] sale ${client.name || client.id}`);
  if (room.players.size === 0) {
    clearRoomTimers(room);
    rooms.delete(room.code);
    log(`[${room.code}] sala cerrada`);
    return;
  }
  if (room.hostId === client.id) {
    room.hostId = room.players.keys().next().value;
    if (room.race) {
      for (const e of room.race.entrants) if (e.isBot) room.race.owners.set(e.id, room.hostId);
    }
    broadcast(room, { t: 'hostChanged', hostId: room.hostId });
  }
  if (room.gp) {
    const st = room.gp.standings.get(client.id);
    if (st) st.left = true;
  }
  if (room.race && !room.race.ended) {
    broadcast(room, { t: 'playerLeft', id: client.id });
    if (!room.race.finishes.has(client.id) && !room.race.wrecks.has(client.id)) {
      const last = room.race.states.get(client.id);
      room.race.wrecks.set(client.id, { dist: last ? last[7] : -1e9, coins: last ? last[9] : 0, left: true });
    }
    checkKO(room);
    checkRaceDone(room);
  }
  if (room.phase === 'shop') checkShopDone(room);
  sendRoom(room);
}

// ---------------- Grand Prix ----------------

// Calendario del Grand Prix. En modo progresivo las 9 pistas se parten en tramos de
// dificultad creciente y se elige una al azar de cada tramo: cada GP rota pistas pero
// siempre va de menos a más curvas. Las noches y el jefe dependen de la configuración.
function buildPlan(s) {
  if (s.type === 'arcade') {
    // una sola carrera: la pista, la hora y las vueltas las elige el anfitrión
    const trackId = s.track === 'azar' ? TRACK_ORDER[crypto.randomInt(TRACK_ORDER.length)] : s.track;
    return [{
      trackId,
      night: s.aNight === 'si' || (s.aNight === 'azar' && crypto.randomInt(100) < 40),
      rain: canRain(trackId) && (s.aRain === 'si' || (s.aRain === 'azar' && crypto.randomInt(100) < 40)),
      boss: !!s.boss,
      laps: s.laps || TRACKS_BY_ID[trackId].laps,
    }];
  }
  const n = s.races;
  const tracks = [];
  if (s.mode === 'progresivo') {
    const pool = TRACK_ORDER;
    for (let i = 0; i < n; i++) {
      const lo = Math.floor((i * pool.length) / n);
      const hi = Math.max(lo + 1, Math.floor(((i + 1) * pool.length) / n));
      tracks.push(pool[lo + crypto.randomInt(hi - lo)]);
    }
  } else {
    const pool = LEVELS[s.mode].tracks;
    for (let i = 0; i < n; i++) tracks.push(pool[i % pool.length]);
  }
  return tracks.map((trackId, i) => ({
    trackId,
    night: s.night === 'siempre'
      || (s.night === 'alternada' && (i % 2 === 1 || i === n - 1))
      || (s.night === 'azar' && crypto.randomInt(100) < 40),
    rain: canRain(trackId) && (s.rain === 'siempre' || (s.rain === 'azar' && crypto.randomInt(100) < RAIN.chance * 100)),
    boss: !!s.boss && i === n - 1,
  }));
}

function randomUpgrades(min, max) {
  const up = {};
  for (const k of UPGRADE_KEYS) up[k] = Math.min(maxLevel(k), min + crypto.randomInt(max - min + 1));
  return up;
}

function startGP(room) {
  const s = room.settings;
  const arcade = s.type === 'arcade';
  const entrants = [];
  for (const p of room.players.values()) {
    entrants.push({ id: p.id, name: p.name, carId: p.carId, color: p.color, isBot: false });
  }
  if (s.bots) {
    const names = AI_NAMES.slice().sort(() => Math.random() - 0.5);
    // los bots corren con autos parejos a los de los humanos
    const cars = rivalCars(entrants.map((e) => e.carId), MP.maxPlayers - entrants.length);
    let k = 0;
    while (entrants.length < MP.maxPlayers) {
      const used = new Set(entrants.map((e) => e.color));
      const color = PALETTE.find((c) => !used.has(c)) || PALETTE[k % PALETTE.length];
      entrants.push({ id: 'bot' + k, name: names[k], carId: cars[k], color, isBot: true });
      k++;
    }
  }
  const econ = new Map();
  const standings = new Map();
  for (const e of entrants) {
    standings.set(e.id, { id: e.id, name: e.name, carId: e.carId, color: e.color, isBot: e.isBot, points: 0, kills: 0, left: false });
    if (!e.isBot) {
      // en arcade cada uno corre con las mejoras que eligió y sin plata de por medio
      const upgrades = arcade ? cleanUpgrades(room.players.get(e.id).upgrades) : emptyUpgrades();
      const car = CARS_BY_ID[e.carId];
      econ.set(e.id, { carId: e.carId, color: e.color, money: arcade ? 0 : MP.startMoney, upgrades, hp: computeStats(car, upgrades).maxHp });
    }
  }
  const plan = buildPlan(s);
  room.gp = { plan, tracks: plan.map((p) => p.trackId), raceIndex: 0, entrants, econ, standings, arcade, level: arcade ? s.level : null };
  log(`[${room.code}] arranca ${arcade ? 'arcade' : 'GP'}: ${plan.map((p) => p.trackId + (p.night ? '(noche)' : '') + (p.rain ? '(lluvia)' : '') + (p.boss ? '(jefe)' : '')).join(', ')} · ${entrants.length} autos`);
  startRace(room);
}

// Mejor vuelta que informa cada navegador (para el ranking de vueltas rápidas).
const cleanLap = (t) => (Number(t) > 5 && Number(t) < 600 ? Number(t) : null);

function startRace(room) {
  clearRoomTimers(room);
  const gp = room.gp;
  const spec = gp.plan[gp.raceIndex];
  const trackId = spec.trackId;
  const def = TRACKS_BY_ID[trackId];
  // en arcade la dificultad de los bots (y el jefe) la elige el anfitrión; en el GP, la pista
  const level = gp.level || def.level;
  const lv = LEVELS[level];
  const laps = spec.laps || def.laps;
  const active = gp.entrants.filter((e) => e.isBot || room.players.has(e.id));
  let order;
  if (gp.raceIndex === 0) order = active.slice().sort(() => Math.random() - 0.5);
  else order = active.slice().sort((a, b) => gp.standings.get(a.id).points - gp.standings.get(b.id).points);
  // los bots se ponen más picantes a medida que avanza el GP
  const ai = {
    ...lv.ai,
    pace: Math.min(0.99, lv.ai.pace + 0.008 * gp.raceIndex),
    aggression: Math.min(1, lv.ai.aggression + 0.04 * gp.raceIndex),
  };
  const botMax = Math.min(4, lv.ai.upgradeMax + Math.floor(gp.raceIndex / 3));

  const entrants = order.map((e) => {
    if (e.isBot) {
      return { ...e, owner: room.hostId, upgrades: randomUpgrades(lv.ai.upgradeMin, botMax), hp: null, ai };
    }
    const ec = gp.econ.get(e.id);
    const patched = applyGauchada(ec, CARS_BY_ID[ec.carId]);
    if (patched) send(room.players.get(e.id).client, { t: 'notice', msg: 'Los muchachos del barrio te emparcharon el auto gratis (30%).' });
    return { ...e, owner: e.id, upgrades: { ...ec.upgrades }, hp: ec.hp };
  });
  if (spec.boss) {
    // el jefe larga primero: los demás salen a cazarlo, y él los espera
    const b = BOSS_BY_LEVEL[level];
    entrants.unshift({
      id: 'boss', name: b.driver, carId: b.id, color: b.color, isBot: true, isBoss: true,
      owner: room.hostId, upgrades: b.upgrades, hp: null, ai: b.ai,
    });
  }

  room.phase = 'race';
  room.race = {
    trackId, level, laps, entrants,
    owners: new Map(entrants.map((e) => [e.id, e.owner])),
    loaded: new Set(), started: false, ended: false, laps: new Map(), gens: new Map(),
    finishes: new Map(), wrecks: new Map(), states: new Map(), kills: new Map(), taken: new Set(),
  };
  broadcast(room, {
    t: 'raceStart', trackId, level, laps, coin: MP.coin, entrants,
    seed: Math.floor(Math.random() * 2 ** 31), // monedas y cajas al azar, pero iguales para todos
    night: spec.night, rain: spec.rain, final: spec.boss && !gp.arcade, raceIndex: gp.raceIndex + 1, total: gp.tracks.length, arcade: gp.arcade,
  });
  sendRoom(room);
  later(room, 12000, () => goRace(room));
}

function goRace(room) {
  const race = room.race;
  if (!race || race.started) return;
  race.started = true;
  race.goAt = Date.now();
  broadcast(room, { t: 'raceGo' });
  later(room, 7 * 60 * 1000, () => endRace(room));
}

function checkRaceDone(room) {
  const race = room.race;
  if (!race || race.ended) return;
  // Cuando ya no queda ningún humano en carrera (llegaron, quedaron destruidos o se fueron),
  // se cierra enseguida: los bots que siguen corriendo se ordenan por distancia recorrida.
  const pending = race.entrants.filter((e) => !race.finishes.has(e.id) && !race.wrecks.has(e.id));
  if (!race.closing && pending.every((e) => e.isBot)) {
    race.closing = true;
    later(room, 2500, () => endRace(room));
  }
}

// Triunfo por KO: si nadie llegó todavía y queda un solo auto entero, ganó ese.
function checkKO(room) {
  const race = room.race;
  if (!race || race.ended || !race.started || race.finishes.size || race.entrants.length < 2) return;
  const alive = race.entrants.filter((e) => !race.wrecks.has(e.id));
  if (alive.length !== 1) return;
  const w = alive[0], s = race.states.get(w.id);
  const elapsed = race.goAt ? Math.max(1, (Date.now() - race.goAt) / 1000 - 3) : 1;
  race.finishes.set(w.id, { time: Math.round(elapsed * 1000) / 1000, hp: s ? s[6] : 0, coins: s ? s[9] : 0, ko: true });
  broadcast(room, { t: 'finished', car: w.id, place: 1, ko: true });
  log(`[${room.code}] ${w.name} gana por KO`);
  if (!race.closing) {
    race.closing = true;
    later(room, 3000, () => endRace(room));
  }
}

function endRace(room) {
  const race = room.race;
  if (!race || race.ended) return;
  race.ended = true;
  clearRoomTimers(room);
  broadcast(room, { t: 'raceEnd' });
  const gp = room.gp;
  const lastDist = (id) => {
    const s = race.states.get(id);
    return s ? s[7] : -1e9;
  };
  const fin = race.entrants.filter((e) => race.finishes.has(e.id))
    .sort((a, b) => race.finishes.get(a.id).time - race.finishes.get(b.id).time);
  const rest = race.entrants.filter((e) => !race.finishes.has(e.id));
  const running = rest.filter((e) => !race.wrecks.has(e.id)).sort((a, b) => lastDist(b.id) - lastDist(a.id));
  const dnf = rest.filter((e) => race.wrecks.has(e.id))
    .sort((a, b) => (race.wrecks.get(b.id).dist ?? 0) - (race.wrecks.get(a.id).dist ?? 0));
  const ranking = [...fin, ...running, ...dnf];
  const bossIdx = ranking.findIndex((e) => e.isBoss);
  const bossDown = bossIdx >= 0 && race.wrecks.has('boss');
  // tiempo estimado para los que siguen en pista, con su promedio hasta ahora
  // reloj de la carrera: el real del servidor o, si es mayor, el del último que llegó
  // (la carrera se cierra 2,5 s después de que termina el último humano)
  const lastFin = fin.length ? Math.max(...fin.map((e) => race.finishes.get(e.id).time)) : 0;
  const realElapsed = race.goAt ? (Date.now() - race.goAt) / 1000 - 3 : 1;
  const elapsed = Math.max(1, realElapsed, lastFin ? lastFin + 2.5 : 0);
  const total = raceLength(race.trackId, race.laps);
  let last = Math.max(elapsed, lastFin);
  const estimated = new Map();
  for (const e of running) {
    const d = Math.max(0, lastDist(e.id));
    const avg = Math.max(80, d / elapsed);
    const t = Math.max(elapsed + Math.max(0, total - d) / avg, last + 0.4 + Math.random() * 0.9);
    estimated.set(e.id, Math.round(t * 1000) / 1000);
    last = t;
  }

  const results = ranking.map((e, i) => {
    const f = race.finishes.get(e.id), w = race.wrecks.get(e.id), s = race.states.get(e.id);
    const isDnf = !!w;
    const points = isDnf ? 0 : POINTS[i] || 0;
    const prize = isDnf ? 0 : MP.prize[i] || 0;
    const coins = Math.max(0, Math.min(2000, f ? f.coins : w ? w.coins : s ? s[9] : 0)) | 0;
    const kills = race.kills.get(e.id) || 0;
    // al jefe se le gana haciéndolo pelota (aunque después te revienten) o llegando antes que él
    const beatBoss = bossIdx >= 0 && !e.isBoss
      && ((bossDown && race.wrecks.get('boss').by === e.id) || (!isDnf && (bossDown || i < bossIdx)));
    const earned = gp.arcade ? 0 : prize + coins + kills * MP.killBonus + (beatBoss && !e.isBot ? MP.bossBonus : 0);
    const st = gp.standings.get(e.id);
    if (st) {
      st.points += points;
      st.kills += kills;
    }
    const ec = gp.econ.get(e.id);
    if (ec) {
      const maxHp = computeStats(CARS_BY_ID[ec.carId], ec.upgrades).maxHp;
      const hp = f ? f.hp : w ? 0 : s ? s[6] : ec.hp;
      ec.hp = Math.max(0, Math.min(maxHp, Math.round(hp)));
      ec.money += earned;
    }
    return {
      id: e.id, name: e.name, carId: e.carId, color: e.color, isBot: e.isBot, isBoss: !!e.isBoss, place: i + 1,
      time: f ? f.time : estimated.get(e.id) ?? null, dnf: isDnf, points, prize, coins, kills, earned, beatBoss, ko: !!f?.ko,
      lap: race.laps.get(e.id) ?? null,
    };
  });

  gp.raceIndex++;
  const final = gp.raceIndex >= gp.tracks.length;
  const standings = [...gp.standings.values()].sort((a, b) => b.points - a.points || b.kills - a.kills);
  log(`[${room.code}] fin carrera ${gp.raceIndex}/${gp.tracks.length}: ${results.map((r) => `${r.place}.${r.name}`).join(' ')}`);
  room.race = null;
  const payload = {
    t: 'raceResults', trackId: race.trackId, results, standings, final, arcade: gp.arcade,
    raceIndex: gp.raceIndex, total: gp.tracks.length, shopSeconds: final ? 0 : MP.shopSeconds,
  };
  broadcast(room, payload);
  if (final) {
    room.phase = 'final';
  } else {
    room.phase = 'shop';
    room.shopDone = new Set();
    // las mejoras grandes se habilitan a medida que se corren carreras (tier 2 por carrera)
    for (const ec of gp.econ.values()) ec.tier = Math.min(6, 2 * gp.raceIndex);
    for (const p of room.players.values()) sendGp(room, p);
    later(room, (MP.shopSeconds + 4) * 1000, () => startRace(room));
  }
  sendRoom(room);
}

function sendGp(room, p, extra = {}) {
  const ec = room.gp?.econ.get(p.id);
  if (ec) send(p.client, { t: 'gp', state: { ...ec, upgrades: { ...ec.upgrades } }, ...extra });
}

function checkShopDone(room) {
  if (room.phase !== 'shop') return;
  const all = [...room.players.keys()].every((id) => room.shopDone.has(id));
  if (all) { clearRoomTimers(room); later(room, 800, () => startRace(room)); }
}

// ---------------- mensajes ----------------

function handle(client, msg) {
  if (!msg || typeof msg.t !== 'string') return;
  const room = client.room;
  const isHost = room && room.hostId === client.id;
  switch (msg.t) {
    case 'ping':
      send(client, { t: 'pong', ts: msg.ts });
      break;

    case 'list':
      reply(client, msg, {
        rooms: [...rooms.values()]
          .filter((r) => r.phase === 'lobby' && r.players.size < MP.maxPlayers)
          .map((r) => ({ code: r.code, host: r.players.get(r.hostId)?.name || '?', players: r.players.size })),
      });
      break;

    case 'create': {
      if (!isPlayable(msg.carId)) return fail(client, msg, 'Auto inválido');
      if (client.room) leaveRoom(client);
      client.name = cleanName(msg.name);
      const r = {
        code: makeCode(), hostId: client.id, phase: 'lobby',
        settings: {
          type: 'gp', races: 4, mode: 'progresivo', night: 'alternada', rain: 'azar', boss: true, bots: true,
          track: 'azar', aNight: 'no', aRain: 'no', laps: 0, level: 'medio', // estas cinco, para el arcade
        },
        players: new Map(), gp: null, race: null, timers: [],
      };
      rooms.set(r.code, r);
      addPlayer(r, client, client.name, msg.carId);
      log(`[${r.code}] sala creada por ${client.name}`);
      reply(client, msg, { you: client.id, room: snapshot(r) });
      sendRoom(r);
      break;
    }

    case 'join': {
      const r = rooms.get(String(msg.code || '').toUpperCase());
      if (!r) return fail(client, msg, 'No existe una sala con ese código');
      if (r.phase !== 'lobby') return fail(client, msg, 'Esa sala ya está corriendo');
      if (r.players.size >= MP.maxPlayers) return fail(client, msg, 'La sala está llena');
      if (!isPlayable(msg.carId)) return fail(client, msg, 'Auto inválido');
      if (client.room) leaveRoom(client);
      client.name = cleanName(msg.name);
      addPlayer(r, client, client.name, msg.carId);
      log(`[${r.code}] entra ${client.name}`);
      reply(client, msg, { you: client.id, room: snapshot(r) });
      sendRoom(r);
      break;
    }

    case 'leave':
      leaveRoom(client);
      break;

    case 'setCar': {
      const p = room?.players.get(client.id);
      if (!p || room.phase !== 'lobby' || !isPlayable(msg.carId)) return;
      p.carId = msg.carId;
      sendRoom(room);
      break;
    }

    case 'setColor': {
      const p = room?.players.get(client.id);
      if (!p || room.phase !== 'lobby') return;
      p.color = freeColor(room, p.color);
      sendRoom(room);
      break;
    }

    case 'setUpgrades': {
      const p = room?.players.get(client.id);
      if (!p || room.phase !== 'lobby' || !msg.upgrades || typeof msg.upgrades !== 'object') return;
      p.upgrades = cleanUpgrades(msg.upgrades);
      sendRoom(room);
      break;
    }

    case 'setReady': {
      const p = room?.players.get(client.id);
      if (!p || room.phase !== 'lobby') return;
      p.ready = !!msg.ready;
      sendRoom(room);
      break;
    }

    case 'settings': {
      if (!isHost || room.phase !== 'lobby') return;
      const s = room.settings;
      if (MP.races.includes(msg.races)) s.races = msg.races;
      if (Object.hasOwn(MP.modes, msg.mode)) s.mode = msg.mode;
      if (Object.hasOwn(MP.nights, msg.night)) s.night = msg.night;
      if (Object.hasOwn(MP.rains, msg.rain)) s.rain = msg.rain;
      if (typeof msg.boss === 'boolean') s.boss = msg.boss;
      if (typeof msg.bots === 'boolean') s.bots = msg.bots;
      if (Object.hasOwn(MP.types, msg.type)) s.type = msg.type;
      if (msg.track === 'azar' || (typeof msg.track === 'string' && Object.hasOwn(TRACKS_BY_ID, msg.track))) s.track = msg.track;
      if (Object.hasOwn(ARCADE.nights, msg.aNight)) s.aNight = msg.aNight;
      if (Object.hasOwn(ARCADE.rains, msg.aRain)) s.aRain = msg.aRain;
      if (ARCADE.laps.includes(msg.laps)) s.laps = msg.laps;
      if (typeof msg.level === 'string' && Object.hasOwn(LEVELS, msg.level)) s.level = msg.level;
      sendRoom(room);
      break;
    }

    case 'start': {
      if (!isHost || room.phase !== 'lobby') return fail(client, msg, 'Sólo el anfitrión puede arrancar');
      const notReady = [...room.players.values()].filter((p) => !p.ready && p.id !== room.hostId);
      if (notReady.length) return fail(client, msg, `Falta que estén listos: ${notReady.map((p) => p.name).join(', ')}`);
      if (room.players.size < 2 && !room.settings.bots) return fail(client, msg, 'Necesitás al menos 2 pilotos o activar los bots');
      reply(client, msg, {});
      startGP(room);
      break;
    }

    case 'loaded': {
      const race = room?.race;
      if (!race || race.started) return;
      race.loaded.add(client.id);
      if ([...room.players.keys()].every((id) => race.loaded.has(id))) goRace(room);
      break;
    }

    case 'state': {
      const race = room?.race;
      if (!race || !Array.isArray(msg.c)) return;
      const c = msg.c.filter((s) => Array.isArray(s) && s.length === 10 && race.owners.get(s[0]) === client.id);
      if (!c.length) return;
      for (const s of c) race.states.set(s[0], s);
      broadcast(room, { t: 'state', c }, client.id);
      break;
    }

    case 'hit': {
      const race = room?.race;
      if (!race || !race.owners.has(msg.target) || race.owners.get(msg.by) !== client.id) return;
      const owner = room.players.get(race.owners.get(msg.target));
      const dmg = Math.max(0, Math.min(20, Number(msg.dmg) || 0));
      if (owner) send(owner.client, { t: 'hit', target: msg.target, dmg, by: msg.by });
      break;
    }

    case 'mine': {
      const race = room?.race;
      if (!race || race.owners.get(msg.owner) !== client.id) return;
      broadcast(room, {
        t: 'mine', id: String(msg.id).slice(0, 40), x: +msg.x || 0, y: +msg.y || 0, owner: msg.owner,
        dmg: Math.max(0, Math.min(60, +msg.dmg || 0)), soft: !!msg.soft,
      }, client.id);
      break;
    }

    case 'mineBoom': {
      const race = room?.race;
      if (!race || race.owners.get(msg.car) !== client.id) return;
      broadcast(room, { t: 'mineBoom', id: String(msg.id).slice(0, 40), car: msg.car }, client.id);
      break;
    }

    case 'pickup': {
      const race = room?.race;
      const pid = String(msg.pid || '').slice(0, 8);
      if (!race || race.owners.get(msg.car) !== client.id || race.taken.has(pid)) return;
      race.taken.add(pid);
      broadcast(room, { t: 'pickupTaken', pid, car: msg.car });
      const respawn = pid[0] === 'c' ? 18000 : 14000;
      later(room, respawn, () => {
        if (room.race !== race) return;
        race.taken.delete(pid);
        const gen = (race.gens.get(pid) || 0) + 1;
        race.gens.set(pid, gen);
        broadcast(room, { t: 'pickupRespawn', pid, gen });
      });
      break;
    }

    case 'finished': {
      const race = room?.race;
      if (!race || race.ended || race.owners.get(msg.car) !== client.id) return;
      if (race.finishes.has(msg.car) || race.wrecks.has(msg.car)) return;
      race.laps.set(msg.car, cleanLap(msg.lap));
      race.finishes.set(msg.car, { time: Number(msg.time) || 0, hp: Number(msg.hp) || 0, coins: Number(msg.coins) || 0 });
      broadcast(room, { t: 'finished', car: msg.car, place: race.finishes.size });
      if (race.finishes.size === 1) later(room, 45000, () => endRace(room));
      checkRaceDone(room);
      break;
    }

    case 'wrecked': {
      const race = room?.race;
      if (!race || race.ended || race.owners.get(msg.car) !== client.id) return;
      if (race.finishes.has(msg.car) || race.wrecks.has(msg.car)) return;
      const by = race.owners.has(msg.by) && msg.by !== msg.car ? msg.by : null;
      race.laps.set(msg.car, cleanLap(msg.lap));
      race.wrecks.set(msg.car, { dist: Number(msg.dist) || 0, coins: Number(msg.coins) || 0, by });
      if (by) race.kills.set(by, (race.kills.get(by) || 0) + 1);
      broadcast(room, { t: 'wrecked', car: msg.car, by });
      checkKO(room);
      checkRaceDone(room);
      break;
    }

    case 'buy':
    case 'repair': {
      if (!room || room.phase !== 'shop') return;
      const ec = room.gp.econ.get(client.id);
      const p = room.players.get(client.id);
      if (!ec || !p) return;
      const car = CARS_BY_ID[ec.carId];
      const err = msg.t === 'buy'
        ? (UPGRADE_KEYS.includes(msg.key) ? applyUpgrade(ec, car, msg.key, ec.tier || 1) : 'Mejora inválida')
        : applyRepair(ec, car, msg.amount === 'quarter' ? 'quarter' : 'full');
      sendGp(room, p, err ? { error: err } : { action: msg.t });
      break;
    }

    case 'shopDone': {
      if (!room || room.phase !== 'shop') return;
      room.shopDone.add(client.id);
      broadcast(room, { t: 'shopStatus', done: [...room.shopDone] });
      checkShopDone(room);
      break;
    }

    case 'backToLobby': {
      if (!isHost || room.phase !== 'final') return;
      room.phase = 'lobby';
      room.gp = null;
      room.race = null;
      for (const p of room.players.values()) p.ready = false;
      sendRoom(room);
      break;
    }
  }
}

wss.on('connection', (ws) => {
  const client = { id: crypto.randomBytes(6).toString('hex'), ws, room: null, name: '', alive: true };
  clients.add(client);
  ws.on('message', (data) => {
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    try { handle(client, msg); } catch (e) { log('error manejando', msg?.t, e); }
  });
  ws.on('pong', () => (client.alive = true));
  ws.on('close', () => {
    clients.delete(client);
    leaveRoom(client);
  });
});

// Corta conexiones muertas.
setInterval(() => {
  for (const c of clients) {
    if (!c.alive) { c.ws.terminate(); continue; }
    c.alive = false;
    c.ws.ping();
  }
}, 15000);

server.listen(PORT, () => log(`Ruta Mortal escuchando en http://localhost:${PORT}`));
