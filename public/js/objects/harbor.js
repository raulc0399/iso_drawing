const HULL_TOP = [[0.08, 0.2], [1.35, 0.2], [1.92, 0.5], [1.35, 0.8], [0.08, 0.8]];
const HULL_BOTTOM = [[0.2, 0.3], [1.25, 0.3], [1.6, 0.5], [1.25, 0.7], [0.2, 0.7]];

export const harbor = {
  lighthouse: {
    label: 'Lighthouse',
    size: [2, 2],
    height: 3.7,
    build(pen) {
      pen.box(0.25, 0.25, 0, 1.5, 1.5, 0.3, 'stone');
      pen.cylinder(1, 1, 0.3, 0.56, 0.75, 'white', { topR: 0.5 });
      pen.cylinder(1, 1, 1.05, 0.5, 0.65, 'main', { topR: 0.44 });
      pen.cylinder(1, 1, 1.7, 0.44, 0.65, 'white', { topR: 0.39 });
      pen.cylinder(1, 1, 2.35, 0.52, 0.1, 'dark');
      pen.cylinder(1, 1, 2.45, 0.28, 0.45, 'lamp');
      pen.cylinder(1, 1, 2.9, 0.4, 0.5, 'main', { topR: 0 });
      pen.front(0.82, 1.56, 0.3, 0.36, 0.6, 'woodDark');
      pen.glow(1, 1, 2.7, 2.6);
    },
  },

  warehouse: {
    label: 'Warehouse',
    size: [3, 2],
    height: 1.9,
    build(pen) {
      pen.box(0.1, 0.15, 0, 2.8, 1.7, 1.1, 'main');
      pen.front(0.4, 1.85, 0, 0.8, 0.8, 'woodDark');
      pen.front(0.78, 1.85, 0, 0.04, 0.8, 'wood');
      pen.front(1.6, 1.85, 0.5, 0.4, 0.32, 'window');
      pen.front(2.2, 1.85, 0.5, 0.4, 0.32, 'window');
      pen.gable(0.04, 0.03, 1.1, 2.92, 1.94, 0.75, 'metalDark', 'main');
      pen.side(2.9, 0.65, 0, 0.7, 0.85, 'woodDark');
      pen.side(2.96, 0.85, 1.25, 0.3, 0.22, 'window');
    },
  },

  'fisher-hut': {
    label: 'Fisher hut',
    size: [2, 1],
    height: 1.5,
    build(pen) {
      pen.box(0.1, 0.1, 0, 1.8, 0.8, 0.75, 'main');
      pen.front(0.28, 0.9, 0, 0.34, 0.58, 'white');
      pen.front(0.95, 0.9, 0.3, 0.32, 0.3, 'window');
      pen.front(1.42, 0.9, 0.3, 0.32, 0.3, 'window');
      pen.side(1.9, 0.36, 0.3, 0.28, 0.3, 'window');
      pen.gable(0.04, 0.02, 0.75, 1.92, 0.96, 0.65, 'woodDark', 'main');
    },
  },

  crane: {
    label: 'Crane',
    size: [2, 2],
    height: 3.5,
    build(pen) {
      const legs = [[0.35, 0.35], [1.45, 0.35], [0.35, 1.45], [1.45, 1.45]];

      for (const [x, y] of legs) {
        pen.box(x, y, 0, 0.2, 0.2, 1, 'main');
      }

      pen.box(0.3, 0.3, 1, 1.4, 1.4, 0.16, 'main');
      pen.box(0.85, 0.85, 1.16, 0.3, 0.3, 1.5, 'main');
      pen.box(0.62, 1.15, 1.16, 0.55, 0.45, 0.55, 'white');
      pen.front(0.7, 1.6, 1.34, 0.38, 0.28, 'window');
      pen.box(0.05, 0.9, 2.66, 0.35, 0.22, 0.3, 'metalDark');
      pen.box(0.4, 0.92, 2.72, 1.6, 0.16, 0.16, 'main');
      pen.box(0.92, 0.92, 2.88, 0.16, 0.16, 0.5, 'main');
      pen.line([[0.2, 1, 2.96], [1, 1, 3.36], [1.9, 1, 2.88]], 'dark', 1.6);
      pen.line([[1.85, 1.02, 2.72], [1.85, 1.02, 1.85]], 'dark', 1.4);
      pen.box(1.7, 0.86, 1.55, 0.3, 0.3, 0.3, 'wood');
    },
  },

  crates: {
    label: 'Crates',
    size: [1, 1],
    height: 0.9,
    build(pen) {
      pen.box(0.1, 0.12, 0, 0.42, 0.42, 0.42, 'wood');
      pen.box(0.55, 0.18, 0, 0.34, 0.34, 0.34, 'main');
      pen.box(0.15, 0.16, 0.42, 0.32, 0.32, 0.32, 'wood');
      pen.box(0.3, 0.58, 0, 0.36, 0.34, 0.34, 'wood');
      pen.front(0.34, 0.92, 0.13, 0.28, 0.07, 'woodDark');
      pen.side(0.66, 0.62, 0.13, 0.26, 0.07, 'woodDark');
    },
  },

  barrels: {
    label: 'Barrels',
    size: [1, 1],
    height: 0.6,
    build(pen) {
      for (const [x, y] of [[0.32, 0.3], [0.7, 0.36], [0.42, 0.7]]) {
        pen.cylinder(x, y, 0, 0.16, 0.14, 'woodDark');
        pen.cylinder(x, y, 0.14, 0.17, 0.2, 'wood');
        pen.cylinder(x, y, 0.34, 0.16, 0.12, 'woodDark', { topColor: 'wood' });
      }
    },
  },

  boat: {
    label: 'Rowing boat',
    size: [2, 1],
    height: 0.5,
    surface: 'water',
    build(pen) {
      pen.loft(HULL_BOTTOM, HULL_TOP, -0.05, 0.32, 'main', { topColor: 'white' });
      pen.loft([[0.18, 0.28], [1.32, 0.28], [1.72, 0.5], [1.32, 0.72], [0.18, 0.72]], [[0.18, 0.28], [1.32, 0.28], [1.72, 0.5], [1.32, 0.72], [0.18, 0.72]], 0.32, 0.325, 'woodDark', { isDetail: true });
      pen.box(0.45, 0.24, 0.32, 0.16, 0.52, 0.03, 'wood', { isDetail: true });
      pen.box(1, 0.24, 0.32, 0.16, 0.52, 0.03, 'wood', { isDetail: true });
    },
  },

  sailboat: {
    label: 'Sailboat',
    size: [2, 1],
    height: 2.3,
    surface: 'water',
    build(pen) {
      pen.loft(HULL_BOTTOM, HULL_TOP, -0.05, 0.36, 'main', { topColor: 'wood' });
      pen.box(0.3, 0.34, 0.36, 0.5, 0.32, 0.18, 'white');
      pen.box(0.96, 0.47, 0.36, 0.06, 0.06, 1.9, 'woodDark');
      pen.face([[0.95, 0.53, 2.15], [0.95, 0.53, 0.62], [0.12, 0.53, 0.62]], [0, 1, 0], 'cloth');
      pen.face([[1.05, 0.53, 1.95], [1.05, 0.53, 0.62], [1.78, 0.53, 0.5]], [0, 1, 0], 'main');
    },
  },

  buoy: {
    label: 'Buoy',
    size: [1, 1],
    height: 0.9,
    surface: 'water',
    build(pen) {
      pen.disc(0.5, 0.5, 0, 0.34, 'foam', { isDetail: true });
      pen.cylinder(0.5, 0.5, 0, 0.23, 0.16, 'white');
      pen.cylinder(0.5, 0.5, 0.16, 0.19, 0.5, 'main', { topR: 0.06 });
      pen.sphere(0.5, 0.5, 0.74, 0.06, 'lamp');
      pen.glow(0.5, 0.5, 0.74, 0.6);
    },
  },
};
