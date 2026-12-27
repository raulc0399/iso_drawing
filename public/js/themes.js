import { cutCorners, fillArea, grid, transpose } from './layout-tools.js';
import { WATER_TILE } from './terrain.js';
import { desertXlLayout, harborXlLayout, roomXlLayout, spaceXlLayout, villageXlLayout } from './xl-layouts.js';

/**
 * Each theme has:
 *   layout(random, size)  returns { ground, levels } as arrays of rows
 *   objects               [type, average count on 64 tiles, options], biggest first
 *
 * For the XL size a theme can also have:
 *   xlLayout   layout for this size, by default the normal one
 *   xlSide     tiles per side, by default the side in SIZES
 *   districts  kinds of districts, each a list like objects. Here the average is for 64 tiles
 *              the object is allowed on, so "on" a small quay does not crowd it.
 *
 * Object options:
 *   on           only on these tile letters
 *   atWall       with its back against a room wall
 *   faces        rather with its front towards these tile letters
 *   isClustered  rather next to an object of the same type
 */

// A room of the normal XL size would be one huge empty hall.
const ROOM_XL_SIDE = 16;

const VILLAGE_SQUARE = [
  ['well', 3, { on: 'v' }],
  ['stall', 11, { on: 'v' }],
  ['crates', 4, { on: 'v' }],
  ['lamp', 4, { on: 'v' }],
  ['boat', 4],
];

const VILLAGE_DISTRICTS = [
  // Houses along the paths
  [
    ...VILLAGE_SQUARE,
    ['house', 4, { on: 'g', faces: 'p' }],
    ['tall-house', 4, { on: 'g', faces: 'p' }],
    ['lamp', 2, { on: 'g', faces: 'p' }],
    ['fence', 2, { on: 'g' }],
    ['tree', 5, { on: 'g' }],
    ['bush', 5, { on: 'g' }],
  ],
  // Church with its garden
  [
    ...VILLAGE_SQUARE,
    ['church', 1.2, { on: 'g', faces: 'p' }],
    ['house', 2, { on: 'g', faces: 'p' }],
    ['tree', 7, { on: 'g' }],
    ['fence', 3, { on: 'g', isClustered: true }],
    ['lamp', 2, { on: 'g', faces: 'p' }],
    ['bush', 8, { on: 'g', isClustered: true }],
  ],
  // Farm
  [
    ...VILLAGE_SQUARE,
    ['windmill', 1.3, { on: 'g' }],
    ['house', 1.5, { on: 'g', faces: 'p' }],
    ['hay', 9, { on: 'g', isClustered: true }],
    ['fence', 5, { on: 'g', isClustered: true }],
    ['well', 1, { on: 'g' }],
    ['tree', 3, { on: 'g' }],
  ],
  // Forest
  [
    ...VILLAGE_SQUARE,
    ['house', 0.7, { on: 'g', faces: 'p' }],
    ['pine', 15, { on: 'g', isClustered: true }],
    ['tree', 8, { on: 'g', isClustered: true }],
    ['rock', 3, { on: 'g' }],
    ['bush', 4, { on: 'g' }],
  ],
  // Meadow
  [
    ...VILLAGE_SQUARE,
    ['house', 1, { on: 'g', faces: 'p' }],
    ['tree', 5, { on: 'g', isClustered: true }],
    ['bush', 6, { on: 'g', isClustered: true }],
    ['rock', 3, { on: 'g', isClustered: true }],
    ['hay', 2, { on: 'g' }],
  ],
];

const OPEN_WATER = [
  ['sailboat', 3],
  ['boat', 2],
  ['buoy', 2],
];

const BEACH = [
  ['boat', 1],
  ['palm', 5, { on: 's' }],
  ['rock', 6, { on: 's', isClustered: true }],
  ['bush', 4, { on: 's' }],
];

const HARBOR_DISTRICTS = [
  // Loading area
  [
    ...OPEN_WATER,
    ...BEACH,
    ['crane', 6, { on: 'v' }],
    ['warehouse', 2, { on: 'g', faces: 'pv' }],
    ['crates', 14, { on: 'vk', isClustered: true }],
    ['barrels', 6, { on: 'vk', isClustered: true }],
    ['lamp', 3, { on: 'vk' }],
    ['house', 1.5, { on: 'g', faces: 'pv' }],
    ['tree', 6, { on: 'g' }],
    ['crates', 3, { on: 'g', isClustered: true }],
  ],
  // Fishing village with a marina
  [
    ['sailboat', 6],
    ['boat', 5],
    ['buoy', 1],
    ...BEACH,
    ['fisher-hut', 7, { on: 'gv', faces: 'pvw' }],
    ['tall-house', 2.5, { on: 'g', faces: 'pv' }],
    ['barrels', 7, { on: 'vk' }],
    ['crates', 5, { on: 'vk' }],
    ['lamp', 5, { on: 'vk' }],
    ['tree', 5, { on: 'g' }],
    ['bush', 5, { on: 'g' }],
  ],
  // Lighthouse and woods
  [
    ...OPEN_WATER,
    ...BEACH,
    ['lighthouse', 1, { on: 'g' }],
    ['fisher-hut', 2, { on: 'gv', faces: 'pv' }],
    ['crates', 6, { on: 'vk', isClustered: true }],
    ['lamp', 5, { on: 'vk' }],
    ['pine', 14, { on: 'g', isClustered: true }],
    ['rock', 5, { on: 'g', isClustered: true }],
    ['bush', 3, { on: 'g' }],
  ],
  // Warehouses
  [
    ['sailboat', 1.5],
    ['boat', 2],
    ['buoy', 4],
    ...BEACH,
    ['crane', 5, { on: 'v' }],
    ['warehouse', 3, { on: 'gv', faces: 'pv' }],
    ['crates', 8, { on: 'vkg', isClustered: true }],
    ['barrels', 6, { on: 'vkg', isClustered: true }],
    ['tree', 4, { on: 'g' }],
    ['lamp', 2, { on: 'vg', faces: 'p' }],
  ],
];

const DESERT_DISTRICTS = [
  [['pyramid', 1, { on: 's' }], ['column', 9, { on: 'v' }], ['obelisk', 2], ['cactus', 5, { on: 's' }], ['rock', 5, { on: 's' }], ['urns', 3]],
  [['temple', 1.5], ['arch', 1.2], ['column', 9, { on: 'v' }], ['broken-column', 4], ['palm', 5, { on: 's' }], ['urns', 3]],
  [['tent', 3, { on: 's' }], ['broken-column', 5, { on: 'v' }], ['palm', 9, { on: 's', isClustered: true }], ['urns', 4], ['rock', 2, { on: 's' }]],
  [['arch', 1], ['obelisk', 1], ['column', 6, { on: 'v' }], ['cactus', 9, { on: 's' }], ['rock', 7, { on: 's', isClustered: true }]],
];

const ROOM_DISTRICTS = [
  // Bedroom
  [
    ['bed', 1.6, { atWall: true }],
    ['wardrobe', 1.5, { atWall: true }],
    ['armchair', 6, { on: 'r' }],
    ['coffee-table', 4, { on: 'r' }],
    ['floor-lamp', 1.5],
    ['plant', 3],
    ['cat', 1.5],
  ],
  // Library
  [
    ['bookshelf', 3, { atWall: true }],
    ['desk', 1.2, { atWall: true }],
    ['sofa', 5, { on: 'r' }],
    ['armchair', 8, { on: 'r' }],
    ['coffee-table', 4, { on: 'r' }],
    ['floor-lamp', 2],
    ['plant', 2],
  ],
  // Fireside
  [
    ['fireplace', 1, { atWall: true }],
    ['bookshelf', 1, { atWall: true }],
    ['sofa', 8, { on: 'r' }],
    ['armchair', 8, { on: 'r' }],
    ['coffee-table', 5, { on: 'r' }],
    ['plant', 3],
    ['cat', 2],
  ],
  // Study with many plants
  [
    ['desk', 2, { atWall: true }],
    ['bookshelf', 1, { atWall: true }],
    ['plant', 8, { isClustered: true }],
    ['armchair', 8, { on: 'r' }],
    ['sofa', 4, { on: 'r' }],
    ['coffee-table', 4, { on: 'r' }],
    ['floor-lamp', 1.5],
    ['cat', 1.5],
  ],
];

const LANDING_PAD = [
  ['rocket', 3, { on: 'a' }],
  ['tanks', 3, { on: 'a' }],
  ['astronaut', 3, { on: 'a' }],
];

const SPACE_DISTRICTS = [
  // Living area
  [
    ...LANDING_PAD,
    ['glass-dome', 1.2, { on: 'm' }],
    ['habitat', 3.5, { on: 'm', faces: 'a' }],
    ['tanks', 3, { on: 'm' }],
    ['dish', 2, { on: 'm' }],
    ['astronaut', 3, { on: 'm' }],
    ['rover', 1.5, { on: 'm' }],
  ],
  // Solar field
  [
    ...LANDING_PAD,
    ['habitat', 1, { on: 'm', faces: 'a' }],
    ['solar-panel', 10, { on: 'm', isClustered: true }],
    ['dish', 2, { on: 'm' }],
    ['tanks', 3, { on: 'm', isClustered: true }],
    ['astronaut', 1.5, { on: 'm' }],
  ],
  // Crystal field
  [
    ...LANDING_PAD,
    ['crater', 1.5, { on: 'm' }],
    ['crystal', 14, { on: 'm', isClustered: true }],
    ['rock', 4, { on: 'm' }],
    ['rover', 1.5, { on: 'm' }],
    ['astronaut', 2, { on: 'm' }],
  ],
  // Craters
  [
    ...LANDING_PAD,
    ['crater', 4, { on: 'm' }],
    ['rock', 7, { on: 'm', isClustered: true }],
    ['rover', 1.5, { on: 'm' }],
    ['dish', 2, { on: 'm' }],
    ['crystal', 3, { on: 'm', isClustered: true }],
  ],
  // Research station
  [
    ...LANDING_PAD,
    ['glass-dome', 2, { on: 'm' }],
    ['dish', 5, { on: 'm', isClustered: true }],
    ['solar-panel', 3, { on: 'm' }],
    ['tanks', 3, { on: 'm' }],
    ['crystal', 4, { on: 'm' }],
    ['rock', 2, { on: 'm' }],
  ],
];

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
    xlLayout: villageXlLayout,
    districts: VILLAGE_DISTRICTS,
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
    xlLayout: harborXlLayout,
    districts: HARBOR_DISTRICTS,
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
    xlLayout: desertXlLayout,
    districts: DESERT_DISTRICTS,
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
    xlLayout: roomXlLayout,
    xlSide: ROOM_XL_SIDE,
    districts: ROOM_DISTRICTS,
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
    xlLayout: spaceXlLayout,
    districts: SPACE_DISTRICTS,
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
