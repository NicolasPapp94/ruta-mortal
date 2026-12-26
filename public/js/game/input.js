// Teclado + joystick (Gamepad API).
// Flechas / WASD: manejar · Espacio: disparar · Shift: turbo · X o M: mina.

const down = new Set();
let minePressed = false;
let padMineWas = false;

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyX', 'KeyM',
]);

export const input = {
  active: false,

  read() {
    const k = (c) => down.has(c);
    let throttle = k('ArrowUp') || k('KeyW') ? 1 : 0;
    let brake = k('ArrowDown') || k('KeyS') ? 1 : 0;
    let steer = (k('ArrowRight') || k('KeyD') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') ? 1 : 0);
    let fire = k('Space');
    let turbo = k('ShiftLeft') || k('ShiftRight');
    let mine = minePressed;
    minePressed = false;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && Array.from(pads).find((p) => p && p.connected);
    if (pad) {
      const b = (i) => pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.3);
      const ax = pad.axes[0] || 0;
      if (Math.abs(ax) > 0.18) steer = Math.max(-1, Math.min(1, ax * 1.15));
      if (b(14)) steer = -1;
      if (b(15)) steer = 1;
      if (b(7) || b(12)) throttle = Math.max(throttle, pad.buttons[7]?.value || 1);
      if (b(6) || b(13)) brake = 1;
      if (b(0)) fire = true;
      if (b(2) || b(5)) turbo = true;
      const pm = b(1) || b(4);
      if (pm && !padMineWas) mine = true;
      padMineWas = pm;
    }
    return { throttle, brake, steer, fire, turbo, mine };
  },

  isDown(code) {
    return down.has(code);
  },
};

window.addEventListener('keydown', (e) => {
  if (input.active && GAME_KEYS.has(e.code)) e.preventDefault();
  if (!e.repeat && (e.code === 'KeyX' || e.code === 'KeyM')) minePressed = true;
  down.add(e.code);
});
window.addEventListener('keyup', (e) => down.delete(e.code));
window.addEventListener('blur', () => down.clear());
