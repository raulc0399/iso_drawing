import { OBJECT_TYPES } from './objects/index.js';
import { PALETTES } from './palettes.js';
import { createRandom } from './random.js';
import { FACINGS, MAX_SIDE, addObject, colorsFor, groundDepth, groundWidth, levelAt, placementProblem, tileAt } from './scene.js';
import { EMPTY_TILE } from './terrain.js';
import { THEMES } from './themes.js';

export const SIZES = {
  small: { label: 'Small', side: 6 },
  medium: { label: 'Medium', side: 8 },
  large: { label: 'Large', side: 12 },
};

export const EXTEND_STEP = 2;

const PATH_TILE = 'p';
const COUNT_BASE_AREA = 64;
const TALL_HEIGHT = 1.2;

function toRows(cells) {
  return cells.map((row) => row.join(''));
}

function spotsFor(scene, type, facing, { on, atWall }, area) {
  const spots = [];

  for (let y = area.y; y < area.y + area.d; y++) {
    for (let x = area.x; x < area.x + area.w; x++) {
      const tile = tileAt(scene, x, y);
      const isWrongTile = on ? !on.includes(tile) : tile === PATH_TILE;
      const isAwayFromWall = atWall && (facing === 'left' ? y : x) !== 0;

      if (!isWrongTile && !isAwayFromWall && !placementProblem(scene, { type, x, y, facing })) {
        spots.push({ x, y, facing });
      }
    }
  }

  return spots;
}

// Tall objects prefer the back, low ones the front, so they stay visible.
function pickSpot(scene, type, spots, random) {
  const reach = groundWidth(scene) + groundDepth(scene);
  const preference = OBJECT_TYPES[type].height > TALL_HEIGHT ? -0.9 : 0.5;
  const scored = spots.map((spot) => ({ spot, score: random.next() + (preference * (spot.x + spot.y)) / reach }));

  return scored.reduce((best, candidate) => (candidate.score > best.score ? candidate : best)).spot;
}

function placeStairs(scene, random) {
  const spots = [];

  for (let y = 0; y < groundDepth(scene); y++) {
    for (let x = 0; x < groundWidth(scene); x++) {
      for (const [facing, backX, backY] of [['left', x, y - 1], ['right', x - 1, y]]) {
        const isStep = tileAt(scene, backX, backY) !== EMPTY_TILE && levelAt(scene, backX, backY) === levelAt(scene, x, y) + 1;

        if (isStep && !placementProblem(scene, { type: 'stairs', x, y, facing })) {
          spots.push({ x, y, facing, isOnPath: tileAt(scene, x, y) === PATH_TILE && tileAt(scene, backX, backY) === PATH_TILE });
        }
      }
    }
  }

  const pathSpots = spots.filter(({ isOnPath }) => isOnPath);
  const chosen = pathSpots.length || !spots.length ? pathSpots : [random.pick(spots)];

  return chosen.reduce((current, { x, y, facing }) => addObject(current, { type: 'stairs', x, y, facing }) ?? current, scene);
}

function placeThemeObjects(scene, random, area) {
  let filled = scene;

  for (const [type, average, options = {}] of THEMES[scene.theme].objects) {
    const expected = (average * area.w * area.d) / COUNT_BASE_AREA;
    const count = Math.floor(expected + random.next());

    for (let i = 0; i < count; i++) {
      const firstFacing = random.pick(FACINGS);
      const facings = [firstFacing, ...FACINGS.filter((facing) => facing !== firstFacing)];
      const spots = facings.map((facing) => spotsFor(filled, type, facing, options, area)).find(({ length }) => length > 0);

      if (!spots) {
        break;
      }

      const spot = pickSpot(filled, type, spots, random);
      const color = random.integer(0, colorsFor(filled, type).length - 1);
      filled = addObject(filled, { type, ...spot, color });
    }
  }

  return filled;
}

export function createScene({ theme, size, seed }) {
  const random = createRandom(seed);
  const { side } = SIZES[size];
  const { ground, levels } = THEMES[theme].layout(random, side);
  const palette = random.pick(Object.keys(PALETTES[theme]));
  const empty = { theme, size, seed, palette, time: 'day', ground: toRows(ground), levels: toRows(levels), objects: [] };

  return placeThemeObjects(placeStairs(empty, random), random, { x: 0, y: 0, w: side, d: side });
}

// Keeps the layout and picks another palette and other object colors.
export function shuffleColors(scene, seed) {
  const random = createRandom(seed);
  const otherPalettes = Object.keys(PALETTES[scene.theme]).filter((key) => key !== scene.palette);
  const recolored = { ...scene, palette: random.pick(otherPalettes) };

  return { ...recolored, objects: scene.objects.map((object) => ({ ...object, color: random.integer(0, colorsFor(recolored, object.type).length - 1) })) };
}

// Continues one line of tiles beyond its first cell and closes gaps such as cut corners.
function extendLine(tiles, levels) {
  const first = tiles.findIndex((tile) => tile !== EMPTY_TILE);

  if (first === -1) {
    return { tiles: [...Array(EXTEND_STEP).fill(EMPTY_TILE), ...tiles], levels: [...Array(EXTEND_STEP).fill(0), ...levels] };
  }

  return {
    tiles: [...Array(EXTEND_STEP + first).fill(tiles[first]), ...tiles.slice(first)],
    levels: [...Array(EXTEND_STEP + first).fill(levels[first]), ...levels.slice(first)],
  };
}

const transpose = (rows) => rows[0].map((_, x) => rows.map((row) => row[x]));
const reverseRows = (rows) => rows.map((row) => [...row].reverse());
const keepRows = (rows) => rows;

// How to turn the grid so that the extended side becomes the start of every row, and back.
export const SIDES = {
  backLeft: { label: 'Back left', toStart: keepRows, fromStart: keepRows },
  backRight: { label: 'Back right', toStart: transpose, fromStart: transpose },
  frontLeft: { label: 'Front left', toStart: (rows) => reverseRows(transpose(rows)), fromStart: (rows) => transpose(reverseRows(rows)) },
  frontRight: { label: 'Front right', toStart: reverseRows, fromStart: reverseRows },
};

function newArea(side, width, depth) {
  switch (side) {
    case 'backLeft':
      return { x: 0, y: 0, w: EXTEND_STEP, d: depth };
    case 'backRight':
      return { x: 0, y: 0, w: width, d: EXTEND_STEP };
    case 'frontLeft':
      return { x: 0, y: depth - EXTEND_STEP, w: width, d: EXTEND_STEP };
    default:
      return { x: width - EXTEND_STEP, y: 0, w: EXTEND_STEP, d: depth };
  }
}

// Adds rows of ground on one side and places new theme objects there. Null at the maximum size.
export function extendScene(scene, side) {
  const { toStart, fromStart } = SIDES[side];
  const lines = toStart(scene.ground.map((row) => [...row]));
  const lineLevels = toStart(scene.levels.map((row) => [...row]));

  if (lines[0].length + EXTEND_STEP > MAX_SIDE) {
    return null;
  }

  const extended = lines.map((tiles, i) => extendLine(tiles, lineLevels[i]));
  const ground = toRows(fromStart(extended.map(({ tiles }) => tiles)));
  const levels = toRows(fromStart(extended.map((line) => line.levels)));
  const shiftX = side === 'backLeft' ? EXTEND_STEP : 0;
  const shiftY = side === 'backRight' ? EXTEND_STEP : 0;
  const objects = scene.objects.map((object) => ({ ...object, x: object.x + shiftX, y: object.y + shiftY }));
  const random = createRandom(scene.seed + ground.length * 100 + ground[0].length);

  return placeThemeObjects({ ...scene, ground, levels, objects }, random, newArea(side, ground[0].length, ground.length));
}
