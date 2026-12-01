// The player: Pip, a small wanderer in a green cloak. Walking, the axe
// swing that gathers and fights, eating a berry, and building — all of
// it lives here, driven by one input frame at a time.

import { WORLD, PLAYER, VITALS, RESOURCE, WOLF } from './config.js';
import { inPond, addFloater, burst, lightAt } from './world.js';
import { addItem, resourceYield, tryBuild, RECIPES } from './crafting.js';
import { nearestWolf } from './wolves.js';

/** The nearest gatherable thing inside reach, or null. */
export function nearestResource(state) {
  const p = state.player;
  let best = null;
  let bestD = PLAYER.gatherRange;
  for (const r of state.resources) {
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

/** Move the player, then act (axe swing, eat, build) from this frame. */
export function stepPlayer(state, dt, input, sfx) {
  const p = state.player;
  const mx = input.moveX ?? 0;
  const my = input.moveY ?? 0;
  const moving = mx !== 0 || my !== 0;
  p.moving = moving;
  if (moving) {
    const len = Math.hypot(mx, my);
    const nx = p.x + (mx / len) * PLAYER.speed * dt;
    const ny = p.y + (my / len) * PLAYER.speed * dt;
    p.x = Math.max(34, Math.min(WORLD.width - 34, nx));
    p.y = Math.max(34, Math.min(WORLD.height - 34, ny));
    if (inPond(state.pond, p.x, p.y, -6)) {
      // The pond is wadeable but slow: step back out of it.
      p.x = Math.max(34, Math.min(WORLD.width - 34, p.x - (mx / len) * PLAYER.speed * dt * 0.9));
      p.y = Math.max(34, Math.min(WORLD.height - 34, p.y - (my / len) * PLAYER.speed * dt * 0.9));
    }
    p.faceX = mx / len;
    p.faceY = my / len;
    p.walkPhase += dt * 11;
  }
  // Face the cursor when it is out in the world.
  if (input.actX !== undefined && input.actY !== undefined) {
    const dx = input.actX - p.x;
    const dy = input.actY - p.y;
    if (Math.hypot(dx, dy) > 8) {
      p.faceX = dx / Math.hypot(dx, dy);
      p.faceY = dy / Math.hypot(dx, dy);
    }
  }
  if (p.swing > 0) p.swing -= dt;

  // A gentle push out of trees, rocks and buildings, so Pip never clips.
  for (const r of state.resources) {
    if (r.kind === 'grass') continue;
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    const min = r.kind === 'tree' ? 40 : 38;
    if (d < min && d > 0.01) {
      p.x = r.x - ((r.x - p.x) / d) * min;
      p.y = r.y - ((r.y - p.y) / d) * min;
    }
  }
  for (const s of state.structures) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    const min = s.kind === 'shelter' ? 62 : 34;
    if (d < min && d > 0.01) {
      p.x = s.x - ((s.x - p.x) / d) * min;
      p.y = s.y - ((s.y - p.y) / d) * min;
    }
  }

  if (input.act && p.swing <= 0) swingAxe(state, sfx);
  if (input.eat) eatBerry(state, sfx);
  if (input.build) {
    const recipe = RECIPES.find((r) => r.key === input.build);
    if (recipe) tryBuild(state, recipe.kind, sfx);
  }
}

/** One axe swing: a wolf in reach takes the hit, else a resource does. */
function swingAxe(state, sfx) {
  const p = state.player;
  p.swing = PLAYER.swingSeconds;
  p.swingKind = 'axe';
  const wolf = nearestWolf(state, PLAYER.attackRange);
  if (wolf) {
    wolf.hp -= PLAYER.axeDamage;
    wolf.hurtFlash = 0.25;
    wolf.x += (wolf.x - p.x) * 0.12;
    wolf.y += (wolf.y - p.y) * 0.12;
    burst(state, wolf.x, wolf.y, '#e5534b', 10, 150);
    addFloater(state, wolf.x, wolf.y - 30, `-${PLAYER.axeDamage}`, '#ff8c7a');
    sfx.hit();
    state.shake = 5;
    if (wolf.hp <= 0) fellWolf(state, wolf, sfx);
    return;
  }
  const r = nearestResource(state);
  if (!r) {
    sfx.swing();
    return;
  }
  r.hp -= 1;
  r.shake = 0.22;
  burst(state, r.x, r.y - 10, r.kind === 'tree' ? '#7fae4e' : r.kind === 'rock' ? '#b9b9c0' : '#c94f6d', 8, 110);
  sfx.chop(r.kind);
  if (r.hp <= 0) {
    const yields = resourceYield(r.kind);
    for (const [item, n] of Object.entries(yields)) {
      addItem(state, item, n);
      addFloater(state, r.x, r.y - 34, `+${n} ${item}`, item === 'berry' ? '#ff8ca8' : '#f2ead8');
    }
    state.stats.gathered += 1;
    burst(state, r.x, r.y, '#f2c94c', 16, 140);
    state.resources = state.resources.filter((x) => x !== r);
    sfx.pickup();
  }
}

/** A wolf falls: hide for the pack, and a breather for Pip. */
function fellWolf(state, wolf, sfx) {
  state.wolves = state.wolves.filter((w) => w !== wolf);
  state.stats.wolvesFelled += 1;
  addItem(state, 'fiber', WOLF.peltFiber);
  addFloater(state, wolf.x, wolf.y - 34, `+${WOLF.peltFiber} fiber (pelt)`, '#d8cfae');
  burst(state, wolf.x, wolf.y, '#8a8f9c', 18, 130);
  sfx.fell();
}

/** Eat one berry: hunger back, a little health with it. */
function eatBerry(state, sfx) {
  const p = state.player;
  if (state.inv.berry <= 0) return;
  if (p.hunger >= 99 && p.hp >= 99) return;
  state.inv.berry -= 1;
  p.hunger = Math.min(VITALS.maxHunger, p.hunger + VITALS.berryHunger);
  p.hp = Math.min(VITALS.maxHealth, p.hp + VITALS.berryHeal);
  state.stats.berriesEaten += 1;
  addFloater(state, p.x, p.y - 36, '+berry', '#ff8ca8');
  burst(state, p.x, p.y - 8, '#ff8ca8', 6, 70);
  sfx.eat();
}

/** Light that follows Pip: torch, campfire glow, or the moon. */
export function playerLightRadius(state) {
  return state.player.torch ? 170 : 0;
}

export { lightAt };
