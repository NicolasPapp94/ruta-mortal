// Contador de cuadros por segundo: siempre a la vista en la esquina de arriba a la derecha (menús y carrera).
// El número grande es el promedio del último segundo; "mín" es el peor momento de los últimos cinco (el 1% de
// los cuadros más lentos: un solo tironcito suelto no lo mueve, una bajada de verdad sí).
const SPAN = 5000, AVG = 1000;
const color = (v) => (v >= 60 ? 'ok' : v >= 40 ? 'warn' : 'bad');

export const fps = {
  bottom: 0,   // hasta dónde llega el cartelito, en píxeles (el minimapa arranca abajo)
  now: 0, low: 0,
  race: null,  // duración de cada cuadro de la carrera que se está corriendo (para el registro)

  start() {
    const box = document.createElement('div');
    box.id = 'fps';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<b>–</b><span>FPS</span><small></small>';
    document.body.appendChild(box);
    const [num, , min] = box.children;
    const times = []; // [momento, duración]
    let last = performance.now(), shown = last + 1500; // el primer segundo y medio es pura carga: no cuenta
    const tick = (t) => {
      requestAnimationFrame(tick);
      const d = t - last;
      last = t;
      // al volver de otra pestaña hay un hueco enorme que no es un cuadro lento: se arranca de nuevo
      if (d > 1000) { times.length = 0; shown = t; return; }
      if (d <= 0 || t < shown - 1000) return;
      times.push([t, d]);
      this.race?.push(d);
      if (t - shown < 500) return;
      shown = t;
      while (times.length && t - times[0][0] > SPAN) times.shift();
      const recent = times.filter((x) => t - x[0] <= AVG);
      this.now = Math.round((1000 * recent.length) / recent.reduce((s, x) => s + x[1], 0));
      this.low = Math.min(this.now, lowOf(times.map((x) => x[1])));
      num.textContent = this.now;
      min.textContent = `mín ${this.low}`;
      box.className = color(this.now);
      min.className = color(this.low);
      this.bottom = box.offsetTop + box.offsetHeight;
    };
    requestAnimationFrame(tick);
  },

  // Cuánto rindió la carrera entera (se guarda en el registro para saber si hay algo que mejorar).
  startRace() { this.race = []; },
  endRace() {
    const d = this.race || [];
    this.race = null;
    if (d.length < 60) return null;
    return {
      prom: Math.round((1000 * d.length) / d.reduce((s, v) => s + v, 0)), min: lowOf(d),
      ancho: Math.round(window.innerWidth * window.devicePixelRatio), alto: Math.round(window.innerHeight * window.devicePixelRatio),
    };
  },
};

function lowOf(list) {
  const s = [...list].sort((a, b) => b - a);
  return Math.round(1000 / (s[Math.floor(s.length * 0.01)] || 1000));
}
