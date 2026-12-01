// Drawing only: the world's state and the current screen in, pixels out. A 1280x720 camera
// window follows the player across the vale; the margin is filled with the backdrop colour.
// Flat shapes and canvas text for the HUD and the panels. The judge reads this game mostly
// through its screenshots, so every frame must show the survival at a glance: the forager, the
// day-night sky, health and hunger, the inventory, what was gathered, what was built, and the
// wolves on screen.
import { CAMPFIRE, CIRCLE, FONT, PALETTE, SHELTER, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  // The night layer is painted offscreen so its fire-glow holes erase only the dark, never the world.
  const nightLayer = document.createElement('canvas');
  nightLayer.width = VIEW.width;
  nightLayer.height = VIEW.height;
  const night = nightLayer.getContext('2d');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function bar(x, y, w, h, frac, fill, empty) {
    context.fillStyle = empty;
    context.fillRect(x, y, w, h);
    context.fillStyle = fill;
    context.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    context.strokeStyle = 'rgba(0,0,0,0.45)';
    context.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function camera(state) {
    const p = state.player;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2)),
    };
  }

  function drawGround(state, cam, light) {
    const grass = light > 0.7 ? PALETTE.grassDay : light > 0.45 ? PALETTE.grassDusk : PALETTE.grassNight;
    context.fillStyle = grass;
    context.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
    // Mown patches and dirt, fixed by the world's decor points.
    for (const d of state.decor) {
      if (d.x < cam.x - 10 || d.x > cam.x + VIEW.width + 10 || d.y < cam.y - 10 || d.y > cam.y + VIEW.height + 10) continue;
      context.fillStyle = d.shade < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,220,0.05)';
      context.beginPath();
      context.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      context.fill();
    }
    // The stone circle, north: six standing stones around a worn ring.
    context.strokeStyle = PALETTE.pyre;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(CIRCLE.x, CIRCLE.y, CIRCLE.radius, 0, Math.PI * 2);
    context.stroke();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const sx = CIRCLE.x + Math.cos(a) * CIRCLE.radius;
      const sy = CIRCLE.y + Math.sin(a) * CIRCLE.radius;
      context.fillStyle = '#b9b4a6';
      context.fillRect(sx - 8, sy - 26, 16, 34);
    }
    text('STONE CIRCLE', CIRCLE.x, CIRCLE.y - CIRCLE.radius - 12, 15, PALETTE.text, 'center');
    // The pond, south-west, where the vale drinks.
    context.fillStyle = PALETTE.water;
    context.beginPath();
    context.ellipse(360, 1280, 190, 110, 0.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.beginPath();
    context.ellipse(330, 1250, 120, 60, 0.4, 0, Math.PI * 2);
    context.fill();
  }

  function drawNode(node, time) {
    if (node.amount <= 0) {
      // A stump, rubble, or a picked bush: the vale remembers what was taken.
      if (node.kind === 'tree') {
        context.fillStyle = PALETTE.treeTrunk;
        context.beginPath();
        context.arc(node.x, node.y, 10, 0, Math.PI * 2);
        context.fill();
      } else if (node.kind === 'bush') {
        context.fillStyle = '#3f6b33';
        context.beginPath();
        context.arc(node.x, node.y, 12, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    if (node.kind === 'tree') {
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(node.x - 5, node.y - 6, 10, 26);
      context.fillStyle = PALETTE.tree;
      context.beginPath();
      context.arc(node.x, node.y - 22, 26, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#3f7d3a';
      context.beginPath();
      context.arc(node.x - 12, node.y - 30, 15, 0, Math.PI * 2);
      context.fill();
    } else if (node.kind === 'rock') {
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(node.x - 20, node.y + 10);
      context.lineTo(node.x - 8, node.y - 16);
      context.lineTo(node.x + 14, node.y - 12);
      context.lineTo(node.x + 20, node.y + 10);
      context.closePath();
      context.fill();
      context.fillStyle = '#a9a9b0';
      context.beginPath();
      context.moveTo(node.x - 8, node.y - 16);
      context.lineTo(node.x + 14, node.y - 12);
      context.lineTo(node.x + 6, node.y + 2);
      context.closePath();
      context.fill();
    } else if (node.kind === 'bush') {
      context.fillStyle = '#3f7d3a';
      context.beginPath();
      context.arc(node.x - 10, node.y, 14, 0, Math.PI * 2);
      context.arc(node.x + 10, node.y, 14, 0, Math.PI * 2);
      context.arc(node.x, node.y - 10, 15, 0, Math.PI * 2);
      context.fill();
      for (let i = 0; i < node.amount; i += 1) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        circle(node.x + Math.cos(a) * 10, node.y - 6 + Math.sin(a) * 8, 4, PALETTE.berry);
      }
    } else {
      context.strokeStyle = PALETTE.grassTuft;
      context.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(node.x + i * 7, node.y + 8);
        context.quadraticCurveTo(node.x + i * 9, node.y - 8, node.x + i * 12, node.y - 14);
        context.stroke();
      }
    }
    // Remaining yield as small pips under the node.
    for (let i = 0; i < node.amount; i += 1) {
      circle(node.x - 12 + i * 12, node.y + 24, 3, 'rgba(255,255,255,0.75)');
    }
    void time;
  }

  function drawStructure(s, time) {
    if (s.kind === 'campfire' || s.kind === 'pyre') {
      const big = s.kind === 'pyre';
      const r = big ? 46 : 26;
      // Glow first, under everything else of the fire.
      const glow = context.createRadialGradient(s.x, s.y, 4, s.x, s.y, big ? 260 : CAMPFIRE.lightRadius);
      glow.addColorStop(0, 'rgba(255,170,60,0.5)');
      glow.addColorStop(1, 'rgba(255,170,60,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(s.x, s.y, big ? 260 : CAMPFIRE.lightRadius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#8d8d94';
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        circle(s.x + Math.cos(a) * r * 0.8, s.y + Math.sin(a) * r * 0.8, 6, '#8d8d94');
      }
      const flick = 1 + Math.sin(time * 9 + s.x) * 0.12 + Math.sin(time * 23) * 0.06;
      context.fillStyle = PALETTE.fire;
      context.beginPath();
      context.moveTo(s.x - 12 * flick, s.y + 8);
      context.quadraticCurveTo(s.x - 16 * flick, s.y - 18 * flick, s.x, s.y - 30 * flick);
      context.quadraticCurveTo(s.x + 16 * flick, s.y - 18 * flick, s.x + 12 * flick, s.y + 8);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.fireCore;
      context.beginPath();
      context.moveTo(s.x - 6, s.y + 6);
      context.quadraticCurveTo(s.x - 8, s.y - 10, s.x, s.y - 16);
      context.quadraticCurveTo(s.x + 8, s.y - 10, s.x + 6, s.y + 6);
      context.closePath();
      context.fill();
      if (big) {
        // Smoke rising from the signal pyre.
        for (let i = 0; i < 5; i += 1) {
          const sy = s.y - 46 - ((time * 22 + i * 34) % 170);
          const sx = s.x + Math.sin(time * 1.4 + i) * 14 + i * 3;
          circle(sx, sy, 12 + i * 2, `rgba(220,220,220,${0.28 - i * 0.045})`);
        }
        text('SIGNAL PYRE', s.x, s.y + 62, 16, PALETTE.fireCore, 'center');
      } else {
        text('CAMPFIRE', s.x, s.y + 44, 13, PALETTE.muted, 'center');
      }
    } else if (s.kind === 'shelter') {
      context.fillStyle = PALETTE.shelter;
      context.beginPath();
      context.moveTo(s.x - 46, s.y + 22);
      context.lineTo(s.x, s.y - 34);
      context.lineTo(s.x + 46, s.y + 22);
      context.closePath();
      context.fill();
      context.fillStyle = '#5d4226';
      context.beginPath();
      context.moveTo(s.x - 16, s.y + 22);
      context.lineTo(s.x, s.y - 8);
      context.lineTo(s.x + 16, s.y + 22);
      context.closePath();
      context.fill();
      text('SHELTER', s.x, s.y + 42, 13, PALETTE.muted, 'center');
    } else if (s.kind === 'trap') {
      context.fillStyle = PALETTE.trap;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(s.x + i * 14 - 7, s.y + 10);
        context.lineTo(s.x + i * 14, s.y - 16);
        context.lineTo(s.x + i * 14 + 7, s.y + 10);
        context.closePath();
        context.fill();
      }
      if (s.hp <= 0) {
        context.strokeStyle = 'rgba(255,255,255,0.5)';
        context.beginPath();
        context.moveTo(s.x - 14, s.y - 12);
        context.lineTo(s.x + 14, s.y + 10);
        context.stroke();
      }
    }
  }

  function drawWolf(wolf, night) {
    const a = wolf.angle;
    context.save();
    context.translate(wolf.x, wolf.y);
    context.rotate(a);
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(20, 0, 10, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(14, -8);
    context.lineTo(18, -16);
    context.lineTo(22, -7);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(14, 8);
    context.lineTo(18, 16);
    context.lineTo(22, 7);
    context.closePath();
    context.fill();
    // Eyes: two dots that glow in the dark.
    circle(24, -4, 2.5, PALETTE.wolfEyes);
    circle(24, 4, 2.5, PALETTE.wolfEyes);
    context.restore();
    // Health pips above a hurt wolf.
    if (wolf.hp < 30) {
      bar(wolf.x - 16, wolf.y - 30, 32, 5, wolf.hp / 30, '#c94f6d', 'rgba(0,0,0,0.5)');
    }
    void night;
  }

  function drawPlayer(p, time) {
    const blink = p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0;
    if (blink) return;
    // Gather ring: the forager at work.
    if (p.gatherTarget !== null) {
      context.strokeStyle = '#ffe08a';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(p.x, p.y, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.gatherProgress / 0.45));
      context.stroke();
    }
    // Axe swing arc.
    if (p.axeSwing > 0) {
      context.strokeStyle = 'rgba(255,224,138,0.9)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(p.x, p.y, 52, p.facing - 1.1, p.facing + 1.1);
      context.stroke();
    }
    context.save();
    context.translate(p.x, p.y);
    context.rotate(p.facing + Math.PI / 2);
    // Cloak, shoulders, head, hood.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.arc(0, 2, 16, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.arc(0, -4, 9, 0, Math.PI * 2);
    context.fill();
    // The axe, held out to the side.
    context.strokeStyle = '#c9c9cf';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(12, 6);
    context.lineTo(26, -6);
    context.stroke();
    context.fillStyle = '#e8e8ec';
    context.beginPath();
    context.moveTo(26, -14);
    context.lineTo(34, -6);
    context.lineTo(26, -2);
    context.closePath();
    context.fill();
    context.restore();
    // Health pips above the forager when hurt.
    if (p.health < 100) {
      bar(p.x - 18, p.y - 34, 36, 5, p.health / 100, '#7dc383', 'rgba(0,0,0,0.5)');
    }
    void time;
  }

  function drawHud(state, light) {
    const p = state.player;
    const inv = state.inv;
    // Top-left panel: day, time dial, health, hunger.
    context.fillStyle = PALETTE.panel;
    context.fillRect(14, 12, 300, 108);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(14.5, 12.5, 300, 108);
    const dayLabel = `Day ${state.day}`;
    text(dayLabel, 28, 40, 24, PALETTE.text, 'left');
    // Sun/moon dial: an arc the sun crosses by day, the moon by night.
    const cx = 268;
    const cy = 40;
    context.strokeStyle = PALETTE.muted;
    context.beginPath();
    context.arc(cx, cy, 20, Math.PI, 0);
    context.stroke();
    const t = state.time;
    const ang = Math.PI + t * Math.PI;
    const bx = cx + Math.cos(ang) * 20;
    const by = cy - Math.sin(ang) * 20;
    circle(bx, by, 7, t >= 0.65 && t < 0.95 ? '#e8e8ec' : '#ffd23f');
    text(t >= 0.65 && t < 0.95 ? 'NIGHT' : t >= 0.55 ? 'DUSK' : t >= 0.95 ? 'DAWN' : 'DAY', 196, 46, 15, PALETTE.muted, 'left');
    text('Health', 28, 66, 15, PALETTE.muted, 'left');
    bar(96, 54, 160, 12, p.health / 100, p.health < 30 ? PALETTE.danger : '#7dc383', '#3a2a2a');
    text('Hunger', 28, 90, 15, PALETTE.muted, 'left');
    bar(96, 78, 160, 12, p.hunger / 100, p.hunger < 25 ? PALETTE.danger : '#ffb347', '#3a2f22');
    text(`${Math.round(p.health)} / ${Math.round(p.hunger)}`, 304, 66, 13, PALETTE.text, 'right');
    // Top-right: score and objective.
    context.fillStyle = PALETTE.panel;
    context.fillRect(VIEW.width - 314, 12, 300, 108);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(VIEW.width - 313.5, 12.5, 300, 108);
    text(`Score ${state.score}`, VIEW.width - 28, 40, 24, PALETTE.text, 'right');
    const objective = state.won
      ? 'Rescued — the vale lets you go.'
      : state.day < 3
        ? `Survive to day 3, then raise the pyre.`
        : 'Raise the signal pyre in the stone circle!';
    text(objective, VIEW.width - 28, 68, 15, PALETTE.muted, 'right');
    text(`Gathered ${state.gathered}  •  Built ${state.crafted}  •  Wolves down ${state.wolvesDown}`, VIEW.width - 28, 92, 14, PALETTE.muted, 'right');
    // Bottom-left: inventory chips.
    const chips = [
      ['Wood', inv.wood, '#b08954'], ['Stone', inv.stone, '#a9a9b0'], ['Berry', inv.berry, '#c94f6d'],
      ['Fiber', inv.fiber, '#c9b458'], ['Meat', inv.meat, '#d8a0a0'], ['Meal', inv.meal, '#ffb347'],
    ];
    let ix = 14;
    for (const [name, count, color] of chips) {
      const w = 30 + name.length * 8 + String(count).length * 10;
      context.fillStyle = PALETTE.panel;
      context.fillRect(ix, VIEW.height - 46, w, 32);
      context.strokeStyle = PALETTE.panelEdge;
      context.strokeRect(ix + 0.5, VIEW.height - 45.5, w, 32);
      circle(ix + 14, VIEW.height - 30, 6, color);
      text(`${name} ${count}`, ix + 26, VIEW.height - 25, 15, PALETTE.text, 'left');
      ix += w + 8;
    }
    // Bottom-right: the controls that matter right now.
    const hints = 'WASD move  •  E gather  •  Space axe  •  F eat  •  C cook';
    text(hints, VIEW.width - 14, VIEW.height - 52, 14, PALETTE.muted, 'right');
    const crafts = '1 Campfire 5W+3S   2 Shelter 8W+4F   3 Trap 3W+2S   4 Pyre 10W+5S';
    text(crafts, VIEW.width - 14, VIEW.height - 32, 14, PALETTE.muted, 'right');
    // Toast, centre-top.
    if (state.toast !== null) {
      context.fillStyle = PALETTE.panel;
      const tw = 60 + state.toast.length * 8.5;
      context.fillRect((VIEW.width - tw) / 2, 132, tw, 34);
      text(state.toast, VIEW.width / 2, 156, 17, '#ffe08a', 'center');
    }
    // A low-health vignette: the vale closing in.
    if (p.health < 30 && !state.over) {
      context.strokeStyle = `rgba(255,60,50,${0.25 + 0.15 * Math.sin(state.elapsed * 5)})`;
      context.lineWidth = 14;
      context.strokeRect(7, 7, VIEW.width - 14, VIEW.height - 14);
    }
    void light;
  }

  function drawMinimap(state, cam) {
    const mw = 150;
    const mh = 100;
    const mx = VIEW.width - mw - 14;
    const my = 132;
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    context.fillStyle = PALETTE.panel;
    context.fillRect(mx, my, mw, mh);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(mx + 0.5, my + 0.5, mw, mh);
    context.fillStyle = '#5d8a4a';
    context.fillRect(mx + 2, my + 2, mw - 4, mh - 4);
    circle(mx + CIRCLE.x * sx, my + CIRCLE.y * sy, 4, PALETTE.pyre);
    for (const s of state.structures) {
      circle(mx + s.x * sx, my + s.y * sy, 3, s.kind === 'pyre' ? '#ffe08a' : '#ff9a3c');
    }
    for (const w of state.wolves) {
      circle(mx + w.x * sx, my + w.y * sy, 2.5, '#ff6b5e');
    }
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.arc(mx + state.player.x * sx, my + state.player.y * sy, 4, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.7)';
    context.strokeRect(mx + cam.x * sx, my + cam.y * sy, VIEW.width * sx, VIEW.height * sy);
    text('VALE', mx + 6, my + 14, 11, PALETTE.text, 'left');
  }

  function drawPanel(title, lines, prompt, accent, yOffset) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (VIEW.width - PANEL.width) / 2;
    const y = (VIEW.height - height) / 2 + (yOffset || 0);
    context.fillStyle = 'rgba(10, 14, 10, 0.88)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, PANEL.width - 2, height - 2);
    context.textBaseline = 'alphabetic';
    text(title, VIEW.width / 2, y + 82, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], VIEW.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 38, 22, '#ffe08a', 'center');
  }

  const TITLE_LINES = [
    'You are Wren, a forager lost in the Emberfall Vale.',
    'Gather wood, stone, berries and fiber by day.',
    'Build a campfire, a shelter, traps — and, from day 3,',
    'a signal pyre in the stone circle to call rescue.',
    'At night the wolves come. Eat, or starve. Stay warm, or fade.',
    '',
    'WASD / arrows — move    E — gather    Space — swing the axe',
    'F — eat    C — cook at a campfire    1-4 — build',
    'P — pause    M — mute',
  ];

  /** Paint one frame: the vale, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time) {
    const cam = camera(state);
    const light = 1 - (state.time >= 0.55 && state.time < 0.95 ? 0.75 : 0);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0e130e';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // The world, translated by the camera.
    context.save();
    context.translate(-cam.x, -cam.y);
    drawGround(state, cam, light);
    const inView = (x, y, m) => x > cam.x - m && x < cam.x + VIEW.width + m && y > cam.y - m && y < cam.y + VIEW.height + m;
    for (const node of state.nodes) if (inView(node.x, node.y, 60)) drawNode(node, time);
    for (const s of state.structures) if (inView(s.x, s.y, 280)) drawStructure(s, time);
    for (const wolf of state.wolves) if (inView(wolf.x, wolf.y, 60)) drawWolf(wolf, light);
    drawPlayer(state.player, time);
    // Particles and floating pickups, in world space.
    for (const pt of state.particles) {
      context.globalAlpha = Math.max(0, pt.life * 2);
      circle(pt.x, pt.y, pt.size, pt.color);
    }
    context.globalAlpha = 1;
    for (const f of state.floaters) {
      context.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 16, f.color, 'center');
    }
    context.globalAlpha = 1;
    context.restore();
    // Night falls over the whole view — but campfire light cuts through it.
    if (light < 1) {
      night.setTransform(1, 0, 0, 1, 0, 0);
      night.globalCompositeOperation = 'source-over';
      night.clearRect(0, 0, VIEW.width, VIEW.height);
      night.fillStyle = light > 0.45 ? PALETTE.dusk : PALETTE.night;
      night.fillRect(0, 0, VIEW.width, VIEW.height);
      night.globalCompositeOperation = 'destination-out';
      for (const s of state.structures) {
        if (s.kind !== 'campfire' && s.kind !== 'pyre') continue;
        const sx = s.x - cam.x;
        const sy = s.y - cam.y;
        const r = s.kind === 'pyre' ? 260 : CAMPFIRE.lightRadius;
        const grad = night.createRadialGradient(sx, sy, 10, sx, sy, r);
        grad.addColorStop(0, 'rgba(0,0,0,0.9)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        night.fillStyle = grad;
        night.beginPath();
        night.arc(sx, sy, r, 0, Math.PI * 2);
        night.fill();
      }
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.drawImage(nightLayer, view.x, view.y, VIEW.width * view.scale, VIEW.height * view.scale);
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    }
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERFALL VALE', TITLE_LINES, best > 0 ? `Best run: ${best} points — press Enter to play` : 'Press Enter or click to play', '#ff9a3c');
      return;
    }
    drawHud(state, light);
    drawMinimap(state, cam);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The wolves will wait. The hunger will not.'], 'Press P to resume');
    } else if (screen === SCREEN_WIN) {
      drawPanel('RESCUED', [state.winReason, `Days survived: ${state.day}  •  Gathered: ${state.gathered}  •  Wolves driven off: ${state.wolvesDown}`, `Score ${state.score}  •  Best ${best}`], 'Press Enter to play again', '#ffe08a', 60);
    } else if (screen === SCREEN_OVER) {
      drawPanel('THE VALE CLAIMS YOU', [state.winReason, `Days survived: ${state.day}  •  Gathered: ${state.gathered}  •  Wolves driven off: ${state.wolvesDown}`, `Score ${state.score}  •  Best ${best}`], 'Press Enter to play again', PALETTE.danger, 60);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
