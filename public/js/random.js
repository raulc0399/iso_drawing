const MAX_SEED = 100000;

// Mulberry32: small seeded generator, the same seed always gives the same sequence.
export function createRandom(seed) {
  let state = seed >>> 0;

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    integer: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)],
    chance: (probability) => next() < probability,
    // options: [value, weight]
    pickWeighted: (options) => {
      let rest = next() * options.reduce((sum, [, weight]) => sum + weight, 0);

      return (options.find(([, weight]) => (rest -= weight) < 0) ?? options.at(-1))[0];
    },
  };
}

export function randomSeed() {
  return Math.floor(Math.random() * MAX_SEED);
}

// Stable value in 0..1 for a grid cell, used for ground texture.
export function cellNoise(x, y, salt = 0) {
  return createRandom(x * 7919 + y * 104729 + salt * 1299709 + 17).next();
}
