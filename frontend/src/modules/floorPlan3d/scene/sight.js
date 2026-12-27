import { Box3, Matrix4, Ray, Vector3 } from 'three';

const THROUGH = ['2029', '2030', '2046', '2047']; // gates, floor signs, ceiling banners: they hide nothing
const LESS = 0.3; // what stands right at the edge of something isn't hidden by it

const ray = new Ray();
const hit = new Vector3();
const end = new Vector3();

/** What hides what in the store, for one who stands in it: one box per plan item. */
export default class Sight {
  /** @param {object[]} places from buildFurniture */
  constructor(places) {
    this.blocks = places.filter(({ item }) => !THROUGH.includes(String(item.type))).map(({ item, frame, height }) => {
      const [x, z] = [item.width, item.height].map((side) => Math.max(0.05, side / 2 - LESS));
      return { id: item.id, inverse: new Matrix4().copy(frame).invert(), box: new Box3(new Vector3(-x, 0, -z), new Vector3(x, height, z)) };
    });
  }

  /** Can a point of a plan item (`id`: it doesn't hide its own) be seen from another point? */
  sees(from, to, id) {
    return this.blocks.every((block) => {
      if (block.id === id) return true;
      ray.origin.copy(from).applyMatrix4(block.inverse);
      end.copy(to).applyMatrix4(block.inverse);
      const distance = ray.direction.subVectors(end, ray.origin).length();
      ray.direction.divideScalar(distance || 1);
      return !ray.intersectBox(block.box, hit) || hit.distanceTo(ray.origin) >= distance;
    });
  }
}
