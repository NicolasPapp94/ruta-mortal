// Motor de carrera: simulación, armas, ítems, red y dibujado.
// Sirve para single player ('sp'), multijugador ('mp') y la demo del menú ('attract').
import { TRACKS_BY_ID, canRain } from '/shared/tracks.js';
import { CARS_BY_ID } from '/shared/cars.js';
import { computeStats } from '/shared/upgrades.js';
import { LEVELS, MISSIONS } from '/shared/economy.js';
import { buildTrack, gridPos } from './trackgeo.js';
import { renderTrack, renderMinimap, wetRoad, THEMES } from './trackrender.js';
import { getCarSprite, drawSaws } from './sprites.js';
import { FOSSAROLI_FACE } from '../art.js';
import { BOSS_TALK, BOSS_MOOD } from './bosstalk.js';
import { has, img as asset, drawFrame, drawImg, drawProp } from './assets.js';
import { drawFlag } from './trackdeco.js';
import { glow, beam, rainSprites } from './lights.js';
import { fps } from './fps.js';
import { Particles } from './particles.js';
import { createAI, updateAI } from './ai.js';
import { bossPowers, bossPush, bossHit, armored, isHuman, HOMING, FAN } from './boss.js';
import { drawTrail, drawHoming, drawPowers, drawBossBar, drawBriefing, drawBossArrow } from './bossfx.js';
import { drive, floorOf, PUDDLE } from './physics.js';
import { limit } from './pace.js';
import { input } from './input.js';
import { audio } from './audio.js';
import {
  TAU, clamp, mod, wrapAngle, hashString, mulberry32, fmtTime, fmtMoney, roundRect, parseHex,
  closestSegSeg, distPointSeg2, shuffle, hud, uif,
} from './util.js';

const DT = 1 / 60;
const BULLET_SPEED = 980;
const PICKUP_R = 15;
const WRECK_MASS = 1.6; // un auto destruido pesa más (está trabado, sin ruedas que giren)
const AUTOPILOT = { pace: 0.6, accuracy: 0, aggression: 0 };
const DISPLAY_FONT = '"Sansita", "Arial Black", sans-serif';
// Las minas se arman apenas caen: al que te viene pisando los talones le explotan en la trompa.
const MINE_ARM = 0.05;     // segundos hasta que está armada
const MINE_R = 18;         // alcance para los demás (al que la tiró, solo si la pisa de lleno)
const MINE_OWNER_R = 9;
const MINE_SLIDE = 0.2;    // las del abanico del jefe salen resbalando hasta su lugar y recién ahí se arman...
const FAN_BACK = 26;       // ...a esta distancia de la cola
const FAN_SOFT = 0.45;     // y como son muchas, revolean menos de la mitad que una mina común
// Los rivales te corren pegados toda la carrera: cada golpe suyo pesa menos (y menos todavía si corre el jefe).
const BOT_HIT = { bala: 0.42, mina: 0.5, choque: 0.4 };
const DUEL_HIT = 0.6;
const CHASE = 0.09;        // cuánto aprieta el primero de los que te corren de atrás si te estás escapando
const RUSH_HIT = 1;        // cuánto más duele el choque de una embestida
const BOX_TYPES = ['repair', 'ammo', 'turbo', 'mine', 'repair', 'ammo', 'turbo'];
const PICKUP_COLORS = { repair: '#27ae60', ammo: '#8a7a2a', turbo: '#1f78d1', mine: '#c0392b' };
const PICKUP_ART = { coin: 'items/moneda', repair: 'items/reparacion', ammo: 'items/balas', turbo: 'items/nitro', mine: 'items/mina_item' };
const now = () => performance.now() / 1000;
const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

const pick = (a) => a[Math.floor(Math.random() * a.length)];

// La "foto" de Fossaroli para los comentarios en vivo (se arma una sola vez).
let FACE = null;
function faceImg() {
  if (!FACE && typeof Image !== 'undefined') {
    FACE = new Image();
    FACE.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(FOSSAROLI_FACE);
  }
  return FACE;
}

// Lo que dice Juan Fossaroli desde boxes. {p} = tu nombre, {t} = la pista, {x} = otro piloto.
const TALK = {
  intro: [
    '¡Saludos desde {t}! Les habla Juan Fossaroli, todo listo para la largada.',
    'Muy buenas, acá desde los boxes de {t}. Se viene una carrera bárbara.',
    '¡Qué tal! Saludos desde {t}, con las tribunas llenas y los motores rugiendo.',
  ],
  introRain: [
    '¡Saludos desde {t}! Llueve a baldazos y la pista es un jabón. ¡A frenar antes, {p}!',
    'Muy buenas desde {t}, con paraguas. Hoy gana el que no se despista.',
    'Se largó nomás en {t}. Piso mojado, charcos por todos lados... ¡agarrate, {p}!',
  ],
  duel: ['¡Final de copa en {t}! {x} larga primero, y mira más el espejo que la pista: te está esperando. ¡Ojo, {p}!', 'Seis autos, una copa y {x} mirando feo a todos. ¡Cuidado, {p}, que este no perdona!'],
  record: ['¡Vuelta récord de {p}! ¡Nadie dio una vuelta más rápida en {t}!', '¡Paren los relojes! {p} acaba de romper el récord de {t}.'],
  pass: ['¡Increíble maniobra de {p}!', '¡Qué sobrepaso, señores! {p} no perdona.', '¡Lo pasó por afuera! Impresionante lo de {p}.', '¡Le tiró el auto encima y pasó! {p} con todo.'],
  lead: ['¡{p} se pone adelante acá en {t}!', '¡Puntero {p}! Ahora hay que aguantar.'],
  lost: ['¡Se lo pasaron como poste a {p}!', 'Ojo que lo vienen apurando a {p}...', '{p} perdió una posición, tiene que reaccionar.'],
  kill: ['¡Lo hizo pelota a {x}! ¡Qué barbaridad!', '¡Chatarra! {x} quedó afuera por culpa de {p}.', '¡Uh, lo que le hizo a {x}! Eso no se arregla con cinta.'],
  mine: ['¡Pisó una mina {p}! Eso le va a doler en el taller.', '¡Boom! {p} se comió una mina de lleno.'],
  wall: ['¡Uff, contra el muro! Eso se sintió desde acá.', '¡Qué palo se dio {p}! Hay que ver cómo quedó la trompa.'],
  smoke: ['El auto de {p} viene echando humo... ¿llegará?', 'Atención: el auto de {p} está muy golpeado.'],
  lastLap: ['¡Última vuelta acá en {t}!', '¡Se viene la última vuelta en {t}! Esto se define ahora.'],
  win: ['¡Ganó {p}! ¡Impresionante carrera en {t}!', '¡Bandera a cuadros para {p}! ¡Qué manera de manejar!'],
  ko: ['¡Triunfo por KO de {p}! No quedó nadie en pie en {t}.'],
  finish: ['{p} cruza la meta en el puesto {x}.'],
  wrecked: ['¡Se terminó la carrera para {p}! Qué lástima.', '¡Fuera de carrera {p}! El auto quedó hecho pelota.'],
  flavor: [
    'Parece que se viene la lluvia aquí en {t}.',
    'Hace un calor bárbaro hoy en {t}, los motores sufren.',
    'Se levantó viento en {t}, miren cómo flamean las banderas.',
    'Las tribunas de {t} están repletas, qué ambiente.',
    'Saludos a toda la gente que nos sigue desde casa.',
    'Me cuentan en boxes que el asfalto de {t} está tremendo.',
  ],
  flavorRain: [
    'Sigue lloviendo en {t}: con este piso, el que acelera de más doblando se va de cola.',
    'Ojo con los charcos, {p}, que ahí el auto flota.',
    'Con la pista así, las ruedas buenas valen oro.',
    'Me empapé hasta los huesos acá en {t}, pero esto no me lo pierdo.',
    'No se ve nada con el agua que levantan los de adelante.',
  ],
  flavorNight: ['Qué espectáculo {t} de noche, con los faros cortando la oscuridad.', 'De noche en {t} no se ve nada: hay que manejar de memoria.'],
  flavorTop: ['Yo sé cosas que no puedo decir... pero {p} va a llegar lejos.', 'Ojo con {p}, que viene manejando como los grandes.'],
};

const KILL_LINES = [
  (k, v) => `${k} hizo bolsa a ${v}`,
  (k, v) => `${k} le rompió el auto a ${v}`,
  (k, v) => `${k} mandó a ${v} al desarmadero`,
  (k, v) => `${k} dejó a ${v} hecho chatarra`,
];

export class Race {
  constructor(o) {
    this.o = o;
    this.mode = o.mode;
    this.net = o.net || null;
    this.localId = o.localId;
    this.def = TRACKS_BY_ID[o.trackId];
    this.level = o.level || this.def.level;
    this.lv = LEVELS[this.level];
    this.laps = o.laps || this.def.laps;
    this.coinValue = o.coinValue ?? this.lv.coin;
    this.wallDamage = o.wallDamage ?? this.lv.wallDamage;
    this.night = !!o.night;
    Object.assign(this, floorOf(this.def, !!o.rain && canRain(o.trackId)));
    this.silent = this.mode === 'attract';

    this.track = buildTrack(this.def);
    this.theme = THEMES[this.def.theme];
    this.dust = parseHex(this.theme.shoulder);
    const r = renderTrack(this.track, this.theme, hashString(this.def.id));
    this.bg = r.canvas;
    this.bgCtx = r.ctx;
    this.lamps = r.lamps;
    this.flags = r.flags;
    this.minimap = renderMinimap(this.track, this.theme, r.spots);

    this.canvas = o.canvas;
    this.ctx = o.canvas.getContext('2d');
    this.cars = [];
    this.carById = new Map();
    o.entrants.forEach((e, slot) => this.addCar(e, slot));
    this.player = this.carById.get(this.localId) || null;
    this.boss = this.cars.find((c) => c.isBoss) || null;
    this.order = this.cars.slice();

    this.bullets = [];
    this.mines = [];
    this.floaters = [];
    this.feed = [];
    this.msgs = [];
    this.particles = new Particles();
    this.pickups = this.createPickups();
    this.pickupById = new Map(this.pickups.map((p) => [p.id, p]));
    this.puddles = this.wet ? this.createPuddles() : [];
    if (this.wet) wetRoad(this.bgCtx, this.track, this.puddles, this.seed);
    this.sky = { drops: [], flash: 0, boltT: 8 + Math.random() * 14, thunderT: 0, x: 0, y: 0 };

    this.phase = 'ready'; // ready → countdown → racing → over
    this.countdown = 0;
    this.raceTime = 0;
    this.time = 0;
    this.playerDoneAt = null;
    this.sendT = 0;
    this.rubberT = 0;
    this.mineSeq = 0;
    this.acc = 0;
    this.camTarget = this.player || this.cars[0];
    this.cam = { x: this.camTarget.x, y: this.camTarget.y, zoom: 0.9, shake: 0 };
    this.attractT = 0;
    this.talk = null;       // comentario de Fossaroli que se está mostrando
    this.talkGap = 0;       // pausa mínima entre comentarios
    this.flavorT = 16;      // si no pasa nada, cada tanto comenta del ambiente
    this.lastPlace = null;
    this.saidSmoke = false;
    this.talkNext = null;   // lo importante que quedó esperando a que termine el que habla
    this.bossMood = { ahead: null, flipT: 0, t: 10, intro: false, wasAhead: null, dealt: 0, taken: 0, last: '' };
    this.running = false;
    this.paused = false;
    this.rec = null; // registro de manejo (recorder.js), si lo pidieron
    this.frame = this.frame.bind(this);
  }

  addCar(e, slot) {
    const def = CARS_BY_ID[e.carId] || CARS_BY_ID.r12;
    const upgrades = e.upgrades || {};
    const stats = computeStats(def, upgrades);
    const g = gridPos(this.track, slot);
    const local = e.controller !== 'remote';
    const car = {
      id: e.id, name: e.name, def, color: e.color, upgrades, stats,
      sprite: getCarSprite(def, e.color, upgrades),
      controller: e.controller, isLocal: local, isPlayer: e.id === this.localId, isBot: !!e.isBot, isBoss: !!def.boss,
      x: g.x, y: g.y, a: g.a, vx: 0, vy: 0, spin: 0, av: 0,
      // forma de choque: cápsula (segmento a lo largo del auto con radio = medio ancho)
      cr: def.shape.wid / 2, hl: Math.max(0, def.shape.len / 2 - def.shape.wid / 2 + 1),
      radius: def.shape.len / 2 + 1,
      inertia: (stats.mass * (def.shape.len ** 2 + def.shape.wid ** 2)) / 12,
      hp: clamp(e.hp ?? stats.maxHp, 1, stats.maxHp), maxHp: stats.maxHp,
      ammo: stats.ammo, mines: stats.mines, turbo: stats.turboMax,
      idx: g.i, s: g.s, dist: g.s - this.track.length, lap: 1, lat: g.lat,
      finished: false, finishTime: 0, wrecked: false, wreckedAt: 0, gone: false, place: slot + 1,
      fireCd: 0, mineCd: 0, firing: false, turboOn: false, flame: 0, lit: false, offroad: false, braking: false,
      in: { throttle: 0, brake: 0, steer: 0, fire: false, mine: false, turbo: false },
      ai: e.controller === 'ai' ? this.pilot(e.ai || this.lv.ai, def.id, upgrades) : null,
      // los poderes de los jefes (boss.js): coraza (segundos que le quedan), embestida avisada y en marcha
      powers: Object.fromEntries((def.powers || []).map((k) => [k, true])), shield: 0, charge: 0, rush: 0, warnT: 0, fan: null, lock: 0, lockOn: null, clank: 0,
      lastHitBy: null, lastHitAt: -99, kills: 0, coins: 0, flash: 0, fxT: 0, wrongT: 0,
      net: null, skid: null, gunSide: 1,
    };
    if (car.isBoss) bossPowers(car);
    this.cars.push(car);
    this.carById.set(car.id, car);
  }

  // Un piloto de la compu. Para ir a tal parte del límite necesita saber a cuánto se puede pasar por cada punto
  // de la pista con ese auto (en la demo del menú no hace falta tanto).
  pilot(ai, carId, upgrades) {
    return createAI({ ...ai, ref: ai.ref || (this.mode === 'attract' ? null : limit(this.def.id, carId, upgrades, this.wet).v) });
  }

  // Vuelve a armar los sprites (cuando terminan de cargar las imágenes de los autos).
  refreshSprites() {
    for (const c of this.cars) c.sprite = getCarSprite(c.def, c.color, c.upgrades);
  }

  // Monedas (en filas de 5) y cajas: cambian de lugar en cada carrera y también cada vez que reaparecen.
  // Todo sale de la semilla de la carrera, así en el multijugador (la manda el servidor) todos ven lo mismo.
  createPickups() {
    const tr = this.track;
    this.seed = this.o.seed ?? Math.floor(Math.random() * 2 ** 31);
    const rng = mulberry32(this.seed);
    const list = [];
    let n = 0;
    const put = (type, extra) => {
      const p = { id: type[0] + n++, type, x: 0, y: 0, taken: false, respawnAt: 0, pending: false, pendingAt: 0, phase: rng() * TAU, gen: 0, ...extra };
      this.placePickup(p, list);
      list.push(p);
    };
    const lines = Math.max(4, Math.round(tr.length / 1300));
    for (let k = 0; k < lines; k++) for (let j = 0; j < 5; j++) put('coin', { slot: k, slots: lines, j });
    // siempre hay de todo; lo que cambia es el orden y el lugar
    const cnt = Math.max(5, Math.round(tr.length / 1300));
    const types = shuffle(Array.from({ length: cnt }, (_, k) => BOX_TYPES[k % BOX_TYPES.length]), rng);
    types.forEach((t, k) => put(t, { slot: k, slots: cnt }));
    return list;
  }

  // Cada fila o caja cae en cualquier punto de su tramo de pista: al azar, pero repartidas.
  placePickup(p, others) {
    const tr = this.track, coin = p.type === 'coin';
    const rng = mulberry32(hashString(`${this.seed}:${coin ? `fila${p.slot}` : p.id}:${p.gen}`));
    if (coin) {
      const s0 = tr.length * (0.05 + (0.88 * (p.slot + rng() * 0.85)) / p.slots);
      const lat0 = (rng() * 2 - 1) * tr.halfW * 0.62, drift = (rng() * 2 - 1) * 14;
      const wave = rng() < 0.35 ? 20 : 0; // algunas filas van en zigzag
      const lat = lat0 + drift * p.j + (p.j % 2 ? wave : -wave);
      Object.assign(p, tr.posAt(s0 + p.j * 34, clamp(lat, -tr.halfW * 0.78, tr.halfW * 0.78)));
      return;
    }
    // cuando una caja reaparece puede ser otra cosa
    if (p.gen > 0) p.type = BOX_TYPES[Math.floor(rng() * BOX_TYPES.length)];
    for (let k = 0; k < 6; k++) {
      Object.assign(p, tr.posAt(tr.length * (0.07 + (0.88 * (p.slot + rng() * 0.95)) / p.slots), (rng() * 2 - 1) * tr.halfW * 0.7));
      if (!others.some((o) => o !== p && Math.abs(o.x - p.x) < 45 && Math.abs(o.y - p.y) < 45)) break;
    }
  }

  // Los charcos: en cada carrera mojada caen en lugares distintos (iguales para todos en el multijugador).
  createPuddles() {
    const tr = this.track, rng = mulberry32(hashString(`${this.seed}:charcos`)), out = [];
    const n = Math.max(6, Math.round(tr.length / 620));
    for (let k = 0; k < n; k++) {
      const s = tr.length * (0.04 + (0.92 * (k + rng() * 0.8)) / n);
      const lat = (rng() * 2 - 1) * tr.halfW * 0.72, r = 26 + rng() * 26;
      const g = tr.posAt(s, lat);
      out.push({ x: g.x, y: g.y, a: g.a, i: g.i, lat, rx: r * (1.2 + rng() * 0.8), ry: r * 0.62, shape: rng() });
    }
    return out;
  }

  // ¿Está pisando un charco?
  inPuddle(car) {
    for (const p of this.puddles) {
      const dx = car.x - p.x, dy = car.y - p.y;
      if (Math.abs(dx) > p.rx || Math.abs(dy) > p.rx) continue;
      const u = (dx * Math.cos(p.a) + dy * Math.sin(p.a)) / p.rx, v = (-dx * Math.sin(p.a) + dy * Math.cos(p.a)) / p.ry;
      if (u * u + v * v < 1) return true;
    }
    return false;
  }

  respawnPickup(p, gen = p.gen + 1) {
    p.gen = gen;
    this.placePickup(p, this.pickups);
    p.taken = false;
    p.pending = false;
  }

  // ---------------- ciclo ----------------

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    input.active = !!this.player;
    if (!this.silent && this.player) audio.engineStart(this.player.def.id, this.wet);
    requestAnimationFrame(this.frame);
  }

  destroy() {
    this.running = false;
    input.active = false;
    if (!this.silent) audio.engineStop();
  }

  beginCountdown() {
    if (this.phase !== 'ready') return;
    this.phase = 'countdown';
    this.countdown = 3;
    this.lastBeep = 4;
    if (this.mode === 'attract') return;
    if (this.boss) this.msg((this.o.duel ? '¡FINAL DE COPA!' : this.o.final ? '¡GRAN FINAL!' : '¡CUIDADO CON EL JEFE!') + (this.wet ? ' PISTA MOJADA' : ''), '#ff5a4f', 2.4, this.wet ? 34 : 40);
    else if (this.wet) this.msg(this.night ? 'DE NOCHE Y CON LLUVIA' : '¡PISTA MOJADA!', '#9fd3ff', 2.4, 38);
    else if (this.night) this.msg('CARRERA NOCTURNA', '#9fd3ff', 2.4, 36);
    else if (this.surfaceGrip < 1) this.msg('¡PISO CONGELADO!', '#bfe9ff', 2.4, 36);
    if (this.o.duel && this.boss) this.comment('duel', this.boss.name);
    else this.comment(this.wet ? 'introRain' : 'intro');
  }

  // Fin de carrera decidido por el servidor (multijugador).
  serverEnd() {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.msg('CARRERA TERMINADA', '#ffffff', 4, 44);
  }

  frame(t) {
    if (!this.running) return;
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    if (!this.paused) {
      this.acc += dt;
      let steps = 0;
      while (this.acc >= DT && steps < 6) { this.step(DT); this.acc -= DT; steps++; }
      if (steps === 6) this.acc = 0;
    }
    this.render(dt);
    requestAnimationFrame(this.frame);
  }

  step(dt) {
    this.time += dt;
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const c = Math.ceil(this.countdown);
      if (c < this.lastBeep && c > 0) { this.lastBeep = c; if (!this.silent) audio.beep(false); }
      if (this.countdown <= 0) {
        this.phase = 'racing';
        this.raceTime = 0;
        if (!this.silent) audio.beep(true);
        this.msg('¡DALE!', '#ffd23f', 1.1, 72);
      }
    } else if (this.phase === 'racing') {
      this.raceTime += dt;
    }
    const moving = this.phase === 'racing' || this.phase === 'over';

    for (const car of this.cars) {
      if (!car.isLocal) { this.updateRemote(car, dt); continue; }
      const inp = car.in;
      if (car.wrecked || this.phase !== 'racing') {
        inp.throttle = 0; inp.steer = 0; inp.fire = false; inp.mine = false; inp.turbo = false; inp.brake = 0;
        if (car.isPlayer && !moving) car.rev = input.read().throttle;
      } else if (car.controller === 'human' && !car.finished) {
        Object.assign(inp, input.read());
      } else {
        updateAI(car, this, dt);
      }
      if (!moving) continue;
      this.physics(car, dt);
      this.collideWall(car);
    }

    if (moving) {
      const cs = this.cars;
      for (let i = 0; i < cs.length; i++) {
        for (let j = i + 1; j < cs.length; j++) {
          const a = cs[i], b = cs[j];
          // los autos destruidos quedan en la pista como chatarra: se los puede chocar y empujar
          if ((a.wrecked && b.wrecked) || a.gone || b.gone || (!a.isLocal && !b.isLocal)) continue;
          this.collideCars(a, b, dt);
        }
      }
    }
    for (const car of this.cars) if (car.isLocal) this.updateProgress(car);
    if (this.phase === 'racing') for (const car of this.cars) {
      if (car.isLocal) this.weapons(car, dt);
      if (car.flame > 0 && car.powers.nitro) this.scorch(car, dt);
    }
    this.updateBullets(dt);
    this.updateMines(dt);
    this.updatePickups();
    this.effects(dt);
    this.particles.update(dt);
    this.updatePlaces();
    if (this.mode === 'sp' && this.phase === 'racing') this.checkKO();
    this.commentary(dt);
    this.updateMessages(dt);
    if (this.wet) this.weather(dt);

    if (this.mode === 'mp' && this.phase !== 'ready') {
      this.sendT -= dt;
      if (this.sendT <= 0) { this.sendT = 0.05; this.sendState(); }
    }
    if (this.phase === 'racing') this.rec?.step(dt);
    if (this.mode === 'sp') { this.rubberBand(dt); this.checkEndSP(); }
    else if (this.mode === 'mp' && this.boss?.isLocal) this.rubberBand(dt); // el jefe también espera y busca pelea
    if (this.mode === 'attract') this.attractStep(dt);
    if (this.player && !this.silent) {
      const p = this.player;
      const sp = Math.hypot(p.vx, p.vy);
      audio.engineSet(clamp(sp / p.stats.maxSpeed, 0, 1.4), moving ? p.in.throttle : p.rev || 0, p.turboOn, dt);
      audio.skid(moving ? p.screech || 0 : 0);
    }
  }

  // ---------------- física ----------------

  physics(car, dt) {
    const inp = car.in, was = car.aqua;
    car.weak = car.hp < car.maxHp * 0.3;
    car.turboOn = !!inp.turbo && car.turbo > 0 && inp.throttle > 0 && !car.wrecked;
    if (car.turboOn) car.turbo = Math.max(0, car.turbo - dt);
    car.flame = car.turboOn ? 0.2 : Math.max(0, (car.flame || 0) - dt); // para que no parpadee: la compu regula el pedal en cada cuadro
    // en el agua: de abajo las ruedas giran en falso, y arriba de un charco el auto flota
    car.aqua = this.wet && this.inPuddle(car) && Math.hypot(car.vx, car.vy) > PUDDLE.minSpeed;
    if (car.aqua && !was && !car.wrecked) this.splash(car);
    drive(car, car.stats, inp, this, dt);
    if (car.rush > 0) car.rush = Math.max(0, car.rush - dt);
    car.braking = inp.brake > 0 && car.vf > 20;
    // cuánto chillan las cubiertas (para el sonido): derrapando o frenando fuerte, sobre el asfalto
    car.screech = car.offroad || car.wrecked ? 0
      : Math.max(clamp((car.slip - 0.16) * 3, 0, 1) * clamp((Math.abs(car.vf) - 90) / 150, 0, 1), inp.brake && car.vf > 160 ? 0.55 : 0)
        * (this.wet ? 0.3 : 1); // mojadas casi no chillan
  }

  // Extremos de la cápsula de choque del auto: [cola x, cola y, trompa x, trompa y].
  ends(car) {
    const ca = Math.cos(car.a) * car.hl, sa = Math.sin(car.a) * car.hl;
    return [car.x - ca, car.y - sa, car.x + ca, car.y + sa];
  }

  // Giro por un impulso (jx, jy) aplicado en el punto (px, py).
  kick(car, px, py, jx, jy, k) {
    const rx = px - car.x, ry = py - car.y;
    car.av = clamp(car.av + ((rx * jy - ry * jx) / car.inertia) * k, -4, 4);
  }

  collideWall(car) {
    const tr = this.track;
    car.idx = tr.nearest(car.x, car.y, car.idx);
    const i0 = car.idx;
    car.lat = (car.x - tr.xs[i0]) * tr.nx[i0] + (car.y - tr.ys[i0]) * tr.ny[i0];
    car.offroad = Math.abs(car.lat) > tr.halfW + 4;
    // se revisan la trompa y la cola: así la punta del auto también pega contra el muro
    const lim = tr.wallDist - car.cr;
    const ca = Math.cos(car.a), sa = Math.sin(car.a);
    let hit = null;
    for (const e of [1, -1]) {
      const px = car.x + ca * car.hl * e, py = car.y + sa * car.hl * e;
      const i = tr.nearest(px, py, i0, 12);
      const lat = (px - tr.xs[i]) * tr.nx[i] + (py - tr.ys[i]) * tr.ny[i];
      const pen = Math.abs(lat) - lim;
      if (pen > 0 && (!hit || pen > hit.pen)) hit = { pen, i, sg: Math.sign(lat), px, py };
    }
    if (!hit) return;
    const nX = tr.nx[hit.i] * hit.sg, nY = tr.ny[hit.i] * hit.sg;
    car.x -= nX * hit.pen;
    car.y -= nY * hit.pen;
    const vn = car.vx * nX + car.vy * nY;
    if (vn <= 0) return;
    car.vx -= nX * vn * 1.35;
    car.vy -= nY * vn * 1.35;
    const tX = -nY, tY = nX, vt = car.vx * tX + car.vy * tY;
    car.vx -= tX * vt * 0.05;
    car.vy -= tY * vt * 0.05;
    const cx = hit.px + nX * car.cr, cy = hit.py + nY * car.cr;
    const m = car.stats.mass;
    this.kick(car, cx, cy, -nX * vn * 1.35 * m, -nY * vn * 1.35 * m, 0.2);
    if (vn > 60) {
      this.particles.sparks(cx, cy, -nX, -nY, Math.min(14, 3 + vn / 40));
      if (vn > 80) this.damage(car, (vn - 80) * 0.055 * this.wallDamage, null, 'muro');
      if (vn > 250 && car === this.player) this.comment('wall');
      this.sfx('crash', cx, cy, vn / 400);
      if (car === this.camTarget) this.cam.shake = Math.max(this.cam.shake, vn / 90);
    }
  }

  // Choque entre autos con forma de cápsula (como rectángulos redondeados): se separan,
  // rebotan, se frenan por rozamiento y giran si el golpe es descentrado. Siempre saca vida:
  // más cuanto más rápido se cierran y más al que recibe. Con pinchos en la trompa, mucho más.
  // Contra un auto destruido es como pegarle a un objeto pesado: se golpea sólo el sano.
  collideCars(a, b, dt) {
    const wa = a.wrecked, wb = b.wrecked;
    const reach = a.hl + a.cr + b.hl + b.cr;
    if (Math.abs(b.x - a.x) > reach || Math.abs(b.y - a.y) > reach) return;
    const ea = this.ends(a), eb = this.ends(b);
    const [c1x, c1y, c2x, c2y, sA, sB] = closestSegSeg(ea[0], ea[1], ea[2], ea[3], eb[0], eb[1], eb[2], eb[3]);
    const rr = a.cr + b.cr;
    let dx = c2x - c1x, dy = c2y - c1y;
    let d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) return;
    if (d2 < 1e-6) { dx = b.x - a.x; dy = b.y - a.y; d2 = dx * dx + dy * dy || 1; }
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = rr - Math.min(d, rr);
    const ma = a.stats.mass * (wa ? WRECK_MASS : 1), mb = b.stats.mass * (wb ? WRECK_MASS : 1);
    if (a.isLocal && b.isLocal) {
      a.x -= (nx * pen * mb) / (ma + mb); a.y -= (ny * pen * mb) / (ma + mb);
      b.x += (nx * pen * ma) / (ma + mb); b.y += (ny * pen * ma) / (ma + mb);
    } else if (a.isLocal) {
      a.x -= nx * pen; a.y -= ny * pen;
    } else {
      b.x += nx * pen; b.y += ny * pen;
    }
    const px = c1x + nx * a.cr, py = c1y + ny * a.cr; // punto de contacto
    // pega "de trompa" el que tiene el contacto en la punta y va hacia el otro
    const frontA = !wa && sA > 0.8 && Math.cos(a.a) * nx + Math.sin(a.a) * ny > 0.35;
    const frontB = !wb && sB > 0.8 && -(Math.cos(b.a) * nx + Math.sin(b.a) * ny) > 0.35;
    // los pinchos raspan mientras hay contacto, aunque no sea un golpe fuerte
    if (frontA && a.stats.scrapeDps && b.isLocal) this.damage(b, a.stats.scrapeDps * dt, a.id, 'choque');
    if (frontB && b.stats.scrapeDps && a.isLocal) this.damage(a, b.stats.scrapeDps * dt, b.id, 'choque');

    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (vn >= 0) return;
    const inv = 1 / ma + 1 / mb;
    const j = (-(1 + 0.35) * vn) / inv;
    // rozamiento: los autos que se rozan de costado se arrastran entre sí
    const tx = -ny, ty = nx;
    const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
    const jt = clamp(-vt / inv, -0.3 * j, 0.3 * j);
    const jx = nx * j + tx * jt, jy = ny * j + ty * jt; // impulso sobre b (sobre a, al revés)
    if (a.isLocal) { a.vx -= jx / ma; a.vy -= jy / ma; this.kick(a, px, py, -jx, -jy, 0.25); }
    if (b.isLocal) { b.vx += jx / mb; b.vy += jy / mb; this.kick(b, px, py, jx, jy, 0.25); }
    const closing = -vn;
    if (closing <= 60) return;
    const pushA = Math.max(0, a.vx * nx + a.vy * ny), pushB = Math.max(0, -(b.vx * nx + b.vy * ny));
    const total = pushA + pushB || 1;
    const base = Math.min(30, (closing - 60) * 0.055);
    if (wa || wb) {
      // la chatarra no suma bajas: si te rompés contra ella, te rompiste solo
      if (wb && a.isLocal) this.damage(a, base * (frontA ? a.stats.ramSelf : 1), null, 'choque');
      if (wa && b.isLocal) this.damage(b, base * (frontB ? b.stats.ramSelf : 1), null, 'choque');
    } else {
      const tough = (c, front) => (front || c.powers.embestida ? c.stats.ramSelf : 1);
      const toB = base * (0.6 + (0.8 * pushA) / total) * Math.sqrt(ma / mb) * (frontA ? a.stats.ramMult : 1) * tough(b, frontB);
      const toA = base * (0.6 + (0.8 * pushB) / total) * Math.sqrt(mb / ma) * (frontB ? b.stats.ramMult : 1) * tough(a, frontA);
      if (a.isLocal) this.damage(a, b.rush > 0 ? toA * RUSH_HIT : a.rush > 0 ? 0 : toA, b.id, 'choque');
      if (b.isLocal) this.damage(b, a.rush > 0 ? toB * RUSH_HIT : b.rush > 0 ? 0 : toB, a.id, 'choque');
      if (a.rush > 0) this.rushHit(a, b);
      if (b.rush > 0) this.rushHit(b, a);
    }
    if (closing > 80) {
      const spiky = (frontA && a.stats.scrapeDps) || (frontB && b.stats.scrapeDps);
      this.particles.sparks(px, py, -ny, nx, spiky ? 16 : 8);
      this.particles.sparks(px, py, ny, -nx, spiky ? 16 : 8);
      this.sfx('crash', px, py, closing / 350);
      if (spiky) this.sfx('hit', px, py, 1);
      if (a === this.camTarget || b === this.camTarget) this.cam.shake = Math.max(this.cam.shake, closing / 70);
    }
  }

  // Lo agarró la embestida: sale girando (y el jefe ya no viene más disparado).
  rushHit(car, o) {
    car.rush = 0;
    if (!o.isLocal || o.wrecked || o.finished) return;
    o.spin = (Math.random() < 0.5 ? -1 : 1) * (3.5 + Math.random() * 2);
    if (o === this.player) this.bossSay('ram', 1.6);
  }

  updateProgress(car) {
    const tr = this.track, i = car.idx;
    const along = (car.x - tr.xs[i]) * tr.tx[i] + (car.y - tr.ys[i]) * tr.ty[i];
    const s = mod(i * tr.step + along, tr.length);
    let ds = s - car.s;
    if (ds > tr.length / 2) ds -= tr.length;
    else if (ds < -tr.length / 2) ds += tr.length;
    car.dist += ds;
    car.s = s;
    if (this.phase !== 'racing') return;
    const lap = Math.max(1, Math.floor(car.dist / tr.length) + 1);
    if (lap > car.lap) {
      // tiempo de cada vuelta (para el historial)
      const lapTime = this.raceTime - (car.lapStart || 0);
      car.lapTimes = car.lapTimes || [];
      car.lapTimes.push(lapTime);
      car.lapStart = this.raceTime;
      car.lap = lap;
      // si la pista ya tenía récord y lo bajaste, se festeja (cuentan también las vueltas de los demás)
      const record = this.o.lapRecord != null && lap > 1 && lapTime < this.o.lapRecord;
      if (record) this.o.lapRecord = lapTime;
      car.lapRecord = record;
      if (car.isPlayer && !car.finished && lap > 1) {
        if (lap === this.laps) this.msg('¡ÚLTIMA VUELTA!', '#ff6b3d', 1.8, 44);
        else if (lap < this.laps) this.msg(record ? `¡VUELTA RÉCORD! ${fmtTime(lapTime)}` : `VUELTA ${lap}`, record ? '#ffd23f' : '#ffffff', record ? 2 : 1.2, 40);
        if (record) this.comment('record');
        else if (lap === this.laps) this.comment('lastLap');
      }
    }
    if (!car.finished && !car.wrecked && car.dist >= this.laps * tr.length) this.finishCar(car);
    if (car.isPlayer) {
      const dot = Math.cos(car.a) * tr.tx[i] + Math.sin(car.a) * tr.ty[i];
      const sp = car.vx * tr.tx[i] + car.vy * tr.ty[i];
      car.wrongT = dot < -0.3 && sp < -40 && !car.finished ? car.wrongT + DT : 0;
    }
  }

  finishCar(car, ko = false) {
    car.finished = true;
    car.ko = ko;
    car.finishTime = this.raceTime;
    this.updatePlaces();
    if (car.controller === 'human') car.ai = createAI(AUTOPILOT);
    if (car.isPlayer) {
      this.playerDoneAt = this.raceTime;
      if (ko) this.msg('¡TRIUNFO POR KO!', '#ffd23f', 3, 58);
      else this.msg(car.place === 1 ? '¡GANASTE!' : `¡LLEGASTE ${car.place}°!`, car.place <= 3 ? '#ffd23f' : '#ffffff', 3, 54);
      this.comment(ko ? 'ko' : car.place === 1 ? 'win' : 'finish', `${car.place}°`);
      if (!this.silent) audio.powerup();
    } else if (ko) {
      this.msg(`${car.name.toUpperCase()} GANA POR KO`, '#ff8a5c', 2.6, 40);
    }
    if (car === this.boss && !this.player?.finished && !this.player?.wrecked) this.bossSay('win', 2.5);
    if (this.mode === 'mp' && !ko) {
      this.net.send('finished', { car: car.id, time: Math.round(this.raceTime * 1000) / 1000, hp: Math.round(car.hp), coins: car.coins, lap: this.bestLap(car) });
    }
  }

  // La mejor vuelta de un auto (null si no completó ninguna).
  bestLap(car) {
    return car.lapTimes?.length ? Math.round(Math.min(...car.lapTimes) * 100) / 100 : null;
  }

  // ---------------- Fossaroli comenta (y el jefe contesta) ----------------

  // Prioridad: un comentario importante pisa a uno menor; los menores esperan su turno.
  static TALK_PRIO = { intro: 2, introRain: 2, duel: 2, pass: 1, lead: 1.5, lost: 0.6, kill: 2, mine: 1.2, wall: 0.8, smoke: 1, lastLap: 1.5, record: 1.8, win: 3, ko: 3, finish: 3, wrecked: 3, flavor: 0.3, flavorRain: 0.3, flavorNight: 0.3, flavorTop: 0.4 };

  comment(kind, x = '') {
    const p = this.player;
    if (this.mode === 'attract' || !p || !TALK[kind]) return;
    const text = pick(TALK[kind]).replace(/\{p\}/g, p.name).replace(/\{t\}/g, this.def.name).replace(/\{x\}/g, x);
    this.say(text, Race.TALK_PRIO[kind] ?? 1);
  }

  // who: null = Fossaroli; si no, { name, face, mood } del jefe. Comparten el cartel: habla uno por vez.
  say(text, prio = 1, who = null) {
    const cur = this.talk;
    const busy = cur && cur.t < cur.dur;
    // para cortar al que está hablando tiene que ser bastante más importante
    if (busy && prio <= cur.prio + (cur.t < 2 ? 0.4 : 0)) {
      if (prio >= 1.5 && prio >= (this.talkNext?.prio ?? 0)) this.talkNext = { text, prio, who, at: this.time };
      return false;
    }
    if (!busy && this.talkGap > 0 && prio < 1.5) return false;
    const dur = who ? 4.2 : 4.8;
    this.talk = { text, prio, who, t: 0, dur };
    this.talkGap = dur + 1.7;
    this.flavorT = 18 + Math.random() * 12;
    return true;
  }

  // ---------------- el jefe habla ----------------

  bossSay(kind, prio = 1) {
    const b = this.boss, p = this.player, m = this.bossMood;
    if (!b || !p || b === p || this.mode === 'attract') return false;
    const lines = BOSS_TALK[b.def.id]?.[kind];
    if (!lines) return false;
    const text = pick(lines.length > 1 ? lines.filter((l) => l !== m.last) : lines);
    if (!this.say(text.replace(/\{p\}/g, p.name), prio, { name: b.name, face: b.def.face, mood: BOSS_MOOD[kind] })) return false;
    m.last = text;
    return true;
  }

  // Reacciona a quién va adelante: festeja cuando te pasa, se calienta cuando lo pasás.
  bossCommentary(dt) {
    const b = this.boss, p = this.player, m = this.bossMood;
    if (!b || b === p || b.wrecked || b.gone || b.finished) return;
    if (!m.intro && this.raceTime > 1.5) { m.intro = true; this.bossSay('intro', 1.9); }
    const gap = b.dist - p.dist, ahead = gap > 0;
    if (m.ahead === null) {
      if (this.raceTime > 5) m.ahead = ahead;
      return;
    }
    // que se sostenga un momento: si van a la par no se la pasa gritando
    m.flipT = ahead !== m.ahead && Math.abs(gap) > 35 ? m.flipT + dt : 0;
    if (m.flipT > 0.5) {
      m.ahead = ahead;
      m.flipT = 0;
      m.t = 9 + Math.random() * 5;
      this.bossSay(ahead ? 'pass' : 'passed', 1.6);
    }
    m.t -= dt;
    if (m.t <= 0) {
      m.t = this.bossSay(ahead ? 'ahead' : 'behind', 0.9) ? 10 + Math.random() * 7 : 2;
    }
  }

  // Reacciona a los golpes: los que te da y los que recibe de vos.
  bossReact(car, amount, by, kind) {
    const b = this.boss, p = this.player, m = this.bossMood;
    if (!b || b === p || car.hp <= 0) return;
    if (car === p && by === b.id) {
      if (kind === 'mina') { this.bossSay('mine', 1.7); return; }
      if (kind === 'choque' && amount > 2.5) { this.bossSay('ram', 1.1); return; }
      if (kind !== 'bala') return;
      m.dealt += amount;
      if (m.dealt > p.maxHp * 0.1 && this.bossSay('hit', 1.1)) m.dealt = 0;
    } else if (car === b && by === p.id) {
      m.taken += amount;
      if (m.taken > b.maxHp * 0.1 && this.bossSay('hurt', 1.1)) m.taken = 0;
    }
  }

  commentary(dt) {
    if (this.talk) this.talk.t += dt;
    this.talkGap -= dt;
    const nx = this.talkNext;
    if (nx && (!this.talk || this.talk.t >= this.talk.dur)) {
      this.talkNext = null;
      if (this.time - nx.at < 5) this.say(nx.text, nx.prio, nx.who);
    }
    const p = this.player;
    if (!p || this.mode === 'attract' || this.phase !== 'racing' || p.wrecked || p.finished) return;
    this.bossCommentary(dt);
    // si el puesto que cambió es con el jefe, lo dice él
    const bossAhead = this.boss && this.boss !== p ? this.boss.place < p.place : null;
    const withBoss = bossAhead !== this.bossMood.wasAhead;
    this.bossMood.wasAhead = bossAhead;
    if (this.lastPlace != null && this.raceTime > 5 && !withBoss) {
      if (p.place < this.lastPlace) this.comment(p.place === 1 ? 'lead' : 'pass');
      else if (p.place > this.lastPlace) this.comment('lost');
    }
    this.lastPlace = p.place;
    if (!this.saidSmoke && p.hp < p.maxHp * 0.3) { this.saidSmoke = true; this.comment('smoke'); }
    this.flavorT -= dt;
    if (this.flavorT <= 0) {
      this.flavorT = 20 + Math.random() * 12;
      this.comment(this.night && Math.random() < 0.4 ? 'flavorNight' : p.place <= 2 && Math.random() < 0.3 ? 'flavorTop' : this.wet ? 'flavorRain' : 'flavor');
    }
  }

  // Cartel abajo al centro con la foto del que habla y lo que dice: Fossaroli (dorado) o el jefe (rojo).
  drawTalk(ctx, w, h) {
    const tk = this.talk;
    if (!tk || tk.t >= tk.dur) return;
    const a = clamp(Math.min(tk.t / 0.25, (tk.dur - tk.t) / 0.4), 0, 1);
    const who = tk.who, mood = who?.mood, main = who ? '#ff5a4f' : '#f2b632';
    const bw = clamp(w - 700, 320, 600), bh = 84;
    // si está enojado, el cartel tiembla
    const rage = mood === 'mad' ? Math.max(0, 1 - tk.t / 1.4) : 0;
    const x = w / 2 - bw / 2 + Math.sin(tk.t * 70) * 4 * rage, y = h - 112 + (1 - a) * 24;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = who ? 'rgba(38,10,8,0.92)' : 'rgba(20,14,11,0.9)';
    roundRect(ctx, x, y, bw, bh, 12);
    ctx.fill();
    ctx.strokeStyle = who ? 'rgba(255,90,79,0.8)' : 'rgba(242,182,50,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // foto con aro dorado
    const r = 34, cx = x + 14 + r, cy = y + bh / 2;
    ctx.fillStyle = who ? '#5a1512' : '#1b5f8c';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    // la foto del que habla (o el dibujo del cronista si la imagen no está)
    const photo = asset(who ? `personajes/${who.face}` : 'personajes/cronista');
    const img = photo || (who ? null : faceImg());
    if (img && img.complete && img.naturalWidth) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, TAU); ctx.clip();
      if (photo) ctx.drawImage(img, cx - r * 1.05, cy - r * 0.95, r * 2.1, r * 2.1);
      else ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.strokeStyle = main;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    // texto
    const tx = cx + r + 14, maxW = x + bw - 16 - tx;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = hud(15);
    ctx.fillStyle = main;
    ctx.fillText(who ? `${who.name.toUpperCase()} · ${mood === 'mad' ? 'CALIENTE' : mood === 'glad' ? 'AGRANDADO' : 'EL JEFE'}` : 'JUAN FOSSAROLI · DESDE BOXES', tx, y + 24);
    ctx.font = uif(17, 600);
    ctx.fillStyle = '#f6ead2';
    const words = tk.text.split(' ');
    const lines = [];
    let line = '';
    for (const wd of words) {
      const test = line ? line + ' ' + wd : wd;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = wd; } else line = test;
    }
    lines.push(line);
    lines.slice(0, 2).forEach((l, i) => ctx.fillText(i === 1 && lines.length > 2 ? l + '…' : l, tx, y + 48 + i * 21));
    ctx.restore();
  }

  // Triunfo por KO: si nadie llegó todavía y queda un solo auto entero, ganó ese.
  // (En el multijugador lo decide el servidor.)
  checkKO() {
    if (this.koCar || this.cars.length < 2 || this.cars.some((c) => c.finished)) return;
    const alive = this.cars.filter((c) => !c.wrecked);
    if (alive.length !== 1) return;
    this.koCar = alive[0];
    this.finishCar(alive[0], true);
  }

  updatePlaces() {
    const rank = (c) => (c.finished ? 0 : c.wrecked ? 2 : 1);
    this.order = this.cars.slice().sort((a, b) => {
      const ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      if (ra === 0) return a.finishTime - b.finishTime;
      return b.dist - a.dist;
    });
    this.order.forEach((c, i) => (c.place = i + 1));
  }

  // Que la carrera esté viva hasta el final: cada rival aprieta o afloja un poco según a cuánto te tenga. Cerca
  // tuyo, cada uno corre a su nivel.
  rubberBand(dt) {
    this.rubberT -= dt;
    let p = this.player;
    if (this.rubberT > 0 || !p) return;
    this.rubberT = 0.5;
    // en el multijugador la referencia es el piloto (persona) que va adelante, no el anfitrión
    if (this.mode === 'mp') p = this.cars.filter((c) => isHuman(c, this) && !c.wrecked && !c.finished && !c.gone).sort((a, b) => b.dist - a.dist)[0] || p;
    const L = this.track.length, left = L * this.laps - p.dist, over = p.wrecked || p.finished;
    // el que te corre de atrás más de cerca no te suelta: si te despegás, igual lo tenés que aguantar hasta el final
    let chaser = null;
    for (const c of this.cars) if (c.ai && c !== p && !c.isBoss && !c.wrecked && !c.finished && c.dist < p.dist && (!chaser || c.dist > chaser.dist)) chaser = c;
    for (const c of this.cars) {
      if (!c.ai || c === p || (this.mode === 'mp' && !c.isBoss)) continue;
      const gap = c.dist - p.dist;
      if (over) c.ai.push = 0;
      else if (c.isBoss) c.ai.push = bossPush(c, gap, left, L, this.laps); // el jefe no se te despega (boss.js)
      // El pelotón no se desarma: el que quedó lejos atrás tuyo aprieta y el que se te va escapando afloja (menos en
      // la última vuelta).
      else c.ai.push = (this.o.pack ?? 0.6) * (gap < 0 ? clamp((-gap - 250) / 700, 0, 1) * (c === chaser ? CHASE : 0.045) : -clamp((gap - 80) / 500, 0, 1) * (left < L ? 0.02 : 0.05));
    }
  }

  // ---------------- armas ----------------

  weapons(car, dt) {
    car.fireCd -= dt;
    car.mineCd -= dt;
    const can = !car.wrecked && !car.finished;
    car.firing = can && car.in.fire && car.ammo > 0;
    if (car.firing && car.fireCd <= 0) {
      car.fireCd = 1 / car.stats.fireRate;
      car.ammo--;
      car.shots = (car.shots || 0) + 1;
      this.spawnBullet(car, false);
    }
    if (can && car.in.mine && car.mines > 0 && car.mineCd <= 0) {
      car.mineCd = 0.45;
      car.mines--;
      this.dropMine(car);
    }
    if (car.turboOn) car.nitro = (car.nitro || 0) + dt; // cuánto nitro gastó (para el registro)
    if (car.turboOn && !car.lit) {
      if (car === this.player) audio.turboKick();
      else if (car.powers.nitro) {
        this.sfx('turboKick', car.x, car.y, 0.9);
        if (Math.random() < 0.25) this.bossSay('power', 1);
      }
    }
    car.lit = car.flame > 0;
  }

  spawnBullet(car, cosmetic) {
    const twin = (car.upgrades.armas || 0) >= 2;
    car.gunSide = -car.gunSide;
    const side = twin ? car.gunSide * 2.4 : 0;
    const spread = car.ai && car.controller === 'ai' ? 0.02 + (1 - car.ai.accuracy) * 0.06 : 0.025;
    const ang = car.a + (Math.random() - 0.5) * 2 * spread;
    const ca = Math.cos(car.a), sa = Math.sin(car.a);
    const nose = car.def.shape.len / 2 + 8;
    const x = car.x + ca * nose - sa * side, y = car.y + sa * nose + ca * side;
    const homing = !!car.powers.balas, speed = homing ? HOMING.speed : BULLET_SPEED;
    this.bullets.push({
      x, y, px: x, py: y,
      vx: car.vx + Math.cos(ang) * speed, vy: car.vy + Math.sin(ang) * speed,
      life: homing ? HOMING.life : 0.5, owner: car.id, dmg: car.stats.gunDamage, cosmetic, idx: car.idx, homing,
    });
    this.particles.muzzle(x + ca * 4, y + sa * 4, car.a);
    this.sfx('shot', x, y, 1);
  }

  updateBullets(dt) {
    const tr = this.track;
    for (let k = this.bullets.length - 1; k >= 0; k--) {
      const b = this.bullets[k];
      if (b.homing) this.bend(b, dt);
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.life -= dt;
      let dead = b.life <= 0;
      if (!dead) {
        for (const car of this.cars) {
          if (car.id === b.owner || car.gone) continue;
          if (Math.abs(car.x - b.x) > car.radius + 24 || Math.abs(car.y - b.y) > car.radius + 24) continue;
          const e = this.ends(car);
          const [h1x, h1y, h2x, h2y] = closestSegSeg(b.px, b.py, b.x, b.y, e[0], e[1], e[2], e[3]);
          if ((h1x - h2x) ** 2 + (h1y - h2y) ** 2 > car.cr * car.cr) continue;
          this.particles.sparks(b.x, b.y, -b.vx, -b.vy, 4, 200);
          // la chatarra también frena las balas, pero ya no se rompe más
          if (!car.wrecked) {
            car.flash = 0.1;
            if (!b.cosmetic) this.bulletHit(car, b);
          }
          dead = true;
          break;
        }
      }
      if (!dead) {
        b.idx = tr.nearest(b.x, b.y, b.idx, 12);
        const lat = (b.x - tr.xs[b.idx]) * tr.nx[b.idx] + (b.y - tr.ys[b.idx]) * tr.ny[b.idx];
        if (Math.abs(lat) > tr.wallDist + 4) {
          this.particles.sparks(b.x, b.y, -b.vx, -b.vy, 3, 150);
          dead = true;
        }
      }
      if (dead) { this.bullets[k] = this.bullets[this.bullets.length - 1]; this.bullets.pop(); }
    }
  }

  // Las balas que doblan: giran (hasta ahí nomás) hacia el que tienen adelante, primero un piloto humano.
  bend(b, dt) {
    const v = Math.hypot(b.vx, b.vy), dir = Math.atan2(b.vy, b.vx);
    let off = 0, best = 1e9;
    for (const c of this.cars) {
      if (c.id === b.owner || c.wrecked || c.finished || c.gone) continue;
      const dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy) * (c.isBot || (this.mode === 'sp' && !c.isPlayer) ? 3 : 1);
      const w = wrapAngle(Math.atan2(dy, dx) - dir);
      if (d < best && d < 700 && Math.abs(w) < 1) { best = d; off = w; }
    }
    if (best > 1e8) return;
    const a = dir + clamp(off, -HOMING.turn * dt, HOMING.turn * dt);
    b.vx = Math.cos(a) * v;
    b.vy = Math.sin(a) * v;
  }

  bulletHit(car, b) {
    this.sfx('hit', b.x, b.y, 1);
    if (car.finished) return;
    if (car.isLocal) this.damage(car, b.dmg, b.owner, 'bala');
    else if (this.mode === 'mp') this.net.send('hit', { target: car.id, dmg: b.dmg, by: b.owner });
  }

  dropMine(car) {
    const ca = Math.cos(car.a), sa = Math.sin(car.a), back = car.def.shape.len / 2 + 14;
    const m = { id: `${car.id}:${++this.mineSeq}`, x: car.x - ca * back, y: car.y - sa * back, owner: car.id, dmg: car.stats.mineDamage, t: 0 };
    this.addMine(m);
    this.sfx('mineDrop', m.x, m.y, 1);
    if (this.mode === 'mp') this.net.send('mine', { id: m.id, x: Math.round(m.x), y: Math.round(m.y), owner: m.owner, dmg: m.dmg });
  }

  // Abanico de minas del jefe: caen atrás suyo, en esos lugares a lo ancho de la pista.
  mineFan(car, lats) {
    const tr = this.track, back = car.def.shape.len / 2 + FAN_BACK;
    const ca = Math.cos(car.a), sa = Math.sin(car.a);
    for (const lat of lats) {
      const g = tr.posAt(car.s - back, lat);
      const m = { id: `${car.id}:${++this.mineSeq}`, x: g.x, y: g.y, i: g.i, lat, fx: car.x - ca * back * 0.7, fy: car.y - sa * back * 0.7, slide: MINE_SLIDE, soft: true, owner: car.id, fan: this.mineSeq, dmg: Math.round(car.stats.mineDamage * 0.6), t: 0 };
      this.addMine(m);
      if (this.mode === 'mp') this.net.send('mine', { id: m.id, x: Math.round(m.x), y: Math.round(m.y), owner: m.owner, dmg: m.dmg, soft: true });
    }
    this.sfx('mineDrop', car.x, car.y, 1);
  }

  // Lo que se oye de los avisos del jefe (lo que se ve está en bossfx.js).
  fanWarning(car) { this.sfx('warn', car.x, car.y, 0.9); }

  chargeWarning(car) { this.sfx('horn', car.x, car.y, 1); }

  lockWarning(car, prey) { if (prey === this.player) this.sfx('lock', prey.x, prey.y, 0.9); }

  rushStart(car) { this.sfx('rush', car.x, car.y, 1); this.shakeAt(car.x, car.y, 5); }

  shieldUp(car) { this.sfx('shieldOn', car.x, car.y, 0.9); }

  // El fuego del escape (nitro infinito): quema al que va pegado atrás.
  scorch(car, dt) {
    const ca = Math.cos(car.a), sa = Math.sin(car.a);
    for (const o of this.cars) {
      if (o === car || !o.isLocal || o.wrecked || o.finished || o.gone) continue;
      const dx = o.x - car.x, dy = o.y - car.y, behind = -(dx * ca + dy * sa), side = Math.abs(-dx * sa + dy * ca);
      if (behind <= 20 || behind >= 105 || side >= 24) continue;
      this.damage(o, 11 * dt, car.id, 'fuego');
      if (Math.random() < dt * 22) this.particles.fire(o.x + Math.cos(o.a) * 16, o.y + Math.sin(o.a) * 16);
    }
  }

  addMine(m) {
    this.mines.push(m);
    if (this.mines.length > 40) this.mines.shift();
  }

  updateMines(dt) {
    for (let k = this.mines.length - 1; k >= 0; k--) {
      const m = this.mines[k];
      m.t += dt;
      if (m.t < (m.slide || MINE_ARM)) continue;
      for (const car of this.cars) {
        if (!car.isLocal || car.wrecked || car.finished) continue;
        const own = car.id === m.owner;
        if (own && m.t < 1.5) continue;
        const e = this.ends(car), r = car.cr + (own ? MINE_OWNER_R : MINE_R);
        if (distPointSeg2(m.x, m.y, e[0], e[1], e[2], e[3]) > r * r) continue;
        this.mines.splice(k, 1);
        this.explodeMine(m, car);
        if (this.mode === 'mp') this.net.send('mineBoom', { id: m.id, car: car.id });
        break;
      }
    }
  }

  explodeMine(m, car) {
    this.particles.explosion(m.x, m.y, 0.7, 'efectos/explosion_mina');
    this.sfx('boom', m.x, m.y, 0.8);
    this.shakeAt(m.x, m.y, 10);
    if (car && car.isLocal) {
      if (car === this.player) this.comment('mine');
      this.damage(car, m.dmg, m.owner, 'mina');
      if (armored(car)) return; // ni se entera
      const k = m.soft ? FAN_SOFT : 1;
      car.spin = (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 4) * k;
      const a = Math.random() * TAU;
      car.vx = car.vx * (1 - 0.55 * k) + Math.cos(a) * 120 * k;
      car.vy = car.vy * (1 - 0.55 * k) + Math.sin(a) * 120 * k;
    }
  }

  // ---------------- ítems ----------------

  updatePickups() {
    for (const p of this.pickups) {
      if (p.taken) {
        if (this.mode !== 'mp' && this.time >= p.respawnAt) this.respawnPickup(p);
        continue;
      }
      if (p.pending && this.time - p.pendingAt > 1.5) p.pending = false;
      if (p.pending) continue;
      for (const car of this.cars) {
        if (!car.isLocal || car.wrecked || car.finished) continue;
        const e = this.ends(car), r = car.cr + PICKUP_R;
        if (distPointSeg2(p.x, p.y, e[0], e[1], e[2], e[3]) > r * r) continue;
        if (this.mode === 'mp') {
          p.pending = true;
          p.pendingAt = this.time;
          this.net.send('pickup', { pid: p.id, car: car.id });
        } else {
          p.taken = true;
          p.respawnAt = this.time + (p.type === 'coin' ? 18 : 14);
          this.applyPickup(car, p);
        }
        break;
      }
    }
  }

  applyPickup(car, p) {
    const st = car.stats;
    let text = '', color = '#fff';
    switch (p.type) {
      case 'coin': car.coins += this.coinValue; car.coinCount = (car.coinCount || 0) + 1; text = '+' + fmtMoney(this.coinValue); color = '#ffd23f'; break;
      case 'repair': car.hp = Math.min(car.maxHp, car.hp + car.maxHp * 0.25); text = '+CHAPA'; color = '#5dff8a'; break;
      case 'ammo': car.ammo = Math.min(Math.round(st.ammo * 1.5), car.ammo + 15); text = '+BALAS'; color = '#ffb347'; break;
      case 'turbo': car.turbo = Math.min(st.turboMax, car.turbo + 1.5); text = '+TURBO'; color = '#6ec6ff'; break;
      case 'mine': car.mines = Math.min(st.mines + 2, car.mines + 1); text = '+MINA'; color = '#ff6b6b'; break;
    }
    if (car === this.player) {
      this.floaters.push({ x: p.x, y: p.y - 12, text, color, t: 0 });
      if (p.type === 'coin') audio.coin(); else audio.powerup();
    }
  }

  // ---------------- daño ----------------

  damage(car, amount, by, kind) {
    if (!car.isLocal || car.wrecked || car.finished || this.phase !== 'racing' || this.mode === 'attract') return;
    if (armored(car)) { this.clank(car, by); return; }
    const st = car.stats;
    amount *= 1 - (kind === 'bala' ? st.bulletArmor : kind === 'mina' ? st.mineArmor : st.crashArmor);
    const from = by && by !== car.id ? this.carById.get(by) : null;
    if (from?.isBoss) amount *= bossHit(from, kind);
    else if (from && (from.isBot || (this.mode === 'sp' && !from.isPlayer))) amount *= (BOT_HIT[kind] ?? 1) * (this.o.duel ? DUEL_HIT : 1) * (this.o.hit ?? 1);
    car.hp -= amount;
    car.flash = 0.12;
    if (by && by !== car.id) { car.lastHitBy = by; car.lastHitAt = this.raceTime; }
    if (this.boss) this.bossReact(car, amount, by, kind);
    if (this.rec && amount > 1 && (car === this.player || by === this.localId)) this.rec.event('golpe', { a: car.id, de: by || null, tipo: kind, saca: Math.round(amount * 10) / 10 });
    if (car === this.player && amount > 2) this.cam.shake = Math.max(this.cam.shake, Math.min(10, amount * 0.6));
    if (car.hp <= 0) this.wreck(car);
  }

  // Le pegaron con la coraza puesta: suena a lata y no pasa nada.
  clank(car, by) {
    if (car.clank < 0.05) this.sfx('clank', car.x, car.y, 0.8);
    car.clank = 0.18;
    if (by === this.localId && by !== car.id) this.bossSay('armor', 1.1);
  }

  wreck(car) {
    car.hp = 0;
    car.wrecked = true;
    car.wreckedAt = this.raceTime;
    car.turboOn = false;
    car.firing = false;
    this.boomFx(car);
    const killer = car.lastHitBy && this.raceTime - car.lastHitAt < 8 ? car.lastHitBy : null;
    car.killedBy = killer;
    if (this.mode === 'mp') {
      this.net.send('wrecked', { car: car.id, by: killer, dist: Math.round(car.dist), coins: car.coins, lap: this.bestLap(car) });
    } else {
      const k = killer && this.carById.get(killer);
      if (k) k.kills++;
      this.killFeed(k, car);
    }
    if (car === this.boss) this.bossSay('dead', 2.6);
    if (car === this.player) {
      this.playerDoneAt = this.raceTime;
      this.msg('¡AUTO DESTRUIDO!', '#ff3b3b', 3, 52);
      if (!(killer && killer === this.boss?.id && this.bossSay('kill', 3.1))) this.comment('wrecked');
    } else if (killer && killer === this.localId) {
      this.comment('kill', car.name);
    }
  }

  boomFx(car) {
    this.particles.explosion(car.x, car.y, 1.2);
    this.sfx('boom', car.x, car.y, 1.2);
    this.shakeAt(car.x, car.y, 16);
  }

  killFeed(k, v) {
    if (k) this.addFeed(KILL_LINES[Math.floor(Math.random() * KILL_LINES.length)](k.name, v.name), k === this.player ? '#ffd23f' : '#ff8a5c');
    else this.addFeed(`${v.name} se hizo pelota solo`, '#b8b8c8');
    if (k && k === this.player) this.msg('¡BAJA!', '#ffd23f', 1.2, 40);
  }

  // ---------------- red ----------------

  sendState() {
    const c = [];
    for (const car of this.cars) {
      if (!car.isLocal) continue;
      const flags = (car.firing ? 1 : 0) | (car.flame > 0 ? 2 : 0) | (car.wrecked ? 4 : 0) | (car.finished ? 8 : 0) | (car.braking ? 16 : 0) | (car.shield > 0 ? 32 : 0) | (car.rush > 0 ? 64 : 0) | (car.charge > 0 ? 128 : 0)
        | (car.isBoss ? this.bossFlags(car) : 0);
      c.push([car.id, Math.round(car.x), Math.round(car.y), Math.round(car.a * 1000) / 1000,
        Math.round(car.vx), Math.round(car.vy), Math.round(car.hp), Math.round(car.dist), flags, car.coins]);
    }
    if (c.length) this.net.send('state', { c });
  }

  // Los avisos del jefe también viajan: los rayos del abanico (y dónde está el hueco) y a quién le puso la mira.
  bossFlags(car) {
    const locked = car.lock > 0 || car.ai?.salvoT > 0;
    return (car.warnT > 0 && car.fan ? 256 | (FAN.findIndex((v) => !car.fan.includes(v)) << 9) : 0)
      | (locked ? 2048 | (Math.max(0, this.cars.findIndex((c) => c.id === car.lockOn)) << 12) : 0);
  }

  onBossFlags(car, flags) {
    const up = flags & ~(car.seen || 0);
    car.seen = flags;
    car.shield = flags & 32 ? 2 : 0;
    car.rush = flags & 64 ? 0.2 : 0;
    car.charge = flags & 128 ? 0.2 : 0;
    car.warnT = flags & 256 ? 0.25 : 0;
    car.fan = flags & 256 ? FAN.filter((_, k) => k !== ((flags >> 9) & 3)) : null;
    car.lock = flags & 2048 ? 0.3 : 0;
    if (car.lock) car.lockOn = this.cars[(flags >> 12) & 7]?.id;
    if (up & 32) this.shieldUp(car);
    if (up & 64) this.rushStart(car);
    if (up & 128) this.chargeWarning(car);
    if (up & 256) this.fanWarning(car);
    if (up & 2048) this.lockWarning(car, this.carById.get(car.lockOn));
  }

  onState(list) {
    const t = now();
    for (const s of list) {
      const car = this.carById.get(s[0]);
      if (!car || car.isLocal) continue;
      const [, x, y, a, vx, vy, hp, dist, flags, coins] = s;
      if (!car.net) { car.x = x; car.y = y; car.a = a; car.idx = this.track.nearestGlobal(x, y); }
      car.net = { x, y, a, vx, vy, t };
      car.hp = hp;
      car.dist = dist;
      car.coins = coins;
      car.lap = Math.max(1, Math.floor(dist / this.track.length) + 1);
      car.firing = !!(flags & 1);
      car.turboOn = !!(flags & 2);
      car.flame = car.turboOn ? 0.2 : 0;
      car.braking = !!(flags & 16);
      if (car.isBoss) this.onBossFlags(car, flags);
      if (flags & 8 && !car.finished) { car.finished = true; car.finishTime = this.raceTime; }
      if (flags & 4 && !car.wrecked) { car.wrecked = true; car.wreckedAt = this.raceTime; this.boomFx(car); }
    }
  }

  updateRemote(car, dt) {
    const n = car.net;
    if (!n || car.gone) return;
    const age = Math.min(0.25, now() - n.t);
    const tx = n.x + n.vx * age, ty = n.y + n.vy * age;
    const ex = tx - car.x, ey = ty - car.y;
    if (ex * ex + ey * ey > 250 * 250) { car.x = tx; car.y = ty; }
    else { const k = 1 - Math.exp(-12 * dt); car.x += ex * k; car.y += ey * k; }
    car.a += wrapAngle(n.a - car.a) * (1 - Math.exp(-15 * dt));
    car.vx = n.vx;
    car.vy = n.vy;
    const tr = this.track;
    car.idx = tr.nearest(car.x, car.y, car.idx);
    const i = car.idx;
    car.offroad = Math.abs((car.x - tr.xs[i]) * tr.nx[i] + (car.y - tr.ys[i]) * tr.ny[i]) > tr.halfW + 4;
    car.fireCd -= dt;
    if (car.firing && !car.wrecked && car.fireCd <= 0 && this.phase === 'racing') {
      car.fireCd = 1 / car.stats.fireRate;
      this.spawnBullet(car, true);
    }
  }

  handleNet(m) {
    switch (m.t) {
      case 'state': this.onState(m.c); break;
      case 'hit': {
        const c = this.carById.get(m.target);
        if (c && c.isLocal) this.damage(c, m.dmg, m.by, 'bala');
        break;
      }
      case 'mine':
        if (!this.mines.some((x) => x.id === m.id)) {
          const from = m.soft && this.carById.get(m.owner);
          this.addMine({ id: m.id, x: m.x, y: m.y, owner: m.owner, dmg: m.dmg, t: 0, ...(from && { soft: true, slide: MINE_SLIDE, fx: from.x, fy: from.y }) });
        }
        break;
      case 'mineBoom': {
        const k = this.mines.findIndex((x) => x.id === m.id);
        if (k >= 0) { const mine = this.mines[k]; this.mines.splice(k, 1); this.explodeMine(mine, null); }
        break;
      }
      case 'pickupTaken': {
        const p = this.pickupById.get(m.pid);
        if (!p) break;
        p.taken = true;
        p.pending = false;
        const c = this.carById.get(m.car);
        if (c && c.isLocal) this.applyPickup(c, p);
        break;
      }
      case 'pickupRespawn': {
        const p = this.pickupById.get(m.pid);
        if (p) this.respawnPickup(p, m.gen);
        break;
      }
      case 'wrecked': {
        const v = this.carById.get(m.car);
        if (!v) break;
        if (!v.wrecked) { v.wrecked = true; v.wreckedAt = this.raceTime; this.boomFx(v); }
        if (v === this.boss && !v.isLocal) this.bossSay('dead', 2.6);
        const k = m.by && this.carById.get(m.by);
        if (k) k.kills++;
        this.killFeed(k, v);
        if (k && k === this.player && !v.isLocal) this.comment('kill', v.name);
        break;
      }
      case 'finished': {
        const c = this.carById.get(m.car);
        if (!c) break;
        if (m.ko) {
          // triunfo por KO decidido por el servidor
          this.koCar = c;
          if (c.isLocal && !c.finished) this.finishCar(c, true);
          else { c.finished = true; c.ko = true; c.finishTime = this.raceTime; if (c !== this.player) this.msg(`${c.name.toUpperCase()} GANA POR KO`, '#ff8a5c', 2.6, 40); }
          break;
        }
        if (!c.isLocal && !c.finished) {
          c.finished = true;
          c.finishTime = this.raceTime;
          if (c === this.boss && !this.player?.finished && !this.player?.wrecked) this.bossSay('win', 2.5);
        }
        if (c !== this.player) this.addFeed(`${c.name} llegó ${m.place}°`, '#9fd3ff');
        break;
      }
      case 'playerLeft': {
        for (const c of this.cars) {
          if (c.id !== m.id) continue;
          c.gone = true;
          c.wrecked = true;
          this.addFeed(`${c.name} abandonó`, '#b8b8c8');
        }
        break;
      }
      case 'hostChanged': this.onHostChanged(m.hostId); break;
    }
  }

  // Si se va el anfitrión, el nuevo anfitrión pasa a manejar los bots.
  onHostChanged(hostId) {
    if (hostId !== this.localId) return;
    for (const c of this.cars) {
      if (!c.isBot || c.isLocal) continue;
      c.isLocal = true;
      c.controller = 'ai';
      c.ai = this.pilot(c.isBoss ? c.def.ai : this.lv.ai, c.def.id, c.upgrades);
      c.s = mod(c.dist, this.track.length);
      c.idx = this.track.nearestGlobal(c.x, c.y);
    }
  }

  // ---------------- final ----------------

  // Cuando el jugador llega (o queda afuera) no se espera a los bots: unos segundos para
  // ver el festejo o la explosión y se cierra; los que siguen en pista se ordenan por distancia.
  checkEndSP() {
    if (this.phase !== 'racing' || this.playerDoneAt == null) return;
    const allDone = this.cars.every((c) => c.finished || c.wrecked);
    const wait = this.koCar ? 2.5 : 0; // un ratito para festejar el KO
    if ((allDone && this.raceTime - this.playerDoneAt >= wait) || this.raceTime - this.playerDoneAt > 3) this.endRace();
  }

  endRace() {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.updatePlaces();
    // a los que siguen en pista se les estima el tiempo con su promedio hasta ahora
    const total = this.track.length * this.laps;
    let last = Math.max(this.raceTime, ...this.cars.filter((c) => c.finished).map((c) => c.finishTime));
    for (const c of this.order) {
      if (c.finished || c.wrecked) continue;
      const avg = Math.max(80, Math.max(0, c.dist) / Math.max(1, this.raceTime));
      const t = this.raceTime + Math.max(0, total - c.dist) / avg;
      c.estTime = Math.max(t, last + 0.4 + Math.random() * 0.9);
      last = c.estTime;
    }
    const results = this.order.map((c) => ({
      id: c.id, name: c.name, carId: c.def.id, color: c.color, place: c.place,
      finished: c.finished, wrecked: c.wrecked, time: c.finished ? c.finishTime : c.wrecked ? null : c.estTime,
      coins: c.coins, kills: c.kills, hp: Math.max(0, Math.round(c.hp)), maxHp: c.maxHp, isPlayer: c.isPlayer, isBoss: c.isBoss,
      killedBy: c.killedBy || null, ko: !!c.ko, shots: c.shots || 0, nitro: Math.round((c.nitro || 0) * 10) / 10, coinCount: c.coinCount || 0,
      lapTimes: (c.lapTimes || []).map((t) => Math.round(t * 100) / 100),
    }));
    setTimeout(() => this.running && this.o.onFinish?.(results), 1800);
  }

  attractStep(dt) {
    this.attractT -= dt;
    if (this.attractT <= 0 || this.camTarget.wrecked) {
      this.attractT = 9;
      this.camTarget = this.cars[Math.floor(Math.random() * this.cars.length)];
    }
  }

  // ---------------- efectos ----------------

  effects(dt) {
    const P = this.particles;
    for (const car of this.cars) {
      if (car.gone) continue;
      const ca = Math.cos(car.a), sa = Math.sin(car.a);
      const L = car.def.shape.len;
      car.flash = Math.max(0, car.flash - dt);
      car.clank = Math.max(0, car.clank - dt);
      car.fxT -= dt;
      const rearX = car.x - ca * L * 0.45, rearY = car.y - sa * L * 0.45;
      if (car.wrecked) {
        if (car.fxT <= 0) {
          car.fxT = 0.07;
          P.smoke(car.x, car.y, 0, 0, true, 8);
          if (this.raceTime - car.wreckedAt < 6 && Math.random() < 0.7) P.fire(car.x, car.y);
        }
        continue;
      }
      const hpPct = car.hp / car.maxHp;
      if (car.fxT <= 0 && hpPct < 0.5) {
        car.fxT = hpPct < 0.25 ? 0.05 : 0.13;
        const fx = car.x + ca * L * 0.3, fy = car.y + sa * L * 0.3;
        P.smoke(fx, fy, car.vx * 0.3, car.vy * 0.3, hpPct < 0.25);
        if (hpPct < 0.2 && Math.random() < 0.5) P.fire(fx, fy);
      }
      if (car.turboOn) {
        // con la animación del nitro, la llama se dibuja pegada al auto (drawCars)
        if (!has('efectos/nitro')) for (let k = 0; k < 2; k++) P.flame(rearX, rearY, -ca * 240 + car.vx * 0.5, -sa * 240 + car.vy * 0.5);
      }
      const vl = -car.vx * sa + car.vy * ca, sp = Math.hypot(car.vx, car.vy);
      if ((Math.abs(vl) > 120 || car.under) && sp > 90 && !car.offroad) {
        const wx = -sa * car.def.shape.wid * 0.38, wy = ca * car.def.shape.wid * 0.38;
        const p1 = [rearX + wx, rearY + wy], p2 = [rearX - wx, rearY - wy];
        if (car.skid) {
          const g = this.bgCtx;
          g.strokeStyle = this.wet ? 'rgba(8,14,24,0.1)' : 'rgba(12,12,12,0.28)';
          g.lineWidth = 4;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(car.skid[0][0], car.skid[0][1]); g.lineTo(p1[0], p1[1]);
          g.moveTo(car.skid[1][0], car.skid[1][1]); g.lineTo(p2[0], p2[1]);
          g.stroke();
        }
        car.skid = [p1, p2];
        if (Math.random() < (this.wet ? 0.5 : 0.25)) { if (this.wet) P.spray(rearX, rearY, 0, 0, 8, 0.22); else P.smoke(rearX, rearY, 0, 0, false, 4); }
      } else {
        car.skid = null;
      }
      if (car.offroad && sp > 80 && Math.random() < 0.5) P.dust(rearX, rearY, this.dust);
      // el agua que levantan las ruedas: cuanto más rápido, más grande la nube
      if (this.wet && sp > 130 && Math.random() < clamp(sp / 900, 0.12, 0.55)) P.spray(rearX, rearY, car.vx * 0.25, car.vy * 0.25, 5 + sp / 70, 0.17);
      // con las ruedas de fábrica patina al acelerar de abajo
      if (car.stats.wheelspin && car.isLocal && car.in.throttle > 0 && sp < 170 && !car.offroad
        && this.phase === 'racing' && Math.random() < 0.22 * car.stats.wheelspin) {
        if (this.wet) P.spray(rearX, rearY, -ca * 90, -sa * 90, 6, 0.24); else P.smoke(rearX, rearY, -ca * 40, -sa * 40, false, 5);
      }
    }
  }

  // Entró a un charco: salpica para los dos lados.
  splash(car) {
    if (!this.particles.spray) return;
    for (let k = 0; k < 9; k++) {
      const a = car.a + (k % 2 ? 1 : -1) * (0.9 + Math.random() * 0.9), v = 90 + Math.random() * 150;
      this.particles.spray(car.x, car.y, car.vx * 0.35 + Math.cos(a) * v, car.vy * 0.35 + Math.sin(a) * v, 6 + Math.random() * 5, 0.34);
    }
    this.sfx('splash', car.x, car.y, car === this.player ? 0.9 : 0.5);
  }

  // Relámpagos: cada tanto un destello suave y, un rato después, el trueno.
  weather(dt) {
    const k = this.sky;
    k.flash = Math.max(0, k.flash - dt * 2.2);
    if (k.thunderT > 0) {
      k.thunderT -= dt;
      if (k.thunderT <= 0 && !this.silent) audio.thunder();
    }
    k.boltT -= dt;
    if (k.boltT > 0) return;
    k.boltT = 14 + Math.random() * 22;
    k.flash = 1;
    k.thunderT = 0.6 + Math.random() * 1.6;
  }

  sfx(name, x, y, vol) {
    if (this.silent) return;
    const d = Math.hypot(x - this.cam.x, y - this.cam.y);
    const v = vol * clamp(1 - d / 1000, 0, 1);
    if (v <= 0.03) return;
    if (name === 'mineDrop') audio.mineDrop();
    else audio[name](v);
  }

  shakeAt(x, y, amt) {
    const d = Math.hypot(x - this.cam.x, y - this.cam.y);
    this.cam.shake = Math.max(this.cam.shake, amt * clamp(1 - d / 700, 0, 1));
  }

  msg(text, color = '#fff', dur = 1.6, size = 40) {
    this.msgs.push({ text, color, dur, size, t: 0 });
  }

  addFeed(text, color = '#fff') {
    this.feed.push({ text, color, t: 0 });
    if (this.feed.length > 5) this.feed.shift();
  }

  updateMessages(dt) {
    for (const m of this.msgs) m.t += dt;
    this.msgs = this.msgs.filter((m) => m.t < m.dur);
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter((f) => f.t < 1);
    for (const f of this.feed) f.t += dt;
    this.feed = this.feed.filter((f) => f.t < 6);
  }

  // ---------------- dibujo ----------------

  render(dt) {
    const cv = this.canvas, ctx = this.ctx, tr = this.track;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.clientWidth || window.innerWidth, H = cv.clientHeight || window.innerHeight;
    if (!W || !H) return; // ventana minimizada: no hay dónde dibujar
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }

    let target = this.camTarget;
    if (this.player && this.player.wrecked && this.raceTime - this.player.wreckedAt > 2.5) {
      target = this.order.find((c) => !c.wrecked) || this.player;
    }
    const sp = Math.hypot(target.vx, target.vy);
    const k = 1 - Math.exp(-5 * dt);
    this.cam.x += (target.x + target.vx * 0.32 - this.cam.x) * k;
    this.cam.y += (target.y + target.vy * 0.32 - this.cam.y) * k;
    const base = clamp(Math.min(W, H * 1.6) / 1200, 0.42, 1.5);
    const zt = base * (1 - 0.14 * clamp(sp / 520, 0, 1));
    this.cam.zoom += (zt - this.cam.zoom) * (1 - Math.exp(-2 * dt));
    this.cam.shake *= Math.exp(-7 * dt);
    const z = this.cam.zoom;
    const vw = W / z, vh = H / z;
    const cx = vw >= tr.width ? tr.width / 2 : clamp(this.cam.x, vw / 2, tr.width - vw / 2);
    const cy = vh >= tr.height ? tr.height / 2 : clamp(this.cam.y, vh / 2, tr.height - vh / 2);
    const left = cx - vw / 2 + (Math.random() - 0.5) * this.cam.shake;
    const top = cy - vh / 2 + (Math.random() - 0.5) * this.cam.shake;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = this.theme.ground;
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, -left * dpr * z, -top * dpr * z);
    const sx = Math.max(0, Math.floor(left)), sy = Math.max(0, Math.floor(top));
    const sw = Math.min(this.bg.width - sx, Math.ceil(vw) + 2), sh = Math.min(this.bg.height - sy, Math.ceil(vh) + 2);
    if (sw > 0 && sh > 0) ctx.drawImage(this.bg, sx, sy, sw, sh, sx, sy, sw, sh);

    const view = { x0: left, y0: top, x1: left + vw, y1: top + vh };
    for (const f of this.flags) if (this.inView(view, f.x, f.y, 40)) drawFlag(ctx, f, this.time);
    this.drawPickups(ctx, view);
    this.drawMines(ctx, view);
    this.drawCars(ctx, view);
    this.drawBullets(ctx);
    this.particles.draw(ctx, view);
    this.drawFloaters(ctx);
    if (this.night) this.drawNight(ctx, left, top, z, dpr, view);
    if (this.boss) drawPowers(ctx, this, view);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.wet) this.drawRain(ctx, left, top, z, W, H, dt);
    if (this.mode !== 'attract') {
      this.drawNames(ctx, left, top, z, W, H);
      drawBossArrow(ctx, this, left, top, z, W, H);
      this.drawHUD(ctx, W, H);
    }
  }

  inView(v, x, y, m = 80) {
    return x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  }

  drawPickups(ctx, view) {
    const t = this.time;
    for (const p of this.pickups) {
      if (p.taken || !this.inView(view, p.x, p.y)) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      const art = PICKUP_ART[p.type];
      if (has(art)) {
        // la moneda gira; las cajas laten y tienen un aro que titila
        if (p.type === 'coin') {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath(); ctx.ellipse(3, 6, 10, 5, 0, 0, TAU); ctx.fill();
          ctx.scale(Math.max(0.15, Math.abs(Math.cos(t * 3 + p.phase))), 1);
          drawImg(ctx, art, 0, 0, 22);
        } else {
          const b = 1 + Math.sin(t * 4 + p.phase) * 0.08;
          ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(t * 6 + p.phase)})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 20 * b, 0, TAU); ctx.stroke();
          drawProp(ctx, art, 0, 0, 30 * b);
        }
        ctx.restore();
        continue;
      }
      if (p.type === 'coin') {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(3, 5, 9, 5, 0, 0, TAU); ctx.fill();
        ctx.scale(Math.max(0.15, Math.abs(Math.cos(t * 3 + p.phase))), 1);
        ctx.fillStyle = '#a77a0d';
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
        ctx.fillStyle = '#a77a0d';
        ctx.font = uif(13, 800);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 1);
      } else {
        const col = PICKUP_COLORS[p.type];
        const b = 1 + Math.sin(t * 4 + p.phase) * 0.08;
        ctx.scale(b, b);
        ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(t * 6 + p.phase)})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        roundRect(ctx, -9, -8, 22, 22, 5); ctx.fill();
        ctx.fillStyle = col;
        roundRect(ctx, -11, -11, 22, 22, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        if (p.type === 'repair') {
          ctx.fillRect(-2.5, -7, 5, 14); ctx.fillRect(-7, -2.5, 14, 5);
        } else if (p.type === 'ammo') {
          ctx.fillStyle = '#ffd36b';
          for (const x of [-6, -1, 4]) { ctx.fillRect(x, -3, 3, 9); ctx.beginPath(); ctx.arc(x + 1.5, -3, 1.5, Math.PI, 0); ctx.fill(); }
        } else if (p.type === 'turbo') {
          ctx.beginPath();
          ctx.moveTo(2, -8); ctx.lineTo(-5, 1); ctx.lineTo(0, 1); ctx.lineTo(-2, 8); ctx.lineTo(5, -1); ctx.lineTo(0, -1);
          ctx.closePath(); ctx.fill();
        } else if (p.type === 'mine') {
          ctx.fillStyle = '#222';
          ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ff4d4d';
          ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  drawMines(ctx, view) {
    for (const m of this.mines) {
      if (!this.inView(view, m.x, m.y)) continue;
      // las del abanico salen resbalando desde la cola del jefe hasta su lugar
      const u = m.slide ? Math.min(1, m.t / m.slide) : 1, x = u < 1 ? m.fx + (m.x - m.fx) * u : m.x, y = u < 1 ? m.fy + (m.y - m.fy) * u : m.y;
      const on = Math.sin(this.time * 14) > 0;
      if (drawProp(ctx, 'items/mina', x, y, 21)) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = on ? 'rgba(255,60,40,0.9)' : 'rgba(120,20,20,0.5)';
        ctx.beginPath(); ctx.arc(x, y - 0.5, on ? 3.5 : 2.5, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        continue;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.arc(x + 2, y + 3, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a2a2a';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.4;
        ctx.fillRect(x + Math.cos(a) * 9 - 2, y + Math.sin(a) * 9 - 2, 4, 4);
      }
      ctx.fillStyle = '#3b3b3b';
      ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = on ? '#ff3030' : '#661010';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
    }
  }

  // Al largar (y unos segundos después) tu auto lleva un aro amarillo abajo para que lo ubiques.
  introMark() {
    return this.player && !this.player.wrecked && this.mode !== 'attract' && (this.phase !== 'racing' || this.raceTime < 5);
  }

  drawCars(ctx, view) {
    if (this.introMark()) {
      const p = this.player, t = this.time;
      const r = p.def.shape.len * 0.75 + Math.sin(t * 6) * 3;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = 'rgba(255,210,63,0.16)';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,210,63,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -t * 30;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    for (const c of this.cars) {
      if (c.gone || !this.inView(view, c.x, c.y)) continue;
      const s = c.sprite;
      ctx.save();
      ctx.translate(c.x + 3, c.y + 4);
      ctx.rotate(c.a);
      ctx.globalAlpha = 0.35;
      ctx.drawImage(s.shadow, -s.w / 2, -s.h / 2, s.w, s.h);
      ctx.restore();
    }
    for (const c of this.cars) {
      if (c.gone || !this.inView(view, c.x, c.y)) continue;
      const s = c.sprite;
      if (c.rush > 0 && !c.wrecked) drawTrail(ctx, c, this.time);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.a);
      if (c.flame > 0 && !c.wrecked) {
        // llama del nitro saliendo por atrás (la hoja apunta para arriba = para atrás del auto)
        const L = c.def.shape.len, fs = (24 + Math.sin(this.time * 40) * 3) * (c.powers.nitro ? 2.3 : 1);
        drawFrame(ctx, 'efectos/nitro', (this.time * 14) % 1, -L / 2 - fs * 0.38, 0, fs, -Math.PI / 2);
      }
      ctx.drawImage(s.canvas, -s.w / 2, -s.h / 2, s.w, s.h);
      if (s.saws) drawSaws(ctx, c.def, c.wrecked ? 0 : this.time * 22);
      if (c.wrecked) {
        ctx.globalAlpha = 0.72;
        ctx.drawImage(s.shadow, -s.w / 2, -s.h / 2, s.w, s.h);
      } else {
        if (c.flash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, c.flash * 6);
          ctx.drawImage(s.canvas, -s.w / 2, -s.h / 2, s.w, s.h);
        }
        if (c.braking && !this.night) {
          // luces de freno
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = 'rgba(255,40,30,0.8)';
          const L = c.def.shape.len, Wd = c.def.shape.wid;
          for (const sy of [-1, 1]) { ctx.beginPath(); ctx.arc(-L / 2 + 1.5, sy * (Wd / 2 - 4), 4, 0, TAU); ctx.fill(); }
        }
      }
      ctx.restore();
    }
  }

  drawBullets(ctx) {
    ctx.globalCompositeOperation = 'lighter';
    if (has('efectos/bala')) {
      for (const b of this.bullets) {
        if (b.homing) drawHoming(ctx, b);
        else drawImg(ctx, 'efectos/bala', b.x - b.vx * 0.008, b.y - b.vy * 0.008, 3.2, 22, Math.atan2(b.vy, b.vx) - Math.PI / 2);
      }
      ctx.globalCompositeOperation = 'source-over';
      return;
    }
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const b of this.bullets) {
      ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }

  drawFloaters(ctx) {
    ctx.textAlign = 'center';
    ctx.font = uif(17, 700);
    for (const f of this.floaters) {
      ctx.globalAlpha = 1 - f.t;
      const y = f.y - f.t * 40;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
  }

  // La oscuridad es una capa aparte, con agujeros donde hay luz. Se arma a baja resolución (son todas manchas
  // suaves, estirada no se nota): en una pantalla 4K, hacerla entera costaba más que dibujar todo lo demás.
  drawNight(ctx, left, top, z, dpr, view) {
    if (!this.nightCv) {
      this.nightCv = document.createElement('canvas');
      this.nightCtx = this.nightCv.getContext('2d');
    }
    const nc = this.nightCv, n = this.nightCtx, cw = this.canvas.width, ch = this.canvas.height;
    const q = clamp(560 / ch, 0.2, 0.5), nw = Math.ceil(cw * q), nh = Math.ceil(ch * q), k = dpr * z;
    if (nc.width !== nw || nc.height !== nh) { nc.width = nw; nc.height = nh; }
    n.setTransform(1, 0, 0, 1, 0, 0);
    n.globalAlpha = 1;
    n.globalCompositeOperation = 'copy';
    n.fillStyle = this.theme.nightTint || 'rgba(6,8,26,0.85)';
    n.fillRect(0, 0, nw, nh);
    n.globalCompositeOperation = 'destination-out';
    n.setTransform(k * q, 0, 0, k * q, -left * k * q, -top * k * q);
    const hole = (x, y, r, a) => glow(n, '0,0,0', x, y, r, a);
    for (const l of this.lamps) if (this.inView(view, l.x, l.y, (l.r || 210) + 10)) hole(l.x, l.y, l.r || 210, 0.9);
    for (const c of this.cars) {
      if (c.gone || !this.inView(view, c.x, c.y, 400)) continue;
      if (!c.wrecked) {
        n.save();
        n.translate(c.x, c.y);
        n.rotate(c.a);
        beam(n, '0,0,0', c.def.shape.len / 2, 0.95);
        n.restore();
      }
      hole(c.x, c.y, 70, 0.75);
    }
    for (const p of this.particles.lights()) if (this.inView(view, p.x, p.y)) hole(p.x, p.y, p.size * 4, 0.8);
    for (const b of this.bullets) if (this.inView(view, b.x, b.y, 30)) hole(b.x, b.y, 26, 0.5);
    for (const m of this.mines) if (this.inView(view, m.x, m.y, 30)) hole(m.x, m.y, 30, 0.7);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(nc, 0, 0, nw / q, nh / q);
    ctx.setTransform(k, 0, 0, k, -left * k, -top * k);
    ctx.globalCompositeOperation = 'lighter';
    for (const l of this.lamps) if (!l.r && this.inView(view, l.x, l.y, 200)) glow(ctx, '255,190,90', l.x, l.y, 180, 0.2);
    // la lucecita de las minas, que de noche es lo único que las delata
    const on = Math.sin(this.time * 14) > 0;
    for (const m of this.mines) if (this.inView(view, m.x, m.y, 30)) glow(ctx, '255,50,35', m.x, m.y, on ? 24 : 15, on ? 0.95 : 0.5);
    // luces de los autos: haz de los faros, faros encendidos y luces traseras (más fuertes al frenar)
    for (const c of this.cars) {
      if (c.gone || c.wrecked || !this.inView(view, c.x, c.y, 400)) continue;
      const L = c.def.shape.len, Wd = c.def.shape.wid;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.a);
      beam(ctx, c.isBoss ? '200,220,255' : '255,236,190', L / 2, c.isBoss ? 0.3 : 0.26);
      for (const sy of [-1, 1]) {
        const hy = sy * (Wd / 2 - 4);
        glow(ctx, '255,250,220', L / 2 - 1, hy, 14, 0.95);
        glow(ctx, '255,45,35', -L / 2 + 1, hy, c.braking ? 20 : 11, c.braking ? 0.95 : 0.6);
      }
      if (c.flame > 0) glow(ctx, '120,180,255', -L / 2 - 6, 0, 40, 0.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // La lluvia: rayitas que caen inclinadas (se corren con la cámara, así no parecen pegadas al vidrio), las
  // gotas que pican en el piso y el destello de los relámpagos.
  drawRain(ctx, left, top, z, W, H, dt) {
    const k = this.sky, n = Math.round(clamp((W * H) / 7000, 70, 260));
    const mx = (left - k.x) * z, my = (top - k.y) * z, moved = Math.abs(mx) < W && Math.abs(my) < H;
    k.x = left; k.y = top;
    const fall = this.paused ? 0 : dt;
    while (k.drops.length < n) k.drops.push({ x: Math.random() * W, y: Math.random() * H, s: 0.6 + Math.random() * 0.7, t: Math.random() });
    k.drops.length = n;
    const art = rainSprites(this.night);
    ctx.save();
    for (const d of k.drops) {
      d.x = mod(d.x - 260 * d.s * fall - (moved ? mx * d.s * 0.6 : 0), W);
      d.y = mod(d.y + 1150 * d.s * fall - (moved ? my * d.s * 0.6 : 0), H);
      art.drop(ctx, d.x, d.y, d.s);
      // cada gota que pica: un aro que se abre y se borra, fijo en el piso
      d.t += fall * (2.2 + d.s);
      if (d.t >= 1 || d.gx == null) { d.t = d.gx == null ? d.t % 1 : 0; d.gx = left + Math.random() * (W / z); d.gy = top + Math.random() * (H / z); }
      const sx = (d.gx - left) * z, sy = (d.gy - top) * z;
      if (sx > -10 && sy > -10 && sx < W + 10 && sy < H + 10) art.ring(ctx, sx, sy, d.t, z);
    }
    if (k.flash > 0) {
      ctx.fillStyle = `rgba(225,236,255,${(0.2 * k.flash * k.flash).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  drawNames(ctx, left, top, z, W, H) {
    ctx.font = uif(13, 700);
    ctx.textAlign = 'center';
    for (const c of this.cars) {
      if (c.gone || c.wrecked || c === this.player) continue;
      const sx = (c.x - left) * z, sy = (c.y - top) * z - 26 * z - 12;
      if (sx < -50 || sx > W + 50 || sy < -30 || sy > H + 20) continue;
      const label = c.isBoss ? `♛ ${c.name}` : c.name;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText(label, sx + 1, sy + 1);
      ctx.fillStyle = c.isBoss ? '#ff5a4f' : c.color;
      ctx.fillText(label, sx, sy);
      // barra de vida del rival
      const bw = c.isBoss ? 56 : 40, pct = clamp(c.hp / c.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(sx - bw / 2 - 1, sy + 4, bw + 2, 6);
      ctx.fillStyle = pct > 0.5 ? '#5dff8a' : pct > 0.25 ? '#ffd23f' : '#ff4d4d';
      ctx.fillRect(sx - bw / 2, sy + 5, bw * pct, 4);
    }
    // tu auto: al largar, cartel con tu nombre y una flecha; después, un triangulito amarillo
    const p = this.player;
    if (p && !p.wrecked && this.mode !== 'attract') {
      const sx = (p.x - left) * z, sy = (p.y - top) * z - 26 * z - 10;
      if (this.introMark()) {
        const bob = Math.sin(this.time * 7) * 4;
        const label = `VOS · ${p.name}`;
        ctx.font = uif(16, 700);
        const tw = ctx.measureText(label).width + 22, ty = sy - 30 + bob;
        ctx.fillStyle = '#ffd23f';
        roundRect(ctx, sx - tw / 2, ty - 15, tw, 26, 13);
        ctx.fill();
        ctx.beginPath(); ctx.moveTo(sx - 9, ty + 10); ctx.lineTo(sx + 9, ty + 10); ctx.lineTo(sx, ty + 22); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1a1206';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sx, ty - 1);
        ctx.textBaseline = 'alphabetic';
      } else {
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath(); ctx.moveTo(sx - 7, sy - 7); ctx.lineTo(sx + 7, sy - 7); ctx.lineTo(sx, sy + 2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(20,14,11,0.8)';
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,182,50,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  bar(ctx, x, y, w, label, pct, color, right) {
    ctx.font = hud(15);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b9ab98';
    ctx.fillText(label, x, y);
    if (right) { ctx.textAlign = 'right'; ctx.fillText(right, x + w, y); ctx.textAlign = 'left'; }
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y + 6, w, 12);
    ctx.fillStyle = color;
    ctx.fillRect(x, y + 6, w * clamp(pct, 0, 1), 12);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y + 6, w * clamp(pct, 0, 1), 4);
  }

  // Relojes: el de la carrera, el de la vuelta y tu mejor vuelta de esta carrera. Al cruzar la línea, el de
  // la vuelta se queda clavado unos segundos con lo que hiciste y la diferencia contra tu mejor anterior.
  drawTimes(ctx, p) {
    const now = p.finished ? p.finishTime : p.wrecked ? p.wreckedAt : this.raceTime;
    const laps = p.lapTimes || [], last = laps[laps.length - 1];
    const before = laps.length > 1 ? Math.min(...laps.slice(0, -1)) : null;
    const best = laps.length ? Math.min(...laps) : null;
    const row = (label, text, y, color) => {
      ctx.textAlign = 'left';
      ctx.font = uif(13, 700);
      ctx.fillStyle = '#b9ab98';
      ctx.fillText(label, 30, y);
      ctx.textAlign = 'right';
      ctx.font = hud(20);
      ctx.fillStyle = color;
      ctx.fillText(text, 212, y);
      ctx.textAlign = 'left';
    };
    row('TOTAL', fmtTime(now), 106, '#e8dcc8');
    const since = now - (p.lapStart || 0);
    if (last != null && (since < 3.5 || (p.finished && !p.ko))) {
      const d = before == null ? null : last - before;
      const color = p.lapRecord ? '#ffd23f' : d == null ? '#ffffff' : d < 0 ? '#5dff8a' : '#ff8a5c';
      row(d == null ? 'VUELTA' : `VUELTA ${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`, fmtTime(last), 127, color);
    } else row('VUELTA', fmtTime(since), 127, '#ffffff');
    row('MEJOR', fmtTime(best), 148, '#ffd23f');
  }

  drawHUD(ctx, W, H) {
    const p = this.player;
    if (!p) return;
    const s = clamp(Math.min(W / 1280, H / 760), 0.55, 1.25);
    ctx.save();
    ctx.scale(s, s);
    const w = W / s, h = H / s;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    // posición, vuelta y tiempo
    this.panel(ctx, 16, 16, 210, 142);
    const pc = p.place === 1 ? '#ffd23f' : p.place === 2 ? '#d9e2ec' : p.place === 3 ? '#e09f5a' : '#ffffff';
    ctx.font = hud(50, 800);
    ctx.fillStyle = pc;
    ctx.fillText(`${p.place}°`, 30, 58);
    const pw = ctx.measureText(`${p.place}°`).width;
    ctx.font = hud(21);
    ctx.fillStyle = '#b9ab98';
    ctx.fillText(`/${this.cars.length}`, 36 + pw, 58);
    ctx.font = hud(20);
    ctx.fillStyle = '#fff';
    ctx.fillText(`VUELTA ${clamp(p.lap, 1, this.laps)}/${this.laps}`, 30, 84);
    this.drawTimes(ctx, p);

    // tabla de posiciones
    let y = 182;
    for (const c of this.order) {
      const me = c === p;
      ctx.fillStyle = me ? 'rgba(255,210,63,0.22)' : 'rgba(20,14,11,0.6)';
      ctx.fillRect(16, y - 15, 210, 20);
      ctx.fillStyle = c.color;
      ctx.fillRect(16, y - 15, 4, 20);
      ctx.font = uif(14, 600);
      ctx.fillStyle = c.wrecked ? '#6b6b7a' : me ? '#ffd23f' : c.isBoss ? '#ff6b5f' : '#e8e8f0';
      ctx.fillText(`${c.place}. ${trunc(c.name, 16)}`, 27, y - 1);
      if (c.wrecked || c.finished) {
        ctx.textAlign = 'right';
        ctx.font = hud(15);
        ctx.fillStyle = c.wrecked ? '#ff4d4d' : '#5dff8a';
        ctx.fillText(c.wrecked ? 'KO' : 'FIN', 220, y - 2);
        ctx.textAlign = 'left';
      } else {
        // vida de cada uno
        const pct = clamp(c.hp / c.maxHp, 0, 1);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(166, y - 7, 54, 5);
        ctx.fillStyle = pct > 0.5 ? '#5dff8a' : pct > 0.25 ? '#ffd23f' : '#ff4d4d';
        ctx.fillRect(166, y - 7, 54 * pct, 5);
      }
      y += 22;
    }

    // barras: chapa y turbo, más balas, minas y plata
    const bx = 16, by = h - 128;
    this.panel(ctx, bx, by, 310, 112);
    const hpPct = p.hp / p.maxHp;
    const hpCol = hpPct > 0.5 ? '#5dff8a' : hpPct > 0.25 ? '#ffd23f' : Math.sin(this.time * 12) > 0 ? '#ff4d4d' : '#a82020';
    this.bar(ctx, bx + 14, by + 24, 282, 'CHAPA', hpPct, hpCol, `${Math.ceil(p.hp)}/${p.maxHp}`);
    this.bar(ctx, bx + 14, by + 58, 282, 'TURBO', p.turbo / p.stats.turboMax, p.turboOn ? '#9fe0ff' : '#3fa9ff');
    ctx.font = hud(18);
    ctx.fillStyle = p.ammo > 0 ? '#ffb347' : '#ff4d4d';
    ctx.fillText(`BALAS ${p.ammo}`, bx + 14, by + 98);
    ctx.fillStyle = p.mines > 0 ? '#ff8a8a' : '#6b6b7a';
    ctx.fillText(`MINAS ${p.mines}`, bx + 130, by + 98);
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'right';
    ctx.fillText(fmtMoney(p.coins), bx + 296, by + 98);
    ctx.textAlign = 'left';

    // velocímetro
    const kmh = Math.round(Math.hypot(p.vx, p.vy) * 0.45);
    this.panel(ctx, w - 196, h - 90, 180, 74);
    ctx.textAlign = 'right';
    ctx.font = hud(54, 800);
    ctx.fillStyle = p.turboOn ? '#9fe0ff' : '#ffffff';
    ctx.fillText(String(kmh), w - 74, h - 38);
    ctx.font = hud(17);
    ctx.fillStyle = '#b9ab98';
    ctx.fillText('KM/H', w - 28, h - 38);
    if (p.kills) { ctx.fillStyle = '#ff8a5c'; ctx.fillText(`BAJAS ${p.kills}`, w - 28, h - 24); }
    ctx.textAlign = 'left';

    // minimapa
    const mm = this.minimap;
    const mx = w - mm.canvas.width - 16, my = Math.max(16, fps.bottom / s + 14); // arriba van los FPS
    this.panel(ctx, mx - 6, my - 6, mm.canvas.width + 12, mm.canvas.height + 12);
    ctx.drawImage(mm.canvas, mx, my);
    for (const c of this.order.slice().reverse()) {
      if (c.gone) continue;
      const px = mx + mm.pad + c.x * mm.scale, py = my + mm.pad + c.y * mm.scale;
      ctx.fillStyle = c.wrecked ? '#555' : c.color;
      ctx.beginPath(); ctx.arc(px, py, c === p ? 5.5 : 4, 0, TAU); ctx.fill();
      if (c === p) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    }

    // barra del jefe
    let feedTop = drawBossBar(ctx, this, w);

    // el trato con la barra, a la vista
    const mi = this.o.mission;
    if (mi && MISSIONS[mi.id]) {
      const txt = `TRATO CON LA BARRA · ${mi.goal.toUpperCase()} · ${MISSIONS[mi.id].progress(p, mi.n).toUpperCase()}`;
      ctx.font = hud(17);
      const tw = ctx.measureText(txt).width + 30, my = feedTop - 22;
      this.panel(ctx, w / 2 - tw / 2, my, tw, 30);
      ctx.fillStyle = '#2fa36b';
      ctx.fillRect(w / 2 - tw / 2, my, 5, 30);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f6ead2';
      ctx.fillText(txt, w / 2, my + 21);
      feedTop += 40;
    }

    // noticias de bajas
    ctx.textAlign = 'center';
    ctx.font = uif(16, 600);
    this.feed.forEach((f, i) => {
      ctx.globalAlpha = clamp(6 - f.t, 0, 1);
      const fy = feedTop + i * 22;
      const tw = ctx.measureText(f.text).width;
      ctx.fillStyle = 'rgba(20,14,11,0.66)';
      ctx.fillRect(w / 2 - tw / 2 - 10, fy - 15, tw + 20, 21);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, w / 2, fy);
    });
    ctx.globalAlpha = 1;

    // cuenta regresiva y mensajes
    if (this.phase === 'ready') {
      this.bigText(ctx, w / 2, h * 0.24, this.mode === 'mp' ? 'ESPERANDO A LOS DEMÁS…' : 'PREPARATE', '#ffffff', 26, 1);
    }
    if (this.phase === 'countdown') {
      const c = Math.ceil(this.countdown);
      const f = this.countdown - Math.floor(this.countdown);
      this.bigText(ctx, w / 2, h * 0.17, String(c), c === 1 ? '#ffd23f' : '#ffffff', 90 * (0.8 + f * 0.4), 1);
    }
    if (this.phase === 'ready' || this.phase === 'countdown') {
      ctx.font = uif(18, 600);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.textAlign = 'center';
      ctx.fillText('FLECHAS o WASD: manejar · ESPACIO: disparar · SHIFT: turbo · X: mina', w / 2, h * 0.58);
      drawBriefing(ctx, this, w, h);
    }
    const m = this.msgs[this.msgs.length - 1];
    if (m) {
      const pop = m.t < 0.15 ? 0.6 + (m.t / 0.15) * 0.6 : m.t < 0.3 ? 1.2 - ((m.t - 0.15) / 0.15) * 0.2 : 1;
      const alpha = clamp((m.dur - m.t) / 0.3, 0, 1);
      this.bigText(ctx, w / 2, h * 0.33, m.text, m.color, m.size * pop, alpha);
    }
    if (p.wrongT > 1 && Math.sin(this.time * 8) > -0.3) this.bigText(ctx, w / 2, h * 0.62, '¡VAS DE CONTRAMANO!', '#ff4d4d', 30, 1);
    this.drawTalk(ctx, w, h);
    ctx.restore();
  }

  bigText(ctx, x, y, text, color, size, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic 900 ${Math.round(size * 1.12)}px ${DISPLAY_FONT}`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size / 7);
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }
}
