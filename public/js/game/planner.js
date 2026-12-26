// Cómo manejan los pilotos de la compu: igual que una persona, van a fondo y solo levantan el pie si ven que no
// les da. Varias veces por segundo se imaginan el próximo segundo y pico con la física de verdad (physics.js):
// prueban un puñado de maniobras con el volante y el pedal y se quedan con la que más avanza sin irse de la
// pista, esquivando lo que haya en el medio.
import { drive } from './physics.js';

const DT = 1 / 15;
const LEGS = [3, 6, 11];                  // pasos de cada tramo de la maniobra (0,2 + 0,4 + 0,73 s)
const FIRST = [0, -1, 1, -0.4, 0.4];      // volante en el primer tramo; en los otros, a fondo o derecho
const REST = [0, -1, 1];
const GO = 0, LIFT = 1, STOP = 2;

const ghost = () => ({
  x: 0, y: 0, vx: 0, vy: 0, a: 0, steer: 0, spin: 0, av: 0, vf: 0, slip: 0, under: false,
  turboOn: false, rush: 0, offroad: false, aqua: false, wrecked: false, weak: false,
  i: 0, go: 0, pen: 0, q: 0,
});
const G = [ghost(), ghost(), ghost(), ghost()];
function copy(o, s) {
  o.x = s.x; o.y = s.y; o.vx = s.vx; o.vy = s.vy; o.a = s.a; o.steer = s.steer; o.spin = s.spin; o.av = s.av;
  o.turboOn = s.turboOn; o.rush = s.rush; o.offroad = s.offroad; o.weak = s.weak;
  o.i = s.i; o.go = s.go; o.pen = s.pen; o.q = s.q;
  return o;
}
const inp = { throttle: 0, brake: 0, steer: 0 };

// El punto de la línea central más cercano, buscando desde donde debería estar.
function indexNear(tr, x, y, guess) {
  const { xs, ys, n } = tr;
  let j = guess % n;
  if (j < 0) j += n;
  let dx = x - xs[j], dy = y - ys[j], d = dx * dx + dy * dy;
  for (const dir of [1, -1]) {
    let moved = false;
    for (;;) {
      const k = (j + dir + n) % n;
      dx = x - xs[k]; dy = y - ys[k];
      const e = dx * dx + dy * dy;
      if (e >= d) break;
      d = e; j = k; moved = true;
    }
    if (moved) break;
  }
  return j;
}

// Pedal para ir a esa velocidad: hasta ahí, a fondo; si se pasa apenas, levanta; si se pasa mucho, frena.
export function pedal(out, speed, cap) {
  out.throttle = speed < cap ? 1 : 0;
  out.brake = speed > cap * 1.05 + 14 ? 1 : 0;
}

// Imagina "k" pasos con el volante y el pedal fijos. Devuelve false si termina contra el muro.
function roll(tr, st, floor, s, k, steer, foot, job) {
  const { n, step, halfW } = tr, { ref, pace, nos = pace, fast = 0, edge, things, box, wall } = job;
  for (; k > 0; k--) {
    const i = s.i, v = s.vx * tr.tx[i] + s.vy * tr.ty[i], top = ref ? ref[i] : st.maxSpeed;
    if (foot === GO) pedal(inp, Math.hypot(s.vx, s.vy), top * (s.turboOn && top > fast ? nos * st.turboSpeed : pace) * (s.rush > 0 ? 9 : 1));
    else { inp.throttle = 0; inp.brake = foot === STOP ? 1 : 0; }
    inp.steer = steer;
    drive(s, st, inp, floor, DT);
    const j = indexNear(tr, s.x, s.y, i + Math.round((v * DT) / step));
    let d = j - i;
    if (d < -n / 2) d += n; else if (d > n / 2) d -= n;
    const was = s.go, lat = (s.x - tr.xs[j]) * tr.nx[j] + (s.y - tr.ys[j]) * tr.ny[j], out = Math.abs(lat);
    s.i = j; s.go += d; s.q++;
    s.offroad = out > halfW + 4;
    if (out > halfW - edge) {
      s.pen += (out - halfW + edge) * 0.4;
      if (out > wall) return false;
    }
    if (job.laneW) s.pen += Math.abs(lat - job.lane) * job.laneW;
    const t = s.q * DT;
    for (let m = 0; m < things.length; m++) {
      const o = things[m], far = Math.abs(s.go - o.at - o.v * t);
      if (far > o.hl) continue;
      const side = Math.abs(lat - o.lat);
      if (side < o.hw) s.pen += o.w * (1.25 - side / o.hw);
    }
    if (box && was < box.at && s.go >= box.at) s.pen -= box.w * Math.max(0, 1 - Math.abs(lat - box.lat) / 30);
  }
  return true;
}

// job: { ref, pace: a qué velocidad quiere ir en cada punto (null = la máxima del auto) y qué parte de eso;
//        nos, fast: qué parte con el nitro prendido, y en los puntos de qué velocidad para arriba;
//        edge: cuánto se guarda del borde; lane, laneW: por dónde quiere ir y cuánto le importa;
//        things: lo que tiene cerca (at, v: a cuántos puntos de la pista está y a cuántos por segundo va; lat; hl, hw;
//        w: cuánto le importa no tocarlo); box: la caja que quiere agarrar; boost: si va con nitro }
// Devuelve { steer, foot, pen, value }: volante, pedal, lo que "duele" esa maniobra y qué tan buena es (value
// queda en -1e9 si no hay forma de no pegarse).
const best = { steer: 0, foot: GO, pen: 0, value: -1e9 };
export function plan(car, race, job, last = 0) {
  const tr = race.track, st = car.stats, root = G[0];
  root.x = car.x; root.y = car.y; root.vx = car.vx; root.vy = car.vy; root.a = car.a; root.steer = car.steer || 0;
  root.spin = car.spin; root.av = car.av; root.rush = car.rush || 0; root.turboOn = !!job.boost;
  root.offroad = car.offroad; root.weak = car.weak;
  root.i = car.idx; root.go = 0; root.pen = 0; root.q = 0;
  best.value = -1e9; best.pen = 1e9; best.steer = 0; best.foot = STOP;
  // si ya viene raspando el muro, lo que no puede es apretarse más
  job.wall = Math.max(tr.wallDist - 15, Math.abs((car.x - tr.xs[car.idx]) * tr.nx[car.idx] + (car.y - tr.ys[car.idx]) * tr.ny[car.idx]) + 2);
  for (let foot = GO; foot <= STOP; foot++) {
    // si yendo a fondo no pasa nada malo, ni se fija en levantar o frenar
    if (foot === LIFT && best.pen < 3) break;
    for (let a = 0; a < (foot === GO ? FIRST.length : REST.length); a++) {
      const s1 = copy(G[1], root), z = foot === GO ? FIRST[a] : REST[a];
      if (!roll(tr, st, race, s1, LEGS[0], z, foot, job)) continue;
      const own = (z === last ? 0.6 : 0) - (z ? 0.4 : 0); // no anda a los volantazos porque sí
      for (let b = 0; b < 3; b++) {
        const s2 = copy(G[2], s1);
        if (!roll(tr, st, race, s2, LEGS[1], REST[b], GO, job)) continue;
        for (let c = 0; c < 3; c++) {
          const s = copy(G[3], s2);
          if (!roll(tr, st, race, s, LEGS[2], REST[c], GO, job)) continue;
          const i = s.i, facing = Math.cos(s.a) * tr.tx[i] + Math.sin(s.a) * tr.ty[i];
          const value = s.go * tr.step + (s.x - tr.xs[i]) * tr.tx[i] + (s.y - tr.ys[i]) * tr.ty[i]
            + (s.vx * tr.tx[i] + s.vy * tr.ty[i]) * 0.35 - s.pen + own - (facing < 0.75 ? 260 * (0.75 - facing) : 0);
          if (value > best.value) { best.value = value; best.pen = s.pen; best.steer = z; best.foot = foot; }
        }
      }
    }
  }
  return best;
}
