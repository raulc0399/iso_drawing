import { arch, ellipse, floorPlane, frontWall, rectangle, screenPlane, sideWall } from '../iso.js';
import { cellNoise } from '../random.js';
import { parasols, people, shrubs } from './city-streets.js';

// Color only, left out of the line drawing.
const FLAT = { hasOutline: false, isClear: true };
const GLINT = { hasOutline: false, isClear: true, opacity: 0.25 };
const FLOOR = 0.78;
const PARAPET = 0.1;
const GOODS_COLORS = [['shirtPink', 'white'], ['shirtBlue', 'parasol'], ['awning', 'hedgeLight'], ['white', 'awning']];

// The two visible walls of an area. from and to are the ends of a wall along its own direction.
function wallsOf({ x, y, w, d }) {
  return [
    { plane: frontWall(y + d), from: x, to: x + w },
    { plane: sideWall(x + w), from: y, to: y + d },
  ];
}

function inset({ x, y, w, d }, margin) {
  return { x: x + margin, y: y + margin, w: w - 2 * margin, d: d - 2 * margin };
}

// Evenly spaced start positions for items of one width between two ends.
function spread(from, to, count, width) {
  const gap = (to - from - count * width) / (count + 1);

  return Array.from({ length: count }, (_, i) => from + gap + i * (width + gap));
}

function gridCells(columns, rows) {
  return rows.flatMap((v) => columns.map((u) => [u, v]));
}

function floorsFrom(z, count, height = FLOOR) {
  return Array.from({ length: count }, (_, i) => z + i * height);
}

/**
 * All windows of one wall: frames, glass, bars and sills are one part each.
 * cells: [u, v] of the lower left corners, or [u, v, width, height] for windows with their own size.
 */
function windows(pen, plane, cells, { width: commonWidth, height: commonHeight, shape = rectangle, trim = 'trim', frame = 'dark', seed = 0 }) {
  const border = 0.035;
  const isLit = (i) => (i * 7 + seed * 3) % 5 < 3;
  const panes = cells.map(([u, v, width = commonWidth, height = commonHeight]) => [u, v, width, height]);
  const glass = (isWanted) => panes.filter((_, i) => isWanted(i)).map((pane) => shape(...pane));

  pen.panels(plane, panes.map(([u, v, width, height]) => shape(u - border, v - border, width + 2 * border, height + 2 * border)), trim);
  pen.panels(plane, glass(isLit), 'window');
  pen.panels(plane, glass((i) => !isLit(i)), 'glassDark');
  pen.panels(plane, panes.map(([u, v, width, height]) => [[u + width * 0.12, v + height * 0.1], [u + width * 0.4, v + height * 0.1], [u + width * 0.88, v + height * 0.72], [u + width * 0.6, v + height * 0.72]]), 'glint', GLINT);
  pen.strokes(plane, panes.flatMap(([u, v, width, height]) => [[[u + width / 2, v], [u + width / 2, v + height]], [[u, v + height * 0.52], [u + width, v + height * 0.52]]]), frame, 0.9);
  pen.panels(plane, panes.map(([u, v, width]) => rectangle(u - 0.07, v - 0.08, width + 0.14, 0.055)), trim);
}

// A few loose bricks, enough to read the wall as brickwork.
function bricks(pen, { plane, from, to }, z, height, seed = 0) {
  const spots = Array.from({ length: 5 }, (_, i) => [from + 0.05 + ((i * 0.37 + seed * 0.23) % 0.86) * (to - from - 0.3), z + 0.06 + ((i * 0.61 + seed * 0.17) % 0.9) * (height - 0.2)]);
  const closedBrick = (u, v) => [...rectangle(u, v, 0.12, 0.05), [u, v]];
  const courses = spots.flatMap(([u, v]) => [closedBrick(u, v), closedBrick(u + 0.12, v), closedBrick(u + 0.06, v + 0.05)]);

  pen.strokes(plane, courses, 'brickDark', 0.7, { opacity: 0.75 });
}

// Ledge around a building with small blocks below it.
function cornice(pen, area, z, color, { overhang = 0.06, height = 0.11, hasBlocks = true } = {}) {
  if (hasBlocks) {
    for (const { plane, from, to } of wallsOf(area)) {
      const count = Math.round((to - from) / 0.15);
      pen.panels(plane, spread(from, to, count, 0.06).map((u) => rectangle(u, z - 0.09, 0.06, 0.09)), color);
    }
  }

  const { x, y, w, d } = inset(area, -overhang);
  pen.box(x, y, z, w, d, height, color);
}

// Narrow ledge between two floors.
function belt(pen, area, z, color) {
  const reach = 0.04;

  for (const { plane, from, to } of wallsOf(area)) {
    pen.panels(plane, [[[from, z + 0.08], [to + reach, z + 0.08], [to + reach, z + 0.08, reach], [from, z + 0.08, reach]]], color, { light: 1 });
    pen.panels(plane, [rectangle(from, z, to - from + reach, 0.08).map((point) => [...point, reach])], color);
  }
}

// Sinks the floor of a flat roof below its rim, so it gets a parapet. Returns the height of the floor.
function sunkenRoof(pen, area, z, color = 'roofFloor') {
  const { x, y, w, d } = inset(area, 0.07);

  pen.top(x, y, z, w, d, 'stoneDark', { light: 0.8 });
  pen.top(x + PARAPET, y + PARAPET, z, w - PARAPET, d - PARAPET, color, { hasOutline: false });

  return z - PARAPET;
}

function waterTower(pen, x, y, z, scale = 1) {
  const radius = 0.24 * scale;
  const legs = 0.26 * scale;
  const tank = 0.42 * scale;
  const foot = radius * 0.7;
  const corners = [[-foot, -foot], [foot, -foot], [-foot, foot], [foot, foot]].map(([dx, dy]) => [x + dx, y + dy]);
  const staves = [-0.7, -0.35, 0, 0.35, 0.7].map((share) => share * radius * Math.sqrt(1.5));
  const hoops = [0.12, 0.3].map((share) => share * scale);

  pen.lines([...corners.map(([px, py]) => [[px, py, z], [px, py, z + legs]]), [[...corners[2], z], [...corners[3], z + legs]], [[...corners[3], z], [...corners[1], z + legs]]], 'dark', 1.4, { isDetail: true });
  pen.cylinder(x, y, z + legs, radius * 1.12, 0.04 * scale, 'woodDark', { isDetail: true });
  pen.cylinder(x, y, z + legs + 0.04 * scale, radius, tank, 'towerWood');
  pen.strokes(screenPlane([x, y, z + legs]), staves.map((u) => {
    const bow = Math.sqrt(1 - (u / (radius * Math.sqrt(1.5))) ** 2) * radius * Math.SQRT1_2;

    return [[u, 0.04 * scale - bow], [u, tank - bow]];
  }), 'dark', 0.5);
  pen.lines(hoops.map((height) => Array.from({ length: 9 }, (_, i) => {
    const angle = -Math.PI / 4 + (Math.PI * i) / 8;

    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle), z + legs + height];
  })), 'dark', 0.8, { isDetail: true });
  pen.cylinder(x, y, z + legs + tank + 0.02, radius * 1.15, 0.2 * scale, 'towerWood', { topR: 0 });
}

function stairHut(pen, x, y, z, color, { w = 0.55, d = 0.5, h = 0.5 } = {}) {
  pen.box(x, y, z, w, d, h, color);
  pen.box(x - 0.03, y - 0.03, z + h, w + 0.06, d + 0.06, 0.06, 'slate');
  pen.panels(frontWall(y + d), [rectangle(x + w * 0.3, z, 0.2, h * 0.78)], 'woodDark');
  pen.panels(sideWall(x + w), [rectangle(y + d * 0.3, z + h * 0.4, d * 0.4, h * 0.32)], 'window');
}

function airConditioners(pen, spots, z) {
  pen.boxes(spots.map(([x, y]) => [x, y, z, 0.24, 0.2, 0.15]), 'metal', { isDetail: true });
  pen.panels(floorPlane(z + 0.15), spots.map(([x, y]) => ellipse(x + 0.12, y + 0.1, 0.07)), 'metalDark');
}

// Planter boxes [x, y, w, d] with a hedge along their longer side. They must not hide each other.
function planters(pen, boxes, z, color = 'hedge') {
  const spots = boxes.flatMap(([x, y, w, d]) => {
    const count = Math.max(1, Math.round(Math.max(w, d) / 0.17));

    return Array.from({ length: count }, (_, i) => {
      const share = (i + 0.5) / count;

      return [w > d ? x + w * share : x + w / 2, d > w ? y + d * share : y + d / 2, z + 0.19, 0.115];
    });
  });

  pen.boxes(boxes.map(([x, y, w, d]) => [x, y, z, w, d, 0.12]), 'wood', { topColor: 'soil', isDetail: true });
  shrubs(pen, spots, color, { isDetail: true });
}

function glassRailing(pen, area, z, height = 0.2) {
  for (const { plane, from, to } of wallsOf(area)) {
    pen.panels(plane, [rectangle(from, z, to - from, height)], 'tealLight', { opacity: 0.5, isClear: true });
    pen.strokes(plane, [[[from, z + height], [to, z + height]]], 'white', 1.2);
  }
}

// Shop windows and a door on the ground floor. The goods inside are simple colored blocks.
function shopFront(pen, { plane, from, to }, { height = 0.6, frame = 'slateDark', door = 0.5, seed = 0 } = {}) {
  const width = to - from;
  const doorWidth = 0.28;
  const doorStart = from + width * door - doorWidth / 2;
  const panes = [[from + 0.08, doorStart - 0.05], [doorStart + doorWidth + 0.05, to - 0.08]].filter(([start, end]) => end - start > 0.15);
  const shelves = [0.15, 0.35].filter((v) => v < height - 0.15);
  const goods = panes.flatMap(([start, end]) => shelves.flatMap((v, row) => Array.from({ length: Math.floor((end - start) / 0.11) }, (_, i) => rectangle(start + 0.03 + i * 0.11, v, 0.07, 0.06 + ((i * 3 + row + seed) % 3) * 0.03))));

  pen.panels(plane, [rectangle(from + 0.03, 0, width - 0.06, height + 0.05)], frame);
  pen.panels(plane, panes.map(([start, end]) => rectangle(start, 0.12, end - start, height - 0.12)), 'window');
  pen.panels(plane, goods.filter((_, i) => i % 3 === 0), GOODS_COLORS[seed % GOODS_COLORS.length][0]);
  pen.panels(plane, goods.filter((_, i) => i % 3 !== 0), GOODS_COLORS[seed % GOODS_COLORS.length][1]);
  pen.panels(plane, [rectangle(doorStart, 0, doorWidth, height)], 'glassDark');
  pen.strokes(plane, [...panes.flatMap(([start, end]) => shelves.map((v) => [[start, v], [end, v]])), ...panes.map(([start, end]) => [[(start + end) / 2, 0.12], [(start + end) / 2, height]]), [[doorStart + doorWidth / 2, 0], [doorStart + doorWidth / 2, height]]], 'dark', 0.8);
}

// Striped cloth that slopes away from the wall, with a scalloped edge.
function awning(pen, { plane, from, to }, z, color, { reach = 0.2, drop = 0.16, stripe = 0.13 } = {}) {
  const count = Math.max(2, Math.round((to - from) / stripe));
  const width = (to - from) / count;
  const starts = Array.from({ length: count }, (_, i) => from + i * width);
  const edgeOf = (start) => [[start + width, z, reach], [start + width, z - 0.05, reach], [start + width / 2, z - 0.08, reach], [start, z - 0.05, reach]];
  const cloth = [[from, z + drop], [to, z + drop], ...starts.toReversed().flatMap(edgeOf), [from, z, reach]];
  const stripes = starts.filter((_, i) => i % 2 === 1).map((start) => [[start, z + drop], [start + width, z + drop], ...edgeOf(start), [start, z, reach]]);

  pen.panels(plane, [cloth], color, { light: 0.97, isDetail: false });
  pen.panels(plane, stripes, 'white', { light: 0.97 });
}

// Sign without words: a colored band with a row of plain shapes.
function signBand(pen, { plane, from, to }, z, color, mark = 'white') {
  const middle = (from + to) / 2;
  const marks = [-0.3, -0.18, -0.06, 0.06, 0.18].map((offset, i) => rectangle(middle + offset, z + 0.05, 0.08, i % 2 ? 0.07 : 0.09));

  pen.panels(plane, [rectangle(from, z, to - from, 0.19)], color, { isDetail: false });
  pen.panels(plane, marks, mark, FLAT);
}

function billboard(pen, { plane, from, to }, z, height, color) {
  pen.panels(plane, [rectangle(from, z, to - from, height)], 'white');
  pen.panels(plane, [rectangle(from + 0.05, z + 0.05, to - from - 0.1, height - 0.1)], color);
  pen.panels(plane, [ellipse(from + (to - from) * 0.36, z + height * 0.5, (to - from) * 0.17)], 'bannerYellow', FLAT);
  pen.panels(plane, [rectangle(from + (to - from) * 0.6, z + height * 0.32, (to - from) * 0.24, height * 0.1), rectangle(from + (to - from) * 0.6, z + height * 0.55, (to - from) * 0.24, height * 0.14)], 'white', FLAT);
}

// Offices behind a glass wall: ceiling lights, desks and people at every floor.
function officeWall(pen, { plane, from, to }, floors, floorHeight, columns, seed) {
  const paneWidth = (to - from) / columns;
  const panes = gridCells(Array.from({ length: columns }, (_, i) => from + i * paneWidth), floors);
  const pick = (count, wanted) => panes.filter((_, i) => Math.floor(cellNoise(i, seed) * 1000 + i) % count === wanted);
  const workers = (count, wanted) => pick(count, wanted).map(([u, v]) => [[u + 0.09, v + 0.07], [u + 0.25, v + 0.07], [u + 0.25, v + 0.34], [u + 0.21, v + 0.39], [u + 0.13, v + 0.39], [u + 0.09, v + 0.34]]);
  const top = floors.at(-1) + floorHeight;

  pen.panels(plane, pick(3, 0).map(([u, v]) => rectangle(u, v, paneWidth, floorHeight)), 'window', FLAT);
  pen.panels(plane, pick(5, 1).map(([u, v]) => rectangle(u, v, paneWidth, floorHeight)), 'tealLight', FLAT);
  pen.panels(plane, pick(7, 2).map(([u, v]) => rectangle(u + 0.05, v + 0.07, paneWidth * 0.5, 0.36)), 'towerWood');
  pen.panels(plane, pick(7, 4).map(([u, v]) => ellipse(u + paneWidth * 0.5, v + 0.24, 0.09, 0.13, 8)), 'hedgeLight');
  pen.panels(plane, workers(7, 0), 'shirtBlue');
  pen.panels(plane, workers(9, 3), 'shirtRed');
  pen.panels(plane, workers(8, 5), 'white');
  pen.panels(plane, [...pick(7, 0), ...pick(9, 3), ...pick(8, 5)].map(([u, v]) => ellipse(u + 0.17, v + 0.43, 0.042, 0.048, 8)), 'skin');
  pen.panels(plane, [...pick(7, 0), ...pick(9, 3)].map(([u, v]) => rectangle(u + 0.05, v + 0.07, paneWidth * 0.8, 0.14)), 'wood');
  pen.panels(plane, floors.slice(0, -1).map((v, i) => [[from + (to - from) * 0.1, v], [from + (to - from) * 0.32, v], [from + (to - from) * 0.52, floors[i + 1]], [from + (to - from) * 0.3, floors[i + 1]]]), 'glint', GLINT);
  pen.panels(plane, floors.map((v) => rectangle(from, v, to - from, 0.07)), 'tealDark');
  pen.strokes(plane, Array.from({ length: columns - 1 }, (_, i) => [[from + (i + 1) * paneWidth, floors[0]], [from + (i + 1) * paneWidth, top]]), 'dark', 0.8);
}

function helipad(pen, x, y, z, radius) {
  const bar = radius * 0.12;

  pen.cylinder(x, y, z, radius * 0.55, 0.2, 'metalDark', { isDetail: true });
  pen.cylinder(x, y, z + 0.2, radius, 0.09, 'white');
  pen.panels(floorPlane(z + 0.29), [ellipse(x, y, radius * 0.86, radius * 0.86, 24)], 'metalDark');
  pen.panels(floorPlane(z + 0.29), [ellipse(x, y, radius * 0.76, radius * 0.76, 24)], 'slate', FLAT);
  pen.panels(floorPlane(z + 0.29), [rectangle(x - radius * 0.4, y - radius * 0.38, bar * 1.6, radius * 0.76), rectangle(x + radius * 0.24, y - radius * 0.38, bar * 1.6, radius * 0.76), rectangle(x - radius * 0.3, y - bar * 0.8, radius * 0.6, bar * 1.6)], 'white');
}

// Balconies as one stack per wall, so a tall building stays light to draw.
function balconies(pen, { plane }, floors, starts, width) {
  const depth = 0.17;
  const isFront = plane.normal[1] === 1;
  const wallAt = isFront ? plane.at([0, 0])[1] : plane.at([0, 0])[0];
  const boxes = gridCells(starts, floors).map(([u, v]) => (isFront ? [u, wallAt, v, width, depth, 0.05] : [wallAt, u, v, depth, width, 0.05]));
  const railing = gridCells(starts, floors).map(([u, v]) => rectangle(u, v + 0.05, width, 0.2).map((point) => [...point, depth]));
  const plants = gridCells(starts, floors).filter((_, i) => i % 3 !== 1);

  pen.boxes(boxes, 'trim', { isDetail: true });
  shrubs(pen, plants.map(([u, v], i) => [...plane.at([u + width * (i % 2 ? 0.3 : 0.68), 0, depth * 0.45]).slice(0, 2), v + 0.18, 0.11]), 'hedge', { isDetail: true });
  pen.panels(plane, railing, 'tealLight', { opacity: 0.55, isClear: true });
}

const GLASS_FLOOR = 0.64;

const ROW_HOUSE_STYLES = [
  { height: 3.52, floors: 2, shape: rectangle, door: 'shirtBlue', trim: 'trim' },
  { height: 3.52, floors: 2, shape: arch, door: 'bannerRed', trim: 'white' },
  { height: 3.72, floors: 2, base: 0.2, shape: rectangle, door: 'hedge', trim: 'white', hasBillboard: true },
];

export const cityBuildings = {
  'glass-tower': {
    label: 'Glass tower',
    size: [3, 3],
    height: 7.9,
    variants: [{ floors: 9, height: 7.25 }, { floors: 10, height: 7.9 }, { floors: 8, height: 6.6 }],
    build(pen, { variant }) {
      const area = { x: 0.14, y: 0.14, w: 2.72, d: 2.72 };
      const lobby = 0.92;
      const floors = floorsFrom(lobby, variant.floors, GLASS_FLOOR);
      const top = lobby + variant.floors * GLASS_FLOOR;

      pen.box(0.04, 0.04, 0, 2.92, 2.92, 0.06, 'stone');
      pen.box(area.x + 0.08, area.y + 0.08, 0.06, area.w - 0.16, area.d - 0.16, lobby - 0.06, 'tealDark');

      for (const { plane, from, to } of wallsOf(inset(area, 0.08))) {
        pen.panels(plane, spread(from, to, 6, 0.36).map((u) => rectangle(u, 0.12, 0.36, 0.6)), 'window');
        pen.panels(plane, [rectangle((from + to) / 2 - 0.3, 0.06, 0.6, 0.58)], 'glassDark');
        pen.strokes(plane, [[[(from + to) / 2, 0.06], [(from + to) / 2, 0.64]]], 'white', 0.9);
      }

      pen.box(area.x, area.y, lobby - 0.16, area.w, area.d, 0.16, 'main');
      pen.box(area.x, area.y, lobby, area.w, area.d, top - lobby, 'tealGlass');
      wallsOf(area).forEach((wall, i) => officeWall(pen, wall, floors, GLASS_FLOOR, 8, i + variant.floors));

      cornice(pen, area, top, 'main', { overhang: 0.03, height: 0.16, hasBlocks: false });
      const roof = sunkenRoof(pen, inset(area, -0.03), top + 0.16, 'slate');
      stairHut(pen, 0.4, 0.4, roof, 'white', { w: 0.7, d: 0.5, h: 0.42 });
      airConditioners(pen, [[1.5, 0.4], [1.9, 0.4], [2.3, 0.4], [0.42, 1.35]], roof);
      helipad(pen, 1.72, 1.72, roof, 0.82);
      people(pen, [[0.52, 2.2, 3, 'waving'], [0.62, 2.55, 1, 'standing'], [1.5, 1.75, 0, 'waving']], roof + 0.05, { hasShadow: false });
    },
  },

  'brick-block': {
    label: 'Brick block',
    size: [2, 2],
    height: 4.35,
    variants: [{ floors: 3, height: 4.35 }, { floors: 2, height: 3.57, shape: arch, hasDeck: true }, { floors: 3, height: 4.35, shape: arch, hasBillboard: true }],
    build(pen, { variant }) {
      const { floors, shape = rectangle, hasBillboard = false, hasDeck = false } = variant;
      const area = { x: 0.14, y: 0.14, w: 1.72, d: 1.72 };
      const base = 0.86;
      const top = base + floors * FLOOR + 0.06;
      const [front, side] = wallsOf(area);
      const rows = floorsFrom(base + 0.22, floors);

      pen.box(area.x, area.y, 0, area.w, area.d, top, 'main');
      shopFront(pen, front, { door: 0.24, seed: floors });
      shopFront(pen, side, { door: 0.75, seed: 2 });
      belt(pen, area, base - 0.12, 'trim');

      bricks(pen, front, base, top - base, floors);
      windows(pen, front.plane, gridCells(spread(front.from, front.to, 3, 0.3), rows), { width: 0.3, height: 0.44, shape, seed: 1 });
      bricks(pen, side, base, top - base, floors + 2);

      if (hasBillboard) {
        windows(pen, side.plane, gridCells(spread(side.from, side.to, 3, 0.3), rows.slice(0, 1)), { width: 0.3, height: 0.44, shape, seed: 2 });
        billboard(pen, { ...side, from: 0.36, to: 1.64 }, base + 1 * FLOOR + 0.2, 1.05, 'awning');
      } else {
        windows(pen, side.plane, gridCells(spread(side.from, side.to, 3, 0.3), rows), { width: 0.3, height: 0.44, shape, seed: 2 });
      }

      cornice(pen, area, top, 'trim');
      const roof = sunkenRoof(pen, inset(area, -0.06), top + 0.11);

      if (hasDeck) {
        pen.panels(floorPlane(roof), [rectangle(0.3, 0.92, 1.06, 0.78)], 'deck');
      } else {
        pen.panels(floorPlane(roof), [rectangle(0.36, 1.02, 0.42, 0.3), rectangle(0.36, 1.42, 0.42, 0.2)], 'glassDark');
      }

      stairHut(pen, 0.32, 0.3, roof, 'main');
      waterTower(pen, 1.38, 0.64, roof, 1.2);

      if (hasDeck) {
        people(pen, [[0.46, 1.06, 4, 'standing'], [0.5, 1.5, 0, 'waving'], [1.2, 1.3, 7, 'standing']], roof, { hasShadow: false });
        parasols(pen, [[0.86, 1.28]], roof, 'awning', { radius: 0.27, height: 0.64 });
      } else {
        airConditioners(pen, [[1.02, 1.16], [1.02, 1.46]], roof);
      }

      planters(pen, [[1.5, 0.98, 0.18, 0.66], [0.3, 1.64, 1.06, 0.13]], roof, 'hedgeLight');
    },
  },

  'roof-garden': {
    label: 'Roof garden',
    size: [2, 2],
    height: 3.75,
    variants: [{ floors: 3, height: 3.75, parasol: 'shirtPink' }, { floors: 2, height: 2.97, parasol: 'parasol' }],
    build(pen, { variant }) {
      const { floors, parasol } = variant;
      const area = { x: 0.12, y: 0.12, w: 1.72, d: 1.72 };
      const base = 0.8;
      const top = base + floors * FLOOR - 0.04;
      const walls = wallsOf(area);

      pen.box(area.x, area.y, 0, area.w, area.d, top, 'main');

      walls.forEach((wall, i) => {
        const columns = spread(wall.from, wall.to, 4, 0.24);

        shopFront(pen, wall, { height: 0.52, door: i ? 0.3 : 0.7, seed: i, frame: 'trim' });
        signBand(pen, wall, 0.6, i ? 'tealDark' : 'awning');
        bricks(pen, wall, base, top - base, i + 4);
        windows(pen, wall.plane, gridCells(columns, floorsFrom(base + 0.17, floors)), { width: 0.24, height: 0.46, trim: 'white', seed: i + floors, shape: arch });
      });

      cornice(pen, area, top, 'trim', { overhang: 0.07 });
      const roof = sunkenRoof(pen, inset(area, -0.07), top + 0.11, 'deck');
      planters(pen, [[0.24, 0.22, 1.4, 0.17], [0.2, 0.44, 0.17, 1.2]], roof);
      stairHut(pen, 0.5, 0.46, roof, 'main', { w: 0.42, d: 0.4, h: 0.44 });
      people(pen, [[1.24, 0.6, 2, 'standing'], [1.5, 0.56, 1, 'waving'], [0.62, 1.1, 0, 'sitting'], [1.05, 1.02, 3, 'sitting'], [0.72, 1.52, 4, 'sitting'], [1.52, 1.02, 5, 'sitting']], roof, { hasShadow: false });
      parasols(pen, [[0.78, 1.28], [1.32, 0.96], [1.32, 1.46]], roof, parasol, { radius: 0.24, height: 0.62 });
      planters(pen, [[1.66, 0.4, 0.15, 1.2], [0.4, 1.66, 1.2, 0.15]], roof, 'hedgeLight');
    },
  },

  'row-house': {
    label: 'Row house',
    size: [1, 2],
    height: 3.72,
    variants: ROW_HOUSE_STYLES,
    build(pen, { variant }) {
      const { floors, base = 0, shape, door, trim, hasBillboard = false } = variant;
      const front = 1.62;
      const back = 0.06;
      const ground = 0.26;
      const eaves = ground + base + (floors + 0.95) * FLOOR;
      const roofTop = eaves + 0.62;
      const slope = 0.3;
      const wall = { plane: frontWall(front), from: 0, to: 1 };
      const rows = floorsFrom(ground + base + 0.86, floors);
      const partyWall = [[back, 0], [front, 0], [front, eaves], [front - slope, roofTop], [back + slope, roofTop], [back, eaves]];
      const slopeAt = (share) => front + 0.02 - slope * share;
      const dormers = [0.13, 0.57];

      pen.box(0, back, 0, 1, front - back, eaves, 'main');
      pen.panels(sideWall(1), [partyWall], 'main', { isDetail: false });
      bricks(pen, { plane: sideWall(1), from: back, to: front }, 0.2, eaves, floors + base * 10);

      if (hasBillboard) {
        billboard(pen, { plane: sideWall(1), from: 0.3, to: 1.4 }, 1.5, 0.95, 'tealDark');
      }

      windows(pen, wall.plane, gridCells(spread(0, 1, 2, 0.26), rows), { width: 0.26, height: 0.48, shape, trim, seed: floors + base * 10 });
      windows(pen, wall.plane, [[0.6, ground + 0.24]], { width: 0.26, height: 0.46, shape, trim });
      pen.panels(wall.plane, [shape(0.1, ground, 0.34, 0.74)], trim);
      pen.panels(wall.plane, [shape(0.14, ground, 0.26, 0.68)], door);
      pen.panels(wall.plane, [rectangle(0.18, ground + 0.1, 0.18, 0.2)], 'dark', { opacity: 0.35 });
      pen.panels(wall.plane, [rectangle(0.18, ground + 0.4, 0.18, 0.12)], 'lamp');
      pen.panels(wall.plane, [rectangle(0.6, 0.05, 0.26, 0.13)], 'window');

      pen.box(0, front, eaves - 0.1, 1, 0.07, 0.12, trim);
      pen.panels(wall.plane, spread(0, 1, 7, 0.05).map((u) => rectangle(u, eaves - 0.19, 0.05, 0.09)), trim);
      pen.face([[0, front + 0.02, eaves + 0.02], [1, front + 0.02, eaves + 0.02], [1, slopeAt(1), roofTop], [0, slopeAt(1), roofTop]], [0, 0.9, 0.44], 'slate');
      pen.lines([0.25, 0.5, 0.75].map((share) => [[0, slopeAt(share), eaves + 0.62 * share], [1, slopeAt(share), eaves + 0.62 * share]]), 'slateDark', 0.7, { isDetail: true });
      pen.top(0, back + slope, roofTop, 1, front - 2 * slope - back + 0.02, 'slateDark', { isDetail: false });
      pen.boxes(dormers.map((x) => [x, front - 0.2, eaves + 0.1, 0.3, 0.19, 0.34]), 'white', { topColor: 'slate', isDetail: true });
      pen.panels(frontWall(front - 0.01), dormers.map((x) => rectangle(x + 0.05, eaves + 0.14, 0.2, 0.25)), 'window');
      pen.box(0.12, 0.5, roofTop, 0.22, 0.4, 0.24, 'brick');
      pen.boxes([[0.16, 0.54, roofTop + 0.24, 0.12, 0.1, 0.1], [0.16, 0.74, roofTop + 0.24, 0.12, 0.1, 0.1]], 'brickDark', { isDetail: true });

      pen.boxes([0, 1, 2].map((step) => [0.08, front + step * 0.1, 0, 0.4, 0.1, ground - step * 0.08]), 'stone', { isDetail: true });
      pen.lines([0.08, 0.48].map((x) => [[x, front + 0.02, ground], [x, front + 0.02, ground + 0.24], [x, front + 0.3, 0.32], [x, front + 0.3, 0]]), 'dark', 1.1, { isDetail: true });
      pen.boxes([[0.6, front + 0.05, 0, 0.32, 0.2, 0.1]], 'stone', { topColor: 'soil', isDetail: true });
      shrubs(pen, [[0.68, front + 0.14, 0.17, 0.11], [0.84, front + 0.14, 0.17, 0.11]], 'hedge', { isDetail: true });
    },
  },

  'corner-shop': {
    label: 'Corner shop',
    size: [2, 2],
    height: 3.05,
    variants: [{ floors: 2, height: 3.05, awning: 'hedge' }, { floors: 1, height: 2.27, awning: 'awning' }],
    build(pen, { variant }) {
      const { floors, awning: cloth } = variant;
      const area = { x: 0.1, y: 0.1, w: 1.64, d: 1.64 };
      const base = 1.02;
      const top = base + floors * FLOOR - 0.06;
      const walls = wallsOf(area);

      pen.box(area.x, area.y, 0, area.w, area.d, top, 'main');

      walls.forEach((wall, i) => {
        shopFront(pen, wall, { height: 0.62, door: i ? 0.8 : 0.78, seed: i + 1, frame: 'white' });
        signBand(pen, wall, 0.82, cloth, 'bannerYellow');
        bricks(pen, wall, base, top - base, i + 1);
        windows(pen, wall.plane, gridCells(spread(wall.from, wall.to, 3, 0.32), floorsFrom(base + 0.17, floors)), { width: 0.32, height: 0.4, trim: 'white', seed: i });
        awning(pen, wall, 0.64, cloth);
      });

      pen.boxes([[0.2, 1.76, 0, 0.36, 0.14, 0.16], [0.62, 1.76, 0, 0.36, 0.14, 0.16]], 'wood', { isDetail: true });
      pen.panels(floorPlane(0.17), [0.26, 0.36, 0.46].map((x) => ellipse(x, 1.83, 0.05)), 'shirtYellow');
      pen.panels(floorPlane(0.17), [0.68, 0.78, 0.88].map((x) => ellipse(x, 1.83, 0.05)), 'awning');

      cornice(pen, area, top, 'trim');
      const roof = sunkenRoof(pen, inset(area, -0.06), top + 0.11);
      pen.panels(floorPlane(roof), [rectangle(1.02, 0.98, 0.4, 0.26)], 'glassDark');
      stairHut(pen, 0.3, 0.28, roof, 'main', { w: 0.6, d: 0.46, h: 0.42 });
      airConditioners(pen, [[1.2, 0.36], [1.2, 0.72]], roof);
      planters(pen, [[0.34, 1.36, 0.9, 0.2]], roof);
      people(pen, [[0.62, 1.1, floors, 'waving'], [1.44, 1.4, floors + 2, 'standing']], roof, { hasShadow: false });
    },
  },

  scaffolding: {
    label: 'Building under scaffolding',
    size: [2, 2],
    height: 3.85,
    build(pen) {
      const area = { x: 0.1, y: 0.1, w: 1.56, d: 1.56 };
      const floors = 4;
      const top = floors * FLOOR + 0.1;
      const reach = 0.24;
      const levels = floorsFrom(0.72, 4);
      const height = 3.42;

      pen.box(area.x, area.y, 0, area.w, area.d, top, 'main');

      wallsOf(area).forEach((wall, i) => {
        bricks(pen, wall, 0, top, i + 6);
        windows(pen, wall.plane, gridCells(spread(wall.from, wall.to, 3, 0.28), floorsFrom(0.2, floors)), { width: 0.28, height: 0.42, seed: i + 3 });
      });

      sunkenRoof(pen, area, top);
      pen.boxes([[0.3, 0.4, top - PARAPET, 0.5, 0.26, 0.14], [0.3, 0.8, top - PARAPET, 0.3, 0.3, 0.2]], 'brick', { isDetail: true });
      people(pen, [[1.1, 0.7, 2, 'waving']], top - PARAPET, { hasShadow: false });

      wallsOf(area).forEach((wall, i) => {
        const { plane, from } = wall;
        const to = wall.to + reach;
        const columns = [0, 1, 2, 3, 4].map((step) => from + ((to - from) * step) / 4);
        const boards = levels.map((v) => [[from, v], [to, v], [to, v, reach], [from, v, reach]]);
        const crew = levels.slice(0, 3).map((v, level) => [...plane.at([from + 0.3 + ((level * 0.55 + i * 0.4) % 1.2), 0, reach * 0.5]).slice(0, 2), v, level + i]);

        pen.panels(plane, boards, 'deck', { light: 1, isDetail: false });
        crew.forEach(([x, y, v, look]) => people(pen, [[x, y, look, look % 2 ? 'waving' : 'standing']], v, { hasShadow: false }));
        pen.panels(plane, levels.map((v) => rectangle(from, v - 0.05, to - from, 0.05).map((point) => [...point, reach])), 'woodDark');
        pen.panels(plane, [rectangle(columns[2], levels[1], columns[4] - columns[2], FLOOR).map((point) => [...point, reach])], i ? 'hedgeLight' : 'shirtBlue', { opacity: 0.55, isClear: true });

        const poles = [
          ...columns.map((u) => [[u, 0, reach], [u, height, reach]]),
          ...levels.map((v) => [[from, v + 0.26, reach], [to, v + 0.26, reach]]),
          [[columns[0], levels[0], reach], [columns[1], levels[1], reach]],
          [[columns[3], levels[2], reach], [columns[4], levels[3], reach]],
          [[columns[1], levels[2], reach], [columns[0], levels[1], reach]],
        ];
        pen.strokes(plane, poles, 'dark', 2.4, { isDetail: false });
        pen.strokes(plane, poles, 'scaffold', 1.3, { isDetail: false });
      });
    },
  },

  apartments: {
    label: 'Apartment tower',
    size: [2, 3],
    height: 6.8,
    variants: [
      { floors: 7, height: 6.8, hasBalconies: true, roof: 'hedgeLight', parasol: 'parasol' },
      { floors: 5, height: 5.36, roof: 'water' },
      { floors: 6, height: 6.08, hasBalconies: true, roof: 'deck', parasol: 'shirtPink' },
      { floors: 4, height: 4.64, roof: 'hedgeLight', parasol: 'shirtBlue' },
    ],
    build(pen, { variant }) {
      const { floors, hasBalconies = false, roof: roofColor, parasol } = variant;
      const area = { x: 0.1, y: 0.1, w: 1.7, d: 2.7 };
      const floorHeight = 0.72;
      const base = 0.86;
      const top = base + floors * floorHeight;
      const rows = floorsFrom(base, floors, floorHeight);
      const [front, side] = wallsOf(area);

      pen.box(area.x, area.y, 0, area.w, area.d, top, 'main');
      shopFront(pen, front, { door: 0.5, frame: 'trim' });
      shopFront(pen, side, { door: 0.2, frame: 'trim', seed: 3 });
      signBand(pen, front, 0.66, 'slateDark', 'bannerYellow');

      const layouts = [
        { wall: front, balconyStarts: [0.2, 1.14], balconyWidth: 0.56, windowStarts: [0.86], columns: 3 },
        { wall: side, balconyStarts: [0.24, 1.98], balconyWidth: 0.66, windowStarts: [1.02, 1.42, 1.72], columns: 5 },
      ];

      layouts.forEach(({ wall, balconyStarts, balconyWidth, windowStarts, columns }, i) => {
        pen.panels(wall.plane, rows.map((v) => rectangle(wall.from, v - 0.03, wall.to - wall.from, 0.05)), 'trim');

        if (!hasBalconies) {
          windows(pen, wall.plane, gridCells(spread(wall.from, wall.to, columns, 0.3), rows.map((v) => v + 0.16)), { width: 0.3, height: 0.42, seed: i + floors });

          return;
        }

        windows(pen, wall.plane, [
          ...gridCells(windowStarts, rows.map((v) => v + 0.2)),
          ...gridCells(balconyStarts.map((u) => u + 0.06), rows.map((v) => v + 0.06)).map(([u, v]) => [u, v, balconyWidth - 0.12, 0.52]),
        ], { width: 0.2, height: 0.36, trim: 'white', seed: i });
        balconies(pen, wall, rows, balconyStarts, balconyWidth);
      });

      cornice(pen, area, top, 'trim', { overhang: 0.06 });
      const roof = sunkenRoof(pen, inset(area, -0.06), top + 0.11);
      stairHut(pen, 0.34, 0.34, roof, 'main', { w: 0.6, d: 0.6, h: 0.5 });
      waterTower(pen, 1.36, 0.62, roof, 0.95);

      if (roofColor === 'water') {
        pen.panels(floorPlane(roof), [rectangle(0.4, 1.2, 0.86, 1.14)], 'white');
        pen.panels(floorPlane(roof), [rectangle(0.48, 1.28, 0.7, 0.98)], roofColor);
        people(pen, [[1.42, 1.5, 6, 'standing'], [1.42, 2.1, 9, 'waving']], roof, { hasShadow: false });
      } else {
        pen.panels(floorPlane(roof), [rectangle(0.36, 1.2, 1.22, 1.12)], roofColor);
        people(pen, [[1.3, 1.5, 0, 'waving']], roof, { hasShadow: false });
        parasols(pen, [[0.7, 1.56], [1.2, 2]], roof, parasol, { radius: 0.24, height: 0.6 });
      }

      planters(pen, [[0.3, 2.46, 1.3, 0.19]], roof);
    },
  },

  'rooftop-bar': {
    label: 'Rooftop bar',
    size: [2, 2],
    height: 2.4,
    variants: [{ floors: 1, height: 2.4, cloth: 'awning', parasol: 'parasol' }, { floors: 1, height: 2.4, cloth: 'tealDark', parasol: 'bannerRed' }],
    build(pen, { variant }) {
      const { floors, cloth, parasol } = variant;
      const area = { x: 0.1, y: 0.1, w: 1.64, d: 1.64 };
      const base = 0.96;
      const top = base + floors * FLOOR - 0.08;
      const terrace = inset(area, -0.02);
      const lights = [[0.2, 0.2], [1.68, 0.2], [1.68, 1.68], [0.2, 1.68]];

      pen.box(area.x, area.y, 0, area.w, area.d, top, 'main');

      wallsOf(area).forEach((wall, i) => {
        shopFront(pen, wall, { height: 0.6, door: 0.5, seed: i + 2, frame: 'woodDark' });
        bricks(pen, wall, base, top - base, i + 3);
        windows(pen, wall.plane, gridCells(spread(wall.from, wall.to, 4, 0.26), [base + 0.12]), { width: 0.26, height: 0.42, seed: i + 1 });
        awning(pen, wall, 0.62, cloth, { drop: 0.24, stripe: 0.2 });
      });

      cornice(pen, area, top, 'trim', { height: 0.09 });
      const roof = sunkenRoof(pen, inset(area, -0.06), top + 0.09, 'deck');
      stairHut(pen, 0.24, 0.24, roof, 'main', { w: 0.5, d: 0.44, h: 0.46 });
      pen.boxes([[0.92, 0.28, roof, 0.68, 0.18, 0.24]], 'woodDark', { topColor: 'wood', isDetail: true });
      people(pen, [[0.98, 0.62, 1, 'standing'], [1.2, 0.56, 4, 'waving'], [1.46, 0.6, 2, 'standing'], [0.36, 0.98, 3, 'sitting'], [0.72, 0.92, 0, 'sitting'], [1.1, 1.06, 5, 'sitting'], [0.5, 1.5, 4, 'sitting'], [0.98, 1.54, 1, 'sitting']], roof, { hasShadow: false });
      parasols(pen, [[0.5, 1.2], [1.38, 0.96], [0.92, 1.4], [1.44, 1.46]], roof, parasol, { radius: 0.23, height: 0.6 });
      glassRailing(pen, terrace, roof + PARAPET);
      pen.lines(lights.map(([x, y]) => [[x, y, roof], [x, y, roof + 0.72]]), 'dark', 1.1, { isDetail: true });
      pen.lines(lights.map((point, i) => {
        const next = lights[(i + 1) % lights.length];

        return [[...point, roof + 0.72], [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2, roof + 0.6], [...next, roof + 0.72]];
      }), 'dark', 0.7, { isDetail: true });
      pen.faces(lights.flatMap((point, i) => [0.2, 0.5, 0.8].map((share) => {
        const next = lights[(i + 1) % lights.length];
        const bulb = [point[0] + (next[0] - point[0]) * share, point[1] + (next[1] - point[1]) * share, roof + 0.72 - 0.24 * Math.min(share, 1 - share)];

        return ellipse(0, -0.03, 0.03, 0.035, 6).map(screenPlane(bulb).at);
      })), [0, 0, 1], 'lamp', { isDetail: true });
      pen.glow(0.95, 0.95, roof + 0.5, 1.8);
    },
  },
};
