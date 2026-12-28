// Where the way starts and ends: the entrance, and in front of what was found.
import { center, partitionSpans } from '../floorEditor/viewer.js';
import { facingOf } from '../floorPlan3d/furniture/facing.js'; // pure math, doesn't bring three.js

const ENTRANCE = '2029';
const FLAT = [ENTRANCE, '2030', '2046', '2047']; // gates, floor signs, ceiling banners: one walks through, on or under them
const INSIDE = 5; // from the entrance gate into the store: in 3D the gate's sign doesn't hide the figure
const FRONT = 1; // where one stands before a shelf
const NEAR = 2; // farther from the front than this = something stands before it

export const blocksOf = (items) => items.filter((item) => !FLAT.includes(item.type));

/** A point of a plan item: `along` its width and `out` to its front (the bottom of the unturned item), from its middle. */
function pointOf(item, along, out) {
  const c = center(item);
  const angle = (item.rotation * Math.PI) / 180;
  return {
    x: c.x + along * Math.cos(angle) - out * Math.sin(angle),
    y: c.y + along * Math.sin(angle) + out * Math.cos(angle),
  };
}

/** Where the user is at first: just inside the entrance, else (no entrance on the plan) in the middle of the front. */
export function startOf(map, items) {
  const { width, height } = map.floor;
  const gate = items.find((item) => item.type === ENTRANCE);
  if (!gate) return map.nearest(width / 2, height - INSIDE);
  const sides = [1, -1].map((side) => pointOf(gate, 0, side * (gate.height / 2 + INSIDE)));
  const toMiddle = (p) => Math.hypot(p.x - width / 2, p.y - height / 2);
  const inside = toMiddle(sides[0]) < toMiddle(sides[1]) ? sides[0] : sides[1];
  return map.nearest(inside.x, inside.y);
}

/** The found partitions of an item from its left edge, as [from, to]; those next to each other are one. */
function foundRuns(item, ids) {
  const runs = [];
  let open = null;
  for (const { partition, x, width } of partitionSpans(item)) {
    if (!ids.has(partition.id)) open = null;
    else if (open) open[1] = x + width;
    else runs.push(open = [x, x + width]);
  }
  return runs;
}

/**
 * Where one can go for what was found: the middle of each found part, at its front (a shelf with an aisle on both sides: at both).
 * @param {Map<string, Set<string>>} spots plan item id → partition ids
 * @returns {{ x: number, y: number, facing: number, cell: number, distance: number }[]} see WalkMap.distancesTo; facing = the direction away from the shelf
 *   (radians, 0 = to the bottom of the plan); distance = from right before the shelf to the nearest place where one can stand
 */
export function goalsOf(map, items, spots) {
  const facing = facingOf(items, map.floor);
  return items.filter((item) => spots.has(item.id)).flatMap((item) => {
    const { front, open } = facing.get(item.id);
    const angle = (item.rotation * Math.PI) / 180;
    return foundRuns(item, spots.get(item.id)).flatMap(([from, to]) => {
      const along = (from + to) / 2 - item.width / 2;
      const sides = [front, -front].map((side) => {
        const stand = pointOf(item, along, side * (item.height / 2 + FRONT));
        const at = map.nearest(stand.x, stand.y);
        return at && { ...pointOf(item, along, (side * item.height) / 2), facing: Math.atan2(-Math.sin(angle) * side, Math.cos(angle) * side), cell: at.cell, distance: at.distance };
      }).filter(Boolean);
      if (!sides.length) return [];
      if (open) return sides.filter((s) => s.distance < NEAR);
      // Normally the front; the other side only when one can't get there
      return [sides[0].distance < NEAR ? sides[0] : sides.reduce((a, b) => (b.distance < a.distance ? b : a))];
    });
  });
}
