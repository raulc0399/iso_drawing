import { nightTint, shade } from './color.js';
import { baseHeight, tileParts, wallParts } from './ground.js';
import { Pen, UNIT, project } from './iso.js';
import { OBJECT_TYPES, colorRoleOf } from './objects/index.js';
import { footprintOf, groundDepth, groundWidth, paletteOf, surfaceHeight, tileAt } from './scene.js';
import { EMPTY_TILE, WALL_HEIGHT, WALL_THICKNESS } from './terrain.js';
import { THEMES } from './themes.js';

export const PAPER = '#ffffff';

const NIGHT_BACKGROUND = '#12183c';
const NIGHT_LIGHTS = { window: '#ffd27a', lamp: '#fff0b0', fire: '#ff9a45' };
const GROUND_SHADOW_DROP = 1.1;
const SCENE_PADDING = UNIT * 0.8;

const HATCH_LIGHT_LIMIT = 0.93;
const HATCH_DARK_LIMIT = 0.75;

const GLOW_DEFS = '<radialGradient id="glow"><stop offset="0" stop-color="#ffdf8f" stop-opacity=".55"/><stop offset="1" stop-color="#ffdf8f" stop-opacity="0"/></radialGradient>';

function hatchPattern(id, spacing, color) {
  return `<pattern id="${id}" width="${spacing}" height="${spacing}" patternUnits="userSpaceOnUse" patternTransform="rotate(60)"><rect width="${spacing}" height="${spacing}" fill="${PAPER}"/><path d="M0 0H${spacing}" stroke="${color}" stroke-width="1"/></pattern>`;
}

export function hatchDefs(color) {
  return hatchPattern('hatch-light', 7, color) + hatchPattern('hatch-dark', 3.2, color);
}

function objectOrigin(scene, { x, y }) {
  return [x, y, surfaceHeight(scene, x, y)];
}

function objectParts(scene, object) {
  const pen = new Pen(objectOrigin(scene, object), object.facing);
  const type = OBJECT_TYPES[object.type];
  const [w, d] = type.size;

  if (type.hasShadow !== false && type.surface !== 'water') {
    const isSmall = w * d === 1;

    if (isSmall) {
      pen.disc(0.55, 0.5, 0, 0.36, 'shadow', { kind: 'shadow' });
    } else {
      const { w: worldW, d: worldD } = footprintOf(object);
      const shadowPen = new Pen(pen.origin);
      shadowPen.top(0.15, 0, 0, worldW - 0.15, worldD - 0.12, 'shadow', { kind: 'shadow' });
      pen.parts.push(...shadowPen.parts);
    }
  }

  type.build(pen);

  return pen.parts;
}

export function boxParts(scene, object) {
  const pen = new Pen(objectOrigin(scene, object), object.facing);
  const { size: [w, d], height } = OBJECT_TYPES[object.type];
  pen.box(0, 0, 0, w, d, height, 'white');

  return pen.parts;
}

function isBehind(a, b) {
  const isBehindX = a.x + a.w <= b.x;
  const isBehindY = a.y + a.d <= b.y;
  const isInFrontX = b.x + b.w <= a.x;
  const isInFrontY = b.y + b.d <= a.y;

  return (isBehindX && !isInFrontY) || (isBehindY && !isInFrontX);
}

// Back to front. A plain sort is not enough because objects cover several tiles.
function sortByDepth(items) {
  const candidates = [...items].sort((a, b) => a.area.x + a.area.y - b.area.x - b.area.y);
  const sorted = [];
  const visited = new Set();

  const visit = (item) => {
    if (visited.has(item)) {
      return;
    }

    visited.add(item);

    for (const other of candidates) {
      const isUnderneath = item.object && !other.object && isTouching(item.area, other.area);

      if (!visited.has(other) && (isUnderneath || isBehind(other.area, item.area))) {
        visit(other);
      }
    }

    sorted.push(item);
  };

  candidates.forEach(visit);

  return sorted;
}

function isTouching(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;
}

function tilesOf(scene) {
  const tiles = [];

  for (let y = 0; y < groundDepth(scene); y++) {
    for (let x = 0; x < groundWidth(scene); x++) {
      if (tileAt(scene, x, y) !== EMPTY_TILE) {
        tiles.push({ x, y, w: 1, d: 1 });
      }
    }
  }

  return tiles;
}

// The part of the drawing plane a scene covers. Paper versions leave out the shadow below the ground.
export function boundsOf(scene, { hasGroundShadow = true } = {}) {
  const width = groundWidth(scene);
  const depth = groundDepth(scene);
  const base = baseHeight(scene) - (hasGroundShadow ? GROUND_SHADOW_DROP : 0);
  const points = [[0, 0, 0], [width, 0, base], [0, depth, base], [width, depth, base]];

  if (THEMES[scene.theme].hasWalls) {
    points.push([-WALL_THICKNESS, -WALL_THICKNESS, WALL_HEIGHT], [width, 0, WALL_HEIGHT], [0, depth, WALL_HEIGHT]);
  }

  for (const object of scene.objects) {
    points.push([object.x, object.y, surfaceHeight(scene, object.x, object.y) + OBJECT_TYPES[object.type].height]);
  }

  return boundsAround(points, SCENE_PADDING);
}

function boundsAround(points, padding) {
  const projected = points.map(project);
  const xs = projected.map(([x]) => x);
  const ys = projected.map(([, y]) => y);
  const x = Math.floor(Math.min(...xs) - padding);
  const y = Math.floor(Math.min(...ys) - padding);

  return { x, y, width: Math.ceil(Math.max(...xs) + padding) - x, height: Math.ceil(Math.max(...ys) + padding) - y };
}

/**
 * Styles turn a part into SVG attributes, or null to skip the part.
 * colorStyle is the finished picture, inkStyle is the line drawing on paper.
 */
function colorStyle(scene) {
  const { colors, background, ...lists } = paletteOf(scene);
  const isNight = scene.time === 'night';

  return (part, object) => {
    if (part.isInkOnly || (part.kind === 'glow' && !isNight)) {
      return null;
    }

    if (part.kind === 'glow') {
      return 'fill="url(#glow)"';
    }

    if (part.kind === 'shadow') {
      return 'fill="#2a2450" fill-opacity=".16"';
    }

    const isLit = isNight && part.color in NIGHT_LIGHTS;
    const base = part.color === 'main' ? objectColor(object, lists) : colors[part.color];
    const tinted = isNight ? nightTint(base) : base;
    const color = isLit ? NIGHT_LIGHTS[part.color] : shade(tinted, part.light ?? 1);

    if (part.kind === 'line') {
      return `fill="none" stroke="${color}" stroke-width="${part.width}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${part.opacity ?? 1}"`;
    }

    // The thin stroke in the same color closes hairline gaps between neighboring faces.
    return `fill="${color}" stroke="${color}" stroke-width=".7" stroke-linejoin="round" opacity="${part.opacity ?? 1}"`;
  };
}

function objectColor({ type, color }, lists) {
  const options = lists[colorRoleOf(type)];

  return typeof color === 'string' ? color : options[Math.abs(color) % options.length];
}

function hatchFill(light) {
  if (light >= HATCH_LIGHT_LIMIT) {
    return PAPER;
  }

  return light >= HATCH_DARK_LIMIT ? 'url(#hatch-light)' : 'url(#hatch-dark)';
}

export function inkStyle({ outline, detail = null, isHatched = false, width = 1.3 }) {
  return (part) => {
    const needsHatching = part.kind === 'shadow' || part.isRoundShadow;
    const color = part.isDetail && part.kind !== 'shadow' ? detail : outline;

    if (part.kind === 'glow' || !color || (needsHatching && !isHatched)) {
      return null;
    }

    if (part.kind === 'shadow') {
      return 'fill="url(#hatch-light)"';
    }

    const lineWidth = part.isDetail ? width * 0.8 : width;

    if (part.kind === 'line') {
      // Ground texture such as boards stays fainter than the objects on it.
      return `fill="none" stroke="${color}" stroke-width="${part.opacity ? lineWidth / 2 : lineWidth}" stroke-opacity="${part.opacity ? 0.6 : 1}" stroke-linecap="round" stroke-linejoin="round"`;
    }

    const fill = isHatched ? hatchFill(part.light) : PAPER;

    return part.hasOutline ? `fill="${fill}" stroke="${color}" stroke-width="${lineWidth}" stroke-linejoin="round"` : `fill="${fill}" stroke="${PAPER}" stroke-width=".7"`;
  };
}

function paint(parts, style, object) {
  return parts.map((part) => {
    const attributes = style(part, object);

    if (attributes === null) {
      return '';
    }

    return part.kind === 'glow' ? `<circle cx="${part.x}" cy="${part.y}" r="${part.r}" ${attributes}/>` : `<path d="${part.d}" ${attributes}/>`;
  }).join('');
}

// Draws ground, walls and objects back to front with the given style.
export function paintScene(scene, style, partsOf = objectParts) {
  const tiles = tilesOf(scene).map((area) => ({ area }));
  const objects = scene.objects.map((object) => ({ area: footprintOf(object), object }));

  const drawn = sortByDepth([...tiles, ...objects]).map(({ area, object }) => {
    if (object) {
      return `<g data-id="${escapeAttribute(object.id)}">${paint(partsOf(scene, object), style, object)}</g>`;
    }

    return `<g data-tile="${area.x},${area.y}">${paint(tileParts(scene, area.x, area.y), style)}</g>`;
  });

  return paint(wallParts(scene), style) + drawn.join('');
}

function escapeAttribute(text) {
  return text.replace(/[&"<>]/g, (character) => `&#${character.charCodeAt(0)};`);
}

export function backgroundOf(scene) {
  return scene.time === 'night' ? NIGHT_BACKGROUND : paletteOf(scene).background;
}

function groundShadow(scene) {
  const pen = new Pen();
  const z = baseHeight(scene) - GROUND_SHADOW_DROP;

  for (const { x, y } of tilesOf(scene)) {
    pen.top(x, y, z, 1, 1, 'shadow');
  }

  return `<path d="${pen.parts.map(({ d }) => d).join('')}" fill="#2a2450" fill-opacity=".13"/>`;
}

export function svgDocument(bounds, content, { defs = '', background = null } = {}) {
  const { x, y, width, height } = bounds;
  const backdrop = background ? `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${background}"/>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" width="${width}" height="${height}"><defs>${defs}</defs>${backdrop}${content}</svg>`;
}

export function renderScene(scene, { hasBackground = false, overlay = '' } = {}) {
  const defs = scene.time === 'night' ? GLOW_DEFS : '';
  const content = groundShadow(scene) + paintScene(scene, colorStyle(scene)) + overlay;

  return svgDocument(boundsOf(scene), content, { defs, background: hasBackground ? backgroundOf(scene) : null });
}

// Dashed boxes around marked objects.
export function renderMarks(scene, ids, color) {
  return scene.objects.filter(({ id }) => ids.includes(id)).map((object) => {
    const outline = boxParts(scene, object).map(({ d }) => d).join('');

    return `<path d="${outline}" fill="${color}" fill-opacity=".08" stroke="${color}" stroke-width="2" stroke-dasharray="6 4" stroke-linejoin="round" pointer-events="none"/>`;
  }).join('');
}

export function renderObject(scene, type, color = 0) {
  const { size: [w, d], height } = OBJECT_TYPES[type];
  const object = { id: type, type, x: 0, y: 0, facing: 'left', color };
  const plain = { ...scene, time: 'day', ground: ['.'], levels: ['0'], objects: [] };
  const bounds = boundsAround([[0, 0, height], [w, 0, 0], [0, d, 0], [w, d, 0]], UNIT * 0.15);

  return svgDocument(bounds, paint(objectParts(plain, object), colorStyle(plain), object));
}
