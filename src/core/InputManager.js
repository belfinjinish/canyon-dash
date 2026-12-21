/**
 * Keyboard and touch-swipe controls, mapped to game actions.
 */
const SWIPE_THRESHOLD = 28; // pixels
const PREVENT_SCROLL = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ']);

const KEY_ACTIONS = Object.freeze({
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
  arrowup: 'jump',
  w: 'jump',
  ' ': 'jump',
  arrowdown: 'down',
  s: 'down',
  p: 'pause',
  escape: 'pause',
  m: 'music',
  r: 'revive',
});

/**
 * @param {HTMLElement} surface element that receives swipes
 * @param {{left: Function, right: Function, jump: Function, down: Function,
 *          pause: Function, music: Function, revive: Function, start: Function,
 *          canStart: () => boolean}} actions
 */
export function bindInput(surface, actions) {
  window.addEventListener('keydown', (e) => {
    // Let focused buttons handle their own Space / Enter.
    if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;

    const key = e.key.toLowerCase();
    if (PREVENT_SCROLL.has(key)) e.preventDefault();

    if ((key === ' ' || key === 'enter') && actions.canStart()) {
      actions.start();
      return;
    }
    const action = KEY_ACTIONS[key];
    if (action) actions[action]();
  });

  // Swipes fire as soon as the finger passes the threshold,
  // which feels snappier than waiting for the finger to lift.
  let startX = 0;
  let startY = 0;
  let tracking = false;

  surface.addEventListener('pointerdown', (e) => {
    startX = e.clientX;
    startY = e.clientY;
    tracking = true;
  });
  surface.addEventListener('pointermove', (e) => {
    if (!tracking) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return;
    tracking = false;
    if (Math.abs(dx) > Math.abs(dy)) actions[dx > 0 ? 'right' : 'left']();
    else actions[dy < 0 ? 'jump' : 'down']();
  });
  window.addEventListener('pointerup', () => {
    tracking = false;
  });
}
