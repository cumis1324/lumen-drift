// Lumen Drift — input: keyboard thrust, mouse navigation, and actions.
// One file, one job: turn keys and clicks into the small input object the
// world steps on, and hand the game its one-shot actions (confirm, pause).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  scan: ['KeyE'],
  brake: ['Space'],
};

/** Read keys and mouse from `canvas`; `toWorld` converts a click to map space. */
export function createInput(canvas, toWorld) {
  const held = new Set();
  let actions = 0;
  let click = null;
  let mouseDown = false;

  function code(event) {
    return event.code;
  }
  function onKeyDown(event) {
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(code(event));
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
  }
  function onKeyUp(event) {
    held.delete(code(event));
  }
  function onMouseDown(event) {
    mouseDown = true;
    click = { x: event.clientX, y: event.clientY };
  }
  function onMouseUp() {
    mouseDown = false;
  }
  function onBlur() {
    held.clear();
    mouseDown = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  return {
    /** The held directions and actions for this frame; actions clear on read. */
    direction() {
      const has = (names) => names.some((name) => held.has(name));
      return {
        up: has(KEYS.up),
        down: has(KEYS.down),
        left: has(KEYS.left),
        right: has(KEYS.right),
        scan: has(KEYS.scan) || mouseDown,
        brake: has(KEYS.brake),
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click, converted to world coordinates, once; then gone. */
    takeClick() {
      if (!click) return null;
      const taken = click;
      click = null;
      return toWorld ? toWorld(taken.x, taken.y) : taken;
    },
  };
}
