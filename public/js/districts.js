import { countAllowed, placeObjects } from './placing.js';
import { cellsOf } from './scene.js';

const DISTRICT_SIDE = 8;
const CENTER_SHIFT = 2.5;
const MIN_DENSITY = 0.75;
const MAX_DENSITY = 1.2;

function centersFor(random, area) {
  const columns = Math.max(1, Math.round(area.w / DISTRICT_SIDE));
  const rows = Math.max(1, Math.round(area.d / DISTRICT_SIDE));
  const shift = () => (random.next() * 2 - 1) * CENTER_SHIFT;

  return cellsOf({ x: 0, y: 0, w: columns, d: rows }).map(([column, row]) => ({
    column,
    row,
    x: area.x + ((column + 0.5) * area.w) / columns + shift(),
    y: area.y + ((row + 0.5) * area.d) / rows + shift(),
  }));
}

// Every tile belongs to its nearest center. The shifted centers give borders without straight seams.
function divide(random, area) {
  const districts = centersFor(random, area).map((center) => ({ ...center, cells: [] }));
  const distance = (center, x, y) => (center.x - x) ** 2 + (center.y - y) ** 2;

  for (const [x, y] of cellsOf(area)) {
    const nearest = districts.reduce((best, district) => (distance(district, x, y) < distance(best, x, y) ? district : best));
    nearest.cells.push([x, y]);
  }

  return districts.filter(({ cells }) => cells.length > 0);
}

// Neighboring districts get different kinds of objects when there are enough kinds.
function pickKinds(random, districts, kinds) {
  const picked = [];

  for (const { column, row } of districts) {
    const neighborKinds = picked.filter((other) => Math.abs(other.column - column) <= 1 && Math.abs(other.row - row) <= 1).map(({ kind }) => kind);
    const otherKinds = kinds.filter((kind) => !neighborKinds.includes(kind));
    picked.push({ column, row, kind: random.pick(otherKinds.length ? otherKinds : kinds) });
  }

  return picked.map(({ kind }) => kind);
}

// Fills an area in districts of about 8x8 tiles, each with its own mix of objects and density.
export function placeInDistricts(scene, random, kinds, area, occupancy) {
  const districts = divide(random, area);
  const pickedKinds = pickKinds(random, districts, kinds);

  return districts.reduce((filled, { cells }, i) => placeObjects(filled, random, pickedKinds[i], {
    cells,
    reach: DISTRICT_SIDE * 2,
    occupancy,
    density: MIN_DENSITY + random.next() * (MAX_DENSITY - MIN_DENSITY),
    countCells: (type, { on }) => countAllowed(filled, cells, type, on),
  }), scene);
}
