// Embervale's world: the meadow, its clock, its weather, and the one
// step function that moves the whole game forward. A fresh game is a
// state object; stepGame advances it by dt seconds from one input frame.

import { WORLD, DAY_SECONDS, DAY_BANDS, VITALS, SHELTER_RADIUS, CAMPFIRE_LIGHT } from './config.js';
import { makeRng, int, range, pick, shuffled } from './random.js';
import { stepPlayer } from './player.js';
import { stepWolves, spawnWolf } from './wolves.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Seconds of daylight in each band, for the clock face. */
export function dayTimeOf(state) {
  return state.time % DAY_SECONDS;
}

export function dayNumberOf(state) {
  return Math.floor(state.time / DAY_SECONDS) + 1;
}

/** 0 in full daylight, 1 in the deep of night. */
export function darknessOf(state) {
  const t = dayTimeOf(state);
  const { dawnEnd, dayEnd, duskEnd, nightEnd } = DAY_BANDS;
  if (t < dawnEnd) return 0.55 * (1 - t / dawnEnd);
  if (t < dayEnd) return 0;
  if (t < duskEnd) return 0.85 * ((t - dayEnd) / (duskEnd - dayEnd));
  if (t < nightEnd) return 0.85;
  return 0.85 * (1 - (t - nightEnd) / (DAY_SECONDS - nightEnd)) + 0.1 * ((t - nightEnd) / (DAY_SECONDS - nightEnd));
}

export function isNight(state) {
  const t = dayTimeOf(state);
  return t >= DAY_BANDS.duskEnd && t < DAY_BANDS.nightEnd;
}

/** A fresh game state for `seed`: the meadow, the player, an empty pack. */
export function createGame(seed) {
  const rng = makeRng(seed);
  const pond = { x: range(rng, 500, 2000), y: range(rng, 1100, 1500), rx: range(rng, 190, 260), ry: range(rng, 120, 170) };
  const resources = [];
  const kinds = [];
  for (let i = 0; i < 46; i += 1) kinds.push('tree');
  for (let i = 0; i < 22; i += 1) kinds.push('rock');
  for (let i = 0; i < 20; i += 1) kinds.push('bush');
  for (let i = 0; i < 34; i += 1) kinds.push('grass');
  for (const kind of shuffled(rng, kinds)) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = range(rng, 90, WORLD.width - 90);
      y = range(rng, 90, WORLD.height - 90);
      tries += 1;
    } while (tries < 20 && (inPond(pond, x, y, 70) || resources.some((r) => (r.x - x) ** 2 + (r.y - y) ** 2 < 95 ** 2)));
    const variant = kind === 'tree' ? pick(rng, ['pine', 'oak']) : 0;
    resources.push({ kind, variant, x, y, hp: kind === 'tree' ? 3 : kind === 'rock' ? 4 : kind === 'bush' ? 2 : 1, sway: rng() * Math.PI * 2 });
  }
  const flowers = [];
  for (let i = 0; i < 90; i += 1) {
    flowers.push({ x: range(rng, 40, WORLD.width - 40), y: range(rng, 40, WORLD.height - 40), hue: pick(rng, ['#e8b93c', '#e87a9c', '#f2f2f2']) });
  }
  const clouds = [];
  for (let i = 0; i < 7; i += 1) {
    clouds.push({ x: rng() * WORLD.width, y: rng() * WORLD.height * 0.7, speed: range(rng, 6, 14), size: range(rng, 90, 190) });
  }
  return {
    seed,
    time: 6,
    screen: SCREEN_TITLE,
    paused: false,
    over: false,
    overReason: '',
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2 - 120, radius: 20,
      faceX: 1, faceY: 0, moving: false, swing: 0, swingKind: '',
      hp: VITALS.maxHealth, hunger: 88, warmth: VITALS.maxWarmth,
      torch: false, hurtFlash: 0, walkPhase: 0,
    },
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0 },
    resources,
    structures: [],
    wolves: [],
    pond,
    flowers,
    clouds,
    weather: { rain: 0, rainTarget: 0, nextRainDay: int(rng, 2, 3) },
    particles: [],
    floaters: [],
    toasts: [],
    stats: { gathered: 0, built: 0, wolvesFelled: 0, berriesEaten: 0 },
    best: 0,
    spawnDebt: 0,
    shake: 0,
  };
}

export function inPond(pond, x, y, pad = 0) {
  const dx = (x - pond.x) / (pond.rx + pad);
  const dy = (y - pond.y) / (pond.ry + pad);
  return dx * dx + dy * dy < 1;
}

/** How much light reaches the player: campfire, torch, or open sky. */
export function lightAt(state, x, y) {
  let light = 0;
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < CAMPFIRE_LIGHT) light = Math.max(light, 1 - d / CAMPFIRE_LIGHT);
    }
  }
  if (state.player.torch) {
    const d = Math.hypot(state.player.x - x, state.player.y - y);
    if (d < 170) light = Math.max(light, 1 - d / 170);
  }
  return light;
}

/** Near a lit campfire or a shelter: the two safe places. */
export function nearFire(state, x, y, radius = CAMPFIRE_LIGHT) {
  return state.structures.some((s) => s.kind === 'campfire' && s.lit && Math.hypot(s.x - x, s.y - y) < radius);
}

export function nearShelter(state, x, y) {
  return state.structures.some((s) => s.kind === 'shelter' && Math.hypot(s.x - x, s.y - y) < SHELTER_RADIUS);
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, life: 1.4, color });
  if (state.floaters.length > 24) state.floaters.shift();
}

export function addToast(state, text) {
  state.toasts.push({ text, life: 3.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

export function burst(state, x, y, color, count, speed = 120) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color, size: 3 + Math.random() * 4 });
  }
  if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
}

/** Advance the whole game by `dt` seconds. `input` is this frame's controls. */
export function stepGame(state, dt, input, sfx) {
  if (state.screen !== SCREEN_PLAY || state.paused || state.over) return;
  state.time += dt;
  const night = isNight(state);
  const day = dayNumberOf(state);

  // Weather: a rainy day now and then; rain soaks warmth faster.
  const w = state.weather;
  if (day >= w.nextRainDay && w.rainTarget === 0 && dayTimeOf(state) < 20) {
    w.rainTarget = 0.55 + Math.random() * 0.4;
    w.nextRainDay = day + 2 + Math.floor(Math.random() * 2);
  }
  if (dayTimeOf(state) > 130) w.rainTarget = 0;
  w.rain += (w.rainTarget - w.rain) * Math.min(1, dt * 0.4);
  for (const c of state.clouds) {
    c.x += c.speed * dt * (w.rain > 0.2 ? 2.2 : 1);
    if (c.x - c.size > WORLD.width) c.x = -c.size;
  }

  stepPlayer(state, dt, input, sfx);
  stepWolves(state, dt, sfx);

  // Night spawns: one gloom wolf per night, plus one more each third day.
  if (night) {
    const want = 1 + Math.floor((day - 1) / 3);
    state.spawnDebt += dt / 24;
    while (state.spawnDebt >= 1 && state.wolves.length < want + 1) {
      state.spawnDebt -= 1;
      const a = Math.random() * Math.PI * 2;
      const r = 620 + Math.random() * 160;
      spawnWolf(state, state.player.x + Math.cos(a) * r, state.player.y + Math.sin(a) * r);
    }
  } else {
    state.spawnDebt = 0;
  }

  // Vitals: hunger always falls; warmth falls at night unless by a fire.
  const p = state.player;
  p.hunger = Math.max(0, p.hunger - VITALS.hungerPerSecond * dt);
  const warmNearFire = nearFire(state, p.x, p.y, 240) || p.torch;
  if (night || w.rain > 0.3) {
    const drain = VITALS.warmthNightDrain * (night ? 1 : 0.4) * (w.rain > 0.3 ? 1.5 : 1);
    p.warmth = Math.max(0, p.warmth - (warmNearFire ? 0 : drain * dt));
  } else {
    p.warmth = Math.min(VITALS.maxWarmth, p.warmth + VITALS.warmthDayGain * dt);
  }
  if (p.hunger <= 0) p.hp -= VITALS.starveDamage * dt;
  if (p.warmth <= 0) p.hp -= VITALS.freezeDamage * dt;
  if (p.hunger > 60 && p.warmth > 40 && p.hp > 0) {
    p.hp = Math.min(VITALS.maxHealth, p.hp + VITALS.regenPerSecond * dt);
  }
  if (nearShelter(state, p.x, p.y) && p.hp > 0) {
    p.hp = Math.min(VITALS.maxHealth, p.hp + VITALS.shelterRegen * dt);
  }
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

  // Particles and floating labels fade out.
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 260 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floaters) {
    f.life -= dt;
    f.y -= 34 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const t of state.toasts) t.life -= dt;
  state.toasts = state.toasts.filter((t) => t.life > 0);

  // Campfires flicker; spike traps wear down after three hits.
  for (const s of state.structures) {
    if (s.kind === 'campfire') s.flicker = 0.75 + Math.random() * 0.5;
    if (s.kind === 'spikes' && s.hits >= 3) s.broken = true;
  }
  state.structures = state.structures.filter((s) => !s.broken);

  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    state.screen = SCREEN_OVER;
    state.overReason = p.hunger <= 0
      ? 'Hunger got the better of Pip on day ' + day + '.'
      : p.warmth <= 0
        ? 'The cold night took Pip on day ' + day + '.'
        : 'A gloom wolf got Pip on day ' + day + '.';
    state.best = Math.max(state.best, day);
  }
}
