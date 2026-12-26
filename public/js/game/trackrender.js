// Dibuja la pista completa en un canvas grande (una sola vez por carrera):
// terreno, banquina, muros, asfalto, cordones, largada y decoración por tema.
import { TAU, mulberry32, roundRect, rgba } from './util.js';
import { pattern, drawProp, drawPropBox, has } from './assets.js';
import { buildDistGrid, gridPos } from './trackgeo.js';
import { placeLandmarks } from './landmarks.js';
import { flagsAlongTrack, flagsAround, placeBanners, paintRoad, fanStand } from './trackdeco.js';

const WT = 14; // grosor del muro

export const THEMES = {
  parque: {
    ground: '#4f8a3c', speck: ['#5c9a48', '#447a33', '#6aa653', '#3f7130'],
    shoulder: '#3d6e2f', shoulderSpeck: ['#4a7d39', '#335f27', '#2f5a24'],
    road: '#5a5c62', roadSpeck: ['#66686e', '#4e5055', '#717379'],
    curbs: ['#f2f2f2', '#d23b3b'], edgeLine: 'rgba(255,255,255,0.75)',
    center: { color: 'rgba(255,255,255,0.45)', dash: [36, 44], width: 4 },
    wall: 'tires', minimap: '#e9e9e9', decor: 'parque', lampEvery: 520, tex: 'suelos/pasto', texTile: 300,
  },
  costanera: {
    ground: '#6f9a50', speck: ['#7aa85b', '#628b45', '#86b166', '#5a8040'],
    shoulder: '#cdb67f', shoulderSpeck: ['#d9c48f', '#bea56c', '#e2d09e'],
    road: '#55575c', roadSpeck: ['#606268', '#4b4d52', '#6b6d73'],
    curbs: ['#ffffff', '#74acdf'], edgeLine: 'rgba(255,255,255,0.75)',
    center: { color: 'rgba(255,255,255,0.45)', dash: [36, 44], width: 4 },
    wall: 'concrete', minimap: '#e9e9e9', decor: 'costanera', lampEvery: 440, tex: 'suelos/pasto', texTile: 300,
    water: { side: 'bottom', sand: '#d8c48f', color: '#8c7250', ripple: 'rgba(190,160,115,0.5)', boats: true },
  },
  rosario: {
    ground: '#6a9a4c', speck: ['#78a85a', '#5e8b43', '#86b166', '#55803e'],
    shoulder: '#a7b08a', shoulderSpeck: ['#b4bc97', '#98a17b', '#c1c7a6'],
    road: '#55575c', roadSpeck: ['#606268', '#4b4d52', '#6b6d73'],
    curbs: ['#ffffff', '#74acdf'], edgeLine: 'rgba(255,255,255,0.75)',
    center: { color: 'rgba(255,255,255,0.45)', dash: [36, 44], width: 4 },
    wall: 'concrete', minimap: '#e9e9e9', decor: 'rosario', lampEvery: 420, tex: 'suelos/pasto', texTile: 300,
    water: { side: 'right', sand: '#cdbb8a', color: '#7f6a4a', ripple: 'rgba(170,140,100,0.5)', boats: true },
  },
  ruta40: {
    ground: '#c99a5b', speck: ['#d6a96a', '#b98a4d', '#c4925a', '#ad7d44', '#dcb27a'],
    shoulder: '#b2834c', shoulderSpeck: ['#9f7240', '#c39459', '#8d6537'],
    road: '#4a4846', roadSpeck: ['#545250', '#403e3c', '#5d5b58'],
    curbs: null, edgeLine: 'rgba(255,255,255,0.7)',
    center: { color: '#f2c230', double: true, width: 3 },
    wall: 'rocks', minimap: '#f3e2c4', decor: 'ruta40', lampEvery: 900, nightTint: 'rgba(16,16,42,0.8)', tex: 'suelos/tierra_colorada', texTile: 340,
  },
  laboca: {
    ground: '#6c6861', cobble: true, speck: [],
    shoulder: '#a19b90', shoulderSpeck: ['#aea89d', '#948e84'],
    road: '#3e4045', roadSpeck: ['#46484d', '#36383c', '#4f5156'],
    curbs: null, sidewalk: true,
    center: { color: 'rgba(242,194,48,0.6)', dash: [30, 40], width: 3 },
    wall: 'concrete', minimap: '#f4f4f4', decor: 'laboca', lampEvery: 380, tex: 'suelos/adoquines', texTile: 110,
  },
  centro: {
    ground: '#85827b', tiles: true, speck: [],
    shoulder: '#b3aea4', shoulderSpeck: ['#bdb8ae', '#a6a197'],
    road: '#3b3d42', roadSpeck: ['#44464b', '#333539', '#4d4f54'],
    curbs: null, sidewalk: true,
    center: { color: 'rgba(242,194,48,0.65)', dash: [30, 40], width: 3 },
    wall: 'concrete', minimap: '#f4f4f4', decor: 'centro', lampEvery: 340, tex: 'suelos/baldosas', texTile: 130,
  },
  cumbres: {
    ground: '#6b7958', speck: ['#7a8768', '#5f6c4d', '#8a8f86', '#9aa094', '#56634a'],
    shoulder: '#87877f', shoulderSpeck: ['#97978f', '#77776f', '#a3a39b'],
    road: '#54565b', roadSpeck: ['#5f6166', '#4a4c50', '#6a6c71'],
    curbs: ['#f2f2f2', '#c0392b'], edgeLine: 'rgba(255,255,255,0.75)',
    center: { color: 'rgba(255,255,255,0.45)', dash: [30, 40], width: 3 },
    wall: 'guardrail', snow: true, minimap: '#f0f0f0', decor: 'cumbres', lampEvery: 800, tex: 'suelos/piedra', texTile: 320,
  },
  glaciar: {
    ground: '#e3ebf0', speck: ['#d0dbe3', '#f5f8fa', '#c4d1db', '#dbe4ea'],
    shoulder: '#c2ced8', shoulderSpeck: ['#d4dde5', '#b1bfca', '#e7edf1'],
    road: '#5d6672', roadSpeck: ['#6c7581', '#8a96a3', '#525a65', '#b5c2cd'],
    curbs: ['#f2f2f2', '#c0392b'], edgeLine: 'rgba(255,255,255,0.7)',
    center: { color: 'rgba(255,255,255,0.5)', dash: [30, 40], width: 3 },
    wall: 'guardrail', minimap: '#ffffff', decor: 'glaciar', lampEvery: 760, nightTint: 'rgba(10,20,46,0.78)', tex: 'suelos/hielo', texTile: 420,
    water: { side: 'bottom', sand: '#cfdbe3', color: '#4fa9c0', ripple: 'rgba(220,245,250,0.5)', glacier: true },
  },
  conurbano: {
    ground: '#34343a', speck: ['#2d2d31', '#3d3d43', '#28282b', '#44444a'],
    shoulder: '#45433e', shoulderSpeck: ['#4f4c46', '#3a3834'],
    road: '#26272b', roadSpeck: ['#2e2f33', '#202124', '#36373b'],
    curbs: null, sidewalk: true,
    center: { color: 'rgba(242,194,48,0.5)', dash: [30, 40], width: 3 },
    wall: 'jersey', puddles: true, minimap: '#d8d8d8', decor: 'conurbano', lampEvery: 360, tex: 'suelos/asfalto', texTile: 300, texShade: 0.45,
  },
};

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

function pathOffset(ctx, tr, off) {
  ctx.beginPath();
  for (let i = 0; i < tr.n; i++) {
    const x = tr.xs[i] + tr.nx[i] * off, y = tr.ys[i] + tr.ny[i] * off;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function strokeOffset(ctx, tr, off, width, color) {
  pathOffset(ctx, tr, off);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// ---------- terreno ----------

function cobblePattern(ctx, rng) {
  const t = document.createElement('canvas');
  t.width = 96; t.height = 48;
  const c = t.getContext('2d');
  c.fillStyle = '#56534e';
  c.fillRect(0, 0, 96, 48);
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 8 : 0;
    for (let col = -1; col < 7; col++) {
      c.fillStyle = pick(rng, ['#77736b', '#6e6a62', '#817c73', '#6a665e', '#726e66']);
      roundRect(c, col * 16 + off + 1, row * 12 + 1, 14, 10, 3);
      c.fill();
    }
  }
  return ctx.createPattern(t, 'repeat');
}

function tilePattern(ctx, rng) {
  const t = document.createElement('canvas');
  t.width = 96; t.height = 96;
  const c = t.getContext('2d');
  c.fillStyle = '#76736c';
  c.fillRect(0, 0, 96, 96);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      c.fillStyle = pick(rng, ['#8a8780', '#85827b', '#908d85', '#807d76']);
      c.fillRect(x * 24 + 1, y * 24 + 1, 22, 22);
      c.fillStyle = 'rgba(0,0,0,0.06)';
      for (let k = 0; k < 9; k++) c.fillRect(x * 24 + 4 + (k % 3) * 7, y * 24 + 4 + Math.floor(k / 3) * 7, 3, 3);
    }
  }
  return ctx.createPattern(t, 'repeat');
}

function drawGround(ctx, tr, th, rng) {
  const W = tr.width, H = tr.height;
  const tex = th.tex && pattern(ctx, th.tex, th.texTile || 300);
  if (tex) {
    ctx.fillStyle = tex;
    ctx.fillRect(0, 0, W, H);
    if (th.texShade) { ctx.fillStyle = rgba(th.ground, th.texShade); ctx.fillRect(0, 0, W, H); }
    // manchones suaves para que no se note la repetición del mosaico
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = 0.04 + rng() * 0.07;
      ctx.fillStyle = rng() < 0.7 ? th.ground : '#000';
      ctx.beginPath();
      ctx.ellipse(rng() * W, rng() * H, 80 + rng() * 220, 60 + rng() * 170, rng() * TAU, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }
  ctx.fillStyle = th.cobble ? cobblePattern(ctx, rng) : th.tiles ? tilePattern(ctx, rng) : th.ground;
  ctx.fillRect(0, 0, W, H);
  if (th.cobble || th.tiles) return;
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.1 + rng() * 0.12;
    ctx.fillStyle = pick(rng, th.speck);
    ctx.beginPath();
    ctx.ellipse(rng() * W, rng() * H, 80 + rng() * 200, 60 + rng() * 160, rng() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const count = (W * H) / 650;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = th.speck[Math.floor(rng() * th.speck.length)];
    const s = 1 + rng() * 2.5;
    ctx.fillRect(rng() * W, rng() * H, s, s);
  }
}

function boat(ctx, x, y, ang, rng) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-20, -6); ctx.lineTo(-60, -16); ctx.moveTo(-20, 6); ctx.lineTo(-60, 16); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(3, 4, 22, 8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f4f4f4';
  ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(8, -8); ctx.lineTo(-20, -8); ctx.lineTo(-20, 8); ctx.lineTo(8, 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pick(rng, ['#1f5fa8', '#c0392b', '#2a9d8f']);
  ctx.fillRect(-20, -8, 28, 3);
  ctx.fillStyle = '#9fb3c4';
  ctx.fillRect(-10, -4, 12, 8);
  ctx.restore();
}

// El frente del Perito Moreno entrando al lago, con témpanos flotando.
function glacier(ctx, shore, W, H, rng) {
  const x0 = W * 0.4, top = shore + 80;
  const edge = [];
  for (let x = x0; x <= W + 22; x += 22) edge.push([x, top + rng() * 34 - (x - x0) * 0.04]);
  ctx.fillStyle = '#6fb8d2';
  ctx.beginPath();
  ctx.moveTo(x0 - 30, H);
  edge.forEach(([x, y]) => ctx.lineTo(x - 8, y - 6));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  const ice = ctx.createLinearGradient(0, top, 0, H);
  ice.addColorStop(0, '#c4e6f3');
  ice.addColorStop(1, '#e8f6fb');
  ctx.fillStyle = ice;
  ctx.beginPath();
  ctx.moveTo(x0, H);
  edge.forEach(([x, y]) => ctx.lineTo(x, y + 14));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  // con la imagen, el frente del glaciar se arma con varias piezas una al lado de la otra
  // (dadas vuelta: el agua de la imagen queda del lado del lago)
  if (has('lugares/glaciar')) {
    const s = 470;
    let flip = false;
    for (let x = x0 + s * 0.25; x < W + s * 0.3; x += s * (0.6 + rng() * 0.15)) {
      // una sí y una no, espejada, para que no se note que es la misma pieza
      ctx.save();
      ctx.translate(x, top + s * 0.3 + rng() * 30);
      if ((flip = !flip)) ctx.scale(-1, 1);
      drawProp(ctx, 'lugares/glaciar', 0, 0, s * (0.9 + rng() * 0.2), Math.PI + (rng() - 0.5) * 0.16, 0);
      ctx.restore();
    }
  }
  // grietas del hielo, más azules cerca del frente
  for (let i = 0; i < 150; i++) {
    const x = x0 + 30 + rng() * (W - x0 - 30), y = top + 40 + rng() * (H - top - 40);
    const near = 1 - (y - top) / (H - top);
    ctx.strokeStyle = `rgba(${60 + near * 20},${130 + near * 30},${180 + near * 30},${0.35 + near * 0.35})`;
    ctx.lineWidth = 1.5 + near * 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 12 + rng() * 34, y + (rng() - 0.5) * 12); ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = rng() * x0, y = shore + 40 + rng() * (H - shore - 60), r = 6 + rng() * 14;
    ctx.fillStyle = 'rgba(0,40,60,0.2)';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 3, r, r * 0.7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2fbff';
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.7, rng(), 0, TAU); ctx.fill();
  }
}

// Río o lago a un costado (abajo o a la derecha). Devuelve hasta dónde se puede decorar.
function drawWater(ctx, tr, th, rng) {
  const W = tr.width, H = tr.height, wt = th.water;
  const horiz = wt.side !== 'right';
  const shore = horiz ? tr.maxY + tr.wallDist + 230 : tr.maxX + tr.wallDist + 230;
  const edge = (from, jitter) => {
    ctx.beginPath();
    if (horiz) {
      ctx.moveTo(0, shore + from);
      for (let x = 0; x <= W; x += 30) ctx.lineTo(x, shore + from + Math.sin(x * 0.013) * 12 + (jitter ? rng() * 6 : 0));
    } else {
      ctx.moveTo(shore + from, 0);
      for (let y = 0; y <= H; y += 30) ctx.lineTo(shore + from + Math.sin(y * 0.013) * 12 + (jitter ? rng() * 6 : 0), y);
    }
  };
  const fillBand = (from, color, jitter) => {
    edge(from, jitter);
    ctx.lineTo(W, H);
    ctx.lineTo(horiz ? 0 : W, horiz ? H : 0);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  fillBand(-120, wt.sand, true);
  const water = pattern(ctx, 'suelos/agua', 360);
  if (water) {
    // las olas de la textura, con el color del río o del lago encima
    fillBand(0, water, false);
    fillBand(0, rgba(wt.color, wt.glacier ? 0.3 : 0.62), false);
  } else fillBand(0, wt.color, false);
  edge(0, false);
  ctx.strokeStyle = 'rgba(255,248,230,0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = wt.ripple;
  ctx.lineWidth = 2;
  for (let i = 0; i < 180; i++) {
    const x = horiz ? rng() * W : shore + 40 + rng() * (W - shore - 40);
    const y = horiz ? shore + 40 + rng() * (H - shore - 40) : rng() * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 15, y - 5, x + 30, y);
    ctx.stroke();
  }
  if (wt.boats) {
    for (let i = 0; i < 6; i++) {
      const x = horiz ? 200 + rng() * (W - 400) : shore + 120 + rng() * Math.max(10, W - shore - 220);
      const y = horiz ? shore + 120 + rng() * Math.max(10, H - shore - 220) : 200 + rng() * (H - 400);
      boat(ctx, x, y, horiz ? (rng() < 0.5 ? 0 : Math.PI) : (rng() < 0.5 ? Math.PI / 2 : -Math.PI / 2), rng);
    }
  }
  if (wt.glacier) glacier(ctx, shore, W, H, rng);
  return horiz ? { x: Infinity, y: shore - 130 } : { x: shore - 130, y: Infinity };
}

// ---------- pista ----------

function drawWalls(ctx, tr, th, rng, deco) {
  const paint = deco?.wall;
  const off = tr.wallDist + WT / 2;
  const P = (i, side, extra = 0) => {
    const j = ((i % tr.n) + tr.n) % tr.n;
    return [tr.xs[j] + tr.nx[j] * side * (off + extra), tr.ys[j] + tr.ny[j] * side * (off + extra)];
  };
  ctx.lineCap = 'butt';
  for (const side of [-1, 1]) {
    if (th.wall === 'tires') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (let i = 0; i < tr.n; i += 2) { const [x, y] = P(i, side); circle(ctx, x + 2, y + 3, 7.5); }
      for (let i = 0; i < tr.n; i += 2) {
        const [x, y] = P(i, side);
        const band = Math.floor(i / 14) % 4;
        const cols = paint || ['#c93636', '#ededed'];
        ctx.fillStyle = band % 2 ? cols[((band - 1) / 2) % cols.length] : '#1b1b1b';
        circle(ctx, x, y, 7.5);
        ctx.fillStyle = band % 2 ? 'rgba(0,0,0,0.45)' : '#0a0a0a';
        circle(ctx, x, y, 3);
      }
    } else if (th.wall === 'concrete') {
      strokeOffset(ctx, tr, side * (off + 2), WT, 'rgba(0,0,0,0.3)');
      strokeOffset(ctx, tr, side * off, WT, '#a9a59c');
      strokeOffset(ctx, tr, side * (off - WT / 2 + 2), 3, '#cdc9c0');
      strokeOffset(ctx, tr, side * (off + WT / 2 - 1), 2, '#6e6a62');
      if (paint) {
        // tramos del muro pintados con los colores del lugar
        for (let i = 0; i < tr.n; i += 4) {
          const a = P(i, side), b = P(i + 4, side);
          ctx.strokeStyle = paint[Math.floor(i / 24) % paint.length];
          ctx.lineWidth = WT - 4;
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        }
      }
    } else if (th.wall === 'rocks') {
      for (let i = 0; i < tr.n; i += 3) {
        const [x, y] = P(i + rng() * 2, side, (rng() - 0.3) * 8);
        rock(ctx, x, y, 8 + rng() * 6, rng, ['#8b6b45', '#a07f57', '#c2a07a']);
      }
    } else if (th.wall === 'guardrail') {
      ctx.fillStyle = '#3a3a3a';
      for (let i = 0; i < tr.n; i += 5) { const [x, y] = P(i, side, 3); ctx.fillRect(x - 2.5, y - 2.5, 5, 5); }
      strokeOffset(ctx, tr, side * (off + 2), 7, 'rgba(0,0,0,0.3)');
      strokeOffset(ctx, tr, side * off, 6, '#cdd3da');
      strokeOffset(ctx, tr, side * off, 1.5, '#8d949c');
    } else if (th.wall === 'jersey') {
      for (let i = 0; i < tr.n; i += 4) {
        const a = P(i, side), b = P(i + 4, side);
        const cols = paint || ['#c0392b', '#d9d9d9'];
        ctx.strokeStyle = cols[Math.floor(i / 4) % cols.length];
        ctx.lineWidth = WT;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
  }
  ctx.lineCap = 'round';
}

function drawCurbs(ctx, tr, colors) {
  const thr = tr.step / 700;
  const flag = new Uint8Array(tr.n);
  for (let i = 0; i < tr.n; i++) {
    if (Math.abs(tr.curv[i]) > thr) for (let k = -8; k <= 8; k++) flag[(i + k + tr.n) % tr.n] = 1;
  }
  ctx.lineCap = 'butt';
  ctx.lineWidth = 12;
  for (const side of [-1, 1]) {
    const off = side * (tr.halfW + 6);
    for (let i = 0; i < tr.n; i++) {
      if (!flag[i]) continue;
      const j = (i + 1) % tr.n;
      ctx.strokeStyle = colors[Math.floor(i / 3) % colors.length];
      ctx.beginPath();
      ctx.moveTo(tr.xs[i] + tr.nx[i] * off, tr.ys[i] + tr.ny[i] * off);
      ctx.lineTo(tr.xs[j] + tr.nx[j] * off, tr.ys[j] + tr.ny[j] * off);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'round';
}

function drawStart(ctx, tr) {
  const hw = tr.halfW;
  ctx.save();
  ctx.translate(tr.xs[0], tr.ys[0]);
  ctx.rotate(Math.atan2(tr.ty[0], tr.tx[0]));
  const q = 10;
  const rows = Math.ceil((2 * hw) / q);
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = (c + r) % 2 ? '#111' : '#f4f4f4';
      const y = -hw + r * q;
      ctx.fillRect(-15 + c * q, y, q, Math.min(q, hw - y));
    }
  }
  ctx.restore();
  // pintada en el asfalto
  const p = tr.posAt(150, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.a + Math.PI / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.font = `italic 800 ${Math.round(hw * 0.36)}px "Barlow Condensed", Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RUTA MORTAL', 0, 0);
  ctx.restore();
  // cajones de la grilla
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  for (let s = 0; s < 7; s++) {
    const g = gridPos(tr, s);
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.a);
    ctx.beginPath();
    ctx.moveTo(22, -16); ctx.lineTo(34, -16); ctx.lineTo(34, 16); ctx.lineTo(22, 16);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTrack(ctx, tr, th, rng, deco) {
  const hw = tr.halfW, wd = tr.wallDist;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // banquina: la misma textura del terreno, teñida con su color (así no queda plana)
  const shoulderTex = th.tex && pattern(ctx, th.tex, th.texTile || 300);
  if (shoulderTex) {
    strokeOffset(ctx, tr, 0, 2 * wd, shoulderTex);
    strokeOffset(ctx, tr, 0, 2 * wd, rgba(th.shoulder, th.sidewalk ? 0.85 : 0.6));
  } else strokeOffset(ctx, tr, 0, 2 * wd, th.shoulder);
  for (let k = 0; k < (shoulderTex ? 0 : tr.n * 5); k++) {
    const i = Math.floor(rng() * tr.n);
    const side = rng() < 0.5 ? -1 : 1;
    const off = side * (hw + rng() * (wd - hw));
    ctx.fillStyle = pick(rng, th.shoulderSpeck);
    ctx.fillRect(tr.xs[i] + tr.nx[i] * off, tr.ys[i] + tr.ny[i] * off, 2.5, 2.5);
  }
  if (th.sidewalk) {
    // baldosas de la vereda
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      for (let i = 0; i < tr.n; i += 3) {
        const a = hw, b = wd;
        ctx.beginPath();
        ctx.moveTo(tr.xs[i] + tr.nx[i] * side * a, tr.ys[i] + tr.ny[i] * side * a);
        ctx.lineTo(tr.xs[i] + tr.nx[i] * side * b, tr.ys[i] + tr.ny[i] * side * b);
        ctx.stroke();
      }
    }
  }
  drawWalls(ctx, tr, th, rng, deco);
  const asphalt = pattern(ctx, 'suelos/asfalto', 260);
  if (asphalt) {
    strokeOffset(ctx, tr, 0, 2 * hw, asphalt);
    strokeOffset(ctx, tr, 0, 2 * hw, rgba(th.road, 0.4));
  } else strokeOffset(ctx, tr, 0, 2 * hw, th.road);
  for (let k = 0; k < (asphalt ? 0 : tr.n * 12); k++) {
    const i = Math.floor(rng() * tr.n);
    const off = (rng() * 2 - 1) * hw * 0.97;
    ctx.fillStyle = pick(rng, th.roadSpeck);
    const s = 1.5 + rng() * 2;
    ctx.fillRect(tr.xs[i] + tr.nx[i] * off, tr.ys[i] + tr.ny[i] * off, s, s);
  }
  // bacheos y manchas de aceite
  for (let k = 0; k < 18; k++) {
    const i = Math.floor(rng() * tr.n);
    const off = (rng() * 2 - 1) * hw * 0.6;
    ctx.save();
    ctx.translate(tr.xs[i] + tr.nx[i] * off, tr.ys[i] + tr.ny[i] * off);
    ctx.rotate(Math.atan2(tr.ty[i], tr.tx[i]));
    ctx.fillStyle = k % 2 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.04)';
    if (k % 3 === 0) { ctx.beginPath(); ctx.ellipse(0, 0, 18 + rng() * 20, 10 + rng() * 10, rng(), 0, TAU); ctx.fill(); }
    else ctx.fillRect(-30 - rng() * 30, -12 - rng() * 14, 60 + rng() * 50, 24 + rng() * 20);
    ctx.restore();
  }
  if (th.edgeLine) {
    for (const side of [-1, 1]) strokeOffset(ctx, tr, side * (hw - 9), 3, th.edgeLine);
  }
  if (th.sidewalk) for (const side of [-1, 1]) strokeOffset(ctx, tr, side * (hw + 3), 6, '#c9c4ba');
  const curbs = deco?.curbs || th.curbs;
  if (curbs) drawCurbs(ctx, tr, curbs);
  const c = th.center;
  if (c.double) {
    for (const o of [-4, 4]) strokeOffset(ctx, tr, o, c.width, c.color);
  } else {
    ctx.setLineDash(c.dash);
    strokeOffset(ctx, tr, 0, c.width, c.color);
    ctx.setLineDash([]);
  }
  drawStart(ctx, tr);
}

// ---------- decoración ----------

function lobes(ctx, x, y, r, rng, col, k, spread) {
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i < k; i++) {
    const a = (i / k) * TAU + rng() * 0.5;
    const cx = x + Math.cos(a) * r * spread, cy = y + Math.sin(a) * r * spread;
    const rr = r * (0.5 + rng() * 0.2);
    ctx.moveTo(cx + rr, cy);
    ctx.arc(cx, cy, rr, 0, TAU);
  }
  ctx.moveTo(x + r * 0.6, y);
  ctx.arc(x, y, r * 0.6, 0, TAU);
  ctx.fill();
}

function tree(ctx, x, y, r, rng, cols) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  circle(ctx, x + r * 0.35, y + r * 0.45, r);
  lobes(ctx, x, y, r, rng, cols[0], 7, 0.5);
  lobes(ctx, x - r * 0.12, y - r * 0.14, r * 0.75, rng, cols[1], 6, 0.45);
  lobes(ctx, x - r * 0.3, y - r * 0.32, r * 0.38, rng, cols[2], 4, 0.4);
}

function star(ctx, x, y, r1, r2, k, rot) {
  ctx.beginPath();
  for (let i = 0; i < k * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = rot + (i / (k * 2)) * TAU;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function pine(ctx, x, y, r, rng, snowy) {
  const rot = rng() * TAU;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  star(ctx, x + r * 0.4, y + r * 0.5, r, r * 0.55, 9, rot);
  ctx.fillStyle = '#1e4429';
  star(ctx, x, y, r, r * 0.55, 9, rot);
  ctx.fillStyle = '#2b6239';
  star(ctx, x - 1, y - 1, r * 0.68, r * 0.38, 8, rot + 0.2);
  ctx.fillStyle = snowy ? '#e9f0f4' : '#3c8a4f';
  star(ctx, x - 2, y - 2, r * 0.32, r * 0.18, 6, rot);
}

function rock(ctx, x, y, r, rng, cols) {
  const k = 7;
  const pts = [];
  for (let i = 0; i < k; i++) {
    const a = (i / k) * TAU + rng() * 0.4;
    const rr = r * (0.7 + rng() * 0.35);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const poly = (ox, oy, s) => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + ox + px * s, y + oy + py * s) : ctx.moveTo(x + ox + px * s, y + oy + py * s)));
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  poly(r * 0.3, r * 0.35, 1);
  ctx.fillStyle = cols[0];
  poly(0, 0, 1);
  ctx.fillStyle = cols[1];
  poly(-r * 0.15, -r * 0.15, 0.7);
  ctx.fillStyle = cols[2];
  poly(-r * 0.3, -r * 0.3, 0.3);
}

function cactus(ctx, x, y, r, rng) {
  const body = (cx, cy, rr) => {
    ctx.fillStyle = '#3f7a3a';
    circle(ctx, cx, cy, rr);
    ctx.strokeStyle = '#2c5a29';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); ctx.stroke();
    }
    ctx.fillStyle = '#6aa85f';
    circle(ctx, cx - rr * 0.2, cy - rr * 0.2, rr * 0.3);
  };
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  circle(ctx, x + r * 0.6, y + r * 0.7, r * 1.1);
  const arms = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < arms; i++) {
    const a = rng() * TAU;
    body(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, r * 0.5);
  }
  body(x, y, r);
}

function dryBush(ctx, x, y, rng) {
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = pick(rng, ['#8a6b3a', '#6f5a2e', '#7d8a52', '#9b8a5a']);
    circle(ctx, x + (rng() - 0.5) * 14, y + (rng() - 0.5) * 14, 2 + rng() * 3);
  }
}

function bush(ctx, x, y, rng, cols) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  circle(ctx, x + 4, y + 4, 9);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = cols[i % cols.length];
    circle(ctx, x + (rng() - 0.5) * 12, y + (rng() - 0.5) * 12, 5 + rng() * 4);
  }
}

function flowers(ctx, x, y, rng) {
  ctx.fillStyle = '#3f7a33';
  ctx.beginPath(); ctx.ellipse(x, y, 22, 14, rng() * TAU, 0, TAU); ctx.fill();
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = pick(rng, ['#f7d64a', '#ff6b8b', '#ffffff', '#c77dff', '#ff9f1c']);
    circle(ctx, x + (rng() - 0.5) * 36, y + (rng() - 0.5) * 22, 1.8);
  }
}

function tireStack(ctx, x, y, rng) {
  const n = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const px = x + (rng() - 0.5) * 16, py = y + (rng() - 0.5) * 16;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    circle(ctx, px + 2, py + 3, 8);
    ctx.fillStyle = '#1b1b1b';
    circle(ctx, px, py, 8);
    ctx.fillStyle = '#3a3a3a';
    circle(ctx, px, py, 4);
  }
}

function box(ctx, x, y, w, h, ang, color, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(-w / 2 + (opts.sh ?? 7), -h / 2 + (opts.sh ?? 7) + 1, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  if (opts.ribs) {
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1.5;
    for (let xx = -w / 2 + opts.ribs; xx < w / 2; xx += opts.ribs) {
      ctx.beginPath(); ctx.moveTo(xx, -h / 2); ctx.lineTo(xx, h / 2); ctx.stroke();
    }
  }
  if (opts.gable) {
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(-w / 2, -h / 2, w, h / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(-w / 2, -1, w, 2);
  }
  if (opts.skylights) {
    ctx.fillStyle = 'rgba(190,210,225,0.35)';
    for (let xx = -w / 2 + 20; xx < w / 2 - 20; xx += 46) ctx.fillRect(xx, -h / 4, 18, h / 2);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.restore();
}

function lampPost(ctx, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  circle(ctx, x + 3, y + 4, 5);
  ctx.fillStyle = '#2b2b2b';
  circle(ctx, x, y, 5);
  ctx.fillStyle = '#f6e7a1';
  circle(ctx, x, y, 2.6);
}

function choriCart(ctx, x, y, rng) {
  const ang = rng() * TAU;
  box(ctx, x, y, 30, 18, ang, '#ece6d6', { sh: 4 });
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#d33' : '#fff';
    ctx.fillRect(-15 + i * 6, -9, 6, 8);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(220,220,220,0.35)';
  for (let i = 0; i < 4; i++) circle(ctx, x + 8 + i * 6, y - 10 - i * 7, 5 + i * 2);
}

// Edificio del centro visto desde arriba: terraza con tanque de agua y aires acondicionados.
function building(ctx, x, y, rng) {
  const w = 90 + rng() * 80, h = 70 + rng() * 60, ang = Math.floor(rng() * 2) * (Math.PI / 2);
  box(ctx, x, y, w, h, ang, pick(rng, ['#9ea3a8', '#b8b2a6', '#d6d0c4', '#8c7f73', '#a6534a', '#c9c3b5', '#7d8791']), { sh: 16 });
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10);
  ctx.fillStyle = '#c9ccd0';
  ctx.beginPath(); ctx.arc(-w / 4, -h / 5, 7, 0, TAU); ctx.fill();
  ctx.fillStyle = '#9aa0a6';
  for (let i = 0; i < 3; i++) ctx.fillRect(w / 6 + i * 11 - 10, h / 6, 8, 6);
  ctx.restore();
}

// Decoración con imagen: elige una de las imágenes al azar; si no hay ninguna, hace el dibujo.
function prop(ctx, ids, x, y, w, rng, fallback) {
  const id = ids[Math.floor(rng() * ids.length)];
  if (!drawProp(ctx, id, x, y, w, rng() * TAU)) fallback();
}
const TREES_PARK = ['deco/ombu', 'deco/arbol_eucalipto', 'deco/ombu'];
const TREES_COAST = ['deco/arbol_eucalipto', 'deco/palmera', 'deco/ombu'];

function overlaps(placed, x, y, r) {
  for (const [px, py, pr] of placed) {
    const dx = px - x, dy = py - y;
    if (dx * dx + dy * dy < (r + pr) * (r + pr)) return true;
  }
  return false;
}

// Reparte objetos en el terreno respetando la distancia a la pista.
function scatter(ctx, env, count, r, minD, maxD, draw, opts = {}) {
  const { tr, grid, rng, placed } = env;
  const clear = tr.wallDist + WT + 30;
  let made = 0;
  for (let tries = 0; tries < count * 10 && made < count; tries++) {
    const x = r + rng() * (tr.width - 2 * r), y = r + rng() * (tr.height - 2 * r);
    if (x + r > env.limit.x || y + r > env.limit.y) continue;
    const d = grid.at(x, y);
    if (d < clear + r + minD || d > clear + maxD) continue;
    if (opts.solid && overlaps(placed, x, y, r)) continue;
    if (opts.solid) placed.push([x, y, r]);
    draw(x, y, d);
    made++;
  }
}

function lampsAlong(ctx, tr, every, lamps, placed) {
  const k = Math.round(every / tr.step);
  let side = 1;
  for (let i = 0; i < tr.n; i += k) {
    side = -side;
    const off = side * (tr.wallDist + WT + 14);
    const x = tr.xs[i] + tr.nx[i] * off, y = tr.ys[i] + tr.ny[i] * off;
    if (overlaps(placed, x, y, 6)) continue;
    lampPost(ctx, x, y);
    lamps.push({ x, y });
    placed.push([x, y, 10]);
  }
}

const DECOR = {
  parque(ctx, env) {
    const { rng } = env;
    scatter(ctx, env, 40, 12, -14, 30, (x, y) => prop(ctx, ['deco/neumaticos'], x, y, 30, rng, () => tireStack(ctx, x, y, rng)), { solid: true });
    scatter(ctx, env, 14, 8, -14, 20, (x, y) => prop(ctx, ['deco/cono'], x, y, 16, rng, () => {}), { solid: true });
    scatter(ctx, env, 30, 22, 30, 1e9, (x, y) => flowers(ctx, x, y, rng), { solid: true });
    scatter(ctx, env, 170, 24, 0, 1e9, (x, y) => { const r = 16 + rng() * 14; prop(ctx, TREES_PARK, x, y, r * 3.2, rng, () => tree(ctx, x, y, r, rng, ['#2d6626', '#3b8731', '#5aa94b'])); }, { solid: true });
    scatter(ctx, env, 110, 10, 0, 1e9, (x, y) => prop(ctx, ['deco/arbusto'], x, y, 24 + rng() * 8, rng, () => bush(ctx, x, y, rng, ['#2f6b27', '#3f8a33', '#4c9a3e'])));
  },
  costanera(ctx, env) {
    const { rng } = env;
    scatter(ctx, env, 16, 20, 10, 80, (x, y) => choriCart(ctx, x, y, rng), { solid: true });
    scatter(ctx, env, 130, 22, 0, 1e9, (x, y) => { const r = 15 + rng() * 12; prop(ctx, TREES_COAST, x, y, r * 3.2, rng, () => tree(ctx, x, y, r, rng, ['#2f6a2a', '#43913a', '#6cb85a'])); }, { solid: true });
    scatter(ctx, env, 90, 10, 0, 1e9, (x, y) => prop(ctx, ['deco/arbusto'], x, y, 24 + rng() * 8, rng, () => bush(ctx, x, y, rng, ['#3a7a30', '#4c9a3e', '#5aa94b'])));
    // banquitos de la costanera
    scatter(ctx, env, 24, 10, 20, 400, (x, y) => box(ctx, x, y, 22, 7, rng() * TAU, '#8a5a2b', { sh: 3 }), { solid: true });
  },
  ruta40(ctx, env) {
    const { rng } = env;
    // parador con surtidores
    scatter(ctx, env, 1, 90, 20, 120, (x, y) => {
      const ang = rng() * TAU;
      if (!drawPropBox(ctx, 'deco/techo_tejas', x, y, 110, 74, ang)) box(ctx, x, y, 110, 70, ang, '#e9e4d4', { gable: true });
      box(ctx, x + Math.cos(ang) * 95, y + Math.sin(ang) * 95, 70, 50, ang, '#c0392b', { sh: 10 });
    }, { solid: true });
    scatter(ctx, env, 18, 14, -10, 30, (x, y) => prop(ctx, ['deco/fardo'], x, y, 26, rng, () => {}), { solid: true });
    scatter(ctx, env, 80, 16, 0, 1e9, (x, y) => { const r = 8 + rng() * 7; prop(ctx, ['deco/cardon'], x, y, r * 3.4, rng, () => cactus(ctx, x, y, r, rng)); }, { solid: true });
    scatter(ctx, env, 90, 18, 0, 1e9, (x, y) => { const r = 10 + rng() * 16; prop(ctx, ['deco/roca'], x, y, r * 2.4, rng, () => rock(ctx, x, y, r, rng, ['#8b6b45', '#a07f57', '#c2a07a'])); }, { solid: true });
    scatter(ctx, env, 220, 8, -10, 1e9, (x, y) => dryBush(ctx, x, y, rng));
  },
  laboca(ctx, env) {
    const { rng } = env;
    const colors = ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#e67e22', '#9b59b6', '#1abc9c', '#ecf0f1', '#d35400', '#2980b9'];
    scatter(ctx, env, 50, 14, -4, 140, (x, y) => { const r = 12 + rng() * 6; prop(ctx, ['deco/ombu'], x, y, r * 3.2, rng, () => tree(ctx, x, y, r, rng, ['#2d6626', '#3b8731', '#5aa94b'])); }, { solid: true });
    scatter(ctx, env, 340, 48, 0, 1e9, (x, y) => {
      const w = 60 + rng() * 60, h = 44 + rng() * 40, ang = Math.floor(rng() * 4) * (Math.PI / 2) + (rng() - 0.5) * 0.1, k = rng();
      // conventillos: algunos techos de chapa o tejas, el resto pintados de colores
      if (k < 0.25 && drawPropBox(ctx, 'deco/techo_chapa', x, y, w, h, ang)) return;
      if (k < 0.4 && drawPropBox(ctx, 'deco/techo_tejas', x, y, w, h, ang)) return;
      box(ctx, x, y, w, h, ang, pick(rng, colors), { ribs: 4, gable: true });
    }, { solid: true });
  },
  rosario(ctx, env) {
    const { rng } = env;
    scatter(ctx, env, 10, 20, 10, 80, (x, y) => choriCart(ctx, x, y, rng), { solid: true });
    scatter(ctx, env, 30, 10, 20, 400, (x, y) => box(ctx, x, y, 22, 7, rng() * TAU, '#8a5a2b', { sh: 3 }), { solid: true });
    scatter(ctx, env, 150, 22, 0, 1e9, (x, y) => { const r = 15 + rng() * 12; prop(ctx, TREES_COAST, x, y, r * 3.2, rng, () => tree(ctx, x, y, r, rng, ['#2f6a2a', '#43913a', '#6cb85a'])); }, { solid: true });
    scatter(ctx, env, 90, 10, 0, 1e9, (x, y) => prop(ctx, ['deco/arbusto'], x, y, 24 + rng() * 8, rng, () => bush(ctx, x, y, rng, ['#3a7a30', '#4c9a3e', '#5aa94b'])));
  },
  centro(ctx, env) {
    const { rng } = env;
    // jacarandás violetas y plátanos en las veredas
    scatter(ctx, env, 80, 14, -6, 110, (x, y) => {
      const r = 12 + rng() * 6, violet = rng() < 0.55;
      prop(ctx, [violet ? 'deco/jacaranda' : 'deco/ombu'], x, y, r * 3.2, rng,
        () => tree(ctx, x, y, r, rng, violet ? ['#6d3fa8', '#8e5fc4', '#b993e6'] : ['#2d6626', '#3b8731', '#5aa94b']));
    }, { solid: true });
    scatter(ctx, env, 14, 10, -6, 60, (x, y) => box(ctx, x, y, 20, 13, Math.floor(rng() * 2) * (Math.PI / 2), '#2c6e49', { sh: 3 }), { solid: true });
    scatter(ctx, env, 220, 70, 6, 1e9, (x, y) => building(ctx, x, y, rng), { solid: true });
  },
  glaciar(ctx, env) {
    const { rng } = env;
    scatter(ctx, env, 90, 16, 0, 1e9, (x, y) => { const r = 10 + rng() * 16; prop(ctx, ['deco/roca'], x, y, r * 2.4, rng, () => rock(ctx, x, y, r, rng, ['#6c7682', '#8994a0', '#b7c1cb'])); }, { solid: true });
    scatter(ctx, env, 60, 14, 0, 1e9, (x, y) => rock(ctx, x, y, 8 + rng() * 12, rng, ['#9fcde0', '#c9e8f3', '#f2fbff']), { solid: true });
    scatter(ctx, env, 240, 18, 0, 1e9, (x, y) => { const r = 12 + rng() * 10; prop(ctx, ['deco/arbol_pino'], x, y, r * 3.1, rng, () => pine(ctx, x, y, r, rng, true)); }, { solid: true });
  },
  cumbres(ctx, env) {
    const { rng } = env;
    scatter(ctx, env, 110, 18, 0, 1e9, (x, y) => { const r = 10 + rng() * 18; prop(ctx, ['deco/roca'], x, y, r * 2.4, rng, () => rock(ctx, x, y, r, rng, ['#6f6f6c', '#8c8c88', '#b0b0ab'])); }, { solid: true });
    scatter(ctx, env, 280, 18, 0, 1e9, (x, y) => { const r = 12 + rng() * 10; prop(ctx, ['deco/arbol_pino'], x, y, r * 3.1, rng, () => pine(ctx, x, y, r, rng, rng() < 0.3)); }, { solid: true });
  },
  conurbano(ctx, env) {
    const { rng } = env;
    scatter(ctx, env, 26, 130, 20, 1e9, (x, y) => {
      const w = 200 + rng() * 140, h = 130 + rng() * 90, ang = Math.floor(rng() * 2) * (Math.PI / 2);
      // galpones de chapa
      if (!drawPropBox(ctx, 'deco/techo_chapa', x, y, w, h, ang, 0.4, 16)) box(ctx, x, y, w, h, ang, pick(rng, ['#5b5f66', '#6b6258', '#4f5a52', '#5f5560']), { ribs: 8, skylights: true });
    }, { solid: true });
    scatter(ctx, env, 80, 32, 0, 1e9, (x, y) => {
      box(ctx, x, y, 60, 24, Math.floor(rng() * 4) * (Math.PI / 2), pick(rng, ['#b03a2e', '#1f618d', '#1e8449', '#ca6f1e', '#7d3c98']), { ribs: 4, sh: 4 });
    }, { solid: true });
    scatter(ctx, env, 50, 8, -10, 200, (x, y) => {
      if (drawProp(ctx, 'deco/tacho', x, y, 17, rng() * TAU)) return;
      ctx.fillStyle = pick(rng, ['#2e86c1', '#a04000', '#7f8c8d']);
      circle(ctx, x, y, 7);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.stroke();
    }, { solid: true });
  },
};

// Capas de suelo que van antes que la pista (nieve, charcos).
function groundExtras(ctx, env, th) {
  const { rng } = env;
  if (th.snow) {
    scatter(ctx, env, 60, 40, 10, 1e9, (x, y) => {
      ctx.globalAlpha = 0.85;
      lobes(ctx, x, y, 30 + rng() * 40, rng, '#e8eef2', 7, 0.6);
      ctx.globalAlpha = 1;
    });
  }
  if (th.puddles) {
    scatter(ctx, env, 60, 20, -20, 1e9, (x, y) => {
      ctx.fillStyle = 'rgba(70,90,120,0.35)';
      ctx.beginPath(); ctx.ellipse(x, y, 14 + rng() * 26, 8 + rng() * 14, rng() * TAU, 0, TAU); ctx.fill();
    });
    // grietas
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 140; i++) {
      let x = rng() * env.tr.width, y = rng() * env.tr.height;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (rng() - 0.5) * 50; y += (rng() - 0.5) * 50; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }
}

export function renderTrack(tr, th, seed) {
  const cv = document.createElement('canvas');
  cv.width = tr.width;
  cv.height = tr.height;
  const ctx = cv.getContext('2d');
  const rng = mulberry32(seed);
  const grid = buildDistGrid(tr, 24);
  const deco = tr.def.deco || {};
  const env = { tr, grid, rng, placed: [], lamps: [], spots: [], limit: { x: Infinity, y: Infinity } };
  drawGround(ctx, tr, th, rng);
  if (th.water) env.limit = drawWater(ctx, tr, th, rng);
  groundExtras(ctx, env, th);
  drawTrack(ctx, tr, th, rng, deco);
  paintRoad(ctx, tr, deco);
  placeBanners(ctx, env, deco);
  if (th.lampEvery) lampsAlong(ctx, tr, th.lampEvery, env.lamps, env.placed);
  env.lamps.push(...placeLandmarks(ctx, env, tr.def.landmarks));
  const standFlags = fanStand(ctx, env, deco.fans || ['#74acdf', '#ffffff', '#f6b40e']);
  const flags = [
    ...flagsAlongTrack(env, deco),
    ...flagsAround(env.spots, deco),
    ...standFlags.map((f, i) => ({ ...f, design: (deco.flags || ['arg'])[i % (deco.flags || ['arg']).length] })),
  ];
  DECOR[th.decor]?.(ctx, env);
  return { canvas: cv, ctx, lamps: env.lamps, flags, spots: env.spots };
}

// Moja la pista ya dibujada: todo más oscuro, el asfalto con brillo y los charcos.
export function wetRoad(ctx, tr, puddles, seed) {
  const rng = mulberry32(seed ^ 0x51ab), hw = tr.halfW;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = 'rgba(18,28,44,0.22)';
  ctx.fillRect(0, 0, tr.width, tr.height);
  strokeOffset(ctx, tr, 0, 2 * hw, 'rgba(10,18,32,0.36)');
  // el brillo del agua: vetas claras y largas a lo largo de la pista
  for (let k = 0; k < tr.n * 0.5; k++) {
    const i = Math.floor(rng() * tr.n), len = 4 + Math.floor(rng() * 9), off = (rng() * 2 - 1) * hw * 0.93;
    ctx.beginPath();
    for (let j = 0; j <= len; j++) {
      const q = (i + j) % tr.n, x = tr.xs[q] + tr.nx[q] * off, y = tr.ys[q] + tr.ny[q] * off;
      if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.lineWidth = 1.5 + rng() * 5;
    ctx.strokeStyle = `rgba(${170 + rng() * 40 | 0},205,235,${(0.03 + rng() * 0.06).toFixed(3)})`;
    ctx.stroke();
  }
  for (const p of puddles) puddle(ctx, p);
  ctx.restore();
}

// Un charco: borde irregular, reflejo del cielo y un brillo arriba.
function puddle(ctx, p) {
  const rng = mulberry32(Math.floor(p.shape * 1e9)), N = 14;
  const amp = Array.from({ length: N }, () => 0.86 + rng() * 0.26);
  const blob = (k) => {
    const pt = (j) => { const a = (j / N) * TAU, m = amp[(j + N) % N] * k; return [Math.cos(a) * p.rx * m, Math.sin(a) * p.ry * m]; };
    ctx.beginPath();
    for (let j = 0; j < N; j++) {
      const [x0, y0] = pt(j), [x1, y1] = pt(j + 1);
      if (!j) { const [xp, yp] = pt(-1); ctx.moveTo((xp + x0) / 2, (yp + y0) / 2); }
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.a);
  blob(1.1);
  ctx.fillStyle = 'rgba(8,14,26,0.4)';
  ctx.fill();
  blob(1);
  const g = ctx.createLinearGradient(-p.rx, -p.ry, p.rx, p.ry);
  g.addColorStop(0, 'rgba(120,158,190,0.78)');
  g.addColorStop(0.5, 'rgba(62,92,124,0.8)');
  g.addColorStop(1, 'rgba(150,186,212,0.74)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,234,248,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(235,246,255,0.26)';
  ctx.beginPath(); ctx.ellipse(-p.rx * 0.28, -p.ry * 0.36, p.rx * 0.36, p.ry * 0.13, 0.08, 0, TAU); ctx.fill();
  ctx.restore();
}

export function renderMinimap(tr, th, spots = [], size = 190) {
  const sc = size / Math.max(tr.width, tr.height);
  const pad = 6;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(tr.width * sc) + pad * 2;
  cv.height = Math.ceil(tr.height * sc) + pad * 2;
  const c = cv.getContext('2d');
  c.translate(pad, pad);
  c.scale(sc, sc);
  c.lineJoin = 'round';
  pathOffset(c, tr, 0);
  c.strokeStyle = 'rgba(0,0,0,0.7)';
  c.lineWidth = 2 * tr.halfW + 6 / sc;
  c.stroke();
  c.strokeStyle = th.minimap;
  c.lineWidth = 2 * tr.halfW;
  c.stroke();
  c.fillStyle = '#e63946';
  c.beginPath();
  c.arc(tr.xs[0], tr.ys[0], 4 / sc, 0, TAU);
  c.fill();
  // monumentos: una estrellita dorada
  for (const s of spots) {
    c.fillStyle = 'rgba(0,0,0,0.6)';
    star(c, s.x, s.y, 7.5 / sc, 3.5 / sc, 5, -Math.PI / 2);
    c.fillStyle = '#ffd23f';
    star(c, s.x, s.y, 5.5 / sc, 2.4 / sc, 5, -Math.PI / 2);
  }
  return { canvas: cv, scale: sc, pad };
}
