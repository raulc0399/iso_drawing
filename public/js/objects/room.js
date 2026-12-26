export const room = {
  bed: {
    label: 'Bed',
    size: [2, 3],
    height: 1.1,
    build(pen) {
      pen.box(0.1, 0.05, 0, 1.8, 0.14, 1.05, 'woodDark');
      pen.box(0.12, 0.19, 0.08, 1.76, 2.6, 0.24, 'wood');
      pen.box(0.16, 0.19, 0.32, 1.68, 2.55, 0.2, 'white');
      pen.box(0.25, 0.28, 0.52, 0.7, 0.45, 0.12, 'cloth');
      pen.box(1.05, 0.28, 0.52, 0.7, 0.45, 0.12, 'cloth');
      pen.box(0.13, 1, 0.3, 1.74, 1.78, 0.27, 'main');
      pen.top(0.13, 1, 0.57, 1.74, 0.24, 'white');
    },
  },

  sofa: {
    label: 'Sofa',
    size: [2, 1],
    height: 0.9,
    build(pen) {
      pen.box(0.05, 0.05, 0.08, 1.9, 0.26, 0.76, 'main');
      pen.box(0.05, 0.31, 0.08, 0.24, 0.6, 0.46, 'main');
      pen.box(0.29, 0.31, 0.08, 0.7, 0.6, 0.28, 'main');
      pen.box(1.01, 0.31, 0.08, 0.7, 0.6, 0.28, 'main');
      pen.box(0.4, 0.34, 0.36, 0.34, 0.12, 0.3, 'straw', { isDetail: true });
      pen.box(1.71, 0.31, 0.08, 0.24, 0.6, 0.46, 'main');
    },
  },

  armchair: {
    label: 'Armchair',
    size: [1, 1],
    height: 0.9,
    build(pen) {
      pen.box(0.1, 0.08, 0.08, 0.8, 0.22, 0.76, 'main');
      pen.box(0.1, 0.3, 0.08, 0.17, 0.58, 0.42, 'main');
      pen.box(0.27, 0.3, 0.08, 0.46, 0.58, 0.26, 'main');
      pen.box(0.73, 0.3, 0.08, 0.17, 0.58, 0.42, 'main');
    },
  },

  desk: {
    label: 'Desk',
    size: [2, 1],
    height: 1.2,
    build(pen) {
      pen.box(0.12, 0.12, 0, 0.08, 0.08, 0.62, 'woodDark');
      pen.box(0.12, 0.74, 0, 0.08, 0.08, 0.62, 'woodDark');
      pen.box(1.3, 0.12, 0, 0.55, 0.7, 0.62, 'wood');
      pen.front(1.38, 0.82, 0.08, 0.39, 0.2, 'woodDark');
      pen.front(1.38, 0.82, 0.35, 0.39, 0.2, 'woodDark');
      pen.box(0.06, 0.08, 0.62, 1.88, 0.8, 0.07, 'wood');
      pen.box(0.55, 0.24, 0.69, 0.7, 0.05, 0.46, 'dark');
      pen.front(0.6, 0.29, 0.74, 0.6, 0.36, 'window');
      pen.cylinder(1.6, 0.4, 0.69, 0.07, 0.15, 'main', { isDetail: true });
    },
  },

  bookshelf: {
    label: 'Bookshelf',
    size: [2, 1],
    height: 2.1,
    build(pen) {
      const books = ['main', 'cloth', 'leafy', 'straw', 'metalDark', 'flower'];

      pen.box(0.08, 0.05, 0, 1.84, 0.45, 2.05, 'wood');

      for (let shelf = 0; shelf < 4; shelf++) {
        const z = 0.1 + shelf * 0.49;
        pen.front(0.16, 0.5, z, 1.68, 0.41, 'woodDark');

        for (let i = 0; i < 9; i++) {
          if ((i + shelf * 2) % 7 === 5) {
            continue;
          }

          pen.front(0.2 + i * 0.17, 0.5, z, 0.14, 0.26 + ((i * 3 + shelf) % 4) * 0.04, books[(i + shelf) % books.length]);
        }
      }
    },
  },

  wardrobe: {
    label: 'Wardrobe',
    size: [2, 1],
    height: 2.2,
    build(pen) {
      pen.box(0.12, 0.06, 0, 1.76, 0.7, 2.05, 'main');
      pen.box(0.06, 0.02, 2.05, 1.88, 0.8, 0.1, 'main');
      pen.front(0.24, 0.76, 0.16, 0.7, 1.72, 'cloth');
      pen.front(1.06, 0.76, 0.16, 0.7, 1.72, 'cloth');
      pen.front(0.84, 0.76, 0.95, 0.05, 0.2, 'dark');
      pen.front(1.11, 0.76, 0.95, 0.05, 0.2, 'dark');
    },
  },

  fireplace: {
    label: 'Fireplace',
    size: [2, 1],
    height: 3,
    build(pen) {
      pen.box(0.55, 0, 1.1, 0.9, 0.4, 1.85, 'stone');
      pen.box(0.12, 0, 0, 1.76, 0.6, 1, 'stone');
      pen.front(0.52, 0.6, 0, 0.96, 0.7, 'dark');
      pen.face([[0.7, 0.6, 0.04], [1.3, 0.6, 0.04], [1.18, 0.6, 0.34], [1.05, 0.6, 0.22], [0.95, 0.6, 0.5], [0.82, 0.6, 0.24]], [0, 1, 0], 'fire', { isDetail: true });
      pen.box(0.04, 0, 1, 1.92, 0.68, 0.12, 'wood');
      pen.glow(1, 0.7, 0.3, 1.5);
    },
  },

  'coffee-table': {
    label: 'Coffee table',
    size: [1, 1],
    height: 0.6,
    build(pen) {
      pen.cylinder(0.5, 0.5, 0, 0.2, 0.05, 'woodDark');
      pen.cylinder(0.5, 0.5, 0.05, 0.05, 0.32, 'woodDark');
      pen.cylinder(0.5, 0.5, 0.37, 0.4, 0.06, 'wood');
      pen.box(0.3, 0.36, 0.43, 0.26, 0.2, 0.05, 'main', { isDetail: true });
      pen.cylinder(0.66, 0.6, 0.43, 0.06, 0.1, 'white', { isDetail: true });
    },
  },

  plant: {
    label: 'Potted plant',
    size: [1, 1],
    height: 1.3,
    colorRole: 'leaf',
    build(pen) {
      pen.cylinder(0.5, 0.5, 0, 0.16, 0.34, 'pot', { topR: 0.21, topColor: 'woodDark' });
      pen.line([[0.5, 0.5, 0.34], [0.5, 0.5, 0.8]], 'trunk', 2.4);
      pen.sphere(0.36, 0.56, 0.68, 0.19, 'main');
      pen.sphere(0.62, 0.42, 0.78, 0.2, 'main');
      pen.sphere(0.5, 0.5, 1, 0.23, 'main');
    },
  },

  'floor-lamp': {
    label: 'Floor lamp',
    size: [1, 1],
    height: 1.8,
    build(pen) {
      pen.cylinder(0.5, 0.5, 0, 0.18, 0.05, 'dark');
      pen.cylinder(0.5, 0.5, 0.05, 0.03, 1.25, 'dark');
      pen.cylinder(0.5, 0.5, 1.28, 0.27, 0.36, 'lamp', { topR: 0.17 });
      pen.glow(0.5, 0.5, 1.4, 1.7);
    },
  },

  cat: {
    label: 'Cat',
    size: [1, 1],
    height: 0.6,
    build(pen) {
      pen.line([[0.22, 0.45, 0.12], [0.14, 0.42, 0.3], [0.2, 0.42, 0.46]], 'main', 4);
      pen.box(0.25, 0.38, 0, 0.42, 0.22, 0.24, 'main');
      pen.box(0.6, 0.36, 0.16, 0.24, 0.26, 0.24, 'main');
      pen.taper(0.62, 0.38, 0.4, 0.08, 0.08, 0.1, 0.04, 'main');
      pen.taper(0.62, 0.52, 0.4, 0.08, 0.08, 0.1, 0.04, 'main');
      pen.side(0.84, 0.41, 0.29, 0.04, 0.05, 'dark');
      pen.side(0.84, 0.53, 0.29, 0.04, 0.05, 'dark');
    },
  },
};
