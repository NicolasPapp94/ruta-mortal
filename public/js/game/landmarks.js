// Monumentos y lugares argentinos vistos desde arriba. Se dibujan una vez en el fondo de la pista.
import { TAU, roundRect } from './util.js';
import { drawPropFit } from './assets.js';

const WT = 14;

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

// Cancha de fútbol con líneas (centrada en 0,0).
function pitch(ctx, w, h) {
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#3f8f3a' : '#4a9e42';
    ctx.fillRect(-w / 2 + (i * w) / 10, -h / 2, w / 10 + 0.5, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
  ctx.beginPath();
  ctx.moveTo(0, -h / 2 + 4); ctx.lineTo(0, h / 2 - 4);
  ctx.moveTo(14, 0); ctx.arc(0, 0, 14, 0, TAU);
  ctx.stroke();
  for (const s of [-1, 1]) {
    const bw = w * 0.15, bh = h * 0.55;
    ctx.strokeRect(s > 0 ? w / 2 - 4 - bw : -w / 2 + 4, -bh / 2, bw, bh);
  }
}

function crowd(ctx, rng, pathFn, colors, count) {
  for (let i = 0; i < count; i++) {
    const [x, y] = pathFn(rng());
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
  }
}

function shadowOf(ctx, draw, dx = 10, dy = 12) {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  draw();
  ctx.restore();
}

// ---------- monumentos ----------

// Imagen de cada monumento (si está, reemplaza al dibujo).
const ART = {
  planetario: 'lugares/planetario', monumental: 'lugares/monumental', bandera: 'lugares/monumento_bandera',
  sietecolores: 'lugares/siete_colores', bombonera: 'lugares/bombonera', obelisco: 'lugares/obelisco',
  cabildo: 'lugares/cabildo',
};

const LANDMARKS = {
  planetario: {
    name: 'PLANETARIO', w: 250, h: 180,
    draw(ctx, rng) {
      ctx.fillStyle = '#5aa0c8';
      ellipse(ctx, 40, 20, 90, 55);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ellipse(ctx, 30, 12, 60, 30);
      ctx.fillStyle = '#cfc8b8';
      ellipse(ctx, -55, -10, 72, 60);
      shadowOf(ctx, () => circle(ctx, -55, -10, 52));
      // patas
      ctx.fillStyle = '#7e8288';
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.5;
        ctx.save();
        ctx.translate(-55, -10);
        ctx.rotate(a);
        ctx.fillRect(30, -5, 34, 10);
        ctx.restore();
      }
      const g = ctx.createRadialGradient(-70, -26, 6, -55, -10, 52);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#a9b0b8');
      ctx.fillStyle = g;
      circle(ctx, -55, -10, 48);
      ctx.strokeStyle = 'rgba(70,75,85,0.45)';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 8; k++) {
        ctx.beginPath();
        ctx.ellipse(-55, -10, 48 * Math.abs(Math.cos((k / 8) * Math.PI)), 48, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#5d636b';
      ctx.beginPath(); ctx.arc(-55, -10, 50, 0, TAU); ctx.stroke();
    },
  },

  monumental: {
    name: 'EL MONUMENTAL', w: 360, h: 280, lights: [[-160, -120], [160, -120], [-160, 120], [160, 120]],
    draw(ctx, rng) {
      shadowOf(ctx, () => ellipse(ctx, 0, 0, 175, 135));
      ctx.fillStyle = '#8e9399';
      ellipse(ctx, 0, 0, 175, 135);
      // tribunas blancas con la banda roja
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, 166, 126, 0, 0, TAU);
      ctx.ellipse(0, 0, 118, 86, 0, 0, TAU);
      ctx.clip('evenodd');
      ctx.fillStyle = '#f4f4f4';
      ctx.fillRect(-180, -140, 360, 280);
      ctx.save();
      ctx.rotate(-0.55);
      ctx.fillStyle = '#d4202c';
      ctx.fillRect(-240, -26, 480, 52);
      ctx.restore();
      crowd(ctx, rng, (t) => {
        const a = t * TAU, r = 0.55 + rng() * 0.4;
        return [Math.cos(a) * (118 + 48 * r), Math.sin(a) * (86 + 40 * r)];
      }, ['rgba(212,32,44,0.7)', 'rgba(255,255,255,0.8)', 'rgba(40,40,40,0.5)'], 900);
      ctx.restore();
      // pista de atletismo y cancha
      ctx.fillStyle = '#b5543c';
      ellipse(ctx, 0, 0, 118, 86);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (const k of [0, 6, 12]) { ctx.beginPath(); ctx.ellipse(0, 0, 116 - k, 84 - k, 0, 0, TAU); ctx.stroke(); }
      pitch(ctx, 150, 96);
      ctx.fillStyle = '#2d2d2d';
      for (const [x, y] of this.lights) ctx.fillRect(x - 6, y - 6, 12, 12);
    },
  },

  bandera: {
    name: 'MONUMENTO A LA BANDERA', w: 340, h: 180,
    draw(ctx) {
      shadowOf(ctx, () => { roundRect(ctx, -165, -70, 330, 140, 10); ctx.fill(); });
      ctx.fillStyle = '#e4dccb';
      roundRect(ctx, -165, -70, 330, 140, 10);
      ctx.fill();
      // patio cívico
      ctx.fillStyle = '#cfc5ae';
      ctx.fillRect(-120, -32, 200, 64);
      ctx.strokeStyle = 'rgba(120,105,80,0.35)';
      ctx.lineWidth = 1;
      for (let x = -120; x <= 80; x += 16) { ctx.beginPath(); ctx.moveTo(x, -32); ctx.lineTo(x, 32); ctx.stroke(); }
      // propileo: columnas
      ctx.fillStyle = '#f2ede2';
      for (let y = -54; y <= 54; y += 12) ctx.fillRect(-150, y - 3, 14, 6);
      // torre (con su sombra larga)
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.moveTo(110, -22); ctx.lineTo(160, 40); ctx.lineTo(160, 62); ctx.lineTo(110, 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f5f1e8';
      ctx.fillRect(90, -24, 46, 48);
      ctx.fillStyle = '#d9d2c2';
      ctx.fillRect(90, -24, 23, 48);
      // llama votiva
      ctx.fillStyle = '#ff9a1f';
      circle(ctx, -40, 0, 5);
      // la bandera
      ctx.fillStyle = '#555';
      ctx.fillRect(40, -66, 3, 34);
      ctx.fillStyle = '#74acdf';
      ctx.fillRect(43, -66, 54, 10);
      ctx.fillRect(43, -46, 54, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(43, -56, 54, 10);
      ctx.fillStyle = '#f6b40e';
      circle(ctx, 70, -51, 3.5);
    },
  },

  sietecolores: {
    name: 'CERRO DE LOS SIETE COLORES', w: 560, h: 380,
    draw(ctx, rng) {
      const pts = [];
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TAU;
        const r = 0.82 + rng() * 0.18;
        pts.push([Math.cos(a) * 270 * r, Math.sin(a) * 180 * r]);
      }
      const shape = () => {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
      };
      shadowOf(ctx, () => { shape(); ctx.fill(); }, 18, 22);
      ctx.save();
      shape();
      ctx.clip();
      const bands = ['#7b4a33', '#b5452f', '#d69a3c', '#e0b97a', '#d78b8b', '#6f8f5a', '#8a5a8c', '#c9714a', '#e8dccb'];
      ctx.rotate(0.5);
      let y = -340;
      let k = 0;
      while (y < 340) {
        const h = 22 + rng() * 34;
        ctx.fillStyle = bands[k % bands.length];
        ctx.beginPath();
        ctx.moveTo(-420, y);
        for (let x = -420; x <= 420; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.02 + k) * 8);
        for (let x = 420; x >= -420; x -= 40) ctx.lineTo(x, y + h + Math.sin(x * 0.02 + k + 1) * 8);
        ctx.closePath();
        ctx.fill();
        y += h;
        k++;
      }
      ctx.restore();
      // sombreado de las laderas
      ctx.save();
      shape();
      ctx.clip();
      const g = ctx.createLinearGradient(-270, -180, 270, 180);
      g.addColorStop(0, 'rgba(255,255,255,0.18)');
      g.addColorStop(0.5, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(-300, -200, 600, 400);
      ctx.strokeStyle = 'rgba(40,20,10,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-230, 40); ctx.quadraticCurveTo(-40, -30, 220, -20);
      ctx.stroke();
      ctx.restore();
    },
  },

  bombonera: {
    name: 'LA BOMBONERA', w: 330, h: 250, lights: [[-150, -110], [150, -110], [-150, 110], [150, 110]],
    draw(ctx, rng) {
      // forma de D: tres lados curvos y uno recto (el de los palcos)
      const D = (s) => {
        ctx.beginPath();
        ctx.moveTo(150 * s, -115 * s);
        ctx.lineTo(150 * s, 115 * s);
        ctx.lineTo(-40 * s, 115 * s);
        ctx.bezierCurveTo(-175 * s, 115 * s, -175 * s, -115 * s, -40 * s, -115 * s);
        ctx.closePath();
      };
      shadowOf(ctx, () => { D(1); ctx.fill(); });
      ctx.fillStyle = '#123a7a';
      D(1);
      ctx.fill();
      ctx.save();
      D(0.93);
      ctx.clip();
      ctx.fillStyle = '#0a3d91';
      ctx.fillRect(-200, -150, 400, 300);
      ctx.fillStyle = '#f2c230';
      ctx.fillRect(-200, -12, 400, 24);
      crowd(ctx, rng, () => [-160 + rng() * 300, -110 + rng() * 220], ['rgba(242,194,48,0.8)', 'rgba(10,61,145,0.9)', 'rgba(255,255,255,0.5)'], 700);
      ctx.restore();
      // palcos
      ctx.fillStyle = '#d9dde2';
      ctx.fillRect(122, -112, 28, 224);
      ctx.fillStyle = '#5a6a80';
      for (let y = -104; y < 104; y += 10) ctx.fillRect(127, y, 18, 5);
      // cancha
      ctx.fillStyle = '#3f8f3a';
      ctx.fillRect(-100, -70, 200, 140);
      pitch(ctx, 180, 120);
      ctx.fillStyle = '#2d2d2d';
      for (const [x, y] of this.lights) ctx.fillRect(x - 6, y - 6, 12, 12);
    },
  },

  obelisco: {
    name: 'OBELISCO', w: 240, h: 160, lights: [[-30, 0], [30, 0], [0, -26], [0, 26]],
    draw(ctx) {
      ctx.fillStyle = '#5c9a48';
      ellipse(ctx, 0, 0, 115, 72);
      ctx.strokeStyle = '#d8d2c4';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(0, 0, 80, 48, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-115, 0); ctx.lineTo(115, 0); ctx.moveTo(0, -72); ctx.lineTo(0, 72); ctx.stroke();
      // sombra larga del obelisco
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.moveTo(-9, 9); ctx.lineTo(9, -9); ctx.lineTo(110, 70); ctx.lineTo(104, 76);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f3f0e8';
      ctx.fillRect(-13, -13, 26, 26);
      ctx.fillStyle = '#d6d0c2';
      ctx.beginPath(); ctx.moveTo(-13, 13); ctx.lineTo(0, 0); ctx.lineTo(13, 13); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(13, -13); ctx.lineTo(0, 0); ctx.lineTo(13, 13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(-13, -13); ctx.lineTo(0, 0); ctx.lineTo(13, -13); ctx.closePath(); ctx.fill();
    },
  },

  cabildo: {
    name: 'CABILDO · PLAZA DE MAYO', w: 400, h: 240,
    draw(ctx, rng) {
      // plaza
      ctx.fillStyle = '#d2cab9';
      ctx.fillRect(-195, -110, 390, 220);
      ctx.fillStyle = '#5c9a48';
      for (const [x, y] of [[-110, -55], [30, -55], [-110, 20], [30, 20]]) ctx.fillRect(x, y, 80, 36);
      // palmeras
      for (const [x, y] of [[-125, -70], [125, -70], [-125, 70], [125, 70], [-60, -80], [60, 80]]) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        circle(ctx, x + 4, y + 5, 11);
        ctx.fillStyle = '#2f7a35';
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * TAU;
          ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 8, 3, a, 0, TAU); ctx.fill();
        }
      }
      // pirámide de mayo
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-4, 4, 18, 18);
      ctx.fillStyle = '#f4f1ea';
      ctx.fillRect(-9, -9, 18, 18);
      ctx.fillStyle = '#d7d1c3';
      ctx.beginPath(); ctx.moveTo(-9, 9); ctx.lineTo(0, 0); ctx.lineTo(9, 9); ctx.closePath(); ctx.fill();
      // cabildo (blanco, techo de tejas y torre)
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-182, -100, 70, 200);
      ctx.fillStyle = '#b5583a';
      ctx.fillRect(-190, -95, 64, 190);
      ctx.strokeStyle = 'rgba(80,30,15,0.45)';
      ctx.lineWidth = 1.5;
      for (let y = -92; y < 95; y += 6) { ctx.beginPath(); ctx.moveTo(-190, y); ctx.lineTo(-126, y); ctx.stroke(); }
      ctx.fillStyle = '#f5f2ea';
      ctx.fillRect(-128, -95, 10, 190);
      ctx.fillStyle = '#8a8170';
      for (let y = -88; y < 90; y += 14) ctx.fillRect(-126, y, 6, 8);
      ctx.fillStyle = '#f5f2ea';
      ctx.fillRect(-176, -16, 34, 32);
      ctx.fillStyle = '#c9c2b2';
      circle(ctx, -159, 0, 9);
      // casa rosada
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(140, -92, 66, 196);
      ctx.fillStyle = '#e6a2a0';
      ctx.fillRect(132, -100, 62, 200);
      ctx.fillStyle = '#c98785';
      ctx.fillRect(148, -60, 30, 120);
      ctx.fillStyle = '#74acdf';
      ctx.fillRect(150, -98, 16, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(150, -94, 16, 3);
    },
  },
};

// Busca un lugar libre cerca de la pista (para que se vea mientras corrés).
function findSpot(env, radius) {
  const { tr, grid, rng, placed, limit } = env;
  const need = tr.wallDist + WT + radius + 24;
  const tries = [[need, need + 160], [need, need + 500], [need, Infinity]];
  for (const [lo, hi] of tries) {
    const cands = [];
    for (let gy = 0; gy < grid.gh; gy += 2) {
      for (let gx = 0; gx < grid.gw; gx += 2) {
        const x = (gx + 0.5) * grid.cell, y = (gy + 0.5) * grid.cell;
        if (x < radius + 20 || y < radius + 20 || x > tr.width - radius - 20 || y > tr.height - radius - 20) continue;
        if (x + radius > limit.x || y + radius > limit.y) continue;
        const d = grid.at(x, y);
        if (d < lo || d > hi) continue;
        if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < pr + radius)) continue;
        cands.push([x, y]);
      }
    }
    if (cands.length) return cands[Math.floor(rng() * cands.length)];
  }
  return null;
}

function sign(ctx, text, x, y) {
  ctx.font = '800 22px "Barlow Condensed", "Arial Narrow", sans-serif';
  const w = ctx.measureText(text).width + 24;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x - w / 2 + 3, y - 15 + 4, w, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#1f3b63';
  roundRect(ctx, x - w / 2, y - 15, w, 30, 6);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  roundRect(ctx, x - w / 2 + 3, y - 12, w - 6, 24, 4);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

// Dibuja los monumentos de la pista y devuelve sus luces para la noche.
export function placeLandmarks(ctx, env, ids = []) {
  const lights = [];
  for (const id of ids) {
    const lm = LANDMARKS[id];
    if (!lm) continue;
    const radius = Math.hypot(lm.w, lm.h) / 2;
    const spot = findSpot(env, radius);
    if (!spot) continue;
    const [x, y] = spot;
    const i = env.tr.nearestGlobal(x, y);
    let ang = Math.atan2(env.tr.ty[i], env.tr.tx[i]);
    if (env.tr.def.type === 'poly') ang = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    if (!ART[id] || !drawPropFit(ctx, ART[id], 0, 0, lm.w * 1.25, lm.h * 1.25)) lm.draw(ctx, env.rng);
    ctx.restore();
    for (const [lx, ly] of lm.lights || []) {
      lights.push({ x: x + lx * Math.cos(ang) - ly * Math.sin(ang), y: y + lx * Math.sin(ang) + ly * Math.cos(ang), r: 260 });
    }
    lights.push({ x, y, r: radius * 0.9 });
    sign(ctx, lm.name, x, y + Math.min(lm.h, lm.w) * 0.5 + 26);
    env.placed.push([x, y, radius]);
    env.spots?.push({ id, x, y, r: radius });
  }
  return lights;
}
