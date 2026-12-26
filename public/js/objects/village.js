export const village = {
  house: {
    label: 'House',
    size: [2, 2],
    height: 2.1,
    build(pen) {
      pen.box(0.15, 0.2, 0, 1.7, 1.6, 1, 'wall');
      pen.front(0.35, 1.8, 0, 0.42, 0.72, 'woodDark');
      pen.front(1.1, 1.8, 0.38, 0.45, 0.4, 'window');
      pen.side(1.85, 0.45, 0.38, 0.38, 0.4, 'window');
      pen.side(1.85, 1.15, 0.38, 0.38, 0.4, 'window');
      pen.box(0.45, 0.5, 1.2, 0.26, 0.26, 0.95, 'stone');
      pen.gable(0.08, 0.05, 1, 1.84, 1.9, 1, 'main', 'wall');
      pen.side(1.93, 0.88, 1.18, 0.24, 0.28, 'window');
    },
  },

  'tall-house': {
    label: 'Tall house',
    size: [1, 2],
    height: 2.8,
    build(pen) {
      pen.box(0.1, 0.12, 0, 0.8, 1.76, 0.85, 'stone');
      pen.box(0.06, 0.08, 0.85, 0.88, 1.84, 0.9, 'wall');
      pen.front(0.3, 1.88, 0, 0.36, 0.62, 'woodDark');
      pen.front(0.3, 1.92, 1.1, 0.36, 0.42, 'window');
      pen.side(0.9, 0.35, 0.25, 0.4, 0.4, 'window');
      pen.side(0.9, 1.15, 0.25, 0.4, 0.4, 'window');
      pen.side(0.94, 0.35, 1.1, 0.4, 0.42, 'window');
      pen.side(0.94, 1.15, 1.1, 0.4, 0.42, 'window');
      pen.taper(0, 0, 1.75, 1, 2, 1, 0.5, 'main');
    },
  },

  church: {
    label: 'Church',
    size: [3, 2],
    height: 3.6,
    build(pen) {
      pen.box(0.12, 0.35, 0, 0.95, 1.3, 2.1, 'wall');
      pen.front(0.42, 1.65, 1.35, 0.34, 0.5, 'window');
      pen.side(1.07, 0.85, 1.5, 0.3, 0.4, 'dark');
      pen.taper(0.05, 0.28, 2.1, 1.1, 1.44, 1.5, 0.55, 'main');
      pen.box(1.07, 0.3, 0, 1.75, 1.4, 0.95, 'wall');
      pen.front(1.3, 1.7, 0.25, 0.24, 0.5, 'window');
      pen.front(1.82, 1.7, 0.25, 0.24, 0.5, 'window');
      pen.front(2.34, 1.7, 0.25, 0.24, 0.5, 'window');
      pen.side(2.82, 0.78, 0, 0.44, 0.75, 'woodDark');
      pen.gable(1.07, 0.18, 0.95, 1.82, 1.64, 0.85, 'main', 'wall');
    },
  },

  windmill: {
    label: 'Windmill',
    size: [2, 2],
    height: 2.8,
    build(pen) {
      const hub = [1, 1.5, 1.95];
      const reach = 0.95;
      const width = 0.24;

      pen.taper(0.3, 0.3, 0, 1.4, 1.4, 1.75, 0.22, 'wall');
      pen.front(0.8, 1.7, 0, 0.4, 0.65, 'woodDark', { isDetail: true });
      pen.side(1.58, 0.85, 0.9, 0.3, 0.35, 'window');
      pen.taper(0.42, 0.42, 1.75, 1.16, 1.16, 0.85, 0.58, 'main');

      for (const [dx, dz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        const tip = [hub[0] + dx * reach * 0.7, hub[1], hub[2] + dz * reach * 0.7];
        const edge = [-dz * width, 0, dx * width];
        const start = [hub[0] + dx * 0.12, hub[1], hub[2] + dz * 0.12];

        pen.face([start, tip, [tip[0] + edge[0], tip[1], tip[2] + edge[2]], [start[0] + edge[0], start[1], start[2] + edge[2]]], [0, 1, 0], 'cloth');
        pen.line([hub, tip], 'woodDark', 2.2);
      }

      pen.sphere(...hub, 0.07, 'woodDark');
    },
  },

  well: {
    label: 'Well',
    size: [1, 1],
    height: 1.2,
    build(pen) {
      pen.cylinder(0.5, 0.5, 0, 0.32, 0.36, 'stone', { topColor: 'stoneDark' });
      pen.disc(0.5, 0.5, 0.36, 0.23, 'water', { isDetail: true });
      pen.box(0.2, 0.46, 0.3, 0.07, 0.07, 0.55, 'woodDark');
      pen.box(0.74, 0.46, 0.3, 0.07, 0.07, 0.55, 'woodDark');
      pen.gable(0.1, 0.15, 0.82, 0.8, 0.7, 0.36, 'main', 'wood');
    },
  },

  stall: {
    label: 'Market stall',
    size: [2, 1],
    height: 1.2,
    build(pen) {
      const stripes = 6;
      const stripeWidth = 1.8 / stripes;

      pen.box(0.15, 0.12, 0, 0.06, 0.06, 1.12, 'woodDark');
      pen.box(1.79, 0.12, 0, 0.06, 0.06, 1.12, 'woodDark');
      pen.box(0.15, 0.3, 0, 1.7, 0.45, 0.42, 'wood');

      for (let i = 0; i < 5; i++) {
        pen.sphere(0.35 + i * 0.32, 0.55, 0.49, 0.08, i % 2 ? 'flower' : 'straw', { isDetail: true });
      }

      pen.box(0.15, 0.84, 0, 0.06, 0.06, 0.85, 'woodDark');
      pen.box(1.79, 0.84, 0, 0.06, 0.06, 0.85, 'woodDark');

      for (let i = 0; i < stripes; i++) {
        const x = 0.1 + i * stripeWidth;
        pen.face([[x, 0.08, 1.15], [x + stripeWidth, 0.08, 1.15], [x + stripeWidth, 0.95, 0.82], [x, 0.95, 0.82]], [0, 0.35, 0.94], i % 2 ? 'cloth' : 'main');
      }
    },
  },

  fence: {
    label: 'Fence',
    size: [2, 1],
    height: 0.5,
    build(pen) {
      pen.box(0, 0.48, 0.14, 2, 0.05, 0.08, 'wood');
      pen.box(0, 0.48, 0.32, 2, 0.05, 0.08, 'wood');

      for (let i = 0; i < 5; i++) {
        pen.box(0.06 + i * 0.44, 0.5, 0, 0.1, 0.08, 0.48, 'wood');
      }
    },
  },

  hay: {
    label: 'Hay bales',
    size: [1, 1],
    height: 0.8,
    build(pen) {
      pen.box(0.1, 0.15, 0, 0.8, 0.34, 0.36, 'straw');
      pen.box(0.22, 0.22, 0.36, 0.56, 0.32, 0.32, 'straw');
      pen.box(0.1, 0.55, 0, 0.8, 0.34, 0.36, 'straw');
      pen.front(0.28, 0.89, 0, 0.05, 0.36, 'wood');
      pen.front(0.66, 0.89, 0, 0.05, 0.36, 'wood');
    },
  },
};
