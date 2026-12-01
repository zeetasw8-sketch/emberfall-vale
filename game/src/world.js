// Emberfall Vale's rules and state, with no drawing and no browser in it: the forager, the
// vale's trees, rocks, berry bushes and grass, the campfire, shelter, traps and signal pyre
// they build, the wolves that hunt at night, and the day-night rhythm that ties it together.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (sound, announcements) without the world knowing about screens or sound.
import {
  CAMPFIRE, CIRCLE, CRAFT, DAY_LENGTH, FOOD, PLAYER, PYRE_DAY, RESOURCE, SHELTER, STEP,
  TRAP, WOLF, WORLD, wolvesTonight,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_CRAFT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_WIN = 16;
export const EVENT_OVER = 32;
export const EVENT_DAY = 64;
export const EVENT_EAT = 128;
export const EVENT_COOK = 256;

const KIND_TREE = 'tree';
const KIND_ROCK = 'rock';
const KIND_BUSH = 'bush';
const KIND_GRASS = 'grass';

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const state = {
    player: {
      x: 0, y: 0, facing: 0, health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
      invulnerable: 0, axeCooldown: 0, axeSwing: 0, gatherProgress: 0, gatherTarget: null,
    },
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, meal: 0 },
    day: 1,
    /** 0..1 within the day: 0 dawn, 0.55 dusk, 0.65 night, 0.95 dawn again. */
    time: 0.08,
    elapsed: 0,
    nodes: [],
    structures: [],
    wolves: [],
    particles: [],
    floaters: [],
    decor: [],
    score: 0,
    gathered: 0,
    crafted: 0,
    wolvesDown: 0,
    won: false,
    over: false,
    winReason: '',
    nightSpawned: false,
    toast: null,
    toastTtl: 0,
  };

  function scatter(count, minGap, place) {
    let tries = 0;
    let placed = 0;
    while (placed < count && tries < count * 30) {
      tries += 1;
      const x = 80 + random() * (WORLD.width - 160);
      const y = 80 + random() * (WORLD.height - 160);
      if (dist(x, y, WORLD.width / 2, WORLD.height / 2) < 180) continue;
      if (dist(x, y, CIRCLE.x, CIRCLE.y) < CIRCLE.radius + 80) continue;
      let ok = true;
      for (const node of state.nodes) {
        if (dist(x, y, node.x, node.y) < minGap) { ok = false; break; }
      }
      if (!ok) continue;
      place(x, y);
      placed += 1;
    }
  }

  function reset() {
    const p = state.player;
    p.x = WORLD.width / 2;
    p.y = WORLD.height / 2 + 220;
    p.facing = -Math.PI / 2;
    p.health = PLAYER.maxHealth;
    p.hunger = PLAYER.maxHunger;
    p.invulnerable = 0;
    p.axeCooldown = 0;
    p.axeSwing = 0;
    p.gatherProgress = 0;
    p.gatherTarget = null;
    state.inv = { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, meal: 0 };
    state.day = 1;
    state.time = 0.08;
    state.elapsed = 0;
    state.nodes = [];
    state.structures = [];
    state.wolves = [];
    state.particles = [];
    state.floaters = [];
    state.decor = [];
    state.score = 0;
    state.gathered = 0;
    state.crafted = 0;
    state.wolvesDown = 0;
    state.won = false;
    state.over = false;
    state.winReason = '';
    state.nightSpawned = false;
    state.toast = null;
    state.toastTtl = 0;
    scatter(58, 90, (x, y) => state.nodes.push({ kind: KIND_TREE, x, y, amount: RESOURCE.treeWood, max: RESOURCE.treeWood }));
    scatter(34, 90, (x, y) => state.nodes.push({ kind: KIND_ROCK, x, y, amount: RESOURCE.rockStone, max: RESOURCE.rockStone }));
    scatter(38, 90, (x, y) => state.nodes.push({ kind: KIND_BUSH, x, y, amount: RESOURCE.bushBerries, max: RESOURCE.bushBerries }));
    scatter(30, 80, (x, y) => state.nodes.push({ kind: KIND_GRASS, x, y, amount: RESOURCE.grassFiber, max: RESOURCE.grassFiber }));
    for (let i = 0; i < 260; i += 1) {
      state.decor.push({
        x: random() * WORLD.width, y: random() * WORLD.height,
        r: 2 + random() * 5, shade: random(),
      });
    }
  }

  /** 1 in full daylight, 0.25 at the depth of night. */
  function lightLevel() {
    const t = state.time;
    if (t < 0.5) return 1;
    if (t < 0.65) return 1 - ((t - 0.5) / 0.15) * 0.75;
    if (t < 0.9) return 0.25;
    return 0.25 + ((t - 0.9) / 0.1) * 0.75;
  }

  function isNight() {
    return state.time >= 0.65 && state.time < 0.95;
  }

  function toast(text) {
    state.toast = text;
    state.toastTtl = 2.6;
  }

  function addFloater(x, y, text, color) {
    if (state.floaters.length > 24) state.floaters.shift();
    state.floaters.push({ x, y, text, color: color || '#f2efe4', life: 1.1 });
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      if (state.particles.length > 160) return;
      const a = random() * Math.PI * 2;
      const s = 30 + random() * 90;
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + random() * 0.4, color, size: 2 + random() * 3 });
    }
  }

  function nearestNode(x, y, range) {
    let best = null;
    let bestD = range;
    for (const node of state.nodes) {
      if (node.amount <= 0) continue;
      const d = dist(x, y, node.x, node.y);
      if (d < bestD) { bestD = d; best = node; }
    }
    return best;
  }

  function nearestFire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const s of state.structures) {
      if (s.kind !== 'campfire' && s.kind !== 'pyre') continue;
      const d = dist(x, y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best === null ? null : { s: best, d: bestD };
  }

  function canAfford(cost) {
    return Object.entries(cost).every(([k, v]) => (state.inv[k] || 0) >= v);
  }

  function pay(cost) {
    for (const [k, v] of Object.entries(cost)) state.inv[k] -= v;
  }

  function tryCraft(kind) {
    const p = state.player;
    if (kind === 'pyre') {
      if (state.day < PYRE_DAY) { toast(`The pyre needs ${PYRE_DAY} dawns first — day ${state.day}.`); return 0; }
      if (dist(p.x, p.y, CIRCLE.x, CIRCLE.y) > CIRCLE.radius) { toast('The pyre must rise in the stone circle, north.'); return 0; }
    }
    const recipe = CRAFT[kind];
    const cost = { wood: recipe.wood || 0, stone: recipe.stone || 0, fiber: recipe.fiber || 0 };
    for (const k of Object.keys(cost)) if (cost[k] === 0) delete cost[k];
    if (!canAfford(cost)) {
      const need = Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      toast(`Need ${need} for a ${recipe.label.toLowerCase()}.`);
      return 0;
    }
    for (const s of state.structures) {
      if (dist(p.x, p.y, s.x, s.y) < 60) { toast('Too close to another build.'); return 0; }
    }
    pay(cost);
    const built = { kind, x: p.x, y: p.y, hp: kind === 'trap' ? TRAP.hits : 0, lit: kind === 'campfire' || kind === 'pyre' };
    state.structures.push(built);
    state.crafted += 1;
    state.score += 50;
    burst(p.x, p.y, '#ffe08a', 14);
    if (kind === 'pyre') {
      state.won = true;
      state.winReason = 'The pyre catches. Rescue is coming.';
      addFloater(p.x, p.y - 30, 'RESCUE!', '#ffe08a');
      return EVENT_CRAFT | EVENT_WIN;
    }
    toast(`${recipe.label} built.`);
    addFloater(p.x, p.y - 30, recipe.label, '#ffe08a');
    return EVENT_CRAFT;
  }

  function tryEat() {
    const p = state.player;
    if (state.inv.meal > 0) {
      state.inv.meal -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.mealHunger);
      addFloater(p.x, p.y - 30, `+${FOOD.mealHunger} hunger`, '#ffb347');
      return EVENT_EAT;
    }
    if (state.inv.berry > 0) {
      state.inv.berry -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
      addFloater(p.x, p.y - 30, `+${FOOD.berryHunger} hunger`, '#ff8fa3');
      return EVENT_EAT;
    }
    if (state.inv.meat > 0) {
      state.inv.meat -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.meatHunger);
      addFloater(p.x, p.y - 30, `+${FOOD.meatHunger} hunger`, '#d8a0a0');
      return EVENT_EAT;
    }
    toast('Nothing to eat — gather berries first.');
    return 0;
  }

  function tryCook() {
    const p = state.player;
    const fire = nearestFire(p.x, p.y);
    if (fire === null || fire.d > CAMPFIRE.warmRadius + 40) {
      toast('Cooking needs a lit campfire nearby.');
      return 0;
    }
    if (state.inv.meat > 0) {
      state.inv.meat -= 1;
      state.inv.meal += 1;
      addFloater(p.x, p.y - 30, 'Cooked a meal', '#ffb347');
      return EVENT_COOK;
    }
    if (state.inv.berry >= 2) {
      state.inv.berry -= 2;
      state.inv.meal += 1;
      addFloater(p.x, p.y - 30, 'Cooked a meal', '#ffb347');
      return EVENT_COOK;
    }
    toast('Nothing to cook — bring meat or 2 berries.');
    return 0;
  }

  function spawnWolves() {
    const n = wolvesTonight(state.day);
    for (let i = 0; i < n; i += 1) {
      const angle = random() * Math.PI * 2;
      const edge = 60 + random() * 120;
      let x = state.player.x + Math.cos(angle) * (900 + random() * 300);
      let y = state.player.y + Math.sin(angle) * (900 + random() * 300);
      x = Math.max(edge, Math.min(WORLD.width - edge, x));
      y = Math.max(edge, Math.min(WORLD.height - edge, y));
      state.wolves.push({ x, y, hp: WOLF.hp, biteCd: 0, angle: 0, fade: 0 });
    }
    toast(`Night ${state.day} — something hunts in the dark.`);
  }

  /**
   * Stage `count` wolves at a set distance from the forager, for a screenshot scene: the
   * threat on screen, at the moment the scene is taken.
   */
  function placeWolves(count, minDist, maxDist) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const d = minDist + random() * (maxDist - minDist);
      const x = Math.max(30, Math.min(WORLD.width - 30, state.player.x + Math.cos(angle) * d));
      const y = Math.max(30, Math.min(WORLD.height - 30, state.player.y + Math.sin(angle) * d));
      state.wolves.push({ x, y, hp: WOLF.hp, biteCd: 0, angle: 0, fade: 0 });
    }
  }

  function stepWolves(dt, harmless) {
    const p = state.player;
    for (const wolf of state.wolves) {
      if (wolf.fade > 0) continue;
      const d = dist(wolf.x, wolf.y, p.x, p.y);
      const speed = (isNight() ? WOLF.speedNight : WOLF.speed) * (harmless ? 0.6 : 1);
      // Wolves will not step into a campfire's glow.
      let tx = p.x;
      let ty = p.y;
      const fire = nearestFire(wolf.x, wolf.y);
      if (fire !== null && fire.d < WOLF.fireFear) {
        const away = Math.atan2(wolf.y - fire.s.x, wolf.x - fire.s.x);
        tx = wolf.x + Math.cos(away) * 200;
        ty = wolf.y + Math.sin(away) * 200;
      }
      const a = Math.atan2(ty - wolf.y, tx - wolf.x);
      wolf.angle = a;
      if (d > WOLF.biteRange) {
        wolf.x += Math.cos(a) * speed * dt;
        wolf.y += Math.sin(a) * speed * dt;
      }
      wolf.x = Math.max(20, Math.min(WORLD.width - 20, wolf.x));
      wolf.y = Math.max(20, Math.min(WORLD.height - 20, wolf.y));
      if (wolf.biteCd > 0) wolf.biteCd -= dt;
      // Traps bite back.
      for (const s of state.structures) {
        if (s.kind !== 'trap' || s.hp <= 0) continue;
        if (dist(wolf.x, wolf.y, s.x, s.y) < TRAP.radius + WOLF.radius) {
          wolf.hp -= TRAP.damage;
          s.hp -= 1;
          burst(wolf.x, wolf.y, '#d8d3c8', 10);
          if (wolf.hp <= 0) break;
        }
      }
    }
    // Bites and deaths.
    let events = 0;
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const wolf = state.wolves[i];
      if (wolf.hp <= 0) {
        burst(wolf.x, wolf.y, '#8a8f9a', 16);
        state.inv.meat += WOLF.meatDrop;
        state.wolvesDown += 1;
        state.score += 100;
        addFloater(wolf.x, wolf.y - 20, `+${WOLF.meatDrop} meat`, '#d8a0a0');
        state.wolves.splice(i, 1);
        events |= EVENT_WOLF_DOWN;
        continue;
      }
      const d = dist(wolf.x, wolf.y, p.x, p.y);
      if (d < WOLF.biteRange + PLAYER.radius && wolf.biteCd <= 0 && !harmless) {
        if (p.invulnerable <= 0) {
          p.health -= WOLF.biteDamage;
          p.invulnerable = PLAYER.invulnerable;
          wolf.biteCd = WOLF.biteCooldown;
          burst(p.x, p.y, '#ff6b5e', 12);
          events |= EVENT_HIT;
        }
      }
    }
    return events;
  }

  /**
   * One fixed step. `ctrl` is {mx, my, gather, swing, craft, eat, cook} — movement in [-1,1],
   * gather held, and one-shot edges. With `harmless` set (the title screen's backdrop) nothing
   * hurts the player and nothing scores.
   */
  function step(dt, ctrl, harmless) {
    let events = 0;
    if (state.over || state.won) return 0;
    state.elapsed += dt;
    const prevTime = state.time;
    state.time += dt / DAY_LENGTH;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      state.score += 1000;
      events |= EVENT_DAY;
      toast(`Day ${state.day} dawns. You survived the night.`);
      for (const node of state.nodes) {
        if (node.kind === KIND_BUSH) node.amount = node.max;
      }
      state.nightSpawned = false;
    }
    // Night falls: the hunt begins.
    if (!state.nightSpawned && prevTime < 0.65 && state.time >= 0.65) {
      state.nightSpawned = true;
      spawnWolves();
    }
    // Dawn: the wolves melt back into the trees.
    if (prevTime < 0.95 && state.time >= 0.95) {
      for (const wolf of state.wolves) wolf.fade = 1;
      state.wolves = [];
    }

    const p = state.player;
    const len = Math.hypot(ctrl.mx, ctrl.my);
    if (len > 0.01) {
      p.x = Math.max(24, Math.min(WORLD.width - 24, p.x + (ctrl.mx / len) * PLAYER.speed * dt));
      p.y = Math.max(24, Math.min(WORLD.height - 24, p.y + (ctrl.my / len) * PLAYER.speed * dt));
      p.facing = Math.atan2(ctrl.my, ctrl.mx);
    }
    if (p.invulnerable > 0) p.invulnerable = Math.max(0, p.invulnerable - dt);
    if (p.axeCooldown > 0) p.axeCooldown = Math.max(0, p.axeCooldown - dt);
    if (p.axeSwing > 0) p.axeSwing = Math.max(0, p.axeSwing - dt);

    // Hunger and warmth.
    const drain = isNight() ? PLAYER.hungerDrainNight : PLAYER.hungerDrain;
    p.hunger = Math.max(0, p.hunger - drain * dt);
    if (p.hunger <= 0) p.health -= PLAYER.starveDamage * dt;
    const fire = nearestFire(p.x, p.y);
    let warm = false;
    if (fire !== null && fire.d < CAMPFIRE.warmRadius) warm = true;
    for (const s of state.structures) {
      if (s.kind === 'shelter' && dist(p.x, p.y, s.x, s.y) < SHELTER.radius) warm = true;
    }
    if (warm && p.health < PLAYER.maxHealth && p.health > 0) {
      p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.warmRegen * dt);
    }

    // Gathering: hold E beside a tree, rock, bush or grass tuft.
    const target = nearestNode(p.x, p.y, PLAYER.gatherRange);
    if (ctrl.gather && target !== null && !harmless) {
      if (p.gatherTarget !== target) {
        p.gatherTarget = target;
        p.gatherProgress = 0;
      }
      p.gatherProgress += dt;
      if (p.gatherProgress >= PLAYER.gatherTime) {
        p.gatherProgress = 0;
        target.amount -= 1;
        const yields = { tree: 'wood', rock: 'stone', bush: 'berry', grass: 'fiber' };
        const kind = yields[target.kind];
        state.inv[kind] += 1;
        state.gathered += 1;
        state.score += 10;
        const label = { wood: 'Wood', stone: 'Stone', berry: 'Berry', fiber: 'Fiber' }[kind];
        addFloater(target.x, target.y - 24, `+1 ${label}`, '#ffe08a');
        burst(target.x, target.y, '#c9b458', 6);
        events |= EVENT_GATHER;
      }
    } else {
      p.gatherTarget = null;
      p.gatherProgress = 0;
    }

    // Axe swing: hurts wolves in front of the player.
    if (ctrl.swing && p.axeCooldown <= 0) {
      p.axeCooldown = PLAYER.axeCooldown;
      p.axeSwing = 0.22;
      let hitAny = false;
      for (const wolf of state.wolves) {
        const d = dist(p.x, p.y, wolf.x, wolf.y);
        if (d > PLAYER.axeRange + WOLF.radius) continue;
        const a = Math.atan2(wolf.y - p.y, wolf.x - p.x);
        let diff = Math.abs(a - p.facing);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff > 1.2) continue;
        wolf.hp -= PLAYER.axeDamage;
        wolf.x += Math.cos(a) * 26;
        wolf.y += Math.sin(a) * 26;
        burst(wolf.x, wolf.y, '#ff6b5e', 8);
        hitAny = true;
      }
      if (!hitAny) burst(p.x + Math.cos(p.facing) * 40, p.y + Math.sin(p.facing) * 40, '#d8d3c8', 3);
    }

    if (ctrl.craft) events |= tryCraft(ctrl.craft);
    if (ctrl.eat) events |= tryEat();
    if (ctrl.cook) events |= tryCook();

    events |= stepWolves(dt, harmless);

    // Particles and floaters age out.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 22 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
    if (state.toastTtl > 0) {
      state.toastTtl -= dt;
      if (state.toastTtl <= 0) state.toast = null;
    }

    if (p.health <= 0 && !harmless) {
      p.health = 0;
      state.over = true;
      state.winReason = `The vale claims another forager on day ${state.day}.`;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, lightLevel, isNight, placeWolves };
}
