// Sonido con WebAudio. Si en public/sfx/ hay archivos (mp3, ogg o wav) con los nombres de abajo, se
// usan esos; lo que falte se sintetiza en el momento. Varias versiones del mismo sonido se llaman
// disparo.mp3, disparo_2.mp3, disparo_3.mp3... y el juego elige una al azar cada vez.
//
// Nombres que reconoce (ver assets_nuevos/PEDIDO_SONIDOS.md):
//   motor_bajo, motor_alto (loops). Opcionales, más específicos: por cantidad de cilindros
//   (motor_bajo_6cil, motor_alto_8cil...) o por auto (motor_bajo_chevy...).
//   derrape (loop), disparo, impacto, choque, explosion, petardeo, nitro, mina, moneda, item,
//   semaforo, largada, click, compra, error, lluvia (loop), trueno, charco
//   y los de los jefes: aviso, bocina, embestida, volantazo, coraza, lata, mira

const MASTER = 0.6;

// Volumen de cada archivo (los archivos se normalizan al cargarlos, esto los equilibra entre sí).
const FILE_VOL = {
  disparo: 0.4, impacto: 0.32, choque: 0.55, explosion: 0.85, petardeo: 0.3, nitro: 0.45, mina: 0.35,
  moneda: 0.3, item: 0.35, semaforo: 0.25, largada: 0.25, click: 0.2, compra: 0.3, error: 0.3,
  trueno: 0.6, charco: 0.35,
  aviso: 0.35, bocina: 0.5, embestida: 0.6, volantazo: 0.4, coraza: 0.4, lata: 0.4, mira: 0.35,
};
// Los que se repiten muy seguido se cortan a esta duración (segundos) para que no se empasten.
// La largada también: el archivo dura de más y termina con un chasquido.
const FILE_MAX = { disparo: 0.17, impacto: 0.35, petardeo: 0.3, click: 0.2, moneda: 0.6, largada: 0.7 };
// Los loops de motor se graban a un régimen fijo; el juego los acelera o frena según las vueltas.
// Las de los archivos que ya están se midieron: si cambiás uno, hay que volver a medirlo.
const FILE_RPM = { motor_bajo: 1500, motor_alto: 4500, motor_bajo_4cil: 2660, motor_alto_4cil: 4560 };
const LOOPS = /^(motor_|derrape|lluvia)/;
const ENGINE_RMS = 0.4; // volumen parejo de los loops de motor

// El motor de cada auto: cilindros, régimen y carácter. El sonido se arma explosión por explosión,
// así que un 4 cilindros, un 6, un V8 y un V12 suenan distinto (y cada uno con sus vueltas).
//   body: resonancia del escape (más alto = más chillón), grit: aspereza, lope: desparejo entre cilindros
const ENGINES = {
  f147: { cyl: 4, idle: 950, red: 6800, body: 3.4, grit: 0.55, lope: 0.12 },
  r12: { cyl: 4, idle: 850, red: 6200, body: 3.0, grit: 0.45, lope: 0.1 },
  falcon: { cyl: 6, idle: 650, red: 5200, body: 2.2, grit: 0.35, lope: 0.08 },
  torino: { cyl: 6, idle: 700, red: 5800, body: 2.5, grit: 0.4, lope: 0.08 },
  valiant: { cyl: 6, idle: 680, red: 5600, body: 2.1, grit: 0.38, lope: 0.08 },
  chevy: { cyl: 8, idle: 700, red: 6000, body: 1.9, grit: 0.45, lope: 0.28 },
  porsche: { cyl: 6, idle: 900, red: 7200, body: 2.7, grit: 0.5, lope: 0.06 },
  stratos: { cyl: 6, idle: 950, red: 7600, body: 2.9, grit: 0.55, lope: 0.07 },
  m1: { cyl: 6, idle: 950, red: 8000, body: 3.0, grit: 0.45, lope: 0.05 },
  countach: { cyl: 12, idle: 900, red: 7800, body: 2.3, grit: 0.35, lope: 0.04 },
  testarossa: { cyl: 12, idle: 900, red: 7000, body: 2.2, grit: 0.35, lope: 0.04 },
  f40: { cyl: 8, idle: 1000, red: 7800, body: 2.7, grit: 0.6, lope: 0.1 },
};
// Caja de cuatro: hasta qué fracción de la velocidad máxima estira cada marcha.
const GEARS = [0.28, 0.52, 0.78, 1.12];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Un loop de motor a un régimen fijo, armado con las explosiones de cada cilindro: un golpe de
// presión (da el tono), la resonancia del escape (el carácter) y ruido (la aspereza). Cada cilindro
// pega un poco distinto y cada explosión se corre apenas, como en un motor de verdad.
function engineBuffer(ctx, eng, rpm, seed) {
  const sr = ctx.sampleRate;
  const f0 = (rpm * eng.cyl) / 120; // explosiones por segundo
  const n = eng.cyl * 4; // cuatro ciclos completos
  const len = Math.round((n * sr) / f0);
  const per = len / n;
  const out = new Float32Array(len);
  const rnd = rng(seed);
  const cylAmp = Array.from({ length: eng.cyl }, () => 1 - eng.lope * rnd());
  const fb = f0 * eng.body;
  const tb = 1.1 / f0, tn = 0.3 / f0, tc = 0.06 / f0, pw = 0.35 / f0;
  const span = Math.min(len, Math.round(per * 3));
  const a = 1 - Math.exp((-2 * Math.PI * Math.min(fb * 2.5, sr * 0.45)) / sr);
  for (let k = 0; k < n; k++) {
    const amp = cylAmp[k % eng.cyl] * (0.9 + 0.1 * rnd());
    const start = Math.round(k * per + (rnd() - 0.5) * per * 0.06);
    const ph = rnd() * 0.25;
    let lp = 0;
    for (let i = 0; i < span; i++) {
      const t = i / sr;
      const w = rnd() * 2 - 1;
      lp += a * (w - lp);
      const v = (t < pw ? 1.2 * Math.sin((Math.PI * t) / pw) : 0)
        + Math.sin(2 * Math.PI * (fb * t + ph)) * Math.exp(-t / tb)
        + 1.6 * lp * Math.exp(-t / tn)
        + eng.grit * w * Math.exp(-t / tc);
      out[(start + i + len) % len] += amp * v;
    }
  }
  let mean = 0;
  for (let i = 0; i < len; i++) mean += out[i];
  mean /= len;
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i] - mean));
  for (let i = 0; i < len; i++) out[i] = Math.tanh((1.6 * (out[i] - mean)) / peak);
  let p2 = 0;
  for (let i = 0; i < len; i++) p2 = Math.max(p2, Math.abs(out[i]));
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (out[i] / p2) * 0.9;
  return buf;
}

// Todo a un solo canal: varios archivos generados vienen cargados a un parlante, y en el juego los
// sonidos pasan en el centro de la pantalla. Si al sumar los canales se anulan, usa el más fuerte.
function toMono(ctx, buf) {
  if (buf.numberOfChannels < 2) return buf;
  const l = buf.getChannelData(0), r = buf.getChannelData(1), n = buf.length;
  const out = ctx.createBuffer(1, n, buf.sampleRate), d = out.getChannelData(0);
  let el = 0, er = 0, em = 0;
  for (let i = 0; i < n; i++) { d[i] = (l[i] + r[i]) / 2; el += l[i] * l[i]; er += r[i] * r[i]; em += d[i] * d[i]; }
  if (em < Math.max(el, er) * 0.2) d.set(el > er ? l : r);
  return out;
}

// Algunos loops generados traen un hueco en el medio, pero el final empalma con el principio.
// Junta esas dos puntas (o se queda con el tramo que suena) y empareja el volumen.
function closeGap(ctx, buf) {
  const sr = buf.sampleRate, src = buf.getChannelData(0), w = Math.round(sr * 0.02);
  const n = Math.floor(buf.length / w), env = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    let e = 0;
    for (let i = k * w; i < (k + 1) * w; i++) e += src[i] * src[i];
    env[k] = Math.sqrt(e / w);
  }
  const lim = Math.max(...env) * 0.15;
  let best = 0, start = 0, run = 0;
  for (let k = 0; k < n * 2; k++) { // dos vueltas: el tramo puede cruzar del final al principio
    run = env[k % n] > lim ? run + 1 : 0;
    if (run > best && run <= n) { best = run; start = k - run + 1; }
  }
  if (n - best < 12 || best < 20) return buf; // sin hueco (menos de 0,25 s), o no hay nada que rescatar
  const at = (k) => env[(start + clamp(k, 0, best - 1)) % n];
  let mean = 0;
  for (let k = 0; k < best; k++) mean += at(k) / best;
  const gain = Array.from({ length: best }, (_, k) => {
    let m = 0;
    for (let j = -3; j <= 3; j++) m += at(k + j) / 7;
    return clamp(mean / m, 0.4, 2.5);
  });
  const L = best * w, out = ctx.createBuffer(1, L, sr), dst = out.getChannelData(0);
  for (let i = 0; i < L; i++) {
    const p = i / w - 0.5, k = Math.floor(p), f = p - k;
    const g = gain[clamp(k, 0, best - 1)] * (1 - f) + gain[clamp(k + 1, 0, best - 1)] * f;
    dst[i] = src[(start * w + i) % (n * w)] * g;
  }
  return normalize(out);
}

// Prepara un archivo para que suene en loop sin "clic": le saca el silencio de las puntas y funde
// el final con el principio.
function makeLoop(ctx, buf) {
  const ch = buf.numberOfChannels, sr = buf.sampleRate;
  const data = Array.from({ length: ch }, (_, i) => buf.getChannelData(i));
  const loud = (i) => data.some((d) => Math.abs(d[i]) > 0.003);
  let a = 0, b = buf.length - 1;
  while (a < b && !loud(a)) a++;
  while (b > a && !loud(b)) b--;
  const L = b - a + 1;
  const X = Math.min(Math.round(sr * 0.06), Math.floor(L / 4));
  if (L < sr * 0.1) return buf;
  const out = ctx.createBuffer(ch, L - X, sr);
  for (let c = 0; c < ch; c++) {
    const src = data[c], dst = out.getChannelData(c);
    for (let i = 0; i < L - X; i++) dst[i] = src[a + i];
    for (let i = 0; i < X; i++) {
      const k = i / X;
      dst[i] = src[a + i] * Math.sqrt(k) + src[a + L - X + i] * Math.sqrt(1 - k);
    }
  }
  return out;
}

// Los efectos tienen que sonar en el momento justo: les saca el silencio del principio (los generados
// suelen traer hasta 150 ms) y la cola muda, y los corta con una bajada suave si son más largos que max.
// Si antes del golpe hay un ruidito suelto y después silencio, también lo saltea: si no, llega tarde.
function trimHit(ctx, buf, max = Infinity) {
  const ch = buf.numberOfChannels, sr = buf.sampleRate;
  const data = Array.from({ length: ch }, (_, i) => buf.getChannelData(i));
  const over = (i, v) => data.some((d) => Math.abs(d[i]) > v);
  let a = 0, b = buf.length - 1;
  while (a < b && !over(a, 0.06)) a++;
  while (b > a && !over(b, 0.01)) b--;
  let hit = a;
  while (hit < b && !over(hit, 0.25)) hit++;
  for (let i = hit, quiet = 0; i > a; i--) {
    quiet = over(i, 0.02) ? 0 : quiet + 1;
    if (quiet < sr * 0.03) continue;
    a = i + quiet - 1;
    while (a < hit && !over(a, 0.06)) a++;
    break;
  }
  a = Math.max(0, a - Math.round(sr * 0.004));
  const L = Math.min(b - a + 1, Math.round(sr * Math.min(max, 30)));
  if (L < sr * 0.02) return buf;
  const fin = Math.min(Math.round(sr * 0.003), a), fout = Math.min(Math.round(sr * 0.06), L >> 1);
  const out = ctx.createBuffer(ch, L, sr);
  for (let c = 0; c < ch; c++) {
    const dst = out.getChannelData(c);
    for (let i = 0; i < L; i++) dst[i] = data[c][a + i] * Math.min(1, fin ? i / fin : 1, (L - i) / fout);
  }
  return out;
}

function normalize(buf, to = 0.9) {
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  }
  if (peak < 1e-4) return buf;
  const k = to / peak;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= k;
  }
  return buf;
}

function rmsOf(buf) {
  const d = buf.getChannelData(0);
  let e = 0;
  for (let i = 0; i < d.length; i++) e += d[i] * d[i];
  return Math.sqrt(e / d.length);
}

// Lleva un sonido a un volumen parejo. Los loops de motor van al de los sintetizados, así el cruce de
// baja a alta no pega un salto; las versiones de un mismo efecto, al de la más fuerte.
function level(buf, rms) {
  const d = buf.getChannelData(0);
  const k = rms / Math.max(1e-4, rmsOf(buf));
  for (let i = 0; i < d.length; i++) d[i] *= k;
  return buf;
}

class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try { this.muted = localStorage.getItem('rm.muted') === '1'; } catch {}
    this.last = {};
    this.samples = new Map(); // nombre -> [AudioBuffer, ...]
    this.engineBufs = new Map(); // auto -> { low, high, rpmLow, rpmHigh }
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    // un compresor al final: junta todo y evita que las explosiones saturen
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4;
    comp.attack.value = 0.003; comp.release.value = 0.2;
    comp.connect(c.destination);
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : MASTER;
    this.master.connect(comp);
    const len = c.sampleRate * 1.5;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.loadSamples();
  }

  async loadSamples() {
    let files = [];
    try { files = await (await fetch('/api/sfx')).json(); } catch { return; }
    await Promise.all(files.map(async (f) => {
      try {
        const raw = await (await fetch(`/sfx/${encodeURIComponent(f)}`)).arrayBuffer();
        let buf = normalize(toMono(this.ctx, await this.ctx.decodeAudioData(raw)));
        const name = f.replace(/\.[^.]+$/, '').toLowerCase().replace(/_\d+$/, '');
        buf = LOOPS.test(name) ? makeLoop(this.ctx, closeGap(this.ctx, buf)) : normalize(trimHit(this.ctx, buf, FILE_MAX[name]));
        if (!this.samples.has(name)) this.samples.set(name, []);
        this.samples.get(name).push(buf);
      } catch {}
    }));
    // los que se repiten seguido alternan versiones al azar: si una suena más baja, se nota en la ráfaga
    for (const name of Object.keys(FILE_MAX)) {
      const list = this.samples.get(name) || [];
      const top = Math.max(...list.map(rmsOf));
      if (list.length > 1) for (const b of list) level(b, top);
    }
    this.engineBufs.clear();
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('rm.muted', m ? '1' : '0'); } catch {}
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : MASTER, this.ctx.currentTime, 0.05);
  }

  ok(name, minGap) {
    if (!this.ctx || this.muted) return false;
    const t = this.ctx.currentTime;
    if (minGap && this.last[name] && t - this.last[name] < minGap) return false;
    this.last[name] = t;
    return true;
  }

  // Toca un archivo si existe (una de sus versiones, con el tono apenas variado). Con dur, solo el comienzo.
  play(name, vol = 1, { rate = 1, vary = 0.05, delay = 0, dur = 0 } = {}) {
    const list = this.samples.get(name);
    if (!list || !this.ctx) return false;
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    const g = c.createGain();
    g.gain.value = vol * (FILE_VOL[name] ?? 0.4);
    s.connect(g); g.connect(this.master);
    const t = c.currentTime + delay;
    s.start(t);
    if (dur) {
      g.gain.setValueAtTime(g.gain.value, t + dur * 0.8);
      g.gain.linearRampToValueAtTime(0, t + dur);
      s.stop(t + dur);
    }
    return true;
  }

  env(gainNode, t, peak, attack, decay) {
    gainNode.gain.setValueAtTime(0.0001, t);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  noiseBurst({ vol = 0.3, dur = 0.1, type = 'bandpass', freq = 1500, q = 1, freqEnd = null, attack = 0.004, delay = 0 }) {
    const c = this.ctx, t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + dur);
    const g = c.createGain();
    this.env(g, t, vol, attack, dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + attack + dur + 0.05);
  }

  tone({ freq = 440, freqEnd = null, dur = 0.15, type = 'sine', vol = 0.2, delay = 0, attack = 0.005 }) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + dur);
    const g = c.createGain();
    this.env(g, t, vol, attack, dur);
    o.connect(g); g.connect(this.master);
    o.start(t);
    o.stop(t + attack + dur + 0.05);
  }

  // Notas que se sostienen y se cortan de golpe (bocinas).
  hold({ freqs, dur, type = 'sawtooth', vol = 0.1, cut = 2600, delay = 0 }) {
    const c = this.ctx, t = c.currentTime + delay, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = cut;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.setValueAtTime(vol, t + dur - 0.05);
    g.gain.linearRampToValueAtTime(0, t + dur);
    f.connect(g); g.connect(this.master);
    for (const q of freqs) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = q;
      o.connect(f);
      o.start(t); o.stop(t + dur + 0.03);
    }
  }

  // ---- motor (sólo el auto del jugador) ----

  // Los dos loops del motor de un auto: uno grave (ralentí y vueltas bajas) y uno alto. Si hay
  // archivos de motor se usan esos; si no, se arman con los cilindros del auto.
  engineBufsFor(carId) {
    if (this.engineBufs.has(carId)) return this.engineBufs.get(carId);
    const eng = ENGINES[carId] || ENGINES.r12;
    const file = (k) => [`${k}_${carId}`, `${k}_${eng.cyl}cil`, k].find((n) => this.samples.has(n));
    const fl = file('motor_bajo'), fh = file('motor_alto');
    let r;
    if (fl && fh) {
      r = {
        low: level(this.samples.get(fl)[0], ENGINE_RMS), high: level(this.samples.get(fh)[0], ENGINE_RMS),
        rpmLow: FILE_RPM[fl] || FILE_RPM.motor_bajo, rpmHigh: FILE_RPM[fh] || FILE_RPM.motor_alto,
      };
    } else {
      const rpmLow = eng.idle * 1.5, rpmHigh = eng.red * 0.62;
      const seed = [...carId].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7);
      r = { low: engineBuffer(this.ctx, eng, rpmLow, seed), high: engineBuffer(this.ctx, eng, rpmHigh, seed + 1), rpmLow, rpmHigh };
    }
    r.eng = eng;
    // entre qué vueltas se pasa del loop de baja al de alta (con lugar aunque estén grabados cerca)
    const mid = Math.sqrt(r.rpmLow * r.rpmHigh);
    r.x0 = Math.min(r.rpmLow * 1.35, mid * 0.82);
    r.x1 = Math.max(r.rpmHigh * 0.8, mid * 1.3);
    this.engineBufs.set(carId, r);
    return r;
  }

  engineStart(carId = 'r12', rain = false) {
    if (!this.ctx || this.engine) return;
    const c = this.ctx;
    const B = this.engineBufsFor(carId);
    const loop = (buf) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; return s; };
    const sL = loop(B.low), sH = loop(B.high);
    const gL = c.createGain(), gH = c.createGain();
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 800; f.Q.value = 0.7;
    const out = c.createGain();
    out.gain.value = 0;
    sL.connect(gL); sH.connect(gH); gL.connect(f); gH.connect(f); f.connect(out); out.connect(this.master);
    // admisión: un soplido que sube con las vueltas cuando se pisa
    const air = c.createBufferSource(); air.buffer = this.noise; air.loop = true;
    const af = c.createBiquadFilter(); af.type = 'bandpass'; af.Q.value = 1.2;
    const ag = c.createGain(); ag.gain.value = 0;
    air.connect(af); af.connect(ag); ag.connect(out);
    // silbido del turbo / nitro
    const wh = c.createOscillator(); wh.type = 'sine';
    const wg = c.createGain(); wg.gain.value = 0;
    wh.connect(wg); wg.connect(this.master);
    // derrape (sólo si hay archivo)
    let skid = null;
    const sk = this.samples.get('derrape');
    if (sk) {
      const s = loop(sk[0]);
      const g = c.createGain(); g.gain.value = 0;
      s.connect(g); g.connect(this.master);
      s.start();
      skid = { s, g };
    }
    sL.start(); sH.start(0, Math.random() * B.high.duration); air.start(); wh.start();
    this.engine = { B, sL, sH, gL, gH, f, out, air, af, ag, wh, wg, skid, rain: rain ? this.rainLoop() : null, gear: 0, n: 0, load: 0, dip: 0, popCool: 0 };
  }

  // La lluvia de fondo: el archivo, o ruido filtrado (el siseo de lejos más las gotas de cerca).
  rainLoop() {
    const c = this.ctx, g = c.createGain();
    g.gain.value = 0;
    g.connect(this.master);
    const s = c.createBufferSource(), file = this.samples.get('lluvia');
    s.loop = true;
    if (file) s.buffer = file[0];
    else {
      const sr = c.sampleRate, len = sr * 5, buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
      let low = 0, hiss = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        low += (w - low) * 0.03;
        hiss += (w - hiss) * 0.35;
        d[i] = low * 1.1 + hiss * 0.3;
      }
      for (let k = 0; k < 900; k++) { // gotas sueltas
        const at = Math.floor(Math.random() * (len - 400)), v = 0.08 + Math.random() * 0.22, f = 0.12 + Math.random() * 0.3;
        for (let i = 0; i < 260; i++) d[at + i] += Math.sin(i * f) * v * Math.exp(-i / 45);
      }
      s.buffer = makeLoop(c, normalize(buf));
    }
    s.connect(g);
    s.start();
    return { s, g };
  }

  // ratio: velocidad / velocidad máxima (con nitro pasa de 1); throttle: 0..1; turbo: nitro encendido;
  // dt: el paso de la carrera
  engineSet(ratio, throttle, turbo, dt = 1 / 60) {
    const e = this.engine;
    if (!e) return;
    const now = this.ctx.currentTime;
    dt = clamp(dt, 0, 0.1);
    const { eng } = e.B;
    const r = Math.max(0, ratio);
    let thr = Math.max(0, throttle);

    // la caja: sube al llegar arriba de vueltas, baja si el auto se frena mucho
    if (e.gear < GEARS.length - 1 && r > GEARS[e.gear] * 0.97) {
      e.gear++;
      e.dip = 0.09; // levanta el pie para meter el cambio
      if (thr > 0.5 && Math.random() < 0.35) this.pop(0.5, 0.03);
    } else if (e.gear > 0 && r < GEARS[e.gear - 1] * 0.72) e.gear--;
    if (e.dip > 0) { e.dip -= dt; thr *= 0.2; }

    // vueltas (0 = ralentí, 1 = corte): con el auto parado sube libre; en primera patina el embrague
    let target = r / GEARS[e.gear];
    if (r < 0.03) target = thr * 0.7;
    else if (e.gear === 0) target = Math.max(target, 0.15 + thr * 0.4);
    if (turbo) target += 0.05;
    target = clamp(target, 0, 1.05);
    const tau = target < e.n ? (e.dip > 0 ? 0.035 : 0.12) : 0.07;
    e.n += (target - e.n) * (1 - Math.exp(-dt / tau));
    const prevLoad = e.load;
    e.load += (thr - e.load) * (1 - Math.exp(-dt / 0.05));

    // al soltar el acelerador arriba de vueltas, petardea
    e.popCool -= dt;
    if (prevLoad > 0.7 && thr < 0.1 && e.dip <= 0 && e.n > 0.55 && e.popCool <= 0) {
      e.popCool = 1.2;
      const k = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < k; i++) this.pop(0.5 + Math.random() * 0.4, 0.05 + i * (0.07 + Math.random() * 0.08));
    }

    const rpm = eng.idle + (eng.red - eng.idle) * e.n;
    const { rpmLow, rpmHigh, x0, x1 } = e.B;
    const k = 0.04;
    e.sL.playbackRate.setTargetAtTime(rpm / rpmLow, now, k);
    e.sH.playbackRate.setTargetAtTime(rpm / rpmHigh, now, k);
    const x = clamp((rpm - x0) / (x1 - x0), 0, 1);
    e.gL.gain.setTargetAtTime(Math.cos((x * Math.PI) / 2), now, k);
    e.gH.gain.setTargetAtTime(Math.sin((x * Math.PI) / 2), now, k);
    const L = e.load;
    e.f.frequency.setTargetAtTime(380 + 2600 * e.n * (0.45 + 0.55 * L) + (turbo ? 900 : 0), now, k);
    e.out.gain.setTargetAtTime((0.06 + 0.075 * L) * (0.75 + 0.35 * e.n) + (turbo ? 0.02 : 0), now, 0.05);
    e.af.frequency.setTargetAtTime(500 + rpm * 0.35, now, k);
    e.ag.gain.setTargetAtTime(0.22 * L * e.n, now, k);
    e.wh.frequency.setTargetAtTime(1100 + 2400 * e.n, now, 0.1);
    e.wg.gain.setTargetAtTime(turbo ? 0.012 : 0, now, turbo ? 0.15 : 0.08);
    if (e.rain) e.rain.g.gain.setTargetAtTime(0.11 + 0.05 * Math.min(1, r), now, 0.3); // a más velocidad, más agua
  }

  // Chirrido de las cubiertas (0..1). Sólo suena si hay archivo de derrape.
  skid(amount) {
    const s = this.engine?.skid;
    if (!s) return;
    const now = this.ctx.currentTime;
    s.g.gain.setTargetAtTime(0.35 * clamp(amount, 0, 1), now, 0.06);
    s.s.playbackRate.setTargetAtTime(0.9 + 0.2 * clamp(amount, 0, 1), now, 0.1);
  }

  // Silencia el motor sin apagarlo (pausa o pestaña en segundo plano). El próximo
  // engineSet de la carrera lo vuelve a subir.
  engineMute() {
    const e = this.engine;
    if (!e) return;
    const now = this.ctx.currentTime;
    for (const g of [e.out.gain, e.wg.gain, e.skid?.g.gain, e.rain?.g.gain].filter(Boolean)) {
      g.cancelScheduledValues(now);
      g.setTargetAtTime(0, now, 0.03);
    }
  }

  engineStop() {
    const e = this.engine;
    if (!e) return;
    this.engine = null;
    const t = this.ctx.currentTime;
    e.out.gain.setTargetAtTime(0, t, 0.05);
    e.wg.gain.setTargetAtTime(0, t, 0.05);
    if (e.skid) e.skid.g.gain.setTargetAtTime(0, t, 0.05);
    if (e.rain) e.rain.g.gain.setTargetAtTime(0, t, 0.08);
    for (const s of [e.sL, e.sH, e.air, e.wh, e.skid?.s, e.rain?.s].filter(Boolean)) s.stop(t + 0.3);
  }

  // Petardeo del escape.
  pop(vol = 1, delay = 0) {
    if (!this.ctx || this.muted) return;
    if (this.play('petardeo', vol, { delay, vary: 0.12 })) return;
    this.noiseBurst({ vol: 0.22 * vol, dur: 0.05, type: 'lowpass', freq: 900, freqEnd: 250, attack: 0.002, delay });
    this.tone({ freq: 110, freqEnd: 45, dur: 0.06, type: 'sine', vol: 0.25 * vol, attack: 0.002, delay });
  }

  // ---- efectos ----

  // Ametralladora del capot: chasquido + estampido + golpe grave + cola, cada tiro un poco distinto.
  shot(vol = 1) {
    if (vol < 0.05 || !this.ok('shot', 0.035)) return;
    if (this.play('disparo', vol)) return;
    const k = 0.92 + Math.random() * 0.16;
    this.noiseBurst({ vol: 0.3 * vol, dur: 0.018, type: 'highpass', freq: 2500, attack: 0.001 });
    this.noiseBurst({ vol: 0.32 * vol, dur: 0.08, type: 'bandpass', freq: 1300 * k, freqEnd: 420, q: 1.1, attack: 0.002 });
    this.tone({ freq: 160 * k, freqEnd: 50, dur: 0.075, type: 'sine', vol: 0.4 * vol, attack: 0.002 });
    this.noiseBurst({ vol: 0.07 * vol, dur: 0.22, type: 'lowpass', freq: 700, freqEnd: 200, attack: 0.01 });
    this.tone({ freq: 2400 * k, dur: 0.01, type: 'square', vol: 0.02 * vol, attack: 0.001, delay: 0.03 });
  }
  // Bala contra la chapa: un "tink" metálico.
  hit(vol = 1) {
    if (vol < 0.05 || !this.ok('hit', 0.05)) return;
    if (this.play('impacto', vol)) return;
    const k = 0.9 + Math.random() * 0.2;
    this.tone({ freq: 2100 * k, dur: 0.07, type: 'sine', vol: 0.07 * vol, attack: 0.001 });
    this.tone({ freq: 3350 * k, dur: 0.05, type: 'sine', vol: 0.05 * vol, attack: 0.001 });
    this.noiseBurst({ vol: 0.12 * vol, dur: 0.03, type: 'highpass', freq: 3000, attack: 0.001 });
  }
  crash(vol = 1) {
    if (vol < 0.05 || !this.ok('crash', 0.12)) return;
    if (this.play('choque', Math.min(1.2, vol))) return;
    const v = Math.min(1, vol);
    this.tone({ freq: 95, freqEnd: 40, dur: 0.16, type: 'sine', vol: 0.4 * v, attack: 0.003 });
    this.noiseBurst({ vol: 0.3 * v, dur: 0.16, type: 'bandpass', freq: 1100, freqEnd: 350, q: 0.9, attack: 0.002 });
    this.noiseBurst({ vol: 0.1 * v, dur: 0.28, type: 'lowpass', freq: 2500, freqEnd: 500, attack: 0.004 });
    if (v > 0.5) {
      for (let i = 0; i < 2; i++) {
        this.tone({ freq: 600 + Math.random() * 800, dur: 0.06, type: 'triangle', vol: 0.04 * v, attack: 0.001, delay: 0.03 + Math.random() * 0.12 });
      }
    }
  }
  boom(vol = 1) {
    if (vol < 0.05 || !this.ok('boom', 0.08)) return;
    if (this.play('explosion', vol, { vary: 0.08 })) return;
    this.noiseBurst({ vol: 0.7 * vol, dur: 0.9, type: 'lowpass', freq: 1200, freqEnd: 60 });
    this.tone({ freq: 90, freqEnd: 30, dur: 0.6, type: 'sine', vol: 0.5 * vol });
    this.noiseBurst({ vol: 0.12 * vol, dur: 0.5, type: 'bandpass', freq: 2500, freqEnd: 800, q: 0.7, delay: 0.08 });
  }
  // Entrar a un charco.
  splash(vol = 1) {
    if (vol < 0.05 || !this.ok('splash', 0.15)) return;
    if (this.play('charco', vol)) return;
    this.noiseBurst({ vol: 0.2 * vol, dur: 0.32, type: 'bandpass', freq: 1900, freqEnd: 600, q: 0.6, attack: 0.02 });
    this.noiseBurst({ vol: 0.1 * vol, dur: 0.18, type: 'highpass', freq: 3200, attack: 0.01, delay: 0.03 });
  }
  thunder(vol = 1) {
    if (!this.ok('thunder', 3)) return;
    if (this.play('trueno', vol, { vary: 0.1 })) return;
    this.noiseBurst({ vol: 0.34 * vol, dur: 2.4, type: 'lowpass', freq: 260, freqEnd: 60, attack: 0.09 });
    this.noiseBurst({ vol: 0.2 * vol, dur: 1.3, type: 'lowpass', freq: 420, freqEnd: 80, attack: 0.05, delay: 0.35 + Math.random() * 0.4 });
  }

  // ---- los jefes: avisos y poderes ----

  // Va a soltar el abanico de minas: pitidos cortos cada vez más seguidos.
  warn(vol = 1) {
    if (vol < 0.05 || !this.ok('warn', 0.3)) return;
    if (this.play('aviso', vol, { vary: 0 })) return;
    [0, 0.16, 0.29, 0.39].forEach((delay) => this.tone({ freq: 1560, dur: 0.07, type: 'square', vol: 0.09 * vol, delay, attack: 0.002 }));
  }
  // Va a embestir: bocinazo de dos tonos.
  horn(vol = 1) {
    if (vol < 0.05 || !this.ok('horn', 0.6)) return;
    if (this.play('bocina', vol, { vary: 0.02 })) return;
    this.hold({ freqs: [370, 466], dur: 0.13, vol: 0.13 * vol });
    this.hold({ freqs: [370, 466], dur: 0.34, vol: 0.15 * vol, delay: 0.18 });
  }
  // Sale disparado.
  rush(vol = 1) {
    if (vol < 0.05 || !this.ok('rush', 0.5)) return;
    if (this.play('embestida', vol)) return;
    this.noiseBurst({ vol: 0.4 * vol, dur: 0.75, type: 'bandpass', freq: 350, freqEnd: 2600, q: 1.2, attack: 0.05 });
    this.tone({ freq: 60, freqEnd: 170, dur: 0.6, type: 'sawtooth', vol: 0.22 * vol, attack: 0.04 });
  }
  // Volantazo para cerrarte: chirrido corto.
  slam(vol = 1) {
    if (vol < 0.05 || !this.ok('slam', 0.4)) return;
    if (this.play('volantazo', vol)) return;
    this.noiseBurst({ vol: 0.3 * vol, dur: 0.26, type: 'bandpass', freq: 2300, freqEnd: 1500, q: 7, attack: 0.012 });
    this.noiseBurst({ vol: 0.12 * vol, dur: 0.22, type: 'bandpass', freq: 900, freqEnd: 600, q: 3, attack: 0.01 });
  }
  // Se le prende la coraza.
  shieldOn(vol = 1) {
    if (vol < 0.05 || !this.ok('shield', 0.5)) return;
    if (this.play('coraza', vol, { vary: 0 })) return;
    this.tone({ freq: 330, freqEnd: 1320, dur: 0.38, type: 'triangle', vol: 0.16 * vol, attack: 0.02 });
    this.tone({ freq: 495, freqEnd: 1980, dur: 0.42, type: 'sine', vol: 0.1 * vol, attack: 0.05, delay: 0.05 });
  }
  // Le pegaron con la coraza puesta: chapa gruesa, no entra nada.
  clank(vol = 1) {
    if (vol < 0.05 || !this.ok('clank', 0.07)) return;
    if (this.play('lata', vol)) return;
    const k = 0.94 + Math.random() * 0.12;
    for (const [f, d, v] of [[740, 0.2, 0.13], [1190, 0.26, 0.09], [2630, 0.14, 0.06]]) this.tone({ freq: f * k, dur: d, type: 'triangle', vol: v * vol, attack: 0.001 });
    this.noiseBurst({ vol: 0.12 * vol, dur: 0.025, type: 'highpass', freq: 2600, attack: 0.001 });
  }
  // Te puso la mira encima.
  lock(vol = 1) {
    if (vol < 0.05 || !this.ok('lock', 0.5)) return;
    if (this.play('mira', vol, { vary: 0 })) return;
    for (let k = 0; k < 4; k++) this.tone({ freq: 2050, dur: 0.045, type: 'square', vol: 0.06 * vol, delay: k * 0.11, attack: 0.002 });
    this.hold({ freqs: [2350], dur: 0.16, type: 'square', vol: 0.045 * vol, cut: 6000, delay: 0.44 });
  }

  mineDrop() {
    if (!this.ok('mine', 0.1)) return;
    if (this.play('mina')) return;
    this.tone({ freq: 300, dur: 0.06, type: 'square', vol: 0.08 });
    this.tone({ freq: 220, dur: 0.08, type: 'square', vol: 0.08, delay: 0.07 });
  }
  coin() {
    if (!this.ok('coin', 0.04)) return;
    if (this.play('moneda', 1, { vary: 0.03 })) return;
    this.tone({ freq: 988, dur: 0.07, type: 'square', vol: 0.07 });
    this.tone({ freq: 1319, dur: 0.16, type: 'square', vol: 0.07, delay: 0.07 });
  }
  powerup() {
    if (!this.ok('pow', 0.1)) return;
    if (this.play('item', 1, { vary: 0 })) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.08, type: 'triangle', vol: 0.12, delay: i * 0.05 }));
  }
  beep(high = false) {
    if (!this.ok('beep' + high, 0.2)) return;
    if (this.play(high ? 'largada' : 'semaforo', 1, { vary: 0 })) return;
    // sin semaforo.mp3: la misma bocina de la largada, una octava más abajo y cortita
    if (!high && this.play('largada', 1, { vary: 0, rate: 0.5, dur: 0.22 })) return;
    this.tone({ freq: high ? 880 : 440, dur: high ? 0.5 : 0.2, type: 'square', vol: 0.12 });
  }
  turboKick(vol = 1) {
    if (vol < 0.05 || !this.ok('turbo', 0.4)) return;
    if (this.play('nitro', vol)) return;
    this.noiseBurst({ vol: 0.25 * vol, dur: 0.35, type: 'bandpass', freq: 600, freqEnd: 2400, q: 2 });
  }
  click() {
    if (!this.ok('click', 0.03)) return;
    if (this.play('click', 1, { vary: 0 })) return;
    this.tone({ freq: 660, dur: 0.04, type: 'square', vol: 0.05 });
  }
  buy() {
    if (!this.ok('buy', 0.05)) return;
    if (this.play('compra', 1, { vary: 0 })) return;
    this.tone({ freq: 784, dur: 0.06, type: 'square', vol: 0.08 });
    this.tone({ freq: 1175, dur: 0.12, type: 'square', vol: 0.08, delay: 0.06 });
  }
  error() {
    if (!this.ok('err', 0.1)) return;
    if (this.play('error', 1, { vary: 0 })) return;
    this.tone({ freq: 160, dur: 0.18, type: 'square', vol: 0.1 });
  }
}

export const audio = new Sfx();
