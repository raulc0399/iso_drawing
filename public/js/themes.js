import { WATER_TILE } from './terrain.js';

/**
 * Each theme has:
 *   layout(random, size)  returns { ground, levels } as arrays of rows
 *   objects               [type, average count on 64 tiles, options], biggest first
 *
 * Object options:
 *   on      only on these tile letters
 *   atWall  with its back against a room wall
 */

function grid(size, value) {
  return Array.from({ length: size }, () => Array(size).fill(value));
}

function cutCorners(ground, random, emptyTile = '.') {
  const last = ground.length - 1;

  for (const [cornerX, cornerY] of [[0, 0], [last, 0], [0, last], [last, last]]) {
    const cut = random.integer(0, 2);

    for (let y = 0; y <= last; y++) {
      for (let x = 0; x <= last; x++) {
        if (Math.abs(x - cornerX) + Math.abs(y - cornerY) < cut) {
          ground[y][x] = emptyTile;
        }
      }
    }
  }
}

// Raises terraces at the back, so they do not hide what is in front.
function raiseBack(levels, random) {
  const size = levels.length;
  const depth = random.integer(2, Math.floor(size / 2));
  const width = random.integer(2, Math.floor(size / 2));
  const shape = random.pick(['alongX', 'alongY', 'both']);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isRaised = (shape !== 'alongY' && y < depth) || (shape !== 'alongX' && x < width);
      const isPeak = isRaised && x < width - 1 && y < depth - 1;
      levels[y][x] = isPeak ? 2 : Number(isRaised);
    }
  }
}

function drawPath(ground, random, tile) {
  const size = ground.length;
  const turn = random.integer(2, size - 3);
  const end = random.integer(1, size - 2);
  let x = random.integer(1, size - 2);

  for (let y = 0; y < size; y++) {
    ground[y][x] = tile;

    while (y === turn && x !== end) {
      x += Math.sign(end - x);
      ground[y][x] = tile;
    }
  }
}

function fillArea(ground, x, y, w, d, tile) {
  for (let row = y; row < y + d; row++) {
    for (let column = x; column < x + w; column++) {
      if (ground[row]?.[column] !== undefined) {
        ground[row][column] = tile;
      }
    }
  }
}

function villageLayout(random, size) {
  const ground = grid(size, 'g');
  const levels = grid(size, 0);

  raiseBack(levels, random);
  drawPath(ground, random, 'p');
  cutCorners(ground, random);

  return { ground, levels };
}

function harborLayout(random, size) {
  const ground = grid(size, 'g');
  const levels = grid(size, 0);
  const shore = Math.ceil(size * 0.55);
  const pierX = random.integer(1, size - 3);
  const isWaterLeft = random.chance(0.5);

  fillArea(ground, 0, shore, size, size - shore, WATER_TILE);
  fillArea(ground, 0, shore - 2, size, 2, 'v');
  fillArea(ground, pierX, shore, 1, size - shore - 1, 'k');
  fillArea(ground, pierX, size - 2, 2, 1, 'k');

  if (random.chance(0.7)) {
    const cliff = random.integer(2, size - 3);

    for (let y = 0; y < shore - 2; y++) {
      levels[y].fill(1, 0, cliff);
    }
  }

  if (isWaterLeft) {
    return { ground, levels };
  }

  const transpose = (rows) => rows.map((_, y) => rows.map((row) => row[y]));

  return { ground: transpose(ground), levels: transpose(levels) };
}

function desertLayout(random, size) {
  const ground = grid(size, 's');
  const levels = grid(size, 0);
  const plaza = random.integer(3, Math.max(3, size - 4));

  raiseBack(levels, random);
  fillArea(ground, random.integer(1, size - plaza - 1), random.integer(1, size - plaza - 1), plaza, plaza - 1, 'v');

  if (random.chance(0.6)) {
    const x = size - random.integer(3, 4);
    const y = size - random.integer(3, 4);
    fillArea(ground, x, y, 2, 2, WATER_TILE);
    fillArea(levels, x, y, 2, 2, 0);
  }

  cutCorners(ground, random);

  return { ground, levels };
}

function roomLayout(random, size) {
  const ground = grid(size, 'f');
  const width = random.integer(3, size - 3);
  const depth = random.integer(3, size - 3);

  fillArea(ground, random.integer(2, size - width), random.integer(2, size - depth), width - 1, depth - 1, 'r');

  return { ground, levels: grid(size, 0) };
}

function spaceLayout(random, size) {
  const ground = grid(size, 'm');
  const levels = grid(size, 0);
  const pad = Math.min(4, size - 3);

  raiseBack(levels, random);
  const x = random.integer(size - pad - 2, size - pad);
  const y = random.integer(size - pad - 2, size - pad);
  fillArea(ground, x, y, pad, pad, 'a');
  fillArea(levels, x, y, pad, pad, 0);
  cutCorners(ground, random);

  return { ground, levels };
}

export const THEMES = {
  village: {
    label: 'Village',
    layout: villageLayout,
    objects: [
      ['church', 0.8],
      ['house', 2.4],
      ['windmill', 0.6],
      ['tall-house', 1.4],
      ['stall', 0.8],
      ['fence', 1.2],
      ['well', 0.8],
      ['hay', 1.2],
      ['lamp', 1.4],
      ['tree', 4],
      ['pine', 2.5],
      ['bush', 2],
      ['rock', 1],
    ],
  },
  harbor: {
    label: 'Harbor',
    layout: harborLayout,
    objects: [
      ['lighthouse', 0.9, { on: 'g' }],
      ['warehouse', 0.8, { on: 'gv' }],
      ['crane', 0.9, { on: 'v' }],
      ['fisher-hut', 1.6, { on: 'gv' }],
      ['sailboat', 1.6],
      ['boat', 1.4],
      ['buoy', 1.4],
      ['crates', 2, { on: 'vk' }],
      ['barrels', 1.6, { on: 'vk' }],
      ['lamp', 1.2, { on: 'vk' }],
      ['pine', 2, { on: 'g' }],
      ['tree', 1.5, { on: 'g' }],
      ['rock', 0.8, { on: 'g' }],
    ],
  },
  desert: {
    label: 'Desert ruins',
    layout: desertLayout,
    objects: [
      ['pyramid', 0.7, { on: 's' }],
      ['temple', 0.8],
      ['arch', 0.7],
      ['tent', 0.8, { on: 's' }],
      ['obelisk', 1],
      ['column', 2.4, { on: 'v' }],
      ['broken-column', 2],
      ['palm', 3, { on: 's' }],
      ['cactus', 2.2, { on: 's' }],
      ['urns', 1.4],
      ['rock', 1.6, { on: 's' }],
    ],
  },
  room: {
    label: 'Cozy room',
    layout: roomLayout,
    hasWalls: true,
    objects: [
      ['bed', 1, { atWall: true }],
      ['fireplace', 0.8, { atWall: true }],
      ['bookshelf', 1.3, { atWall: true }],
      ['wardrobe', 0.8, { atWall: true }],
      ['desk', 1, { atWall: true }],
      ['sofa', 1.1],
      ['armchair', 1.5],
      ['coffee-table', 1.1, { on: 'r' }],
      ['plant', 2.4],
      ['floor-lamp', 1.3],
      ['cat', 1.1],
    ],
  },
  space: {
    label: 'Space base',
    layout: spaceLayout,
    objects: [
      ['glass-dome', 0.8, { on: 'm' }],
      ['rocket', 1, { on: 'a' }],
      ['habitat', 1.2, { on: 'm' }],
      ['rover', 1.1],
      ['solar-panel', 1.7, { on: 'm' }],
      ['crater', 0.9, { on: 'm' }],
      ['tanks', 1.4],
      ['dish', 1.1, { on: 'm' }],
      ['crystal', 2.2, { on: 'm' }],
      ['astronaut', 1.4],
      ['rock', 1.4, { on: 'm' }],
    ],
  },
};
