// Shared helpers for the ground layouts of the themes.

export function grid(size, value) {
  return Array.from({ length: size }, () => Array(size).fill(value));
}

export function transpose(rows) {
  return rows[0].map((_, x) => rows.map((row) => row[x]));
}

export function fillArea(ground, x, y, w, d, tile) {
  for (let row = y; row < y + d; row++) {
    for (let column = x; column < x + w; column++) {
      if (ground[row]?.[column] !== undefined) {
        ground[row][column] = tile;
      }
    }
  }
}

export function cutCorners(ground, random, { emptyTile = '.', maxCut = 2 } = {}) {
  const last = ground.length - 1;

  for (const [cornerX, cornerY] of [[0, 0], [last, 0], [0, last], [last, last]]) {
    const cut = random.integer(0, maxCut);

    for (let y = 0; y <= last; y++) {
      for (let x = 0; x <= last; x++) {
        if (Math.abs(x - cornerX) + Math.abs(y - cornerY) < cut) {
          ground[y][x] = emptyTile;
        }
      }
    }
  }
}
