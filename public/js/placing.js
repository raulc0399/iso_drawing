import { OBJECT_TYPES } from './objects/index.js';
import { FACINGS, addObject, cellsOf, colorsFor, footprintOf, groundProblem, isFlying, tileAt } from './scene.js';
import { EMPTY_TILE, WATER_TILE } from './terrain.js';

const PATH_TILE = 'p';

const COUNT_BASE_AREA = 64;
const TALL_HEIGHT = 1.2;
const FACING_BONUS = 0.8;
const CLUSTER_BONUS = 0.6;

const cellKey = (x, y) => `${x},${y}`;

// Which object type covers which tile, so free spots are found without looking at every object.
export function occupancyOf(scene) {
  const occupancy = new Map();
  scene.objects.filter((object) => !isFlying(object)).forEach((object) => occupy(occupancy, object));

  return occupancy;
}

function occupy(occupancy, object) {
  for (const [x, y] of cellsOf(footprintOf(object))) {
    occupancy.set(cellKey(x, y), object.type);
  }
}

function isAllowedTile(type, tile, on) {
  if (tile === EMPTY_TILE || (OBJECT_TYPES[type].surface === 'water') !== (tile === WATER_TILE)) {
    return false;
  }

  return on ? on.includes(tile) : tile !== PATH_TILE;
}

function spotsFor(scene, occupancy, type, facing, { on, atWall }, cells) {
  return cells.filter(([x, y]) => {
    const isAwayFromWall = atWall && (facing === 'left' ? y : x) !== 0;

    if (isAwayFromWall || !isAllowedTile(type, tileAt(scene, x, y), on)) {
      return false;
    }

    const object = { type, x, y, facing };

    return cellsOf(footprintOf(object)).every(([cellX, cellY]) => !occupancy.has(cellKey(cellX, cellY))) && !groundProblem(scene, object);
  }).map(([x, y]) => ({ x, y, facing }));
}

// The tiles in front of the side that an object faces.
function frontCells({ x, y, w, d }, facing) {
  return cellsOf(facing === 'left' ? { x, y: y + d, w, d: 1 } : { x: x + w, y, w: 1, d });
}

function neighborCells({ x, y, w, d }) {
  return [...cellsOf({ x: x - 1, y, w: 1, d }), ...cellsOf({ x: x + w, y, w: 1, d }), ...cellsOf({ x, y: y - 1, w, d: 1 }), ...cellsOf({ x, y: y + d, w, d: 1 })];
}

function bonusFor(scene, occupancy, type, spot, { faces, isClustered }) {
  const footprint = footprintOf({ type, ...spot });
  const isFacing = faces && frontCells(footprint, spot.facing).some(([x, y]) => faces.includes(tileAt(scene, x, y)));
  const isNextToSame = isClustered && neighborCells(footprint).some(([x, y]) => occupancy.get(cellKey(x, y)) === type);

  return (isFacing ? FACING_BONUS : 0) + (isNextToSame ? CLUSTER_BONUS : 0);
}

// Tall objects prefer the back, low ones the front, so they stay visible.
function pickSpot(scene, occupancy, type, spots, random, options, reach) {
  const preference = OBJECT_TYPES[type].height > TALL_HEIGHT ? -0.9 : 0.5;
  const scored = spots.map((spot) => ({ spot, score: random.next() + (preference * (spot.x + spot.y)) / reach + bonusFor(scene, occupancy, type, spot, options) }));

  return scored.reduce((best, candidate) => (candidate.score > best.score ? candidate : best)).spot;
}

// Average number of objects for an area, rounded up or down by chance.
function randomCount(random, average, tileCount) {
  return Math.floor((average * tileCount) / COUNT_BASE_AREA + random.next());
}

/**
 * Places theme objects on the given cells and marks them in the occupancy.
 *   reach      highest x + y difference within the cells, for the order from back to front
 *   density    factor for the number of objects
 *   countCells tiles to count for an object, all cells by default
 */
export function placeObjects(scene, random, objects, { cells, reach, occupancy, density = 1, countCells = () => cells.length }) {
  let filled = scene;

  for (const [type, average, options = {}] of objects) {
    const count = randomCount(random, average * density, countCells(type, options));

    for (let i = 0; i < count; i++) {
      const firstFacing = random.pick(FACINGS);
      const facings = [firstFacing, ...FACINGS.filter((facing) => facing !== firstFacing)];
      const spotLists = facings.map((facing) => spotsFor(filled, occupancy, type, facing, options, cells));
      const spots = options.faces ? spotLists.flat() : spotLists.find(({ length }) => length > 0);

      if (!spots?.length) {
        break;
      }

      const spot = pickSpot(filled, occupancy, type, spots, random, options, reach);
      const color = random.integer(0, colorsFor(filled, type).length - 1);
      filled = addObject(filled, { type, ...spot, color });
      occupy(occupancy, { type, ...spot });
    }
  }

  return filled;
}

export function countAllowed(scene, cells, type, on) {
  return cells.filter(([x, y]) => isAllowedTile(type, tileAt(scene, x, y), on)).length;
}
