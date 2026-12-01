// Crafting and building: what the pack holds, what it costs to make,
// and where a new campfire, shelter, torch or spike trap lands.

import { RESOURCE } from './config.js';
import { inPond, addFloater, addToast, burst } from './world.js';

export const RECIPES = [
  { key: '1', kind: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, blurb: 'Light + warmth. Wolves keep away.' },
  { key: '2', kind: 'shelter', name: 'Shelter', cost: { wood: 8, fiber: 4 }, blurb: 'Rest here: health comes back.' },
  { key: '3', kind: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, blurb: 'Carry light and a little warmth.' },
  { key: '4', kind: 'spikes', name: 'Spike trap', cost: { wood: 4 }, blurb: 'Hurts wolves that step on it.' },
];

export const ITEM_NAMES = { wood: 'Wood', stone: 'Stone', berry: 'Berry', fiber: 'Fiber' };

export function countItem(state, item) {
  return state.inv[item] ?? 0;
}

export function addItem(state, item, n) {
  state.inv[item] = (state.inv[item] ?? 0) + n;
}

export function canAfford(state, cost) {
  return Object.entries(cost).every(([item, n]) => countItem(state, item) >= n);
}

export function payCost(state, cost) {
  for (const [item, n] of Object.entries(cost)) state.inv[item] -= n;
}

/** The yield table for a gathered resource kind. */
export function resourceYield(kind) {
  return RESOURCE[kind].yield;
}

/** Where a build lands: a step ahead of the player, on open ground. */
export function buildSpot(state) {
  const p = state.player;
  const x = p.x + p.faceX * 62;
  const y = p.y + p.faceY * 62;
  return { x, y };
}

/** The first free spot around the player, trying eight directions. */
export function freeBuildSpot(state) {
  const p = state.player;
  const base = Math.atan2(p.faceY, p.faceX);
  for (let i = 0; i < 8; i += 1) {
    const a = base + (i * Math.PI) / 4;
    const x = p.x + Math.cos(a) * 66;
    const y = p.y + Math.sin(a) * 66;
    if (spotIsFree(state, x, y)) return { x, y };
  }
  return null;
}

/** Ground is free when it is inside the meadow, out of the pond, and clear. */
export function spotIsFree(state, x, y) {
  if (x < 50 || y < 50 || x > 2550 || y > 1750) return false;
  if (inPond(state.pond, x, y, 30)) return false;
  if (state.resources.some((r) => Math.hypot(r.x - x, r.y - y) < 58)) return false;
  if (state.structures.some((s) => Math.hypot(s.x - x, s.y - y) < 64)) return false;
  return true;
}

/** Try to build `kind` at the player's feet. Returns true when it lands. */
export function tryBuild(state, kind, sfx) {
  const recipe = RECIPES.find((r) => r.kind === kind);
  if (!recipe) return false;
  if (kind === 'torch' && state.player.torch) {
    addToast(state, 'Already carrying a torch.');
    return false;
  }
  if (!canAfford(state, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([item, n]) => countItem(state, item) < n)
      .map(([item, n]) => `${n - countItem(state, item)} more ${ITEM_NAMES[item].toLowerCase()}`)
      .join(', ');
    addToast(state, `Need ${missing} for a ${recipe.name.toLowerCase()}.`);
    sfx.deny();
    return false;
  }
  if (kind === 'torch') {
    payCost(state, recipe.cost);
    state.player.torch = true;
    state.stats.built += 1;
    addToast(state, 'Torch lit — the dark feels smaller now.');
    sfx.build();
    return true;
  }
  const spot = freeBuildSpot(state);
  if (!spot) {
    addToast(state, 'No room to build here — step somewhere clear.');
    sfx.deny();
    return false;
  }
  payCost(state, recipe.cost);
  state.structures.push({ kind, x: spot.x, y: spot.y, lit: kind === 'campfire', flicker: 1, hits: 0, broken: false });
  state.stats.built += 1;
  burst(state, spot.x, spot.y, '#f2c94c', 14, 90);
  addFloater(state, spot.x, spot.y - 30, `${recipe.name} built!`, '#f2c94c');
  addToast(state, kind === 'campfire' ? 'Campfire lit — wolves will think twice.' : `${recipe.name} built.`);
  sfx.build();
  return true;
}
