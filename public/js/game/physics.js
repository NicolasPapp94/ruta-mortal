// La física del auto, en un solo lugar: la usa la carrera para mover los autos (race.js) y la compu para
// imaginarse qué pasa si dobla, acelera o frena (planner.js). Así nunca maneja con cuentas distintas a las reales.
import { clamp } from './util.js';

const BRAKE = 760;

// Aceleración lateral máxima por cada punto de agarre (px/s²): define a qué velocidad se puede tomar una curva.
// Con un 147 de fábrica, una curva cerrada (radio 220) se toma a ~250.
const LAT_GRIP = 64;
export const lateralLimit = (st, surface = 1) => st.grip * surface * LAT_GRIP;

// El piso: cuánto agarra para doblar (corner), cuánto frena el derrape (slide: cuanto menos, más se va de cola),
// los frenos y la tracción al salir de abajo. Seco es 1 en todo. Con lluvia patina mucho más, y en los charcos
// el auto directamente flota mientras los cruza.
export const WET = { corner: 0.76, slide: 0.42, brake: 0.62, traction: 0.72 };
export const PUDDLE = { corner: 0.55, slide: 0.4, drag: 0.35, minSpeed: 170 };
export const floorOf = (def, wet) => (wet
  ? { wet: true, surfaceGrip: WET.corner, slideGrip: WET.slide, brakeGrip: WET.brake, traction: WET.traction }
  : { wet: false, surfaceGrip: def.grip || 1, slideGrip: def.grip || 1, brakeGrip: 1, traction: 1 });

// La embestida de algunos jefes: por un rato el auto sale disparado.
export const RUSH = { speed: 1.4, power: 2.6 };

// Avanza el auto un instante. "s" es el auto (posición, velocidad, ángulo, volante y en qué anda: turboOn, rush,
// offroad, aqua, spin, av, weak, wrecked); "inp", lo que aprieta; "floor", el piso (floorOf).
export function drive(s, st, inp, floor, dt) {
  const ca = Math.cos(s.a), sa = Math.sin(s.a);
  let vf = s.vx * ca + s.vy * sa, vl = -s.vx * sa + s.vy * ca;
  const off = s.offroad, aqua = s.aqua, gas = inp.throttle, brake = inp.brake;
  const maxSp = st.maxSpeed * (s.weak ? 0.88 : 1) * (s.turboOn ? st.turboSpeed : 1) * (s.rush > 0 ? RUSH.speed : 1) * (off ? 0.6 : 1);
  if (gas > 0 && vf < maxSp) {
    const trac = floor.traction + (1 - floor.traction) * clamp(vf / (st.maxSpeed * 0.6), 0, 1);
    const acc = st.accel * (s.turboOn ? st.turboPower : 1) * (s.rush > 0 ? RUSH.power : 1) * trac, r = Math.max(0, vf) / maxSp;
    vf = Math.min(maxSp, vf + acc * gas * (1 - r * r) * dt);
  }
  if (brake > 0) {
    if (vf > 10) vf = Math.max(0, vf - BRAKE * floor.brakeGrip * brake * dt);
    else if (vf > -st.maxSpeed * 0.35) vf -= st.accel * 0.6 * brake * dt;
  }
  if (!gas && !brake) vf -= vf * (s.wrecked ? 2.4 : 0.7) * dt; // la chatarra se frena enseguida
  if (vf > maxSp) vf -= (vf - maxSp) * 2.5 * dt;
  vf -= vf * (off ? 0.8 : aqua ? PUDDLE.drag : 0.04) * dt;

  // las cubiertas: pasado cierto ángulo de derrape agarran menos y el auto se va de cola
  // (con ruedas malas cuesta mucho más recuperarlo)
  const av = Math.abs(vf), slip = Math.atan2(Math.abs(vl), av + 40);
  const slide = slip > 0.2 && av > 110 ? clamp(1 - (slip - 0.2) * 1.4, 0.62, 1) : 1;
  // en mojado, acelerar a fondo doblando lo manda de cola: se corrige levantando el pie
  const power = floor.wet && gas && Math.abs(s.steer || 0) > 0.35 ? 0.82 : 1;
  const grip = st.grip * floor.slideGrip * slide * power * (aqua ? PUDDLE.slide : 1) * (off ? 0.65 : 1)
    * (brake && vf > 120 ? 0.7 : 1) * (s.spin ? 0.3 : 1);
  vl *= Math.exp(-grip * dt);

  // la dirección no responde al instante: cada auto gira el volante a su ritmo
  const sr = (st.steerRate || 6) * dt;
  s.steer = (s.steer || 0) + clamp(inp.steer - (s.steer || 0), -sr, sr);
  let yaw = s.steer * st.turn * clamp(av / 160, 0, 1) * (1 - 0.3 * Math.min(1, av / st.maxSpeed));
  // límite de agarre: a esta velocidad las cubiertas no dan para doblar más que esto;
  // si entrás pasado, el auto no dobla y se va de largo (hay que frenar antes de la curva)
  const yawMax = lateralLimit(st, floor.surfaceGrip * (aqua ? PUDDLE.corner : 1) * (off ? 0.7 : 1)) / Math.max(60, av);
  s.under = Math.abs(yaw) > yawMax && av > 120;
  if (s.under || Math.abs(yaw) > yawMax) yaw = Math.sign(yaw) * yawMax;
  s.a += yaw * (vf < 0 ? -1 : 1) * dt;
  if (s.spin) {
    s.a += s.spin * dt;
    s.spin *= Math.exp(-2.2 * dt);
    if (Math.abs(s.spin) < 0.3) s.spin = 0;
  }
  // giro que dejan los golpes descentrados (se amortigua rápido)
  if (s.av) {
    s.a += s.av * dt;
    s.av *= Math.exp(-5 * dt);
    if (Math.abs(s.av) < 0.02) s.av = 0;
  }
  s.vx = ca * vf - sa * vl;
  s.vy = sa * vf + ca * vl;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.vf = vf;
  s.slip = slip;
}
