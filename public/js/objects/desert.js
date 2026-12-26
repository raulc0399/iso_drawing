export const desert = {
  pyramid: {
    label: 'Pyramid',
    size: [3, 3],
    height: 2.4,
    build(pen) {
      const steps = 6;

      for (let step = 0; step < steps; step++) {
        const inset = 0.05 + step * 0.24;
        pen.box(inset, inset, step * 0.36, 3 - 2 * inset, 3 - 2 * inset, 0.36, step === steps - 1 ? 'main' : 'stone');
      }

      pen.front(1.3, 2.95, 0, 0.4, 0.34, 'dark');
    },
  },

  temple: {
    label: 'Temple',
    size: [3, 2],
    height: 2.2,
    build(pen) {
      const columns = [0.42, 0.96, 1.5, 2.04, 2.58];

      pen.box(0.05, 0.05, 0, 2.9, 1.9, 0.14, 'stone');
      pen.box(0.15, 0.15, 0.14, 2.7, 1.7, 0.12, 'stone');
      pen.box(0.45, 0.4, 0.26, 2.1, 0.95, 1, 'stoneDark');
      pen.front(1.3, 1.35, 0.26, 0.4, 0.75, 'dark');
      pen.cylinder(2.58, 0.45, 0.26, 0.11, 1, 'wall');
      pen.cylinder(2.58, 1.02, 0.26, 0.11, 1, 'wall');

      for (const x of columns) {
        pen.cylinder(x, 1.6, 0.26, 0.11, 1, 'wall');
      }

      pen.box(0.2, 0.2, 1.26, 2.6, 1.6, 0.18, 'wall');
      pen.gable(0.15, 0.15, 1.44, 2.7, 1.7, 0.6, 'main', 'wall');
    },
  },

  arch: {
    label: 'Arch',
    size: [3, 1],
    height: 2.1,
    build(pen) {
      pen.box(0.15, 0.2, 0, 0.65, 0.6, 1.45, 'wall');
      pen.box(2.2, 0.2, 0, 0.65, 0.6, 1.45, 'wall');
      pen.box(0.8, 0.2, 1.2, 1.4, 0.6, 0.25, 'wall');
      pen.box(0.08, 0.14, 1.45, 2.84, 0.72, 0.18, 'main');
      pen.box(0.2, 0.2, 1.63, 1.9, 0.6, 0.35, 'wall');
      pen.front(0.27, 0.8, 0.3, 0.4, 0.75, 'stoneDark');
      pen.front(2.32, 0.8, 0.3, 0.4, 0.75, 'stoneDark');
    },
  },

  column: {
    label: 'Column',
    size: [1, 1],
    height: 1.9,
    build(pen) {
      pen.box(0.2, 0.2, 0, 0.6, 0.6, 0.14, 'stone');
      pen.cylinder(0.5, 0.5, 0.14, 0.21, 1.45, 'wall', { topR: 0.18 });
      pen.box(0.22, 0.22, 1.59, 0.56, 0.56, 0.16, 'main');
    },
  },

  'broken-column': {
    label: 'Broken column',
    size: [1, 1],
    height: 0.9,
    build(pen) {
      pen.box(0.05, 0.2, 0, 0.6, 0.6, 0.14, 'stone');
      pen.cylinder(0.35, 0.5, 0.14, 0.21, 0.55, 'wall', { topR: 0.19, topColor: 'stoneDark' });
      pen.cylinder(0.82, 0.5, 0, 0.15, 0.2, 'wall', { topColor: 'stoneDark' });
    },
  },

  obelisk: {
    label: 'Obelisk',
    size: [1, 1],
    height: 2.6,
    build(pen) {
      pen.box(0.15, 0.15, 0, 0.7, 0.7, 0.18, 'stone');
      pen.taper(0.27, 0.27, 0.18, 0.46, 0.46, 2, 0.08, 'wall');
      pen.taper(0.35, 0.35, 2.18, 0.3, 0.3, 0.32, 0.15, 'main');
      pen.front(0.42, 0.72, 0.6, 0.14, 0.14, 'stoneDark');
      pen.front(0.42, 0.7, 0.95, 0.14, 0.14, 'stoneDark');
      pen.front(0.43, 0.68, 1.3, 0.14, 0.14, 'stoneDark');
    },
  },

  tent: {
    label: 'Tent',
    size: [2, 2],
    height: 1.5,
    build(pen) {
      pen.box(0.2, 0.2, 0, 1.6, 1.6, 0.6, 'cloth');
      pen.front(0.4, 1.8, 0, 0.24, 0.6, 'main');
      pen.front(1.36, 1.8, 0, 0.24, 0.6, 'main');
      pen.front(0.8, 1.8, 0, 0.4, 0.5, 'dark');
      pen.side(1.8, 0.4, 0, 0.24, 0.6, 'main');
      pen.side(1.8, 1.36, 0, 0.24, 0.6, 'main');
      pen.taper(0.08, 0.08, 0.6, 1.84, 1.84, 0.8, 0.92, 'main');
      pen.line([[1, 1, 1.38], [1, 1, 1.65]], 'woodDark', 2);
    },
  },

  urns: {
    label: 'Urns',
    size: [1, 1],
    height: 0.7,
    build(pen) {
      for (const [x, y, scale] of [[0.35, 0.32, 1], [0.7, 0.55, 0.8], [0.38, 0.75, 0.65]]) {
        pen.cylinder(x, y, 0, 0.08 * scale, 0.3 * scale, 'main', { topR: 0.17 * scale });
        pen.cylinder(x, y, 0.3 * scale, 0.17 * scale, 0.18 * scale, 'main', { topR: 0.07 * scale });
        pen.cylinder(x, y, 0.48 * scale, 0.07 * scale, 0.08 * scale, 'main', { topR: 0.1 * scale, topColor: 'dark' });
      }
    },
  },
};
