import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { DEFAULT_OBJECT_COUNT, OBJECT_COUNTS, GUIDE_STEPS, renderGuideStep, simplifyScene } from '../public/js/draw-guide.js';
import { SIDES, SIZES, createScene, extendScene, shuffleColors } from '../public/js/generator.js';
import { OBJECT_TYPES } from '../public/js/objects/index.js';
import { PALETTES } from '../public/js/palettes.js';
import { renderScene } from '../public/js/render.js';
import { MAX_SIDE, addObject, groundDepth, groundWidth, moveObjects, placementProblem, placementWarnings, recolorObjects, removeObjects, sceneErrors, swapObjects, turnObjects } from '../public/js/scene.js';
import { THEMES } from '../public/js/themes.js';

const SEEDS = Array.from({ length: 40 }, (_, i) => i * 37);
const XL_SEEDS = SEEDS.slice(0, 5);
const seedsFor = (size) => (size === 'xl' ? XL_SEEDS : SEEDS);
const everyScene = Object.keys(THEMES).flatMap((theme) => Object.keys(SIZES).flatMap((size) => seedsFor(size).map((seed) => ({ theme, size, seed }))));
const xlScenes = everyScene.filter(({ size }) => size === 'xl').map(createScene);
const wideScenes = xlScenes.filter(({ theme }) => !THEMES[theme].hasWalls);
const nameOf = ({ theme, seed }) => `${theme} with seed ${seed}`;

// Users come back to a scene through its seed, so these sizes always have to give the same scenes.
const SEEDED_SIZES = ['small', 'medium', 'large'];
const SCENE_HASHES = {
  village: 'df0bd2f9722e5598',
  harbor: 'd54e0804321e031a',
  city: '8bfa08154d7dee83',
  room: '1d62999864397466',
  space: '50ad46c4436eb7ae',
};

const DISTRICT_SIDE = 8;
const MIN_DISTRICT_OBJECTS = 3;
const TALL_HEIGHT = 1.2;
const MAX_XL_MILLISECONDS = 3000;

const meadow = {
  theme: 'village',
  size: 'small',
  seed: 1,
  palette: 'meadow',
  time: 'day',
  ground: ['gggg', 'gggg', 'gggw', 'ggww'],
  levels: ['1100', '0000', '0000', '0000'],
  objects: [
    { id: 'house-1', type: 'house', x: 0, y: 1, facing: 'left', color: 0 },
    { id: 'tree-1', type: 'tree', x: 3, y: 0, facing: 'left', color: 1 },
  ],
};

test('the same theme, size and seed give the same scene', () => {
  for (const settings of everyScene) {
    assert.deepEqual(createScene(settings), createScene(settings));
  }
});

test('small, medium and large scenes never change for a seed', () => {
  for (const [theme, expected] of Object.entries(SCENE_HASHES)) {
    const hash = createHash('sha256');

    for (const size of SEEDED_SIZES) {
      for (const seed of SEEDS) {
        const scene = createScene({ theme, size, seed });
        hash.update(JSON.stringify(scene));
        Object.keys(SIDES).forEach((side) => hash.update(JSON.stringify(extendScene(scene, side))));
      }
    }

    assert.equal(hash.digest('hex').slice(0, 16), expected, theme);
  }
});

test('XL scenes have 40 tiles per side, cities 39 and rooms 16', () => {
  const sides = { city: 39, room: 16 };

  for (const scene of xlScenes) {
    const side = sides[scene.theme] ?? 40;
    assert.deepEqual([groundWidth(scene), groundDepth(scene)], [side, side], nameOf(scene));
  }
});

test('XL scenes have objects in every district that is not mostly water, path or road', () => {
  const isOpen = (tile) => !'wpdx.'.includes(tile);

  for (const scene of xlScenes) {
    const { ground, objects } = scene;

    for (let y = 0; y < ground.length; y += DISTRICT_SIDE) {
      for (let x = 0; x < ground.length; x += DISTRICT_SIDE) {
        const tiles = ground.slice(y, y + DISTRICT_SIDE).flatMap((row) => [...row.slice(x, x + DISTRICT_SIDE)]);
        const inside = objects.filter((object) => Math.floor(object.x / DISTRICT_SIDE) * DISTRICT_SIDE === x && Math.floor(object.y / DISTRICT_SIDE) * DISTRICT_SIDE === y);

        if (tiles.filter(isOpen).length > tiles.length / 2) {
          assert.ok(inside.length >= MIN_DISTRICT_OBJECTS, `${nameOf(scene)} has ${inside.length} objects at ${x},${y}`);
        }
      }
    }
  }
});

test('XL scenes mix tall and low objects from back to front', () => {
  for (const scene of wideScenes) {
    const middle = (groundWidth(scene) + groundDepth(scene)) / 2;
    const tall = scene.objects.filter(({ type }) => OBJECT_TYPES[type].height > TALL_HEIGHT);
    const low = scene.objects.filter(({ type }) => OBJECT_TYPES[type].height <= TALL_HEIGHT);

    assert.ok(tall.filter(({ x, y }) => x + y >= middle).length > tall.length / 4, `tall objects of ${nameOf(scene)}`);
    assert.ok(low.filter(({ x, y }) => x + y < middle).length > low.length / 4, `low objects of ${nameOf(scene)}`);
  }
});

test('XL scenes are generated and extended quickly', () => {
  for (const theme of Object.keys(THEMES)) {
    const start = performance.now();
    extendScene(createScene({ theme, size: 'xl', seed: 1 }), 'backLeft');
    assert.ok(performance.now() - start < MAX_XL_MILLISECONDS, theme);
  }
});

test('generated scenes are valid and nothing is badly placed', () => {
  for (const settings of everyScene) {
    const scene = createScene(settings);
    assert.deepEqual(sceneErrors(scene), [], JSON.stringify(settings));
    assert.deepEqual(placementWarnings(scene), [], JSON.stringify(settings));
    assert.ok(scene.objects.length >= 3, JSON.stringify(settings));
  }
});

test('extending keeps existing objects on their tiles and stays valid', () => {
  for (const settings of everyScene) {
    const scene = createScene(settings);

    for (const side of Object.keys(SIDES)) {
      const extended = extendScene(scene, side);
      const shiftX = side === 'backLeft' ? 2 : 0;
      const shiftY = side === 'backRight' ? 2 : 0;

      assert.deepEqual(sceneErrors(extended), []);
      assert.deepEqual(placementWarnings(extended), [], `${JSON.stringify(settings)} ${side}`);

      scene.objects.forEach((object, i) => {
        assert.deepEqual(extended.objects[i], { ...object, x: object.x + shiftX, y: object.y + shiftY });
      });
    }
  }
});

test('extending stops at the maximum size', () => {
  let scene = createScene({ theme: 'village', size: 'large', seed: 5 });
  let steps = 0;

  while (extendScene(scene, 'frontRight')) {
    scene = extendScene(scene, 'frontRight');
    steps++;
  }

  assert.equal(scene.ground[0].length, MAX_SIDE);
  assert.equal(steps, 18);
});

test('new colors keep the layout', () => {
  const scene = createScene({ theme: 'harbor', size: 'medium', seed: 9 });
  const recolored = shuffleColors(scene, 4);
  const layout = ({ ground, levels, objects }) => ({ ground, levels, objects: objects.map(({ color, ...rest }) => rest) });

  assert.deepEqual(layout(recolored), layout(scene));
  assert.notEqual(recolored.palette, scene.palette);
});

test('objects only move, turn and swap where they fit', () => {
  assert.equal(moveObjects(meadow, ['house-1'], 0, 1).objects[0].y, 2);
  assert.equal(moveObjects(meadow, ['house-1'], 0, -1), null, 'different levels');
  assert.equal(moveObjects(meadow, ['house-1'], 0, 3), null, 'outside the ground');
  assert.equal(moveObjects(meadow, ['tree-1'], 0, 3), null, 'on water');
  assert.equal(moveObjects(meadow, ['tree-1'], -2, 1), null, 'overlapping');
  assert.equal(moveObjects(meadow, ['house-1', 'tree-1'], 0, 1).objects[1].y, 1, 'marked objects move together');

  assert.equal(turnObjects(meadow, ['house-1']).objects[0].facing, 'right');

  const swapped = swapObjects(meadow, ['house-1'], 'windmill');
  assert.deepEqual(swapped.ids, ['windmill-1']);
  assert.equal(swapObjects(meadow, ['tree-1'], 'house'), null);
});

test('objects can be added, recolored and removed without changing the original', () => {
  const before = structuredClone(meadow);
  const added = addObject(meadow, { type: 'tree', x: 2, y: 1 });

  assert.equal(added.objects.at(-1).id, 'tree-2');
  assert.equal(addObject(meadow, { type: 'boat', x: 0, y: 3 }), null);
  assert.equal(recolorObjects(meadow, ['tree-1'], '#ff0000').objects[1].color, '#ff0000');
  assert.deepEqual(removeObjects(meadow, ['tree-1']).objects.map(({ id }) => id), ['house-1']);
  assert.equal(placementProblem(meadow, { id: 'x', type: 'tree', x: 1, y: 1, facing: 'left' }), 'overlaps house-1');
  assert.deepEqual(meadow, before);
});

test('scene files with errors are described', () => {
  assert.deepEqual(sceneErrors(meadow), []);
  assert.deepEqual(sceneErrors(null), ['"theme" is unknown']);
  assert.match(sceneErrors({ ...meadow, palette: 'lunar' })[0], /"palette"/);
  assert.match(sceneErrors({ ...meadow, ground: ['gg', 'g'] })[0], /"ground"/);
  assert.match(sceneErrors({ ...meadow, levels: ['00'] })[0], /"levels"/);
  assert.match(sceneErrors({ ...meadow, objects: [{ ...meadow.objects[0], type: 'bakery' }] })[0], /unknown type "bakery"/);
  assert.match(sceneErrors({ ...meadow, objects: [{ ...meadow.objects[0], color: 'red"/><script>' }] })[0], /color/);
  assert.match(sceneErrors({ ...meadow, objects: [meadow.objects[0], meadow.objects[0]] })[0], /own "id"/);
});

test('every object type and drawing step renders without broken numbers', () => {
  const ground = Array(4).fill('gggg');
  const levels = Array(4).fill('0000');

  for (const [type, { surface }] of Object.entries(OBJECT_TYPES)) {
    for (const facing of ['left', 'right']) {
      const tiles = surface === 'water' ? Array(4).fill('wwww') : ground;
      const scene = { ...meadow, time: 'night', ground: tiles, levels, objects: [{ id: 'a', type, x: 0, y: 0, facing, color: 0 }] };

      assert.doesNotMatch(renderScene(scene), /NaN|undefined|null/, type);
      GUIDE_STEPS.forEach((_, i) => assert.doesNotMatch(renderGuideStep(scene, i), /NaN|undefined|null/, type));
    }
  }
});

test('the drawing steps show every object of the scene by default', () => {
  for (const settings of everyScene) {
    const scene = createScene(settings);
    assert.deepEqual(simplifyScene(scene, DEFAULT_OBJECT_COUNT), scene, JSON.stringify(settings));
  }
});

test('an easier drawing keeps the biggest objects', () => {
  const scene = createScene({ theme: 'village', size: 'large', seed: 3 });

  for (const count of OBJECT_COUNTS) {
    assert.equal(simplifyScene(scene, count).objects.length, Math.min(count, scene.objects.length));
  }

  assert.deepEqual(simplifyScene(meadow, 1).objects.map(({ id }) => id), ['house-1']);
});

test('scenes/CLAUDE.md lists every object type and palette', () => {
  const guide = readFileSync(new URL('../scenes/CLAUDE.md', import.meta.url), 'utf8');

  for (const [type, { size }] of Object.entries(OBJECT_TYPES)) {
    assert.ok(guide.includes(`\`${type}\` ${size.join('x')}`), type);
  }

  for (const palette of Object.values(PALETTES).flatMap(Object.keys)) {
    assert.ok(guide.includes(`\`${palette}\``), palette);
  }
});
