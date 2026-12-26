import { Pen } from './iso.js';
import { cellNoise } from './random.js';
import { groundDepth, groundWidth, surfaceHeight, tileAt } from './scene.js';
import { BASE_DEPTH, EMPTY_TILE, ROOM_BASE_DEPTH, TILES, WALL_HEIGHT, WALL_THICKNESS } from './terrain.js';
import { THEMES } from './themes.js';

const SURFACE_THICKNESS = 0.18;
const CHECKER_LIGHT = 0.965;
const EDGE = { isInkOnly: true };
const TEXTURE = { isDetail: true, opacity: 0.3 };

function hasWalls(scene) {
  return Boolean(THEMES[scene.theme].hasWalls);
}

export function baseHeight(scene) {
  return -(hasWalls(scene) ? ROOM_BASE_DEPTH : BASE_DEPTH);
}

function drawGrass(pen, x, y, z) {
  if (cellNoise(x, y) > 0.4) {
    return;
  }

  const left = 0.2 + cellNoise(x, y, 1) * 0.5;
  const front = 0.2 + cellNoise(x, y, 2) * 0.5;
  pen.line([[left, front, z + 0.1], [left + 0.04, front + 0.04, z], [left + 0.12, front - 0.04, z + 0.12]], 'leafy', 1.6, { isDetail: true });
}

function drawWater(pen, x, y, z) {
  if (cellNoise(x, y) > 0.55) {
    return;
  }

  const front = 0.25 + cellNoise(x, y, 1) * 0.5;
  pen.line([[0.2, front, z], [0.45 + cellNoise(x, y, 2) * 0.35, front, z]], 'foam', 1.8, { isDetail: true });
}

function drawBoards(pen, x, y, z) {
  for (const front of [0.25, 0.5, 0.75, 1]) {
    pen.line([[0, front, z], [1, front, z]], 'woodDark', 1, TEXTURE);
  }

  const joint = cellNoise(x, y) > 0.5 ? 0.25 : 0.75;
  pen.line([[joint, 0.25, z], [joint, 0.5, z]], 'woodDark', 1, TEXTURE);
  pen.line([[1 - joint, 0.75, z], [1 - joint, 1, z]], 'woodDark', 1, TEXTURE);
}

function drawSlab(pen, x, y, z) {
  pen.line([[0.04, 0.04, z], [0.96, 0.04, z], [0.96, 0.96, z], [0.04, 0.96, z], [0.04, 0.04, z]], 'stoneDark', 1, TEXTURE);
}

function drawPebbles(pen, x, y, z) {
  if (cellNoise(x, y) > 0.45) {
    return;
  }

  pen.disc(0.25 + cellNoise(x, y, 1) * 0.5, 0.25 + cellNoise(x, y, 2) * 0.5, z, 0.05, 'stoneDark', TEXTURE);
}

function drawPock(pen, x, y, z) {
  if (cellNoise(x, y) > 0.35) {
    return;
  }

  pen.disc(0.3 + cellNoise(x, y, 1) * 0.4, 0.3 + cellNoise(x, y, 2) * 0.4, z, 0.08 + cellNoise(x, y, 3) * 0.12, 'crater', { isDetail: true });
}

const TEXTURES = {
  grass: drawGrass,
  water: drawWater,
  planks: drawBoards,
  floor: drawBoards,
  paving: drawSlab,
  pad: drawSlab,
  path: drawPebbles,
  sand: drawPebbles,
  moon: drawPock,
};

// Side of a tile that is higher than its neighbor: a strip of surface color above soil.
function drawCliff(pen, top, bottom, surface, drawWall) {
  const strip = Math.min(SURFACE_THICKNESS, top - bottom);

  if (top - strip > bottom) {
    drawWall(bottom, top - strip - bottom, 'soil');
  }

  drawWall(top - strip, strip, surface);
}

// Ground lines for the paper version: only where the surface or the height changes.
function drawEdges(pen, scene, x, y, z, low) {
  const tile = tileAt(scene, x, y);
  const heightAt = (nx, ny) => (tileAt(scene, nx, ny) === EMPTY_TILE ? null : surfaceHeight(scene, nx, ny));
  const differs = (nx, ny) => heightAt(nx, ny) !== z || tileAt(scene, nx, ny) !== tile;
  const isLower = (nx, ny) => heightAt(nx, ny) === null || heightAt(nx, ny) < z;
  const line = (points) => pen.line(points, 'dark', 1, EDGE);

  if (differs(x, y - 1)) {
    line([[0, 0, z], [1, 0, z]]);
  }

  if (differs(x - 1, y)) {
    line([[0, 0, z], [0, 1, z]]);
  }

  if (isLower(x, y + 1)) {
    line([[0, 1, z], [1, 1, z]]);

    if (heightAt(x, y + 1) === null) {
      line([[0, 1, low.front], [1, 1, low.front]]);
    }

    if (heightAt(x - 1, y) !== z || !isLower(x - 1, y + 1)) {
      line([[0, 1, z], [0, 1, low.front]]);
    }

    if (heightAt(x + 1, y) !== z || !isLower(x + 1, y + 1)) {
      line([[1, 1, z], [1, 1, low.front]]);
    }
  }

  if (isLower(x + 1, y)) {
    line([[1, 0, z], [1, 1, z]]);

    if (heightAt(x + 1, y) === null) {
      line([[1, 0, low.side], [1, 1, low.side]]);
    }

    if (heightAt(x, y - 1) !== z || !isLower(x + 1, y - 1)) {
      line([[1, 0, z], [1, 0, low.side]]);
    }

    if (heightAt(x, y + 1) !== z || !isLower(x + 1, y + 1)) {
      line([[1, 1, z], [1, 1, low.side]]);
    }
  }
}

export function tileParts(scene, x, y) {
  const pen = new Pen([x, y, 0]);
  const surface = TILES[tileAt(scene, x, y)];
  const z = surfaceHeight(scene, x, y);
  const lowest = baseHeight(scene);
  const floorOf = (nx, ny) => (tileAt(scene, nx, ny) === EMPTY_TILE ? lowest : surfaceHeight(scene, nx, ny));
  const low = { front: floorOf(x, y + 1), side: floorOf(x + 1, y) };
  const plain = { isDetail: false, hasOutline: false };

  if (low.front < z) {
    drawCliff(pen, z, low.front, surface, (bottom, height, color) => pen.front(0, 1, bottom, 1, height, color, plain));
  }

  if (low.side < z) {
    drawCliff(pen, z, low.side, surface, (bottom, height, color) => pen.side(1, 0, bottom, 1, height, color, plain));
  }

  const light = (x + y) % 2 ? CHECKER_LIGHT : 1;
  pen.top(0, 0, z, 1, 1, surface, { ...plain, light });
  TEXTURES[surface]?.(pen, x, y, z);
  drawEdges(pen, scene, x, y, z, low);

  return pen.parts;
}

// Back walls of a room, standing just outside the ground.
export function wallParts(scene) {
  if (!hasWalls(scene)) {
    return [];
  }

  const pen = new Pen();
  const width = groundWidth(scene);
  const depth = groundDepth(scene);
  const base = baseHeight(scene);
  const height = WALL_HEIGHT - base;
  const windowX = width / 2 - 0.8;

  pen.box(-WALL_THICKNESS, -WALL_THICKNESS, base, WALL_THICKNESS, depth + WALL_THICKNESS, height, 'wallpaper');
  pen.box(0, -WALL_THICKNESS, base, width, WALL_THICKNESS, height, 'wallpaper');
  pen.front(0, 0, 0, width, 0.14, 'skirting');
  pen.side(0, 0, 0, depth, 0.14, 'skirting');

  pen.front(windowX - 0.1, 0, 1.3, 1.8, 1.4, 'skirting', { isDetail: false });
  pen.front(windowX, 0, 1.4, 0.76, 1.2, 'window');
  pen.front(windowX + 0.84, 0, 1.4, 0.76, 1.2, 'window');

  pen.side(0, depth / 2 - 0.6, 1.5, 1.2, 0.9, 'woodDark', { isDetail: false });
  pen.side(0, depth / 2 - 0.5, 1.6, 1, 0.7, 'water');
  pen.side(0, depth / 2 - 0.5, 1.6, 1, 0.28, 'leafy');

  return pen.parts;
}
