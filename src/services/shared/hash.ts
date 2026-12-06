/** Stable value in [0,1) derived from its arguments. Same inputs always give the same output. Used only by mock generators. */
export function h01(...parts: (string | number)[]) {
  let h = 2166136261
  for (const c of parts.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13
  return ((h >>> 0) % 100000) / 100000
}
