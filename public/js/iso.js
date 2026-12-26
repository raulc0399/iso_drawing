export const UNIT = 40;

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;

// Size of a radius-1 circle after projection, relative to one grid unit.
const CIRCLE_WIDTH = Math.sqrt(1.5);
const CIRCLE_HEIGHT = Math.sqrt(0.5);

// Light comes from the upper left: tops are lightest, right sides are darkest.
const LIGHT = { top: 1, left: 0.88, right: 0.71, backLeft: 0.97, backRight: 0.82 };
const ROUND_LIGHT = 0.92;
const ROUND_SHADOW = 0.74;

export function project([x, y, z]) {
  return [(x - y) * COS30 * UNIT, ((x + y) * SIN30 - z) * UNIT];
}

// Converts a movement on screen to a movement on the ground plane.
export function unprojectDelta(dx, dy) {
  const across = dx / (COS30 * UNIT);
  const down = dy / (SIN30 * UNIT);

  return [(across + down) / 2, (down - across) / 2];
}

export function pathFrom(points, isClosed = true) {
  const commands = points.map((point) => project(point).map((value) => value.toFixed(2)).join(' '));

  return `M${commands.join('L')}${isClosed ? 'Z' : ''}`;
}

// 30° grid lines plus verticals, as on isometric paper, covering the given area.
export function isoGridPath({ x, y, width, height }, spacing) {
  const columnWidth = spacing * COS30;
  const slope = SIN30 / COS30;
  const lines = [];

  for (let column = Math.ceil(x / columnWidth); column * columnWidth <= x + width; column++) {
    lines.push(`M${(column * columnWidth).toFixed(2)} ${y}V${y + height}`);
  }

  const reach = width * slope;
  const startDown = y - (x + width) * slope;
  const endDown = y + height - x * slope;

  for (let row = Math.floor(startDown / spacing); row * spacing <= endDown + reach; row++) {
    lines.push(`M${x} ${(row * spacing + x * slope).toFixed(2)}L${x + width} ${(row * spacing + (x + width) * slope).toFixed(2)}`);
  }

  const startUp = y + x * slope;
  const endUp = y + height + (x + width) * slope;

  for (let row = Math.floor(startUp / spacing); row * spacing <= endUp; row++) {
    lines.push(`M${x} ${(row * spacing - x * slope).toFixed(2)}L${x + width} ${(row * spacing - (x + width) * slope).toFixed(2)}`);
  }

  return lines.join('');
}

function lightFor([nx, ny, nz]) {
  const sideX = nx > 0 ? LIGHT.right : LIGHT.backLeft;
  const sideY = ny > 0 ? LIGHT.left : LIGHT.backRight;

  return nx * nx * sideX + ny * ny * sideY + nz * nz * LIGHT.top;
}

function subtract(a, b) {
  return a.map((value, i) => value - b[i]);
}

function dot(a, b) {
  return a.reduce((sum, value, i) => sum + value * b[i], 0);
}

function average(points) {
  return [0, 1, 2].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
}

// Newell's method: works for any flat polygon, also when some points coincide.
function normalOf(points) {
  const normal = [0, 0, 0];

  points.forEach((current, i) => {
    const next = points[(i + 1) % points.length];
    normal[0] += (current[1] - next[1]) * (current[2] + next[2]);
    normal[1] += (current[2] - next[2]) * (current[0] + next[0]);
    normal[2] += (current[0] - next[0]) * (current[1] + next[1]);
  });

  const length = Math.hypot(...normal);

  return length < 1e-9 ? null : normal.map((value) => value / length);
}

function rectangle(x, y, w, d) {
  return [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
}

/**
 * Collects the drawable parts of one object, in local grid coordinates.
 * Parts must be added back to front: low x/y first, bottom before top.
 * Facing "right" mirrors the object by swapping x and y.
 *
 * Options for every shape: isDetail (only drawn from the "Details" step on).
 */
export class Pen {
  constructor(origin = [0, 0, 0], facing = 'left') {
    this.origin = origin;
    this.isMirrored = facing === 'right';
    this.parts = [];
  }

  orient([x, y, z]) {
    return this.isMirrored ? [y, x, z] : [x, y, z];
  }

  toWorld(point) {
    return this.orient(point).map((value, i) => value + this.origin[i]);
  }

  add(part, options = {}) {
    this.parts.push({ kind: 'fill', isDetail: false, hasOutline: true, ...part, ...options });
  }

  face(points, normal, color, options) {
    const worldNormal = this.orient(normal);
    const isVisible = worldNormal[0] + worldNormal[1] + worldNormal[2] > 1e-6;

    if (!isVisible) {
      return;
    }

    this.add({ d: pathFrom(points.map((point) => this.toWorld(point))), color, light: lightFor(worldNormal) }, options);
  }

  // Draws the visible faces of a convex solid. faces: [{ points, color }]
  convex(faces, options) {
    const center = average(faces.flatMap((face) => face.points));

    for (const { points, color } of faces) {
      const normal = normalOf(points);

      if (!normal) {
        continue;
      }

      const isOutward = dot(normal, subtract(average(points), center)) > 0;
      this.face(points, isOutward ? normal : normal.map((value) => -value), color, options);
    }
  }

  // Solid between two outlines with the same number of [x, y] points.
  loft(bottom, top, z0, z1, color, { topColor = color, ...options } = {}) {
    const low = bottom.map(([x, y]) => [x, y, z0]);
    const high = top.map(([x, y]) => [x, y, z1]);
    const sides = low.map((point, i) => {
      const next = (i + 1) % low.length;

      return { points: [point, low[next], high[next], high[i]], color };
    });

    this.convex([...sides, { points: high, color: topColor }], options);
  }

  box(x, y, z, w, d, h, color, options) {
    const outline = rectangle(x, y, w, d);
    this.loft(outline, outline, z, z + h, color, options);
  }

  // Box that gets narrower towards the top. An inset of half the width gives a pyramid or hip roof.
  taper(x, y, z, w, d, h, inset, color, options) {
    const top = rectangle(x + inset, y + inset, w - 2 * inset, d - 2 * inset);
    this.loft(rectangle(x, y, w, d), top, z, z + h, color, options);
  }

  // Roof with the ridge along x; the gable end is filled with the wall color.
  gable(x, y, z, w, d, h, roofColor, wallColor, options) {
    const middle = y + d / 2;
    const near = [[x, y, z], [x, y + d, z], [x, middle, z + h]];
    const far = near.map(([, py, pz]) => [x + w, py, pz]);
    const trim = 0.14;

    this.convex([
      { points: near, color: roofColor },
      { points: far, color: roofColor },
      { points: [near[0], far[0], far[2], near[2]], color: roofColor },
      { points: [near[1], far[1], far[2], near[2]], color: roofColor },
    ], options);

    const gableEnd = [[x + w, y + trim * d, z], [x + w, y + d - trim * d, z], [x + w, middle, z + h * (1 - 2 * trim)]];
    this.face(gableEnd, [1, 0, 0], wallColor, options);
  }

  // Flat rectangle on a wall that faces the front (+y).
  front(x, y, z, w, h, color, options) {
    this.face([[x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]], [0, 1, 0], color, { isDetail: true, ...options });
  }

  // Flat rectangle on a wall that faces the side (+x).
  side(x, y, z, d, h, color, options) {
    this.face([[x, y, z], [x, y + d, z], [x, y + d, z + h], [x, y, z + h]], [1, 0, 0], color, { isDetail: true, ...options });
  }

  // Flat rectangle facing up.
  top(x, y, z, w, d, color, options) {
    this.face(rectangle(x, y, w, d).map(([px, py]) => [px, py, z]), [0, 0, 1], color, { isDetail: true, ...options });
  }

  disc(cx, cy, z, r, color, options) {
    const [sx, sy] = project(this.toWorld([cx, cy, z]));
    const rx = r * CIRCLE_WIDTH * UNIT;
    const ry = r * CIRCLE_HEIGHT * UNIT;

    this.add({ d: `M${sx - rx} ${sy}A${rx} ${ry} 0 1 1 ${sx + rx} ${sy}A${rx} ${ry} 0 1 1 ${sx - rx} ${sy}Z`, color, light: LIGHT.top }, options);
  }

  // Round solid from radius r at the bottom to radius topR at the top; topR 0 gives a cone.
  cylinder(cx, cy, z, r, h, color, { topR = r, topColor = color, ...options } = {}) {
    const [sx, sy] = project(this.toWorld([cx, cy, z]));
    const scaleX = CIRCLE_WIDTH * UNIT;
    const scaleY = CIRCLE_HEIGHT * UNIT;
    const rise = h / CIRCLE_HEIGHT;
    const tangent = Math.asin(Math.max(-1, Math.min(1, (r - topR) / rise)));
    const at = (radius, angle, lift) => `${(sx + radius * Math.cos(angle) * scaleX).toFixed(2)} ${(sy + (radius * Math.sin(angle) - lift) * scaleY).toFixed(2)}`;
    const arc = (radius, isLarge, end) => `A${(radius * scaleX).toFixed(2)} ${(radius * scaleY).toFixed(2)} 0 ${isLarge ? 1 : 0} 0 ${end}`;

    const body = `M${at(r, Math.PI + tangent, 0)}${arc(r, tangent > 0, at(r, -tangent, 0))}L${at(topR, -tangent, rise)}${arc(topR, tangent < 0, at(topR, Math.PI + tangent, rise))}Z`;
    this.add({ d: body, color, light: ROUND_LIGHT }, options);

    const shadowStart = Math.PI / 3;
    const shadow = `M${at(r, shadowStart, 0)}${arc(r, false, at(r, -tangent, 0))}L${at(topR, -tangent, rise)}L${at(topR, shadowStart, rise)}Z`;
    this.add({ d: shadow, color, light: ROUND_SHADOW, isRoundShadow: true }, { ...options, hasOutline: false });

    if (topR > 0) {
      this.disc(cx, cy, z + h, topR, topColor, options);
    }
  }

  sphere(cx, cy, z, r, color, options) {
    const [sx, sy] = project(this.toWorld([cx, cy, z]));
    const radius = r * CIRCLE_WIDTH * UNIT;
    const edge = radius * Math.SQRT1_2;

    this.add({ d: `M${sx - radius} ${sy}A${radius} ${radius} 0 1 1 ${sx + radius} ${sy}A${radius} ${radius} 0 1 1 ${sx - radius} ${sy}Z`, color, light: 1 }, options);

    const shadow = `M${sx + edge} ${sy - edge}A${radius} ${radius} 0 0 1 ${sx - edge} ${sy + edge}A${radius * 1.25} ${radius * 1.25} 0 0 0 ${sx + edge} ${sy - edge}Z`;
    this.add({ d: shadow, color, light: ROUND_SHADOW, isRoundShadow: true }, { ...options, hasOutline: false });
  }

  // Half sphere standing on its flat side.
  dome(cx, cy, z, r, color, options) {
    const [sx, sy] = project(this.toWorld([cx, cy, z]));
    const rx = r * CIRCLE_WIDTH * UNIT;
    const ry = r * CIRCLE_HEIGHT * UNIT;

    this.add({ d: `M${sx - rx} ${sy}A${rx} ${rx} 0 0 1 ${sx + rx} ${sy}A${rx} ${ry} 0 0 1 ${sx - rx} ${sy}Z`, color, light: 1 }, options);

    const shadow = `M${sx + rx * 0.35} ${sy - rx * 0.937}A${rx} ${rx} 0 0 1 ${sx + rx} ${sy}A${rx} ${ry} 0 0 1 ${sx + rx * 0.5} ${sy + ry * 0.866}Q${sx + rx * 0.82} ${sy - rx * 0.2} ${sx + rx * 0.35} ${sy - rx * 0.937}Z`;
    this.add({ d: shadow, color, light: ROUND_SHADOW, isRoundShadow: true }, { ...options, hasOutline: false });
  }

  line(points, color, width, options) {
    this.add({ kind: 'line', d: pathFrom(points.map((point) => this.toWorld(point)), false), color, width }, options);
  }

  // Soft light around a lamp, only drawn at night.
  glow(cx, cy, z, r) {
    const [x, y] = project(this.toWorld([cx, cy, z]));
    this.add({ kind: 'glow', x, y, r: r * UNIT });
  }
}
