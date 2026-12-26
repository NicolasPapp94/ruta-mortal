// Ambientación de pista: banderas que flamean, carteles junto al muro y pintadas en el asfalto.
import { TAU, roundRect, mod } from './util.js';
import { has, drawPropBox } from './assets.js';

const WT = 14;
const FW = 30, FH = 19; // tamaño de la bandera en el mundo
const SPR = 3;          // resolución del sprite de cada bandera

// ---------- banderas ----------

const DESIGNS = {
  // Argentina: celeste, blanco y celeste con el Sol de Mayo.
  arg(c, w, h) {
    c.fillStyle = '#74acdf'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.fillRect(0, h / 3, w, h / 3);
    c.fillStyle = '#f6b40e';
    c.beginPath(); c.arc(w / 2, h / 2, h * 0.11, 0, TAU); c.fill();
    c.strokeStyle = '#f6b40e';
    c.lineWidth = h * 0.025;
    c.beginPath();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU, r0 = h * 0.12, r1 = h * (k % 2 ? 0.15 : 0.17);
      c.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0);
      c.lineTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1);
    }
    c.stroke();
  },
  // Boca: azul con la franja amarilla.
  boca(c, w, h) {
    c.fillStyle = '#0a3d91'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f2c230'; c.fillRect(0, h * 0.36, w, h * 0.28);
  },
  // River: blanca con la banda roja cruzada.
  river(c, w, h) {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d4202c';
    c.beginPath();
    c.moveTo(0, h * 0.78); c.lineTo(w * 0.72, 0); c.lineTo(w, 0); c.lineTo(w, h * 0.22);
    c.lineTo(w * 0.28, h); c.lineTo(0, h);
    c.closePath();
    c.fill();
  },
  // Rosario Central: azul y amarillo.
  central(c, w, h) {
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#f2c230' : '#0d3b8c'; c.fillRect((i * w) / 6, 0, w / 6 + 0.5, h); }
  },
  // Newell's: mitad roja y mitad negra.
  newells(c, w, h) {
    c.fillStyle = '#d0101b'; c.fillRect(0, 0, w / 2, h);
    c.fillStyle = '#151515'; c.fillRect(w / 2, 0, w / 2, h);
  },
  // Racing: bastones celestes y blancos.
  racing(c, w, h) {
    for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#7cc0e8'; c.fillRect((i * w) / 7, 0, w / 7 + 0.5, h); }
  },
  // Independiente: roja.
  independiente(c, w, h) {
    c.fillStyle = '#c8102e'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(0, h * 0.44, w, h * 0.12);
  },
  // Los colores del cerro de Purmamarca.
  colores(c, w, h) {
    const cols = ['#b5452f', '#d69a3c', '#e0b97a', '#d78b8b', '#6f8f5a', '#8a5a8c', '#e8dccb'];
    cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, (i * h) / cols.length, w, h / cols.length + 0.5); });
  },
};

const flagCache = new Map();
function flagSprite(design) {
  let cv = flagCache.get(design);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = FW * SPR;
  cv.height = FH * SPR;
  const c = cv.getContext('2d');
  (DESIGNS[design] || DESIGNS.arg)(c, cv.width, cv.height);
  flagCache.set(design, cv);
  return cv;
}

// Dibuja una bandera flameando: el paño se corta en tiras que ondulan con el tiempo.
export function drawFlag(ctx, f, time) {
  const spr = flagSprite(f.design);
  const slices = 8, sw = FW / slices;
  ctx.save();
  ctx.translate(f.x, f.y);
  // sombra del mástil y del paño
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.arc(4, 5, 2.4, 0, TAU); ctx.fill();
  ctx.rotate(f.a);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(4, -FH / 2 + 7, FW, FH);
  for (let i = 0; i < slices; i++) {
    const t = i / (slices - 1);
    const wave = Math.sin(time * 5.5 + f.phase + i * 0.75) * 2.2 * t;
    const sx = (i * spr.width) / slices;
    ctx.drawImage(spr, sx, 0, spr.width / slices + 1, spr.height, i * sw, -FH / 2 + wave, sw + 0.35, FH);
    const shadeAmt = Math.cos(time * 5.5 + f.phase + i * 0.75) * 0.14 * t;
    ctx.fillStyle = shadeAmt > 0 ? `rgba(255,255,255,${shadeAmt})` : `rgba(0,0,0,${-shadeAmt * 1.4})`;
    ctx.fillRect(i * sw, -FH / 2 + wave, sw + 0.35, FH);
  }
  ctx.restore();
  ctx.fillStyle = '#d9dde1';
  ctx.beginPath(); ctx.arc(f.x, f.y, 2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6e747a';
  ctx.beginPath(); ctx.arc(f.x, f.y, 1, 0, TAU); ctx.fill();
}

// Banderas a lo largo de los muros, con el paño hacia atrás (como si las moviera el viento de los autos).
export function flagsAlongTrack(env, deco, every = 430) {
  const { tr, placed } = env;
  const out = [];
  if (!deco?.flags?.length) return out;
  const k = Math.round(every / tr.step);
  let side = 1, n = 0;
  for (let i = Math.round(260 / tr.step); i < tr.n - Math.round(160 / tr.step); i += k) {
    side = -side;
    const off = side * (tr.wallDist + WT + 30);
    const x = tr.xs[i] + tr.nx[i] * off, y = tr.ys[i] + tr.ny[i] * off;
    if (x < 30 || y < 30 || x > env.limit.x || y > env.limit.y) continue;
    if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < pr + 8)) continue;
    out.push({ x, y, a: Math.atan2(-tr.ty[i], -tr.tx[i]), design: deco.flags[n++ % deco.flags.length], phase: i * 0.37 });
    placed.push([x, y, 10]);
  }
  return out;
}

// Banderas alrededor de cada monumento.
export function flagsAround(spots, deco) {
  const out = [];
  if (!deco?.flags?.length) return out;
  let n = 0;
  for (const s of spots) {
    for (const [u, v] of [[-0.62, -0.62], [0.62, -0.62], [0, -0.82]]) {
      out.push({ x: s.x + u * s.r, y: s.y + v * s.r, a: 0.35, design: deco.flags[n++ % deco.flags.length], phase: n * 1.3 });
    }
  }
  return out;
}

// ---------- carteles ----------

function bannerAt(ctx, x, y, ang, b) {
  ctx.font = '800 19px "Barlow Condensed", "Arial Narrow", sans-serif';
  const w = Math.ceil(ctx.measureText(b.text).width) + 30, h = 24;
  // que el texto se lea de izquierda a derecha en pantalla
  if (Math.cos(ang) < 0) ang += Math.PI;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-w / 2 + 5, -h / 2 + 6, w, h);
  ctx.fillStyle = b.bg;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  if (b.band) {
    ctx.fillStyle = b.band;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(-w / 2, -h / 2, w, 3);
    ctx.fillRect(-w / 2, h / 2 - 3, w, 3);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath(); ctx.arc(-w / 2 + 4, 0, 2.5, 0, TAU); ctx.arc(w / 2 - 4, 0, 2.5, 0, TAU); ctx.fill();
  ctx.fillStyle = b.fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.text, 0, 1);
  ctx.restore();
  return w;
}

// Carteles en las rectas, del lado de afuera del muro, alternando lados.
export function placeBanners(ctx, env, deco, every = 760) {
  const { tr, placed } = env;
  if (!deco?.banners?.length) return;
  const straight = (i) => {
    let s = 0;
    for (let k = -14; k <= 14; k += 2) s += Math.abs(tr.curv[(i + k + tr.n) % tr.n]);
    return s < 0.06;
  };
  const k = Math.round(every / tr.step);
  let side = 1, n = 0;
  for (let i = Math.round(420 / tr.step); i < tr.n - Math.round(300 / tr.step); i += 6) {
    if (!straight(i)) continue;
    side = -side;
    const off = side * (tr.wallDist + WT + 17);
    const x = tr.xs[i] + tr.nx[i] * off, y = tr.ys[i] + tr.ny[i] * off;
    if (x < 150 || y < 40 || x > env.limit.x - 20 || y > env.limit.y - 20) continue;
    const ang = Math.atan2(tr.ty[i], tr.tx[i]);
    const w = bannerAt(ctx, x, y, ang, deco.banners[n++ % deco.banners.length]);
    for (let t = -w / 2; t <= w / 2; t += 20) placed.push([x + Math.cos(ang) * t, y + Math.sin(ang) * t, 14]);
    i += k;
  }
}

// ---------- pintadas en el asfalto ----------

export function paintRoad(ctx, tr, deco) {
  const hw = tr.halfW;
  // la recta más larga (lejos de la largada) para las pintadas
  let best = -1, bestScore = Infinity;
  const minI = Math.round(700 / tr.step), maxI = tr.n - Math.round(500 / tr.step);
  for (let i = minI; i < maxI; i += 4) {
    let s = 0;
    for (let k = -40; k <= 40; k += 3) s += Math.abs(tr.curv[mod(i + k, tr.n)]);
    if (s < bestScore) { bestScore = s; best = i; }
  }
  if (best < 0) return;
  // bandera argentina pintada a lo ancho, un poco antes del nombre
  const fi = mod(best - Math.round(230 / tr.step), tr.n);
  ctx.save();
  ctx.translate(tr.xs[fi], tr.ys[fi]);
  ctx.rotate(Math.atan2(tr.ty[fi], tr.tx[fi]));
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#74acdf';
  ctx.fillRect(-45, -hw + 6, 90, 2 * hw - 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-45, -(hw - 6) / 3, 90, (2 * (hw - 6)) / 3);
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#f6b40e';
  ctx.beginPath(); ctx.arc(0, 0, hw * 0.14, 0, TAU); ctx.fill();
  ctx.restore();
  // nombre del lugar
  if (!deco?.painted) return;
  let ang = Math.atan2(tr.ty[best], tr.tx[best]);
  if (Math.cos(ang) < 0) ang += Math.PI;
  ctx.save();
  ctx.translate(tr.xs[best], tr.ys[best]);
  ctx.rotate(ang);
  ctx.font = `italic 900 ${Math.round(hw * 0.6)}px "Sansita", Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillText(deco.painted, 0, 2);
  ctx.restore();
}

// ---------- tribuna con hinchas ----------

export function fanStand(ctx, env, colors) {
  const { tr, grid, rng, placed } = env;
  const iStart = tr.indexAt(-80);
  for (const side of [1, -1]) {
    const off = side * (tr.wallDist + WT + 78);
    const cx = tr.xs[iStart] + tr.nx[iStart] * off, cy = tr.ys[iStart] + tr.ny[iStart] * off;
    const ang = Math.atan2(tr.ty[iStart], tr.tx[iStart]);
    const len = 420, dep = 96;
    let ok = true;
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [-0.5, 0], [0.5, 0]]) {
      const px = cx + (Math.cos(ang) * u * len) / 2 - (Math.sin(ang) * v * dep) / 2;
      const py = cy + (Math.sin(ang) * u * len) / 2 + (Math.cos(ang) * v * dep) / 2;
      if (grid.at(px, py) < tr.wallDist + WT + 20 || px > env.limit.x || py > env.limit.y || px < 0 || py < 0) ok = false;
    }
    if (!ok || placed.some(([px, py, pr]) => Math.hypot(px - cx, py - cy) < pr + len / 2 - 40)) continue;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    if (has('deco/tribuna')) {
      // la tribuna mira hacia la pista: del lado de abajo de la imagen están las primeras filas
      const seg = len / 3;
      for (const u of [-1, 0, 1]) drawPropBox(ctx, 'deco/tribuna', u * seg, 0, seg + 1, dep, side > 0 ? Math.PI : 0, u === 0 ? 0.35 : 0.35, 9);
      ctx.restore();
      placed.push([cx, cy, len / 2]);
      const flags = [];
      for (const u of [-0.4, -0.13, 0.13, 0.4]) {
        const bx = cx + Math.cos(ang) * u * len - Math.sin(ang) * side * dep * 0.42;
        const by = cy + Math.sin(ang) * u * len + Math.cos(ang) * side * dep * 0.42;
        flags.push({ x: bx, y: by, a: ang + Math.PI, phase: u * 9 });
      }
      return flags;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-len / 2 + 8, -dep / 2 + 10, len, dep);
    ctx.fillStyle = '#7d7f86';
    ctx.fillRect(-len / 2, -dep / 2, len, dep);
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const y = -dep / 2 + 8 + r * ((dep - 16) / rows);
      ctx.fillStyle = r % 2 ? '#9a9ca3' : '#8b8d94';
      ctx.fillRect(-len / 2 + 6, y, len - 12, (dep - 16) / rows - 2);
      for (let x = -len / 2 + 12; x < len / 2 - 10; x += 6.5) {
        if (rng() < 0.82) {
          ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
          ctx.beginPath(); ctx.arc(x, y + 6, 2.6, 0, TAU); ctx.fill();
        }
      }
    }
    // trapo gigante colgado al frente de la tribuna
    ctx.fillStyle = colors[0];
    roundRect(ctx, -90, side * (dep / 2) - (side > 0 ? 9 : 0), 180, 9, 2);
    ctx.fill();
    ctx.fillStyle = colors[1 % colors.length];
    ctx.fillRect(-90, side * (dep / 2) - (side > 0 ? 6 : -3), 180, 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-len / 2, -dep / 2, len, dep);
    ctx.restore();
    placed.push([cx, cy, len / 2]);
    // banderas sobre la tribuna (del lado de atrás)
    const flags = [];
    for (const u of [-0.4, -0.13, 0.13, 0.4]) {
      const bx = cx + Math.cos(ang) * u * len - Math.sin(ang) * side * dep * 0.42;
      const by = cy + Math.sin(ang) * u * len + Math.cos(ang) * side * dep * 0.42;
      flags.push({ x: bx, y: by, a: ang + Math.PI, phase: u * 9 });
    }
    return flags;
  }
  return [];
}
