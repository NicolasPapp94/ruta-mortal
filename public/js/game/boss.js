// El jefe. Los demás corren; él te caza: si te tiene adelante se te alinea para tirarte y chocarte, si te tiene al
// lado te tira el auto encima y si venís atrás te tapa. Ataca de a ratos, así tenés respiro para devolvérsela.
// Además cada uno tiene su poder (car.powers; los nombres y las explicaciones están en shared/cars.js). Todos
// avisan antes de atacar: lo que se esquiva se tiene que poder ver venir.

export const isHuman = (o, race) => o.isPlayer || (race.mode === 'mp' && !o.isBot);

// Campo minado: hay cuatro lugares a lo ancho de la pista y tira en tres; siempre queda un hueco para pasar, y nunca
// más lejos de lo que llegás a correrte (REACH, en px).
export const FAN = [-78, -26, 26, 78];
const REACH = 112;
export const FAN_WARN = 0.5; // el aviso: rayos rojos donde van a caer
// Balas que doblan: cuánto pueden girar por segundo, a qué velocidad van y cuánto duran.
export const HOMING = { turn: 1.7, speed: 700, life: 0.95 };
export const CHARGE = 0.5;   // la bocina antes de la embestida
export const LOCK = 0.6;     // la mira que te aparece encima antes de una ráfaga de balas que doblan
// Coraza por ratos (la del que tiene todos los poderes): segundos prendida y apagada.
const SHIELD_ON = 5, SHIELD_OFF = 9;

export function bossPowers(car) {
  const st = car.stats, p = car.powers;
  // todos los jefes chocan con ganas: pegan más fuerte y se lastiman menos
  st.ramMult *= 1.3;
  st.ramSelf *= p.embestida ? 0.15 : 0.7;
  if (p.nitro) { st.turboSpeed += 0.14; st.turboPower += 0.7; st.turboMax *= 1.8; car.turbo = st.turboMax; }
  if (p.blindado) st.mass *= p.minas ? 1.15 : 1.5;
  car.shield = p.blindado ? (p.minas ? SHIELD_ON : Infinity) : 0;
}

// Dónde le conviene andar para usar su poder, en px respecto de su presa (positivo: adelante): el de las minas te
// quiere atrás, el que embiste y el que tira te quieren adelante. De a ratos cambia, y el que tiene todo va rotando.
const SPOTS = { minas: [230, -140], embestida: [-190, -190, 130], balas: [-270, -270, 160], blindado: [100, -140], nitro: [170, -190] };

// Cuánto aprieta (o afloja) el jefe según a cuánto te tenga. Durante la carrera busca ese lugar y no se te despega:
// si quedó atrás te viene a buscar, si se escapa te espera. En el último tramo se deja de jugar y corre a ganar.
export function bossPush(car, gap, left, lap, laps) {
  const ai = car.ai, own = Object.keys(car.powers);
  ai.sprint = left < Math.max(1.1, laps * 0.3) * lap;
  if (ai.sprint) return gap < 0 ? 0.035 + Math.max(0, Math.min(1, (-gap - 40) / 500)) * 0.05 : -Math.max(0, Math.min(1, (gap - 250) / 700)) * 0.03;
  if (ai.spot == null || car.dist > ai.spotTill) {
    const spots = SPOTS[own[Math.floor(Math.random() * own.length)]] || [120, -150];
    ai.spot = spots[Math.floor(Math.random() * spots.length)];
    ai.spotTill = car.dist + (0.45 + Math.random() * 0.35) * lap;
  }
  const off = ai.spot - gap;
  if (off > 0) return Math.min(1, off / 420) * 0.08;
  // si te sacó mucho (te hiciste pelota, o tu auto no da para seguirlo), pasea hasta que lo alcances: que no se vaya de la pantalla
  return Math.max(-1, off / 300) * 0.1 - Math.max(0, Math.min(1, (-off - 300) / 600)) * 0.4;
}

// Cada jefe lastima con lo suyo: lo que no es su poder pega bastante menos.
export const bossHit = (car, kind) => (kind === 'bala' ? (car.powers.balas ? 0.45 : 0.2) : kind === 'mina' ? (car.powers.minas ? 0.35 : 0.3) : car.powers.embestida ? 0.34 : 0.5);

// ¿Está blindado en este momento?
export const armored = (car) => car.shield > 0;

// A quién caza: al piloto humano que tenga más cerca en la pista. "at": a cuántos px está (negativo: viene atrás).
function findPrey(car, race) {
  const tr = race.track;
  let prey = null, best = 1e9;
  for (const o of race.cars) {
    if (o === car || !isHuman(o, race) || o.wrecked || o.finished || o.gone) continue;
    let d = o.idx - car.idx;
    if (d < -tr.n / 2) d += tr.n; else if (d > tr.n / 2) d -= tr.n;
    if (Math.abs(d) < Math.abs(best)) { best = d; prey = o; }
  }
  car.ai.prey = prey;
  car.ai.preyAt = prey ? best * tr.step : 1e9;
  car.ai.preyLat = prey ? (prey.x - tr.xs[prey.idx]) * tr.nx[prey.idx] + (prey.y - tr.ys[prey.idx]) * tr.ny[prey.idx] : 0;
  return prey;
}

// Se rearma solo, para pelear toda la carrera. Si quedó atrás tuyo carga nitro mucho más rápido: te viene a buscar.
function rearm(car, dt) {
  const ai = car.ai, st = car.stats;
  if (car.ammo < st.ammo) {
    ai.ammoT = (ai.ammoT || 0) + dt;
    if (ai.ammoT > 0.8) { ai.ammoT = 0; car.ammo++; }
  }
  if (car.mines < st.mines) {
    ai.rearmT = (ai.rearmT || 0) + dt;
    if (ai.rearmT > 9) { ai.rearmT = 0; car.mines++; }
  }
  if (!car.turboOn) car.turbo = Math.min(st.turboMax, car.turbo + (0.12 + (car.powers.nitro ? 0.35 : 0) + (ai.behind ? 0.22 : 0)) * dt);
}

export function bossBrain(car, race, dt) {
  const ai = car.ai, p = car.powers, prey = findPrey(car, race), at = ai.preyAt;
  ai.behind = !!prey && at > 150; // te tiene adelante y no te alcanza
  rearm(car, dt);

  // cuando le queda poca chapa se calienta: aprieta más y tira a matar. Al que no se rompe lo calienta
  // que lo tengas atrás en la última vuelta
  if (!ai.raged && (car.hp < car.maxHp * 0.5 || (car.shield === Infinity && at > 60 && car.dist > race.track.length * (race.laps - 1)))) {
    ai.raged = true;
    ai.pace = Math.min(1, ai.pace + 0.015);
    ai.aggression = 1;
    ai.accuracy = Math.min(1, ai.accuracy + 0.1);
    race.msg(`¡${car.name.toUpperCase()} SE CALENTÓ!`, '#ff5a4f', 2.2, 38);
    race.bossSay?.('rage', 2.2);
  }

  if (p.minas) minefield(car, race, prey, at, dt);
  else plainMines(car, prey, at, dt);
  if (p.embestida) charge(car, race, prey, at, dt);
  if (p.balas) salvo(car, race, prey, at, dt);
  if (p.blindado) {
    if (car.shield !== Infinity) {
      car.shield -= dt;
      if (car.shield < -SHIELD_OFF) { car.shield = SHIELD_ON; race.shieldUp?.(car); }
    } else brakeCheck(car, race, prey, at, dt);
  }

  // la caza, de a ratos
  ai.huntT = (ai.huntT ?? 1) - dt;
  if (ai.huntT < 0) {
    ai.hunting = !ai.hunting;
    ai.huntT = ai.hunting ? 2.5 + Math.random() * 2.5 * ai.aggression : 0.7 + Math.random() * 1.1;
  }
  ai.hunt = null;
  if (!prey || race.raceTime < 2.5) return;
  const lat = ai.preyLat, side = lat - (car.lat || 0);
  if (car.rush > 0 || car.charge > 0) ai.hunt = { how: 'rush', lane: lat, w: 0.3, free: prey };
  else if (!ai.hunting) return;
  else if (Math.abs(at) < 48 && Math.abs(side) < 130 && !(ai.sprint && at > 8)) ai.hunt = { how: 'side', lane: lat + Math.sign(side) * 24, w: 0.22, free: prey };
  // con las balas que doblan no le hace falta chocarte: te persigue de lejos. En el último tramo no persigue más:
  // te quiere pasar
  else if (at >= 48 && at < 620 && !ai.sprint) ai.hunt = { how: 'chase', lane: lat, w: 0.1, free: p.balas && !p.embestida ? null : prey };
  else if (at <= -48 && at > -420) ai.hunt = { how: 'block', lane: lat, w: 0.05, free: null };
}

// Minas comunes: si venís pegado atrás, te deja una.
function plainMines(car, prey, at, dt) {
  const ai = car.ai;
  ai.mineT -= dt;
  if (ai.mineT > 0 || car.mines <= 0 || !prey) return;
  ai.mineT = 0.4;
  if (at < -90 && at > -380 && Math.abs(ai.preyLat - (car.lat || 0)) < 80 && Math.random() < ai.aggression) {
    car.in.mine = true;
    ai.mineT = 9 + Math.random() * 5;
  }
}

// ---------------- los poderes ----------------

// Campo minado: si venís atrás te abre un abanico (los rayos rojos avisan dónde va a caer cada una); si te sacó
// ventaja, las va dejando por el camino. Con vos pegado a la cola o adelante, no puede.
function minefield(car, race, prey, at, dt) {
  const ai = car.ai, calm = car.powers.balas ? 1.7 : 1; // el que tiene todo reparte: no usa cada cosa tan seguido
  if (car.warnT > 0) {
    car.warnT -= dt;
    if (car.warnT <= 0) { race.mineFan(car, car.fan); car.fan = null; }
    return;
  }
  ai.fanT = (ai.fanT ?? 4.5) - dt; // en la largada no: están todos amontonados
  if (ai.fanT > 0 || !prey || race.raceTime < 2.5) return;
  if (at < -125 && at > -560) {
    // los lugares quedan fijos en la pista desde el aviso: lo que ves es lo que hay
    const far = FAN.map((s) => Math.abs(s - ai.preyLat)), mine = far.indexOf(Math.min(...far));
    const near = FAN.map((_, k) => k).filter((k) => k !== mine && far[k] < REACH);
    const hole = near.length && Math.random() < 0.75 ? near[Math.floor(Math.random() * near.length)] : mine;
    car.fan = FAN.filter((_, k) => k !== hole);
    car.warnT = FAN_WARN;
    ai.fanT = (3.4 + Math.random() * 2) * calm;
    race.fanWarning?.(car);
    if (Math.random() < 0.3) race.bossSay?.('power', 1.2);
  } else if (at <= -560 && at > -2800 && race.mines.filter((m) => m.owner === car.id).length < 12) {
    race.mineFan(car, [Math.max(-race.track.halfW + 20, Math.min(race.track.halfW - 20, (car.lat || 0) + (Math.random() * 2 - 1) * 40))]);
    ai.fanT = (1.4 + Math.random() * 1.2) * calm;
  } else ai.fanT = 0.2;
}

// Embestida: te apunta, toca bocina y sale disparado. Si te corrés a tiempo pasa de largo. Al lado, te cierra.
function charge(car, race, prey, at, dt) {
  const ai = car.ai, calm = car.powers.minas ? 1.4 : 1, side = ai.preyLat - (car.lat || 0);
  ai.rushCd = (ai.rushCd ?? 3) - dt;
  ai.slamCd = (ai.slamCd ?? 3) - dt;
  const tr = race.track, i = car.idx, straight = Math.cos(car.a) * tr.tx[i] + Math.sin(car.a) * tr.ty[i] > 0.6;
  if (car.charge > 0) {
    car.charge -= dt;
    // lo cruzaron de un toque mientras apuntaba: la corta y prueba de nuevo en un rato
    if (!straight) { car.charge = 0; ai.rushCd = 1.5; return; }
    if (car.charge <= 0) { car.rush = 0.95; race.rushStart?.(car); }
    return;
  }
  if (car.rush > 0 || !prey || race.raceTime < 3) return;
  const speed = Math.hypot(car.vx, car.vy);
  if (ai.rushCd <= 0 && at > 70 && at < 420 && Math.abs(side) < 60 + at * 0.2 && speed > 160 && straight && !car.spin) {
    car.charge = CHARGE;
    ai.rushCd = (4.5 + Math.random() * 3) * calm;
    race.chargeWarning?.(car);
    if (Math.random() < 0.6) race.bossSay?.('power', 1.3);
  } else if (ai.slamCd <= 0 && Math.abs(at) < 42 && Math.abs(side) > 22 && Math.abs(side) < 100 && speed > 180) {
    // volantazo para tirarte contra el muro
    const k = Math.sign(side) * 230;
    car.vx += tr.nx[i] * k;
    car.vy += tr.ny[i] * k;
    ai.slamCd = (3 + Math.random() * 2) * calm;
    race.sfx?.('slam', car.x, car.y, 0.8);
  }
}

// Balas que doblan: te pone la mira encima (aparece sobre tu auto) y suelta una ráfaga que te busca.
function salvo(car, race, prey, at, dt) {
  const ai = car.ai, calm = car.powers.minas ? 1.5 : 1;
  if (ai.salvoT > 0) { ai.salvoT -= dt; car.in.fire = car.ammo > 0; return; }
  if (car.lock > 0) {
    car.lock -= dt;
    if (!prey) car.lock = 0;
    else if (car.lock <= 0) ai.salvoT = 0.7;
    return;
  }
  ai.lockCd = (ai.lockCd ?? 2) - dt;
  if (ai.lockCd > 0 || !prey || race.raceTime < 2.5 || car.ammo < 5 || at < 70 || at > 640) return;
  if (Math.abs(Math.atan2(Math.sin(Math.atan2(prey.y - car.y, prey.x - car.x) - car.a), Math.cos(Math.atan2(prey.y - car.y, prey.x - car.x) - car.a))) > 0.55) return;
  car.lock = LOCK;
  car.lockOn = prey.id;
  ai.lockCd = (3 + Math.random() * 1.8) * calm;
  race.lockWarning?.(car, prey);
  if (Math.random() < 0.3) race.bossSay?.('power', 1.1);
}

// El indestructible, si te tiene pegado atrás, te clava los frenos en la cara: a él no le pasa nada.
function brakeCheck(car, race, prey, at, dt) {
  const ai = car.ai;
  ai.brakeT = Math.max(0, (ai.brakeT || 0) - dt);
  ai.brakeCd = (ai.brakeCd ?? 4) - dt;
  if (ai.brakeCd > 0 || !prey || race.raceTime < 4) return;
  if (at < -52 && at > -170 && Math.abs(ai.preyLat - (car.lat || 0)) < 26 && Math.hypot(car.vx, car.vy) > 220) {
    ai.brakeT = 0.42;
    ai.brakeCd = 4.5 + Math.random() * 3;
    if (Math.random() < 0.5) race.bossSay?.('power', 1.2);
  }
}
