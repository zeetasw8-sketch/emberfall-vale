[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zeetasw8-sketch/emberfall-vale/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zeetasw8-sketch/emberfall-vale/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberfall Vale

An original survival game for the make.fun **best-survival-game-20261130-2200**
bounty: you are Wren, a forager lost in the Emberfall Vale. Gather wood, stone,
berries and fiber by day, build a campfire, a shelter and spike traps, cook
meals, and survive the wolves that hunt at night — until day 3, when you can
raise a signal pyre in the stone circle and call rescue home.

## How to play

- **Move** — WASD / arrow keys. **Gather** — hold E beside a tree, rock, berry
  bush or grass tuft. **Axe** — Space or click swings at wolves.
- **Eat** — F eats a cooked meal, a berry, or raw meat. **Cook** — C by a lit
  campfire turns meat (or 2 berries) into a meal.
- **Build** — 1 Campfire (5 wood + 3 stone), 2 Shelter (8 wood + 4 fiber),
  3 Spike trap (3 wood + 2 stone), 4 Signal pyre (10 wood + 5 stone, in the
  stone circle, from day 3).
- **Survive** — hunger drains faster at night; starving costs health. A lit
  campfire or a shelter warms you back. Wolves fear firelight and will not
  step into it. Raise the pyre to win; fall to 0 health and the vale claims you.
- **P / M** — pause / mute. Best score is saved locally.

## Tech

- Pure HTML5 Canvas 2D + WebAudio (all sounds synthesized, no audio files),
  ES modules, zero dependencies, zero network requests — fully offline.
- Deterministic seeds: `?seed=N` replays the same vale; `?shot=start|play|night|end`
  stages a scene for screenshots.
- `node serve.ts` serves `game/` on http://localhost:8080. `main.ts` (Node 22)
  hands the game in with the vendored make.fun dossier library.
