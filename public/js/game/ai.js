// Pilotos controlados por la computadora: qué quieren hacer (por dónde ir, a quién esquivar, a quién tirarle,
// cuándo usar el nitro). Con qué volante y qué pedal se logra eso lo resuelve planner.js.
import { clamp, wrapAngle, TAU } from './util.js';
import { plan, pedal } from './planner.js';
import { bossBrain } from './boss.js';

const GO = 0, STOP = 2;
const THINK = 5, BOSS_THINK = 4; // cada cuántos cuadros vuelven a pensar la maniobra (12 y 15 veces por segundo)

// p.pace: a qué parte del límite del auto corre (1 = al límite: más rápido no se puede). p.ref: a cuánto pasa por
// cada punto de la pista en la vuelta límite (pace.js); sin eso se guía por la velocidad final del auto.
export function createAI(p = {}) {
  return {
    pace: p.pace ?? 0.88,
    ref: p.ref || null,
    accuracy: p.accuracy ?? 0.5,
    aggression: p.aggression ?? 0.5,
    push: 0,                       // cuánto aprieta (o afloja) según cómo venga la carrera (rubberBand)
    now: p.pace ?? 0.88,           // el ritmo de este momento
    wave: Math.random() * TAU,     // nadie va siempre igual: el ritmo sube y baja apenas
    think: 1 + Math.floor(Math.random() * THINK),
    steer: 0, foot: GO, lost: true,
    lane: Math.random() * 2 - 1, laneT: 1 + Math.random() * 3,
    stuckT: 0, reverseT: 0,
    aim: null, burstT: 0, fireCd: 0,
    mineT: 2 + Math.random() * 3,
    turboT: 0, turboCd: Math.random() * 1.2,
    ramT: 0,
    hunt: null,                    // lo que quiere hacerte el jefe (boss.js)
  };
}

// A qué ritmo va con el nitro prendido: al suyo. El del nitro infinito, casi al límite, pero solo en las rectas (donde
// en la vuelta límite se pasa a más de esa velocidad): ahí se va, y lo que gana lo pierde en las curvas.
// Si te sacó ventaja y te está esperando (push negativo), no.
const thirsty = (car) => car.isBoss && car.powers.nitro && car.ai.push > -0.03;
const nitroPace = (car) => (thirsty(car) ? Math.max(car.ai.now, 0.94) : car.ai.now);
const nitroFrom = (car) => (thirsty(car) ? car.stats.maxSpeed * 0.8 : 0);

const latOf = (tr, o) => (o.x - tr.xs[o.idx]) * tr.nx[o.idx] + (o.y - tr.ys[o.idx]) * tr.ny[o.idx];

// ---------------- lo que tiene alrededor ----------------

const SPARE = Array.from({ length: 40 }, () => ({ at: 0, v: 0, lat: 0, hl: 0, hw: 0, w: 0 }));
const things = [];
function thing(at, v, lat, hl, hw, w) {
  if (things.length >= SPARE.length) return;
  const o = SPARE[things.length];
  o.at = at; o.v = v; o.lat = lat; o.hl = hl; o.hw = hw; o.w = w;
  things.push(o);
}

function lookAround(car, race, skip) {
  const tr = race.track, { n, step } = tr, ai = car.ai;
  const ahead = (i) => { const d = i - car.idx; return d < -n / 2 ? d + n : d > n / 2 ? d - n : d; };
  things.length = 0;
  for (const o of race.cars) {
    if (o === car || o.gone || o === skip) continue;
    const at = ahead(o.idx), px = at * step;
    if (px > 560 || px < -42) continue; // al que viene atrás no le hace lugar
    const v = (o.vx * tr.tx[o.idx] + o.vy * tr.ty[o.idx]) / step;
    // la chatarra duele más que un roce
    thing(at, v, latOf(tr, o), (car.radius + o.radius - 2) / step, car.cr + o.cr + (o.wrecked ? 12 : 6), o.wrecked ? 26 : 17 - 7 * ai.aggression);
  }
  for (const m of race.mines) {
    if (m.t < (m.soft ? 0.15 : 0.45)) continue; // recién cayó: no llega a verla (el abanico del jefe avisa antes)
    if (m.i == null) { m.i = tr.nearestGlobal(m.x, m.y); m.lat = (m.x - tr.xs[m.i]) * tr.nx[m.i] + (m.y - tr.ys[m.i]) * tr.ny[m.i]; }
    const at = ahead(m.i), px = at * step;
    if (px > 420 || px < 0) continue;
    // no las ven todas: menos de noche y con lluvia
    const seen = (m.seen ??= {}), dark = (race.night ? 0.06 : 0) + (race.wet ? 0.08 : 0);
    // las del abanico del jefe, que avisa, las ve a todas o a ninguna
    seen[car.id] ??= m.soft ? race.mines.find((o) => o.soft && o.t === m.t && o.seen?.[car.id] != null)?.seen[car.id] ?? Math.random() < 0.7 + 0.25 * ai.accuracy - dark
      : Math.random() < 0.58 + 0.3 * ai.accuracy - dark;
    if (seen[car.id]) thing(at, 0, m.lat, 38 / step, car.cr + 26, 60);
  }
  for (const p of race.puddles) {
    const at = ahead(p.i), px = at * step;
    if (px < 480 && px > -p.rx) thing(at, 0, p.lat, p.rx / step, p.ry + 10, 7);
  }
  return things;
}

// ¿Qué caja le conviene ir a buscar? Mira las que tiene adelante y a mano, y elige según lo que le falta: nitro,
// balas, chapa o minas.
const BOX = { at: 0, lat: 0, w: 0 };
function wantedBox(car, race) {
  const tr = race.track, st = car.stats;
  const need = {
    turbo: car.turbo < st.turboMax * 0.45, ammo: car.ammo < st.ammo * 0.45,
    repair: car.hp < car.maxHp * 0.7, mine: car.mines < 1,
  };
  let best = null, bd = 460;
  for (const p of race.pickups || []) {
    if (p.taken || !need[p.type]) continue;
    const at = (p.i - car.idx + tr.n) % tr.n, d = at * tr.step;
    if (d < 30 || d > bd) continue;
    const lat = (p.x - tr.xs[p.i]) * tr.nx[p.i] + (p.y - tr.ys[p.i]) * tr.ny[p.i];
    if (Math.abs(lat - car.lat) > d * 0.4) continue; // no llega sin tirarse de cabeza
    bd = d;
    best = BOX;
    BOX.at = at; BOX.lat = lat; BOX.w = p.type === 'repair' ? 60 : 42;
  }
  return best;
}

// El que tiene en la mira: el auto más cercano que está adelante y casi derecho (sirve para alinearse y tirar).
function shootTarget(car, race, boss) {
  const ca = Math.cos(car.a), sa = Math.sin(car.a);
  let best = null, bd = boss ? 620 : 560;
  // el jefe primero te busca a vos; a él los demás no le tiran (le tienen respeto)
  for (const o of race.cars) {
    if (o === car || o.wrecked || o.finished || o.gone || (o.isBoss && !car.isPlayer)) continue;
    const dx = o.x - car.x, dy = o.y - car.y;
    const ahead = dx * ca + dy * sa, side = -dx * sa + dy * ca;
    if (ahead < 25 || Math.abs(side) > 30 + ahead * 0.3) continue;
    const d = Math.hypot(dx, dy) * (boss && o === car.ai.prey ? 0.4 : 1);
    if (d < bd) { bd = d; best = { car: o, ahead, side, off: Math.abs(Math.atan2(side, ahead)) }; }
  }
  return best;
}

// ¿Alcanzó a alguien más lento? Para pasarlo hay que abrirse antes de tenerlo encima: se tira para el lado donde hay
// más lugar (y ahí se queda hasta pasarlo). Si no, se quedaría pegado atrás toda la carrera.
const PASS = { lane: 0, w: 0 };
function overtake(car, race, speed, skip) {
  const tr = race.track, ai = car.ai, i = car.idx, mine = car.lat || 0;
  const want = Math.max(speed, (ai.ref ? ai.ref[i] : car.stats.maxSpeed) * ai.now), lim = tr.halfW - car.cr - 4;
  let slow = null, sd = 230, room = 0;
  for (const o of race.cars) {
    if (o === car || o === skip || o.gone || o.finished) continue;
    let at = o.idx - i;
    if (at < -tr.n / 2) at += tr.n; else if (at > tr.n / 2) at -= tr.n;
    const px = at * tr.step, need = car.cr + o.cr + 9;
    if (px < -20 || px > sd) continue;
    const lat = latOf(tr, o);
    if (Math.abs(lat - mine) > need + 6 && px > 30) continue; // no le tapa el paso
    if (o.vx * tr.tx[o.idx] + o.vy * tr.ty[o.idx] > want * 0.995) continue;
    slow = lat; sd = px; room = need;
  }
  if (slow == null) { ai.side = 0; return null; }
  if (!ai.side) {
    const right = lim - (slow + room), left = slow - room + lim; // lugar de cada lado
    ai.side = right > left + (mine > slow ? -26 : 26) ? 1 : -1;
  }
  PASS.lane = clamp(slow + ai.side * (room + 3), -lim, lim);
  PASS.w = 0.075;
  return PASS;
}

// ---------------- pensar la maniobra ----------------

const job = { ref: null, pace: 1, nos: 1, fast: 0, edge: 8, lane: 0, laneW: 0, things, box: null, boost: false };

function decide(car, race, speed, racing, boss, dt) {
  const tr = race.track, ai = car.ai, st = car.stats, i = car.idx;
  // si quedó cruzado o parado, primero se acomoda
  ai.lost = speed < 45 || Math.cos(car.a) * tr.tx[i] + Math.sin(car.a) * tr.ty[i] < 0.3;
  const armed = racing && race.raceTime > 4 && car.ammo > 0 && ai.aggression > 0;
  ai.aim = armed ? shootTarget(car, race, boss) : null;
  if (ai.lost) { ai.turboT = 0; return; }

  const hunt = boss ? ai.hunt : null;
  let skip = hunt?.free || null, lane = ai.lane * tr.halfW * 0.7, laneW = 0.006, passing = false;
  job.box = null;
  if (hunt) { lane = hunt.lane; laneW = hunt.w; }
  else if (racing) {
    job.box = wantedBox(car, race);
    const aim = ai.aim;
    // con pinchos embiste de a ratos al que tiene adelante; si no, lo pasa, o se le alinea para tirarle
    if (aim && ai.ramT > 0 && aim.ahead < 240) { lane = latOf(tr, aim.car); laneW = 0.08; skip = aim.car; }
    else if (overtake(car, race, speed, null)) { lane = PASS.lane; laneW = PASS.w; passing = true; }
    else if (aim && aim.ahead > 90 && aim.ahead < 420) { lane = latOf(tr, aim.car); laneW = 0.035 * ai.aggression; }
  }
  job.ref = ai.ref; job.pace = ai.now; job.nos = nitroPace(car); job.fast = nitroFrom(car); job.lane = lane; job.laneW = laneW;
  lookAround(car, race, skip);

  // Nitro: lo guarda para cuando le sirve y lo gasta todo. Se lo imagina con y sin: si avanza bastante más y no
  // termina afuera, le da. Lo usa más si tiene a alguien peleándole el puesto o si es la última vuelta.
  // Al del nitro infinito le sobra: en cuanto ve un claro, le da.
  const eager = boss && thirsty(car);
  let nitro = ai.turboT > 0 && car.turbo > 0;
  if (racing && !nitro && car.turbo > 0.15 && ai.turboCd <= 0 && speed > 90 && !car.spin && !car.offroad) {
    const last = car.dist > tr.length * (race.laps - 1), fight = race.cars.some((o) => o !== car && !o.wrecked && !o.finished && Math.abs(o.dist - car.dist) < 260);
    const want = (boss ? 1.6 : 0.9) + ai.aggression * 0.9 + (fight ? 0.5 : 0) + (last ? 0.8 : 0) + (hunt?.how === 'chase' || passing ? 1.4 : 0) + (eager ? 9 : 0);
    nitro = Math.random() < want * (1 + 6 * Math.max(0, ai.push)) * dt;
  }
  job.boost = false;
  let b = plan(car, race, job, ai.steer);
  if (b.value < -1e8) { ai.lost = true; ai.turboT = 0; return; } // se la pega igual: que se acomode a mano
  let steer = b.steer, foot = b.foot;
  if (nitro) {
    const plain = b.value, cost = b.pen;
    job.boost = true;
    b = plan(car, race, job, ai.steer);
    if (b.foot === GO && b.pen < Math.max(14, cost + 8) + (eager ? 8 : 0) && b.value > plain + (eager ? 1 : 6)) {
      steer = b.steer; foot = b.foot;
      if (ai.turboT <= 0) ai.turboT = (eager ? 1.2 : 0.6) + Math.random() * 0.9;
    } else {
      ai.turboCd = eager ? 0.12 : ai.turboT > 0 ? 0.4 + Math.random() * 0.8 : 0.25;
      ai.turboT = 0;
    }
  }
  ai.steer = steer;
  ai.foot = foot;
}

export function updateAI(car, race, dt) {
  const tr = race.track, ai = car.ai, inp = car.in, st = car.stats;
  const speed = Math.hypot(car.vx, car.vy);
  const racing = race.phase === 'racing' && !car.finished, boss = car.isBoss && racing;
  inp.fire = inp.mine = inp.turbo = false;

  ai.laneT -= dt;
  if (ai.laneT <= 0) { ai.lane = Math.random() * 2 - 1; ai.laneT = 2 + Math.random() * 4; }
  ai.now = clamp(ai.pace * (1 + ai.push) * (1 + 0.012 * Math.sin(race.raceTime * 0.45 + ai.wave)), 0.4, 1.08);
  // con pinchos embiste de a ratos, no todo el tiempo
  ai.ramT = Math.max(0, ai.ramT - dt);
  if (!ai.ramT && racing && !boss && st.scrapeDps > 0 && race.raceTime > 5 && Math.random() < ai.aggression * 0.12 * dt) ai.ramT = 1.5;
  ai.turboCd -= dt;
  if (ai.turboT > 0) { ai.turboT -= dt; if (ai.turboT <= 0 || car.turbo <= 0) { ai.turboT = 0; ai.turboCd = thirsty(car) ? 0.1 : 0.5 + Math.random() * 1.2; } }

  // marcha atrás si quedó trabado contra un muro
  if (ai.reverseT > 0) {
    ai.reverseT -= dt;
    inp.throttle = 0;
    inp.brake = 1;
    inp.steer = -Math.sign(ai.steer || 1);
    return;
  }
  if (boss) bossBrain(car, race, dt);

  const every = boss ? BOSS_THINK : THINK;
  if (--ai.think <= 0) { ai.think = every; decide(car, race, speed, racing, boss, every * dt); }
  if (ai.lost) {
    // se acomoda mirando un poco para adelante
    const i = car.idx, ti = (i + Math.round((60 + speed * 0.3) / tr.step)) % tr.n, lat = clamp((car.lat || 0) * 0.85, -tr.halfW * 0.8, tr.halfW * 0.8);
    const diff = wrapAngle(Math.atan2(tr.ys[ti] + tr.ny[ti] * lat - car.y, tr.xs[ti] + tr.nx[ti] * lat - car.x) - car.a);
    // con la trompa contra el muro no hay volante que alcance: marcha atrás girando para el lado de la pista
    const nose = (Math.cos(car.a) * tr.nx[i] + Math.sin(car.a) * tr.ny[i]) * Math.sign(car.lat || 0);
    if (racing && Math.abs(car.lat || 0) > tr.wallDist - 45 && (nose > 0.25 || Math.abs(diff) > 1.9) && speed < 130) {
      ai.reverseT = 0.75;
      ai.steer = Math.sign(diff || 1);
      return;
    }
    ai.steer = inp.steer = clamp(diff * 3.2, -1, 1);
    const top = Math.abs(diff) > 0.7 ? 180 : 420;
    inp.throttle = speed < top ? 1 : 0;
    inp.brake = speed > top + 60 ? 1 : 0;
  } else {
    inp.steer = ai.steer;
    const top = ai.ref ? ai.ref[car.idx] : st.maxSpeed;
    if (ai.foot === GO) pedal(inp, speed, car.rush > 0 ? 9999 : top * (ai.turboT > 0 && car.turbo > 0 && top > nitroFrom(car) ? nitroPace(car) * st.turboSpeed : ai.now));
    else { inp.throttle = 0; inp.brake = ai.foot === STOP ? 1 : 0; }
    if (ai.brakeT > 0) { inp.throttle = 0; inp.brake = 1; } // te frena en la cara (boss.js)
  }
  if (race.phase === 'racing' && inp.throttle && speed < 30) {
    ai.stuckT += dt;
    if (ai.stuckT > 1.1) { ai.reverseT = 0.9; ai.stuckT = 0; }
  } else ai.stuckT = 0;

  if (!racing) return;
  inp.turbo = ai.turboT > 0 && !!inp.throttle && !ai.lost;
  // en la largada nadie tira: primero se acomoda el pelotón
  if (race.raceTime < (boss ? 2.5 : 4)) return;
  shoot(car, race, boss, dt);
  if (!boss) dropMines(car, race, dt);
}

// Ráfagas con pausas entre una y otra (las del jefe, más largas y casi sin pausa). Al que le tiró o lo chocó hace
// poco se la devuelve.
function shoot(car, race, boss, dt) {
  if (boss && car.powers.balas) return; // ese tira a su manera (boss.js)
  const ai = car.ai, inp = car.in, aim = ai.aim;
  ai.fireCd -= dt;
  if (ai.burstT > 0) {
    ai.burstT -= dt;
    inp.fire = car.ammo > 0;
    if (ai.burstT <= 0) ai.fireCd = boss ? 0.5 + Math.random() * 0.8 : 0.9 + Math.random() * 1.3 - 0.5 * ai.aggression;
    return;
  }
  if (!aim || ai.fireCd > 0) return;
  const o = aim.car, d = Math.hypot(aim.ahead, aim.side), cone = (boss ? 0.15 : 0.12) + (1 - ai.accuracy) * 0.1;
  if (aim.off > cone || (car.ammo < 10 && d > 250)) return;
  const angry = car.lastHitBy === o.id && race.raceTime - car.lastHitAt < 9;
  const want = boss ? ai.aggression * (o === ai.prey ? 6 : 2) : 1 + ai.aggression * 2.4 + (o.isPlayer ? 0.4 : 0) + (angry ? 2 : 0);
  if (Math.random() < want * dt) ai.burstT = boss ? 0.4 + Math.random() * 0.6 : 0.35 + Math.random() * (0.35 + 0.35 * ai.aggression);
}

// Minas al que viene atrás (las del jefe están en boss.js).
function dropMines(car, race, dt) {
  const ai = car.ai;
  ai.mineT -= dt;
  if (ai.mineT > 0 || car.mines <= 0) return;
  ai.mineT = 0.4;
  const ca = Math.cos(car.a), sa = Math.sin(car.a);
  for (const o of race.cars) {
    if (o === car || o.wrecked) continue;
    const dx = o.x - car.x, dy = o.y - car.y, behind = -(dx * ca + dy * sa), side = Math.abs(-dx * sa + dy * ca);
    if (behind < 50 || behind > 280 || side > 60) continue;
    if (Math.random() < ai.aggression * 0.09) { car.in.mine = true; ai.mineT = 11 + Math.random() * 9; }
    break;
  }
}
