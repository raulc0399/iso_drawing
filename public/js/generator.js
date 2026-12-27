import { placeInDistricts } from './districts.js';
import { transpose } from './layout-tools.js';
import { PALETTES } from './palettes.js';
import { occupancyOf, placeObjects } from './placing.js';
import { createRandom } from './random.js';
import { MAX_SIDE, addObject, cellsOf, colorsFor, groundDepth, groundWidth, levelAt, placementProblem, tileAt } from './scene.js';
import { EMPTY_TILE } from './terrain.js';
import { THEMES } from './themes.js';

export const SIZES = {
  small: { label: 'Small', side: 6 },
  medium: { label: 'Medium', side: 8 },
  large: { label: 'Large', side: 12 },
  xl: { label: 'XL', side: 40, hasDistricts: true },
};

export const EXTEND_STEP = 2;

const ROAD_TILES = 'pa';
const EXTRA_STAIRS = 5;

function toRows(cells) {
  return cells.map((row) => row.join(''));
}

function placeStairs(scene, random) {
  const spots = [];

  for (let y = 0; y < groundDepth(scene); y++) {
    for (let x = 0; x < groundWidth(scene); x++) {
      for (const [facing, backX, backY] of [['left', x, y - 1], ['right', x - 1, y]]) {
        const isStep = tileAt(scene, backX, backY) !== EMPTY_TILE && levelAt(scene, backX, backY) === levelAt(scene, x, y) + 1;

        if (isStep && !placementProblem(scene, { type: 'stairs', x, y, facing })) {
          spots.push({ x, y, facing, isOnPath: [tileAt(scene, x, y), tileAt(scene, backX, backY)].every((tile) => ROAD_TILES.includes(tile)) });
        }
      }
    }
  }

  const pathSpots = spots.filter(({ isOnPath }) => isOnPath);
  const extraCount = SIZES[scene.size]?.hasDistricts ? EXTRA_STAIRS : Number(!pathSpots.length);
  const extraSpots = spots.length ? Array.from({ length: extraCount }, () => random.pick(spots)) : [];

  return [...pathSpots, ...extraSpots].reduce((current, { x, y, facing }) => addObject(current, { type: 'stairs', x, y, facing }) ?? current, scene);
}

function placeThemeObjects(scene, random, area) {
  const { objects, districts = [objects], populate } = THEMES[scene.theme];

  if (populate) {
    return populate(scene, random, area);
  }

  const occupancy = occupancyOf(scene);

  if (SIZES[scene.size]?.hasDistricts) {
    return placeInDistricts(scene, random, districts, area, occupancy);
  }

  return placeObjects(scene, random, objects, { cells: cellsOf(area), reach: groundWidth(scene) + groundDepth(scene), occupancy });
}

export function createScene({ theme, size, seed }) {
  const random = createRandom(seed);
  const { layout, xlLayout = layout, xlSide = SIZES.xl.side } = THEMES[theme];
  const side = size === 'xl' ? xlSide : SIZES[size].side;
  const { ground, levels } = (size === 'xl' ? xlLayout : layout)(random, side);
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

// Continues one line beyond its first cell, with the given tiles or with more of the same. That also closes gaps such as cut corners.
function extendLine(tiles, levels, newTiles) {
  if (newTiles) {
    return { tiles: [...newTiles, ...tiles], levels: [...newTiles.map(() => 0), ...levels] };
  }

  const first = tiles.findIndex((tile) => tile !== EMPTY_TILE);

  if (first === -1) {
    return { tiles: [...Array(EXTEND_STEP).fill(EMPTY_TILE), ...tiles], levels: [...Array(EXTEND_STEP).fill(0), ...levels] };
  }

  return {
    tiles: [...Array(EXTEND_STEP + first).fill(tiles[first]), ...tiles.slice(first)],
    levels: [...Array(EXTEND_STEP + first).fill(levels[first]), ...levels.slice(first)],
  };
}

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

  const newTiles = THEMES[scene.theme].continueLines?.(lines);
  const extended = lines.map((tiles, i) => extendLine(tiles, lineLevels[i], newTiles?.[i]));
  const ground = toRows(fromStart(extended.map(({ tiles }) => tiles)));
  const levels = toRows(fromStart(extended.map((line) => line.levels)));
  const shiftX = side === 'backLeft' ? EXTEND_STEP : 0;
  const shiftY = side === 'backRight' ? EXTEND_STEP : 0;
  const objects = scene.objects.map((object) => ({ ...object, x: object.x + shiftX, y: object.y + shiftY }));
  const random = createRandom(scene.seed + ground.length * 100 + ground[0].length);

  return placeThemeObjects({ ...scene, ground, levels, objects }, random, newArea(side, ground[0].length, ground.length));
}
