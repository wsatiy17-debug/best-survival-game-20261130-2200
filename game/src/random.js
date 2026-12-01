// A small seeded random generator (mulberry32) plus helpers, so a world
// built from a seed always comes out the same: the same seed gives the
// same meadow, the same trees, the same pond, every time.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max], from the generator. */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** A float in [min, max), from the generator. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** One element of `items`, from the generator. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Fisher-Yates shuffle of a copy, from the generator. */
export function shuffled(rng, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
