// The screenshot scenes behind ?shot=dusk|day|night|build. Each one plays
// the real rules forward from a fresh world — an autopilot walks Pip to a
// tree, chops it, builds by a fire, and waits for the hour the shot needs —
// so every frame is what a short game really looks like, and the same seed
// always gives the same frame.

import { STEP, DAY_SECONDS, PLAYER } from './config.js';
import { createGame, stepGame, dayTimeOf, dayNumberOf, addToast } from './world.js';
import { nearestResource } from './player.js';
import { spawnWolf } from './wolves.js';
import { silentBoard } from './audio.js';

const sfx = silentBoard();
const EMPTY = { moveX: 0, moveY: 0, act: false, actX: 0, actY: 0 };

/** Walk Pip toward (x, y) until close or out of steps. */
function driveTo(state, x, y, maxSteps = 60 * 40) {
  for (let i = 0; i < maxSteps; i += 1) {
    const dx = x - state.player.x;
    const dy = y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d < 26) return true;
    stepGame(state, STEP, { ...EMPTY, moveX: dx / d, moveY: dy / d, actX: x, actY: y }, sfx);
  }
  return false;
}

/** Gather `count` resources of `kind`, nearest first, by chopping them. */
function gatherKind(state, kind, count) {
  for (let n = 0; n < count; n += 1) {
    let target = null;
    let bestD = Infinity;
    for (const r of state.resources) {
      if (r.kind !== kind) continue;
      const d = Math.hypot(r.x - state.player.x, r.y - state.player.y);
      if (d < bestD) {
        bestD = d;
        target = r;
      }
    }
    if (!target) return false;
    for (let i = 0; i < 60 * 60; i += 1) {
      if (!state.resources.includes(target)) break;
      const d = Math.hypot(target.x - state.player.x, target.y - state.player.y);
      if (d < PLAYER.gatherRange - 12) {
        stepGame(state, STEP, { ...EMPTY, act: true, actX: target.x, actY: target.y }, sfx);
      } else {
        stepGame(state, STEP, { ...EMPTY, moveX: (target.x - state.player.x) / d, moveY: (target.y - state.player.y) / d, actX: target.x, actY: target.y }, sfx);
      }
    }
    if (state.resources.includes(target)) return false;
  }
  return true;
}

/** Step the clock forward until the day-time reaches `target`. */
function advanceTo(state, target) {
  const guard = DAY_SECONDS / STEP + 60;
  for (let i = 0; i < guard; i += 1) {
    if (dayTimeOf(state) >= target && dayNumberOf(state) >= 1) return;
    stepGame(state, STEP, EMPTY, sfx);
  }
}

/** Build `kind` through the real build path (keys 1–4). */
function buildKey(state, key) {
  stepGame(state, STEP, { ...EMPTY, build: key }, sfx);
}

function setVitals(state, hp, hunger, warmth) {
  state.player.hp = hp;
  state.player.hunger = hunger;
  state.player.warmth = warmth;
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Any unknown name is the day scene.
 */
export function stageShot(name, state) {
  if (name === 'dusk') return stageDusk(state);
  if (name === 'night') return stageNight(state);
  if (name === 'build') return stageBuild(state);
  return stageDay(state);
}

function stageDay(state) {
  gatherKind(state, 'tree', 1);
  // Walk up to the nearest standing tree and raise the axe beside it.
  let tree = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (r.kind !== 'tree') continue;
    const d = Math.hypot(r.x - state.player.x, r.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      tree = r;
    }
  }
  if (tree) driveTo(state, tree.x - 62, tree.y);
  advanceTo(state, 30);
  if (tree) {
    // Face the tree, axe mid-swing: the frame is held still for the shot.
    const dx = tree.x - state.player.x;
    const dy = tree.y - state.player.y;
    const d = Math.hypot(dx, dy) || 1;
    state.player.faceX = dx / d;
    state.player.faceY = dy / d;
    state.player.swing = 0.2;
    state.player.swingKind = 'axe';
  }
  setVitals(state, 96, 84, 100);
  addToast(state, 'Chop trees for wood — the night is coming.');
  return state;
}

function stageDusk(state) {
  gatherKind(state, 'tree', 4);
  gatherKind(state, 'rock', 1);
  gatherKind(state, 'grass', 2);
  gatherKind(state, 'bush', 1);
  buildKey(state, '1'); // campfire
  buildKey(state, '3'); // torch
  buildKey(state, '4'); // spike trap
  advanceTo(state, 105);
  const p = state.player;
  spawnWolf(state, p.x + 260, p.y + 100);
  setVitals(state, 82, 64, 78);
  addToast(state, 'Dusk — get the fire going before dark.');
  return state;
}

function stageNight(state) {
  gatherKind(state, 'tree', 3);
  gatherKind(state, 'rock', 1);
  gatherKind(state, 'grass', 2);
  buildKey(state, '1'); // campfire
  buildKey(state, '3'); // torch
  advanceTo(state, 122);
  const p = state.player;
  spawnWolf(state, p.x + 250, p.y - 160);
  const close = spawnWolf(state, p.x + 105, p.y + 60);
  close.state = 'stalk';
  state.weather.rain = 0.35;
  state.weather.rainTarget = 0.35;
  setVitals(state, 61, 42, 55);
  addToast(state, 'Night — the gloom wolves are hunting.');
  return state;
}

function stageBuild(state) {
  gatherKind(state, 'tree', 5);
  gatherKind(state, 'rock', 2);
  gatherKind(state, 'grass', 4);
  gatherKind(state, 'bush', 2);
  buildKey(state, '1'); // campfire
  buildKey(state, '2'); // shelter
  advanceTo(state, 45);
  const shelter = state.structures.find((s) => s.kind === 'shelter');
  if (shelter) driveTo(state, shelter.x + 90, shelter.y + 40);
  setVitals(state, 100, 90, 100);
  addToast(state, 'Shelter built — rest here and health comes back.');
  return state;
}

/** Start a game already staged for `shot` (or a plain fresh game). */
export function stagedGame(shot, seed) {
  const state = createGame(seed);
  state.screen = 'play';
  stageShot(shot, state);
  return state;
}
