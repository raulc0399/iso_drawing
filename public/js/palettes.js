const BASE_COLORS = {
  wall: '#f3e6d0',
  wood: '#b98256',
  woodDark: '#7a4f38',
  stone: '#c2bdb4',
  stoneDark: '#96918c',
  metal: '#b3bec8',
  metalDark: '#66748a',
  trunk: '#8a5f43',
  dark: '#3d3b4f',
  white: '#fbf9f4',
  cloth: '#f4ebdc',
  straw: '#ecc65a',
  flower: '#ee7d92',
  leafy: '#6d9f6b',
  pot: '#c9714e',
  panel: '#31518f',
  crater: '#a29fb6',
  visor: '#e9a93c',
  window: '#a6d4e2',
  lamp: '#fff0b8',
  fire: '#f58a3c',

  grass: '#a3cb74',
  path: '#e6cf9f',
  water: '#62b9cf',
  foam: '#dff4f5',
  planks: '#cb9a6a',
  sand: '#f0d79b',
  paving: '#ddd2bd',
  floor: '#d9ab7a',
  rug: '#c8605a',
  moon: '#c3c0d2',
  pad: '#8b93a6',
  soil: '#a3724f',
  wallpaper: '#e9dcc6',
  skirting: '#fbf6ea',
};

function definePalette(label, background, main, leaf, colors = {}) {
  return { label, background, main, leaf, colors: { ...BASE_COLORS, ...colors } };
}

const GREENS = ['#5f9e5b', '#7fb35a', '#4a8a63', '#9bbf56', '#6ba377'];

export const PALETTES = {
  village: {
    meadow: definePalette('Meadow', '#cfe6ea', ['#d9604a', '#e08a45', '#c24d58', '#5f86a8', '#8c5a72'], GREENS),
    autumn: definePalette('Autumn', '#f3dcc3', ['#8f4a3b', '#5d6f7c', '#b5653a', '#6e4a5e', '#a83f3f'], ['#e08b3a', '#d4622f', '#e8b144', '#b9503a', '#a8a04a'], { grass: '#cdbb63', path: '#ead7ae' }),
    winter: definePalette('Winter', '#c9d6ea', ['#4f6d9a', '#b5525c', '#3f7f84', '#7a6aa0', '#c98a4b'], ['#4c7d74', '#5f9288', '#3f6b70', '#86aba3', '#6c9a9b'], { grass: '#f2f6fa', path: '#d5dce6', water: '#9ccbe0', soil: '#8c7f86', straw: '#e8d9a0' }),
  },
  harbor: {
    nordic: definePalette('Nordic', '#d5e3e6', ['#c9483f', '#e6a93e', '#3f6f94', '#4d8a72', '#ece4d4'], GREENS, { grass: '#9dbd79', paving: '#cfcdc8' }),
    lagoon: definePalette('Lagoon', '#fbe2d0', ['#f0805f', '#f4bd55', '#2f9c95', '#e35d7a', '#5a7fc0'], ['#4fa37a', '#7dbb6a', '#3c8d7f', '#a7c65c', '#62ad8f'], { water: '#4cc4c1', grass: '#b5d07a' }),
    storm: definePalette('Storm', '#bcc6d2', ['#a8463f', '#d39a4a', '#38556f', '#58707c', '#d8d4ca'], ['#4e7a62', '#648a68', '#3f6a5e', '#7d9a68', '#5a8474'], { water: '#4b7f98', grass: '#8ba678', soil: '#7d6a60' }),
  },
  desert: {
    noon: definePalette('Noon', '#fbe9c8', ['#c9563c', '#2f8f8b', '#e39a3b', '#8d4f6d', '#4a76a8'], ['#5b9a5f', '#7cab55', '#478a6b', '#97b358', '#639f74'], { stone: '#e3c790', stoneDark: '#b8965f', wall: '#f2e0b6' }),
    canyon: definePalette('Canyon', '#f6cdb3', ['#a63f3a', '#3b7f8c', '#d98936', '#74406a', '#e0b04a'], ['#6f9455', '#8aa254', '#577f5a', '#a3a855', '#6d9a6c'], { sand: '#e9a873', stone: '#d48a5c', stoneDark: '#a45f41', wall: '#efc598', paving: '#dcb08a', soil: '#96503a' }),
    moonstone: definePalette('Moonstone', '#dcd9ec', ['#5b62a8', '#c0607c', '#3f8d95', '#d39a56', '#7d5a96'], ['#4f8f85', '#6aa38c', '#3f7a7c', '#8bb092', '#5b9a96'], { sand: '#e4d9d6', stone: '#c5bfd0', stoneDark: '#938ca8', wall: '#efe9ec', paving: '#cfc6d2', soil: '#8a7590' }),
  },
  room: {
    warm: definePalette('Warm', '#f2d9cf', ['#d56a4e', '#e3a84a', '#5c8f88', '#8a5f86', '#4f6f9d'], GREENS, { wallpaper: '#f3dfc0', rug: '#b8564f' }),
    mint: definePalette('Mint', '#dbe9e0', ['#ef8d72', '#3f8f86', '#f2c25d', '#5f78a8', '#d86f8c'], ['#4f9a6d', '#76b275', '#3b8568', '#97c077', '#5ea886'], { wallpaper: '#bfe0d2', floor: '#e2bd8d', rug: '#f0dfb6' }),
    midnight: definePalette('Midnight', '#c8c7de', ['#e0785a', '#f0b95a', '#6fa3a0', '#a883b8', '#d8d2e6'], ['#5b9c85', '#7bb090', '#46867c', '#9abf94', '#68a896'], { wallpaper: '#6a6fa0', skirting: '#8a8fc0', floor: '#a87a62', rug: '#454a80' }),
  },
  space: {
    lunar: definePalette('Lunar', '#d3d3e6', ['#e8643f', '#3f7fc4', '#f0b13f', '#38a39a', '#b0559a'], ['#59a884', '#7cc08a', '#3f9088', '#a2cc82', '#66b39c'], { soil: '#8d88a6' }),
    mars: definePalette('Mars', '#f7d8c4', ['#3f8fa8', '#f0c04a', '#e9e2d6', '#7a4f8f', '#3f6f5f'], ['#5fa37a', '#7fb577', '#46897a', '#a3c07a', '#66a88c'], { moon: '#e0835a', crater: '#bd6446', soil: '#9c4b38', stone: '#c9775a' }),
    ice: definePalette('Ice', '#cfe8ee', ['#e85f7a', '#4a68c0', '#f2a24a', '#7f5fc0', '#2f9fb0'], ['#4fa8a0', '#74bfb0', '#3b8f98', '#9ad0bc', '#5fb3b0'], { moon: '#e6f1f5', crater: '#bcd6e2', soil: '#86a6c0', stone: '#c4dbe6' }),
  },
};
