import { desert } from './desert.js';
import { harbor } from './harbor.js';
import { nature } from './nature.js';
import { room } from './room.js';
import { space } from './space.js';
import { village } from './village.js';

export const OBJECT_GROUPS = { nature, village, harbor, desert, room, space };

// Every object type by its key, e.g. OBJECT_TYPES.house
export const OBJECT_TYPES = Object.assign({}, ...Object.values(OBJECT_GROUPS));

export function colorRoleOf(type) {
  return OBJECT_TYPES[type].colorRole ?? 'main';
}
