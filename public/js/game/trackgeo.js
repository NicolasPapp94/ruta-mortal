// Geometría de pista: arma la línea central muestreada cada ~8px, con tangentes,
// normales y curvatura. Todo el juego (muros, progreso, IA) se apoya en esto.
import { mod, wrapAngle } from './util.js';

const STEP = 8;
const MARGIN = 420;

function dist(a, b) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

// Suavizado de Chaikin (converge a una B-spline): los puntos son "imanes" y la curva
// nunca se pasa de largo, así las curvas salen redondas y sin picos en el vértice.
function splineDense(pts, iters = 6) {
  let p = pts.map((q) => [q[0], q[1]]);
  for (let k = 0; k < iters; k++) {
    const out = [];
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = out;
  }
  return p;
}

// Polígono con esquinas redondeadas con arcos de radio r (filete).
function filletPoly(pts, R) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const P = pts[(i - 1 + n) % n], V = pts[i], N = pts[(i + 1) % n];
    const r = V[2] ?? R;
    let d1 = [P[0] - V[0], P[1] - V[1]], d2 = [N[0] - V[0], N[1] - V[1]];
    const l1 = Math.hypot(d1[0], d1[1]), l2 = Math.hypot(d2[0], d2[1]);
    d1 = [d1[0] / l1, d1[1] / l1];
    d2 = [d2[0] / l2, d2[1] / l2];
    const theta = Math.acos(Math.max(-1, Math.min(1, d1[0] * d2[0] + d1[1] * d2[1])));
    if (theta > Math.PI - 0.01) { out.push([V[0], V[1]]); continue; }
    const t = r / Math.tan(theta / 2);
    const T1 = [V[0] + d1[0] * t, V[1] + d1[1] * t], T2 = [V[0] + d2[0] * t, V[1] + d2[1] * t];
    const bx = d1[0] + d2[0], by = d1[1] + d2[1], bl = Math.hypot(bx, by);
    const h = r / Math.sin(theta / 2);
    const C = [V[0] + (bx / bl) * h, V[1] + (by / bl) * h];
    const a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]);
    const da = wrapAngle(Math.atan2(T2[1] - C[1], T2[0] - C[0]) - a1);
    const steps = Math.max(4, Math.ceil((Math.abs(da) * r) / 6));
    for (let k = 0; k <= steps; k++) {
      const a = a1 + (da * k) / steps;
      out.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]);
    }
  }
  return out;
}

function resampleClosed(dense, step) {
  const n = dense.length;
  const segLen = new Float64Array(n);
  let total = 0;
  for (let i = 0; i < n; i++) {
    segLen[i] = dist(dense[i], dense[(i + 1) % n]);
    total += segLen[i];
  }
  const N = Math.round(total / step);
  const st = total / N;
  const xs = new Float32Array(N), ys = new Float32Array(N);
  let seg = 0, segStart = 0;
  for (let k = 0; k < N; k++) {
    const target = k * st;
    while (seg < n - 1 && segStart + segLen[seg] < target) { segStart += segLen[seg]; seg++; }
    const a = dense[seg], b = dense[(seg + 1) % n];
    const w = segLen[seg] > 0 ? Math.min(1, (target - segStart) / segLen[seg]) : 0;
    xs[k] = a[0] + (b[0] - a[0]) * w;
    ys[k] = a[1] + (b[1] - a[1]) * w;
  }
  return { xs, ys, n: N, step: st, length: total };
}

export function buildTrack(def) {
  const dense = def.type === 'poly' ? filletPoly(def.points, def.radius) : splineDense(def.points);
  const { xs, ys, n, step, length } = resampleClosed(dense, STEP);
  const halfW = def.width / 2, shoulder = def.shoulder, wallDist = halfW + shoulder;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, xs[i]); maxX = Math.max(maxX, xs[i]);
    minY = Math.min(minY, ys[i]); maxY = Math.max(maxY, ys[i]);
  }
  const ox = MARGIN + wallDist - minX, oy = MARGIN + wallDist - minY;
  for (let i = 0; i < n; i++) { xs[i] += ox; ys[i] += oy; }
  const width = Math.ceil(maxX - minX + 2 * (MARGIN + wallDist) + (def.extraRight || 0));
  const height = Math.ceil(maxY - minY + 2 * (MARGIN + wallDist) + (def.extraBottom || 0));

  const tx = new Float32Array(n), ty = new Float32Array(n);
  const nx = new Float32Array(n), ny = new Float32Array(n);
  const ang = new Float32Array(n), curv = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i - 1 + n) % n, b = (i + 1) % n;
    let dx = xs[b] - xs[a], dy = ys[b] - ys[a];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    tx[i] = dx; ty[i] = dy;
    nx[i] = -dy; ny[i] = dx;
    ang[i] = Math.atan2(dy, dx);
  }
  // Curvatura con signo, en radianes por muestra (suavizada).
  for (let i = 0; i < n; i++) {
    curv[i] = wrapAngle(ang[(i + 3) % n] - ang[(i - 3 + n) % n]) / 6;
  }

  const tr = { def, n, step, length, xs, ys, tx, ty, nx, ny, curv, halfW, shoulder, wallDist, width, height, maxX: maxX + ox, maxY: maxY + oy };

  // Busca el punto de la línea central más cercano, mirando sólo cerca del anterior.
  tr.nearest = (x, y, hint, win = 40) => {
    let best = hint, bd = Infinity;
    for (let k = -win; k <= win; k++) {
      const i = (hint + k + n) % n;
      const dx = x - xs[i], dy = y - ys[i];
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  tr.nearestGlobal = (x, y) => {
    let best = 0, bd = Infinity;
    for (let i = 0; i < n; i++) {
      const dx = x - xs[i], dy = y - ys[i];
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  tr.indexAt = (s) => Math.round(mod(s, length) / step) % n;
  tr.posAt = (s, lat = 0) => {
    const i = tr.indexAt(s);
    return { x: xs[i] + nx[i] * lat, y: ys[i] + ny[i] * lat, a: Math.atan2(ty[i], tx[i]), i };
  };
  return tr;
}

// Posición de largada (grilla escalonada de a dos, detrás de la línea).
export function gridPos(tr, slot) {
  const row = Math.floor(slot / 2), col = slot % 2;
  const s = tr.length - 70 - row * 85 - col * 38;
  const lat = (col === 0 ? -1 : 1) * tr.halfW * 0.42;
  const p = tr.posAt(s, lat);
  return { ...p, s: mod(s, tr.length), lat };
}

// Grilla gruesa con la distancia de cada celda a la línea central (para decorar).
export function buildDistGrid(tr, cell = 24) {
  const gw = Math.ceil(tr.width / cell), gh = Math.ceil(tr.height / cell);
  const d = new Float32Array(gw * gh);
  const stride = 3;
  for (let gy = 0; gy < gh; gy++) {
    const cy = (gy + 0.5) * cell;
    for (let gx = 0; gx < gw; gx++) {
      const cx = (gx + 0.5) * cell;
      let bd = Infinity;
      for (let i = 0; i < tr.n; i += stride) {
        const dx = cx - tr.xs[i], dy = cy - tr.ys[i];
        const q = dx * dx + dy * dy;
        if (q < bd) bd = q;
      }
      d[gy * gw + gx] = Math.sqrt(bd);
    }
  }
  return {
    cell, gw, gh, d,
    at(x, y) {
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
      if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return 0;
      return d[gy * gw + gx];
    },
  };
}

// Chequeo de diseño: radio mínimo de curva y separación entre tramos.
export function validateTrack(tr) {
  let minR = Infinity, minRAt = null;
  for (let i = 0; i < tr.n; i++) {
    const c = Math.abs(tr.curv[i]);
    const R = c > 1e-6 ? tr.step / c : Infinity;
    if (R < minR) { minR = R; minRAt = [Math.round(tr.xs[i]), Math.round(tr.ys[i])]; }
  }
  const need = 2 * tr.wallDist + 30;
  const skip = Math.ceil((tr.wallDist * 3.2) / tr.step);
  let minSep = Infinity, minSepAt = null;
  for (let i = 0; i < tr.n; i += 2) {
    for (let j = i + skip; j < tr.n; j += 2) {
      const gap = Math.min(j - i, tr.n - (j - i));
      if (gap < skip) continue;
      const d = Math.hypot(tr.xs[i] - tr.xs[j], tr.ys[i] - tr.ys[j]);
      if (d < minSep) { minSep = d; minSepAt = [Math.round(tr.xs[i]), Math.round(tr.ys[i])]; }
    }
  }
  return {
    id: tr.def.id, length: Math.round(tr.length), size: [tr.width, tr.height],
    minR: Math.round(minR), needR: Math.round(tr.wallDist + 20), minRAt,
    minSep: Math.round(minSep), needSep: Math.round(need), minSepAt,
    ok: minR >= tr.wallDist + 20 && minSep >= need,
  };
}
