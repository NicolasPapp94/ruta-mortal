// Luces de la noche y gotas de lluvia, dibujadas una sola vez y guardadas como imágenes.
// Calcular un degradé por cada farol, faro y bala (o trazar 500 rayitas de lluvia) en cada cuadro es carísimo a
// pantalla completa: copiar una imagen ya hecha no cuesta casi nada y se ve igual.
import { TAU } from './util.js';

const cache = new Map();
function sprite(key, w, h, paint) {
  if (!cache.has(key)) {
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(w);
    cv.height = Math.ceil(h);
    paint(cv.getContext('2d'));
    cache.set(key, cv);
  }
  return cache.get(key);
}

const GLOW = 128;
// Resplandor redondo de radio r: fuerte en el medio y nada en el borde. rgb: '255,190,90'.
export function glow(ctx, rgb, x, y, r, alpha) {
  const s = sprite(`g${rgb}`, GLOW, GLOW, (g) => {
    const c = GLOW / 2, gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, GLOW, GLOW);
  });
  ctx.globalAlpha = alpha;
  ctx.drawImage(s, x - r, y - r, 2 * r, 2 * r);
}

// Haz de los dos faros: un cono que sale de la trompa (x = nose) y se apaga a lo lejos. Con el contexto ya
// puesto en el lugar y el ángulo del auto.
const BEAM = { w: 400, h: 312 };
export function beam(ctx, rgb, nose, alpha) {
  const s = sprite(`b${rgb}`, BEAM.w, BEAM.h, (g) => {
    g.translate(0, BEAM.h / 2);
    const gr = g.createRadialGradient(0, 0, 6, 0, 0, 335);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, -7);
    g.lineTo(335, -148);
    g.quadraticCurveTo(385, 0, 335, 148);
    g.lineTo(0, 7);
    g.closePath();
    g.fill();
  });
  ctx.globalAlpha = alpha;
  ctx.drawImage(s, nose, -BEAM.h / 2);
}

// Lluvia: una hoja con la rayita que cae y los cuadros del aro que se abre cuando la gota pica en el piso.
const RINGS = 8, CELL = 20, K = 2; // celdas de 20 px, al doble de resolución
const sheet = (rgb, drop, ring) => sprite(`l${rgb}${drop}`, (RINGS + 1) * CELL * K, 28 * K, (g) => {
  g.scale(K, K);
  g.lineCap = 'round';
  g.strokeStyle = `rgba(${rgb},${drop})`;
  g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(4, 25); g.lineTo(9, 3); g.stroke();
  g.lineWidth = 1;
  for (let k = 0; k < RINGS; k++) {
    const t = (k + 0.5) / RINGS, r = 1 + t * 7;
    g.strokeStyle = `rgba(${rgb},${(ring * (1.25 - t * 0.8)).toFixed(3)})`;
    g.beginPath(); g.ellipse((k + 1.5) * CELL, 14, r, r * 0.6, 0, 0, TAU); g.stroke();
  }
});

// La hoja que toca según la hora, con sus dos dibujos: la rayita (punta de abajo en x, y) y el aro (t de 0 a 1).
export function rainSprites(night) {
  const s = night ? sheet('170,200,235', 0.34, 0.26) : sheet('218,233,247', 0.46, 0.38);
  return {
    drop: (ctx, x, y, k) => ctx.drawImage(s, 0, 0, 14 * K, 28 * K, x - 4 * k, y - 25 * k, 14 * k, 28 * k),
    ring: (ctx, x, y, t, k) => ctx.drawImage(s, (1 + Math.min(RINGS - 1, Math.floor(t * RINGS))) * CELL * K, 4 * K, CELL * K, CELL * K, x - 10 * k, y - 10 * k, CELL * k, CELL * k),
  };
}
