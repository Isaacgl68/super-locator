import { Matrix4 } from 'three';
import { center, partitionSpans } from '../../floorEditor/viewer.js';
import { doorFridge, freezerChest, openFridge } from './cold.js';
import { checkoutLane, kiosk, selfCheckout } from './checkout.js';
import { facingOf } from './facing.js';
import { flowerStand, glassCounter, produceTable } from './fresh.js';
import { M, Piece } from './kit.js';
import { banner, block, board, door, floorSign, hangingRack, laundry, lockers, pegboard, promoStand, queueDivider, table } from './other.js';
import { basketStand, cartBay, desk, gate, sensor } from './service.js';
import { shelving, wineRack } from './shelving.js';

const FALLBACK_COLOR = '#90A4AE'; // as in the 2D map

/**
 * Plan item type id → [builder, options]. `height` (grid units = half meters) is also where the name and the pin go.
 * `twoSided` = one that stands in the open with an aisle on both sides gets two fronts.
 */
const SHELF = { height: 3.6, twoSided: true };
const FURNITURE = {
  2000: [shelving, SHELF],
  2001: [openFridge, { height: 4.1 }],
  2002: [freezerChest, { height: 1.75 }],
  2003: [checkoutLane, { height: 3.5 }],
  2004: [shelving, { ...SHELF, height: 2.8, levels: 3 }],
  2005: [shelving, { height: 3, levels: 3, ends: true }],
  2006: [produceTable, { height: 2, twoSided: true }],
  2007: [glassCounter, { height: 2.5, food: 'bakery', body: M.wood }],
  2008: [glassCounter, { height: 2.5, food: 'meat' }],
  2009: [glassCounter, { height: 2.5, food: 'fish' }],
  2010: [glassCounter, { height: 2.5, food: 'deli' }],
  2011: [glassCounter, { height: 2.5, food: 'hot', body: M.grey }],
  2012: [glassCounter, { height: 2.3, food: 'salad', body: M.woodLight }],
  2013: [doorFridge, { height: 4.1 }],
  2014: [wineRack, { height: 3.6 }],
  2015: [doorFridge, { height: 4.1 }],
  2016: [shelving, { height: 3, levels: 4, frame: M.dark, board: M.grey, twoSided: true }],
  2017: [shelving, { height: 4, levels: 5, ends: true, cross: true, plinth: M.white }],
  2018: [shelving, { height: 2.9, levels: 3, frame: M.black, board: M.white, back: '#f3dfe8', ends: true, lit: true, twoSided: true }],
  2019: [shelving, { ...SHELF, back: '#e4efd9' }],
  2020: [shelving, { ...SHELF, back: '#f2e3cc' }],
  2021: [shelving, SHELF],
  2022: [laundry, { height: 1.8 }],
  2023: [shelving, { ...SHELF, levels: 3 }],
  2024: [pegboard, { height: 3.6 }],
  2025: [promoStand, { height: 3 }],
  2026: [kiosk, { height: 3 }],
  2027: [flowerStand, { height: 2.2 }],
  2028: [desk, { height: 2.2 }],
  2029: [gate, { height: 5 }],
  2030: [gate, { height: 5 }],
  2031: [sensor, { height: 3 }],
  2032: [door, { height: 4.2 }],
  2033: [lockers, { height: 3.6, body: M.white }],
  2034: [lockers, { height: 3.6 }],
  2035: [table, { height: 1.5 }],
  2036: [cartBay, { height: 2 }],
  2037: [basketStand, { height: 2 }],
  2038: [kiosk, { height: 4, thin: true, size: 1 }],
  2039: [kiosk, { height: 2.6, thin: true, size: 0.4 }],
  2040: [selfCheckout, { height: 3 }],
  2041: [kiosk, { height: 3.6 }],
  2042: [board, { height: 3.6 }],
  2043: [promoStand, { height: 3 }],
  2044: [table, { height: 2, chairs: false }],
  2045: [queueDivider, { height: 2 }],
  2046: [floorSign, { height: 0.1 }],
  2047: [banner, { height: 5.5 }],
  2048: [hangingRack, { height: 3 }],
  2049: [shelving, SHELF],
};
const UNKNOWN = [block, { height: 2 }];

const turnAround = new Matrix4().makeRotationY(Math.PI);

/**
 * Builds all the furniture of a floor into a batch.
 * @returns {object[]} where each plan item stands: { item, frame (Matrix4: the middle of it on the floor, x = its width), height, spans }
 */
export function buildFurniture(batch, { items, floor, types, detailed }) {
  const facing = facingOf(items, floor);
  return items.map((item) => {
    const [build, options] = FURNITURE[item.type] ?? UNKNOWN;
    const { front, open, exit } = facing.get(item.id);
    const { x, y } = center(item);
    const { width: w, height: d } = item;
    // The plan turns clockwise seen from above
    const frame = new Matrix4().makeRotationY((-item.rotation * Math.PI) / 180).setPosition(x, 0, y);
    // From the left edge of the unturned item to its middle
    const parts = partitionSpans(item);
    const spans = (parts.length ? parts : [{ x: 0, width: w, partition: { id: '' } }])
      .map((s) => ({ x0: s.x - w / 2, x1: s.x + s.width - w / 2, id: s.partition.id }));
    const mirrored = spans.map((s) => ({ ...s, x0: -s.x1, x1: -s.x0 })).reverse();

    const twoSided = options.twoSided && open;
    for (const side of twoSided ? [1, -1] : [front]) {
      const own = frame.clone();
      if (side < 0) own.multiply(turnAround);
      if (twoSided) own.multiply(new Matrix4().makeTranslation(0, 0, d / 4));
      build(new Piece(batch, {
        frame: own,
        w,
        d: twoSided ? d / 2 : d,
        spans: side < 0 ? mirrored : spans,
        accent: types[item.type]?.color ?? FALLBACK_COLOR,
        exit: exit * side,
        detailed,
        itemId: item.id,
      }), options);
    }
    return { item, frame, height: options.height, spans };
  });
}
