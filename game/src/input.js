// Keyboard and pointer input for Emberfall Vale. Held keys steer in two dimensions; one-shot
// presses (gather is held, axe/craft/eat/cook are edges) are queued as flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const GATHER = new Set(['KeyE']);
const AXE = new Set(['Space']);
const EAT = new Set(['KeyF']);
const COOK = new Set(['KeyC']);
const MUTE = new Set(['KeyM']);
const CRAFT_KEYS = { Digit1: 'campfire', Digit2: 'shelter', Digit3: 'trap', Digit4: 'pyre' };

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let gather = false;
  let actions = 0;
  let swing = false;
  let eat = false;
  let cook = false;
  let mute = false;
  let craft = null;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (GATHER.has(event.code)) gather = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (AXE.has(event.code)) {
      if (!event.repeat) swing = true;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) eat = true;
    } else if (COOK.has(event.code)) {
      if (!event.repeat) cook = true;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) mute = true;
    } else if (CRAFT_KEYS[event.code] && !event.repeat) {
      craft = CRAFT_KEYS[event.code];
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (GATHER.has(event.code)) gather = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = down = left = right = gather = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Steering as {x, y}, each in [-1, 1], normalised. */
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    gatherHeld() {
      return gather;
    },
    /** One-shot presses since the last call. */
    takeSwing() {
      const taken = swing;
      swing = false;
      return taken;
    },
    takeEat() {
      const taken = eat;
      eat = false;
      return taken;
    },
    takeCook() {
      const taken = cook;
      cook = false;
      return taken;
    },
    takeMute() {
      const taken = mute;
      mute = false;
      return taken;
    },
    takeCraft() {
      const taken = craft;
      craft = null;
      return taken;
    },
    /** The last pointer click in canvas CSS pixels, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** Confirm/pause flags since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
