import { fillArea, grid } from './layout-tools.js';
import { MAX_LANES, roadAt } from './roads.js';

/**
 * Ground of the city: roads divide the scene into blocks again and again, so the blocks differ in size
 * and side roads end at bigger ones. Every block has a sidewalk along its roads.
 * Inside a block are building lots (paving) or a park. city-objects.js reads the tiles to place the objects.
 */

export const ROAD = 'd';
export const CROSSING = 'x';
export const SIDEWALK = 'n';
export const LOT = 'v';
export const PARK = 'l';

// Side roads meet a road at the same place from both sides, or this far apart.
const MIN_OFFSET = 4;
const MIN_COURTYARD_BLOCK = 6;
const LOT_DEPTH = 2;
const MAX_CONTINUED_DEPTH = 4;
const PARK_DISTANCE = 9;
const MAX_PARK_TILES = 50;

/**
 * Per number of tiles on a side:
 *   lanes      of the first road, of the roads crossing it and so on, the last one for all others
 *   minBlock   smallest block at the back and at the front
 *   maxBlock   blocks up to this size can stay undivided
 *   parkCount  number of park blocks
 */
const PLANS = [
  { maxSide: 6, lanes: [1, 1, 1], minBlock: [3, 2], maxBlock: 6, parkCount: 1 },
  { maxSide: 8, lanes: [2, 1, 1], minBlock: [3, 3], maxBlock: 8, parkCount: 1 },
  { maxSide: 12, lanes: [2, 2, 1], minBlock: [4, 4], maxBlock: 12, parkCount: 1 },
  { maxSide: Infinity, lanes: [3, 2, 2, 1], minBlock: [5, 5], maxBlock: 10, parkCount: 6 },
];

const UNDIVIDED_CHANCE = 0.45;

// Works on both axes: "along" is the axis that a road runs across.
const AXES = {
  x: { start: 'x', size: 'w' },
  y: { start: 'y', size: 'd' },
};

function roadPositions(region, axis, lanes, [minBack, minFront], roads) {
  const { start, size } = AXES[axis];
  const first = region[start] + minBack;
  const last = region[start] + region[size] - minFront - lanes;
  const positions = Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
  const distances = (position) => roads.filter((road) => road.axis === axis).map((road) => Math.abs(road.position - position));

  return positions.filter((position) => distances(position).every((distance) => distance === 0 || distance >= MIN_OFFSET));
}

function cutRegion(region, axis, position, lanes) {
  const { start, size } = AXES[axis];
  const end = region[start] + region[size];

  return [
    { ...region, [size]: position - region[start] },
    { ...region, [start]: position + lanes, [size]: end - position - lanes },
  ];
}

const isLarge = ({ w, d }, { maxBlock }) => Math.max(w, d) > maxBlock;

// Divides a region by roads and returns its blocks. The roads are added to the list.
function divideRegion(region, random, plan, roads, depth = 0) {
  const longerAxis = region.w === region.d ? random.pick(['x', 'y']) : region.w > region.d ? 'x' : 'y';
  const lanes = plan.lanes[Math.min(depth, plan.lanes.length - 1)];
  const positions = roadPositions(region, longerAxis, lanes, plan.minBlock, roads);

  if ((depth > 1 && !isLarge(region, plan)) || !positions.length) {
    return [region];
  }

  // The first road runs near the middle, all others anywhere.
  const position = depth === 0 ? positions[Math.floor(positions.length * (0.2 + random.next() * 0.6))] : random.pick(positions);
  roads.push({ axis: longerAxis, position, lanes, region });

  // Sometimes one half stays a single long block, so the second road ends at the first one.
  const undivided = depth === 0 && random.chance(UNDIVIDED_CHANCE) ? random.integer(0, 1) : null;

  return cutRegion(region, longerAxis, position, lanes)
    .flatMap((part, i) => (i === undivided && !isLarge(part, plan) ? [part] : divideRegion(part, random, plan, roads, depth + 1)));
}

function drawRoads(ground, roads) {
  for (const { axis, position, lanes, region } of roads) {
    const { start, size } = AXES[axis];
    const { x, y, w, d } = { ...region, [start]: position, [size]: lanes };
    fillArea(ground, x, y, w, d, ROAD);
  }
}

// The part of a block inside its sidewalks. Along the edge of the scene there is none.
function insideOf(ground, { x, y, w, d }) {
  const inside = { x, y, w, d };
  const hasRoad = (column, row) => ground[row]?.[column] === ROAD;

  if (hasRoad(x + w, y)) {
    inside.w -= 1;
  }

  if (hasRoad(x, y + d)) {
    inside.d -= 1;
  }

  // A narrow block needs the space for its buildings, which would hide the sidewalk behind them.
  if (hasRoad(x - 1, y) && inside.w > LOT_DEPTH) {
    inside.x += 1;
    inside.w -= 1;
  }

  if (hasRoad(x, y - 1) && inside.d > LOT_DEPTH) {
    inside.y += 1;
    inside.d -= 1;
  }

  return inside;
}

const middleOf = ({ x, y, w, d }) => [x + w / 2, y + d / 2];

function distanceBetween(a, b) {
  const [ax, ay] = middleOf(a);
  const [bx, by] = middleOf(b);

  return Math.hypot(ax - bx, ay - by);
}

// Parks lie rather at the front, where no building hides them, and away from each other. Big blocks are for buildings.
function pickParks(blocks, random, count) {
  const side = Math.max(...blocks.map(({ x, w }) => x + w));
  const frontness = (block) => (middleOf(block)[0] + middleOf(block)[1]) / side;
  const scoreOf = (block) => random.next() + (count === 1 ? 4 * frontness(block) : 2 * Math.min(1, frontness(block)) - (block.w * block.d) / MAX_PARK_TILES);
  const scored = blocks
    .filter(({ w, d }) => Math.min(w, d) >= LOT_DEPTH)
    .map((block) => ({ block, score: scoreOf(block) }))
    .sort((a, b) => b.score - a.score);
  const parks = [];

  for (const { block } of scored) {
    if (parks.length < count && parks.every((park) => distanceBetween(park, block) >= PARK_DISTANCE)) {
      parks.push(block);
    }
  }

  return parks;
}

function fillBlock(ground, { x, y, w, d }, isPark) {
  fillArea(ground, x, y, w, d, isPark ? PARK : LOT);

  if (!isPark && Math.min(w, d) >= MIN_COURTYARD_BLOCK) {
    fillArea(ground, x + LOT_DEPTH, y + LOT_DEPTH, w - 2 * LOT_DEPTH, d - 2 * LOT_DEPTH, PARK);
  }
}

// Roads get a zebra crossing on the last tile before a junction.
function drawCrossings(ground) {
  const scene = { ground };
  const roads = ground.map((row, y) => row.map((tile, x) => (tile === ROAD ? roadAt(scene, x, y) : undefined)));

  roads.forEach((row, y) => row.forEach((road, x) => {
    const neighbors = road?.isAlongX ? [row[x - 1], row[x + 1]] : [roads[y - 1]?.[x], roads[y + 1]?.[x]];

    if (road && neighbors.includes(null)) {
      ground[y][x] = CROSSING;
    }
  }));
}

export function cityLayout(random, size) {
  const ground = grid(size, SIDEWALK);
  const plan = PLANS.find(({ maxSide }) => size <= maxSide);
  const roads = [];
  const blocks = divideRegion({ x: 0, y: 0, w: size, d: size }, random, plan, roads);

  drawRoads(ground, roads);

  const insides = blocks.map((block) => insideOf(ground, block)).filter(({ w, d }) => Math.min(w, d) > 0);
  const parks = pickParks(insides, random, plan.parkCount);
  insides.forEach((inside) => fillBlock(ground, inside, parks.includes(inside)));
  drawCrossings(ground);

  return { ground, levels: grid(size, 0) };
}

/* Extending */

// Groups neighboring numbers: [1, 2, 5] gives [[1, 2], [5]].
function groupNeighbors(numbers) {
  return numbers.reduce((groups, number) => {
    if (groups.at(-1)?.at(-1) === number - 1) {
      groups.at(-1).push(number);
    } else {
      groups.push([number]);
    }

    return groups;
  }, []);
}

const isRoadTile = (tile) => tile === ROAD || tile === CROSSING;

function runLength(tiles, isWanted) {
  const end = tiles.findIndex((tile) => !isWanted(tile));

  return end === -1 ? tiles.length : end;
}

// Lines with a road that leads out of the scene, next to each other as the lanes of one road.
function leadingRoads(lines) {
  const atEdge = groupNeighbors(lines.flatMap((tiles, i) => (isRoadTile(tiles[0]) ? [i] : [])));

  return atEdge.flatMap((group) => {
    if (group.length <= MAX_LANES) {
      return [group];
    }

    // A road along the edge: only where it is deeper another road leads into it.
    const depths = group.map((i) => runLength(lines[i], isRoadTile));
    const lanes = Math.min(...depths);

    return groupNeighbors(group.filter((_, i) => depths[i] > lanes));
  });
}

// The next two rows of a block or of what follows it, from the scene outwards.
function nextRows(strip, lines) {
  const middle = lines[strip[Math.floor(strip.length / 2)]];
  const isLot = (tile) => tile === LOT || tile === PARK;
  const repeat = (tile) => strip.map(() => [tile, tile]);
  const onAll = (first, second) => strip.map(() => [first, second]);

  if (isRoadTile(middle[0])) {
    return runLength(middle, isRoadTile) === 1 ? onAll(ROAD, SIDEWALK) : repeat(SIDEWALK);
  }

  if (isLot(middle[0])) {
    return runLength(middle, isLot) < MAX_CONTINUED_DEPTH ? strip.map((i) => [lines[i][0], lines[i][0]]) : onAll(SIDEWALK, ROAD);
  }

  const isBehindBlock = isLot(middle[runLength(middle, (tile) => tile === SIDEWALK)]);

  if (isBehindBlock) {
    return repeat(ROAD);
  }

  // A new block, with a sidewalk along the roads that lead past it.
  return strip.map((i, position) => {
    const isBesideRoad = (position === 0 && i > 0) || (position === strip.length - 1 && i < lines.length - 1);
    const tile = strip.length < LOT_DEPTH || (strip.length > LOT_DEPTH && isBesideRoad) ? SIDEWALK : LOT;

    return [tile, tile];
  });
}

/**
 * Continues the city beyond the start of every line: roads go on, blocks get finished and new ones begin.
 * Returns two new tiles for every line, the outer one first.
 */
export function continueCity(lines) {
  const leading = leadingRoads(lines);
  const leadingLines = leading.flat();
  const strips = groupNeighbors(lines.flatMap((_, i) => (leadingLines.includes(i) ? [] : [i])));
  const added = lines.map(() => [ROAD, ROAD]);

  for (const strip of strips) {
    nextRows(strip, lines).forEach((tiles, i) => {
      added[strip[i]] = tiles;
    });
  }

  for (const lanes of leading) {
    const beside = [lanes[0] - 1, lanes.at(-1) + 1].filter((i) => lines[i]);
    const isCrossing = (row) => beside.some((i) => added[i][row] === SIDEWALK && [added[i][row - 1] ?? lines[i][0], added[i][row + 1]].some(isRoadTile));

    lanes.forEach((i) => {
      added[i] = [0, 1].map((row) => (isCrossing(row) ? CROSSING : ROAD));
    });
  }

  return added.map((tiles) => tiles.toReversed());
}
