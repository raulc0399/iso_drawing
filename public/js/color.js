const SHADOW_COLOR = '#2a2450';
const SHADOW_STRENGTH = 0.95;
const DEEPEN_STRENGTH = 0.85;
const NIGHT_COLOR = '#1a2660';
const NIGHT_STRENGTH = 0.5;

function toChannels(hex) {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

export function mix(hexA, hexB, amount) {
  const a = toChannels(hexA);
  const b = toChannels(hexB);

  return '#' + a.map((value, i) => Math.round(value + (b[i] - value) * amount).toString(16).padStart(2, '0')).join('');
}

// light: 1 = fully lit, lower values move the color towards the shadow color.
export function shade(hex, light) {
  return mix(hex, SHADOW_COLOR, Math.max(0, 1 - light) * SHADOW_STRENGTH);
}

// Darkens without greying the color, for the flat colors of themes with outlines.
export function deepen(hex, light) {
  const strength = 1 - Math.max(0, 1 - light) * DEEPEN_STRENGTH;

  return '#' + toChannels(hex).map((value) => Math.round(Math.min(255, value * strength)).toString(16).padStart(2, '0')).join('');
}

export function nightTint(hex) {
  return mix(hex, NIGHT_COLOR, NIGHT_STRENGTH);
}
