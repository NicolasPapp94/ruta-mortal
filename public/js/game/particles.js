// Sistema de partículas: humo, chispas, fuego, polvo, escombros y explosiones.
// Si están las animaciones (efectos/*.png) se usan; si no, se dibujan por código.
import { TAU } from './util.js';
import { has, drawFrame } from './assets.js';

const ADDITIVE = new Set(['spark', 'fire', 'flash']);

export class Particles {
  constructor(max = 1400) {
    this.list = [];
    this.max = max;
  }

  add(p) {
    if (this.list.length >= this.max) return;
    p.age = 0;
    p.life = p.life || 1;
    p.drag = p.drag ?? 2;
    this.list.push(p);
  }

  smoke(x, y, vx, vy, dark = false, size = 6) {
    this.add({
      type: 'smoke', x, y, vx: vx + (Math.random() - 0.5) * 30, vy: vy + (Math.random() - 0.5) * 30,
      size, grow: 22, life: 0.9 + Math.random() * 0.6, size0: size, rot: Math.random() * TAU,
      color: dark ? [35, 35, 38] : [150, 150, 150], alpha: dark ? 0.55 : 0.35, drag: 2.5,
      sheet: dark ? 'efectos/humo_negro' : 'efectos/humo',
    });
  }

  dust(x, y, color) {
    this.add({
      type: 'smoke', x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
      size: 5, grow: 18, life: 0.6 + Math.random() * 0.4, color, alpha: 0.35, drag: 3,
      size0: 5, rot: Math.random() * TAU, sheet: 'efectos/polvo',
    });
  }

  // Agua que levantan las ruedas con la pista mojada: una nube blanca que tapa un poco al que viene atrás.
  spray(x, y, vx, vy, size = 7, alpha = 0.2) {
    this.add({
      type: 'smoke', x: x + (Math.random() - 0.5) * 12, y: y + (Math.random() - 0.5) * 12,
      vx: vx + (Math.random() - 0.5) * 60, vy: vy + (Math.random() - 0.5) * 60,
      size, grow: 40, life: 0.35 + Math.random() * 0.35, color: [206, 222, 236], alpha, drag: 2.2,
    });
  }

  sparks(x, y, dx, dy, n = 6, speed = 260) {
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.6;
      const s = speed * (0.4 + Math.random());
      this.add({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.15 + Math.random() * 0.25, drag: 4 });
    }
    // en los golpes fuertes, además, el estallido de chispas animado
    if (n >= 8) this.anim('efectos/chispas', x, y, 26 + n, 0.22, Math.random() * TAU);
  }

  // Animación de una hoja (explosión, fogonazo, chispas): se reproduce una vez en su lugar.
  anim(sheet, x, y, size, life, rot = 0, light = false) {
    if (!has(sheet)) return false;
    this.add({ type: 'anim', sheet, x, y, vx: 0, vy: 0, size, life, rot, light, drag: 0 });
    return true;
  }

  // Fogonazo de la ametralladora; ang es hacia dónde apunta el auto.
  muzzle(x, y, ang) {
    if (!this.anim('efectos/fogonazo', x, y, 18, 0.06, ang - Math.PI / 2, true)) this.flash(x, y, 7, 0.05);
  }

  flame(x, y, vx, vy) {
    this.add({
      type: 'fire', x, y, vx: vx + (Math.random() - 0.5) * 40, vy: vy + (Math.random() - 0.5) * 40,
      size: 6 + Math.random() * 4, grow: -14, life: 0.18 + Math.random() * 0.12, drag: 3, phase: Math.random(), rot: Math.random() * TAU,
    });
  }

  fire(x, y) {
    this.add({
      type: 'fire', x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30,
      size: 5 + Math.random() * 5, grow: -6, life: 0.35 + Math.random() * 0.3, drag: 1, phase: Math.random(), rot: Math.random() * TAU,
    });
  }

  flash(x, y, size, life = 0.12) {
    this.add({ type: 'flash', x, y, vx: 0, vy: 0, size, grow: size * 2, life, drag: 0 });
  }

  explosion(x, y, scale = 1, sheet = 'efectos/explosion_auto') {
    // con la animación: la bola de fuego dibujada, más escombros, chispas y humo que queda
    if (this.anim(sheet, x, y, 130 * scale, 0.95, Math.random() * TAU, true)) {
      this.flash(x, y, 40 * scale, 0.15);
      for (let i = 0; i < 10 * scale; i++) {
        const a = Math.random() * TAU, s = (150 + Math.random() * 300) * scale;
        this.add({
          type: 'debris', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 2 + Math.random() * 3,
          rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 20, life: 0.6 + Math.random() * 0.6, drag: 3,
        });
      }
      for (let i = 0; i < 5 * scale; i++) this.smoke(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, 0, 0, true, 12 * scale);
      this.sparks(x, y, 1, 0, 7, 420);
      this.sparks(x, y, -1, 0, 7, 420);
      return;
    }
    this.flash(x, y, 50 * scale, 0.2);
    this.add({ type: 'ring', x, y, vx: 0, vy: 0, size: 10, grow: 420 * scale, life: 0.4, drag: 0 });
    for (let i = 0; i < 26 * scale; i++) {
      const a = Math.random() * TAU, s = (60 + Math.random() * 240) * scale;
      this.add({
        type: 'fire', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        size: (10 + Math.random() * 14) * scale, grow: -10, life: 0.4 + Math.random() * 0.5, drag: 3,
      });
    }
    for (let i = 0; i < 16 * scale; i++) {
      const a = Math.random() * TAU, s = (40 + Math.random() * 120) * scale;
      this.add({
        type: 'smoke', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 12 * scale, grow: 40,
        life: 1.2 + Math.random() * 1, color: [30, 30, 32], alpha: 0.6, drag: 2,
      });
    }
    for (let i = 0; i < 12 * scale; i++) {
      const a = Math.random() * TAU, s = (150 + Math.random() * 300) * scale;
      this.add({
        type: 'debris', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 2 + Math.random() * 3,
        rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 20, life: 0.6 + Math.random() * 0.6, drag: 3,
      });
    }
    this.sparks(x, y, 1, 0, 14, 420);
    this.sparks(x, y, -1, 0, 14, 420);
  }

  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) { L[i] = L[L.length - 1]; L.pop(); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy *= k;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.grow) p.size = Math.max(0.5, p.size + p.grow * dt);
      if (p.vr) p.rot += p.vr * dt;
    }
  }

  draw(ctx, view) {
    const { x0, y0, x1, y1 } = view;
    const inView = (p) => p.x > x0 - 60 && p.x < x1 + 60 && p.y > y0 - 60 && p.y < y1 + 60;
    for (const p of this.list) {
      if (!inView(p)) continue;
      const t = p.age / p.life;
      if (p.type === 'anim') { drawFrame(ctx, p.sheet, t, p.x, p.y, p.size, p.rot); continue; }
      // humo, polvo y fuego con su animación (el fuego en loop, cada llama arranca en otro cuadro)
      if (p.sheet && has(p.sheet)) { drawFrame(ctx, p.sheet, t, p.x, p.y, (p.size0 + (p.grow || 0) * p.life) * 2.6, p.rot, Math.min(1, p.alpha * 2)); continue; }
      if (p.type === 'fire' && has('efectos/fuego')) {
        drawFrame(ctx, 'efectos/fuego', ((p.phase || 0) + p.age * 1.6) % 1, p.x, p.y, Math.max(4, p.size) * 3, p.rot || 0, 1 - t * t);
        continue;
      }
      if (ADDITIVE.has(p.type)) continue;
      if (p.type === 'smoke') {
        ctx.fillStyle = `rgba(${p.color[0]},${p.color[1]},${p.color[2]},${p.alpha * (1 - t)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
      } else if (p.type === 'debris') {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = '#222';
        ctx.fillRect(-p.size, -p.size / 2, p.size * 2, p.size);
        ctx.restore();
      } else if (p.type === 'ring') {
        ctx.strokeStyle = `rgba(255,220,160,${0.6 * (1 - t)})`;
        ctx.lineWidth = 4 * (1 - t) + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      if (!ADDITIVE.has(p.type) || !inView(p)) continue;
      if (p.type === 'fire' && has('efectos/fuego')) continue;
      const t = p.age / p.life;
      if (p.type === 'spark') {
        ctx.strokeStyle = `rgba(255,${200 - t * 120 | 0},90,${1 - t})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
      } else if (p.type === 'fire') {
        const g = 200 - t * 170 | 0;
        ctx.fillStyle = `rgba(255,${g},${40 - t * 40 | 0},${0.85 * (1 - t)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size), 0, TAU); ctx.fill();
      } else if (p.type === 'flash') {
        ctx.fillStyle = `rgba(255,240,200,${0.8 * (1 - t)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Luces para la pista nocturna (fuego y fogonazos iluminan).
  lights() {
    return this.list.filter((p) => (p.type === 'fire' && p.size > 8) || p.type === 'flash' || (p.type === 'anim' && p.light && p.age < p.life * 0.5));
  }
}
