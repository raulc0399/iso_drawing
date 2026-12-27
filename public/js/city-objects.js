import { CROSSING, LOT, PARK, ROAD, SIDEWALK } from './city-layout.js';
import { OBJECT_TYPES } from './objects/index.js';
import { MAX_LANES, isRoad, roadAt } from './roads.js';
import { addObject, cellsOf, colorsFor, footprintOf, groundDepth, groundWidth, isFlying, tileAt } from './scene.js';

/**
 * Kinds of neighborhoods with the weights for buildings of 2x2 tiles:
 *   back   away from the street in front
 *   front  along the street in front
 *   rows   share of the fronts with row houses
 *   high   share of the bigger places with a tower
 */
const NEIGHBORHOODS = [
  { // Downtown
    back: [['brick-block', 4], ['roof-garden', 3], ['scaffolding', 1]],
    front: [['roof-garden', 3], ['brick-block', 3], ['rooftop-bar', 2], ['corner-shop', 1], ['scaffolding', 0.6]],
    rows: 0.15,
    high: 0.9,
  },
  { // Row houses
    back: [['brick-block', 4], ['roof-garden', 3], ['corner-shop', 1]],
    front: [['corner-shop', 3], ['rooftop-bar', 1], ['brick-block', 2]],
    rows: 0.9,
    high: 0.15,
  },
  { // Shopping streets
    back: [['roof-garden', 4], ['brick-block', 3], ['scaffolding', 1]],
    front: [['corner-shop', 4], ['rooftop-bar', 4], ['roof-garden', 2]],
    rows: 0.2,
    high: 0.5,
  },
  { // Along the parks
    back: [['roof-garden', 3], ['brick-block', 2], ['corner-shop', 1]],
    front: [['rooftop-bar', 3], ['roof-garden', 2], ['corner-shop', 1]],
    rows: 0.55,
    high: 0.75,
  },
];
const NEIGHBORHOOD_SIDE = 13;

// Towards the front of the scene, high buildings would hide everything behind them.
const WIDE_SCENE = 24;
const LOW_FRONT_SHARE = { small: 0.58, wide: 0.85 };

const REPEATED_WEIGHT = 0.2;
const MIN_BIG_SHARE = 0.4;
const MIN_ROW = 3;
const MAX_ROW = 6;

const TRAFFIC = {
  2: [['taxi', 4], ['car', 5]],
  3: [['taxi', 4], ['car', 5], ['bus', 2], ['truck', 2]],
};
const GAPS = [[0, 4], [1, 4], [2, 2], [3, 1]];

const YARD = [['street-tree', 4], ['people', 4], ['bush', 2], ['kiosk', 1]];
const PARK_PLANTS = [['tree', 4], ['people', 4], ['bush', 1.5], [null, 3]];

const TRACK = 'elevated-track';
const TRAIN = 'elevated-train';
// Shorter pieces come from extending a scene that already has its trains.
const MIN_SEGMENTS_FOR_TRAINS = 6;
const MAX_TRAINS = 2;

const FLYING_TYPES = ['balloon', 'blimp', 'helicopter'];
// One per this many tiles along a side of a new scene, or for this many new tiles.
const SIDE_PER_FLYING = 4.7;
const TILES_PER_FLYING = 200;
// Distance on screen in a wide scene, in tiles. In a smaller one they only must not cover each other,
// but stay at the top of the picture, by a share of its side.
const FLYING_DISTANCE = 6;
const SKY_SHARE = 0.2;
const FLYING_ATTEMPTS = 150;

const cellKey = (x, y) => `${x},${y}`;

// Collects the objects of a city on the free tiles of one area.
class CityBuilder {
  constructor(scene, random, area) {
    this.scene = scene;
    this.random = random;
    this.area = area;
    // The object on every tile, or null for tiles that have to stay empty.
    this.occupied = new Map();
    scene.objects.filter((object) => !isFlying(object)).forEach((object) => this.occupy(object));
  }

  occupy(object) {
    cellsOf(footprintOf(object)).forEach(([x, y]) => this.occupied.set(cellKey(x, y), object));
  }

  isFree(x, y, tile) {
    const { area } = this;
    const isInside = x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.d;

    return isInside && tileAt(this.scene, x, y) === tile && !this.occupied.has(cellKey(x, y));
  }

  freeCells(tile) {
    return cellsOf(this.area).filter(([x, y]) => this.isFree(x, y, tile));
  }

  // Whether an object fits on free tiles of one kind.
  fits(object, tile) {
    return cellsOf(footprintOf(object)).every(([x, y]) => this.isFree(x, y, tile));
  }

  keepEmpty(x, y) {
    this.occupied.set(cellKey(x, y), null);
  }

  // Another color than the objects next to it, as far as there are enough colors.
  pickColor(object) {
    const { x, y, w, d } = footprintOf(object);
    const around = [...cellsOf({ x: x - 1, y, w: w + 2, d }), ...cellsOf({ x, y: y - 1, w, d: d + 2 })];
    const used = around.map(([column, row]) => this.occupied.get(cellKey(column, row))?.color);
    const colors = colorsFor(this.scene, object.type).map((_, i) => i);
    const unused = colors.filter((color) => !used.includes(color));

    return this.random.pick(unused.length ? unused : colors);
  }

  add(type, x, y, facing = this.random.pick(['left', 'right'])) {
    const object = { type, x, y, facing, color: this.pickColor({ type, x, y, facing }) };
    const changed = addObject(this.scene, object);

    if (!changed) {
      return false;
    }

    this.scene = changed;

    if (!isFlying(object)) {
      this.occupy(object);
    }

    return true;
  }
}

/* Railway */

// The middle lane of a road with three lanes carries the elevated railway.
function railLines({ scene }) {
  const lines = new Map();

  for (const [x, y] of cellsOf({ x: 0, y: 0, w: groundWidth(scene), d: groundDepth(scene) })) {
    const road = isRoad(scene, x, y) ? roadAt(scene, x, y) : null;

    if (road?.lanes === MAX_LANES && road.lane === 1) {
      const across = road.isAlongX ? y : x;
      lines.set(`${road.isAlongX} ${across}`, { isAlongX: road.isAlongX, across });
    }
  }

  return [...lines.values()];
}

function buildRailway(city) {
  const [length] = OBJECT_TYPES[TRACK].size;

  for (const { isAlongX, across } of railLines(city)) {
    const end = isAlongX ? groundWidth(city.scene) : groundDepth(city.scene);
    const cellAt = (along) => (isAlongX ? [along, across] : [across, along]);
    const isOpen = (along) => !city.occupied.has(cellKey(...cellAt(along)));
    const facing = isAlongX ? 'left' : 'right';

    // New track continues the existing one, which may have moved when rows were added in front of it.
    const existing = Array.from({ length: end }, (_, along) => along).find((along) => !isOpen(along)) ?? 0;
    const starts = Array.from({ length: Math.ceil(end / length) + 1 }, (_, i) => (existing % length) + i * length)
      .filter((start) => start + length <= end && Array.from({ length }, (_, i) => start + i).every(isOpen));
    const trainCount = starts.length < MIN_SEGMENTS_FOR_TRAINS ? 0 : city.random.integer(1, MAX_TRAINS);
    const trains = Array.from({ length: trainCount }, () => city.random.integer(0, starts.length - 2));

    starts.forEach((start, i) => {
      const hasTrain = trains.some((train) => i === train || i === train + 1);
      city.add(hasTrain ? TRAIN : TRACK, ...cellAt(start), facing);
    });

    // Too short for a segment, but the track goes on here when the city grows.
    for (let along = 0; along < end; along++) {
      city.keepEmpty(...cellAt(along));
    }
  }
}

/* Buildings */

// Splits a length into parts of 2 and 3. Towers need the bigger ones.
function splitLength(random, length, bigShare) {
  if (length < 4) {
    return [length];
  }

  const part = length !== 4 && random.chance(bigShare) ? 3 : 2;

  return [part, ...splitLength(random, length - part, bigShare)];
}

// A type with 2x2 tiles, rather not the same as next to it.
function pickBuilding(city, weights, lastType = null) {
  return city.random.pickWeighted(weights.map(([type, weight]) => [type, type === lastType ? weight * REPEATED_WEIGHT : weight]));
}

/**
 * One row of buildings, wall to wall. "place" gets positions along the row and away from its back.
 * A row is 2 or 3 tiles deep. In a deeper row, low buildings leave a yard at the street.
 */
function buildRow(city, place, { length, depth, isFront, kind }) {
  const { random } = city;

  if (isFront && length >= MIN_ROW && random.chance(kind.rows)) {
    buildRowHouses(city, place, { length, depth, kind });

    return;
  }

  let along = 0;
  let lastType = null;

  for (const width of splitLength(random, length, Math.max(kind.high, MIN_BIG_SHARE))) {
    const isHigh = random.chance(isFront ? kind.high / 2 : kind.high);

    if (width === 3 && depth === 3 && isHigh) {
      place('glass-tower', along, 0);
    } else if (width !== depth && isHigh) {
      place('apartments', along, 0, { isTurned: width > depth });
    } else {
      const houseAlong = random.pick([0, 2]);
      lastType = pickBuilding(city, isFront ? kind.front : kind.back, lastType);
      place(lastType, along + (width === 3 && houseAlong === 0 ? 1 : 0), 0);

      if (width === 3) {
        place('row-house', along + houseAlong, 0);
      }
    }

    along += width;
  }
}

// Row houses, often between two corner buildings. In a deeper row they stand at the street.
function buildRowHouses(city, place, { length, depth, kind }) {
  const { random } = city;
  const corners = [2, 2].map((width) => (random.chance(0.6) ? width : 0));

  while (length - corners[0] - corners[1] < MIN_ROW && corners.some(Boolean)) {
    corners[corners[0] ? 0 : 1] = 0;
  }

  const [first, last] = corners;
  const back = depth - 2;
  const end = length - last;
  const placeCorner = (along) => place(pickBuilding(city, kind.front), along, back);
  let along = first;
  let houses = 0;

  if (first) {
    placeCorner(0);
  }

  while (along < end) {
    if (houses >= MAX_ROW && end - along >= 2) {
      placeCorner(along);
      along += 2;
      houses = 0;
    } else {
      place('row-house', along, back);
      along += 1;
      houses += 1;
    }
  }

  if (last) {
    placeCorner(end);
  }
}

function neighborhoodAt({ scene }, x, y) {
  const width = groundWidth(scene);
  const depth = groundDepth(scene);
  const side = Math.min(NEIGHBORHOOD_SIDE, Math.ceil(width / 2));
  const kind = NEIGHBORHOODS[(Math.floor(x / side) + 2 * Math.floor(y / side) + scene.seed) % NEIGHBORHOODS.length];
  const lowShare = Math.max(width, depth) >= WIDE_SCENE ? LOW_FRONT_SHARE.wide : LOW_FRONT_SHARE.small;

  return x + y > (width + depth) * lowShare ? { ...kind, back: kind.front, high: 0 } : kind;
}

// The biggest free area of a tile that starts at the given one: first as wide, then as deep as possible.
function freeAreaFrom(city, x, y, tile) {
  let w = 1;
  let d = 1;

  while (city.isFree(x + w, y, tile)) {
    w++;
  }

  while (cellsOf({ x, y: y + d, w, d: 1 }).every(([column, row]) => city.isFree(column, row, tile))) {
    d++;
  }

  return { x, y, w, d };
}

// Rows of buildings, either along x with the street at the lower left or along y with the street at the lower right.
function buildLot(city, { x, y, w, d }) {
  const { random } = city;
  const kind = neighborhoodAt(city, x + w / 2, y + d / 2);
  const isAlongX = w === d ? random.chance(0.5) : random.chance(w > d ? 0.75 : 0.25);
  const [length, total] = isAlongX ? [w, d] : [d, w];
  const facings = isAlongX ? ['left', 'right'] : ['right', 'left'];
  let away = 0;

  const depths = splitLength(random, total, Math.max(kind.high, MIN_BIG_SHARE)).sort((a, b) => b - a);

  depths.forEach((depth, i) => {
    const start = away;
    const place = (type, along, back, { isTurned = false } = {}) => {
      const [column, row] = isAlongX ? [along, start + back] : [start + back, along];
      city.add(type, x + column, y + row, facings[Number(isTurned)]);
    };

    buildRow(city, place, { length, depth, isFront: i === depths.length - 1, kind });
    away += depth;
  });
}

function buildLots(city) {
  for (const [x, y] of city.freeCells(LOT)) {
    if (!city.isFree(x, y, LOT)) {
      continue;
    }

    const lot = freeAreaFrom(city, x, y, LOT);

    if (Math.min(lot.w, lot.d) >= 2) {
      buildLot(city, lot);
    }
  }

  // What is left between the buildings becomes a small yard.
  for (const [x, y] of city.freeCells(LOT)) {
    if (!city.isFree(x, y, LOT)) {
      continue;
    }

    const facing = ['left', 'right'].find((side) => city.fits({ type: 'cafe', x, y, facing: side }, LOT));

    if (facing && city.random.chance(0.7)) {
      city.add('cafe', x, y, facing);
    } else {
      city.add(city.random.pickWeighted(YARD), x, y);
    }
  }
}

/* Parks */

// distance: at least this many tiles to the next one, also when a park grows with the scene
const PARK_FEATURES = [
  { type: 'fountain', chance: 1, distance: 7 },
  { type: 'basketball-court', chance: 0.75, distance: 7 },
  { type: 'cafe', chance: 0.8 },
  { type: 'cafe', chance: 0.4 },
];

function addParkFeatures(city, area) {
  for (const { type, chance, distance = 0 } of PARK_FEATURES) {
    const others = city.scene.objects.filter((object) => object.type === type);
    const isApart = ({ x, y }) => others.every((other) => Math.hypot(other.x - x, other.y - y) >= distance);
    const spots = ['left', 'right'].flatMap((facing) => cellsOf(area).map(([x, y]) => ({ type, x, y, facing }))).filter((spot) => city.fits(spot, PARK) && isApart(spot));

    if (spots.length && city.random.chance(chance)) {
      const { x, y, facing } = city.random.pick(spots);
      city.add(type, x, y, facing);
    }
  }
}

function plantParks(city) {
  for (const [x, y] of city.freeCells(PARK)) {
    if (!city.isFree(x, y, PARK)) {
      continue;
    }

    const area = freeAreaFrom(city, x, y, PARK);
    addParkFeatures(city, area);

    for (const [column, row] of cellsOf(area)) {
      const type = city.random.pickWeighted(PARK_PLANTS);

      if (type && city.isFree(column, row, PARK)) {
        city.add(type, column, row);
      }
    }

    // Lawn stays free, but should not be looked at again.
    cellsOf(area).filter(([column, row]) => city.isFree(column, row, PARK)).forEach(([column, row]) => city.keepEmpty(column, row));
  }
}

/* Streets */

// Corners between two crossings, seen from the front and the back of a junction.
function isTrafficLightCorner({ scene }, x, y) {
  return [-1, 1].some((side) => tileAt(scene, x + side, y) === CROSSING && tileAt(scene, x, y + side) === CROSSING);
}

function furnishSidewalks(city) {
  const { random } = city;

  for (const [x, y] of city.freeCells(SIDEWALK)) {
    if (isTrafficLightCorner(city, x, y)) {
      city.add('traffic-light', x, y);
      continue;
    }

    if ((x + y) % 3 === 0 && random.chance(0.75)) {
      city.add(random.pickWeighted([['street-tree', 6], ['lamp', 3], ['kiosk', 1]]), x, y);
    } else if (random.chance(0.72)) {
      city.add('people', x, y);
    }
  }

  for (const [x, y] of city.freeCells(CROSSING)) {
    if (random.chance(0.3)) {
      city.add('people', x, y);
    }
  }
}

// Free road tiles of each lane between two junctions or crossings.
function lanesOf(city) {
  const lanes = new Map();

  for (const [x, y] of city.freeCells(ROAD)) {
    const road = roadAt(city.scene, x, y);

    if (!road) {
      continue;
    }

    const [along, across] = road.isAlongX ? [x, y] : [y, x];
    const previous = lanes.get(`${road.isAlongX} ${across}`) ?? [];
    const last = previous.at(-1);

    if (last && last.start + last.length === along) {
      last.length++;
    } else {
      previous.push({ isAlongX: road.isAlongX, across, start: along, length: 1 });
    }

    lanes.set(`${road.isAlongX} ${across}`, previous);
  }

  return [...lanes.values()].flat();
}

function addTraffic(city) {
  const { random } = city;

  for (const { isAlongX, across, start, length } of lanesOf(city)) {
    const end = start + length;
    let along = start + (length > 3 ? random.integer(0, 1) : 0);

    while (end - along >= 2) {
      const type = random.pickWeighted(TRAFFIC[Math.min(end - along, 3)]);
      const [x, y] = isAlongX ? [along, across] : [across, along];
      city.add(type, x, y, isAlongX ? 'left' : 'right');
      along += OBJECT_TYPES[type].size[0] + random.pickWeighted(GAPS);
    }
  }
}

/* Sky */

// The box around a flying object on screen: its middle and half its size, in tiles.
function screenBox(object) {
  const { x, y, w, d } = footprintOf(object);
  const { altitude, height } = OBJECT_TYPES[object.type];
  const across = Math.cos(Math.PI / 6);

  return {
    x: (x + w / 2 - y - d / 2) * across,
    y: (x + w / 2 + y + d / 2) / 2 - altitude - height / 2,
    halfWidth: ((w + d) / 2) * across,
    halfHeight: ((w + d) / 2 + height) / 2,
  };
}

function isApart(a, b, distance) {
  const isCovering = Math.abs(a.x - b.x) < a.halfWidth + b.halfWidth && Math.abs(a.y - b.y) < a.halfHeight + b.halfHeight;

  return !isCovering && Math.hypot(a.x - b.x, a.y - b.y) >= distance;
}

function addFlying(city) {
  const { random, area } = city;
  const isNewScene = area.w === groundWidth(city.scene) && area.d === groundDepth(city.scene);
  const count = isNewScene ? Math.round(area.w / SIDE_PER_FLYING) : Math.floor((area.w * area.d) / TILES_PER_FLYING + random.next());

  const isWide = !isNewScene || area.w >= WIDE_SCENE;

  for (let i = 0; i < count; i++) {
    for (let attempt = 0; attempt < FLYING_ATTEMPTS; attempt++) {
      const type = random.pick(FLYING_TYPES);
      const spot = { type, x: area.x + random.integer(0, area.w - 1), y: area.y + random.integer(0, area.d - 1), facing: random.pick(['left', 'right']) };
      const box = screenBox(spot);
      const isInSky = isWide || box.y < area.w * SKY_SHARE - 1;
      const hasSpace = city.scene.objects.filter(isFlying).every((other) => isApart(box, screenBox(other), isWide ? FLYING_DISTANCE : 0));

      if (isInSky && hasSpace && city.add(type, spot.x, spot.y, spot.facing)) {
        break;
      }
    }
  }
}

// Fills the free tiles of an area with everything that belongs into a city.
export function populateCity(scene, random, area) {
  const city = new CityBuilder(scene, random, area);

  buildRailway(city);
  buildLots(city);
  plantParks(city);
  furnishSidewalks(city);
  addTraffic(city);
  addFlying(city);

  return city.scene;
}
