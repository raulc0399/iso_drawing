export const nature = {
  tree: {
    label: 'Tree',
    size: [1, 1],
    height: 1.7,
    colorRole: 'leaf',
    build(pen) {
      pen.cylinder(0.5, 0.5, 0, 0.07, 0.6, 'trunk');
      pen.sphere(0.38, 0.56, 0.85, 0.27, 'main');
      pen.sphere(0.52, 0.48, 1.12, 0.36, 'main');
    },
  },

  pine: {
    label: 'Pine',
    size: [1, 1],
    height: 1.8,
    colorRole: 'leaf',
    build(pen) {
      pen.cylinder(0.5, 0.5, 0, 0.07, 0.3, 'trunk');
      pen.cylinder(0.5, 0.5, 0.25, 0.38, 0.7, 'main', { topR: 0 });
      pen.cylinder(0.5, 0.5, 0.65, 0.3, 0.65, 'main', { topR: 0 });
      pen.cylinder(0.5, 0.5, 1.05, 0.21, 0.6, 'main', { topR: 0 });
    },
  },

  bush: {
    label: 'Bush',
    size: [1, 1],
    height: 0.6,
    colorRole: 'leaf',
    build(pen) {
      pen.sphere(0.35, 0.45, 0.2, 0.2, 'main');
      pen.sphere(0.62, 0.4, 0.22, 0.22, 'main');
      pen.sphere(0.52, 0.65, 0.18, 0.18, 'main');
      pen.sphere(0.62, 0.52, 0.36, 0.035, 'white', { isDetail: true });
      pen.sphere(0.4, 0.62, 0.3, 0.035, 'white', { isDetail: true });
    },
  },

  rock: {
    label: 'Rock',
    size: [1, 1],
    height: 0.6,
    build(pen) {
      pen.loft([[0.15, 0.25], [0.6, 0.12], [0.85, 0.45], [0.55, 0.7], [0.2, 0.6]], [[0.3, 0.3], [0.52, 0.24], [0.62, 0.42], [0.5, 0.52], [0.32, 0.48]], 0, 0.5, 'stone');
      pen.loft([[0.5, 0.65], [0.75, 0.6], [0.88, 0.78], [0.65, 0.9]], [[0.6, 0.7], [0.72, 0.68], [0.76, 0.76], [0.66, 0.8]], 0, 0.22, 'stone', { isDetail: true });
    },
  },

  palm: {
    label: 'Palm',
    size: [1, 1],
    height: 1.9,
    colorRole: 'leaf',
    build(pen) {
      const crown = [0.5, 0.5, 1.5];
      const tips = [[-0.1, 0.35], [0.35, -0.1], [0.95, 0.05], [0.05, 0.95], [1.1, 0.6], [0.65, 1.1]];

      pen.cylinder(0.5, 0.5, 0, 0.09, 1.5, 'trunk', { topR: 0.05 });

      for (const [x, y] of tips) {
        const middle = [(crown[0] + x) / 2, (crown[1] + y) / 2];
        const spread = [(y - crown[1]) * 0.22, (crown[0] - x) * 0.22];
        const leaf = [crown, [middle[0] + spread[0], middle[1] + spread[1], 1.72], [x, y, 1.2], [middle[0] - spread[0], middle[1] - spread[1], 1.6]];
        pen.face(leaf, [0.3, 0.5, 0.81], 'main');
      }

      pen.sphere(0.54, 0.58, 1.44, 0.06, 'woodDark', { isDetail: true });
    },
  },

  cactus: {
    label: 'Cactus',
    size: [1, 1],
    height: 1.2,
    colorRole: 'leaf',
    build(pen) {
      pen.box(0.2, 0.44, 0.45, 0.25, 0.12, 0.12, 'main');
      pen.box(0.2, 0.44, 0.57, 0.12, 0.12, 0.28, 'main');
      pen.box(0.41, 0.41, 0, 0.18, 0.18, 1.1, 'main');
      pen.box(0.59, 0.44, 0.3, 0.22, 0.12, 0.12, 'main');
      pen.box(0.69, 0.44, 0.42, 0.12, 0.12, 0.34, 'main');
      pen.sphere(0.5, 0.5, 1.13, 0.06, 'flower', { isDetail: true });
    },
  },

  stairs: {
    label: 'Stairs',
    size: [1, 1],
    height: 0.5,
    build(pen) {
      const steps = 4;

      for (let step = 0; step < steps; step++) {
        pen.box(0.1, step / steps, 0, 0.8, 1 / steps, (0.5 * (steps - step)) / steps, 'stone');
      }
    },
  },

  lamp: {
    label: 'Street lamp',
    size: [1, 1],
    height: 1.5,
    build(pen) {
      pen.cylinder(0.5, 0.5, 0, 0.09, 0.1, 'dark');
      pen.cylinder(0.5, 0.5, 0.1, 0.035, 1, 'dark');
      pen.taper(0.42, 0.42, 1.1, 0.16, 0.16, 0.2, -0.04, 'lamp');
      pen.taper(0.35, 0.35, 1.3, 0.3, 0.3, 0.14, 0.15, 'dark');
      pen.glow(0.5, 0.5, 1.2, 1.3);
    },
  },
};
