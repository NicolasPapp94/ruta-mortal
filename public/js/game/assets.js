// Imágenes del juego (efectos, ítems, decoración, suelos, lugares, personajes e íconos).
// Se cargan una vez al arrancar; si alguna no está, cada parte del juego sigue con su dibujo por código.
// Los autos van aparte, en sprites.js (se repintan según el color de cada piloto).

// grid: cuántos cuadros por lado tiene la hoja de animación.
const LIST = {
  'efectos/explosion_auto': { grid: 4 }, 'efectos/explosion_mina': { grid: 4 },
  'efectos/humo': { grid: 4 }, 'efectos/humo_negro': { grid: 4 }, 'efectos/fuego': { grid: 4 },
  'efectos/fogonazo': { grid: 2 }, 'efectos/chispas': { grid: 2 }, 'efectos/nitro': { grid: 2 },
  'efectos/polvo': { grid: 2 }, 'efectos/bala': {},
  'items/moneda': {}, 'items/reparacion': {}, 'items/balas': {}, 'items/nitro': {}, 'items/mina_item': {},
  'items/mina': {}, 'items/sierra': {},
  'suelos/asfalto': {}, 'suelos/pasto': {}, 'suelos/tierra_colorada': {}, 'suelos/adoquines': {},
  'suelos/baldosas': {}, 'suelos/hielo': {}, 'suelos/piedra': {}, 'suelos/agua': {},
  'deco/arbol_eucalipto': {}, 'deco/arbol_pino': {}, 'deco/palmera': {}, 'deco/jacaranda': {}, 'deco/ombu': {},
  'deco/arbusto': {}, 'deco/roca': {}, 'deco/cardon': {}, 'deco/neumaticos': {}, 'deco/cono': {},
  'deco/fardo': {}, 'deco/tacho': {}, 'deco/techo_chapa': {}, 'deco/techo_tejas': {}, 'deco/tribuna': {},
  'lugares/obelisco': {}, 'lugares/bombonera': {}, 'lugares/monumental': {}, 'lugares/monumento_bandera': {},
  'lugares/cabildo': {}, 'lugares/planetario': {}, 'lugares/siete_colores': {}, 'lugares/glaciar': {},
  'personajes/cronista': {}, 'personajes/barra': {}, 'personajes/mecanico': {},
  'personajes/jefe_nene': {}, 'personajes/jefe_tano': {}, 'personajes/jefe_doctor': {}, 'personajes/jefe_toro': {},
  'personajes/jefe_galan': {}, 'personajes/jefe_diablo': {},
  'iconos/ruedas': {}, 'iconos/carroceria': {}, 'iconos/armas': {}, 'iconos/pinchos': {}, 'iconos/minas': {},
  'iconos/motor': {}, 'iconos/copa': {},
};

const store = new Map();

function load(id) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const g = LIST[id].grid || 1;
      store.set(id, { img, grid: g, frames: g * g, cw: img.naturalWidth / g, ch: img.naturalHeight / g });
      resolve();
    };
    img.onerror = () => { console.warn(`Falta la imagen ${id}: se usa el dibujo por código`); resolve(); };
    img.src = `/img/${id}.png`;
  });
}

export const assetsReady = typeof Image === 'undefined'
  ? Promise.resolve()
  : Promise.all(Object.keys(LIST).map(load));

// La imagen (o null si no está).
export function img(id) {
  return store.get(id)?.img || null;
}

export function has(id) {
  return store.has(id);
}

// Dibuja un cuadro de una hoja de animación centrado en (x, y).
// t: avance de 0 a 1 (elige el cuadro); size: lado en unidades del mundo; rot: giro en radianes.
export function drawFrame(ctx, id, t, x, y, size, rot = 0, alpha = 1) {
  const a = store.get(id);
  if (!a) return false;
  const f = Math.min(a.frames - 1, Math.max(0, Math.floor(t * a.frames)));
  const sx = (f % a.grid) * a.cw, sy = Math.floor(f / a.grid) * a.ch;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(a.img, sx, sy, a.cw, a.ch, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}

// Dibuja una imagen suelta centrada, de ancho w (el alto sale de la proporción, o h si se pasa).
export function drawImg(ctx, id, x, y, w, h = null, rot = 0, alpha = 1) {
  const a = store.get(id);
  if (!a) return false;
  const H = h ?? (w * a.img.naturalHeight) / a.img.naturalWidth;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(a.img, -w / 2, -H / 2, w, H);
  ctx.restore();
  return true;
}

// Silueta negra de una imagen (para dibujar la sombra en el piso), guardada una vez.
const shadows = new Map();
export function shadowOf(id) {
  if (shadows.has(id)) return shadows.get(id);
  const a = store.get(id);
  if (!a) return null;
  const cv = document.createElement('canvas');
  cv.width = a.img.naturalWidth;
  cv.height = a.img.naturalHeight;
  const g = cv.getContext('2d');
  g.drawImage(a.img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#000';
  g.fillRect(0, 0, cv.width, cv.height);
  shadows.set(id, cv);
  return cv;
}

// Objeto de decoración con sombra: imagen de ancho w centrada en (x, y), sombra corrida (dx, dy).
export function drawProp(ctx, id, x, y, w, rot = 0, sh = 0.28, dx = 0.18, dy = 0.24) {
  const a = store.get(id);
  if (!a) return false;
  const H = (w * a.img.naturalHeight) / a.img.naturalWidth;
  const s = shadowOf(id);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (s && sh) {
    ctx.globalAlpha = sh;
    ctx.drawImage(s, -w / 2 + w * dx, -H / 2 + w * dy, w, H);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(a.img, -w / 2, -H / 2, w, H);
  ctx.restore();
  return true;
}

// Igual que drawProp pero estirada a w x h (techos de distintos tamaños).
export function drawPropBox(ctx, id, x, y, w, h, rot = 0, sh = 0.32, off = 9) {
  const a = store.get(id);
  if (!a) return false;
  const s = shadowOf(id);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (s && sh) {
    ctx.globalAlpha = sh;
    ctx.drawImage(s, -w / 2 + off, -h / 2 + off, w, h);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(a.img, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}

// Encaja la imagen dentro de w x h sin deformarla (monumentos). Si la imagen es vertical y el
// lugar horizontal (o al revés), la gira 90° para aprovechar el espacio.
export function drawPropFit(ctx, id, x, y, w, h, rot = 0) {
  const a = store.get(id);
  if (!a) return false;
  const iw = a.img.naturalWidth, ih = a.img.naturalHeight;
  const turn = (iw / ih - 1) * (w / h - 1) < -0.01;
  const [W, H] = turn ? [h, w] : [w, h];
  const k = Math.min(W / iw, H / ih);
  return drawPropBox(ctx, id, x, y, iw * k, ih * k, rot + (turn ? Math.PI / 2 : 0), 0.3, 14);
}

// Textura repetible: patrón con escala (tamaño del mosaico en unidades del mundo).
export function pattern(ctx, id, tile) {
  const a = store.get(id);
  if (!a) return null;
  const p = ctx.createPattern(a.img, 'repeat');
  const k = tile / a.img.naturalWidth;
  p.setTransform(new DOMMatrix().scale(k, k));
  return p;
}
