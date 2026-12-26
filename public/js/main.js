// Interfaz del juego: menús, carrera profesional, taller, multijugador y resultados.
import { CARS, CARS_BY_ID, BOSSES, BOSS_BY_LEVEL, POWERS, carRatings, rivalCars } from '/shared/cars.js';
import {
  UPGRADES, UPGRADE_KEYS, maxLevel, upgradePrice, upgradeLock, repairCost, computeStats,
  applyUpgrade, applyRepair, missingToRace, MIN_CHAPA, emptyUpgrades, maxUpgrades, randomUpgrades, cleanUpgrades,
} from '/shared/upgrades.js';
import {
  LEVELS, LEVEL_ORDER, CUPS, CUPS_BY_ID, RIVALS, BARRA, LOAN, PALETTE, MP, ARCADE, LEGENDS, AI_NAMES, TRACK_ORDER,
} from '/shared/economy.js';
import { TRACKS, TRACKS_BY_ID, canRain } from '/shared/tracks.js';
import { Race } from './game/race.js';
import { buildTrack } from './game/trackgeo.js';
import { renderMinimap, THEMES } from './game/trackrender.js';
import { audio } from './game/audio.js';
import { fps } from './game/fps.js';
import { drawCarPreview, loadCarArt } from './game/sprites.js';
import { assetsReady, has as hasArt } from './game/assets.js';
import { fmtMoney, fmtTime, shuffle } from './game/util.js';
import * as Career from './career.js';
import * as History from './history.js';
import * as Laps from './laps.js';
import * as Driver from './driver.js';
import { Recorder, saveRace, saveProfile } from './recorder.js';
import { BOSS_TALK } from './game/bosstalk.js';
import { Net } from './net.js';
import { FILETE, FOSSAROLI_FACE, BOCHA_FACE } from './art.js';

const ui = document.getElementById('ui');
const canvas = document.getElementById('game');
const app = {
  screen: 'title', race: null, attract: null, career: Career.load(), net: null,
  mp: { room: null, you: null, rooms: [], gp: null, results: null, shopDone: [], error: null, code: '' },
  sel: { carId: 'r12', color: CARS_BY_ID.r12.color, name: loadName() },
  arcade: loadArcade(),
  pause: false,
};

const fontsReady = Promise.race([
  Promise.all([
    '900 16px "Sansita"', 'italic 900 16px "Sansita"', '800 16px "Sansita"', '900 16px "Sansita Swashed"',
    '600 16px "Barlow Semi Condensed"', '700 16px "Barlow Semi Condensed"', 'italic 700 16px "Barlow Condensed"',
    'italic 800 16px "Barlow Condensed"', '800 16px "Barlow Condensed"',
  ].map((f) => document.fonts.load(f, 'ÁÚ$'))),
  new Promise((r) => setTimeout(r, 2500)),
]).catch(() => {});

// Imágenes del juego: cuando llegan se redibuja lo que esté en pantalla (y la pista de fondo
// del menú se vuelve a armar con los suelos y la decoración nuevos).
const artReady = Promise.all([loadCarArt(CARS_BY_ID), assetsReady]).then(() => {
  if (app.attract) { stopAttract(); startAttract(); }
  app.race?.refreshSprites();
  if (['title', 'hub', 'garage', 'dealer', 'arcade', 'help', 'laps', 'results', 'cupwon'].includes(app.screen)) rerenderCurrent();
});

// Vuelve a dibujar la pantalla actual (para que aparezcan las imágenes recién cargadas).
function rerenderCurrent() {
  const s = app.screen;
  if (s === 'title') showTitle();
  else if (s === 'hub' && app.career) showHub();
  else if (s === 'garage' && app.garageMode === 'sp') showGarage('sp');
  else if (s === 'dealer' && app.career) showDealer();
  else if (s === 'arcade') showArcade();
  else if (s === 'help') showHelp();
  else if (s === 'laps') showLaps(app.histBack);
  else paintPreviews();
}

// Retrato de un personaje (imagen), o el dibujo SVG si la imagen no está.
const portrait = (name, fallback = '') => (hasArt(`personajes/${name}`) ? `<img class="face" src="/img/personajes/${name}.png" alt="">` : fallback);
const bossFace = (id) => portrait(CARS_BY_ID[id].face);
// El poder de un jefe: nombre, qué hace y cómo se le gana (el último los tiene todos).
function bossPower(id) {
  const own = CARS_BY_ID[id].powers;
  if (own.length === 1) return POWERS[own[0]];
  return {
    name: 'Todos los poderes', does: `Tiene todo junto: ${own.map((k) => POWERS[k].name.toLowerCase()).join(', ')}.`,
    tip: 'La coraza dorada se le prende y se le apaga: tirale cuando no la tenga, y esquivá todo lo demás.',
  };
}
// Ícono de cada mejora: la imagen, o el SVG de siempre.
const ICON_FILE = { ruedas: 'ruedas', carroceria: 'carroceria', armas: 'armas', pinchos: 'pinchos', minas: 'minas', turbo: 'motor' };
const upIcon = (k) => (hasArt(`iconos/${ICON_FILE[k]}`) ? `<img src="/img/iconos/${ICON_FILE[k]}.png" alt="">` : ICONS[k]);
const trophy = (cls = 'trophy-img') => (hasArt('iconos/copa') ? `<img class="${cls}" src="/img/iconos/copa.png" alt="">` : '');

// Ventana flotante (la barra, Fossaroli) por encima de cualquier pantalla.
const modal = document.createElement('div');
modal.id = 'modal';
document.body.appendChild(modal);
function openModal(html) {
  modal.innerHTML = html;
  modal.className = 'show';
}
function closeModal() {
  modal.innerHTML = '';
  modal.className = '';
}

// ---------------- utilidades ----------------

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Deja que se pinte la pantalla de carga (con tope por si la pestaña está en segundo plano).
const nextFrame = () => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 80); });

function loadName() {
  try { return localStorage.getItem('rm.name') || ''; } catch { return ''; }
}
function saveName(n) {
  try { localStorage.setItem('rm.name', n); } catch {}
}
function cleanName(n) {
  return String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
}

// Configuración del arcade (se recuerda la última que usaste).
function loadArcade() {
  const d = {
    track: 'parque', night: 'no', rain: 'no', laps: 0, carId: 'f147', color: CARS_BY_ID.f147.color, up: emptyUpgrades(),
    rivals: 5, level: 'facil', rivalCars: 'parejos', rivalUps: 'nivel', boss: 'no',
  };
  let a = {};
  try { a = JSON.parse(localStorage.getItem('rm.arcade')) || {}; } catch {}
  const ok = (v, valid) => (valid ? v : undefined);
  return {
    ...d,
    track: ok(a.track, a.track === 'azar' || !!TRACKS_BY_ID[a.track]) ?? d.track,
    night: ok(a.night, Object.hasOwn(ARCADE.nights, a.night ?? '')) ?? d.night,
    rain: ok(a.rain, Object.hasOwn(ARCADE.rains, a.rain ?? '')) ?? d.rain,
    laps: ok(a.laps, ARCADE.laps.includes(a.laps)) ?? d.laps,
    carId: ok(a.carId, CARS.some((c) => c.id === a.carId)) ?? d.carId,
    color: ok(a.color, PALETTE.includes(a.color)) ?? d.color,
    up: cleanUpgrades(a.up),
    rivals: ok(a.rivals, ARCADE.rivals.includes(a.rivals)) ?? d.rivals,
    level: ok(a.level, Object.hasOwn(LEVELS, a.level ?? '')) ?? d.level,
    rivalCars: ok(a.rivalCars, Object.hasOwn(ARCADE.rivalCars, a.rivalCars ?? '')) ?? d.rivalCars,
    rivalUps: ok(a.rivalUps, Object.hasOwn(ARCADE.rivalUps, a.rivalUps ?? '')) ?? d.rivalUps,
    boss: ok(a.boss, a.boss === 'no' || !!CARS_BY_ID[a.boss]?.boss) ?? d.boss,
  };
}
function saveArcade() {
  try { localStorage.setItem('rm.arcade', JSON.stringify(app.arcade)); } catch {}
}

// Si se vuelve a dibujar la misma pantalla (comprar, cambiar algo) se mantiene el scroll.
function render(html, screen, cls = '') {
  const same = app.screen === screen;
  app.screen = screen;
  ui.innerHTML = html;
  ui.className = cls;
  if (!same) ui.scrollTop = 0;
  paintPreviews();
}

// Miniatura del trazado de cada pista (se arma una vez y queda guardada).
const thumbs = new Map();
function trackThumb(id) {
  if (!thumbs.has(id)) {
    const def = TRACKS_BY_ID[id];
    thumbs.set(id, renderMinimap(buildTrack(def), THEMES[def.theme], [], 150).canvas);
  }
  return thumbs.get(id);
}

function paintPreviews() {
  ui.querySelectorAll('canvas[data-car]').forEach((cv) => {
    let up = {};
    try { up = JSON.parse(cv.dataset.up || '{}'); } catch {}
    drawCarPreview(cv, CARS_BY_ID[cv.dataset.car], cv.dataset.color, up, +(cv.dataset.angle || 0));
  });
  ui.querySelectorAll('canvas[data-track]').forEach((cv) => {
    const src = trackThumb(cv.dataset.track);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth || 150, h = cv.clientHeight || 90;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const k = Math.min(cv.width / src.width, cv.height / src.height);
    const g = cv.getContext('2d');
    g.drawImage(src, (cv.width - src.width * k) / 2, (cv.height - src.height * k) / 2, src.width * k, src.height * k);
  });
}

function carCanvas(carId, color, up = {}, cls = 'car-cv') {
  return `<canvas class="${cls}" data-car="${carId}" data-color="${color}" data-up="${esc(JSON.stringify(up))}"></canvas>`;
}

function toast(msg, kind = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'show ' + kind;
  clearTimeout(toast.tm);
  toast.tm = setTimeout(() => (t.className = ''), 3500);
}

const ICONS = {
  ruedas: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5" stroke="currentColor" stroke-width="2"/></svg>',
  carroceria: '<svg viewBox="0 0 24 24"><path d="M12 2 3 6v6c0 5 3.8 9.2 9 10 5.2-.8 9-5 9-10V6z" fill="currentColor"/><g fill="#111"><circle cx="7.5" cy="8" r="1.2"/><circle cx="16.5" cy="8" r="1.2"/><circle cx="12" cy="17" r="1.2"/></g><path d="M8.5 12.5l2.5 2.5 4.5-5" fill="none" stroke="#111" stroke-width="2.2"/></svg>',
  armas: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M12 1v7M12 16v7M1 12h7M16 12h7" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>',
  pinchos: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="5" height="18" rx="1" fill="currentColor"/><path d="M7 4l14 3-14 3zM7 10.5l14 3-14 3zM7 15l14 3-14 3z" fill="currentColor"/></svg>',
  minas: '<svg viewBox="0 0 24 24"><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4.2 4.2 7 7M17 17l2.8 2.8M4.2 19.8 7 17M17 7l2.8-2.8" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="7" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="#e63946"/></svg>',
  turbo: '<svg viewBox="0 0 24 24"><path d="M13 1 4 14h6l-2 9 10-14h-6z" fill="currentColor"/></svg>',
};

function statBars(car) {
  const r = carRatings(car);
  const row = (label, v) => `<div class="stat"><span>${label}</span><i style="--v:${(v / 5) * 100}%"></i></div>`;
  return `<div class="stats">${row('Velocidad', r.velocidad)}${row('Aceleración', r.aceleracion)}${row('Manejo', r.manejo)}${row('Resistencia', r.resistencia)}</div>`;
}

function hpBar(hp, max) {
  const pct = Math.max(0, Math.min(1, hp / max));
  const cls = pct > 0.5 ? 'ok' : pct > 0.25 ? 'warn' : 'bad';
  return `<div class="hpbar ${cls}"><i style="width:${pct * 100}%"></i><span>${Math.ceil(hp)} / ${max}</span></div>`;
}

// ---------------- demo de fondo ----------------

function startAttract() {
  if (app.attract || app.race) return;
  const t = TRACKS[Math.floor(Math.random() * TRACKS.length)];
  const cars = shuffle(CARS), cols = shuffle(PALETTE);
  const entrants = Array.from({ length: 6 }, (_, i) => ({
    id: 'a' + i, name: '', carId: cars[i % cars.length].id, color: cols[i],
    upgrades: { armas: 2, ruedas: 2, pinchos: i % 4 }, controller: 'ai',
    ai: { ...LEVELS.medio.ai, aggression: 0.3 },
  }));
  app.attract = new Race({ mode: 'attract', trackId: t.id, entrants, canvas, laps: 99, night: Math.random() < 0.35, rain: Math.random() < 0.3 });
  app.attract.start();
  app.attract.beginCountdown();
}

function stopAttract() {
  if (app.attract) app.attract.destroy();
  app.attract = null;
}

// ---------------- pantallas ----------------

function showTitle() {
  startAttract();
  render(`
    <div class="screen title-screen">
      <div class="logo">
        <div class="logo-row">
          ${FILETE}
          <div class="logo-text"><span class="l1">Ruta</span><span class="l2">Mortal</span></div>
          ${FILETE.replace('class="filete"', 'class="filete flip"')}
        </div>
        <div class="tagline"><span class="flag"></span>Rally de combate con fierros argentinos<span class="flag"></span></div>
      </div>
      <nav class="menu">
        <button class="btn big primary" data-action="career">${app.career ? 'Seguir carrera profesional' : 'Carrera profesional'}</button>
        <button class="btn big alt" data-action="arcade">Arcade · Carrera rápida</button>
        <button class="btn big alt" data-action="mp">Multijugador</button>
        <button class="btn" data-action="laps">Vueltas rápidas</button>
        <div class="menu-row">
          <button class="btn" data-action="help">Cómo se juega</button>
          <button class="btn" data-action="history">Historial</button>
        </div>
        <button class="btn ghost" data-action="sound">Sonido: ${audio.muted ? 'no' : 'sí'}</button>
      </nav>
      <footer class="credits">Homenaje a Death Rally (1996) y a los fierreros: Fangio, Reutemann, el Flaco Traverso, Juan Gálvez, Cocho y Pechito López, y Colapinto.</footer>
    </div>`, 'title');
}

function showHelp() {
  render(`
    <div class="screen panel-screen help">
      <h2>Cómo se juega</h2>
      <div class="help-grid">
        <section>
          <h3>Controles</h3>
          <table class="keys">
            <tr><td><kbd>↑</kbd> <kbd>W</kbd></td><td>Acelerar</td></tr>
            <tr><td><kbd>↓</kbd> <kbd>S</kbd></td><td>Frenar / marcha atrás</td></tr>
            <tr><td><kbd>←</kbd><kbd>→</kbd> <kbd>A</kbd><kbd>D</kbd></td><td>Doblar</td></tr>
            <tr><td><kbd>Espacio</kbd></td><td>Ametralladora</td></tr>
            <tr><td><kbd>Shift</kbd></td><td>Turbo</td></tr>
            <tr><td><kbd>X</kbd> <kbd>M</kbd></td><td>Tirar mina</td></tr>
            <tr><td><kbd>Esc</kbd> <kbd>P</kbd></td><td>Pausa</td></tr>
          </table>
          <p class="muted">Al largar, tu auto es el del aro amarillo con tu nombre arriba. También anda con joystick: gatillos para acelerar y frenar, A dispara, B mina, X turbo.</p>
        </section>
        <section>
          <h3>Copas y jefes</h3>
          <p>La carrera profesional son <b>${CUPS.length} copas</b>, una por categoría de auto: arrancás en la ${CUPS[0].name} con un 147.</p>
          <p>Cada copa es una <b>escalera</b>: ganás una carrera y se habilita la siguiente. Las que ya ganaste las podés volver a correr para hacer plata.</p>
          <p>La última es la <b class="red">final con el jefe</b>: corren seis, pero el que importa es él. Le ganás llegando antes que él o haciéndolo pelota. Larga primero y no te deja en paz: si lo pasás te viene a buscar, te tira, te choca, te tapa, y cuando lo lastimás se calienta. Sin mejoras, ni lo intentes.</p>
          <p>Cada jefe tiene su <b>poder</b>, y todos avisan antes de atacar:</p>
          <ul class="powers">${BOSSES.map((b) => `<li><b class="red">${esc(b.driver)}</b> (${b.short}) · <b>${bossPower(b.id).name}</b>. ${bossPower(b.id).does}</li>`).join('')}</ul>
        </section>
        <section>
          <h3>El auto</h3>
          <p>Cada curva tiene su velocidad: si entrás pasado, las cubiertas no dan y el auto se va de largo contra el muro, así que <b>hay que frenar antes</b>. Las <b>ruedas</b> de fábrica patinan, doblan feo y la dirección responde tarde: cada juego de cubiertas te deja doblar bastante más rápido. Si derrapás de más, el auto se va de cola. El <b>motor y turbo</b> es lo que te da velocidad final y empuje. La <b>carrocería</b> te da vida y blinda contra choques, balas y minas.</p>
          <p>Los autos están escalonados: el 147 es el más básico de todos y cada auto de la concesionaria es claramente mejor que el anterior.</p>
          <p>El daño queda de carrera en carrera: repará en el taller. Si la chapa llega a cero quedás afuera sin premio.</p>
          <p>Arrancás con un Fiat 147 y en la concesionaria vas comprando el resto. Los niveles altos de cada mejora se habilitan a medida que abrís copas.</p>
        </section>
        <section>
          <h3>Golpes</h3>
          <p>Los choques siempre sacan vida: cuanto más rápido le pegás, más daño hacés. Con <b>pinchos</b> en la trompa embestir duele mucho más.</p>
          <p>Los autos destruidos quedan como <b>chatarra</b>: se pueden empujar y frenan las balas, pero si les pegás fuerte el que se rompe sos vos.</p>
          <p>Si hacés pelota a todos los rivales antes de que alguien llegue, ganás <b class="gold">por KO</b>.</p>
        </section>
        <section>
          <h3>La barra brava</h3>
          <p>Antes de algunas carreras aparece <b>${BARRA.name}</b>, de ${BARRA.crew}, con un negocio: destruir autos, ganar, llegar sin tirar un tiro…</p>
          <p>Si aceptás y cumplís, <b class="gold">cobrás el doble</b> de todo lo que hagas en la carrera. Si aceptás y no cumplís, <b class="red">se llevan todo</b>. Siempre podés decirle que no.</p>
        </section>
        <section>
          <h3>En la pista</h3>
          <ul class="items">
            <li><span class="it coin">$</span> Moneda: plata extra</li>
            <li><span class="it repair">+</span> Chapa: repara 25%</li>
            <li><span class="it ammo">▮</span> Balas: +15</li>
            <li><span class="it turbo">⚡</span> Turbo: recarga nitro</li>
            <li><span class="it mine">●</span> Mina: +1 mina</li>
          </ul>
          <p class="muted">Todo cae al azar: cambia de lugar en cada carrera y también cada vez que vuelve a aparecer.</p>
        </section>
        <section>
          <h3>Multijugador y arcade</h3>
          <p>En multijugador se arma el ${MP.name} de hasta ${MP.maxPlayers} pilotos, con pistas que van rotando y taller entre carreras.</p>
          <p>En <b>Arcade</b> (solo o en multijugador) corrés una carrera suelta: elegís pista, auto y mejoras, sin plata ni daño que quede.</p>
        </section>
        <section>
          <h3>Los fierreros</h3>
          <p class="muted">Las copas llevan nombres de pilotos argentinos y el Grand Prix el de Fangio. Algunos datos:</p>
          <ul class="legends">${LEGENDS.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
        </section>
      </div>
      <div class="actions">
        <button class="btn ghost" data-action="title">Volver</button>
        <button class="btn primary" data-action="fossaroli">Que me lo explique Fossaroli</button>
      </div>
    </div>`, 'help');
}

// Historial de carreras: tiempos, vueltas y el mejor rival de cada una, para comparar.
function showHistory(back = 'title') {
  startAttract();
  app.histBack = back;
  const rows = History.rows();
  render(`
    <div class="screen panel-screen history">
      <h2>Historial de carreras</h2>
      <p class="muted">${rows.length === 1 ? 'Tu última carrera' : `Tus últimas ${rows.length} carreras`} con el tiempo de cada vuelta (la primera incluye la largada) y el del mejor rival. Con "Copiar historial" te queda todo en texto, listo para pegar y mandar.</p>
      ${rows.length ? `<div class="tbl-wrap"><table class="tbl hist">
        <thead><tr><th>Fecha</th><th>Carrera</th><th>Pista</th><th>Auto</th><th>Mejoras</th><th>Puesto</th><th>Tiempo</th><th>Mejor vuelta</th><th>Mejor rival</th></tr></thead>
        <tbody>${rows.map((r) => `<tr>
          <td>${r.date}</td><td>${esc(r.label)}</td>
          <td>${esc(r.track)} <small class="muted">${r.laps} v${r.night ? ' · noche' : ''}${r.wet ? ' · lluvia' : ''}</small></td>
          <td>${esc(r.carName)}</td><td class="mono">${r.upgrades}</td>
          <td>${r.place}°/${r.of}${r.ko ? ' <span class="ko-win">KO</span>' : ''}</td>
          <td>${r.wrecked ? '<span class="ko">DESTRUIDO</span>' : r.timeTxt}</td>
          <td>${r.bestTxt}</td><td>${esc(r.rivalTxt)}</td>
        </tr>`).join('')}</tbody></table></div>` : '<div class="muted">Todavía no corriste ninguna carrera.</div>'}
      <div class="actions">
        ${rows.length ? '<button class="btn ghost danger" data-action="hist-clear">Borrar historial</button>' : ''}
        <button class="btn" data-action="hist-back">Volver</button>
        ${rows.length ? '<button class="btn primary" data-action="hist-copy">Copiar historial</button>' : ''}
      </div>
    </div>`, 'history');
}

// Ranking de vueltas rápidas: quién fue el más rápido en cada pista.
function showLaps(back = 'title') {
  startAttract();
  app.histBack = back;
  const who = (e) => (e.me ? `<b>${esc(myName())}</b> <small>(vos)</small>` : `${esc(e.name)}${e.boss ? ' <small class="red">(jefe)</small>' : ''}`);
  const row = (e, k) => `<li class="${e.me ? 'me' : ''}"><i>${k + 1}</i><span>${who(e)}</span><small>${esc(CARS_BY_ID[e.car]?.short || '')}</small><b class="mono">${fmtTime(e.t)}</b></li>`;
  const cards = TRACK_ORDER.map((id) => {
    const t = TRACKS_BY_ID[id], list = Laps.top(id), first = list[0];
    const my = list.findIndex((e) => e.me);
    const color = first && (first.boss ? CARS_BY_ID[first.car].color : first.me ? app.career?.color || app.arcade.color : CARS_BY_ID[first.car].color);
    return `<div class="lap-card ${first?.me ? 'mine' : ''}">
      <div class="lap-top"><canvas class="track-cv" data-track="${id}"></canvas>
        <div><div class="t-name">${esc(t.name)}</div><div class="muted small">${LEVELS[t.level].name}${t.grip ? ' · hielo' : ''}</div></div></div>
      ${first ? `<div class="lap-king">${first.boss && bossFace(first.car) ? bossFace(first.car) : carCanvas(first.car, color)}
          <div><div class="kicker">El más rápido</div><div class="lap-name">${who(first)}</div><div class="muted small">${CARS_BY_ID[first.car].name} · ${first.night ? 'de noche' : 'de día'}${first.wet ? ', con lluvia' : ''}</div></div>
          <div class="lap-time">${fmtTime(first.t)}</div></div>
        <ol class="lap-list">${list.slice(1, 5).map((e, k) => row(e, k + 1)).join('')}${my >= 5 ? row(list[my], my) : ''}</ol>
        ${my < 0 ? '<div class="muted small">Todavía no marcaste ninguna vuelta acá.</div>' : ''}`
      : '<div class="lap-none muted">Todavía nadie marcó una vuelta en esta pista.</div>'}
    </div>`;
  });
  const kings = TRACK_ORDER.filter((id) => Laps.best(id)?.me).length;
  const any = TRACK_ORDER.some((id) => Laps.best(id));
  render(`
    <div class="screen panel-screen laps">
      <h2>Vueltas rápidas</h2>
      <p class="muted">La mejor vuelta de cada piloto en cada pista: cuentan las tuyas, las de los rivales, las de los jefes y las del multijugador. ${kings ? `<b class="gold">Tenés el récord en ${kings} de ${TRACK_ORDER.length}.</b>` : 'Todavía no tenés ningún récord.'}</p>
      <div class="lap-grid">${cards.join('')}</div>
      <div class="actions">
        ${any ? '<button class="btn ghost danger" data-action="laps-clear">Borrar ranking</button>' : ''}
        <button class="btn" data-action="hist-back">Volver</button>
      </div>
    </div>`, 'laps');
}

const myName = () => app.career?.name || app.sel.name || 'Vos';
const lapHolder = (e) => (e.me ? 'tuya' : `de ${esc(e.name)}`);
// "Vuelta récord" de una pista, en una línea (o nada si todavía no hay).
const lapLine = (trackId) => { const e = Laps.best(trackId); return e ? `Vuelta récord: ${fmtTime(e.t)}, ${lapHolder(e)}` : ''; };

// Cómo te fue con la mejor vuelta, para la pantalla de resultados.
function lapNote(l) {
  if (!l?.now) return '';
  if (l.lap != null && l.now.me && l.now.t === l.lap && (!l.before || l.lap < l.before.t)) {
    return `<p class="record"><b class="gold">⏱ ¡Vuelta récord de la pista: ${fmtTime(l.lap)}!</b>${l.before ? ` La anterior era ${lapHolder(l.before)}: ${fmtTime(l.before.t)}.` : ''}</p>`;
  }
  const own = l.lap == null ? '' : `Tu mejor vuelta: <b>${fmtTime(l.lap)}</b>${l.mineBefore && l.lap < l.mineBefore.t ? ' <span class="ok">(mejoraste la tuya)</span>' : ''} · `;
  return `<p class="record">${own}Récord de la pista: <b>${fmtTime(l.now.t)}</b>, ${lapHolder(l.now)}</p>`;
}

// Lo que te dice el jefe al terminar.
function bossQuote(boss, me, beat) {
  const lines = BOSS_TALK[boss.carId];
  if (!lines) return '';
  const kind = beat ? (boss.wrecked ? 'dead' : 'lose') : me.wrecked && me.killedBy === boss.id ? 'kill' : 'win';
  const text = lines[kind][Math.floor(Math.random() * lines[kind].length)].replace(/\{p\}/g, me.name);
  return `<div class="boss-quote">${bossFace(boss.carId)}<div><div class="kicker">${esc(boss.name)}</div>“${esc(text)}”</div></div>`;
}

function carPicker(selected) {
  return `<div class="car-grid">${CARS.map((c) => `
    <button class="car-card ${c.id === selected ? 'sel' : ''}" data-action="pick-car" data-car="${c.id}">
      ${carCanvas(c.id, c.id === selected ? app.sel.color : c.color)}
      <div class="car-name">${c.name}</div>
      <div class="car-desc">${c.desc}</div>
      ${statBars(c)}
    </button>`).join('')}</div>`;
}

// Concesionaria: comprar autos nuevos o cambiar entre los que ya tenés.
function showDealer() {
  startAttract();
  const c = app.career;
  const cards = CARS.map((car) => {
    const owned = Career.owns(c, car.id), current = c.carId === car.id;
    // cada auto tiene sus propias mejoras
    const ups = current ? c.upgrades : owned ? c.cars[car.id].upgrades : {};
    const st = computeStats(car, ups);
    const hp = current ? c.hp : owned ? c.cars[car.id].hp : st.maxHp;
    const cup = CUPS.find((x) => x.car === car.id);
    let foot;
    if (current) foot = '<div class="dealer-tag on">EN USO</div>';
    else if (owned) foot = `<button class="btn small" data-action="car-use" data-car="${car.id}">Usar este</button>`;
    else foot = `<button class="btn small primary" data-action="car-buy" data-car="${car.id}" ${c.money < car.price ? 'disabled' : ''}>Comprar ${fmtMoney(car.price)}</button>`;
    return `<div class="car-card dealer ${current ? 'sel' : ''} ${owned ? '' : 'locked'}">
      ${carCanvas(car.id, owned ? c.color : car.color, ups)}
      <div class="car-name">${car.name}${owned ? '' : ' <span class="lock">🔒</span>'}</div>
      <div class="car-desc">${car.desc}</div>
      ${cup ? `<div class="car-cup">Categoría de la ${esc(cup.name)}</div>` : ''}
      ${statBars(car)}
      ${owned ? `<div class="hp-line small">${hpBar(Math.min(hp, st.maxHp), st.maxHp)}</div><div class="muted small">${upgradeTotal(ups) || 'Sin'} mejoras</div>` : ''}
      ${foot}
    </div>`;
  }).join('');
  render(`
    <div class="screen panel-screen">
      <header class="garage-head">
        <div><h2>Concesionaria</h2><div class="muted">Los autos salen de fábrica, sin mejoras. Cada uno conserva las suyas y su chapa: no se pasan de un auto a otro.</div></div>
        <div class="money">${fmtMoney(c.money)}</div>
      </header>
      <div class="car-grid">${cards}</div>
      <div class="actions"><button class="btn ghost" data-action="hub">Volver a la copa</button><button class="btn" data-action="garage">Ir al taller</button></div>
    </div>`, 'dealer');
  barraKnocks();
}

function showNewCareer() {
  startAttract();
  if (!PALETTE.includes(app.sel.color)) app.sel.color = CARS_BY_ID.f147.color;
  render(`
    <div class="screen panel-screen">
      <h2>Nueva carrera profesional</h2>
      <label class="field">Tu nombre de piloto
        <input id="pname" maxlength="16" placeholder="Ej: El Turco" value="${esc(app.sel.name)}">
      </label>
      <h3>Tu primer fierro</h3>
      <div class="starter">
        ${carCanvas('f147', app.sel.color, {}, 'car-cv big')}
        <div><div class="car-name">${CARS_BY_ID.f147.name}</div>
          <div class="car-desc">Todos arrancan con un 147 en la ${CUPS[0].name}. Juntá plata corriendo y en la concesionaria vas comprando el R12, el Falcon, el Torino, el Valiant y la Chevy.</div>
          ${statBars(CARS_BY_ID.f147)}</div>
      </div>
      <h3>Color</h3>
      <div class="colors">${PALETTE.map((col) => `<button class="swatch ${col === app.sel.color ? 'sel' : ''}" style="--c:${col}" data-action="pick-color" data-color="${col}"></button>`).join('')}</div>
      <div class="actions">
        <button class="btn ghost" data-action="title">Volver</button>
        <button class="btn primary" data-action="career-create">¡Arrancar!</button>
      </div>
    </div>`, 'newcareer');
}

function standingsTable(rows, meId) {
  return `<table class="tbl"><thead><tr><th>#</th><th>Piloto</th><th>Auto</th><th>Pts</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr class="${r.id === meId ? 'me' : ''} ${r.left ? 'left' : ''}">
      <td>${i + 1}</td><td><span class="chip" style="background:${r.color}"></span>${esc(r.name)}${r.isBot ? ' <small>(bot)</small>' : ''}${r.left ? ' <small>(se fue)</small>' : ''}</td>
      <td>${CARS_BY_ID[r.carId]?.short || ''}</td><td><b>${r.points}</b></td></tr>`).join('')}
  </tbody></table>`;
}

// ---------------- copas ----------------

// Cuántas mejoras conviene llevar a la final con el jefe de cada copa (de un total de 23).
const DUEL_ADVICE = [4, 5, 7, 10, 13, 16];
const upgradeTotal = (up) => UPGRADE_KEYS.reduce((s, k) => s + (up?.[k] || 0), 0);
// ¿Viene con un auto de dos categorías menos que la de la copa? Ahí cuesta mucho, por más mejoras que tenga.
const outclassed = (c, cup) => CARS.findIndex((x) => x.id === cup.car) - CARS.findIndex((x) => x.id === c.carId) >= 2;
function carHint(c, cup) {
  const cat = CARS_BY_ID[cup.car];
  return `Con el <b>${CARS_BY_ID[c.carId].name}</b> acá venís muy justo, por más mejoras que tenga: es una copa para el <b>${cat.name}</b>. `
    + (Career.owns(c, cat.id) ? 'Lo tenés guardado en la concesionaria.' : `En la concesionaria sale ${fmtMoney(cat.price)}${c.money >= cat.price ? ' y ya te alcanza' : ''}.`);
}

function cupTabs(c) {
  return `<div class="cup-tabs">${CUPS.map((cup) => {
    const open = Career.cupUnlocked(c, cup.id), p = Career.cupProgress(c, cup.id);
    const state = p.duel ? 'done' : open ? 'open' : 'locked';
    return `<button class="cup-tab ${state} ${cup.id === c.cup ? 'sel' : ''}" data-action="cup-pick" data-cup="${cup.id}" ${open ? '' : 'disabled'}>
      <span class="cup-n">${p.duel && trophy() ? trophy() : cup.n}</span>
      <span class="cup-name">${esc(cup.name.replace('Copa ', ''))}</span>
      <span class="cup-state">${p.duel ? '★ Ganada' : open ? `${Math.min(p.won, cup.races.length)} de ${cup.races.length} + jefe` : '🔒 Cerrada'}</span>
    </button>`;
  }).join('')}</div>`;
}

function ladder(c, cupId) {
  const cup = CUPS_BY_ID[cupId];
  const p = Career.cupProgress(c, cupId);
  const boss = CARS_BY_ID[cup.boss];
  return `<div class="ladder">${Career.events(cupId).map((ev) => {
    const st = Career.eventState(c, cupId, ev.idx);
    const track = TRACKS_BY_ID[ev.trackId], wet = st !== 'locked' && Career.rainy(c, cupId, ev.idx);
    const tags = (ev.night ? '<span class="tag night">De noche</span>' : '<span class="tag">De día</span>') + (track.grip ? ' <span class="tag ice">Hielo</span>' : '')
      + (wet ? ' <span class="tag rain">🌧 Pista mojada</span>' : '');
    const best = p.best?.[ev.idx];
    const btn = st === 'locked' ? '<div class="rung-lock">🔒</div>'
      : `<button class="btn small ${st === 'open' ? 'primary' : ''}" data-action="race" data-cup="${cupId}" data-i="${ev.idx}">${st === 'won' ? 'Volver a correr' : ev.duel ? '¡Desafiarlo!' : '¡A correr!'}</button>`;
    if (ev.duel) {
      const have = upgradeTotal(c.upgrades), need = DUEL_ADVICE[cup.n - 1], power = bossPower(boss.id);
      return `<div class="rung duel ${st}">
        <div class="rung-n">${bossFace(boss.id) || '♛'}</div>
        ${carCanvas(boss.id, boss.color, boss.upgrades, 'car-cv boss-cv')}
        <div class="rung-info"><div class="kicker">Final con el jefe · 6 autos</div>
          <b>${esc(boss.driver)}</b> · ${boss.name}
          <div class="muted small">${esc(boss.desc)}</div>
          <div class="power"><b>⚡ ${power.name}</b> ${power.does}${st === 'locked' ? '' : `<div class="muted small">${power.tip}</div>`}</div>
          <div class="small">${esc(track.name)} ${tags} · ${ev.laps} vueltas · Bonus ${fmtMoney(Career.eventPrize(c, cupId, ev.idx))}</div>
          <div class="muted small">${lapLine(ev.trackId)}</div>
          <div class="small ${have >= need && !outclassed(c, cup) ? 'ok' : 'red'}">${outclassed(c, cup) ? `Conviene ir con un ${CARS_BY_ID[cup.car].name} y unas ${need} mejoras.` : `Conviene llevar unas ${need} mejoras (tenés ${have}).`}</div>
        </div>${btn}</div>`;
    }
    return `<div class="rung ${st}">
      <div class="rung-n">${ev.idx + 1}</div>
      <canvas class="track-cv" data-track="${ev.trackId}"></canvas>
      <div class="rung-info"><b>${esc(track.name)}</b> ${tags}
        <div class="muted small">${ev.laps} vueltas · El 1° cobra ${fmtMoney(cup.prize)}${best ? ` · Tu mejor puesto: ${best}°` : ''}</div>
        <div class="muted small">${lapLine(ev.trackId)}</div>
        ${st === 'open' ? '<div class="small accent">Ganala para habilitar la siguiente.</div>' : ''}
        ${wet && st === 'open' ? `<div class="small rain-note">Con lluvia se patina mucho más: ${c.upgrades.ruedas ? 'frená antes y no aceleres a fondo doblando.' : 'con las ruedas de fábrica va a ser un jabón, conviene cambiarlas.'}</div>` : ''}
      </div>${btn}</div>`;
  }).join('')}</div>`;
}

function showHub() {
  startAttract();
  const c = app.career;
  const car = CARS_BY_ID[c.carId];
  const st = Career.stats(c);
  const cup = CUPS_BY_ID[c.cup];
  const cat = CARS_BY_ID[cup.car];
  const pct = c.hp / st.maxHp;
  render(`
    <div class="screen panel-screen hub">
      <header class="hub-head">
        <div class="driver">${carCanvas(c.carId, c.color, c.upgrades)}<div><div class="dname">${esc(c.name)}</div><div class="muted">${car.name} · ${upgradeTotal(c.upgrades)} mejoras</div></div></div>
        <div class="hub-stats">
          <div class="money">${fmtMoney(c.money)}</div>
          <div class="muted small">${c.stats.races} carreras · ${c.stats.wins} ganadas · ${c.stats.kills} bajas</div>
        </div>
      </header>
      <div class="hp-line"><span>Estado del auto</span>${hpBar(c.hp, st.maxHp)}</div>
      ${pct < 0.35 ? `<div class="warn-box">¡Ojo! Tu auto está muy golpeado (${Math.round(pct * 100)}%). Pasá por el taller antes de largar.</div>` : ''}
      ${debtBox(c)}
      ${cupTabs(c)}
      <div class="cup">
        <div class="cup-head">
          <div class="kicker">Copa ${cup.n} de ${CUPS.length} · ${cup.sub} · Categoría ${cat.name}</div>
          <h2 class="cup-title">${cup.name}</h2>
          <p class="muted">Los rivales corren con ${cat.name} (alguno con algo un poco mejor). Ganá cada carrera para habilitar la siguiente; las que ya ganaste las podés volver a correr para hacer plata. La última es la final con el jefe: tenés que llegar antes que él o hacerlo pelota.</p>
          <p class="muted">${rivalsNote(c)}</p>
          ${outclassed(c, cup) ? `<div class="warn-box">${carHint(c, cup)}</div>` : ''}
        </div>
        ${ladder(c, cup.id)}
      </div>
      ${Career.allDone(c) ? '<div class="unlock">Ganaste las seis copas: sos el rey de la Ruta Mortal.</div>' : ''}
      <div class="actions"><button class="btn" data-action="dealer">Concesionaria</button><button class="btn" data-action="garage">Ir al taller</button></div>
      <div class="actions sub">
        <button class="btn ghost small" data-action="title">Menú principal</button>
        <button class="btn ghost small" data-action="laps-hub">Vueltas rápidas</button>
        <button class="btn ghost small" data-action="history-hub">Historial</button>
        <button class="btn ghost small" data-action="fossaroli">Que me lo explique Fossaroli</button>
        <button class="btn ghost small danger" data-action="career-reset">Borrar carrera</button>
      </div>
    </div>`, 'hub');
  // recién abierta una copa: se va directo a su primera carrera
  if (app.focusOpen) {
    app.focusOpen = false;
    ui.querySelector('.rung.open')?.scrollIntoView({ block: 'center' });
  }
  barraKnocks();
}

// A qué nivel manejás, según tus vueltas (driver.js), y qué quiere decir para los rivales.
function rivalsNote(c) {
  if (c.cup === CUPS[0].id && Career.cupProgress(c, c.cup).won < 3) return 'Las tres primeras carreras son para agarrarle la mano. Desde la cuarta, los rivales se ponen a tu altura.';
  return `Los rivales corren a tu ritmo: por tus vueltas, manejás a nivel <b>${Driver.score()} de 100</b> en seco y <b>${Driver.score(true)}</b> con lluvia. Si ganás cómodo aprietan más; si te ganan, aflojan un poco.`;
}

// Lo que le debés a la barra, con el botón para pagar antes de que te vengan a buscar.
function debtBox(c) {
  if (!c.loan) return '';
  return `<div class="warn-box debt">Le debés a la barra: <b>${fmtMoney(Career.loanTotal(c))}</b> si pagás todo junto${c.loan.left > 1 ? `, o ${c.loan.left} cuotas de ${fmtMoney(LOAN.part)}` : ''}. Si te volvés a fundir antes de pagar, se termina tu carrera.
    <button class="btn small" data-action="loan-open">Pagarle a la barra</button></div>`;
}

function garageModel(mode) {
  if (mode === 'sp') {
    const c = app.career;
    return { carId: c.carId, color: c.color, money: c.money, hp: c.hp, upgrades: c.upgrades, tier: Career.tier(c) };
  }
  return app.mp.gp;
}

// Botón de compra de una mejora (o el motivo por el que no se puede).
function upgradeButton(g, k) {
  const lvl = g.upgrades[k] || 0, price = upgradePrice(k, lvl);
  if (price == null) return '<div class="up-max">MÁXIMO</div>';
  const lock = upgradeLock(k, lvl, g.tier ?? 6);
  if (lock) {
    const why = app.garageMode === 'mp' ? `Desde la carrera ${Math.ceil(lock / 2) + 1}` : `Se habilita en la ${CUPS[lock - 1].name}`;
    return `<div class="up-lock">🔒 Nivel ${lvl + 1}<br><small>${why}</small><br><b>${fmtMoney(price)}</b></div>`;
  }
  return `<button class="btn buy" data-action="buy" data-key="${k}" ${g.money < price ? 'disabled' : ''}>Mejorar<br><b>${fmtMoney(price)}</b></button>`;
}

function showGarage(mode) {
  if (mode === 'sp') startAttract();
  const g = garageModel(mode);
  if (!g) return;
  app.garageMode = mode;
  const car = CARS_BY_ID[g.carId];
  const st = computeStats(car, g.upgrades);
  const missing = st.maxHp - g.hp;
  const quarter = Math.min(missing, Math.ceil(st.maxHp * 0.25));
  const rows = UPGRADE_KEYS.map((k) => {
    const u = UPGRADES[k], lvl = g.upgrades[k] || 0;
    const levelName = u.levels ? (lvl ? `Tenés: ${u.levels[lvl - 1]}` : '') + (lvl < u.levels.length ? `${lvl ? ' · ' : ''}Siguiente: ${u.levels[lvl]}` : '') : '';
    return `<div class="up-row">
      <div class="up-icon">${upIcon(k)}</div>
      <div class="up-info"><div class="up-name">${u.name}</div><div class="up-desc">${u.desc}${levelName ? `<br><span class="up-level">${levelName}</span>` : ''}</div>
        <div class="pips">${Array.from({ length: maxLevel(k) }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div></div>
      ${upgradeButton(g, k)}
    </div>`;
  }).join('');
  const mp = mode === 'mp';
  const done = mp && app.mp.shopDone.includes(app.mp.you);
  const waiting = mp ? (app.mp.room?.players || []).filter((p) => p.connected && !app.mp.shopDone.includes(p.id)).map((p) => esc(p.name)) : [];
  render(`
    <div class="screen panel-screen garage">
      <header class="garage-head">
        <div class="who">${mp ? '' : portrait('mecanico')}<div><h2>${mp ? 'Taller del Grand Prix' : 'Taller de Don Cacho'}</h2>
          ${mp ? `<div class="muted">El taller cierra en <b data-timer="shop">--</b> s</div>` : '<div class="muted">Chapa, pintura y fierros. Se paga al contado.</div>'}</div></div>
        <div class="money">${fmtMoney(g.money)}</div>
      </header>
      ${mp ? '' : debtBox(app.career)}
      <div class="garage-body">
        <div class="garage-car">
          ${carCanvas(g.carId, g.color, g.upgrades, 'car-cv big')}
          <div class="car-name">${car.name}</div>
          <div class="hp-line"><span>Chapa</span>${hpBar(g.hp, st.maxHp)}</div>
          <div class="repair">
            <button class="btn" data-action="repair" data-amount="quarter" ${missing <= 0 || g.money < 2 ? 'disabled' : ''}>Reparar 25%<br><b>${fmtMoney(repairCost(quarter))}</b></button>
            <button class="btn" data-action="repair" data-amount="full" ${missing <= 0 || g.money < 2 ? 'disabled' : ''}>Reparar todo<br><b>${fmtMoney(repairCost(missing))}</b></button>
          </div>
          <div class="specs muted small">
            Agarre ${Math.round((st.grip / car.grip) * 100)}% · Doblada ${Math.round((st.turn / car.turn) * 100)}% · Balas ${Math.round(st.ammo)} de ${st.gunDamage.toFixed(1)} · Minas ${st.mines} · Turbo ${st.turboMax.toFixed(1)} s<br>
            Antibalas ${Math.round(st.bulletArmor * 100)}% · Anti-choque ${Math.round(st.crashArmor * 100)}% · Embestida x${st.ramMult.toFixed(1)}
          </div>
        </div>
        <div class="upgrades">${rows}</div>
      </div>
      <div class="actions">
        ${mp
          ? `${done ? `<div class="muted">Esperando a: ${waiting.join(', ') || '…'}</div>` : ''}
             <button class="btn ghost" data-action="gp-leave">Salir del GP</button>
             <button class="btn primary" data-action="shop-done" ${done ? 'disabled' : ''}>${done ? 'Listo ✓' : '¡Listo para la próxima!'}</button>`
          : `<button class="btn" data-action="dealer">Concesionaria</button>
             <button class="btn primary" data-action="hub">Volver a la copa</button>`}
      </div>
    </div>`, 'garage');
  if (!mp) barraKnocks();
}

function resultsTable(rows, meId, money, points = true) {
  const time = (r) => (r.wrecked || r.dnf ? '<span class="ko">DESTRUIDO</span>'
    : r.ko ? `<span class="ko-win">KO</span> ${r.time != null ? fmtTime(r.time) : ''}`
    : r.time != null ? fmtTime(r.time) : '<span class="muted">—</span>');
  // la mejor vuelta de cada uno; en dorado, la más rápida de la carrera
  const laps = rows.map(Laps.bestOf), fastest = Math.min(...laps.filter((t) => t != null));
  return `<table class="tbl results"><thead><tr><th>#</th><th>Piloto</th><th>Auto</th><th>Tiempo</th><th>Mejor vuelta</th><th>Bajas</th>${points ? '<th>Pts</th>' : ''}${money ? '<th>Cobró</th>' : ''}</tr></thead><tbody>
    ${rows.map((r, k) => `<tr class="${r.id === meId ? 'me' : ''}">
      <td>${r.place}</td>
      <td><span class="chip" style="background:${r.color}"></span>${esc(r.name)}${r.isBoss ? ' <small class="red">(jefe)</small>' : r.isBot ? ' <small>(bot)</small>' : ''}</td>
      <td>${CARS_BY_ID[r.carId]?.short || ''}</td>
      <td>${time(r)}</td>
      <td>${laps[k] == null ? '<span class="muted">—</span>' : laps[k] === fastest ? `<b class="gold">${fmtTime(laps[k])}</b>` : fmtTime(laps[k])}</td>
      <td>${r.kills || 0}</td>${points ? `<td><b>${r.points}</b></td>` : ''}
      ${money ? `<td>${r.isBot ? '—' : fmtMoney(r.earned)}</td>` : ''}</tr>`).join('')}
  </tbody></table>`;
}

function earnBox(e) {
  const d = e.deal;
  return `<div class="earn">
    <div class="${e.duel && e.beatBoss ? 'boss-win' : ''}"><span>${e.duel ? (e.beatBoss ? '¡Jefe vencido!' : 'El jefe te ganó') : 'Premio'}</span><b>${fmtMoney(e.prize)}</b></div>
    <div><span>Monedas</span><b>${fmtMoney(e.coins)}</b></div>
    <div><span>Bajas (${e.kills})</span><b>${fmtMoney(e.killMoney)}</b></div>
    ${d ? `<div class="${d.ok ? 'deal-ok' : 'deal-fail'}"><span>${d.ok ? 'Trato con la barra cumplido' : 'La barra se llevó todo'}<small>${esc(d.goal)}</small></span><b>${d.ok ? '+' : '−'}${fmtMoney(Math.abs(d.delta))}</b></div>` : ''}
    <div class="total"><span>Total</span><b>${fmtMoney(e.earned)}</b></div>
  </div>`;
}

function showResultsSP(results, info, cupId, i, laps, driven, rain) {
  startAttract();
  const c = app.career;
  const me = results.find((r) => r.isPlayer);
  const boss = results.find((r) => r.isBoss);
  const cup = CUPS_BY_ID[cupId];
  const ev = Career.events(cupId)[i];
  let title, cls;
  if (info.duel) { title = info.beatBoss ? `¡Le ganaste a ${esc(boss.name)}!` : `${esc(boss.name)} te ganó`; cls = info.beatBoss ? 'gold' : 'red'; }
  else if (me.wrecked) { title = '¡Te hicieron pelota!'; cls = 'red'; }
  else if (me.ko) { title = '¡Triunfo por KO!'; cls = 'gold'; }
  else { title = me.place === 1 ? '¡Ganaste la carrera!' : `Llegaste ${me.place}°`; cls = me.place <= 3 ? 'gold' : ''; }
  let note = '';
  if (info.firstBoss) {
    const next = info.unlockedCup && CUPS_BY_ID[info.unlockedCup];
    note = `<div class="unlock big">🏆 <b>¡Ganaste la ${esc(cup.name)}!</b>${next ? ` Se abrió la <b>${esc(next.name)}</b>.` : ' Sos el rey de la Ruta Mortal.'}</div>`;
  } else if (info.unlockedRace != null) {
    note = info.unlockedRace < cup.races.length
      ? `<div class="unlock">¡Se habilitó la carrera ${info.unlockedRace + 1} de la copa!</div>`
      : `<div class="unlock">¡Se habilitó la final con ${esc(CARS_BY_ID[cup.boss].driver)}!</div>`;
  } else if (!info.duel && !info.won && Career.eventState(c, cupId, i) === 'open') {
    note = `<div class="warn-box">Tenés que ganar esta carrera para habilitar la siguiente. ${outclassed(c, cup) ? carHint(c, cup) : 'Mejorá el auto en el taller y volvé a intentarlo.'}</div>`;
  } else if (info.duel && !info.beatBoss) {
    const power = bossPower(cup.boss);
    note = `<div class="warn-box"><b>${power.name}:</b> ${power.tip} ${outclassed(c, cup) ? carHint(c, cup) : 'Si no te alcanza, mejorá el auto (ruedas, motor y carrocería) y desafialo de nuevo.'}</div>`;
  }
  app.lastRace = { cupId, i, info };
  render(`
    <div class="screen panel-screen results-screen">
      <div class="kicker">${esc(cup.name)} · ${info.duel ? 'Final con el jefe' : `Carrera ${i + 1}`} · ${esc(ev.name)}${rain ? ' · Con lluvia' : ''}</div>
      <h2 class="${cls}">${title}</h2>
      ${resultsTable(results, 'player', false, false)}
      ${info.duel && boss ? bossQuote(boss, me, info.beatBoss) : ''}
      ${lapNote(laps)}
      ${driven ? `<p class="record">${paceNote(driven, info.duel)}</p>` : ''}
      ${earnBox(info)}
      ${note}
      ${me.wrecked ? '<div class="warn-box">El auto quedó destruido. Repará antes de la próxima.</div>' : ''}
      ${c.loan ? `<div class="warn-box debt">${BARRA.name} te está esperando a la salida: le debés ${fmtMoney(Career.loanTotal(c))}.</div>` : ''}
      <div class="actions">
        ${info.firstBoss
          ? '<button class="btn primary big" data-action="results-continue">¡Ver la copa ganada!</button>'
          : `<button class="btn ghost" data-action="hub">Volver a la copa</button>
             <button class="btn" data-action="race" data-cup="${cupId}" data-i="${i}">Correr de nuevo${Career.rainy(c, cupId, i) ? ' (con lluvia)' : ''}</button>
             <button class="btn primary" data-action="results-continue">Ir al taller</button>`}
      </div>
    </div>`, 'results');
}

// Cómo queda la dificultad para la próxima, según cómo te fue en esta.
function paceNote({ before, after }, duel) {
  const who = duel ? 'El jefe' : 'Los rivales', s = duel ? '' : 'n';
  if (after > before) return `${who} toma${s} nota: la próxima corre${s} a nivel <b>${after} de 100</b> (venía${s} a ${before}).`;
  if (after < before) return `${who} se relaja${s} un poco: la próxima corre${s} a nivel <b>${after} de 100</b> (venía${s} a ${before}).`;
  return `${who} sigue${s} corriendo a nivel <b>${after} de 100</b>.`;
}

// Qué niveles de mejora se habilitan al abrir la copa n.
function newLevels(n) {
  const list = UPGRADE_KEYS.flatMap((k) => UPGRADES[k].tiers.map((t, lvl) => (t === n ? `${UPGRADES[k].name} ${lvl + 1}` : null)).filter(Boolean));
  return list.length ? `<p class="muted">En el taller ya podés comprar: ${list.join(', ')}.</p>` : '';
}

function showCupWon(cupId, info) {
  startAttract();
  const c = app.career;
  const cup = CUPS_BY_ID[cupId];
  const boss = CARS_BY_ID[cup.boss];
  const next = info.unlockedCup && CUPS_BY_ID[info.unlockedCup];
  if (next) { c.cup = next.id; Career.save(c); app.focusOpen = true; }
  render(`
    <div class="screen panel-screen champ-end">
      <div class="kicker">Copa ${cup.n} de ${CUPS.length} · ${cup.sub}</div>
      <h2 class="gold">¡Ganaste la ${cup.name}!</h2>
      <div class="cup-won-top">${trophy('trophy-big')}</div>
      <div class="boss-box">${bossFace(boss.id)}${carCanvas(boss.id, boss.color, boss.upgrades, 'car-cv boss-cv')}
        <div>Le ganaste la final a <b>${esc(boss.driver)}</b> y su ${boss.name}.</div></div>
      ${next
        ? `<div class="unlock">Se abrió la <b>${next.name}</b> (${next.sub}): ahí los rivales corren con ${CARS_BY_ID[next.car].name}.</div>${newLevels(next.n)}`
        : '<div class="unlock">Le ganaste al Diablo Rojo: sos el rey de la Ruta Mortal. Los fierros te saludan.</div>'}
      <div class="actions"><button class="btn primary big" data-action="hub">${next ? `Ir a la ${esc(next.name)}` : 'Continuar'}</button></div>
    </div>`, 'cupwon');
}

function podium(rows) {
  const top = rows.slice(0, 3);
  const order = [top[1], top[0], top[2]].filter(Boolean);
  return `<div class="podium">${order.map((r) => {
    const pos = rows.indexOf(r) + 1;
    return `<div class="pod p${pos}">
      ${carCanvas(r.carId, r.color, {}, 'car-cv')}
      <div class="pod-name">${esc(r.name)}</div>
      <div class="pod-pts">${r.points} pts</div>
      <div class="pod-block">${pos}°</div>
    </div>`;
  }).join('')}</div>`;
}

// ---------------- la barra ----------------

function showBarra(offer, cupId, i) {
  app.offer = { offer, cupId, i };
  openModal(`
    <div class="modal-box barra" role="dialog" aria-label="Negocio de la barra">
      <div class="who">${portrait('barra', BOCHA_FACE)}<div><b>${BARRA.name}</b><div class="muted small">${BARRA.crew}</div></div></div>
      <p class="speech">${esc(offer.pitch)}</p>
      <div class="deal-terms">
        <div><span>El trato</span><b>${esc(offer.goal)}</b></div>
        <div><span>Si cumplís</span><b class="ok">Cobrás el doble de todo</b></div>
        <div><span>Si no cumplís</span><b class="red">Se llevan todo lo de la carrera</b></div>
      </div>
      <div class="actions">
        <button class="btn ghost" data-action="deal-no">No, gracias</button>
        <button class="btn primary" data-action="deal-yes">¡Trato hecho!</button>
      </div>
    </div>`);
}

// ---------------- el préstamo de la barra ----------------

// ¿Vino la barra? Primero cobra lo que le debés; después, si te fundiste, te ofrece el préstamo o, si
// ya le debías, se termina la carrera profesional. Devuelve true si apareció.
function barraKnocks() {
  const c = app.career;
  if (!c) return false;
  const due = Career.loanDue(c);
  if (due === 'pay') { showCollect(true); return true; }
  if (due === 'later') {
    Career.skipPayment(c);
    if (!Career.broke(c)) toast(`${BARRA.name}: “Hoy no te alcanza, así que te la dejo pasar. Después de la próxima vengo de nuevo.”`);
  }
  if (!Career.broke(c)) return false;
  if (c.loan) showGameOver('debt'); else showLoan();
  return true;
}

const barraHead = () => `<div class="who">${portrait('barra', BOCHA_FACE)}<div><b>${BARRA.name}</b><div class="muted small">${BARRA.crew}</div></div></div>`;

function showLoan() {
  openModal(`
    <div class="modal-box barra" role="dialog" aria-label="Préstamo de la barra">
      ${barraHead()}
      <h3>Te quedaste sin plata</h3>
      <p class="speech">Te vimos, fenómeno: el auto hecho pelota y vos sin un mango. La banda te banca con ${fmtMoney(LOAN.cash)} para que lo arregles. Pero acá nadie regala nada, eh: eso vuelve con intereses.</p>
      <div class="deal-terms">
        <div><span>Te prestan</span><b class="ok">${fmtMoney(LOAN.cash)}</b></div>
        <div><span>Si devolvés todo junto</span><b>${fmtMoney(LOAN.debt)}</b></div>
        <div><span>En ${LOAN.parts} cuotas de ${fmtMoney(LOAN.part)}</span><b>${fmtMoney(LOAN.part * LOAN.parts)}</b></div>
      </div>
      <p class="muted small">Vienen a cobrar después de cada carrera. Si te volvés a quedar sin plata antes de terminar de pagar, perdés la carrera profesional.</p>
      <div class="actions">
        <button class="btn ghost danger" data-action="loan-no">No, me retiro</button>
        <button class="btn primary" data-action="loan-yes">Agarrar los ${fmtMoney(LOAN.cash)}</button>
      </div>
    </div>`);
}

// due: vinieron a cobrar (hay que pagar algo); si no, vas a pagar vos por las tuyas.
function showCollect(due) {
  const c = app.career, all = Career.loanTotal(c), left = c.loan.left;
  // que pagar una cuota no te deje fundido (y con la deuda encima)
  const canPart = c.money >= LOAN.part && (left === 1 || !Career.broke({ ...c, money: c.money - LOAN.part }));
  openModal(`
    <div class="modal-box barra" role="dialog" aria-label="Pagarle a la barra">
      ${barraHead()}
      <h3>${due ? 'Vinieron a cobrar' : 'Pagarle a la barra'}</h3>
      <p class="speech">${left === 1 ? 'Te queda la última, campeón. Ponés esto y quedamos a mano.'
    : due ? '¿Cómo anduvo la carrera? Bien, me alegro. Ahora poné lo nuestro: ¿todo de una o seguimos en cuotas?'
    : 'Mirá vos, un tipo de palabra. ¿Cuánto trajiste?'}</p>
      <div class="deal-terms">
        <div><span>Tenés</span><b>${fmtMoney(c.money)}</b></div>
        <div><span>Pagando todo ahora</span><b class="ok">${fmtMoney(all)}</b></div>
        ${left > 1 ? `<div><span>En cuotas: te quedan ${left} de ${fmtMoney(LOAN.part)}</span><b class="red">${fmtMoney(LOAN.part * left)}</b></div>` : ''}
      </div>
      <div class="actions">
        ${due ? '' : '<button class="btn ghost" data-action="modal-close">Ahora no</button>'}
        ${left > 1 ? `<button class="btn" data-action="loan-part" ${canPart ? '' : 'disabled'}>Pagar una cuota: ${fmtMoney(LOAN.part)}</button>` : ''}
        <button class="btn primary" data-action="loan-all" ${c.money >= all ? '' : 'disabled'}>${left > 1 ? 'Pagar todo' : 'Pagar la última'}: ${fmtMoney(all)}</button>
      </div>
    </div>`);
}

function payBarra(all) {
  const c = app.career;
  const err = Career.payLoan(c, all);
  if (err) { toast(err, 'bad'); audio.error(); return; }
  audio.buy();
  closeModal();
  toast(c.loan ? `Pagaste una cuota. Te ${c.loan.left === 1 ? 'queda una' : `quedan ${c.loan.left}`}.` : 'Quedaste a mano con la barra.');
  if (app.screen === 'results') ui.querySelector('.debt')?.remove();
  else rerenderCurrent();
}

// Se terminó la carrera profesional: sin plata y debiendo, o por no agarrar el préstamo.
function showGameOver(why) {
  const c = app.career;
  closeModal();
  startAttract();
  Career.lose(c);
  app.career = null;
  app.sel.name = c.name;
  app.sel.color = c.color;
  const cup = CUPS_BY_ID[c.cup];
  render(`
    <div class="screen panel-screen champ-end game-over">
      <div class="kicker">${esc(cup.name)} · ${cup.sub}</div>
      <h2 class="red">Se terminó tu carrera</h2>
      <div class="boss-quote">${portrait('barra', BOCHA_FACE)}<div><div class="kicker">${BARRA.name}</div>“${why === 'debt'
    ? 'Te bancamos una vez y te fundiste de nuevo. El auto queda para la banda. Vos, a pata.'
    : 'Como quieras, orgulloso. Sin auto y sin plata no corre nadie. Suerte con el bondi.'}”</div></div>
      <p>${why === 'debt' ? 'Te quedaste sin plata para arreglar el auto y todavía le debías a la barra.' : 'Sin plata para arreglar el auto y sin préstamo, no hay forma de seguir.'}</p>
      <div class="earn">
        <div><span>Carreras</span><b>${c.stats.races}</b></div>
        <div><span>Ganadas</span><b>${c.stats.wins}</b></div>
        <div><span>Bajas</span><b>${c.stats.kills}</b></div>
        <div><span>Copas</span><b>${CUPS.filter((x) => c.progress[x.id]?.duel).length} de ${CUPS.length}</b></div>
      </div>
      <p class="muted">Tus vueltas rápidas y el historial quedan guardados.</p>
      <div class="actions">
        <button class="btn ghost" data-action="title">Menú principal</button>
        <button class="btn primary big" data-action="career">Arrancar de nuevo</button>
      </div>
    </div>`, 'gameover');
}

// ---------------- Fossaroli te explica ----------------

const FOSSA_STEPS = [
  {
    title: '¡Hola, hola! ¿Qué tal?',
    text: 'Les habla Juan Fossaroli, acá desde los boxes de la Ruta Mortal. Esto no es la Fórmula 1, eh: acá se corre con fierros argentinos, ametralladora en el capó y minas en el baúl. Te cuento cómo es la cosa en un minuto.',
  },
  {
    title: 'Los controles',
    text: 'Con las flechas o W A S D manejás. Espacio dispara, Shift es el turbo, X tira una mina y con Esc ponés pausa. Ojo al largar: tu auto es el que tiene el aro amarillo y tu nombre arriba.',
  },
  {
    title: 'Las copas',
    text: `Son ${CUPS.length} copas, una por categoría de auto. Arrancás en la ${CUPS[0].name} con un 147. Cada copa es una escalera: ganás una carrera y se habilita la siguiente. Las que ya ganaste las podés volver a correr para hacer unos pesos.`,
  },
  {
    title: 'La final con el jefe',
    text: 'La última carrera de cada copa es la final con el jefe. Corren seis, pero ojo con él: tiene un auto de otro planeta, larga primero y, si lo pasás, te viene a buscar. Y cada jefe tiene su poder: uno te mina la pista, otro te embiste, a otro no le entra una bala... Todos avisan antes de atacar, así que ojos abiertos. Le ganás llegando antes que él o haciéndolo pelota. Sin mejoras, ni lo intentes.',
  },
  {
    title: 'El taller y la concesionaria',
    text: 'Con la plata vas al taller de Don Cacho. Las ruedas de fábrica patinan una barbaridad, así que yo arrancaría por ahí; el motor te da velocidad y la carrocería, vida y blindaje. Si llueve, la pista es un jabón y las ruedas valen el doble: antes de cada carrera te avisan. El daño queda de carrera en carrera, así que repará. Y el 147 es un auto muy básico: en cuanto puedas, pasá por la concesionaria. Ojo que las mejoras no se pasan: el auto nuevo viene pelado y hay que armarlo de cero.',
  },
  {
    title: 'La barra y el KO',
    text: `Cuidado con ${BARRA.name}, de la barra: antes de algunas carreras te ofrece un negocio. Si aceptás y cumplís, cobrás el doble; si fallás, se llevan todo. Y si te quedás sin plata para arreglar el auto, te prestan ${fmtMoney(LOAN.cash)} y devolvés ${fmtMoney(LOAN.debt)}: fundite de nuevo sin haber pagado y se te terminó la carrera. Ah, y si hacés pelota a todos los rivales, ganás por KO. ¡Suerte!`,
  },
];

function onboarded() {
  try { return localStorage.getItem('rm.onboarded') === '1'; } catch { return true; }
}

function showFossaroli(step = 0) {
  app.fossa = step;
  const s = FOSSA_STEPS[step], last = step === FOSSA_STEPS.length - 1;
  openModal(`
    <div class="modal-box fossa" role="dialog" aria-label="Explicación del juego">
      <div class="who">${portrait('cronista', FOSSAROLI_FACE)}<div><b>Juan Fossaroli</b><div class="muted small">Desde los boxes de la Ruta Mortal</div></div></div>
      <h3>${s.title}</h3>
      <p class="speech">${s.text}</p>
      <div class="dots">${FOSSA_STEPS.map((_, k) => `<i class="${k === step ? 'on' : ''}"></i>`).join('')}</div>
      <div class="actions">
        <button class="btn ghost small" data-action="fossa-skip">Omitir explicación</button>
        ${step ? '<button class="btn small" data-action="fossa-prev">Anterior</button>' : ''}
        <button class="btn primary" data-action="fossa-next">${last ? '¡A correr!' : 'Siguiente'}</button>
      </div>
    </div>`);
}

function endFossaroli() {
  try { localStorage.setItem('rm.onboarded', '1'); } catch {}
  closeModal();
}

// ---------------- carrera profesional: largar ----------------

function prepCareerRace(cupId, i) {
  const c = app.career;
  if (!CUPS_BY_ID[cupId] || Career.eventState(c, cupId, i) === 'locked') return;
  if (barraKnocks()) return;
  if (missingToRace(c, CARS_BY_ID[c.carId])) {
    const pct = Math.round(MIN_CHAPA * 100);
    if (Career.canRace(c)) { showGarage('sp'); toast(`Con menos del ${pct}% de chapa no te dejan largar: arreglalo primero.`, 'bad'); }
    else { showDealer(); toast(`Este auto no llega al ${pct}% de chapa y no te alcanza para arreglarlo: usá otro de los tuyos.`, 'bad'); }
    return;
  }
  const offer = Career.missionOffer(c, cupId, i);
  if (offer) showBarra(offer, cupId, i);
  else startCareerRace(cupId, i, null);
}

async function startCareerRace(cupId, i, mission) {
  closeModal();
  const c = app.career;
  const cup = CUPS_BY_ID[cupId];
  const ev = Career.events(cupId)[i];
  c.cup = cupId;
  const rain = Career.rainy(c, cupId, i);
  const race = await launchRace({
    mode: 'sp', trackId: ev.trackId, laps: ev.laps, night: ev.night, rain, localId: 'player',
    entrants: () => { const grid = Career.entrants(c, cupId, i); Career.save(c); return grid; },
    coinValue: cup.coin, wallDamage: cup.wallDamage, hit: RIVALS.hit[cup.n - 1], duel: ev.duel, mission, pack: Career.packing(cupId, i),
    onFinish: (results) => {
      saveRace(app.race?.rec, { mode: 'carrera', cup: cupId, race: i, mission: mission && { id: mission.id, n: mission.n }, results, level: Driver.load() });
      endRaceCleanup();
      const laps = Laps.record({ trackId: ev.trackId, results, meId: 'player', night: ev.night, wet: rain, mode: 'carrera' });
      History.record({
        mode: 'carrera', label: `${cup.name} · ${ev.duel ? 'Final con el jefe' : `Carrera ${i + 1}`}`,
        trackId: ev.trackId, laps: ev.laps, night: ev.night, wet: rain, results, meId: 'player', upgrades: c.upgrades, car: c.carId,
      });
      // de acá aprenden los rivales (las tres primeras no cuentan para apretar más)
      const driven = Driver.record({ trackId: ev.trackId, carId: c.carId, upgrades: c.upgrades, results, counts: Career.packing(cupId, i) === 1, wet: rain });
      const info = Career.applyRace(c, cupId, i, results, mission);
      showResultsSP(results, info, cupId, i, laps, driven, rain);
    },
  });
  setTimeout(() => race.beginCountdown(), 800);
}

// ---------------- arcade ----------------

const opt = (v, cur, label) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${label}</option>`;

// Mejoras elegidas a mano (arcade): un − / + por cada una.
function upgradePicker(up, action) {
  const rows = UPGRADE_KEYS.map((k) => {
    const u = UPGRADES[k], lvl = up[k] || 0, max = maxLevel(k);
    const label = lvl ? (u.levels ? u.levels[lvl - 1] : `Nivel ${lvl}`) : 'De fábrica';
    return `<div class="upp-row">
      <span class="up-icon">${upIcon(k)}</span>
      <div class="upp-info"><b>${u.name}</b> <span class="muted small">${esc(label)}</span>
        <div class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div></div>
      <button class="btn small step" data-action="${action}" data-key="${k}" data-d="-1" ${lvl <= 0 ? 'disabled' : ''} aria-label="Bajar ${u.name}">−</button>
      <button class="btn small step" data-action="${action}" data-key="${k}" data-d="1" ${lvl >= max ? 'disabled' : ''} aria-label="Subir ${u.name}">+</button>
    </div>`;
  }).join('');
  return `<div class="up-pick">${rows}</div>
    <div class="row-btns">
      <button class="btn ghost small" data-action="${action}" data-all="0">Sin mejoras</button>
      <button class="btn ghost small" data-action="${action}" data-all="max">Todo al máximo</button>
    </div>`;
}

function stepUpgrades(up, el) {
  if (el.dataset.all) return el.dataset.all === 'max' ? maxUpgrades() : emptyUpgrades();
  const k = el.dataset.key;
  return cleanUpgrades({ ...up, [k]: (up?.[k] || 0) + Number(el.dataset.d) });
}

function upgradeCount(up) {
  const total = UPGRADE_KEYS.reduce((s, k) => s + maxLevel(k), 0);
  const have = UPGRADE_KEYS.reduce((s, k) => s + (up?.[k] || 0), 0);
  return `${have}/${total}`;
}

function showArcade() {
  startAttract();
  const a = app.arcade;
  const trackCard = (id) => {
    const t = TRACKS_BY_ID[id];
    return `<button class="track-card ${a.track === id ? 'sel' : ''}" data-action="arc-track" data-track="${id}">
      <canvas class="track-cv" data-track="${id}"></canvas>
      <div class="t-name">${esc(t.name)}</div>
      <div class="muted small">${LEVELS[t.level].name} · ${t.laps} vueltas${t.grip ? ' · hielo' : ''}</div>
      ${Laps.best(id) ? `<div class="small lap-mini">⏱ ${fmtTime(Laps.best(id).t)} · ${Laps.best(id).me ? 'tuya' : esc(Laps.best(id).name)}</div>` : ''}
    </button>`;
  };
  const tracks = TRACK_ORDER.map(trackCard).join('') + `
    <button class="track-card ${a.track === 'azar' ? 'sel' : ''}" data-action="arc-track" data-track="azar">
      <div class="track-cv azar">?</div><div class="t-name">Al azar</div><div class="muted small">Cualquiera de las ${TRACK_ORDER.length}</div>
    </button>`;
  const cars = CARS.map((c) => `
    <button class="car-card ${c.id === a.carId ? 'sel' : ''}" data-action="arc-car" data-car="${c.id}">
      ${carCanvas(c.id, c.id === a.carId ? a.color : c.color, c.id === a.carId ? a.up : {})}
      <div class="car-name">${c.name}</div>
      ${statBars(c)}
    </button>`).join('');
  const st = computeStats(CARS_BY_ID[a.carId], a.up);
  const normal = a.track === 'azar' ? 'Las de la pista' : `Las de la pista (${TRACKS_BY_ID[a.track].laps})`;
  const sel = (key, entries, cur) => `<select data-arc="${key}">${entries.map(([v, l]) => opt(v, cur, l)).join('')}</select>`;
  render(`
    <div class="screen panel-screen arcade">
      <h2>Arcade · Carrera rápida</h2>
      <p class="muted">Una carrera suelta, sin plata ni daño que quede. Elegí la pista, tu auto, tus mejoras y contra quién corrés.</p>
      <h3>Pista</h3>
      <div class="track-grid">${tracks}</div>
      <div class="arc-opts">
        <label class="setting">Hora ${sel('night', Object.entries(ARCADE.nights), a.night)}</label>
        <label class="setting">Piso ${sel('rain', Object.entries(ARCADE.rains), a.rain)}</label>
        <label class="setting">Vueltas ${sel('laps', ARCADE.laps.map((n) => [n, n || normal]), a.laps)}</label>
      </div>
      <h3>Tu auto</h3>
      <div class="car-grid">${cars}</div>
      <div class="colors arc-colors">${PALETTE.map((col) => `<button class="swatch ${col === a.color ? 'sel' : ''}" style="--c:${col}" data-action="arc-color" data-color="${col}" aria-label="Color"></button>`).join('')}</div>
      <h3>Tus mejoras</h3>
      ${upgradePicker(a.up, 'arc-up')}
      <div class="specs muted small">Vida ${st.maxHp} · Balas ${st.ammo} de ${st.gunDamage.toFixed(1)} · Minas ${st.mines} · Turbo ${st.turboMax.toFixed(1)} s ·
        Antibalas ${Math.round(st.bulletArmor * 100)}% · Anti-choque ${Math.round(st.crashArmor * 100)}% · Embestida x${st.ramMult.toFixed(1)}</div>
      <h3>Rivales</h3>
      <div class="arc-opts">
        <label class="setting">Cantidad ${sel('rivals', ARCADE.rivals.map((n) => [n, n || 'Ninguno (contra reloj)']), a.rivals)}</label>
        <label class="setting">Dificultad ${sel('level', LEVEL_ORDER.map((id) => [id, LEVELS[id].name]), a.level)}</label>
        <label class="setting">Sus autos ${sel('rivalCars', Object.entries(ARCADE.rivalCars), a.rivalCars)}</label>
        <label class="setting">Sus mejoras ${sel('rivalUps', Object.entries(ARCADE.rivalUps), a.rivalUps)}</label>
        <label class="setting">Jefe ${sel('boss', [['no', 'Sin jefe'], ...BOSSES.map((b) => [b.id, `${b.driver} · ${b.short} · ${bossPower(b.id).name}`])], a.boss)}</label>
      </div>
      <div class="actions">
        <button class="btn ghost" data-action="title">Volver</button>
        <button class="btn primary big" data-action="arc-go">¡A correr!</button>
      </div>
    </div>`, 'arcade');
}

async function startArcadeRace() {
  const a = app.arcade;
  const trackId = a.track === 'azar' ? TRACK_ORDER[Math.floor(Math.random() * TRACK_ORDER.length)] : a.track;
  const def = TRACKS_BY_ID[trackId];
  const lv = LEVELS[a.level];
  const laps = a.laps || def.laps;
  const night = a.night === 'si' || (a.night === 'azar' && Math.random() < 0.4);
  const rain = canRain(trackId) && (a.rain === 'si' || (a.rain === 'azar' && Math.random() < 0.4));
  const names = shuffle(AI_NAMES).slice(0, a.rivals);
  const cols = shuffle(PALETTE.filter((c) => c !== a.color));
  const cars = a.rivalCars === 'iguales' ? names.map(() => a.carId)
    : a.rivalCars === 'azar' ? names.map(() => CARS[Math.floor(Math.random() * CARS.length)].id)
    : rivalCars(a.carId, names.length);
  const ups = () => (a.rivalUps === 'iguales' ? { ...a.up }
    : a.rivalUps === 'ninguna' ? emptyUpgrades()
    : a.rivalUps === 'maximo' ? maxUpgrades()
    : randomUpgrades(lv.ai.upgradeMin, lv.ai.upgradeMax));
  const entrants = names.map((name, i) => ({
    id: 'r' + i, name, carId: cars[i], color: cols[i % cols.length], upgrades: ups(), controller: 'ai', ai: lv.ai,
  }));
  const me = { id: 'player', name: app.career?.name || app.sel.name || 'Vos', carId: a.carId, color: a.color, upgrades: { ...a.up }, controller: 'human' };
  entrants.splice(Math.min(3, entrants.length), 0, me);
  if (a.boss !== 'no') {
    const b = CARS_BY_ID[a.boss];
    entrants.unshift({ id: 'boss', name: b.driver, carId: b.id, color: b.color, upgrades: b.upgrades, controller: 'ai', ai: b.ai, isBot: true });
  }
  app.lastArcade = { trackId, laps, night, rain };
  const race = await launchRace({
    mode: 'sp', arcade: true, trackId, level: a.level, laps, entrants, localId: 'player', night, rain,
    onFinish: (results) => {
      saveRace(app.race?.rec, { mode: 'arcade', results, level: Driver.load() });
      Driver.record({ trackId, carId: a.carId, upgrades: a.up, results, counts: false, wet: rain });
      endRaceCleanup();
      History.record({ mode: 'arcade', label: 'Arcade', trackId, laps, night, wet: rain, results, meId: 'player', upgrades: a.up, car: a.carId });
      showResultsArcade(results, Laps.record({ trackId, results, meId: 'player', night, wet: rain, mode: 'arcade' }));
    },
  });
  setTimeout(() => race.beginCountdown(), 800);
}

// Mejor tiempo por pista y cantidad de vueltas. Devuelve el récord anterior.
function arcadeRecord(key, time) {
  let rec = {};
  try { rec = JSON.parse(localStorage.getItem('rm.records')) || {}; } catch {}
  const prev = rec[key] ?? null;
  if (time != null && (prev == null || time < prev)) {
    rec[key] = time;
    try { localStorage.setItem('rm.records', JSON.stringify(rec)); } catch {}
  }
  return prev;
}

function showResultsArcade(results, lapInfo) {
  startAttract();
  const { trackId, laps, night, rain } = app.lastArcade;
  const me = results.find((r) => r.isPlayer);
  const boss = results.find((r) => r.isBoss);
  const solo = results.length === 1;
  const done = me.finished;
  const title = me.wrecked ? '¡Te hicieron pelota!' : solo && done ? `Tu tiempo: ${fmtTime(me.time)}`
    : me.place === 1 ? '¡Ganaste la carrera!' : `Llegaste ${me.place}°`;
  const beat = boss && ((boss.wrecked && boss.killedBy === 'player') || (!me.wrecked && (boss.wrecked || me.place < boss.place)));
  const prev = done ? arcadeRecord(`${trackId}:${laps}${rain ? ':lluvia' : ''}`, me.time) : null;
  let rec = '';
  if (done) {
    rec = prev == null ? `Primer tiempo registrado en esta pista${rain ? ' con lluvia' : ''}: <b>${fmtTime(me.time)}</b>`
      : me.time < prev ? `<b class="gold">¡Nuevo récord!</b> Antes tenías ${fmtTime(prev)}`
      : `Tu récord en esta pista${rain ? ' con lluvia' : ''}: <b>${fmtTime(prev)}</b>`;
  }
  render(`
    <div class="screen panel-screen results-screen">
      <div class="kicker">Arcade · ${esc(TRACKS_BY_ID[trackId].name)} · ${laps} ${laps === 1 ? 'vuelta' : 'vueltas'}${night ? ' · De noche' : ''}${rain ? ' · Con lluvia' : ''}</div>
      <h2 class="${me.wrecked ? 'red' : me.place <= 3 ? 'gold' : ''}">${title}</h2>
      ${resultsTable(results, 'player', false, false)}
      ${boss ? `<div class="earn"><div class="${beat ? 'boss-win' : ''}"><span>${beat ? `¡Le ganaste a ${esc(boss.name)}!` : `${esc(boss.name)} te ganó`}</span><b>${beat ? '★' : '—'}</b></div></div>${bossQuote(boss, me, beat)}` : ''}
      ${rec ? `<p class="record">${rec}</p>` : ''}
      ${lapNote(lapInfo)}
      <div class="actions">
        <button class="btn ghost" data-action="title">Menú</button>
        <button class="btn" data-action="arcade">Cambiar la carrera</button>
        <button class="btn primary" data-action="arc-go">¡Otra vez!</button>
      </div>
    </div>`, 'results');
}

// ---------------- carrera ----------------

// entrants puede ser una función: armar los rivales lleva un ratito y así se hace con el cartel de carga a la vista.
async function launchRace(opts) {
  stopAttract();
  const tip = LEGENDS[Math.floor(Math.random() * LEGENDS.length)];
  render(`<div class="loading"><div class="spinner"></div>Cargando pista…<p class="legend-tip">${esc(tip)}</p></div>`, 'loading', 'racing');
  await Promise.all([fontsReady, Promise.race([artReady, new Promise((r) => setTimeout(r, 2500))])]);
  await nextFrame();
  const entrants = typeof opts.entrants === 'function' ? opts.entrants() : opts.entrants;
  const race = new Race({ ...opts, entrants, lapRecord: Laps.best(opts.trackId)?.t ?? null, canvas });
  app.race = race;
  app.pause = false;
  if (opts.mode === 'sp') race.rec = new Recorder(race);
  render('', 'race', 'racing');
  race.start();
  return race;
}

function endRaceCleanup() {
  if (app.race) app.race.destroy();
  app.race = null;
  app.pause = false;
}

function showPause() {
  if (!app.race) return;
  app.pause = true;
  const mp = app.race.mode === 'mp', arcade = !!app.race.o.arcade;
  if (!mp) {
    app.race.paused = true;
    audio.engineMute();
  }
  render(`
    <div class="screen overlay-screen">
      <div class="pause-box">
        <h2>${mp ? '¿Te vas?' : 'Pausa'}</h2>
        ${mp ? '<p class="muted">La carrera sigue corriendo mientras tanto.</p>' : ''}
        <div class="menu">
          <button class="btn primary" data-action="pause-resume">${mp ? 'Seguir corriendo' : 'Continuar'}</button>
          <button class="btn ghost danger" data-action="pause-quit">${mp ? (arcade ? 'Abandonar la sala' : 'Abandonar el Grand Prix') : 'Abandonar carrera'}</button>
        </div>
        ${mp || arcade ? '' : '<p class="muted small">Si abandonás no cobrás nada, pero el daño que te hicieron queda.</p>'}
      </div>
    </div>`, 'race', 'racing');
}

function hidePause() {
  if (!app.race) return;
  app.pause = false;
  app.race.paused = false;
  render('', 'race', 'racing');
}

window.addEventListener('keydown', (e) => {
  audio.resume();
  if (!app.race || app.race.phase === 'over') return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault();
    app.pause ? hidePause() : showPause();
  }
});

// ---------------- multijugador ----------------

async function ensureNet() {
  if (app.net && app.net.connected) return;
  if (app.net) app.net.close();
  app.net = new Net();
  app.net.on(onNetMessage);
  await app.net.connect();
}

function showMP() {
  startAttract();
  const mp = app.mp;
  const sel = app.sel;
  render(`
    <div class="screen panel-screen mp">
      <h2>Multijugador</h2>
      <p class="muted">Armá una sala, pasale el código a tus amigos (hasta ${MP.maxPlayers}) y corran un Grand Prix con taller entre carreras o una carrera arcade suelta, cada uno con las mejoras que quiera.</p>
      ${mp.error ? `<div class="warn-box">${esc(mp.error)}</div>` : ''}
      <label class="field">Tu nombre
        <input id="pname" maxlength="16" placeholder="Ej: La Chancha" value="${esc(sel.name)}">
      </label>
      <h3>Tu auto</h3>
      ${carPicker(sel.carId)}
      <div class="mp-actions">
        <button class="btn primary big" data-action="mp-create">Crear sala</button>
        <div class="join">
          <input id="code" maxlength="4" placeholder="CÓDIGO" value="${esc(mp.code)}" autocomplete="off">
          <button class="btn" data-action="mp-join">Unirme</button>
        </div>
      </div>
      <h3>Salas abiertas <button class="btn ghost small" data-action="mp-refresh">Actualizar</button></h3>
      <div class="rooms">${mp.rooms.length
        ? mp.rooms.map((r) => `<div class="room-row"><b class="code">${r.code}</b><span>Sala de ${esc(r.host)}</span><span class="muted">${r.players}/${MP.maxPlayers}</span><button class="btn small" data-action="mp-join-code" data-code="${r.code}">Entrar</button></div>`).join('')
        : '<div class="muted">No hay salas abiertas. ¡Creá una!</div>'}</div>
      <div class="actions"><button class="btn ghost" data-action="mp-back">Volver</button></div>
    </div>`, 'mp');
}

async function openMP() {
  app.mp.error = null;
  showMP();
  try {
    await ensureNet();
    await refreshRooms();
  } catch (e) {
    app.mp.error = 'No se pudo conectar al servidor del juego. El multijugador necesita el servidor Node corriendo (npm start).';
    showMP();
  }
}

async function refreshRooms() {
  try {
    const res = await app.net.request('list');
    app.mp.rooms = res.rooms || [];
  } catch { app.mp.rooms = []; }
  if (app.screen === 'mp') showMP();
}

function requireName() {
  const n = cleanName(document.getElementById('pname')?.value ?? app.sel.name);
  if (!n) { toast('Poné tu nombre de piloto', 'bad'); document.getElementById('pname')?.focus(); return null; }
  app.sel.name = n;
  saveName(n);
  return n;
}

async function mpCreate() {
  const name = requireName();
  if (!name) return;
  try {
    await ensureNet();
    const res = await app.net.request('create', { name, carId: app.sel.carId });
    app.mp.you = res.you;
    app.mp.room = res.room;
    showLobby();
  } catch (e) { toast(e.message, 'bad'); }
}

async function mpJoin(code) {
  const name = requireName();
  if (!name) return;
  code = String(code || '').trim().toUpperCase();
  if (code.length !== 4) { toast('El código tiene 4 letras', 'bad'); return; }
  try {
    await ensureNet();
    const res = await app.net.request('join', { code, name, carId: app.sel.carId });
    app.mp.you = res.you;
    app.mp.room = res.room;
    showLobby();
  } catch (e) { toast(e.message, 'bad'); }
}

function leaveMP() {
  if (app.net) { app.net.send('leave'); }
  endRaceCleanup();
  app.mp.room = null;
  app.mp.gp = null;
  clearTimers();
  history.replaceState(null, '', location.pathname);
  openMP();
}

function showLobby() {
  startAttract();
  const room = app.mp.room;
  if (!room) return showMP();
  const me = room.players.find((p) => p.id === app.mp.you);
  const isHost = room.hostId === app.mp.you;
  const s = room.settings;
  const allReady = room.players.every((p) => p.ready || p.id === room.hostId);
  const link = `${location.origin}${location.pathname}?sala=${room.code}`;
  const arcade = s.type === 'arcade';
  const dis = isHost ? '' : 'disabled';
  const yesNo = (key) => `<select data-setting="${key}" ${dis}>${opt('true', s[key], 'Sí')}${opt('false', s[key], 'No')}</select>`;
  const settings = arcade ? `
          <label class="setting">Pista
            <select data-setting="track" ${dis}>${opt('azar', s.track, 'Al azar')}${TRACK_ORDER.map((id) => opt(id, s.track, `${esc(TRACKS_BY_ID[id].name)} (${LEVELS[TRACKS_BY_ID[id].level].name})`)).join('')}</select></label>
          <label class="setting">Hora
            <select data-setting="aNight" ${dis}>${Object.entries(ARCADE.nights).map(([v, l]) => opt(v, s.aNight, l)).join('')}</select></label>
          <label class="setting">Piso
            <select data-setting="aRain" ${dis}>${Object.entries(ARCADE.rains).map(([v, l]) => opt(v, s.aRain, l)).join('')}</select></label>
          <label class="setting">Vueltas
            <select data-setting="laps" ${dis}>${ARCADE.laps.map((n) => opt(n, s.laps, n || 'Las de la pista')).join('')}</select></label>
          <label class="setting">Completar con bots ${yesNo('bots')}</label>
          <label class="setting">Dificultad de los bots
            <select data-setting="level" ${dis}>${LEVEL_ORDER.map((id) => opt(id, s.level, LEVELS[id].name)).join('')}</select></label>
          <label class="setting">Jefe (${BOSS_BY_LEVEL[s.level]?.name || ''}) ${yesNo('boss')}</label>` : `
          <label class="setting">Carreras
            <select data-setting="races" ${dis}>${MP.races.map((n) => opt(n, s.races, n)).join('')}</select></label>
          <label class="setting">Pistas
            <select data-setting="mode" ${dis}>${Object.entries(MP.modes).map(([v, l]) => opt(v, s.mode, l)).join('')}</select></label>
          <label class="setting">Carreras de noche
            <select data-setting="night" ${dis}>${Object.entries(MP.nights).map(([v, l]) => opt(v, s.night, l)).join('')}</select></label>
          <label class="setting">Carreras con lluvia
            <select data-setting="rain" ${dis}>${Object.entries(MP.rains).map(([v, l]) => opt(v, s.rain, l)).join('')}</select></label>
          <label class="setting">Jefe en la final ${yesNo('boss')}</label>
          <label class="setting">Completar con bots ${yesNo('bots')}</label>`;
  history.replaceState(null, '', `?sala=${room.code}`);
  render(`
    <div class="screen panel-screen lobby">
      <header class="lobby-head">
        <div><div class="kicker">Sala</div><div class="room-code">${room.code}</div></div>
        <div class="share"><input readonly value="${esc(link)}" id="share"><button class="btn small" data-action="copy-link">Copiar link</button></div>
      </header>
      <div class="lobby-body">
        <div class="players">
          ${room.players.map((p) => `
            <div class="player-row ${p.id === app.mp.you ? 'me' : ''}">
              ${carCanvas(p.carId, p.color, arcade ? p.upgrades || {} : {}, 'car-cv mini')}
              <div class="pinfo"><b>${esc(p.name)}</b>${p.id === room.hostId ? ' <span class="host" title="Anfitrión">♛</span>' : ''}<div class="muted small">${CARS_BY_ID[p.carId].name}${arcade ? ` · mejoras ${upgradeCount(p.upgrades)}` : ''}</div></div>
              <div class="pready ${p.ready || p.id === room.hostId ? 'on' : ''}">${p.id === room.hostId ? 'ANFITRIÓN' : p.ready ? 'LISTO' : 'ESPERANDO'}</div>
            </div>`).join('')}
          ${Array.from({ length: Math.max(0, MP.maxPlayers - room.players.length) }, () => `<div class="player-row empty">${s.bots ? 'Bot' : 'Lugar libre'}</div>`).join('')}
        </div>
        <div class="lobby-side">
          <h3>Tu auto</h3>
          <div class="row">
            <select data-change="car">${CARS.map((c) => opt(c.id, me?.carId, c.name)).join('')}</select>
            <button class="btn small" data-action="lobby-color">Cambiar color</button>
          </div>
          ${arcade ? `<h3>Tus mejoras</h3>${upgradePicker(me?.upgrades || emptyUpgrades(), 'lobby-up')}` : ''}
          <h3>Configuración ${isHost ? '' : '<small class="muted">(la elige el anfitrión)</small>'}</h3>
          <label class="setting">Modo
            <select data-setting="type" ${dis}>${Object.entries(MP.types).map(([v, l]) => opt(v, s.type, l)).join('')}</select></label>
          ${settings}
          <div class="muted small">Ping: <span data-ping>${app.net?.ping ?? '-'}</span> ms</div>
        </div>
      </div>
      <div class="actions">
        <button class="btn ghost" data-action="lobby-leave">Salir</button>
        ${isHost
          ? `<button class="btn primary" data-action="lobby-start" ${allReady ? '' : 'disabled'}>${!allReady ? 'Esperando que estén listos…' : arcade ? '¡Largar la carrera!' : '¡Arrancar Grand Prix!'}</button>`
          : `<button class="btn primary" data-action="lobby-ready">${me?.ready ? 'No estoy listo' : '¡Estoy listo!'}</button>`}
      </div>
    </div>`, 'lobby');
}

function showResultsMP() {
  startAttract();
  const m = app.mp.results;
  if (!m) return;
  const me = m.results.find((r) => r.id === app.mp.you);
  const track = TRACKS_BY_ID[m.trackId];
  const isHost = app.mp.room?.hostId === app.mp.you;
  render(`
    <div class="screen panel-screen results-screen">
      <div class="kicker">${m.arcade ? 'Arcade' : `${MP.name} · Carrera ${m.raceIndex} de ${m.total}`} · ${esc(track?.name || '')}</div>
      <h2 class="${me?.dnf ? 'red' : me?.place <= 3 ? 'gold' : ''}">${!me ? 'Resultados' : me.dnf ? '¡Te hicieron pelota!' : me.place === 1 ? '¡Ganaste la carrera!' : `Llegaste ${me.place}°`}</h2>
      ${resultsTable(m.results, app.mp.you, !m.arcade, !m.arcade)}
      ${lapNote(app.mp.laps)}
      ${m.arcade ? '' : `<h3>Tabla del Grand Prix</h3>${standingsTable(m.standings, app.mp.you)}`}
      <div class="actions">
        ${m.arcade
          ? `<button class="btn ghost" data-action="gp-leave">Salir</button>
             ${isHost ? '<button class="btn primary" data-action="gp-lobby">Volver a la sala</button>' : '<span class="muted">Esperando que el anfitrión vuelva a la sala…</span>'}`
          : m.final
          ? '<button class="btn primary" data-action="gp-final">Ver el podio</button>'
          : `<span class="muted">El taller cierra en <b data-timer="shop">--</b> s</span><button class="btn primary" data-action="go-garage">Ir al taller</button>`}
      </div>
    </div>`, 'mpresults');
}

function showGPFinal() {
  startAttract();
  const m = app.mp.results;
  const room = app.mp.room;
  const isHost = room && room.hostId === app.mp.you;
  const pos = m.standings.findIndex((r) => r.id === app.mp.you) + 1;
  render(`
    <div class="screen panel-screen champ-end">
      <div class="kicker">Fin del ${MP.name}</div>
      <h2 class="gold">${pos === 1 ? '¡GANASTE EL GRAN PREMIO FANGIO!' : `${esc(m.standings[0].name)} ganó el Gran Premio Fangio`}</h2>
      ${podium(m.standings)}
      ${standingsTable(m.standings, app.mp.you)}
      <div class="actions">
        <button class="btn ghost" data-action="gp-leave">Salir</button>
        ${isHost ? '<button class="btn primary" data-action="gp-lobby">Volver a la sala</button>' : '<span class="muted">Esperando que el anfitrión vuelva a la sala…</span>'}
      </div>
    </div>`, 'gpfinal');
}

async function startMPRace(m) {
  endRaceCleanup();
  clearTimers();
  app.mp.pendingGo = false;
  const myId = app.mp.you;
  const entrants = m.entrants.map((e) => ({
    ...e, controller: e.owner === myId ? (e.isBot ? 'ai' : 'human') : 'remote',
  }));
  const race = await launchRace({
    mode: 'mp', trackId: m.trackId, level: m.level, laps: m.laps, entrants, localId: myId, night: m.night, rain: !!m.rain, final: m.final, seed: m.seed,
    net: app.net, coinValue: m.coin, wallDamage: 0.85, arcade: !!m.arcade,
  });
  app.net.send('loaded');
  if (app.mp.pendingGo) race.beginCountdown();
}

function onNetMessage(m) {
  if (app.race && app.race.mode === 'mp') app.race.handleNet(m);
  const mp = app.mp;
  switch (m.t) {
    case 'room':
      mp.room = m.room;
      if (app.screen === 'lobby' || (['gpfinal', 'mpresults'].includes(app.screen) && m.room.phase === 'lobby')) showLobby();
      else if (app.screen === 'garage' && mp.gp) showGarage('mp');
      break;
    case 'raceStart':
      startMPRace(m);
      break;
    case 'raceGo':
      if (app.race && app.race.mode === 'mp') app.race.beginCountdown();
      else mp.pendingGo = true;
      break;
    case 'raceEnd':
      app.race?.serverEnd();
      break;
    case 'raceResults': {
      // al historial, con las vueltas que tomó tu navegador
      const meRes = m.results.find((r) => r.id === mp.you);
      if (meRes && app.race?.player) meRes.lapTimes = (app.race.player.lapTimes || []).map((t) => Math.round(t * 100) / 100);
      const myUps = m.arcade ? mp.room?.players.find((p) => p.id === mp.you)?.upgrades : mp.gp?.upgrades;
      History.record({
        mode: 'multijugador', label: m.arcade ? 'Multijugador · arcade' : `${MP.name} · carrera ${m.raceIndex}`,
        trackId: m.trackId, laps: app.race?.laps || TRACKS_BY_ID[m.trackId]?.laps, night: app.race?.night, wet: app.race?.wet,
        results: m.results, meId: mp.you, upgrades: myUps,
      });
      mp.laps = Laps.record({ trackId: m.trackId, results: m.results, meId: mp.you, night: app.race?.night, wet: app.race?.wet, mode: 'multijugador' });
    }
      mp.results = m;
      mp.shopDone = [];
      mp.deadline = Date.now() + (m.shopSeconds || 0) * 1000;
      setTimeout(() => {
        endRaceCleanup();
        showResultsMP();
        startTimers();
      }, app.race ? 2200 : 0);
      break;
    case 'gp':
      mp.gp = m.state;
      if (m.error) { toast(m.error, 'bad'); audio.error(); }
      else if (m.action) audio.buy();
      if (app.screen === 'garage') showGarage('mp');
      break;
    case 'shopStatus':
      mp.shopDone = m.done;
      if (app.screen === 'garage') showGarage('mp');
      break;
    case 'hostChanged':
      if (mp.room) mp.room.hostId = m.hostId;
      if (m.hostId === mp.you) toast('Ahora sos el anfitrión de la sala');
      break;
    case 'notice':
      toast(m.msg);
      break;
    case 'error':
      toast(m.msg || 'Error', 'bad');
      break;
    case 'disconnected':
      if (['lobby', 'race', 'loading', 'mpresults', 'garage', 'gpfinal', 'mp'].includes(app.screen) && (mp.room || app.race?.mode === 'mp')) {
        endRaceCleanup();
        mp.room = null;
        mp.gp = null;
        clearTimers();
        toast('Se cortó la conexión con el servidor', 'bad');
        showTitle();
      }
      break;
  }
}

let timer = null;
function startTimers() {
  clearTimers();
  timer = setInterval(() => {
    const left = Math.max(0, Math.ceil(((app.mp.deadline || 0) - Date.now()) / 1000));
    ui.querySelectorAll('[data-timer="shop"]').forEach((el) => (el.textContent = left));
    ui.querySelectorAll('[data-ping]').forEach((el) => (el.textContent = app.net?.ping ?? '-'));
  }, 250);
}
function clearTimers() {
  clearInterval(timer);
  timer = null;
}

// ---------------- acciones ----------------

function rerenderPicker() {
  if (app.screen === 'newcareer') showNewCareer();
  else if (app.screen === 'mp') showMP();
}

const actions = {
  title: () => showTitle(),
  help: () => showHelp(),
  sound: () => { audio.setMuted(!audio.muted); showTitle(); },
  career: () => {
    if (!app.career) return showNewCareer();
    showHub();
    if (!onboarded()) showFossaroli(0);
  },
  'pick-car': (el) => {
    app.sel.carId = el.dataset.car;
    app.sel.color = CARS_BY_ID[el.dataset.car].color;
    rerenderPicker();
  },
  'pick-color': (el) => { app.sel.color = el.dataset.color; rerenderPicker(); },
  'career-create': () => {
    const name = requireName();
    if (!name) return;
    app.career = Career.create(name, app.sel.color);
    Driver.fresh();
    Career.save(app.career);
    showHub();
    if (!onboarded()) showFossaroli(0);
  },
  dealer: () => showDealer(),
  'car-buy': (el) => {
    const car = CARS_BY_ID[el.dataset.car];
    if (!confirm(`¿Comprar el ${car.name} por ${fmtMoney(car.price)}? Viene de fábrica, sin mejoras: las que compraste quedan en tu ${CARS_BY_ID[app.career.carId].name}.`)) return;
    const err = Career.buyCar(app.career, car.id);
    if (err) { toast(err, 'bad'); audio.error(); } else { audio.buy(); toast(`¡Ya tenés tu ${car.name} 0 km!`); }
    showDealer();
  },
  'car-use': (el) => {
    const err = Career.selectCar(app.career, el.dataset.car);
    if (err) toast(err, 'bad');
    showDealer();
  },
  'cup-pick': (el) => {
    if (!Career.cupUnlocked(app.career, el.dataset.cup)) return;
    app.career.cup = el.dataset.cup;
    Career.save(app.career);
    showHub();
  },
  'deal-yes': () => { const o = app.offer; if (o) startCareerRace(o.cupId, o.i, o.offer); },
  'deal-no': () => { const o = app.offer; if (o) startCareerRace(o.cupId, o.i, null); },
  'loan-open': () => { if (app.career?.loan) showCollect(false); },
  'loan-yes': () => {
    closeModal();
    if (!Career.takeLoan(app.career)) return;
    audio.buy();
    showGarage('sp');
    toast(`Agarraste ${fmtMoney(LOAN.cash)} de la barra. Arreglá el auto y salí a ganar.`);
  },
  'loan-no': () => {
    if (!confirm('Sin el préstamo se termina tu carrera: perdés los autos, la plata y las copas ganadas. ¿Te retirás?')) return;
    showGameOver('quit');
  },
  'loan-part': () => payBarra(false),
  'loan-all': () => payBarra(true),
  fossaroli: () => showFossaroli(0),
  history: () => showHistory('title'),
  laps: () => showLaps('title'),
  'laps-hub': () => showLaps('hub'),
  'laps-clear': () => {
    if (!confirm('¿Borrar todas las vueltas rápidas?')) return;
    Laps.clear();
    showLaps(app.histBack);
  },
  'history-hub': () => showHistory('hub'),
  'hist-back': () => (app.histBack === 'hub' && app.career ? showHub() : showTitle()),
  'hist-clear': () => {
    if (!confirm('¿Borrar todo el historial de carreras?')) return;
    History.clear();
    showHistory(app.histBack);
  },
  'hist-copy': () => {
    const text = History.toText();
    const fallback = () => {
      openModal(`<div class="modal-box"><h3>Historial</h3><p class="muted">Seleccioná todo y copialo con Ctrl+C:</p>
        <textarea id="hist-text" readonly style="width:100%;height:260px">${esc(text)}</textarea>
        <div class="actions"><button class="btn primary" data-action="modal-close">Listo</button></div></div>`);
      document.getElementById('hist-text')?.select();
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => toast('Historial copiado: pegalo donde quieras'), fallback);
    else fallback();
  },
  'modal-close': () => closeModal(),
  'fossa-next': () => (app.fossa >= FOSSA_STEPS.length - 1 ? endFossaroli() : showFossaroli(app.fossa + 1)),
  'fossa-prev': () => showFossaroli(Math.max(0, app.fossa - 1)),
  'fossa-skip': () => endFossaroli(),
  'career-reset': () => {
    if (!confirm('¿Borrar la carrera profesional y empezar de cero?')) return;
    Career.clear();
    app.career = null;
    showNewCareer();
  },
  race: (el) => prepCareerRace(el.dataset.cup, Number(el.dataset.i)),
  hub: () => showHub(),
  garage: () => showGarage('sp'),
  repair: (el) => {
    if (garageIsMP()) { app.net.send('repair', { amount: el.dataset.amount }); return; }
    const c = app.career;
    const err = applyRepair(c, CARS_BY_ID[c.carId], el.dataset.amount);
    if (err) { toast(err, 'bad'); audio.error(); } else { audio.buy(); Career.save(c); }
    showGarage('sp');
  },
  buy: (el) => {
    if (garageIsMP()) { app.net.send('buy', { key: el.dataset.key }); return; }
    const c = app.career;
    // con la deuda encima, gastarse la plata del arreglo es perder la carrera: se avisa antes
    const after = { ...c, upgrades: { ...c.upgrades } };
    if (c.loan && !applyUpgrade(after, CARS_BY_ID[c.carId], el.dataset.key, Career.tier(c)) && Career.broke(after)
      && !confirm('Si comprás esto no te alcanza para arreglar el auto, y todavía le debés a la barra: se termina tu carrera. ¿Lo comprás igual?')) return;
    const err = applyUpgrade(c, CARS_BY_ID[c.carId], el.dataset.key, Career.tier(c));
    if (err) { toast(err, 'bad'); audio.error(); } else { audio.buy(); Career.save(c); }
    showGarage('sp');
  },
  'results-continue': () => {
    const lr = app.lastRace;
    if (lr?.info.firstBoss) showCupWon(lr.cupId, lr.info);
    else showGarage('sp');
  },
  mp: () => openMP(),
  'mp-back': () => {
    if (app.net) app.net.close();
    app.net = null;
    history.replaceState(null, '', location.pathname);
    showTitle();
  },
  'mp-create': () => mpCreate(),
  'mp-join': () => mpJoin(document.getElementById('code')?.value),
  'mp-join-code': (el) => mpJoin(el.dataset.code),
  'mp-refresh': () => refreshRooms(),
  'copy-link': () => {
    const el = document.getElementById('share');
    navigator.clipboard?.writeText(el.value).then(() => toast('Link copiado'), () => { el.select(); toast('Copialo con Ctrl+C'); });
  },
  'lobby-color': () => app.net.send('setColor'),
  'lobby-ready': () => {
    const me = app.mp.room?.players.find((p) => p.id === app.mp.you);
    app.net.send('setReady', { ready: !me?.ready });
  },
  'lobby-start': async () => {
    try { await app.net.request('start'); } catch (e) { toast(e.message, 'bad'); }
  },
  'lobby-leave': () => leaveMP(),
  'go-garage': () => { if (app.mp.gp) showGarage('mp'); },
  'shop-done': () => {
    app.net.send('shopDone');
    if (!app.mp.shopDone.includes(app.mp.you)) app.mp.shopDone.push(app.mp.you);
    showGarage('mp');
  },
  'gp-final': () => showGPFinal(),
  'gp-lobby': () => app.net.send('backToLobby'),
  'gp-leave': () => { if (confirm(app.mp.results?.arcade ? '¿Salir de la sala?' : '¿Salir del Grand Prix?')) leaveMP(); },
  'pause-resume': () => hidePause(),
  'pause-quit': () => {
    const mp = app.race?.mode === 'mp', arcade = !!app.race?.o.arcade;
    // si abandonás una carrera de la profesional, el daño que te hicieron queda
    if (!mp && !arcade && app.career && app.race?.player) {
      app.career.hp = Math.max(1, Math.round(app.race.player.hp));
      Career.save(app.career);
    }
    if (!mp) saveRace(app.race?.rec, { mode: arcade ? 'arcade' : 'carrera', abandoned: true, level: Driver.load() });
    endRaceCleanup();
    if (mp) leaveMP();
    else if (arcade) showArcade();
    else showHub();
  },
  arcade: () => showArcade(),
  'arc-go': () => startArcadeRace(),
  'arc-track': (el) => { app.arcade.track = el.dataset.track; saveArcade(); showArcade(); },
  'arc-car': (el) => { app.arcade.carId = el.dataset.car; saveArcade(); showArcade(); },
  'arc-color': (el) => { app.arcade.color = el.dataset.color; saveArcade(); showArcade(); },
  'arc-up': (el) => { app.arcade.up = stepUpgrades(app.arcade.up, el); saveArcade(); showArcade(); },
  'lobby-up': (el) => {
    const me = app.mp.room?.players.find((p) => p.id === app.mp.you);
    app.net.send('setUpgrades', { upgrades: stepUpgrades(me?.upgrades || emptyUpgrades(), el) });
  },
};

// El taller del GP manda las compras al servidor; el de la carrera profesional las aplica acá.
function garageIsMP() {
  return app.screen === 'garage' && app.garageMode === 'mp';
}

function onAction(e) {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  audio.resume();
  audio.click();
  actions[el.dataset.action]?.(el);
}
ui.addEventListener('click', onAction);
modal.addEventListener('click', onAction);

ui.addEventListener('input', (e) => {
  if (e.target.id === 'pname') app.sel.name = e.target.value;
  if (e.target.id === 'code') { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); app.mp.code = e.target.value; }
});

ui.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.setting) {
    const v = el.value, k = el.dataset.setting;
    app.net.send('settings', { [k]: k === 'races' || k === 'laps' ? +v : k === 'bots' || k === 'boss' ? v === 'true' : v });
  }
  if (el.dataset.arc) {
    const k = el.dataset.arc;
    app.arcade[k] = k === 'laps' || k === 'rivals' ? +el.value : el.value;
    saveArcade();
    showArcade();
  }
  if (el.dataset.change === 'car') {
    app.sel.carId = el.value;
    app.net.send('setCar', { carId: el.value });
  }
});

ui.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'code') mpJoin(e.target.value);
  else if (e.target.id === 'pname' && app.screen === 'newcareer') actions['career-create']();
});

window.addEventListener('pointerdown', () => audio.resume(), { once: true });
// con la pestaña en segundo plano la carrera se frena: que no quede el motor sonando
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.engineMute(); });
window.addEventListener('resize', () => paintPreviews());

// ---------------- arranque ----------------

fps.start();

const params = new URLSearchParams(location.search);
if (params.has('debug')) window.rm = app; // para inspeccionar el estado desde la consola
if (params.get('sala')) {
  app.mp.code = params.get('sala').toUpperCase().slice(0, 4);
  openMP();
} else {
  showTitle();
}

// una copia de tu historial y tu nivel queda en la carpeta del juego, para ajustar la dificultad
setTimeout(() => saveProfile(app.career, Driver.load()), 1500);
