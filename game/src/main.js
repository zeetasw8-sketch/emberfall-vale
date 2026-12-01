// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, rescued and game over. A click swings the
// axe toward the pointer — and gathers, when a tree, rock, bush or tuft stands that way.
//
// ?seed=N fixes the vale's layout. ?shot=start|play|night|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_COOK, EVENT_CRAFT, EVENT_DAY, EVENT_EAT, EVENT_GATHER, EVENT_HIT,
  EVENT_OVER, EVENT_WIN, EVENT_WOLF_DOWN,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import {
  createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// --- Sound: a few WebAudio blips, no files. Silent until the first gesture. ---
let audio = null;
let muted = false;
function beep(freq, dur, type, vol) {
  if (muted || audio === null) return;
  try {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}
function ensureAudio() {
  if (audio !== null) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audio = new AC();
  } catch {
    audio = null;
  }
}
function soundFor(events) {
  if (events & EVENT_GATHER) beep(520, 0.07, 'triangle', 0.06);
  if (events & EVENT_CRAFT) { beep(330, 0.1, 'triangle', 0.07); setTimeout(() => beep(495, 0.12, 'triangle', 0.07), 90); }
  if (events & EVENT_HIT) beep(140, 0.18, 'sawtooth', 0.1);
  if (events & EVENT_WOLF_DOWN) { beep(220, 0.1, 'square', 0.06); setTimeout(() => beep(330, 0.14, 'square', 0.06), 100); }
  if (events & EVENT_DAY) { beep(392, 0.2, 'sine', 0.07); setTimeout(() => beep(523, 0.25, 'sine', 0.07), 160); }
  if (events & EVENT_EAT) beep(660, 0.08, 'sine', 0.06);
  if (events & EVENT_COOK) beep(440, 0.12, 'triangle', 0.06);
  if (events & EVENT_WIN) { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'sine', 0.08), i * 140)); }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    ensureAudio();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Day 1 — gather wood and stone before dark.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won ? `Rescued! Score ${world.state.score}.` : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (input.takeMute()) {
      muted = !muted;
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, gather: false, swing: false, craft: null, eat: false, cook: false }, true);
      return;
    }
    const move = input.move();
    const ctrl = {
      mx: move.x, my: move.y,
      gather: input.gatherHeld(),
      swing: input.takeSwing(),
      craft: input.takeCraft(),
      eat: input.takeEat(),
      cook: input.takeCook(),
    };
    // A click swings the axe toward the pointer; standing by a node, it gathers instead.
    const click = input.takeClick();
    if (click !== null) {
      ensureAudio();
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / 1280, rect.height / 720);
      const ox = (rect.width - 1280 * scale) / 2;
      const oy = (rect.height - 720 * scale) / 2;
      const vx = (click.x - ox) / scale;
      const vy = (click.y - oy) / scale;
      const p = world.state.player;
      world.state.player.facing = Math.atan2(vy - 360, vx - 640);
      ctrl.swing = true;
      ctrl.gather = true;
      void p;
    }
    const events = world.step(STEP, ctrl, false);
    soundFor(events);
    if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_HIT) announce(`A wolf bites! Health ${Math.round(world.state.player.health)}.`);
    else if (events & EVENT_DAY) announce(`Day ${world.state.day} dawns.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.state.elapsed);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall Vale. Press Enter or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
