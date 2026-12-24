// Plan item geometry, all in grid units.
//
// A plan item is a `width` x `height` rectangle whose unrotated top-left corner
// is at (`x`, `y`), rotated by `rotation` degrees (clockwise) around its center.
//
// The API still sends `rotation` as a boolean meaning "turned 90°, and (x, y) is
// the top-left of the turned box". fromApiPlanItem converts that to the model
// above, keeping the item where it was.

export function fromApiPlanItem(p) {
  if (typeof p.rotation === 'number') return p;
  if (!p.rotation) return { ...p, rotation: 0 };
  return {
    ...p,
    x: p.x + (p.height - p.width) / 2,
    y: p.y + (p.width - p.height) / 2,
    rotation: 90,
  };
}

/**
 * The part of a plan item each partition takes: { partition, x, width } (grid units, x from the unrotated left edge).
 * Partitions sit side by side along the width; each gets width / sum of widths.
 */
export function partitionSpans(item) {
  const parts = item.partitions ?? [];
  const total = parts.reduce((sum, p) => sum + p.width, 0);
  if (!(total > 0)) return [];
  let acc = 0;
  return parts.map((partition) => {
    const x = (acc / total) * item.width;
    acc += partition.width;
    return { partition, x, width: (partition.width / total) * item.width };
  });
}

export function center(p) {
  return { x: p.x + p.width / 2, y: p.y + p.height / 2 };
}

/** Half size of the axis-aligned box around a rotated width x height rectangle. */
export function halfExtents(width, height, rotation) {
  const r = (rotation * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  return { x: (c * width + s * height) / 2, y: (s * width + c * height) / 2 };
}

const round6 = (v) => Math.round(v * 1e6) / 1e6;

/**
 * Snap an item's center so its axis-aligned bounding box starts on a grid line,
 * and keep that box inside the floor (when it fits).
 */
export function snapCenter(cx, cy, width, height, rotation, floor) {
  const e = halfExtents(width, height, rotation);
  let x = Math.round(cx - e.x) + e.x;
  let y = Math.round(cy - e.y) + e.y;
  if (floor?.width) x = clamp(x, e.x, floor.width - e.x);
  if (floor?.height) y = clamp(y, e.y, floor.height - e.y);
  return { x: round6(x), y: round6(y) };
}

/** Model fields (x, y = unrotated top-left) from a center point and a size. */
export function fromCenter(cx, cy, width, height) {
  return { x: round6(cx - width / 2), y: round6(cy - height / 2), width, height };
}

export function normalizeAngle(deg) {
  const d = round6(((deg % 360) + 360) % 360);
  return d === 360 ? 0 : d;
}

function clamp(v, min, max) {
  return max < min ? (min + max) / 2 : Math.min(max, Math.max(min, v));
}
