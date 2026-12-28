// What is on the shopping list, where it is, and what is near enough to grab. Pure math, in grid units (half a meter).
import { center } from '../floorEditor/viewer.js';
import { goalsOf } from '../walk/places.js';

const CHECKOUTS = ['2003', '2040']; // plan item types: checkout lane, self checkout
const NEAR = 2; // one can stand right before the shelf
const GRAB = 4.5; // how far one can reach: the cart is before the walker
export const SLOW_FROM = 7; // the cart goes slowly from here on, to have time to grab
export const GRAB_S = 1.5; // how long the hand takes to put a product in the cart
const ARRIVE = 3.5; // from a checkout
const LOOK_STEP = 0.25;
const BESIDE = 0.8; // of a shelf's front: may still count as furniture on the walk map

export function shuffled(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Random products of the store, each on another plan item.
 * @param {import('../walk/walkMap.js').default} map
 * @param {{ planItems: object[], spotIndex: object, catalog: object }} plan the floor editor's store
 * @returns {{ id: string, name: string, category: string|null, places: { x: number, y: number, facing: number, itemId: string }[] }[]}
 *   places = everywhere it is, at the front of the shelf; fewer than `count` when there aren't enough
 */
export function chooseGoods(map, { planItems, spotIndex, catalog }, count, random) {
  const goods = [];
  const taken = new Set(); // plan items
  for (const [id, spots] of shuffled([...spotIndex.onProduct], random)) {
    if (goods.length >= count) break;
    const product = catalog.products.get(id);
    if (!product || [...spots.keys()].some((itemId) => taken.has(itemId))) continue;
    const places = [...spots].flatMap(([itemId, ids]) => goalsOf(map, planItems, new Map([[itemId, ids]]))
      .filter((g) => g.distance < NEAR)
      .map(({ x, y, facing }) => ({ x, y, facing, itemId })));
    if (!places.length) continue;
    spots.forEach((_, itemId) => taken.add(itemId));
    goods.push({ id, name: product.name, category: catalog.categories.get(product.categoryId)?.name ?? null, places });
  }
  return goods;
}

/** The plan items where one pays. */
export const checkoutsOf = (planItems) => planItems.filter((item) => CHECKOUTS.includes(String(item.type)));

/** How far a point is from a plan item; 0 = in it. */
function distanceTo(item, { x, y }) {
  const c = center(item);
  const angle = (item.rotation * Math.PI) / 180;
  const [dx, dy] = [x - c.x, y - c.y];
  const along = Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle)) - item.width / 2;
  const out = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle)) - item.height / 2;
  return Math.hypot(Math.max(0, along), Math.max(0, out));
}

export const isAtCheckout = (checkouts, at) => checkouts.some((item) => distanceTo(item, at) < ARRIVE);

/** How far a product is from one who stands at a point; null = farther than `most`, behind the shelf, or something stands between. */
export function reachOf(map, place, at, most = GRAB) {
  const [dx, dy] = [at.x - place.x, at.y - place.y];
  const distance = Math.hypot(dx, dy);
  if (distance > most || dx * Math.sin(place.facing) + dy * Math.cos(place.facing) <= 0) return null;
  for (let d = BESIDE; d < distance; d += LOOK_STEP) {
    if (map.freeAt(place.x + (dx * d) / distance, place.y + (dy * d) / distance) <= 0) return null;
  }
  return distance;
}
