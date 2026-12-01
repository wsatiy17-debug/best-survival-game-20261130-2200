// Gloom wolves: the night's threat. They stalk Pip from the dark, circle
// a lit campfire instead of charging through it, bite when they get close,
// and bolt at dawn or when they are badly hurt.

import { WORLD, WOLF, VITALS, CAMPFIRE_LIGHT } from './config.js';
import { addFloater, burst, nearFire } from './world.js';

/** The closest living wolf inside `range` of the player, or null. */
export function nearestWolf(state, range) {
  const p = state.player;
  let best = null;
  let bestD = range;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

/** Drop a wolf into the world at (x, y), clamped inside the meadow. */
export function spawnWolf(state, x, y) {
  const w = {
    x: Math.max(40, Math.min(WORLD.width - 40, x)),
    y: Math.max(40, Math.min(WORLD.height - 40, y)),
    hp: WOLF.hp, state: 'stalk', biteCd: 0, hurtFlash: 0,
    faceX: 1, walkPhase: Math.random() * 6, howl: 0,
  };
  state.wolves.push(w);
  return w;
}

/** Move every wolf one step: stalk, circle firelight, bite, or flee. */
export function stepWolves(state, dt, sfx) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.hurtFlash > 0) w.hurtFlash -= dt;
    if (w.biteCd > 0) w.biteCd -= dt;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    w.faceX = ux >= 0 ? 1 : -1;

    const dawnComing = (state.time % 150) > 140;
    if (w.hp <= WOLF.fleeHp || dawnComing) w.state = 'flee';
    else if (nearFire(state, w.x, w.y, CAMPFIRE_LIGHT + 40)) w.state = 'circle';
    else w.state = 'stalk';

    let speed = 0;
    if (w.state === 'flee') {
      w.x -= ux * WOLF.speed * 1.15 * dt;
      w.y -= uy * WOLF.speed * 1.15 * dt;
      speed = WOLF.speed;
    } else if (w.state === 'circle') {
      // Pace around the firelight's edge, looking for an opening.
      const fire = nearestFire(state, w.x, w.y);
      if (fire) {
        const fx = w.x - fire.x;
        const fy = w.y - fire.y;
        const fd = Math.hypot(fx, fy) || 1;
        const tx = (-fy / fd) * 0.8 + (fx / fd) * 0.35;
        const ty = (fx / fd) * 0.8 + (fy / fd) * 0.35;
        w.x += tx * WOLF.stalkSpeed * dt;
        w.y += ty * WOLF.stalkSpeed * dt;
        speed = WOLF.stalkSpeed;
      }
    } else {
      w.x += ux * WOLF.speed * dt;
      w.y += uy * WOLF.speed * dt;
      speed = WOLF.speed;
    }
    w.x = Math.max(30, Math.min(WORLD.width - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD.height - 30, w.y));
    if (speed > 0) w.walkPhase += dt * 9;

    // Spike traps bite back.
    for (const s of state.structures) {
      if (s.kind !== 'spikes' || s.broken) continue;
      if (Math.hypot(s.x - w.x, s.y - w.y) < 34) {
        w.hp -= 30;
        s.hits += 1;
        burst(state, w.x, w.y, '#e5534b', 10, 130);
        addFloater(state, w.x, w.y - 30, '-30 spikes!', '#ff8c7a');
        sfx.hit();
        if (w.hp <= 0) {
          state.wolves = state.wolves.filter((x) => x !== w);
          state.stats.wolvesFelled += 1;
        }
      }
    }

    // The bite: close, cooldown ready, and Pip is in reach.
    if (w.state === 'stalk' && dist < WOLF.biteRange && w.biteCd <= 0) {
      w.biteCd = WOLF.biteCooldown;
      p.hp -= VITALS.wolfBite;
      p.hurtFlash = 0.4;
      state.shake = 7;
      burst(state, p.x, p.y, '#e5534b', 12, 160);
      addFloater(state, p.x, p.y - 36, `-${VITALS.wolfBite} HP`, '#ff8c7a');
      p.x += ux * 26;
      p.y += uy * 26;
      sfx.hurt();
    }
    if (w.howl > 0) w.howl -= dt;
  }
  // Wolves that fled far off the trail are gone by morning.
  state.wolves = state.wolves.filter((w) => {
    if (w.state === 'flee' && Math.hypot(w.x - p.x, w.y - p.y) > 900) return false;
    if (w.hp <= 0) return false;
    return true;
  });
}

/** The nearest lit campfire to a point, or null. */
function nearestFire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}
