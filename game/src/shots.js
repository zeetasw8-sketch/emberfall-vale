// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot — gather what is needed, build a
// campfire before dark, fight the wolves, and raise the signal pyre — so the frame is what a
// real game looks like and the same seed always gives the same frame.
import { CIRCLE, PYRE_DAY, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const NIGHT_SECONDS = 58;
const END_LIMIT_SECONDS = 900;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestWolf(state, range) {
  let best = null;
  let bestD = range;
  for (const wolf of state.wolves) {
    const d = dist(state.player.x, state.player.y, wolf.x, wolf.y);
    if (d < bestD) { bestD = d; best = wolf; }
  }
  return best;
}

function nearestNodeOf(state, kinds) {
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (node.amount <= 0 || !kinds.includes(node.kind)) continue;
    const d = dist(state.player.x, state.player.y, node.x, node.y);
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

function hasFire(state) {
  return state.structures.some((s) => s.kind === 'campfire');
}

function nearFire(state, range) {
  return state.structures.some((s) => (s.kind === 'campfire' || s.kind === 'pyre') && dist(state.player.x, state.player.y, s.x, s.y) < range);
}

/**
 * The autopilot's control for one step: move toward the current goal, gather when close,
 * swing at wolves, eat when hungry, cook by the fire, build when the purse allows.
 */
export function autopilot(state) {
  const p = state.player;
  const inv = state.inv;
  const ctrl = { mx: 0, my: 0, gather: false, swing: false, craft: null, eat: false, cook: false };
  const night = state.time >= 0.65 && state.time < 0.95;
  const wolf = nearestWolf(state, 170);

  // A wolf on top of the forager: swing, and step back from its teeth.
  if (wolf !== null && dist(p.x, p.y, wolf.x, wolf.y) < 90) {
    ctrl.swing = true;
    p.facing = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    if (dist(p.x, p.y, wolf.x, wolf.y) < 46) {
      ctrl.mx = (p.x - wolf.x) / 46;
      ctrl.my = (p.y - wolf.y) / 46;
      return ctrl;
    }
  }
  // At night, hold the firelight: wolves will not step into it.
  if (night && hasFire(state) && !nearFire(state, 120)) {
    const fire = state.structures.find((s) => s.kind === 'campfire');
    return steer(state, ctrl, fire.x, fire.y, 60);
  }
  // Hungry and holding food: eat.
  if (p.hunger < 45 && (inv.meal > 0 || inv.berry > 0 || inv.meat > 0)) {
    ctrl.eat = true;
    return ctrl;
  }
  // Meat in the pack and a fire to cook on: cook.
  if (inv.meat > 0 && nearFire(state, 170)) {
    ctrl.cook = true;
    return ctrl;
  }
  // The pyre is the goal from day 3: gather for it, then walk to the circle.
  if (state.day >= PYRE_DAY) {
    if (inv.wood >= 10 && inv.stone >= 5) {
      if (dist(p.x, p.y, CIRCLE.x, CIRCLE.y) <= CIRCLE.radius) {
        ctrl.craft = 'pyre';
        return ctrl;
      }
      return steer(state, ctrl, CIRCLE.x, CIRCLE.y, 40);
    }
  }
  // No campfire yet and the purse allows: build one where the forager stands.
  if (!hasFire(state) && inv.wood >= 5 && inv.stone >= 3) {
    ctrl.craft = 'campfire';
    return ctrl;
  }
  // A shelter once the fire is lit and the purse allows.
  if (hasFire(state) && !state.structures.some((s) => s.kind === 'shelter') && inv.wood >= 8 && inv.fiber >= 4) {
    ctrl.craft = 'shelter';
    return ctrl;
  }
  // Gather what is scarcest for the next build.
  let kinds = ['tree', 'rock', 'bush', 'grass'];
  if (inv.wood < 12) kinds = ['tree'];
  else if (inv.stone < 8) kinds = ['rock'];
  else if (inv.berry < 4) kinds = ['bush'];
  else if (inv.fiber < 6) kinds = ['grass'];
  const node = nearestNodeOf(state, kinds);
  if (node === null) return ctrl;
  const d = dist(p.x, p.y, node.x, node.y);
  if (d < 70) {
    ctrl.gather = true;
    p.facing = Math.atan2(node.y - p.y, node.x - p.x);
    return ctrl;
  }
  return steer(state, ctrl, node.x, node.y, 60);
}

function steer(state, ctrl, tx, ty, arrive) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d <= arrive) return ctrl;
  ctrl.mx = dx / d;
  ctrl.my = dy / d;
  return ctrl;
}

function runFor(world, seconds, pilot) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const events = world.step(STEP, pilot ? autopilot(world.state) : { mx: 0, my: 0, gather: false, swing: false, craft: null, eat: false, cook: false }, false);
    if (events & EVENT_OVER || events & EVENT_WIN) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. start: the title over a fresh dawn. play: a working forager at dusk, fire lit.
 * night: wolves circling the campfire. end: the pyre lit and the rescue coming — or the
 * game-over screen if the vale won instead.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'night') {
    runFor(world, NIGHT_SECONDS, true);
    // The night's wolves may all be dead or off-screen by now: stage two of them in view,
    // closing in on the firelight, so the frame shows the threat.
    const p = world.state.player;
    const seen = world.state.wolves.filter((w) => Math.abs(w.x - p.x) < 640 && Math.abs(w.y - p.y) < 360).length;
    if (seen < 2) world.placeWolves(2 - seen, 260, 420);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    const events = runFor(world, END_LIMIT_SECONDS, true);
    if (events & EVENT_WIN || world.state.won) return { screen: SCREEN_WIN, best: world.state.score };
    if (world.state.over) return { screen: SCREEN_OVER, best: world.state.score };
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, { mx: 0, my: 0, gather: false, swing: false, craft: null, eat: false, cook: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
