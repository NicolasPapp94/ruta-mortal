// Sprites de autos dibujados por código, vistos desde arriba y mirando a la derecha (+x).
// Cada modelo tiene su propio dibujo con los rasgos que lo identifican.
import { TAU, shade, luminance, roundRect, parseHex } from './util.js';
import { drawImg } from './assets.js';

const SS = 4; // supermuestreo para que se vean nítidos con zoom
const SS_UI = 10; // en el taller y los menús se ven más grandes
const cache = new Map();

const CHROME = '#d7dce1';
const GLASS_A = '#1a2632';
const GLASS_B = '#3e566b';
const LIGHT = '#fff6d2';
const RED = '#d0201b';
const AMBER = '#f59f1c';

// ---------- autos con imagen propia ----------

// Autos que usan una imagen (vista de arriba, trompa para abajo, fondo transparente) en lugar
// del dibujo por código. box: recorte [x, y, ancho, alto] dentro de la imagen (si no, la imagen
// entera); cs: dónde termina el parabrisas, en unidades del auto; axles: eje delantero y trasero.
// Los autos del jugador son rojos: si el piloto elige otro color, se repinta sólo la chapa.
// Los jefes van siempre en su color.
const ART = {
  f147: { src: '/img/autos/f147.webp', box: [184, 108, 654, 1282], cs: 5.8, axles: [14.4, -12.5] },
};
for (const id of ['r12', 'falcon', 'torino', 'valiant', 'chevy', 'porsche', 'stratos', 'm1', 'countach', 'testarossa', 'f40']) {
  ART[id] = { src: `/img/autos/${id}.png` };
}

// Deja la imagen recortada, girada con la trompa hacia +x y al tamaño de trabajo.
function prepareArt(a, img, len) {
  const [bx, by, bw, bh] = a.box || [0, 0, img.naturalWidth, img.naturalHeight];
  a.len = len;
  a.wid = (len * bw) / bh;
  a.cs ??= len * 0.13;
  a.axles ??= [len * 0.31, -len * 0.29];
  const cv = document.createElement('canvas');
  cv.width = Math.round(a.len * SS_UI);
  cv.height = Math.round(a.wid * SS_UI);
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(cv.width / 2, cv.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.drawImage(img, bx, by, bw, bh, -cv.height / 2, -cv.width / 2, cv.height, cv.width);
  a.base = cv;
  a.tints = new Map();
  // qué tan roja es la chapa de esta imagen (para repintar parejo cualquier rojo)
  const d = ctx.getImageData(0, 0, cv.width, cv.height).data, reds = [];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (d[i + 3] > 200 && g - b <= r * 0.2 && r - Math.max(g, b) > 60) reds.push(r - Math.min(g, b));
  }
  reds.sort((x, y) => x - y);
  a.ref = reds.length ? reds[Math.floor(reds.length * 0.75)] : 208;
}

// Repinta la chapa: cada píxel rojo se separa en "cuánta pintura" y "cuánto brillo" y se
// rearma con el color pedido. Los giros (naranjas), los vidrios y los cromados quedan igual.
function tintArt(a, color) {
  let cv = a.tints.get(color);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = a.base.width;
  cv.height = a.base.height;
  const ctx = cv.getContext('2d');
  const im = a.base.getContext('2d').getImageData(0, 0, cv.width, cv.height), d = im.data;
  const [cr, cg, cb] = parseHex(color);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (!d[i + 3] || g - b > r * 0.2) continue;
    const mix = Math.min(1, (r - Math.max(g, b) - 8) / 30);
    if (mix <= 0) continue;
    const gloss = Math.min(g, b), paint = (r - gloss) / a.ref;
    d[i] = r + (Math.min(255, cr * paint + gloss) - r) * mix;
    d[i + 1] = g + (Math.min(255, cg * paint + gloss) - g) * mix;
    d[i + 2] = b + (Math.min(255, cb * paint + gloss) - b) * mix;
  }
  ctx.putImageData(im, 0, 0);
  a.tints.set(color, cv);
  return cv;
}

function drawArt(ctx, a, def, color, o) {
  // con ruedas mejoradas asoman cubiertas más anchas
  if (o.wheels >= 2) tires(ctx, a.axles[0], a.axles[1], def.shape.wid + 1.5, o);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(color === def.color ? a.base : tintArt(a, color), -a.len / 2, -a.wid / 2, a.len, a.wid);
  return a.cs;
}

// Carga las imágenes. Mientras tanto (o si alguna falla) se usa el dibujo por código.
export function loadCarArt(carsById) {
  return Promise.all(Object.entries(ART).map(async ([id, a]) => {
    try {
      const img = new Image();
      img.src = a.src;
      await img.decode();
      prepareArt(a, img, carsById[id].shape.len);
      for (const key of cache.keys()) if (key.startsWith(id + '|')) cache.delete(key);
    } catch { console.warn(`No se pudo cargar ${a.src}: se usa el dibujo por código`); }
  }));
}

// ---------- ayudas de dibujo ----------

// Forma simétrica a partir de medio perfil: puntos [x, y] desde la trompa (y = 0)
// por el lado derecho hasta la cola (y = 0). Las esquinas salen redondeadas.
function shape(ctx, half) {
  const loop = half.concat(half.slice(1, -1).reverse().map(([x, y]) => [x, -y]));
  const n = loop.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  ctx.beginPath();
  const m0 = mid(loop[n - 1], loop[0]);
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = loop[i], m = mid(p, loop[(i + 1) % n]);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
}

// Trapecio simétrico entre x0 (semiancho h0) y x1 (semiancho h1).
function trap(ctx, x0, h0, x1, h1) {
  ctx.beginPath();
  ctx.moveTo(x0, -h0); ctx.lineTo(x1, -h1); ctx.lineTo(x1, h1); ctx.lineTo(x0, h0);
  ctx.closePath();
}

function body(ctx, half, color, W) {
  const g = ctx.createLinearGradient(0, -W / 2, 0, W / 2);
  g.addColorStop(0, shade(color, -0.42));
  g.addColorStop(0.18, shade(color, -0.08));
  g.addColorStop(0.42, shade(color, 0.22));
  g.addColorStop(0.58, shade(color, 0.12));
  g.addColorStop(0.82, shade(color, -0.12));
  g.addColorStop(1, shade(color, -0.45));
  ctx.fillStyle = g;
  shape(ctx, half);
  ctx.fill();
  ctx.strokeStyle = shade(color, -0.65);
  ctx.lineWidth = 0.7;
  ctx.stroke();
}

function tires(ctx, fx, rx, W, o, rearWide = 0) {
  const tw = 7.2 + (o.wheels >= 2 ? 0.8 : 0);
  for (const [x, extra] of [[fx, 0], [rx, rearWide]]) {
    const th = 4.6 + extra + (o.wheels >= 2 ? 0.8 : 0);
    for (const sy of [-1, 1]) {
      const cy = sy * (W / 2 - th * 0.28);
      ctx.fillStyle = '#0d0d0d';
      roundRect(ctx, x - tw / 2, cy - th / 2, tw, th, 1.4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let k = -2; k <= 2; k++) ctx.fillRect(x + k * 1.3 - 0.25, cy - th / 2, 0.5, th);
      if (o.wheels >= 2) {
        ctx.fillStyle = '#a7adb3';
        ctx.fillRect(x - tw * 0.22, cy - th * 0.18, tw * 0.44, th * 0.36);
      }
    }
  }
}

function glass(ctx, x0, h0, x1, h1) {
  const g = ctx.createLinearGradient(x1, 0, x0, 0);
  g.addColorStop(0, GLASS_A);
  g.addColorStop(0.55, GLASS_B);
  g.addColorStop(1, '#22313f');
  ctx.fillStyle = g;
  trap(ctx, x0, h0, x1, h1);
  ctx.fill();
}

// Parabrisas con reflejo.
function windshield(ctx, x0, h0, x1, h1) {
  glass(ctx, x0, h0, x1, h1);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(x0 - 0.6, -h0 * 0.8); ctx.lineTo(x0 - 0.6, -h0 * 0.15);
  ctx.lineTo(x1 + 0.6, -h1 * 0.35); ctx.lineTo(x1 + 0.6, -h1 * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(x0 - 0.3, -h0 * 0.45); ctx.lineTo(x0 - 2.2, -h0 * 0.1);
  ctx.moveTo(x0 - 0.3, h0 * 0.25); ctx.lineTo(x0 - 2.2, h0 * 0.6);
  ctx.stroke();
}

function roof(ctx, x0, x1, h, color, r = 2.5) {
  const g = ctx.createLinearGradient(0, -h, 0, h);
  g.addColorStop(0, shade(color, -0.1));
  g.addColorStop(0.4, shade(color, 0.3));
  g.addColorStop(1, shade(color, -0.15));
  ctx.fillStyle = g;
  roundRect(ctx, x1, -h, x0 - x1, h * 2, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 0.5;
  ctx.stroke();
}

function mirrors(ctx, x, W) {
  ctx.fillStyle = '#1b1b1b';
  for (const sy of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x, sy * (W / 2 + 0.7), 1.3, 0.9, 0, 0, TAU);
    ctx.fill();
  }
}

function lampsRect(ctx, x, y0, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y0, w, h);
  ctx.fillRect(x, -y0 - h, w, h);
}

function roundLamp(ctx, x, y, r, ring = CHROME) {
  for (const sy of [-1, 1]) {
    ctx.fillStyle = ring;
    ctx.beginPath(); ctx.arc(x, sy * y, r + 0.45, 0, TAU); ctx.fill();
    ctx.fillStyle = LIGHT;
    ctx.beginPath(); ctx.arc(x, sy * y, r, 0, TAU); ctx.fill();
  }
}

function line(ctx, pts, color, w) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

// Línea cromada a lo largo de los costados.
function sideTrim(ctx, x0, x1, y, color = 'rgba(235,240,245,0.75)') {
  line(ctx, [[x0, y], [x1, y]], color, 0.6);
  line(ctx, [[x0, -y], [x1, -y]], color, 0.6);
}

// ---------- modelos ----------

const MODELS = {
  // Fiat 147: hatchback chiquito y cuadrado, paragolpes negros, portón trasero grande.
  f147(ctx, c, o) {
    const { color } = c;
    tires(ctx, 12.5, -13, 20, o);
    body(ctx, [[21, 0], [21, 7.6], [20.4, 9.3], [19, 10], [-19, 10], [-20.5, 9.4], [-21, 7.8], [-21, 0]], color, 20);
    ctx.fillStyle = '#202020';
    roundRect(ctx, 20.3, -8.8, 1.7, 17.6, 0.8); ctx.fill();
    roundRect(ctx, -22, -8.8, 1.7, 17.6, 0.8); ctx.fill();
    ctx.fillStyle = '#121212';
    ctx.fillRect(19.4, -5, 1, 10);
    lampsRect(ctx, 18.7, 5.2, 1.8, 3.4, LIGHT);
    ctx.fillStyle = CHROME;
    ctx.fillRect(19.6, -0.6, 0.8, 1.2);
    line(ctx, [[19, 5.6], [11.6, 6.1]], 'rgba(0,0,0,0.25)', 0.5);
    line(ctx, [[19, -5.6], [11.6, -6.1]], 'rgba(0,0,0,0.25)', 0.5);
    windshield(ctx, 11, 8.7, 6.6, 7.6);
    glass(ctx, 6.8, 8.3, -16.2, 8.4);
    roof(ctx, 6, -15, 7, color);
    glass(ctx, -15.4, 7.4, -18.9, 6.8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(-18.4, -5.6, 2.4, 4);
    lampsRect(ctx, -21, 5.4, 1.4, 3.8, RED);
    lampsRect(ctx, -21, 5.4, 1.4, 1.1, AMBER);
    mirrors(ctx, 10.6, 20);
    return 11;
  },

  // Renault 12: "línea flecha" con la trompa afinada, parrilla en U con faros rectangulares
  // y las famosas uñas en los paragolpes.
  r12(ctx, c, o) {
    const { color } = c;
    tires(ctx, 15.5, -15.5, 22, o);
    body(ctx, [[25, 0], [24.8, 4.5], [24, 8], [22.4, 10.2], [19, 11], [-18, 11], [-22.5, 10.6], [-24.5, 9.2], [-25, 6.5], [-25, 0]], color, 22);
    ctx.fillStyle = CHROME;
    roundRect(ctx, 24.3, -7.8, 1.2, 15.6, 0.6); ctx.fill();
    roundRect(ctx, -25.6, -8.4, 1.2, 16.8, 0.6); ctx.fill();
    for (const sy of [-1, 1]) {
      ctx.fillRect(24.6, sy * 3.2 - 0.7, 2.1, 1.4);
      ctx.fillRect(-26.6, sy * 3.6 - 0.7, 2.1, 1.4);
    }
    ctx.fillStyle = '#151515';
    ctx.fillRect(23.1, -7.4, 1.4, 14.8);
    lampsRect(ctx, 22.9, 4.7, 1.8, 3.2, LIGHT);
    ctx.fillStyle = CHROME;
    ctx.beginPath(); ctx.moveTo(24.6, 0); ctx.lineTo(23.8, 1.1); ctx.lineTo(23, 0); ctx.lineTo(23.8, -1.1); ctx.closePath(); ctx.fill();
    line(ctx, [[22.6, 2], [12.8, 3.2]], 'rgba(0,0,0,0.3)', 0.55);
    line(ctx, [[22.6, -2], [12.8, -3.2]], 'rgba(0,0,0,0.3)', 0.55);
    line(ctx, [[22.4, 0], [13, 0]], 'rgba(255,255,255,0.22)', 0.6);
    windshield(ctx, 12.6, 9.3, 7.2, 8.1);
    glass(ctx, 7.4, 8.6, -11.4, 8.6);
    roof(ctx, 6.6, -10.6, 7.5, color, 3);
    glass(ctx, -10.8, 7.8, -16.2, 6.6);
    line(ctx, [[-16.8, -8], [-16.8, 8]], 'rgba(0,0,0,0.3)', 0.5);
    lampsRect(ctx, -25, 5.2, 1.3, 4.8, RED);
    lampsRect(ctx, -25, 5.2, 1.3, 1.2, AMBER);
    sideTrim(ctx, -20, 20, 10.2);
    mirrors(ctx, 12.8, 22);
    return 12.6;
  },

  // Ford Falcon Futura: largo y cuadrado, techo vinílico negro, cuatro faros y barras verticales.
  falcon(ctx, c, o) {
    const { color } = c;
    tires(ctx, 18, -18, 25, o);
    body(ctx, [[28, 0], [28, 11], [27.4, 12.2], [26, 12.5], [-26, 12.5], [-27.5, 12.1], [-28, 11], [-28, 0]], color, 25);
    ctx.fillStyle = CHROME;
    roundRect(ctx, 27.6, -11.6, 1.3, 23.2, 0.6); ctx.fill();
    roundRect(ctx, -28.9, -11.6, 1.3, 23.2, 0.6); ctx.fill();
    ctx.fillStyle = '#151515';
    ctx.fillRect(26.3, -10.6, 1.4, 21.2);
    ctx.fillStyle = 'rgba(220,225,230,0.55)';
    for (let y = -5.5; y <= 5.5; y += 1.4) ctx.fillRect(26.4, y - 0.25, 1.2, 0.5);
    lampsRect(ctx, 26.3, 6.6, 1.6, 2, LIGHT);
    lampsRect(ctx, 26.3, 9.2, 1.6, 2, LIGHT);
    line(ctx, [[25.8, 10.4], [13.5, 10.6]], 'rgba(0,0,0,0.22)', 0.5);
    line(ctx, [[25.8, -10.4], [13.5, -10.6]], 'rgba(0,0,0,0.22)', 0.5);
    line(ctx, [[25.6, 1.1], [14, 1.1]], 'rgba(255,255,255,0.2)', 0.5);
    line(ctx, [[25.6, -1.1], [14, -1.1]], 'rgba(0,0,0,0.2)', 0.5);
    windshield(ctx, 13.6, 10.9, 8.1, 9.7);
    glass(ctx, 8.3, 10.1, -13.8, 10.1);
    // techo vinílico negro con su textura y el burlete cromado
    ctx.fillStyle = '#1c1c1f';
    roundRect(ctx, -13.2, -9.3, 20.8, 18.6, 2.4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 0.4;
    for (let x = -12; x < 7; x += 1.3) line(ctx, [[x, -8.8], [x + 0.6, 8.8]], 'rgba(255,255,255,0.05)', 0.4);
    ctx.strokeStyle = 'rgba(220,226,232,0.7)';
    ctx.lineWidth = 0.5;
    roundRect(ctx, -13.2, -9.3, 20.8, 18.6, 2.4); ctx.stroke();
    glass(ctx, -13.4, 9.5, -17.8, 8.8);
    line(ctx, [[-18.3, -10], [-18.3, 10]], 'rgba(0,0,0,0.25)', 0.5);
    ctx.fillStyle = CHROME;
    ctx.fillRect(-27.4, -9.8, 0.6, 19.6);
    lampsRect(ctx, -28, 5.3, 1.6, 6, RED);
    sideTrim(ctx, -25, 25, 12);
    mirrors(ctx, 14, 25);
    return 13.6;
  },

  // Chevrolet Chevy SS: cupé de capot largo, tomas de aire falsas, franja escorpión y panel trasero negro.
  chevy(ctx, c, o) {
    const { color } = c;
    tires(ctx, 17, -17, 24, o, 1.2);
    body(ctx, [[27.5, 0], [27.5, 9.6], [27, 11.2], [25.6, 12], [17, 12], [9, 11.5], [-5, 11.4], [-13, 12], [-24.5, 12], [-26.9, 11.3], [-27.5, 9.8], [-27.5, 0]], color, 24);
    ctx.fillStyle = CHROME;
    roundRect(ctx, 27.3, -10.6, 1, 21.2, 0.5); ctx.fill();
    ctx.fillStyle = '#131313';
    ctx.fillRect(26.2, -10.4, 1.3, 20.8);
    for (const sy of [-1, 1]) {
      ctx.fillStyle = CHROME;
      ctx.fillRect(26.1, sy > 0 ? 5.4 : -10.9, 1.8, 5.5);
    }
    roundLamp(ctx, 27, 6.8, 1.15, '#9ea4aa');
    roundLamp(ctx, 27, 9.5, 1.15, '#9ea4aa');
    ctx.fillStyle = '#c0262d';
    ctx.fillRect(26.5, -0.9, 0.8, 1.8);
    // capot con doble domo y las tomas de aire falsas
    for (const sy of [-1, 1]) {
      ctx.fillStyle = shade(color, 0.14);
      roundRect(ctx, 10, sy > 0 ? 1.5 : -5.6, 15, 4.1, 1.2);
      ctx.fill();
      ctx.fillStyle = '#0d0d0d';
      roundRect(ctx, 16.5, sy > 0 ? 2.4 : -4.6, 4.2, 2.2, 0.6);
      ctx.fill();
    }
    // franja escorpión negra sobre los guardabarros (con la "cola" curvada atrás)
    const stripe = luminance(color) < 0.18 ? 'rgba(240,240,240,0.92)' : 'rgba(15,15,15,0.92)';
    for (const sy of [-1, 1]) {
      ctx.fillStyle = stripe;
      ctx.beginPath();
      ctx.moveTo(25, sy * 8.6); ctx.lineTo(-17, sy * 8.6);
      ctx.quadraticCurveTo(-23, sy * 8.4, -24.5, sy * 5.5);
      ctx.lineTo(-23.2, sy * 5.2);
      ctx.quadraticCurveTo(-22, sy * 7.2, -17, sy * 7.2);
      ctx.lineTo(25, sy * 7.2);
      ctx.closePath();
      ctx.fill();
    }
    windshield(ctx, 9, 10.1, 4.2, 8.8);
    glass(ctx, 4.4, 9, -8.8, 8.6);
    roof(ctx, 3.8, -8.2, 8.3, color, 3);
    glass(ctx, -8.4, 7, -13, 6.2);
    ctx.fillStyle = '#141414';
    ctx.fillRect(-27.6, -10.6, 1.3, 21.2);
    lampsRect(ctx, -27.5, 4.2, 1.1, 6, RED);
    mirrors(ctx, 9.6, 24);
    return 9;
  },

  // Valiant IV: sedán grande de líneas rectas, parrilla cuadrada, capot larguísimo con
  // nervaduras, techo vinílico claro (Coronado) y la cola cromada con faros de lado a lado.
  valiant(ctx, c, o) {
    const { color } = c;
    tires(ctx, 18.2, -18.5, 25.5, o);
    body(ctx, [[28.5, 0], [28.5, 10.8], [28, 12.2], [26.5, 12.75], [-26.5, 12.75], [-28, 12.2], [-28.5, 10.8], [-28.5, 0]], color, 25.5);
    ctx.fillStyle = CHROME;
    roundRect(ctx, 28.2, -11.6, 1.3, 23.2, 0.6); ctx.fill();
    roundRect(ctx, -29.5, -11.6, 1.3, 23.2, 0.6); ctx.fill();
    ctx.fillStyle = CHROME;
    ctx.fillRect(26.7, -11.4, 1.6, 22.8);
    ctx.fillStyle = '#151515';
    ctx.fillRect(26.95, -10.9, 1.1, 21.8);
    ctx.fillStyle = CHROME;
    ctx.fillRect(26.95, -0.35, 1.1, 0.7);
    roundLamp(ctx, 27.5, 9, 1.7);
    // nervaduras del capot y ornamento
    for (const sy of [-1, 1]) {
      line(ctx, [[26.2, sy * 5.6], [13.4, sy * 5.9]], 'rgba(255,255,255,0.28)', 0.6);
      line(ctx, [[26.2, sy * 6.3], [13.4, sy * 6.6]], 'rgba(0,0,0,0.3)', 0.6);
    }
    ctx.fillStyle = CHROME;
    ctx.fillRect(25.6, -0.5, 1.2, 1);
    windshield(ctx, 12.8, 11.2, 7.2, 9.9);
    glass(ctx, 7.4, 10.3, -12.2, 10.3);
    const vinyl = luminance(color) > 0.7 ? '#3b2d23' : '#efe8da';
    ctx.fillStyle = vinyl;
    roundRect(ctx, -11.6, -9.6, 18.2, 19.2, 2.5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    glass(ctx, -11.9, 9.7, -16.6, 9.1);
    line(ctx, [[-17.2, -10.5], [-17.2, 10.5]], 'rgba(0,0,0,0.25)', 0.5);
    ctx.fillStyle = CHROME;
    ctx.fillRect(-28.6, -11.6, 1.6, 23.2);
    ctx.fillStyle = RED;
    ctx.fillRect(-28.4, -11.1, 1.2, 22.2);
    ctx.fillStyle = CHROME;
    for (const y of [-5.5, 0, 5.5]) ctx.fillRect(-28.4, y - 0.3, 1.2, 0.6);
    sideTrim(ctx, -27, 27, 12.3, 'rgba(240,244,248,0.9)');
    mirrors(ctx, 13.2, 25.5);
    return 12.8;
  },

  // IKA Torino 380W: cupé fastback de Pininfarina, cuatro faros redondos enmarcados por la
  // parrilla, luneta larguísima y cola europea con faros horizontales. Con número de carrera.
  torino(ctx, c, o) {
    const { color } = c;
    tires(ctx, 17, -17, 24.5, o, 0.6);
    body(ctx, [[27.5, 0], [27.5, 10], [26.9, 11.7], [25.2, 12.25], [-19, 12.25], [-24.5, 11.7], [-27, 10.4], [-27.5, 7.5], [-27.5, 0]], color, 24.5);
    ctx.fillStyle = CHROME;
    roundRect(ctx, 27.2, -10.8, 1.2, 21.6, 0.6); ctx.fill();
    ctx.fillRect(26.1, -11, 1.4, 22);
    ctx.fillStyle = '#141414';
    ctx.fillRect(26.3, -10.6, 1, 21.2);
    roundLamp(ctx, 26.85, 8.85, 1.4);
    roundLamp(ctx, 26.85, 5.7, 1.4);
    // capot con nervio central y panel negro antirreflejo
    line(ctx, [[25.8, 1.4], [13.5, 1.4]], 'rgba(255,255,255,0.25)', 0.55);
    line(ctx, [[25.8, -1.4], [13.5, -1.4]], 'rgba(0,0,0,0.3)', 0.55);
    ctx.fillStyle = 'rgba(18,18,18,0.88)';
    roundRect(ctx, 9.4, -8.6, 4.4, 17.2, 1.2); ctx.fill();
    windshield(ctx, 9.2, 10.3, 4.2, 9);
    glass(ctx, 4.4, 9.2, -6.2, 9.2);
    roof(ctx, 3.8, -5.8, 8.6, color, 3);
    // luneta fastback larga
    glass(ctx, -6.2, 8.8, -19.4, 6.4);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.moveTo(-7, -7.6); ctx.lineTo(-17.8, -5.6); ctx.lineTo(-17.8, -3.8); ctx.lineTo(-7, -5); ctx.closePath(); ctx.fill();
    // número de carrera en el techo
    ctx.fillStyle = '#f7f7f2';
    ctx.beginPath(); ctx.arc(-1, 0, 3.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 0.35;
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.font = 'bold 5px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(-1, 0.2);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('3', 0, 0.2);
    ctx.restore();
    ctx.fillStyle = RED;
    ctx.fillRect(-27.5, -9.6, 1.3, 19.2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (const y of [-3.2, 3.2]) ctx.fillRect(-27.5, y - 0.25, 1.3, 0.5);
    mirrors(ctx, 9.6, 24.5);
    return 9.2;
  },

  // Porsche 911 Turbo: faros "ojo de rana" sobre los guardabarros, cola de ballena.
  porsche(ctx, c, o) {
    const { color } = c;
    tires(ctx, 15, -15, 23, o, 1.6);
    body(ctx, [[24, 0], [23.7, 4], [22.8, 7.6], [21, 9.6], [18, 10.3], [12, 10.2], [5, 10], [-3, 10.4], [-8, 11.5], [-19.5, 11.5], [-22.8, 10.6], [-24, 8.5], [-24, 0]], color, 23);
    for (const sy of [-1, 1]) {
      ctx.fillStyle = CHROME;
      ctx.beginPath(); ctx.arc(19.2, sy * 7.6, 2.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(19.2, sy * 7.6, 1.9, 0, TAU); ctx.fill();
      ctx.fillStyle = AMBER;
      ctx.fillRect(23, sy * 6.3 - 0.6, 0.9, 1.2);
    }
    line(ctx, [[23, 5], [8.5, 5.4]], 'rgba(0,0,0,0.3)', 0.5);
    line(ctx, [[23, -5], [8.5, -5.4]], 'rgba(0,0,0,0.3)', 0.5);
    windshield(ctx, 8.2, 8.5, 3.2, 7.6);
    glass(ctx, 3.4, 8, -6, 7.6);
    roof(ctx, 2.8, -5.4, 7.1, color, 3);
    glass(ctx, -5.8, 7.3, -11.5, 6.2);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    for (let x = -13; x > -17; x -= 1.2) ctx.fillRect(x, -3.5, 0.5, 7);
    // cola de ballena
    ctx.fillStyle = shade(color, -0.2);
    roundRect(ctx, -23.6, -10.2, 6.8, 20.4, 3); ctx.fill();
    ctx.fillStyle = '#151515';
    roundRect(ctx, -24.3, -10.2, 1.4, 20.4, 0.6); ctx.fill();
    ctx.fillStyle = RED;
    ctx.fillRect(-24.2, -9.6, 0.8, 19.2);
    mirrors(ctx, 8.6, 21);
    return 8.2;
  },

  // Lamborghini Countach: cuña con trompa finita, tomas NACA a los costados y alerón enorme.
  countach(ctx, c, o) {
    const { color } = c;
    tires(ctx, 16, -16, 26, o, 2);
    body(ctx, [[25, 0], [24.8, 3.5], [23, 7.5], [16, 10.5], [6, 12], [-6, 12.6], [-16, 13], [-22, 13], [-24.6, 11.6], [-25, 9], [-25, 0]], color, 26);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 0.5;
    for (const sy of [-1, 1]) {
      ctx.strokeRect(18.4, sy > 0 ? 4.4 : -7.6, 3.2, 3.2);
      ctx.fillStyle = AMBER;
      ctx.fillRect(23.2, sy * 5.6 - 0.6, 0.9, 1.2);
    }
    windshield(ctx, 12.2, 9.2, 2.2, 8.2);
    glass(ctx, 2.4, 8.6, -6.2, 8.2);
    roof(ctx, 1.8, -5.6, 7.5, color, 2.5);
    ctx.fillStyle = '#0e0e0e';
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(1.5, sy * 10.4); ctx.lineTo(-8, sy * 12.4); ctx.lineTo(-8, sy * 10.4); ctx.lineTo(-1, sy * 9.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade(color, -0.25);
      ctx.fillRect(-14.5, sy > 0 ? 8 : -11.6, 7.6, 3.6);
      ctx.fillStyle = '#0e0e0e';
    }
    for (let x = -7.5; x > -20; x -= 2.1) ctx.fillRect(x, -6.2, 1, 12.4);
    ctx.fillStyle = shade(color, -0.3);
    roundRect(ctx, -25.8, -12.8, 3.8, 25.6, 1.2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(-23.4, -1.4, 2.6, 2.8);
    lampsRect(ctx, -25, 6.5, 0.9, 3.5, RED);
    mirrors(ctx, 11.5, 22);
    return 12.2;
  },

  // Lancia Stratos: cuña cortísima y ancha, parabrisas envolvente tipo visera, faros de rally
  // auxiliares, tapa de motor con persianas y alerón sobre el techo.
  stratos(ctx, c, o) {
    const { color } = c;
    tires(ctx, 13, -13.5, 24, o, 1.2);
    body(ctx, [[22, 0], [21.8, 4], [20.6, 8], [18, 10.8], [12, 11.8], [2, 12], [-10, 12], [-18, 11.8], [-21.4, 10.4], [-22, 8], [-22, 0]], color, 24);
    // franja de rally y faros escamoteables cerrados
    ctx.fillStyle = '#f2c230';
    ctx.fillRect(9.5, -1.6, 11.5, 3.2);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 0.5;
    for (const sy of [-1, 1]) ctx.strokeRect(14.6, sy > 0 ? 4.6 : -8.6, 4, 4);
    roundLamp(ctx, 20.6, 3.4, 1.4);
    windshield(ctx, 9.2, 10.6, 2.6, 9.4);
    roof(ctx, 2.4, -6, 8.6, color, 3.5);
    ctx.fillStyle = '#121212';
    ctx.fillRect(-6.8, -10.4, 1.8, 20.8); // alerón del techo
    for (let x = -8.6; x > -19; x -= 1.7) ctx.fillRect(x, -7.4, 0.8, 14.8);
    ctx.fillStyle = shade(color, -0.3);
    roundRect(ctx, -22.6, -11, 2.2, 22, 1); ctx.fill();
    for (const sy of [-1, 1]) {
      for (const y of [6.2, 9]) {
        ctx.fillStyle = RED;
        ctx.beginPath(); ctx.arc(-21.6, sy * y, 1.1, 0, TAU); ctx.fill();
      }
    }
    mirrors(ctx, 8.6, 23);
    return 9.2;
  },

  // BMW M1: cuña larga y baja, los dos riñones chiquitos en la trompa, franjas de tres colores
  // y la luneta con persianas negras sobre el motor.
  m1(ctx, c, o) {
    const { color } = c;
    tires(ctx, 15.5, -15.5, 25, o, 1.5);
    body(ctx, [[25, 0], [24.8, 4], [24, 8.4], [22, 11], [16, 12.3], [0, 12.5], [-16, 12.5], [-23, 12], [-24.8, 10.4], [-25, 7], [-25, 0]], color, 25);
    ctx.fillStyle = '#121212';
    for (const sy of [-1, 1]) { roundRect(ctx, 23.4, sy > 0 ? 1 : -3.6, 1.6, 2.6, 0.8); ctx.fill(); }
    for (const [y, col] of [[-7.4, '#1c69d4'], [-5.6, '#2a2f8c'], [-3.8, '#e4232b']]) {
      ctx.fillStyle = col;
      ctx.fillRect(10.5, y, 12.6, 1.5);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 0.5;
    for (const sy of [-1, 1]) ctx.strokeRect(17, sy > 0 ? 5.6 : -9.6, 4.4, 4);
    windshield(ctx, 10.6, 10.2, 4.4, 9);
    glass(ctx, 4.6, 9.4, -3.6, 8.8);
    roof(ctx, 4, -3.2, 8.4, color, 2.5);
    ctx.fillStyle = '#141414';
    roundRect(ctx, -19.5, -8, 15.6, 16, 1.5); ctx.fill();
    ctx.fillStyle = shade(color, -0.05);
    for (let x = -5.5; x > -19.5; x -= 1.9) ctx.fillRect(x, -7.2, 0.9, 14.4);
    ctx.fillStyle = '#151515';
    ctx.fillRect(-25.3, -11, 1.6, 22);
    lampsRect(ctx, -25.2, 6.6, 1.2, 3.6, RED);
    lampsRect(ctx, -25.2, 4.4, 1.2, 1.6, AMBER);
    mirrors(ctx, 10, 23);
    return 10.6;
  },

  // Ferrari Testarossa: ancha atrás, con las famosas rejillas en los costados, tapa de
  // motor con parrilla negra y la cola tapada por una reja.
  testarossa(ctx, c, o) {
    const { color } = c;
    tires(ctx, 17, -17, 27, o, 2);
    body(ctx, [[27, 0], [26.8, 4.5], [25.6, 8.4], [22.6, 11], [16, 12.2], [6, 12.4], [-2, 13], [-10, 13.5], [-22, 13.5], [-26, 12.4], [-27, 9.6], [-27, 0]], color, 27);
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 0.5;
    for (const sy of [-1, 1]) {
      ctx.strokeRect(18, sy > 0 ? 6 : -10.4, 4.6, 4.4);
      ctx.fillStyle = AMBER;
      ctx.fillRect(25.8, sy * 7 - 0.6, 0.9, 1.2);
    }
    windshield(ctx, 9.6, 10.6, 3.6, 9.4);
    glass(ctx, 3.8, 9.8, -5.4, 9.2);
    roof(ctx, 3.2, -4.8, 8.8, color, 3);
    glass(ctx, -5.2, 8.2, -8.8, 7);
    // rejillas laterales
    for (const sy of [-1, 1]) {
      for (const y of [10.6, 11.5, 12.4, 13.2]) line(ctx, [[-1.5, sy * y], [-14.5, sy * y]], 'rgba(0,0,0,0.55)', 0.5);
    }
    ctx.fillStyle = '#161616';
    roundRect(ctx, -24.6, -8.6, 14.4, 17.2, 1.5); ctx.fill();
    ctx.fillStyle = shade(color, -0.25);
    for (let y = -7.6; y < 8; y += 1.9) ctx.fillRect(-23.8, y, 12.8, 0.7);
    ctx.fillStyle = '#121212';
    ctx.fillRect(-27.4, -12.2, 2, 24.4);
    ctx.fillStyle = '#3a3a3a';
    for (let y = -11.4; y < 12; y += 1.6) ctx.fillRect(-27.4, y, 2, 0.5);
    mirrors(ctx, 9.4, 25);
    return 9.6;
  },

  // Ferrari F40: tomas NACA en la trompa, tapa de motor con ranuras y alerón integrado.
  f40(ctx, c, o) {
    const { color } = c;
    tires(ctx, 16.5, -16.5, 26, o, 2);
    body(ctx, [[26, 0], [25.8, 5], [24.4, 9], [20, 11.6], [10, 12.2], [-4, 12.4], [-16, 12.9], [-23.5, 13], [-25.8, 11.8], [-26, 9.5], [-26, 0]], color, 26);
    for (const sy of [-1, 1]) {
      ctx.fillStyle = 'rgba(225,232,236,0.85)';
      ctx.beginPath(); ctx.ellipse(23, sy * 8.5, 2.3, 1.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = LIGHT;
      ctx.beginPath(); ctx.arc(23.4, sy * 8.1, 0.8, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(22.4, sy * 9.1, 0.8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0e0e0e';
      ctx.beginPath();
      ctx.moveTo(21, sy * 1.6); ctx.lineTo(14, sy * 1.4); ctx.lineTo(14, sy * 5); ctx.closePath();
      ctx.fill();
    }
    windshield(ctx, 10.2, 9.8, 4.2, 8.6);
    glass(ctx, 4.4, 9, -4.6, 8.4);
    roof(ctx, 3.8, -4.2, 8, color, 2.5);
    ctx.fillStyle = 'rgba(30,30,30,0.85)';
    roundRect(ctx, -19.5, -7.5, 15, 15, 2); ctx.fill();
    ctx.fillStyle = shade(color, -0.1);
    for (let x = -6; x > -19; x -= 1.8) ctx.fillRect(x, -6.6, 0.9, 13.2);
    ctx.fillStyle = '#0e0e0e';
    for (const sy of [-1, 1]) ctx.fillRect(-12.5, sy > 0 ? 10.2 : -12.2, 6, 2);
    ctx.fillStyle = shade(color, -0.12);
    roundRect(ctx, -26.6, -13.2, 4.8, 26.4, 1.4); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-23.2, -13, 0.8, 26);
    ctx.fillStyle = '#111';
    ctx.fillRect(-26.6, -13.6, 4.8, 1.2);
    ctx.fillRect(-26.6, 12.4, 4.8, 1.2);
    for (const y of [6.3, 9.6]) {
      for (const sy of [-1, 1]) {
        ctx.fillStyle = RED;
        ctx.beginPath(); ctx.arc(-26.4, sy * y, 1.2, 0, TAU); ctx.fill();
      }
    }
    mirrors(ctx, 9.6, 23);
    return 10.2;
  },
};

// Carrocería reforzada (nivel 2 en adelante): chapas laterales con remaches y, en nivel 3+,
// reja en el parabrisas.
function drawArmor(ctx, L, W, lvl, cs) {
  if (lvl < 2) return;
  ctx.fillStyle = 'rgba(40,40,40,0.6)';
  ctx.fillRect(-L / 2 + 4, -W / 2 + 0.4, L - 8, 2.1);
  ctx.fillRect(-L / 2 + 4, W / 2 - 2.5, L - 8, 2.1);
  ctx.fillStyle = '#c8c8c8';
  for (let x = -L / 2 + 6; x < L / 2 - 4; x += 5) {
    ctx.fillRect(x, -W / 2 + 0.9, 0.8, 0.8);
    ctx.fillRect(x, W / 2 - 1.7, 0.8, 0.8);
  }
  if (lvl >= 3) {
    ctx.strokeStyle = 'rgba(30,30,30,0.85)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let y = -W * 0.32; y <= W * 0.32; y += 2.4) { ctx.moveTo(cs - 4.5, y); ctx.lineTo(cs + 0.3, y); }
    ctx.stroke();
  }
}

// Trompa armada: 1 alambre de púas, 2 pinchos de chapa, 3 soportes de las sierras.
function drawSpikes(ctx, L, W, lvl) {
  const x1 = L / 2;
  if (lvl === 1) {
    ctx.strokeStyle = '#8f969c';
    ctx.lineWidth = 0.8;
    for (const off of [1.4, 3.4]) {
      ctx.beginPath();
      for (let y = -W / 2 - 1, k = 0; y <= W / 2 + 1; y += 2, k++) ctx.lineTo(x1 + off + (k % 2 ? 0.8 : -0.8), y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#d2d7db';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    for (let y = -W / 2 + 1; y <= W / 2 - 1; y += 4) {
      ctx.moveTo(x1 + 1.3, y - 1.3); ctx.lineTo(x1 + 3.7, y + 1.3);
      ctx.moveTo(x1 + 3.7, y - 1.3); ctx.lineTo(x1 + 1.3, y + 1.3);
    }
    ctx.stroke();
  } else if (lvl === 2) {
    ctx.fillStyle = '#6b7178';
    ctx.fillRect(x1 - 0.5, -W / 2 + 1, 3, W - 2);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const yc = -W / 2 + 3 + (i * (W - 6)) / (n - 1);
      const g = ctx.createLinearGradient(x1, yc - 2.5, x1, yc + 2.5);
      g.addColorStop(0, '#f0f3f5');
      g.addColorStop(1, '#7c838a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x1 + 2, yc - 2.5); ctx.lineTo(x1 + 9.2, yc); ctx.lineTo(x1 + 2, yc + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#4a4f55';
      ctx.lineWidth = 0.45;
      ctx.stroke();
    }
  } else if (lvl >= 3) {
    ctx.fillStyle = '#4b5056';
    ctx.fillRect(x1 - 0.5, -W / 2 - 1, 4, W + 2);
    ctx.fillRect(x1 + 1, -W / 2 - 1.5, 4, 3);
    ctx.fillRect(x1 + 1, W / 2 - 1.5, 4, 3);
  }
}

// Sierras circulares de los pinchos nivel 3 (se dibujan girando, aparte del sprite).
export function drawSaws(ctx, def, angle) {
  const L = def.shape.len, W = def.shape.wid, r = 6.5;
  // con la imagen de la sierra, dos hojas girando en la trompa
  if (drawImg(ctx, 'items/sierra', L / 2 + 4, -(W / 2 - 2), r * 2.3, null, angle)) {
    drawImg(ctx, 'items/sierra', L / 2 + 4, W / 2 - 2, r * 2.3, null, -angle);
    return;
  }
  for (const sy of [-1, 1]) {
    ctx.save();
    ctx.translate(L / 2 + 4, sy * (W / 2 - 2));
    ctx.rotate(angle * sy);
    ctx.fillStyle = '#cfd5da';
    ctx.beginPath();
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU, rr = k % 2 ? r : r - 1.7;
      if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8b939b';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a3f44';
    ctx.fillRect(-r * 0.5, -0.6, r, 1.2);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// Ametralladora sobre el capot: chica de fábrica, más grande y doble con las mejoras.
function drawGun(ctx, L, cs, gun) {
  const x1 = L / 2;
  const s = 0.75 + Math.min(gun, 4) * 0.1;
  const bw = 5 * s, bh = 5 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, cs + 1.6, -bh / 2 + 0.6, bw, bh, 1.2);
  ctx.fill();
  ctx.fillStyle = '#2b2b2b';
  roundRect(ctx, cs + 1.2, -bh / 2, bw, bh, 1.2);
  ctx.fill();
  ctx.fillStyle = '#555';
  ctx.fillRect(cs + 1.8, -bh / 2 + 0.6, bw - 1.2, 0.8);
  ctx.fillStyle = '#111';
  const barrelEnd = x1 + 1 + gun * 1.4;
  for (const y of gun >= 2 ? [-1.9, 0.9] : [-0.5]) ctx.fillRect(cs + 1.2 + bw - 1, y, barrelEnd - (cs + bw), 1);
}

function drawCar(ctx, def, color, o) {
  const { len: L, wid: W } = def.shape;
  const model = MODELS[def.id] || MODELS.r12;
  const art = ART[def.id];
  const cs = art?.base ? drawArt(ctx, art, def, color, o) : model(ctx, { color, L, W }, o);
  drawArmor(ctx, L, W, o.armor, cs);
  drawSpikes(ctx, L, W, o.spikes);
  drawGun(ctx, L, cs, o.gun);
}

export function getCarSprite(def, color, up = {}, ss = SS) {
  const o = { gun: up.armas || 0, armor: up.carroceria || 0, wheels: up.ruedas || 0, spikes: Math.min(3, up.pinchos || 0) };
  const key = `${def.id}|${color}|${o.gun}|${Math.min(o.armor, 3)}|${o.wheels >= 2 ? 1 : 0}|${o.spikes}|${ss}`;
  let spr = cache.get(key);
  if (spr) return spr;
  const { len, wid } = def.shape;
  const w = len + 22, h = wid + 10;
  const cv = document.createElement('canvas');
  cv.width = w * ss;
  cv.height = h * ss;
  const ctx = cv.getContext('2d');
  ctx.scale(ss, ss);
  ctx.translate(w / 2, h / 2);
  drawCar(ctx, def, color, o);
  const sh = document.createElement('canvas');
  sh.width = cv.width;
  sh.height = cv.height;
  const sctx = sh.getContext('2d');
  sctx.drawImage(cv, 0, 0);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = 'rgba(0,0,0,1)';
  sctx.fillRect(0, 0, sh.width, sh.height);
  spr = { canvas: cv, shadow: sh, w, h, saws: o.spikes >= 3 };
  cache.set(key, spr);
  return spr;
}

// Dibuja el auto en un canvas de la interfaz (vista previa del garage).
export function drawCarPreview(canvas, def, color, up = {}, angle = 0) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height;
  if (canvas.width !== Math.round(cw * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const spr = getCarSprite(def, color, up, SS_UI);
  ctx.imageSmoothingQuality = 'high';
  const scale = Math.min((cw * 0.9) / spr.w, (ch * 0.9) / spr.h) * dpr * (Math.abs(Math.sin(angle)) > 0.5 ? 0.6 : 1);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.35;
  ctx.drawImage(spr.shadow, (-spr.w / 2 + 3) * scale, (-spr.h / 2 + 4) * scale, spr.w * scale, spr.h * scale);
  ctx.globalAlpha = 1;
  ctx.drawImage(spr.canvas, (-spr.w / 2) * scale, (-spr.h / 2) * scale, spr.w * scale, spr.h * scale);
  if (spr.saws) {
    ctx.scale(scale, scale);
    drawSaws(ctx, def, 0.3);
  }
}
