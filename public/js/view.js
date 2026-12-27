import { UNIT, project } from './iso.js';
import { OBJECT_TYPES } from './objects/index.js';
import { boundsOf } from './render.js';
import { footprintOf, groundDepth, groundWidth, surfaceHeight } from './scene.js';

// Closest zoom, in screen pixels per unit of the drawing.
const MAX_SCALE = 6;
// How far a scene may grow out of the fitted view before it is fitted again.
const FIT_SLACK = UNIT * 0.4;

const WHEEL_SPEED = 0.0015;
const PINCH_SPEED = 0.01;
const LINE_HEIGHT_PX = 16;
const MAX_WHEEL_FACTOR = 1.5;

// Areas are { x, y, width, height } in units of the drawing, like an SVG viewBox.

export function viewBoxOf({ x, y, width, height }) {
  return `${x} ${y} ${width} ${height}`;
}

// The area an element of the given size shows: the SVG centers the view and fills the remaining space.
export function visibleArea(view, size) {
  const scale = Math.min(size.width / view.width, size.height / view.height);
  const width = size.width / scale;
  const height = size.height / scale;

  return { x: view.x + (view.width - width) / 2, y: view.y + (view.height - height) / 2, width, height };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function keepInside(area, limits) {
  return {
    ...area,
    x: clamp(area.x, limits.x, limits.x + limits.width - area.width),
    y: clamp(area.y, limits.y, limits.y + limits.height - area.height),
  };
}

export function minWidthOf(limits, size) {
  return Math.min(size.width / MAX_SCALE, limits.width);
}

// Zooms around a point, which stays where it is on the screen. All areas have the proportions of the stage.
export function zoomArea(area, factor, point, limits, minWidth) {
  const width = clamp(area.width / factor, minWidth, limits.width);
  const ratio = width / area.width;

  return keepInside({
    x: point.x - (point.x - area.x) * ratio,
    y: point.y - (point.y - area.y) * ratio,
    width,
    height: area.height * ratio,
  }, limits);
}

export function panArea(area, dx, dy, limits) {
  return keepInside({ ...area, x: area.x - dx, y: area.y - dy }, limits);
}

// A trackpad pinch arrives as a wheel event with ctrlKey and much smaller steps than a mouse wheel.
export function wheelFactor({ deltaY, deltaMode, ctrlKey }) {
  const pixels = deltaMode === 0 ? deltaY : deltaY * LINE_HEIGHT_PX;

  return clamp(Math.exp(-pixels * (ctrlKey ? PINCH_SPEED : WHEEL_SPEED)), 1 / MAX_WHEEL_FACTOR, MAX_WHEEL_FACTOR);
}

function isInside(inner, outer, slack) {
  return inner.x >= outer.x - slack
    && inner.y >= outer.y - slack
    && inner.x + inner.width <= outer.x + outer.width + slack
    && inner.y + inner.height <= outer.y + outer.height + slack;
}

// How much of an area is visible, from 0 to 1.
export function visibleShare(area, visible) {
  const width = Math.min(area.x + area.width, visible.x + visible.width) - Math.max(area.x, visible.x);
  const height = Math.min(area.y + area.height, visible.y + visible.height) - Math.max(area.y, visible.y);

  return (Math.max(width, 0) * Math.max(height, 0)) / (area.width * area.height);
}

export function objectArea(scene, object) {
  const { x, y, w, d } = footprintOf(object);
  const { height, altitude = 0 } = OBJECT_TYPES[object.type];
  const z = surfaceHeight(scene, x, y) + altitude;
  const [left] = project([x, y + d, z]);
  const [right] = project([x + w, y, z]);
  const [, top] = project([x, y, z + height]);
  const [, bottom] = project([x + w, y + d, z]);

  return { x: left, y: top, width: right - left, height: bottom - top };
}

// New rows at the back give every object other coordinates, although it stays on its tile.
function tileShift(before, after) {
  const shifts = after.objects.flatMap(({ id, x, y }) => {
    const old = before.objects.find((object) => object.id === id);

    return old ? [[x - old.x, y - old.y]] : [];
  });
  const [first = [0, 0]] = shifts;

  return shifts.every(([dx, dy]) => dx === first[0] && dy === first[1]) ? first : [0, 0];
}

// The view after a scene has changed. It only moves along when the ground grows, or when it would no longer show the scene.
export function followScene({ view, isFitted }, before, after, size) {
  const bounds = boundsOf(after);
  const isResized = groundWidth(before) !== groundWidth(after) || groundDepth(before) !== groundDepth(after);

  if (isFitted) {
    const isStillFitting = !isResized && isInside(bounds, visibleArea(view, size), FIT_SLACK);

    return { view: isStillFitting ? view : bounds, isFitted };
  }

  const [dx, dy] = isResized ? project([...tileShift(before, after), 0]) : [0, 0];
  const moved = { ...view, x: view.x + dx, y: view.y + dy };

  return visibleShare(bounds, moved) > 0 ? { view: moved, isFitted } : { view: bounds, isFitted: true };
}
