import { ellipse, floorPlane, frontWall, rectangle, screenPlane, sideWall } from '../iso.js';

// Color only, left out of the line drawing.
const FLAT = { hasOutline: false, isClear: true };
const SHADOW = { kind: 'shadow' };

// Clothes, skin, hair and extras of the people. A look is the index into this list.
const LOOKS = [
  { top: 'shirtRed', legs: 'jeans', skin: 'skin', hair: 'hair' },
  { top: 'shirtBlue', legs: 'trousers', skin: 'skinDark', hair: 'dark' },
  { top: 'shirtYellow', legs: 'jeans', skin: 'skin', hair: 'hair' },
  { top: 'white', legs: 'trousers', skin: 'skinDark', hair: 'dark' },
  { top: 'shirtPink', legs: 'jeans', skin: 'skin', hair: 'hairLight', hasLongHair: true, hasBag: true },
  { top: 'shirtGreen', legs: 'trousers', skin: 'skin', hair: 'hairLight' },
  { top: 'shirtRed', legs: 'skin', skin: 'skin', hair: 'dark', hasLongHair: true, hasSkirt: true },
  { top: 'shirtBlue', legs: 'trousers', skin: 'skin', hair: 'shirtRed', hasHat: true, hasBag: true },
  { top: 'white', legs: 'skinDark', skin: 'skinDark', hair: 'dark', hasSkirt: true, hasBag: true },
  { top: 'shirtYellow', legs: 'jeans', skin: 'skinDark', hair: 'shirtBlue', hasHat: true },
];

const WALKING_LEGS = [
  [[-0.055, 0.28], [0.005, 0.28], [-0.035, 0.12], [-0.06, 0], [-0.12, 0], [-0.085, 0.13]],
  [[-0.005, 0.28], [0.055, 0.28], [0.08, 0.13], [0.125, 0], [0.065, 0], [0.035, 0.12]],
];
const STANDING_LEGS = [
  [[-0.055, 0.28], [0, 0.28], [-0.005, 0], [-0.06, 0]],
  [[0, 0.28], [0.055, 0.28], [0.06, 0], [0.005, 0]],
];
const SITTING_LEGS = [
  [[-0.055, 0.26], [0.05, 0.26], [0.1, 0.18], [0.1, 0.03], [0.045, 0.03], [0.04, 0.14], [-0.055, 0.17]],
];
const TORSO = [[-0.06, 0.48], [0.06, 0.48], [0.115, 0.31], [0.08, 0.29], [0.055, 0.37], [0.06, 0.25], [-0.06, 0.25], [-0.055, 0.37], [-0.08, 0.29], [-0.115, 0.31]];
const WAVING_TORSO = [[-0.06, 0.47], [-0.13, 0.63], [-0.095, 0.65], [-0.02, 0.5], [0.06, 0.48], [0.115, 0.31], [0.08, 0.29], [0.055, 0.37], [0.06, 0.25], [-0.06, 0.25]];
const HEAD = ellipse(0, 0.535, 0.05, 0.057, 10);
const HAIR = [[-0.058, 0.5], [-0.062, 0.56], [-0.035, 0.605], [0.02, 0.61], [0.058, 0.575], [0.052, 0.55], [0, 0.57], [-0.028, 0.53], [-0.03, 0.49]];

const LONG_HAIR = [[-0.07, 0.4], [-0.07, 0.56], [-0.035, 0.61], [0.02, 0.61], [0.058, 0.575], [0.052, 0.55], [0, 0.57], [-0.02, 0.53], [-0.02, 0.4]];
const HAT = [[-0.06, 0.56], [-0.055, 0.6], [-0.02, 0.63], [0.03, 0.625], [0.055, 0.59], [0.095, 0.575], [0.095, 0.56]];
const SKIRT = [[-0.06, 0.32], [0.06, 0.32], [0.1, 0.15], [-0.1, 0.15]];
const BAG = [[0.07, 0.16], [0.15, 0.16], [0.145, 0.27], [0.11, 0.31], [0.075, 0.27]];

// Too small for the main shapes of a drawing, also when the people themselves are main shapes.
const DETAIL_LAYERS = ['hair', 'bag'];

const POSES = {
  walking: { legs: WALKING_LEGS, torso: TORSO },
  standing: { legs: STANDING_LEGS, torso: TORSO },
  waving: { legs: STANDING_LEGS, torso: WAVING_TORSO },
  sitting: { legs: SITTING_LEGS, torso: TORSO, drop: 0.06 },
};

function hairOf({ hasHat, hasLongHair }) {
  if (hasHat) {
    return HAT;
  }

  return hasLongHair ? LONG_HAIR : HAIR;
}

function groupByColor(shapes) {
  const groups = new Map();

  for (const { color, points } of shapes) {
    groups.set(color, [...(groups.get(color) ?? []), points]);
  }

  return groups;
}

/**
 * People as one part per color, however many there are.
 * spots: [x, y, look, pose]. People must not hide each other, so keep them apart.
 */
export function people(pen, spots, z = 0, { hasShadow = true, ...options } = {}) {
  const { normal } = screenPlane([0, 0, 0]);
  const layers = { legs: [], top: [], skin: [], hair: [], bag: [] };

  for (const [x, y, look, pose = 'standing'] of spots) {
    const { legs, torso, drop = 0 } = POSES[pose];
    const { at } = screenPlane([x, y, z - drop]);
    const colors = LOOKS[look % LOOKS.length];
    const add = (layer, shape, color = colors[layer]) => layers[layer].push({ color, points: shape.map(at) });

    legs.forEach((leg) => add('legs', leg));
    add('top', torso);
    add('skin', HEAD);
    add('hair', hairOf(colors));

    if (colors.hasSkirt && pose !== 'sitting') {
      add('top', SKIRT);
    }

    if (colors.hasBag && pose !== 'sitting') {
      add('bag', BAG, 'woodDark');
    }
  }

  if (hasShadow) {
    pen.panels(floorPlane(z), spots.map(([x, y]) => ellipse(x + 0.03, y - 0.03, 0.12, 0.09, 8)), 'shadow', SHADOW);
  }

  for (const [layer, shapes] of Object.entries(layers)) {
    for (const [color, polygons] of groupByColor(shapes)) {
      pen.faces(polygons, normal, color, { isDetail: true, light: 1, ...options, ...(DETAIL_LAYERS.includes(layer) && { isDetail: true }) });
    }
  }
}

// Outline with round bumps, in [u, v] points around its center.
function leafShape(radius, bumps, turn) {
  const steps = bumps * 4;

  return Array.from({ length: steps }, (_, i) => {
    const angle = turn + (2 * Math.PI * i) / steps;
    const reach = radius * (0.84 + 0.16 * Math.abs(Math.sin((angle - turn) * bumps * 0.5)));

    return [reach * Math.cos(angle), reach * Math.sin(angle)];
  });
}

/**
 * Leafy balls in two parts, e.g. a hedge or the plants of a roof garden.
 * spots: [x, y, z, radius], back to front.
 */
export function shrubs(pen, spots, color, options) {
  const { normal } = screenPlane([0, 0, 0]);
  const outlines = spots.map(([x, y, z, radius], i) => leafShape(radius, radius > 0.25 ? 9 : 6, i).map(screenPlane([x, y, z]).at));
  const shades = spots.map(([x, y, z, radius]) => {
    const curve = Array.from({ length: 7 }, (_, i) => -Math.PI * 0.72 + (i * Math.PI * 0.95) / 6);
    const outer = curve.map((angle) => [radius * 0.84 * Math.cos(angle), radius * 0.84 * Math.sin(angle)]);
    const inner = curve.map((angle) => [radius * (0.5 * Math.cos(angle) - 0.06), radius * (0.5 * Math.sin(angle) + 0.1)]);

    return [...outer, ...inner.reverse()].map(screenPlane([x, y, z]).at);
  });

  pen.faces(outlines, normal, color, { light: 1, ...options });
  pen.faces(shades, normal, color, { light: 0.74, isRoundShadow: true, ...options, hasOutline: false });
}

/**
 * Parasols with a table below each, drawn as a few parts for all of them.
 * spots: [x, y]. The canopies must not hide each other.
 */
export function parasols(pen, spots, z, color, { radius = 0.3, height = 0.78, hasTables = true, ...options } = {}) {
  const segments = 8;
  const rise = 0.17;
  const { normal } = screenPlane([0, 0, 0]);
  const segmentsOf = (isStripe) => spots.flatMap(([x, y]) => {
    const corner = (i) => [x + radius * Math.cos((2 * Math.PI * i) / segments), y + radius * Math.sin((2 * Math.PI * i) / segments), z + height - rise];

    // The segments at the back are hidden behind the ones in front, so they go first.
    return [5, 4, 6, 3, 7, 2, 0, 1].filter((i) => i % 2 === Number(isStripe)).map((i) => [corner(i), corner(i + 1), [x, y, z + height]]);
  });

  if (hasTables) {
    pen.faces(spots.map(([x, y]) => ellipse(x, y, radius * 0.6).map(([px, py]) => [px, py, z + 0.24])), [0, 0, 1], 'white', { isDetail: true, ...options });
  }

  pen.lines(spots.map(([x, y]) => [[x, y, z], [x, y, z + height]]), 'dark', 1.3, { isDetail: true, ...options });
  pen.faces(segmentsOf(false), normal, color, { isDetail: true, light: 1, ...options });
  pen.faces(segmentsOf(true), normal, 'white', { isDetail: true, light: 1, ...options });
}

/**
 * Vehicles are drawn along x. When one drives away from the viewer, its shapes are mirrored on its length,
 * so the front is at the far end.
 */
function direction(length, isAway) {
  const x = (value) => (isAway ? length - value : value);

  return {
    contour: (points) => (isAway ? points.map(([px, pz]) => [length - px, pz]).reverse() : points),
    shapes: (list) => list.map((shape) => shape.map(([u, v]) => [x(u), v])),
    start: (from, size) => (isAway ? length - from - size : from),
  };
}

function vehicleShadow(pen, x, y, w, d) {
  pen.top(x, y, 0, w, d, 'shadow', SHADOW);
  pen.top(x + 0.06, y + 0.06, 0, w - 0.12, d - 0.04, 'shadow', SHADOW);
}

function wheels(pen, centers, y, radius) {
  const plane = frontWall(y);

  pen.panels(plane, centers.map((x) => ellipse(x, radius, radius)), 'tire', { isDetail: false });
  pen.panels(plane, centers.map((x) => ellipse(x, radius, radius * 0.52)), 'chrome');
}

// Lights and plate at the end of a vehicle that points to the viewer.
function vehicleEnd(pen, x, y, d, z, isAway) {
  const plane = sideWall(x);
  const lamp = 0.14;

  pen.panels(plane, [rectangle(y + 0.04, z, lamp, 0.09), rectangle(y + d - 0.04 - lamp, z, lamp, 0.09)], isAway ? 'tailLight' : 'lamp', { light: 1 });
  pen.panels(plane, [rectangle(y + d / 2 - 0.13, z - 0.02, 0.26, 0.09)], isAway ? 'white' : 'dark');

  if (!isAway) {
    pen.glow(x, y + 0.1, z + 0.05, 0.4);
    pen.glow(x, y + d - 0.1, z + 0.05, 0.4);
  }
}

const CAR_LENGTH = 2;
const CAR_BACK = 0.17;
const CAR_WIDTH = 0.66;

// [x, z] points from the rear to the front, and the windows on the side as [u, v] shapes.
const CAR_SHAPES = {
  sedan: {
    contour: [[0.1, 0.1], [0.1, 0.36], [0.4, 0.4], [0.58, 0.63], [1.16, 0.63], [1.42, 0.39], [1.86, 0.34], [1.92, 0.1]],
    windows: [[[0.47, 0.41], [0.62, 0.59], [0.84, 0.59], [0.84, 0.41]], [[0.9, 0.41], [0.9, 0.59], [1.13, 0.59], [1.32, 0.41]]],
    windshields: [2, 4],
  },
  van: {
    contour: [[0.1, 0.1], [0.12, 0.44], [0.2, 0.74], [1.24, 0.74], [1.5, 0.44], [1.88, 0.37], [1.92, 0.1]],
    windows: [[[0.2, 0.45], [0.26, 0.69], [0.52, 0.69], [0.52, 0.45]], [[0.58, 0.45], [0.58, 0.69], [0.88, 0.69], [0.88, 0.45]], [[0.94, 0.45], [0.94, 0.69], [1.2, 0.69], [1.4, 0.45]]],
    windshields: [1, 3],
  },
  hatchback: {
    contour: [[0.22, 0.1], [0.2, 0.38], [0.42, 0.66], [1.1, 0.66], [1.38, 0.41], [1.76, 0.35], [1.82, 0.1]],
    windows: [[[0.32, 0.42], [0.46, 0.62], [0.74, 0.62], [0.74, 0.42]], [[0.8, 0.42], [0.8, 0.62], [1.07, 0.62], [1.28, 0.42]]],
    windshields: [1, 3],
  },
};

// Glass on the sloped face between two contour points, with a margin all around.
function windshield(pen, [startX, startZ], [endX, endZ], y, d) {
  const margin = 0.07;
  const at = (share, py) => [startX + (endX - startX) * share, py, startZ + (endZ - startZ) * share];
  const glass = [at(0.1, y + margin), at(0.9, y + margin), at(0.9, y + d - margin), at(0.1, y + d - margin)];

  pen.face(glass, [startZ - endZ, 0, endX - startX], 'carGlass', { isDetail: true, light: 0.95 });
}

function carBody(pen, { contour, windows, windshields }, color, isAway) {
  const { contour: turned, shapes } = direction(CAR_LENGTH, isAway);
  const outline = turned(contour);
  const front = CAR_BACK + CAR_WIDTH;
  const end = outline.at(-1)[0];

  vehicleShadow(pen, 0.08, 0.1, CAR_LENGTH - 0.14, 0.84);
  pen.extrude(outline, CAR_BACK, CAR_WIDTH, color);

  for (const index of windshields) {
    const [a, b] = [contour[index], contour[index + 1]];
    const [start, stop] = turned([a, b]);
    windshield(pen, start, stop, CAR_BACK, CAR_WIDTH);
  }

  pen.panels(frontWall(front), shapes(windows), 'carGlass');
  pen.strokes(frontWall(front), shapes([[[0.87, 0.16], [0.87, 0.41]], [[1.36, 0.18], [1.33, 0.38]], [[0.93, 0.34], [1.02, 0.34]], [[0.7, 0.16], [1.3, 0.16]]]), 'dark', 0.6);
  wheels(pen, [0.48, 1.52].map((x) => (isAway ? CAR_LENGTH - x : x)), front, 0.15);
  vehicleEnd(pen, end - 0.02, CAR_BACK, CAR_WIDTH, 0.2, isAway);
}

const BUS_LENGTH = 3;

function busBody(pen, isAway) {
  const { shapes, start } = direction(BUS_LENGTH, isAway);
  const [back, width, front] = [0.13, 0.74, 0.87];
  const windows = [0.2, 0.55, 0.9, 1.25, 1.95, 2.3];
  const doors = [1.6, 2.62];

  vehicleShadow(pen, 0.06, 0.06, BUS_LENGTH - 0.1, 0.9);
  pen.box(0.1, back, 0.1, 2.8, width, 0.34, 'main');
  pen.box(0.1, back, 0.44, 2.8, width, 0.46, 'white', { topColor: 'white' });
  pen.boxes([[start(0.5, 0.5), 0.32, 0.9, 0.5, 0.36, 0.07], [start(1.7, 0.4), 0.32, 0.9, 0.4, 0.36, 0.07]], 'chrome', { isDetail: true });
  pen.panels(frontWall(front), shapes(windows.map((x) => rectangle(x, 0.48, 0.31, 0.3))), 'window');
  pen.panels(frontWall(front), shapes(doors.map((x) => rectangle(x, 0.15, 0.26, 0.65))), 'glassDark');
  pen.strokes(frontWall(front), shapes(doors.map((x) => [[x + 0.13, 0.15], [x + 0.13, 0.8]])), 'dark', 0.6);
  pen.panels(frontWall(front), shapes([rectangle(0.12, 0.34, 1.44, 0.05), rectangle(1.9, 0.34, 0.68, 0.05)]), 'white', FLAT);
  wheels(pen, [0.55, 2.25].map((x) => start(x, 0)), front, 0.16);
  pen.panels(sideWall(2.9), [rectangle(back + 0.06, 0.46, width - 0.12, 0.34)], 'carGlass');
  pen.panels(sideWall(2.9), [rectangle(back + 0.12, 0.81, width - 0.24, 0.07)], 'lamp');
  vehicleEnd(pen, 2.9, back, width, 0.2, isAway);
}

const TRUCK_LENGTH = 3;
const TRUCK_CAB = [[2.08, 0.14], [2.08, 0.92], [2.5, 0.92], [2.66, 0.55], [2.9, 0.5], [2.92, 0.14]];

function truckBody(pen, isAway) {
  const { contour, shapes, start } = direction(TRUCK_LENGTH, isAway);
  const [back, width, front] = [0.12, 0.74, 0.86];
  const cab = contour(TRUCK_CAB);

  const drawCargo = () => {
    const x = start(0.1, 1.9);

    pen.box(x, back, 0.26, 1.9, width, 0.92, 'cloth', { topColor: 'white' });
    pen.panels(frontWall(front), [rectangle(x + 0.14, 0.5, 1.62, 0.2)], 'main');
    pen.panels(frontWall(front), [ellipse(x + 0.95, 0.72, 0.2)], 'taxi');

    if (isAway) {
      pen.strokes(sideWall(x + 1.9), [[[back + width / 2, 0.28], [back + width / 2, 1.16]]], 'dark', 0.8);
      vehicleEnd(pen, x + 1.9, back, width, 0.28, isAway);
    }
  };
  const drawCab = () => {
    pen.extrude(cab, back + 0.03, width - 0.06, 'main');
    windshield(pen, ...contour([TRUCK_CAB[2], TRUCK_CAB[3]]), back + 0.03, width - 0.06);
    pen.panels(frontWall(front - 0.03), shapes([[[2.2, 0.55], [2.2, 0.84], [2.44, 0.84], [2.57, 0.55]]]), 'carGlass');

    if (!isAway) {
      pen.panels(sideWall(2.91), [0.2, 0.26, 0.32, 0.38].map((z) => rectangle(back + 0.22, z, 0.3, 0.03)), 'chrome');
      vehicleEnd(pen, 2.91, back + 0.03, width - 0.06, 0.26, isAway);
    }
  };

  vehicleShadow(pen, 0.06, 0.05, TRUCK_LENGTH - 0.1, 0.9);
  pen.box(0.14, back + 0.06, 0.12, 2.7, width - 0.08, 0.14, 'metalDark', { isDetail: true });

  if (isAway) {
    drawCab();
    drawCargo();
  } else {
    drawCargo();
    drawCab();
  }

  wheels(pen, [0.45, 0.82, 2.4].map((x) => start(x, 0)), front, 0.16);
}

const TRACK_LENGTH = 3;
const DECK_HEIGHT = 1.45;

// Every part runs over the full length, so segments in a row join without a gap.
function elevatedTrack(pen) {
  const pillars = [0.36, 2.36];
  const girder = 0.24;
  const deck = DECK_HEIGHT - 0.06;

  for (const x of pillars) {
    pen.box(x, 0.12, 0, 0.16, 0.16, deck - girder, 'steel');
    pen.box(x, 0.72, 0, 0.16, 0.16, deck - girder, 'steel');
  }

  pen.lines(pillars.map((x) => [[x + 0.16, 0.28, 0.9], [x + 0.16, 0.72, 0.4]]), 'steel', 1.6, { isDetail: true });
  pen.box(0, 0.04, deck - girder, TRACK_LENGTH, 0.92, girder, 'steel', { topColor: 'metalDark' });
  pen.strokes(frontWall(0.96), [[[0, deck - 0.05], [TRACK_LENGTH, deck - 0.05]], ...Array.from({ length: 12 }, (_, i) => [[i * 0.25 + 0.125, deck - girder], [i * 0.25 + 0.125, deck - 0.05]])], 'dark', 0.6);
  pen.panels(floorPlane(deck), Array.from({ length: 15 }, (_, i) => rectangle(i * 0.2 + 0.05, 0.16, 0.1, 0.68)), 'stone');
  pen.strokes(floorPlane(deck), [0.3, 0.7].map((y) => [[0, y], [TRACK_LENGTH, y]]), 'dark', 1.6);
}

function trainCar(pen) {
  const [start, length] = [0.08, 2.84];
  const end = start + length;
  const [back, width, front] = [0.14, 0.7, 0.84];
  const z = DECK_HEIGHT;
  const windows = [0.2, 0.52, 1.18, 1.5, 2.16, 2.48];
  const doors = [0.86, 1.84];

  pen.box(0, 0.26, z + 0.08, start, 0.46, 0.56, 'dark');
  pen.box(start, back, z, length, width, 0.62, 'white');
  pen.taper(start, back, z + 0.62, length, width, 0.1, 0.08, 'white');
  pen.strokes(floorPlane(z + 0.72), [0.36, 0.5, 0.64].map((y) => [[start + 0.1, y], [end - 0.1, y]]), 'stoneDark', 0.7);
  pen.panels(frontWall(front), windows.map((x) => rectangle(x, z + 0.27, 0.27, 0.24)), 'window');
  pen.panels(frontWall(front), doors.map((x) => rectangle(x, z + 0.05, 0.26, 0.5)), 'chrome');
  pen.panels(frontWall(front), doors.map((x) => rectangle(x + 0.05, z + 0.26, 0.16, 0.22)), 'window');
  pen.panels(frontWall(front), [rectangle(start, z + 0.12, 0.76, 0.07), rectangle(1.14, z + 0.12, 0.68, 0.07), rectangle(2.12, z + 0.12, 0.8, 0.07)], 'main', FLAT);
  pen.panels(sideWall(end), [rectangle(back + 0.08, z + 0.24, width - 0.16, 0.3)], 'carGlass');
  pen.panels(sideWall(end), [rectangle(back + 0.06, z + 0.08, 0.12, 0.08), rectangle(front - 0.18, z + 0.08, 0.12, 0.08)], 'lamp');
}

function trafficSignal(pen, [x, y], z) {
  pen.box(x - 0.07, y - 0.06, z, 0.14, 0.12, 0.38, 'taxi');

  for (const plane of [frontWall(y + 0.06), sideWall(x + 0.07)]) {
    const center = plane.normal[0] ? y : x;
    const light = (i) => [ellipse(center, z + 0.07 + i * 0.12, 0.04, 0.045, 8)];

    pen.panels(plane, light(2), plane.normal[0] ? 'signalRed' : 'dark');
    pen.panels(plane, light(1), 'visor');
    pen.panels(plane, light(0), plane.normal[0] ? 'dark' : 'signalGreen');
  }
}

function basketballHoop(pen, x, isFront) {
  const board = isFront ? x - 0.12 : x + 0.12;
  const rim = isFront ? board - 0.12 : board + 0.12;

  pen.line([[x, 1, 0], [x, 1, 0.95], [board, 1, 1.05]], 'dark', 2.2);
  pen.panels(sideWall(board), [rectangle(0.78, 0.88, 0.44, 0.32)], 'white', { isDetail: false });
  pen.strokes(sideWall(board), [[[0.92, 0.94], [0.92, 1.08], [1.08, 1.08], [1.08, 0.94]]], 'awning', 0.9);
  pen.strokes(floorPlane(0.94), [[...ellipse(rim, 1, 0.09, 0.09, 10), [rim + 0.09, 1]]], 'awning', 1.6);
}

// Post and rail fence with a see-through net between the posts.
function netFence(pen, plane, from, to, height) {
  const sections = Math.round((to - from) / 0.46);
  const posts = Array.from({ length: sections + 1 }, (_, i) => from + ((to - from) * i) / sections);

  pen.panels(plane, [rectangle(from, 0, to - from, height)], 'tealLight', { opacity: 0.28, isClear: true });
  pen.strokes(plane, [...posts.map((u) => [[u, 0], [u, height]]), [[from, height], [to, height]], [[from, height / 2], [to, height / 2]]], 'metalDark', 1);
}

const BLIMP_PROFILE = [[0.12, 0.02], [0.18, 0.14], [0.36, 0.3], [0.7, 0.47], [1.15, 0.6], [1.7, 0.66], [2.3, 0.65], [2.85, 0.56], [3.3, 0.41], [3.6, 0.25], [3.78, 0.12], [3.84, 0.02]];
const BLIMP_NOSE = BLIMP_PROFILE.slice(-5);
const BALLOON_PROFILE = [[0.72, 0.2], [0.95, 0.34], [1.25, 0.56], [1.6, 0.77], [1.95, 0.89], [2.25, 0.92], [2.55, 0.86], [2.82, 0.69], [3.02, 0.45], [3.12, 0.22], [3.15, 0.02]];
const HELICOPTER_PROFILE = [[0.72, 0.02], [0.76, 0.13], [0.9, 0.23], [1.12, 0.29], [1.36, 0.28], [1.56, 0.21], [1.68, 0.1], [1.71, 0.02]];

function blimpFins(pen, center, isBehind) {
  const [, y, z] = center;
  const fin = (dy, dz) => [[0.3, y + dy * 0.24, z + dz * 0.24], [0.95, y + dy * 0.5, z + dz * 0.5], [0.72, y + dy * 0.92, z + dz * 0.92], [0.2, y + dy * 0.98, z + dz * 0.98]];

  if (isBehind) {
    pen.face(fin(-1, 0), [0, 0, 1], 'main');
    pen.face(fin(0, -1), [0, 1, 0], 'main');
    return;
  }

  pen.face(fin(0, 1), [0, 1, 0], 'main');
  pen.face(fin(1, 0), [0, 0, 1], 'main');
}

function helicopterBody(pen, center) {
  const [cx, cy, cz] = center;
  const at = (x, y, z) => [cx + x, cy + y, cz + z];
  const rotor = 0.86;
  const skid = (y) => {
    const rails = [[at(-0.3, y, 0.02), at(0.42, y, 0.02), at(0.5, y, 0.08)], [at(-0.1, y, 0.02), at(-0.1, y * 0.6, 0.2)], [at(0.26, y, 0.02), at(0.26, y * 0.6, 0.2)]];
    pen.lines(rails, 'dark', 1.6);
  };

  skid(-0.22);
  pen.extrude([[cx - 0.8, cz + 0.44], [cx - 0.8, cz + 0.52], [cx - 0.1, cz + 0.58], [cx - 0.1, cz + 0.32]], cy - 0.05, 0.1, 'main');
  pen.panels(frontWall(cy + 0.05), [[[cx - 0.96, cz + 0.8], [cx - 0.8, cz + 0.8], [cx - 0.62, cz + 0.52], [cx - 0.8, cz + 0.42]]], 'main', { isDetail: false });
  pen.panels(frontWall(cy + 0.08), [ellipse(cx - 0.8, cz + 0.62, 0.14)], 'chrome', { opacity: 0.55, isClear: true });
  pen.roundBody('x', at(-1.12, 0, 0.36), HELICOPTER_PROFILE, ['main']);
  pen.roundBody('x', at(-1.11, 0, 0.36), HELICOPTER_PROFILE.slice(3), Array(4).fill('carGlass'));
  pen.panels(frontWall(cy + 0.29), [rectangle(cx - 0.2, cz + 0.32, 0.17, 0.17)], 'carGlass');
  skid(0.26);
  pen.box(cx - 0.05, cy - 0.05, cz + 0.62, 0.1, 0.1, 0.14, 'metalDark', { isDetail: true });
  pen.panels(floorPlane(cz + 0.77), [ellipse(cx, cy, rotor, rotor, 28)], 'white', { opacity: 0.2, isClear: true });
  pen.faces([[0.8, 0.6], [-0.6, 0.8]].map(([dx, dy]) => {
    const half = [-dy * 0.03, dx * 0.03];
    const tip = (sign, side) => at(sign * dx * rotor + side * half[0], sign * dy * rotor + side * half[1], 0.78);

    return [tip(-1, -1), tip(1, -1), tip(1, 1), tip(-1, 1)];
  }), [0, 0, 1], 'metal', { isDetail: true });
}

// Balls of leaves [x, y, z, radius], from the bottom to the top.
const TREE_CROWNS = [
  { crown: [[0.5, 0.5, 0.86, 0.36], [0.5, 0.5, 1.15, 0.31], [0.5, 0.5, 1.44, 0.22]] },
  { height: 1.6, crown: [[0.36, 0.6, 0.88, 0.27], [0.64, 0.42, 0.92, 0.29], [0.5, 0.5, 1.22, 0.33]] },
  { height: 1.65, crown: [[0.5, 0.5, 1.08, 0.46]] },
];

export const cityStreets = {
  taxi: {
    label: 'Taxi',
    size: [2, 1],
    height: 0.8,
    hasShadow: false,
    isVehicle: true,
    build(pen, { isAway }) {
      const front = CAR_BACK + CAR_WIDTH;
      const { start } = direction(CAR_LENGTH, isAway);
      const checks = Array.from({ length: 14 }, (_, i) => rectangle(0.62 + i * 0.055, 0.3 + (i % 2) * 0.03, 0.055, 0.03));

      carBody(pen, CAR_SHAPES.sedan, 'taxi', isAway);
      pen.panels(frontWall(front), checks, 'dark', FLAT);
      pen.box(start(0.76, 0.18), 0.32, 0.63, 0.18, 0.36, 0.13, 'lamp', { isDetail: true });
    },
  },

  car: {
    label: 'Car',
    size: [2, 1],
    height: 0.75,
    hasShadow: false,
    isVehicle: true,
    variants: [{ shape: 'sedan', height: 0.65 }, { shape: 'van', height: 0.75 }, { shape: 'hatchback', height: 0.67 }],
    build(pen, { variant, isAway }) {
      carBody(pen, CAR_SHAPES[variant.shape], 'main', isAway);
    },
  },

  bus: {
    label: 'Bus',
    size: [3, 1],
    height: 1,
    hasShadow: false,
    isVehicle: true,
    build(pen, { isAway }) {
      busBody(pen, isAway);
    },
  },

  truck: {
    label: 'Delivery truck',
    size: [3, 1],
    height: 1.2,
    hasShadow: false,
    isVehicle: true,
    build(pen, { isAway }) {
      truckBody(pen, isAway);
    },
  },

  'elevated-train': {
    label: 'Elevated train',
    size: [TRACK_LENGTH, 1],
    height: 2.2,
    build(pen) {
      elevatedTrack(pen);
      trainCar(pen);
    },
  },

  'elevated-track': {
    label: 'Elevated track',
    size: [TRACK_LENGTH, 1],
    height: 1.42,
    build(pen) {
      elevatedTrack(pen);
    },
  },

  'traffic-light': {
    label: 'Traffic light',
    size: [1, 1],
    height: 1.6,
    hasShadow: false,
    build(pen) {
      pen.disc(0.5, 0.5, 0, 0.13, 'shadow', SHADOW);
      pen.cylinder(0.5, 0.5, 0, 0.07, 0.1, 'metalDark', { isDetail: true });
      pen.box(0.47, 0.47, 0.1, 0.06, 0.06, 1.1, 'metal');
      trafficSignal(pen, [0.5, 0.5], 1.2);
    },
  },

  people: {
    label: 'People',
    size: [1, 1],
    height: 0.68,
    hasShadow: false,
    variants: [
      { spots: [[0.3, 0.25, 0, 'walking'], [0.72, 0.3, 7, 'walking'], [0.28, 0.66, 4, 'walking'], [0.7, 0.72, 2, 'standing']] },
      { spots: [[0.5, 0.2, 5, 'walking'], [0.24, 0.5, 8, 'standing'], [0.76, 0.5, 6, 'walking'], [0.52, 0.78, 1, 'standing']] },
      { spots: [[0.26, 0.28, 9, 'walking'], [0.6, 0.24, 4, 'standing'], [0.8, 0.58, 3, 'walking'], [0.36, 0.76, 6, 'walking']] },
      { spots: [[0.7, 0.26, 1, 'walking'], [0.3, 0.44, 5, 'walking'], [0.62, 0.7, 7, 'waving']] },
      { spots: [[0.24, 0.34, 8, 'walking'], [0.42, 0.6, 2, 'walking'], [0.74, 0.4, 0, 'waving']] },
      { spots: [[0.42, 0.24, 3, 'walking'], [0.78, 0.34, 4, 'walking'], [0.24, 0.62, 7, 'standing'], [0.6, 0.76, 9, 'walking']] },
    ],
    build(pen, { variant }) {
      people(pen, variant.spots, 0, { isDetail: false, isThin: true });
    },
  },

  cafe: {
    label: 'Cafe tables',
    size: [2, 1],
    height: 1,
    hasShadow: false,
    build(pen) {
      const tables = [[0.52, 0.5], [1.48, 0.5]];

      pen.box(0.04, 0.05, 0, 1.92, 0.9, 0.05, 'deck');
      pen.strokes(floorPlane(0.05), [0.23, 0.41, 0.59, 0.77].map((y) => [[0.04, y], [1.96, y]]), 'woodDark', 0.6, { opacity: 0.6 });
      people(pen, tables.flatMap(([x, y], i) => [[x - 0.16, y - 0.26, i, 'sitting'], [x + 0.28, y - 0.18, i + 3, 'sitting']]), 0.05);
      parasols(pen, tables, 0.05, 'main', { radius: 0.36, height: 0.9, isDetail: false });
      people(pen, tables.map(([x, y], i) => [x - 0.24, y + 0.28, i + 4, 'sitting']), 0.05);
      people(pen, [[1, 0.76, 3, 'standing']], 0.05);
    },
  },

  fountain: {
    label: 'Fountain',
    size: [2, 2],
    height: 1.3,
    hasShadow: false,
    build(pen) {
      const jets = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const angle = (i * Math.PI) / 4 + 0.2;
        const at = (reach, z) => [1 + Math.cos(angle) * reach, 1 + Math.sin(angle) * reach, z];

        return [at(0.05, 0.75), at(0.14, 1.02), at(0.26, 1.06), at(0.38, 0.86), at(0.47, 0.4)];
      });

      pen.disc(1, 1, 0, 0.96, 'curb');
      pen.cylinder(1, 1, 0, 0.78, 0.26, 'stone');
      pen.disc(1, 1, 0.26, 0.68, 'water', { isDetail: true });
      pen.panels(floorPlane(0.26), [ellipse(1, 1, 0.52, 0.52, 20)], 'foam', { opacity: 0.55, hasOutline: false });
      pen.cylinder(1, 1, 0.2, 0.09, 0.42, 'stone', { isDetail: true });
      pen.cylinder(1, 1, 0.6, 0.16, 0.1, 'stone', { topR: 0.3, topColor: 'water' });
      pen.lines([...jets, [[1, 1, 0.7], [1, 1, 1.25]]], 'carGlass', 3.2, { isDetail: true });
      pen.lines([...jets, [[1, 1, 0.7], [1, 1, 1.25]]], 'white', 2, { isDetail: true });
      people(pen, [[0.3, 1.62, 4, 'sitting'], [1.62, 0.36, 1, 'sitting'], [1.3, 1.72, 2, 'standing'], [1.76, 1.24, 5, 'walking']]);
    },
  },

  'basketball-court': {
    label: 'Basketball court',
    size: [3, 2],
    height: 1.25,
    hasShadow: false,
    build(pen) {
      const arc = (x, sign) => ellipse(x, 1, 0.55 * sign, 0.6, 24).filter(([px]) => (px - x) * sign >= -0.01);
      const lines = [[...rectangle(0.16, 0.16, 2.68, 1.68), [0.16, 0.16]], [[1.5, 0.16], [1.5, 1.84]], [...ellipse(1.5, 1, 0.3, 0.3, 18), [1.8, 1]]];
      const keys = [rectangle(0.16, 0.72, 0.55, 0.56), rectangle(2.29, 0.72, 0.55, 0.56)];
      const players = [[0.95, 0.62, 0, 'walking'], [1.42, 0.92, 1, 'waving'], [0.72, 1.2, 2, 'waving'], [1.9, 0.66, 4, 'walking'], [1.62, 1.5, 3, 'walking'], [2.2, 1.3, 5, 'standing']];

      pen.box(0.04, 0.04, 0, 2.92, 1.92, 0.04, 'court');
      pen.panels(floorPlane(0.04), keys, 'brick');
      pen.strokes(floorPlane(0.04), [...lines, arc(0.16, 1).sort((a, b) => a[1] - b[1]), arc(2.84, -1).sort((a, b) => a[1] - b[1])], 'white', 1.3);
      netFence(pen, frontWall(0.05), 0.05, 2.95, 0.95);
      netFence(pen, sideWall(0.05), 0.05, 1.95, 0.95);
      basketballHoop(pen, 0.22, false);
      people(pen, players, 0.04);
      pen.panels(screenPlane([1.36, 0.86, 0.78]), [ellipse(0, 0, 0.055)], 'visor');
      basketballHoop(pen, 2.78, true);
      netFence(pen, sideWall(2.95), 0.05, 1.95, 0.42);
      netFence(pen, frontWall(1.95), 0.05, 2.95, 0.42);
    },
  },

  'street-tree': {
    label: 'Street tree',
    size: [1, 1],
    height: 1.75,
    colorRole: 'leaf',
    hasShadow: false,
    variants: TREE_CROWNS,
    build(pen, { variant }) {
      pen.disc(0.56, 0.5, 0, 0.38, 'shadow', SHADOW);
      pen.box(0.27, 0.27, 0, 0.46, 0.46, 0.17, 'curb', { topColor: 'soil' });
      pen.cylinder(0.5, 0.5, 0.17, 0.05, 0.5, 'trunk');
      variant.crown.forEach((ball) => shrubs(pen, [ball], 'main'));
    },
  },

  kiosk: {
    label: 'News kiosk',
    size: [1, 1],
    height: 1.25,
    hasShadow: false,
    build(pen) {
      const front = frontWall(0.78);
      const side = sideWall(0.84);
      const covers = (from, color) => [0, 1, 2].map((i) => rectangle(from + i * 0.18, 0.12 + ((i + color) % 2) * 0.13, 0.13, 0.1));

      pen.top(0.08, 0.06, 0, 0.88, 0.84, 'shadow', SHADOW);
      pen.box(0.16, 0.16, 0, 0.68, 0.62, 0.84, 'main');
      pen.panels(front, [rectangle(0.24, 0.4, 0.52, 0.36)], 'lamp');
      people(pen, [[0.5, 0.78, 3, 'standing']], 0.06, { hasShadow: false });
      pen.panels(front, [rectangle(0.16, 0, 0.68, 0.36)], 'main');
      pen.boxes([[0.2, 0.78, 0.32, 0.6, 0.1, 0.07]], 'wood', { isDetail: true });
      pen.panels(front, covers(0.24, 0), 'shirtYellow');
      pen.panels(front, covers(0.24, 1), 'shirtPink');
      pen.panels(side, [0.22, 0.4, 0.58].flatMap((y) => [rectangle(y, 0.16, 0.13, 0.17), rectangle(y, 0.62, 0.13, 0.15)]), 'white');
      pen.panels(side, [0.22, 0.4, 0.58].map((y) => rectangle(y, 0.38, 0.13, 0.17)), 'shirtBlue');
      pen.taper(0.06, 0.06, 0.84, 0.88, 0.86, 0.26, 0.26, 'awning');
      pen.box(0.32, 0.32, 1.1, 0.36, 0.34, 0.1, 'awning', { isDetail: true });
      pen.glow(0.5, 0.8, 0.6, 0.9);
    },
  },

  blimp: {
    label: 'Blimp',
    size: [4, 2],
    height: 2.2,
    isFlying: true,
    altitude: 5,
    build(pen) {
      const center = [0, 1, 1.15];

      blimpFins(pen, center, true);
      pen.roundBody('x', center, BLIMP_PROFILE, Array(8).fill('white'));
      pen.roundBody('x', center, BLIMP_NOSE, Array(8).fill('main'));
      blimpFins(pen, center, false);
      pen.box(1.55, 0.98, 0.18, 0.95, 0.3, 0.3, 'main');
      pen.panels(frontWall(1.28), [0, 1, 2, 3].map((i) => rectangle(1.62 + i * 0.21, 0.28, 0.16, 0.13)), 'window');
      pen.panels(sideWall(2.5), [rectangle(1.03, 0.28, 0.2, 0.13)], 'window');
    },
  },

  balloon: {
    label: 'Hot air balloon',
    size: [2, 2],
    height: 3.2,
    isFlying: true,
    altitude: 4,
    build(pen) {
      const stripes = Array.from({ length: 16 }, (_, i) => (i % 2 ? 'bannerRed' : 'bannerYellow'));
      const ropes = [[0.8, 0.8], [1.2, 0.8], [0.8, 1.2], [1.2, 1.2]];

      pen.box(0.8, 0.8, 0, 0.4, 0.4, 0.3, 'main');
      pen.strokes(frontWall(1.2), [0.1, 0.2].map((z) => [[0.8, z], [1.2, z]]), 'woodDark', 0.7);
      pen.strokes(sideWall(1.2), [0.1, 0.2].map((z) => [[0.8, z], [1.2, z]]), 'woodDark', 0.7);
      people(pen, [[0.92, 1.08, 1, 'waving'], [1.12, 0.94, 2, 'standing']], 0.02, { hasShadow: false });
      pen.panels(frontWall(1.2), [rectangle(0.8, 0, 0.4, 0.3)], 'main');
      pen.panels(sideWall(1.2), [rectangle(0.8, 0, 0.4, 0.3)], 'main');
      pen.lines(ropes.map(([x, y]) => [[x, y, 0.3], [1 + (x - 1) * 0.8, 1 + (y - 1) * 0.8, 0.8]]), 'dark', 0.9);
      pen.roundBody('z', [1, 1, 0], BALLOON_PROFILE, stripes);
      pen.glow(1, 1, 0.75, 1.1);
    },
  },

  helicopter: {
    label: 'Helicopter',
    size: [2, 2],
    height: 0.95,
    isFlying: true,
    altitude: 4,
    build(pen) {
      helicopterBody(pen, [1.05, 1, 0]);
    },
  },
};
