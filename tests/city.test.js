import assert from 'node:assert/strict';
import { test } from 'node:test';

import { GUIDE_STEPS, renderGuideStep } from '../public/js/draw-guide.js';
import { SIDES, SIZES, createScene, extendScene } from '../public/js/generator.js';
import { UNIT } from '../public/js/iso.js';
import { cityBuildings } from '../public/js/objects/city-buildings.js';
import { cityStreets } from '../public/js/objects/city-streets.js';
import { PALETTES } from '../public/js/palettes.js';
import { renderMarks, renderObject, renderScene } from '../public/js/render.js';
import { isDrivingAway, roadAt } from '../public/js/roads.js';
import { addObject, cellsOf, colorsFor, footprintOf, groundWidth, isFlying, moveObjects, placementProblem, placementWarnings, swapObjects, tileAt, turnObjects } from '../public/js/scene.js';
import { THEMES } from '../public/js/themes.js';
import { objectArea, visibleShare } from '../public/js/view.js';

const CITY_TYPES = { ...cityBuildings, ...cityStreets };
const FACINGS = ['left', 'right'];
const MAX_PATHS = 85;
const TOLERANCE = 1.5;

const SEEDS = Array.from({ length: 30 }, (_, i) => i * 37);
const everyCity = Object.keys(SIZES).flatMap((size) => (size === 'xl' ? SEEDS.slice(0, 6) : SEEDS).map((seed) => createScene({ theme: 'city', size, seed })));
const nameOf = ({ size, seed }) => `${size} city with seed ${seed}`;

const VEHICLES = Object.keys(cityStreets).filter((type) => cityStreets[type].isVehicle);
const RAILWAY = ['elevated-track', 'elevated-train'];
const PARK_TYPES = ['fountain', 'basketball-court', 'cafe', 'tree', 'bush', 'people'];
const RAIL_LENGTH = 39;

function sceneWith(objects, { ground = Array(5).fill('nnnnn'), time = 'day', palette = 'downtown' } = {}) {
  return { theme: 'city', palette, time, ground, levels: ground.map((row) => '0'.repeat(row.length)), objects };
}

function objectOf(type, facing = 'left', variant = 0) {
  return { id: `${type}-${variant}`, type, x: 0, y: 0, facing, color: 0 };
}

function eachLook(check) {
  for (const [type, { variants = [null] }] of Object.entries(CITY_TYPES)) {
    for (const facing of FACINGS) {
      variants.forEach((variant, i) => check(type, facing, i, variant));
    }
  }
}

// The end points of all lines and curves of one object, on the drawing plane.
function pointsOf(svg, id) {
  const group = svg.split(`<g data-id="${id}">`)[1].split('</g>')[0];

  return [...group.matchAll(/<path d="([^"]+)" (?!fill="#2a2450")/g)].flatMap(([, d]) => [...d.matchAll(/([MLA])([^MLAZ]+)/g)].map(([, , numbers]) => numbers.trim().split(/\s+/).map(Number).slice(-2)));
}

test('every city object renders without broken numbers by day, by night and in every drawing step', () => {
  eachLook((type, facing, variant) => {
    for (const time of ['day', 'night']) {
      const scene = sceneWith([objectOf(type, facing, variant)], { time });

      assert.doesNotMatch(renderScene(scene), /NaN|undefined|null|Infinity/, type);
      GUIDE_STEPS.forEach((_, i) => assert.doesNotMatch(renderGuideStep(scene, i), /NaN|undefined|null|Infinity/, `${type} step ${i}`));
    }
  });
});

test('every city object has a preview with outlines', () => {
  for (const type of Object.keys(CITY_TYPES)) {
    const svg = renderObject(sceneWith([]), type);

    assert.doesNotMatch(svg, /NaN|undefined|null/, type);
    assert.match(svg, /stroke="#211c2b"/, type);
  }
});

test('every city object stays within its footprint and height', () => {
  eachLook((type, facing, i, variant) => {
    const { isFlying, height, size } = CITY_TYPES[type];

    if (isFlying) {
      return;
    }

    const object = objectOf(type, facing, i);
    const { w, d } = footprintOf(object);
    const top = variant?.height ?? height;

    assert.ok(top <= height, `${type} ${i} is higher than its type`);

    for (const [screenX, screenY] of pointsOf(renderScene(sceneWith([object])), object.id)) {
      const across = screenX / (Math.cos(Math.PI / 6) * UNIT);
      const down = screenY / UNIT;
      const margin = TOLERANCE / UNIT;
      const place = `${type} ${facing} ${i} (${size}) at ${across.toFixed(2)}, ${down.toFixed(2)}`;

      assert.ok(across >= -d - margin && across <= w + margin, `${place} is too wide`);
      assert.ok(down <= Math.min(2 * w - across, 2 * d + across) / 2 + margin, `${place} is too far in front`);
      assert.ok(down >= Math.abs(across) / 2 - top - margin, `${place} is too high`);
    }
  });
});

test('city objects stay light enough for big scenes', () => {
  eachLook((type, facing, variant) => {
    const object = objectOf(type, facing, variant);
    const group = renderScene(sceneWith([object])).split(`<g data-id="${object.id}">`)[1].split('</g>')[0];

    assert.ok(group.match(/<path/g).length <= MAX_PATHS, `${type} has ${group.match(/<path/g).length} paths`);
  });
});

test('every city color exists in every palette of the city', () => {
  for (const [palette, { main, leaf }] of Object.entries(PALETTES.city)) {
    assert.equal(main.length, 5);
    assert.equal(leaf.length, 5);

    for (const type of Object.keys(CITY_TYPES)) {
      const scene = sceneWith([objectOf(type)], { palette });

      assert.equal(colorsFor(scene, type).length, 5);
      assert.doesNotMatch(renderScene(scene), /undefined|NaN/, `${palette} ${type}`);
    }
  }
});

test('flying objects are drawn last and leave a shadow on the ground', () => {
  const tower = { ...objectOf('glass-tower'), x: 2, y: 2 };
  const flyers = ['blimp', 'balloon', 'helicopter'];

  for (const type of flyers) {
    const svg = renderScene(sceneWith([objectOf(type), tower]));

    assert.ok(svg.indexOf(`data-id="${type}-0"`) > svg.indexOf('data-id="glass-tower-0"'), type);
    assert.ok(svg.indexOf(`data-id="${type}-0"`) > svg.lastIndexOf('data-tile'), type);
    assert.match(svg.split('<g data-tile="1,0">')[1].split('</g>')[0], /fill="#2a2450"/, type);
  }
});

test('road markings follow the direction of the road and leave junctions free', () => {
  const ground = ['nnnnddnnnn', 'nnnnddnnnn', 'nnnnddnnnn', 'nnnnxxnnnn', 'dddxddxddd', 'dddxddxddd', 'nnnnxxnnnn', 'nnnnddnnnn', 'nnnnddnnnn', 'nnnnddnnnn'];
  const svg = renderScene(sceneWith([], { ground }));
  const marksOn = (x, y) => (svg.split(`<g data-tile="${x},${y}">`)[1].split('</g>')[0].match(new RegExp(`<path d="([^"]+)" fill="${PALETTES.city.downtown.colors.marking}"`)) ?? [])[1];
  const barsOf = (d) => d.split('Z').filter(Boolean).length;

  assert.ok(marksOn(1, 5), 'lane line along x');
  assert.ok(marksOn(5, 1), 'lane line along y');
  assert.equal(marksOn(1, 4), undefined, 'the lane at the back has no line of its own');
  assert.equal(marksOn(4, 4), undefined, 'junction');
  assert.equal(marksOn(5, 5), undefined, 'junction');
  assert.equal(barsOf(marksOn(3, 4)), 4, 'zebra crossing');
  assert.equal(barsOf(marksOn(4, 3)), 4, 'zebra crossing');
});

test('vehicles drive on the right', () => {
  const ground = ['nnnnddnnnn', ...Array(3).fill('nnnnddnnnn'), 'dddddddddd', 'dddddddddd', ...Array(4).fill('nnnnddnnnn')];
  const isAway = (x, y, facing) => isDrivingAway(sceneWith([], { ground }), { x, y, facing });

  assert.equal(isAway(0, 4, 'left'), true);
  assert.equal(isAway(0, 5, 'left'), false);
  assert.equal(isAway(4, 0, 'right'), false);
  assert.equal(isAway(5, 0, 'right'), true);
  assert.equal(isAway(0, 0, 'left'), false, 'parked beside the road');
});

test('other themes keep their look without outlines', () => {
  for (const [theme, { hasOutlines, isFullBleed }] of Object.entries(THEMES)) {
    if (theme === 'city') {
      continue;
    }

    assert.deepEqual([hasOutlines, isFullBleed], [undefined, undefined], theme);
    assert.doesNotMatch(renderScene(createScene({ theme, size: 'small', seed: 1 })), /stroke="#211c2b"/, theme);
  }
});

function objectsByTile({ objects }) {
  return new Map(objects.filter((object) => !isFlying(object)).flatMap((object) => cellsOf(footprintOf(object)).map(([x, y]) => [`${x},${y}`, object])));
}

function tilesWith(scene, letters) {
  return cellsOf({ x: 0, y: 0, w: groundWidth(scene), d: scene.ground.length }).filter(([x, y]) => letters.includes(tileAt(scene, x, y)));
}

function checkCity(scene, name) {
  const byTile = objectsByTile(scene);
  assert.deepEqual(placementWarnings(scene), [], name);

  for (const object of scene.objects.filter(({ type }) => VEHICLES.includes(type))) {
    for (const [x, y] of cellsOf(footprintOf(object))) {
      assert.equal(tileAt(scene, x, y), 'd', `${object.id} of ${name} is not on a road`);
      assert.equal(roadAt(scene, x, y)?.isAlongX, object.facing === 'left', `${object.id} of ${name} stands across the road`);
    }
  }

  for (const [x, y] of tilesWith(scene, 'dx')) {
    const type = byTile.get(`${x},${y}`)?.type;
    const isAllowed = !type || RAILWAY.includes(type) || (tileAt(scene, x, y) === 'd' ? VEHICLES.includes(type) : type === 'people');
    assert.ok(isAllowed, `${type} at ${x},${y} of ${name} is on the road`);
  }

  for (const [x, y] of tilesWith(scene, 'v')) {
    assert.ok(byTile.has(`${x},${y}`), `the lot at ${x},${y} of ${name} is empty`);
  }
}

test('cities have streets with traffic and no empty lots', () => {
  for (const scene of everyCity) {
    checkCity(scene, nameOf(scene));
    assert.ok(tilesWith(scene, 'x').length > 0, `${nameOf(scene)} has no crossing`);
    assert.ok(scene.objects.some(({ type }) => VEHICLES.includes(type)), `${nameOf(scene)} has no traffic`);
    assert.ok(scene.objects.some(({ type }) => type === 'fountain'), `${nameOf(scene)} has no fountain`);
  }
});

test('every park has something to see', () => {
  for (const scene of everyCity) {
    const byTile = objectsByTile(scene);
    const parkTiles = tilesWith(scene, 'l');
    const filled = parkTiles.filter(([x, y]) => PARK_TYPES.includes(byTile.get(`${x},${y}`)?.type));

    assert.ok(parkTiles.length > 0, `${nameOf(scene)} has no park`);
    assert.ok(filled.length >= parkTiles.length / 3, `the parks of ${nameOf(scene)} are empty`);
  }
});

test('neighboring row houses have different colors', () => {
  for (const scene of everyCity) {
    const byTile = objectsByTile(scene);

    for (const { id, type, x, y, facing, color } of scene.objects.filter((object) => object.type === 'row-house')) {
      const next = byTile.get(facing === 'left' ? `${x + 1},${y}` : `${x},${y + 1}`);

      if (next?.type === type && next.facing === facing) {
        assert.notEqual(next.color, color, `${id} of ${nameOf(scene)}`);
      }
    }
  }
});

test('the elevated railway of an XL city runs from edge to edge', () => {
  for (const scene of everyCity.filter(({ size }) => size === 'xl')) {
    const segments = scene.objects.filter(({ type }) => RAILWAY.includes(type));
    const isAlongX = segments[0].facing === 'left';
    const covered = segments.flatMap((segment) => cellsOf(footprintOf(segment))).map(([x, y]) => (isAlongX ? [x, y] : [y, x]));

    assert.equal(new Set(covered.map(([, across]) => across)).size, 1, nameOf(scene));
    assert.deepEqual(covered.map(([along]) => along).sort((a, b) => a - b), Array.from({ length: RAIL_LENGTH }, (_, i) => i), nameOf(scene));
    assert.ok(segments.some(({ type }) => type === 'elevated-train'), `${nameOf(scene)} has no train`);
  }
});

test('cities have something in the sky, and nothing covers it there', () => {
  for (const scene of everyCity) {
    const areas = scene.objects.filter(isFlying).map((object) => objectArea(scene, object));

    assert.ok(areas.length >= (scene.size === 'small' ? 1 : 2), nameOf(scene));
    areas.forEach((area, i) => areas.slice(i + 1).forEach((other) => assert.ok(visibleShare(area, other) < 1e-9, nameOf(scene))));
  }
});

test('an extended city goes on with roads, buildings and traffic', () => {
  for (const scene of everyCity.filter(({ size, seed }) => size !== 'xl' || seed === 0)) {
    let extended = scene;

    for (const side of [...Object.keys(SIDES), ...Object.keys(SIDES)]) {
      extended = extendScene(extended, side);
      checkCity(extended, `${nameOf(scene)}, extended ${side}`);
    }

    assert.ok(tilesWith(extended, 'dx').some(([x, y]) => x === 0 || y === 0), `the roads of ${nameOf(scene)} end`);
  }
});

test('a railway grows with its city', () => {
  let scene = everyCity.find(({ size }) => size === 'xl');
  const count = () => scene.objects.filter(({ type }) => RAILWAY.includes(type)).length;
  const before = count();
  const [segment] = scene.objects.filter(({ type }) => RAILWAY.includes(type));
  const [back, front] = segment.facing === 'left' ? ['backLeft', 'frontRight'] : ['backRight', 'frontLeft'];

  for (const side of [back, back, front, front]) {
    scene = extendScene(scene, side);
  }

  assert.equal(count(), before + 2);
});

test('flying objects can be above buildings, water and slopes, but not in each other', () => {
  const tower = { ...objectOf('glass-tower'), x: 1, y: 1 };
  const scene = { ...sceneWith([tower, { ...objectOf('blimp'), x: 0, y: 0 }], { ground: ['nnnnnn', 'nnnnnn', 'nnnnnn', 'nnnnww', 'nnnnww', 'nnnnww'] }), levels: ['222222', '000000', '000000', '000000', '000000', '000000'] };

  assert.equal(placementProblem(scene, scene.objects[1]), null);
  assert.ok(addObject(scene, { type: 'balloon', x: 4, y: 3 }));
  assert.equal(addObject(scene, { type: 'balloon', x: 3, y: 1 }), null, 'in the blimp');
  assert.equal(addObject(scene, { type: 'balloon', x: 5, y: 3 }), null, 'outside the ground');
  assert.equal(moveObjects(scene, ['blimp-0'], 1, 1).objects[1].x, 1);
  assert.equal(turnObjects(scene, ['blimp-0']).objects[1].facing, 'right');
  assert.deepEqual(swapObjects(scene, ['blimp-0'], 'helicopter').ids, ['helicopter-1']);
  assert.equal(swapObjects(moveObjects(scene, ['blimp-0'], 1, 1), ['blimp-0'], 'kiosk'), null, 'a tower stands there');
});

test('the mark of a flying object is around it in the air', () => {
  const scene = sceneWith([objectOf('balloon')]);
  const { altitude, height } = CITY_TYPES.balloon;
  const area = objectArea(scene, scene.objects[0]);
  const [, ...points] = renderMarks(scene, ['balloon-0'], '#ff0000').match(/d="([^"]+)"/);
  const tops = points[0].match(/-?[\d.]+ -?[\d.]+/g).map((point) => Number(point.split(' ')[1]));

  assert.equal(area.y, -(altitude + height) * UNIT);
  assert.ok(Math.abs(Math.min(...tops) - area.y) < 0.01);
  assert.ok(pointsOf(renderScene(scene), 'balloon-0').every(([, y]) => y >= area.y && y <= area.y + area.height));
});
