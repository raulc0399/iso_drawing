import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ALL_OBJECTS, renderTraceSheet, simplifyScene } from '../public/js/draw-guide.js';
import { Editor } from '../public/js/editor.js';
import { createScene, extendScene } from '../public/js/generator.js';
import { project } from '../public/js/iso.js';
import { boundsOf } from '../public/js/render.js';
import { moveObjects, removeObjects } from '../public/js/scene.js';
import { followScene, minWidthOf, objectArea, panArea, viewBoxOf, visibleArea, visibleShare, wheelFactor, zoomArea } from '../public/js/view.js';

const STAGE = { width: 800, height: 600 };
const LIMITS = { x: -400, y: -100, width: 800, height: 600 };
const MIN_WIDTH = minWidthOf(LIMITS, STAGE);

const village = createScene({ theme: 'village', size: 'large', seed: 3 });
const fitted = { view: boundsOf(village), isFitted: true };
const zoomed = { view: { x: -50, y: 100, width: 200, height: 150 }, isFitted: false };

function closeTo(actual, expected) {
  for (const key of Object.keys(expected)) {
    assert.ok(Math.abs(actual[key] - expected[key]) < 1e-6, `${key}: ${actual[key]} instead of ${expected[key]}`);
  }
}

test('the visible area fills the stage and keeps the view in the middle', () => {
  closeTo(visibleArea({ x: 0, y: 0, width: 100, height: 100 }, { width: 400, height: 200 }), { x: -50, y: 0, width: 200, height: 100 });
  closeTo(visibleArea({ x: 0, y: 0, width: 100, height: 100 }, { width: 200, height: 400 }), { x: 0, y: -50, width: 100, height: 200 });
});

test('zooming keeps the point under the pointer in place', () => {
  const point = { x: 100, y: 50 };
  const area = zoomArea(LIMITS, 2, point, LIMITS, MIN_WIDTH);

  closeTo(area, { width: 400, height: 300 });
  closeTo({ x: (point.x - area.x) / area.width, y: (point.y - area.y) / area.height }, { x: 500 / 800, y: 150 / 600 });
});

test('zooming stops at the whole scene and at the closest view', () => {
  const point = { x: 0, y: 0 };
  const closest = zoomArea(LIMITS, 1000, point, LIMITS, MIN_WIDTH);

  closeTo(closest, { width: MIN_WIDTH, height: MIN_WIDTH * 0.75 });
  closeTo(zoomArea(closest, 1 / 1000, point, LIMITS, MIN_WIDTH), LIMITS);
});

test('panning moves the drawing and stops at the edge of the scene', () => {
  const area = { x: 0, y: 0, width: 400, height: 300 };

  closeTo(panArea(area, 30, -20, LIMITS), { x: -30, y: 20, width: 400, height: 300 });
  closeTo(panArea(area, 5000, 5000, LIMITS), { x: -400, y: -100 });
  closeTo(panArea(area, -5000, -5000, LIMITS), { x: 0, y: 200 });
});

test('the wheel zooms in upwards, and a trackpad pinch works with small steps', () => {
  assert.ok(wheelFactor({ deltaY: -100, deltaMode: 0, ctrlKey: false }) > 1);
  assert.ok(wheelFactor({ deltaY: 100, deltaMode: 0, ctrlKey: false }) < 1);
  assert.ok(wheelFactor({ deltaY: -5, deltaMode: 0, ctrlKey: true }) > wheelFactor({ deltaY: -5, deltaMode: 0, ctrlKey: false }));
  assert.equal(wheelFactor({ deltaY: -3, deltaMode: 1, ctrlKey: false }), wheelFactor({ deltaY: -48, deltaMode: 0, ctrlKey: false }));
  assert.equal(wheelFactor({ deltaY: -5000, deltaMode: 0, ctrlKey: true }), 1.5);
});

test('changing objects keeps the view', () => {
  const emptied = removeObjects(village, village.objects.map(({ id }) => id));

  assert.deepEqual(followScene(zoomed, village, emptied, STAGE), zoomed);
  assert.deepEqual(followScene(fitted, village, { ...village, time: 'night' }, STAGE), fitted);
  assert.deepEqual(followScene(fitted, village, emptied, STAGE), fitted);
});

test('a fitted view is fitted again when the scene grows out of it', () => {
  const small = { ...fitted, view: { ...fitted.view, y: fitted.view.y + 100, height: fitted.view.height - 100 } };
  const wideStage = { width: 2000, height: 600 };

  assert.deepEqual(followScene(small, village, { ...village }, wideStage), fitted);
});

test('extending keeps a zoomed view on the same tiles, also after undo', () => {
  for (const [side, shift] of [['backLeft', [2, 0, 0]], ['backRight', [0, 2, 0]], ['frontLeft', [0, 0, 0]], ['frontRight', [0, 0, 0]]]) {
    const extended = extendScene(village, side);
    const [dx, dy] = project(shift);
    const followed = followScene(zoomed, village, extended, STAGE);

    closeTo(followed.view, { x: zoomed.view.x + dx, y: zoomed.view.y + dy, width: 200, height: 150 });
    closeTo(followScene(followed, extended, village, STAGE).view, zoomed.view);
    assert.deepEqual(followScene(fitted, village, extended, STAGE), { view: boundsOf(extended), isFitted: true });
  }
});

test('a view beside the changed scene shows the whole scene again', () => {
  const beside = { view: { x: 5000, y: 0, width: 200, height: 150 }, isFitted: false };

  assert.deepEqual(followScene(beside, village, { ...village }, STAGE), fitted);
});

test('the area of an object follows its tiles and height', () => {
  const scene = { ...village, levels: village.levels.map((row) => row.replaceAll(/./g, '0')) };
  const area = objectArea(scene, { type: 'house', x: 2, y: 2, facing: 'left' });

  assert.ok(area.width > 0 && area.height > 0);
  assert.equal(visibleShare(area, area), 1);
  assert.equal(visibleShare(area, { ...area, x: area.x + area.width / 2 }), 0.5);
  assert.equal(visibleShare(area, { ...area, y: area.y + area.height }), 0);
});

test('an easier drawing of a visible part keeps the biggest objects in that part', () => {
  const scene = {
    ...village,
    ground: Array(12).fill('g'.repeat(12)),
    levels: Array(12).fill('0'.repeat(12)),
    objects: [
      { id: 'house-1', type: 'house', x: 0, y: 0, facing: 'left', color: 0 },
      { id: 'house-2', type: 'house', x: 8, y: 8, facing: 'left', color: 0 },
      { id: 'bush-1', type: 'bush', x: 11, y: 8, facing: 'left', color: 0 },
      { id: 'tree-1', type: 'tree', x: 11, y: 11, facing: 'left', color: 0 },
      { id: 'tree-2', type: 'tree', x: 0, y: 11, facing: 'left', color: 0 },
    ],
  };
  const [centerX, centerY] = project([10, 10, 0]);
  const front = { x: centerX - 200, y: centerY - 150, width: 400, height: 300 };
  const idsOf = (count, part) => simplifyScene(scene, count, part).objects.map(({ id }) => id);

  assert.deepEqual(idsOf(1, null), ['house-1']);
  assert.deepEqual(idsOf(1, front), ['house-2']);
  assert.deepEqual(idsOf(2, front), ['house-2', 'tree-1']);
  assert.deepEqual(idsOf(12, front), ['house-2', 'bush-1', 'tree-1']);
  assert.equal(simplifyScene(scene, ALL_OBJECTS, front), scene);

  const { x, y, width, height } = objectArea(scene, scene.objects[1]);
  const edgeOfHouse = { x: x + width * 0.95, y, width: 300, height: height + 200 };
  assert.deepEqual(idsOf(1, edgeOfHouse), ['bush-1'], 'a big object that is nearly outside does not count as big');
});

test('the sheet to trace shows the visible part', () => {
  const part = { x: 10, y: 20, width: 300, height: 200 };

  assert.ok(renderTraceSheet(village, part).includes(`viewBox="${viewBoxOf(part)}"`));
  assert.ok(renderTraceSheet(village).includes(`viewBox="${viewBoxOf(boundsOf(village, { hasGroundShadow: false }))}"`));
});

test('the editor tells another scene from a change, also after undo', () => {
  const editor = new Editor(() => {});
  editor.open(village, null);
  const first = editor.sceneNumber;

  editor.change(moveObjects(village, [], 0, 0));
  assert.equal(editor.sceneNumber, first);

  editor.open(createScene({ theme: 'harbor', size: 'small', seed: 1 }), 'harbor');
  assert.notEqual(editor.sceneNumber, first);

  editor.undo();
  assert.equal(editor.sceneNumber, first);
  assert.equal(editor.name, null);
});
