export const space = {
  'glass-dome': {
    label: 'Glass dome',
    size: [3, 3],
    height: 2.1,
    build(pen) {
      pen.cylinder(1.5, 1.5, 0, 1.38, 0.28, 'white');
      pen.cylinder(1.5, 1.5, 0.28, 1.25, 0.08, 'main');
      pen.dome(1.5, 1.5, 0.36, 1.18, 'window');
      pen.box(1.2, 2.55, 0, 0.6, 0.35, 0.62, 'white');
      pen.front(1.32, 2.9, 0, 0.36, 0.5, 'dark');
    },
  },

  rocket: {
    label: 'Rocket',
    size: [2, 2],
    height: 3.8,
    build(pen) {
      pen.loft([[0.94, 0.15], [1.06, 0.15], [1.06, 0.7], [0.94, 0.7]], [[0.94, 0.55], [1.06, 0.55], [1.06, 0.7], [0.94, 0.7]], 0, 1, 'main');
      pen.loft([[0.15, 0.94], [0.7, 0.94], [0.7, 1.06], [0.15, 1.06]], [[0.55, 0.94], [0.7, 0.94], [0.7, 1.06], [0.55, 1.06]], 0, 1, 'main');
      pen.cylinder(1, 1, 0.12, 0.26, 0.2, 'metalDark', { topR: 0.32 });
      pen.cylinder(1, 1, 0.32, 0.36, 1.9, 'white', { topR: 0.4 });
      pen.cylinder(1, 1, 2.22, 0.4, 0.14, 'main');
      pen.cylinder(1, 1, 2.36, 0.4, 0.55, 'white', { topR: 0.24 });
      pen.cylinder(1, 1, 2.91, 0.24, 0.6, 'main', { topR: 0 });
      pen.sphere(1.24, 1.34, 1.75, 0.15, 'metalDark', { isDetail: true });
      pen.sphere(1.26, 1.36, 1.75, 0.1, 'window', { isDetail: true });
      pen.loft([[1.3, 0.94], [1.85, 0.94], [1.85, 1.06], [1.3, 1.06]], [[1.3, 0.94], [1.45, 0.94], [1.45, 1.06], [1.3, 1.06]], 0, 1, 'main');
      pen.loft([[0.94, 1.3], [1.06, 1.3], [1.06, 1.85], [0.94, 1.85]], [[0.94, 1.3], [1.06, 1.3], [1.06, 1.45], [0.94, 1.45]], 0, 1, 'main');
    },
  },

  habitat: {
    label: 'Habitat',
    size: [2, 2],
    height: 1.7,
    build(pen) {
      pen.box(0.1, 0.1, 0.1, 1.8, 1.8, 0.85, 'white');
      pen.taper(0.1, 0.1, 0.95, 1.8, 1.8, 0.3, 0.3, 'white');
      pen.front(0.1, 1.9, 0.66, 1.8, 0.12, 'main');
      pen.side(1.9, 0.1, 0.66, 1.8, 0.12, 'main');
      pen.front(0.3, 1.9, 0.1, 0.42, 0.5, 'metalDark');
      pen.front(1.05, 1.9, 0.28, 0.6, 0.28, 'window');
      pen.side(1.9, 0.4, 0.28, 0.42, 0.28, 'window');
      pen.side(1.9, 1.12, 0.28, 0.42, 0.28, 'window');
      pen.box(0.65, 0.65, 1.25, 0.4, 0.4, 0.18, 'metal');
      pen.line([[1.3, 0.8, 1.25], [1.3, 0.8, 1.75]], 'dark', 1.6);
      pen.sphere(1.3, 0.8, 1.77, 0.045, 'lamp');
    },
  },

  'solar-panel': {
    label: 'Solar panel',
    size: [2, 1],
    height: 1,
    build(pen) {
      const slope = [0, 0.55, 0.835];
      const at = (x, t) => [x, 0.14 + t * 0.72, 0.92 - t * 0.55];

      pen.box(0.95, 0.42, 0, 0.12, 0.12, 0.6, 'metal');
      pen.face([at(0.08, 0), at(1.92, 0), at(1.92, 1), at(0.08, 1)], slope, 'white');

      for (let column = 0; column < 4; column++) {
        for (let row = 0; row < 2; row++) {
          const x = 0.14 + column * 0.44;
          const t = 0.06 + row * 0.46;
          pen.face([at(x, t), at(x + 0.4, t), at(x + 0.4, t + 0.42), at(x, t + 0.42)], slope, 'panel', { isDetail: true });
        }
      }
    },
  },

  dish: {
    label: 'Antenna dish',
    size: [1, 1],
    height: 1.5,
    build(pen) {
      pen.taper(0.25, 0.25, 0, 0.5, 0.5, 0.25, 0.1, 'metalDark');
      pen.cylinder(0.5, 0.5, 0.25, 0.05, 0.6, 'metal');
      pen.cylinder(0.5, 0.5, 0.82, 0.06, 0.26, 'main', { topR: 0.42, topColor: 'white' });
      pen.line([[0.5, 0.5, 0.95], [0.5, 0.5, 1.42]], 'dark', 1.8);
      pen.sphere(0.5, 0.5, 1.42, 0.05, 'lamp');
    },
  },

  rover: {
    label: 'Rover',
    size: [2, 1],
    height: 1,
    build(pen) {
      for (const x of [0.3, 0.85, 1.4]) {
        pen.box(x, 0.12, 0, 0.32, 0.14, 0.32, 'dark');
      }

      pen.box(0.2, 0.2, 0.2, 1.6, 0.6, 0.26, 'white');
      pen.box(0.25, 0.25, 0.46, 0.55, 0.5, 0.2, 'metal');
      pen.box(1, 0.24, 0.46, 0.66, 0.52, 0.36, 'main');
      pen.side(1.66, 0.3, 0.54, 0.4, 0.2, 'window');
      pen.front(1.1, 0.76, 0.54, 0.44, 0.2, 'window');

      for (const x of [0.3, 0.85, 1.4]) {
        pen.box(x, 0.76, 0, 0.32, 0.14, 0.32, 'dark');
        pen.front(x + 0.1, 0.9, 0.1, 0.12, 0.12, 'metal');
      }
    },
  },

  tanks: {
    label: 'Tanks',
    size: [1, 1],
    height: 1.2,
    build(pen) {
      pen.cylinder(0.32, 0.66, 0, 0.2, 0.9, 'white');
      pen.dome(0.32, 0.66, 0.9, 0.2, 'main');
      pen.cylinder(0.72, 0.36, 0, 0.2, 0.6, 'white');
      pen.dome(0.72, 0.36, 0.6, 0.2, 'main');
    },
  },

  crystal: {
    label: 'Crystals',
    size: [1, 1],
    height: 1.2,
    build(pen) {
      const shard = (x, y, r, height) => {
        const ring = (scale) => [[x - r * scale, y - r * scale * 0.4], [x + r * scale * 0.4, y - r * scale], [x + r * scale, y + r * scale * 0.4], [x - r * scale * 0.4, y + r * scale]];
        pen.loft(ring(0.75), ring(1), 0, height * 0.65, 'main');
        pen.loft(ring(1), ring(0), height * 0.65, height, 'main');
      };

      shard(0.36, 0.34, 0.15, 0.75);
      shard(0.6, 0.45, 0.19, 1.15);
      shard(0.4, 0.74, 0.12, 0.5);
      pen.glow(0.5, 0.5, 0.5, 0.9);
    },
  },

  crater: {
    label: 'Crater',
    size: [2, 2],
    height: 0.2,
    hasShadow: false,
    build(pen) {
      pen.cylinder(1, 1, 0, 0.92, 0.14, 'moon', { topR: 0.74 });
      pen.disc(1, 1, 0.14, 0.62, 'crater');
      pen.disc(1.06, 1.06, 0.14, 0.42, 'soil', { isDetail: true });
    },
  },

  astronaut: {
    label: 'Astronaut',
    size: [1, 1],
    height: 0.9,
    build(pen) {
      pen.box(0.38, 0.36, 0.2, 0.26, 0.12, 0.32, 'metal');
      pen.box(0.39, 0.46, 0, 0.1, 0.12, 0.22, 'white');
      pen.box(0.53, 0.46, 0, 0.1, 0.12, 0.22, 'white');
      pen.box(0.38, 0.46, 0.2, 0.26, 0.15, 0.28, 'white');
      pen.front(0.44, 0.61, 0.28, 0.14, 0.09, 'main');
      pen.sphere(0.51, 0.52, 0.63, 0.15, 'white');
      pen.sphere(0.55, 0.6, 0.63, 0.09, 'visor');
    },
  },
};
