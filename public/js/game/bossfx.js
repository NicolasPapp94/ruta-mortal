// Lo que se ve de los poderes de los jefes: los avisos (por ahí se esquivan), la coraza, la embestida, la mira de las
// balas que doblan, la barra de arriba, la ficha antes de largar y la flecha que dice dónde anda cuando no está en
// pantalla. Las reglas de cada poder están en boss.js.
import { POWERS } from '/shared/cars.js';
import { glow } from './lights.js';
import { FAN_WARN, CHARGE, LOCK, armored } from './boss.js';
import { TAU, clamp, hud, uif } from './util.js';

const RED = '255,60,45', CYAN = '90,225,255', GOLD = '255,205,90';
const METERS = 0.1; // de px a metros (un auto mide unos 48 px)

const powersOf = (b) => Object.keys(b.powers);
const hasAll = (b) => powersOf(b).length > 1;
const isTank = (b) => !!b.powers.blindado && !hasAll(b);

// Abajo de los autos: la estela de la embestida.
export function drawTrail(ctx, car, time) {
  const s = car.sprite, v = Math.hypot(car.vx, car.vy) || 1, ux = car.vx / v, uy = car.vy / v;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 3; k > 0; k--) {
    ctx.save();
    ctx.globalAlpha = 0.36 - k * 0.09;
    ctx.translate(car.x - ux * k * 18, car.y - uy * k * 18);
    ctx.rotate(car.a);
    ctx.drawImage(s.canvas, -s.w / 2, -s.h / 2, s.w, s.h);
    ctx.restore();
  }
  glow(ctx, RED, car.x - ux * 28, car.y - uy * 28, 64, 0.5 + 0.15 * Math.sin(time * 50));
  ctx.restore();
}

// Balas que doblan: celestes, para distinguirlas de las comunes.
export function drawHoming(ctx, b) {
  const v = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / v, uy = b.vy / v;
  glow(ctx, CYAN, b.x, b.y, 15, 0.75);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#d6f8ff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(b.x - ux * 15, b.y - uy * 15); ctx.lineTo(b.x, b.y); ctx.stroke();
}

// Arriba de todo, también de la oscuridad de la noche: un aviso que no se ve no sirve.
export function drawPowers(ctx, race, view) {
  for (const car of race.cars) {
    if (!car.isBoss || car.gone || car.wrecked) continue;
    if (car.warnT > 0 && car.fan) fanBeams(ctx, race, car);
    if (car.charge > 0) aimLane(ctx, race, car);
    if (armored(car) && race.inView(view, car.x, car.y)) shell(ctx, race, car);
    if (car.lock > 0 || car.ai?.salvoT > 0) reticle(ctx, race, car);
  }
}

// Campo minado: por donde hay rayo va a caer una mina. El hueco es por donde no hay.
const BEAM = 9, STEP = 40; // tramos de cada rayo y su largo
function fanBeams(ctx, race, car) {
  const tr = race.track, t = clamp(1 - car.warnT / FAN_WARN, 0, 1), from = (car.isLocal ? car.s : car.idx * tr.step) - 34;
  const on = Math.sin(race.time * 55) > -0.3 ? 1 : 0.6, L = car.def.shape.len / 2;
  const tx = car.x - Math.cos(car.a) * L, ty = car.y - Math.sin(car.a) * L;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  for (const lat of car.fan) {
    const at = Array.from({ length: BEAM }, (_, k) => tr.posAt(from - k * STEP, lat));
    // una franja con su línea al medio, en tres pasadas cada vez más cortas: así se va apagando para atrás
    for (const n of [BEAM, 6, 3]) {
      ctx.beginPath();
      ctx.moveTo(at[0].x, at[0].y);
      for (let k = 1; k < n; k++) ctx.lineTo(at[k].x, at[k].y);
      ctx.lineWidth = 30;
      ctx.strokeStyle = `rgba(${RED},${(0.17 * on * (0.5 + 0.5 * t)).toFixed(3)})`;
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = `rgba(255,110,90,${(0.42 * on).toFixed(3)})`;
      ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(at[0].x, at[0].y);
    ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(255,110,90,${(0.5 * on).toFixed(3)})`;
    ctx.stroke();
    glow(ctx, RED, at[0].x, at[0].y, 24 + 14 * t, on);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// Embestida: faros a pleno y, en rojo, el camino que va a hacer.
function aimLane(ctx, race, car) {
  const t = clamp(1 - car.charge / CHARGE, 0, 1), blink = Math.sin(race.time * 48) > -0.2 ? 1 : 0.65;
  const L = car.def.shape.len / 2, W = car.def.shape.wid / 2 + 6, far = 150 + 330 * t;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(car.x, car.y);
  ctx.rotate(car.a);
  const g = ctx.createLinearGradient(L, 0, L + far, 0);
  g.addColorStop(0, `rgba(${RED},${0.85 * blink})`);
  g.addColorStop(0.6, `rgba(${RED},${0.5 * blink})`);
  g.addColorStop(1, `rgba(${RED},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(L, -W, far, W * 2);
  // flechas que corren para adelante
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  for (let k = 0; k < 4; k++) {
    const u = (k / 4 + race.time * 1.8) % 1, x = L + 14 + u * (far - 30);
    ctx.strokeStyle = `rgba(255,205,185,${(1 - u * u).toFixed(3)})`;
    ctx.beginPath(); ctx.moveTo(x - 11, -W + 2); ctx.lineTo(x, 0); ctx.lineTo(x - 11, W - 2); ctx.stroke();
  }
  for (const s of [-1, 1]) glow(ctx, '255,244,225', L, s * (W - 9), 34, blink);
  ctx.restore();
}

// Coraza: un cascarón dorado que se enciende cuando le pegan, y que titila cuando está por apagarse.
function shell(ctx, race, car) {
  const hit = clamp(car.clank / 0.18, 0, 1), ending = car.shield < 1.2 && Math.sin(race.time * 26) < 0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(car.x, car.y);
  ctx.rotate(car.a);
  ctx.beginPath();
  ctx.ellipse(0, 0, car.def.shape.len * 0.62 + 5, car.def.shape.wid * 0.85 + 8, 0, 0, TAU);
  ctx.fillStyle = `rgba(${GOLD},${(0.09 + 0.38 * hit).toFixed(3)})`;
  ctx.fill();
  ctx.lineWidth = 2.2 + 2.4 * hit;
  ctx.setLineDash([17, 6]);
  ctx.lineDashOffset = -race.time * 42;
  ctx.strokeStyle = `rgba(${GOLD},${((ending ? 0.18 : 0.62) + 0.38 * hit).toFixed(3)})`;
  ctx.stroke();
  ctx.restore();
}

// Balas que doblan: cuatro arcos que se cierran sobre el auto al que le va a tirar; en rojo, ya está tirando.
function reticle(ctx, race, car) {
  const o = race.carById.get(car.lockOn);
  if (!o || o.wrecked || o.gone) return;
  const k = clamp(car.lock / LOCK, 0, 1), rgb = car.lock > 0 ? CYAN : RED, r = 34 + 46 * k;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(o.x, o.y);
  ctx.rotate(race.time * 1.7 + k * 2);
  ctx.strokeStyle = `rgba(${rgb},0.95)`;
  ctx.lineWidth = 4;
  for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.arc(0, 0, r, (q * TAU) / 4 + 0.32, ((q + 1) * TAU) / 4 - 0.32); ctx.stroke(); }
  ctx.lineWidth = 2;
  for (let q = 0; q < 4; q++) { ctx.rotate(TAU / 4); ctx.beginPath(); ctx.moveTo(r + 7, 0); ctx.lineTo(r - 9, 0); ctx.stroke(); }
  ctx.restore();
}

// ---------------- en el tablero ----------------

// La barra de arriba: nombre, chapa y poder. Devuelve desde dónde se puede escribir abajo.
export function drawBossBar(ctx, race, w) {
  const b = race.boss;
  if (!b || b.gone || b === race.player) return 34;
  const own = powersOf(b), on = armored(b) && !b.wrecked, talks = own.length > 0 && !b.wrecked;
  const bw = Math.min(460, w - 520), x = w / 2 - bw / 2;
  race.panel(ctx, x - 12, 12, bw + 24, talks ? 74 : 52);
  ctx.textAlign = 'center';
  ctx.font = hud(18);
  ctx.fillStyle = b.wrecked ? '#6b6b7a' : '#ff6b5f';
  ctx.fillText(b.wrecked ? `${b.name.toUpperCase()} · DESTRUIDO` : `JEFE: ${b.name.toUpperCase()} · ${b.def.name.toUpperCase()}`, w / 2, 32);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(x, 40, bw, 12);
  const g = ctx.createLinearGradient(x, 0, x + bw, 0);
  g.addColorStop(0, on ? '#8a5a12' : '#8b0000');
  g.addColorStop(1, on ? '#ffd36b' : '#ff3b2f');
  ctx.fillStyle = g;
  ctx.fillRect(x, 40, bw * clamp(b.hp / b.maxHp, 0, 1), 12);
  if (talks) {
    const flash = on && b.clank > 0;
    ctx.font = hud(16);
    ctx.fillStyle = flash ? '#ffffff' : on ? '#ffd36b' : '#f6ead2';
    ctx.fillText(isTank(b) ? 'INDESTRUCTIBLE: SOLO SE LE GANA LLEGANDO ANTES'
      : !hasAll(b) ? `PODER: ${POWERS[own[0]].name.toUpperCase()}`
        : on ? 'CORAZA PRENDIDA: NO GASTES BALAS' : 'SIN CORAZA: ¡TIRALE AHORA!', w / 2, 74);
  }
  return talks ? 108 : 86;
}

// Mientras se arma la grilla: qué poder tiene y cómo se le gana.
export function drawBriefing(ctx, race, w, h) {
  const b = race.boss;
  if (!b || b === race.player || !powersOf(b).length) return;
  const one = hasAll(b) ? null : POWERS[powersOf(b)[0]];
  const title = one ? `${b.name.toUpperCase()} · ${one.name.toUpperCase()}` : `${b.name.toUpperCase()} · TIENE TODOS LOS PODERES`;
  const tip = one ? one.tip : 'La coraza dorada se le prende y se le apaga: tirale cuando no la tenga, y esquivá todo lo demás.';
  ctx.textAlign = 'center';
  ctx.font = hud(24, 800);
  const y = h * 0.66, tw = ctx.measureText(title).width;
  ctx.font = uif(17, 600);
  const bw = Math.max(tw, ctx.measureText(tip).width) + 44;
  ctx.fillStyle = 'rgba(38,10,8,0.88)';
  ctx.fillRect(w / 2 - bw / 2, y - 28, bw, 66);
  ctx.fillStyle = '#ff5a4f';
  ctx.fillRect(w / 2 - bw / 2, y - 28, 5, 66);
  ctx.font = hud(24, 800);
  ctx.fillText(title, w / 2, y);
  ctx.font = uif(17, 600);
  ctx.fillStyle = '#f6ead2';
  ctx.fillText(tip, w / 2, y + 25);
}

// Si el jefe no está en pantalla: para qué lado anda y a cuánto lo tenés.
export function drawBossArrow(ctx, race, left, top, z, W, H) {
  const b = race.boss, p = race.player;
  if (!b || !p || b === p || race.phase !== 'racing' || b.gone || b.wrecked || b.finished || p.wrecked || p.finished) return;
  const x = (b.x - left) * z, y = (b.y - top) * z;
  if (x > 10 && x < W - 10 && y > 10 && y < H - 10) return;
  const s = clamp(Math.min(W / 1280, H / 760), 0.55, 1.25), dx = x - W / 2, dy = y - H / 2;
  const k = Math.min((W / 2 - 262 * s) / Math.max(1, Math.abs(dx)), (H / 2 - 150 * s) / Math.max(1, Math.abs(dy)));
  const gap = b.dist - p.dist, near = Math.abs(gap) < 420, pulse = near ? 1 + 0.16 * Math.sin(race.time * 13) : 1;
  ctx.save();
  ctx.translate(W / 2 + dx * k, H / 2 + dy * k);
  ctx.scale(s, s);
  ctx.save();
  ctx.rotate(Math.atan2(dy, dx));
  ctx.scale(pulse, pulse);
  ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-9, -14); ctx.lineTo(-3, 0); ctx.lineTo(-9, 14); ctx.closePath();
  ctx.fillStyle = near ? '#ff4a3d' : '#d8483e';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.stroke();
  ctx.restore();
  const label = `♛ ${Math.round(Math.abs(gap) * METERS)} m ${gap > 0 ? 'adelante' : 'atrás'}`;
  ctx.font = uif(15, 700);
  ctx.textAlign = 'center';
  const ly = dy > 0 && Math.abs(dy) * (W / H) > Math.abs(dx) ? -24 : 34;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillText(label, 1, ly + 1);
  ctx.fillStyle = '#ff8a7d';
  ctx.fillText(label, 0, ly);
  ctx.restore();
}
