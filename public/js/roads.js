import { tileAt } from './scene.js';
import { TILES } from './terrain.js';

export const ROAD_SURFACES = ['road', 'crossing'];
export const MAX_LANES = 3;

export function surfaceAt(scene, x, y) {
  return TILES[tileAt(scene, x, y)];
}

export function isRoad(scene, x, y) {
  return ROAD_SURFACES.includes(surfaceAt(scene, x, y));
}

function countRoad(scene, x, y, dx, dy) {
  let count = 0;

  while (isRoad(scene, x + dx * (count + 1), y + dy * (count + 1))) {
    count++;
  }

  return count;
}

// Length of the connected road through a tile along both axes, and how much of it lies before the tile.
function roadLengths(scene, x, y) {
  const before = { x: countRoad(scene, x, y, -1, 0), y: countRoad(scene, x, y, 0, -1) };

  return { before, x: before.x + 1 + countRoad(scene, x, y, 1, 0), y: before.y + 1 + countRoad(scene, x, y, 0, 1) };
}

// Direction and lane of the road on a tile, or null on a junction. Lane 0 is the one at the back.
export function roadAt(scene, x, y) {
  const lengths = roadLengths(scene, x, y);
  const isAlongX = lengths.x >= lengths.y;
  const [across, before] = isAlongX ? [lengths.y, lengths.before.y] : [lengths.x, lengths.before.x];

  if (across > MAX_LANES) {
    return null;
  }

  // Where a side road ends, the tiles across belong to a road in the other direction.
  const lanes = Array.from({ length: across }, (_, i) => (isAlongX ? roadLengths(scene, x, y - before + i) : roadLengths(scene, x - before + i, y)));
  const isJunction = lanes.some((lane) => (isAlongX ? lane.x < lane.y : lane.y < lane.x));

  return isJunction ? null : { isAlongX, lane: before, lanes: across };
}

// Traffic keeps to the right: the front lane drives to the lower right, the left lane to the lower left.
export function isLaneAway({ isAlongX, lane, lanes }) {
  if (lanes === 1) {
    return false;
  }

  return isAlongX ? lane < Math.floor(lanes / 2) : lane >= Math.ceil(lanes / 2);
}

// Whether a vehicle drives away from the viewer. On a junction the nearest road in its direction counts.
export function isDrivingAway(scene, { x, y, facing }) {
  const isAlongX = facing === 'left';
  const [dx, dy] = isAlongX ? [1, 0] : [0, 1];

  for (const direction of [-1, 1]) {
    for (let step = 0; isRoad(scene, x + dx * step, y + dy * step); step += direction) {
      const road = roadAt(scene, x + dx * step, y + dy * step);

      if (road?.isAlongX === isAlongX) {
        return isLaneAway(road);
      }
    }
  }

  return false;
}
