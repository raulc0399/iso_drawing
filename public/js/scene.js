import { OBJECT_TYPES, colorRoleOf } from './objects/index.js';
import { PALETTES } from './palettes.js';
import { EMPTY_TILE, LEVEL_HEIGHT, MAX_LEVEL, TILES, WATER_DEPTH, WATER_TILE } from './terrain.js';

export const FACINGS = ['left', 'right'];
export const TIMES = ['day', 'night'];
export const MAX_SIDE = 48;

export function groundWidth(scene) {
  return scene.ground[0].length;
}

export function groundDepth(scene) {
  return scene.ground.length;
}

export function tileAt(scene, x, y) {
  return scene.ground[y]?.[x] ?? EMPTY_TILE;
}

export function levelAt(scene, x, y) {
  return Number(scene.levels[y]?.[x] ?? 0);
}

export function surfaceHeight(scene, x, y) {
  return levelAt(scene, x, y) * LEVEL_HEIGHT - (tileAt(scene, x, y) === WATER_TILE ? WATER_DEPTH : 0);
}

export function paletteOf(scene) {
  return PALETTES[scene.theme][scene.palette];
}

// The tiles an object covers. Facing "right" swaps width and depth.
export function footprintOf({ type, x, y, facing }) {
  const [w, d] = OBJECT_TYPES[type].size;

  return facing === 'right' ? { x, y, w: d, d: w } : { x, y, w, d };
}

export function cellsOf({ x, y, w, d }) {
  return Array.from({ length: w * d }, (_, i) => [x + (i % w), y + Math.floor(i / w)]);
}

export function isFlying({ type }) {
  return Boolean(OBJECT_TYPES[type].isFlying);
}

function isOverlapping(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;
}

// Returns why the ground does not fit the object, or null when it fits.
export function groundProblem(scene, object) {
  const cells = cellsOf(footprintOf(object));
  const needsWater = OBJECT_TYPES[object.type].surface === 'water';

  if (cells.some(([x, y]) => tileAt(scene, x, y) === EMPTY_TILE)) {
    return 'is not completely on the ground';
  }

  if (isFlying(object)) {
    return null;
  }

  if (cells.some(([x, y]) => (tileAt(scene, x, y) === WATER_TILE) !== needsWater)) {
    return needsWater ? 'has to be on water' : 'cannot be on water';
  }

  if (new Set(cells.map(([x, y]) => levelAt(scene, x, y))).size > 1) {
    return 'stands on ground with different levels';
  }

  return null;
}

// Returns why the object does not fit at its position, or null when it fits.
export function placementProblem(scene, object, ignoredIds = []) {
  const problem = groundProblem(scene, object);

  if (problem) {
    return problem;
  }

  // Flying objects may be above anything on the ground, but not in the way of each other.
  const footprint = footprintOf(object);
  const blocker = scene.objects.find((other) => other.id !== object.id && !ignoredIds.includes(other.id) && isFlying(other) === isFlying(object) && isOverlapping(footprint, footprintOf(other)));

  return blocker ? `overlaps ${blocker.id}` : null;
}

function nextId(scene, type) {
  const numbers = scene.objects.filter(({ id }) => id.startsWith(`${type}-`)).map(({ id }) => Number(id.slice(type.length + 1)) || 0);

  return `${type}-${Math.max(0, ...numbers) + 1}`;
}

// The change functions below return a new scene, or null when the result would not fit.

export function addObject(scene, { type, x, y, facing = 'left', color = 0 }) {
  const object = { id: nextId(scene, type), type, x, y, facing, color };

  return placementProblem(scene, object) ? null : { ...scene, objects: [...scene.objects, object] };
}

export function removeObjects(scene, ids) {
  return { ...scene, objects: scene.objects.filter(({ id }) => !ids.includes(id)) };
}

export function recolorObjects(scene, ids, color) {
  return { ...scene, objects: scene.objects.map((object) => (ids.includes(object.id) ? { ...object, color } : object)) };
}

function changeObjects(scene, ids, change) {
  const changed = { ...scene, objects: scene.objects.map((object) => (ids.includes(object.id) ? change(object) : object)) };
  const hasProblem = changed.objects.some((object) => ids.includes(object.id) && placementProblem(changed, object));

  return hasProblem ? null : changed;
}

export function moveObjects(scene, ids, dx, dy) {
  return changeObjects(scene, ids, (object) => ({ ...object, x: object.x + dx, y: object.y + dy }));
}

export function turnObjects(scene, ids) {
  return changeObjects(scene, ids, (object) => ({ ...object, facing: object.facing === 'left' ? 'right' : 'left' }));
}

export function swapObjects(scene, ids, type) {
  let swapped = scene;
  const newIds = [];

  for (const id of ids) {
    const { x, y, facing, color } = swapped.objects.find((object) => object.id === id);
    swapped = addObject(removeObjects(swapped, [id]), { type, x, y, facing, color });

    if (!swapped) {
      return null;
    }

    newIds.push(swapped.objects.at(-1).id);
  }

  return { scene: swapped, ids: newIds };
}

function isGrid(rows, pattern) {
  return Array.isArray(rows) && rows.length > 0 && rows.every((row) => typeof row === 'string' && row.length === rows[0].length && pattern.test(row));
}

function objectErrors(object, i) {
  const name = object?.id ?? `object ${i + 1}`;

  if (typeof object?.id !== 'string') {
    return [`${name} has no "id"`];
  }

  if (!Object.hasOwn(OBJECT_TYPES, object.type)) {
    return [`${name} has the unknown type "${object.type}"`];
  }

  const errors = [];

  if (!Number.isInteger(object.x) || !Number.isInteger(object.y)) {
    errors.push(`${name} needs whole numbers for "x" and "y"`);
  }

  if (!FACINGS.includes(object.facing)) {
    errors.push(`${name} needs "facing": "left" or "right"`);
  }

  if (!Number.isInteger(object.color) && !/^#[0-9a-f]{6}$/i.test(object.color)) {
    errors.push(`${name} needs a color number or a color like "#d9604a"`);
  }

  return errors;
}

// Errors that make a scene impossible to draw. Used for files changed outside the app.
export function sceneErrors(scene) {
  if (!Object.hasOwn(PALETTES, scene?.theme ?? '')) {
    return ['"theme" is unknown'];
  }

  const errors = [];

  if (!Object.hasOwn(PALETTES[scene.theme], scene.palette)) {
    errors.push(`"palette" is not one of: ${Object.keys(PALETTES[scene.theme]).join(', ')}`);
  }

  if (!TIMES.includes(scene.time)) {
    errors.push('"time" has to be "day" or "night"');
  }

  if (!isGrid(scene.ground, new RegExp(`^[${EMPTY_TILE}${Object.keys(TILES).join('')}]+$`))) {
    errors.push('"ground" needs rows of equal length with known tile letters');
  } else if (Math.max(groundWidth(scene), groundDepth(scene)) > MAX_SIDE) {
    errors.push(`"ground" can have at most ${MAX_SIDE} tiles per side`);
  }

  if (!isGrid(scene.levels, new RegExp(`^[0-${MAX_LEVEL}]+$`)) || scene.levels.length !== scene.ground?.length || scene.levels[0].length !== scene.ground[0]?.length) {
    errors.push('"levels" needs the same rows and columns as "ground"');
  }

  if (!Array.isArray(scene.objects)) {
    return [...errors, '"objects" has to be a list'];
  }

  const ids = scene.objects.map((object) => object?.id);

  if (new Set(ids).size !== ids.length) {
    errors.push('every object needs its own "id"');
  }

  return [...errors, ...scene.objects.flatMap(objectErrors)];
}

// Objects that can be drawn but are badly placed, e.g. "house-1 overlaps tree-2".
export function placementWarnings(scene) {
  return scene.objects.flatMap((object) => {
    const problem = placementProblem(scene, object);

    return problem ? [`${object.id} ${problem}`] : [];
  });
}

export function colorsFor(scene, type) {
  return paletteOf(scene)[colorRoleOf(type)];
}
