const SHADOW_COLOR = '#2a2450';
const SHADOW_STRENGTH = 0.95;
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

export function nightTint(hex) {
  return mix(hex, NIGHT_COLOR, NIGHT_STRENGTH);
}
