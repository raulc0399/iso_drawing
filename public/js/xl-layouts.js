import { cutCorners, fillArea, grid, transpose } from './layout-tools.js';
import { MAX_LEVEL, WATER_TILE } from './terrain.js';

/**
 * Ground layouts for the XL size. They return { ground, levels } like the layouts in themes.js,
 * but spread several paths, terraces, ponds and squares over the whole scene.
 */

const CORNER_CUT = 5;
const PLACING_ATTEMPTS = 60;
const QUAY_WIDTH = 3;

// Depth of a terrace along one back edge. It only shrinks, so nothing low ends up behind something high.
function terraceEdge(random, size, depth) {
  const edge = [];
  let current = depth;

  while (edge.length < size && current > 0) {
    edge.push(...Array(random.integer(3, 6)).fill(current));
    current -= random.integer(1, 3);
  }

  return edge;
}

// Terraces with winding edges that climb towards the back corner.
function raiseBackCorner(levels, random, maxDepth) {
  const size = levels.length;
  const alongX = terraceEdge(random, size, random.integer(Math.ceil(maxDepth / 2), maxDepth));
  const alongY = terraceEdge(random, size, random.integer(Math.ceil(maxDepth / 2), maxDepth));
  const isInside = (x, y) => y < (alongX[x] ?? 0) || x < (alongY[y] ?? 0);
  const steps = [0];

  while (steps.length < MAX_LEVEL) {
    steps.push(steps.at(-1) + random.integer(2, 4));
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      levels[y][x] = steps.filter((step) => isInside(x + step, y + step)).length;
    }
  }
}

// A road from one edge to the other that shifts sideways now and then, but stays between min and max.
function drawRoad(ground, random, tile, { min, max, isAlongX = false }) {
  let across = random.integer(min, max);
  let nextTurn = random.integer(3, 7);

  const draw = (along) => {
    const [x, y] = isAlongX ? [along, across] : [across, along];
    ground[y][x] = tile;
  };

  for (let along = 0; along < ground.length; along++) {
    draw(along);

    if (along === nextTurn) {
      const target = random.integer(min, max);

      while (across !== target) {
        across += Math.sign(target - across);
        draw(along);
      }

      nextTurn += random.integer(5, 10);
    }
  }
}

// Splits the scene into equal lanes with one road each, so the roads never merge.
function drawRoads(ground, random, tile, { count, isAlongX = false, start = 0 }) {
  const lane = (ground.length - start) / count;

  for (let i = 0; i < count; i++) {
    const min = Math.floor(start + i * lane) + 2;
    drawRoad(ground, random, tile, { min, max: Math.floor(start + (i + 1) * lane) - 3, isAlongX });
  }
}

// A random area of level ground on the given tiles with one free tile around it, or null.
function findFreeArea({ ground, levels }, random, w, d, tiles) {
  const size = ground.length;

  for (let attempt = 0; attempt < PLACING_ATTEMPTS; attempt++) {
    const x = random.integer(1, size - w - 1);
    const y = random.integer(1, size - d - 1);
    const rows = ground.slice(y - 1, y + d + 1);
    const isFree = rows.every((row, i) => row.slice(x - 1, x + w + 1).every((tile, j) => tiles.includes(tile) && levels[y - 1 + i][x - 1 + j] === 0));

    if (isFree) {
      return { x, y, w, d };
    }
  }

  return null;
}

// Fills an area without its corners, so ponds, hills and islands look natural.
function fillBlob(cells, random, { x, y, w, d }, value) {
  const cuts = Array.from({ length: 4 }, () => random.integer(1, 2));

  for (let row = 0; row < d; row++) {
    for (let column = 0; column < w; column++) {
      const corner = (row < d / 2 ? 0 : 2) + (column < w / 2 ? 0 : 1);
      const distance = Math.min(row, d - 1 - row) + Math.min(column, w - 1 - column);

      if (distance >= cuts[corner]) {
        cells[y + row][x + column] = value;
      }
    }
  }
}

function fillFreeAreas(layout, random, { count, min, max, on }, fill) {
  for (let i = 0; i < count; i++) {
    const area = findFreeArea(layout, random, random.integer(min, max), random.integer(min, max), on);

    if (area) {
      fill(area);
    }
  }
}

function addBlobs(layout, random, { cells = layout.ground, value, ...areas }) {
  fillFreeAreas(layout, random, areas, (area) => fillBlob(cells, random, area, value));
}

function addSquares(layout, random, { tile, ...areas }) {
  fillFreeAreas(layout, random, areas, ({ x, y, w, d }) => fillArea(layout.ground, x, y, w, d, tile));
}

// One-level hills, low enough to keep what is behind them visible.
function addHills(layout, random, count, on) {
  addBlobs(layout, random, { count, min: 4, max: 8, on, cells: layout.levels, value: 1 });
}

export function villageXlLayout(random, size) {
  const ground = grid(size, 'g');
  const levels = grid(size, 0);
  const layout = { ground, levels };

  raiseBackCorner(levels, random, 11);
  drawRoads(ground, random, 'p', { count: random.integer(2, 3) });
  drawRoads(ground, random, 'p', { count: 2, isAlongX: true, start: 6 });
  cutCorners(ground, random, { maxCut: CORNER_CUT });
  addSquares(layout, random, { count: 2, min: 4, max: 6, on: 'gp', tile: 'v' });
  addBlobs(layout, random, { count: random.integer(1, 3), min: 4, max: 7, on: 'g', value: WATER_TILE });
  addHills(layout, random, 4, 'g');

  return layout;
}

// The coast jumps back and forth, which gives several basins with a quay or a beach around them.
function drawCoast(ground, random) {
  const size = ground.length;
  const sections = [];
  let shore = random.integer(18, 24);

  for (let x = 0; x < size;) {
    const w = Math.min(random.integer(8, 12), size - x);
    sections.push({ x, w, shore });
    fillArea(ground, x, shore, w, size - shore, WATER_TILE);
    x += w;
    shore += (shore > 21 ? -1 : 1) * random.integer(3, 6);
  }

  return sections;
}

function drawShores(ground, sections, beach) {
  const size = ground.length;
  const isNearWater = (x, y) => {
    const rows = ground.slice(Math.max(0, y - QUAY_WIDTH), y + QUAY_WIDTH + 1);

    return rows.some((row) => row.slice(Math.max(0, x - QUAY_WIDTH), x + QUAY_WIDTH + 1).includes(WATER_TILE));
  };

  for (const section of sections) {
    for (let x = section.x; x < section.x + section.w; x++) {
      for (let y = 0; y < size; y++) {
        if (ground[y][x] !== WATER_TILE && isNearWater(x, y)) {
          ground[y][x] = section === beach ? 's' : 'v';
        }
      }
    }
  }
}

function drawPier(ground, random, { x, w, shore }) {
  const size = ground.length;
  const pierX = x + random.integer(2, w - 4);
  const pierWidth = random.integer(1, 2);
  const length = random.integer(6, size - shore - 3);
  const end = shore + length;

  fillArea(ground, pierX, shore, pierWidth, length, 'k');
  fillArea(ground, pierX - 1, end - 1, pierWidth + 2, 1, 'k');

  if (length > 9) {
    fillArea(ground, pierX + pierWidth, shore + 4, 2, 1, 'k');
  }
}

// The roads end where the quay starts.
function drawHarborRoads(ground, random) {
  const roads = grid(ground.length, null);
  drawRoads(roads, random, 'p', { count: 3 });
  drawRoad(roads, random, 'p', { min: 9, max: 13, isAlongX: true });

  for (let x = 0; x < ground.length; x++) {
    for (let y = 0; ground[y][x] === 'g'; y++) {
      ground[y][x] = roads[y][x] ?? 'g';
    }
  }
}

export function harborXlLayout(random, size) {
  const ground = grid(size, 'g');
  const levels = grid(size, 0);
  const layout = { ground, levels };
  const sections = drawCoast(ground, random);
  const beach = random.pick(sections);

  raiseBackCorner(levels, random, 9);
  drawShores(ground, sections, beach);
  levels.forEach((row, y) => row.forEach((_, x) => {
    if (ground[y][x] !== 'g') {
      row[x] = 0;
    }
  }));

  for (const section of sections) {
    if (section !== beach && section.w >= 6) {
      drawPier(ground, random, section);
    }
  }

  cutCorners(ground, random, { maxCut: CORNER_CUT });
  addBlobs(layout, random, { count: 3, min: 4, max: 6, on: WATER_TILE, value: 'g' });
  drawHarborRoads(ground, random);

  return random.chance(0.5) ? layout : { ground: transpose(ground), levels: transpose(levels) };
}

export function desertXlLayout(random, size) {
  const ground = grid(size, 's');
  const levels = grid(size, 0);
  const layout = { ground, levels };

  raiseBackCorner(levels, random, 11);
  cutCorners(ground, random, { maxCut: CORNER_CUT });
  addSquares(layout, random, { count: 6, min: 5, max: 9, on: 's', tile: 'v' });
  addBlobs(layout, random, { count: 4, min: 4, max: 6, on: 's', value: WATER_TILE });
  addHills(layout, random, 4, 's');

  return layout;
}

export function spaceXlLayout(random, size) {
  const ground = grid(size, 'm');
  const levels = grid(size, 0);
  const layout = { ground, levels };

  raiseBackCorner(levels, random, 11);
  drawRoads(ground, random, 'a', { count: 2 });
  drawRoads(ground, random, 'a', { count: 2, isAlongX: true, start: 8 });
  cutCorners(ground, random, { maxCut: CORNER_CUT });
  addSquares(layout, random, { count: 5, min: 4, max: 6, on: 'ma', tile: 'a' });
  addHills(layout, random, 5, 'm');

  return layout;
}

// One rug for each quarter of the hall.
export function roomXlLayout(random, size) {
  const ground = grid(size, 'f');
  const half = size / 2;

  for (const [x, y] of [[0, 0], [half, 0], [0, half], [half, half]]) {
    const w = random.integer(4, half - 3);
    const d = random.integer(4, half - 3);
    fillArea(ground, x + random.integer(2, half - w), y + random.integer(2, half - d), w, d, 'r');
  }

  return { ground, levels: grid(size, 0) };
}
