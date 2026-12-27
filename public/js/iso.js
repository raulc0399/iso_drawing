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

export function rectangle(x, y, w, d) {
  return [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
}

// Rectangle with a round top, e.g. for windows.
export function arch(u, v, w, h) {
  const radius = w / 2;
  const steps = 6;
  const curve = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (Math.PI * i) / steps;

    return [u + radius + radius * Math.cos(angle), v + h - radius + radius * Math.sin(angle)];
  });

  return [[u, v], [u + w, v], ...curve];
}

export function ellipse(u, v, radiusU, radiusV = radiusU, steps = 14) {
  return Array.from({ length: steps }, (_, i) => {
    const angle = (2 * Math.PI * i) / steps;

    return [u + radiusU * Math.cos(angle), v + radiusV * Math.sin(angle)];
  });
}

// Planes for Pen.panels and Pen.strokes. They turn [u, v] into a point; "out" lifts it off the plane.
export function frontWall(y) {
  return { normal: [0, 1, 0], at: ([u, v, out = 0]) => [u, y + out, v] };
}

export function sideWall(x) {
  return { normal: [1, 0, 0], at: ([u, v, out = 0]) => [x + out, u, v] };
}

export function floorPlane(z) {
  return { normal: [0, 0, 1], at: ([u, v, out = 0]) => [u, v, z + out] };
}

// Upright plane that faces the viewer, with [x, y, z] at its origin. One unit is as long as UNIT on screen.
export function screenPlane([x, y, z]) {
  const across = 0.5 / COS30;

  return { normal: [Math.sqrt(1 / 3), Math.sqrt(1 / 3), Math.sqrt(1 / 3)], at: ([u, v]) => [x + u * across, y - u * across, z + v] };
}

// Adds points between the given ones along a smooth curve (Catmull-Rom).
function smoothCurve(points, steps = 4) {
  return points.flatMap((point, i) => {
    const next = points[i + 1];

    if (!next) {
      return [point];
    }

    const before = points[i - 1] ?? point;
    const after = points[i + 2] ?? next;

    return Array.from({ length: steps }, (_, step) => {
      const t = step / steps;

      return point.map((value, axis) => 0.5 * (2 * value + (next[axis] - before[axis]) * t + (2 * before[axis] - 5 * value + 4 * next[axis] - after[axis]) * t ** 2 + (3 * value - before[axis] - 3 * next[axis] + after[axis]) * t ** 3));
    });
  });
}

/**
 * Collects the drawable parts of one object, in local grid coordinates.
 * Parts must be added back to front: low x/y first, bottom before top.
 * Facing "right" mirrors the object by swapping x and y.
 *
 * Options for every shape:
 *   isDetail   only drawn from the "Details" step on, with a thin outline
 *   isThin     a main shape that is too small for a thick outline
 *   isClear    glass or net that does not hide what is behind it in the line drawing
 *   isMarking  paint on the ground, without an outline in the finished picture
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
    this.faces([points], normal, color, options);
  }

  // Many polygons with the same direction and color as one part.
  faces(polygons, normal, color, options) {
    const worldNormal = this.orient(normal);
    const isVisible = worldNormal[0] + worldNormal[1] + worldNormal[2] > 1e-6;

    if (!isVisible) {
      return;
    }

    const d = polygons.map((points) => pathFrom(points.map((point) => this.toWorld(point)))).join('');
    this.add({ d, color, light: lightFor(worldNormal) }, options);
  }

  // Many shapes of [u, v] points on one plane as one part, e.g. all windows of a wall.
  panels(plane, shapes, color, options) {
    this.faces(shapes.map((shape) => shape.map(plane.at)), plane.normal, color, { isDetail: true, ...options });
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

  // Many boxes [x, y, z, w, d, h] of one color as three parts. They must not hide each other.
  boxes(list, color, { topColor = color, ...options } = {}) {
    this.faces(list.map(([x, y, z, w, d, h]) => rectangle(x, y, w, d).map(([px, py]) => [px, py, z + h])), [0, 0, 1], topColor, options);
    this.faces(list.map(([x, y, z, w, d, h]) => rectangle(y, z, d, h).map(sideWall(x + w).at)), [1, 0, 0], color, options);
    this.faces(list.map(([x, y, z, w, d, h]) => rectangle(x, z, w, h).map(frontWall(y + d).at)), [0, 1, 0], color, options);
  }

  // Solid with the same outline along its whole depth, e.g. a car body.
  // contour: [x, z] points over the top, from the lowest x to the highest x.
  extrude(contour, y, d, color, options) {
    contour.slice(1).forEach(([x, z], i) => {
      const [startX, startZ] = contour[i];
      const length = Math.hypot(x - startX, z - startZ);

      this.face([[startX, y, startZ], [x, y, z], [x, y + d, z], [startX, y + d, startZ]], [(startZ - z) / length, 0, (x - startX) / length], color, options);
    });

    this.face(contour.map(frontWall(y + d).at), [0, 1, 0], color, options);
  }

  /**
   * Round body around the axis "x" or "z" through center, e.g. a balloon.
   * profile: [position on the axis, radius] from the start to the end of the axis.
   * colors: one per stripe, the stripes run from end to end.
   */
  roundBody(axis, center, profile, colors, options) {
    const at = (position, radius, angle) => {
      const across = [radius * Math.cos(angle), radius * Math.sin(angle)];
      const offset = axis === 'x' ? [position, ...across] : [...across, position];

      return offset.map((value, i) => value + center[i]);
    };

    // The viewer looks along [-1, -1, -1], so the visible half is centered on 45 degrees.
    const middle = Math.PI / 4;
    const curve = smoothCurve(profile);
    const visible = curve.map(([position, radius], i) => {
      const [before, after] = [curve[i - 1] ?? curve[i], curve[i + 1] ?? curve[i]];
      const slope = (before[1] - after[1]) / (after[0] - before[0]);

      return { position, radius, reach: Math.acos(Math.max(-1, Math.min(1, -slope / Math.SQRT2))) };
    });
    const pointOn = ({ position, radius, reach }, angle) => at(position, radius, middle + Math.max(-reach, Math.min(reach, angle - middle)));
    const strip = (start, end, rings = visible) => {
      const edge = (angle) => rings.map((ring) => pointOn(ring, angle));
      const opening = [0.75, 0.5, 0.25].map((share) => pointOn(rings[0], start + (end - start) * share));

      return [...edge(start), ...edge(end).reverse(), ...opening];
    };

    const first = middle - Math.PI;
    const step = (2 * Math.PI) / colors.length;
    const silhouette = strip(first, first + 2 * Math.PI, visible.filter(({ reach }) => reach > 0 && reach < Math.PI));
    this.faces([silhouette], [0, 0, 1], colors[0], options);

    for (const color of new Set(colors)) {
      const strips = colors.flatMap((other, i) => (other === color ? [strip(first + i * step, first + (i + 1) * step)] : []));
      this.faces(strips, [0, 0, 1], color, { ...options, isDetail: true, light: 1 });
    }

    const isShadowAfter = axis === 'z' && this.isMirrored;
    const shadow = isShadowAfter ? strip(middle + Math.PI * 0.22, middle + Math.PI * 0.6) : strip(middle - Math.PI * 0.6, middle - Math.PI * 0.22);
    this.faces([shadow], [0, 0, 1], colors[0], { ...options, light: ROUND_SHADOW, isRoundShadow: true, hasOutline: false });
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
    this.lines([points], color, width, options);
  }

  // Many lines of one color as one part.
  lines(list, color, width, options) {
    const d = list.map((points) => pathFrom(points.map((point) => this.toWorld(point)), false)).join('');
    this.add({ kind: 'line', d, color, width }, options);
  }

  // Many lines of [u, v] points on one plane as one part.
  strokes(plane, list, color, width, options) {
    this.lines(list.map((points) => points.map(plane.at)), color, width, { isDetail: true, ...options });
  }

  // Soft light around a lamp, only drawn at night.
  glow(cx, cy, z, r) {
    const [x, y] = project(this.toWorld([cx, cy, z]));
    this.add({ kind: 'glow', x, y, r: r * UNIT });
  }
}
