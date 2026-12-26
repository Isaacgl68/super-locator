import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, Euler, IcosahedronGeometry, InstancedMesh, Matrix4,
  MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Quaternion, Vector3,
} from 'three';

// All the furniture is made of a few shapes in a few materials. Every part is one instance, so a whole store is
// drawn with one call per shape + material instead of one per part.

/** Shapes of size 1 around their middle; parts scale them. */
const makeGeometry = {
  box: () => new BoxGeometry(1, 1, 1),
  cylinder: (q) => new CylinderGeometry(0.5, 0.5, 1, q.singleProducts ? 9 : 6),
  ball: (q) => new IcosahedronGeometry(0.5, q.singleProducts ? 1 : 0),
  // A quarter of a pipe, along x: from the front edge at the bottom up and back to the top (curved glass)
  arc: () => {
    const g = new CylinderGeometry(1, 1, 1, 8, 1, true, 0, Math.PI / 2);
    g.rotateZ(Math.PI / 2);
    g.rotateX(-Math.PI / 2);
    return fitToUnit(g);
  },
};

/** Moves and scales a geometry into the box of size 1 around the middle. */
function fitToUnit(g) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  g.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2);
  g.scale(1 / (max.x - min.x), 1 / (max.y - min.y), 1 / (max.z - min.z));
  return g;
}

const makeMaterial = {
  matte: (q) => (q.standard ? new MeshStandardMaterial({ roughness: 0.85 }) : new MeshLambertMaterial()),
  gloss: (q) => (q.standard ? new MeshStandardMaterial({ roughness: 0.42 }) : new MeshLambertMaterial()),
  metal: (q) => (q.standard ? new MeshStandardMaterial({ roughness: 0.32, metalness: 0.75 }) : new MeshLambertMaterial()),
  glass: (q) => {
    const look = { transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide };
    return q.standard ? new MeshStandardMaterial({ ...look, roughness: 0.08, metalness: 0.1 }) : new MeshLambertMaterial(look);
  },
  light: () => new MeshBasicMaterial(), // lamps and screens
};

const PALE = new Color('#dfe5e0');
const PALE_AMOUNT = 0.86;

const position = new Vector3();
const scale = new Vector3();
const rotation = new Quaternion();
const euler = new Euler();
const matrix = new Matrix4();
const color = new Color();

/** Collects parts, then makes the instanced meshes. */
export default class PartBatch {
  groups = new Map(); // `${shape}-${material}` → { shape, material, matrices, colors, owners }
  meshes = [];

  /**
   * @param {Matrix4} frame where the piece of furniture stands
   * @param {object} part shape, material, middle (x, y, z), size (w, h, d), turn (rx, ry, rz), color
   * @param {{ itemId: string, partitionId: string|null }} owner partitionId null = belongs to the whole item
   */
  add(frame, { shape, material, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, color: c }, owner) {
    const key = `${shape}-${material}`;
    let group = this.groups.get(key);
    if (!group) this.groups.set(key, group = { shape, material, matrices: [], colors: [], owners: [] });
    matrix.compose(position.set(x, y, z), rotation.setFromEuler(euler.set(rx, ry, rz)), scale.set(w, h, d)).premultiply(frame);
    group.matrices.push(...matrix.elements);
    color.set(c);
    group.colors.push(color.r, color.g, color.b);
    group.owners.push(owner);
  }

  build(quality) {
    const geometries = {};
    const materials = {};
    this.meshes = [...this.groups.values()].map((group) => {
      const geometry = geometries[group.shape] ??= makeGeometry[group.shape](quality);
      const material = materials[group.material] ??= makeMaterial[group.material](quality);
      const mesh = new InstancedMesh(geometry, material, group.owners.length);
      mesh.instanceMatrix.array.set(group.matrices);
      mesh.name = `${group.shape}-${group.material}`;
      const solid = group.material !== 'glass' && group.material !== 'light';
      mesh.castShadow = quality.shadows && solid;
      mesh.receiveShadow = quality.shadows && solid;
      mesh.frustumCulled = false; // it is all over the floor
      mesh.matrixAutoUpdate = false;
      mesh.userData = { colors: new Float32Array(group.colors), owners: group.owners };
      group.matrices = group.colors = null;
      return mesh;
    });
    this.disposables = [...Object.values(geometries), ...Object.values(materials)];
    this.highlight(null);
    return this.meshes;
  }

  /** Keep the colors of what was found and turn the rest pale. @param {Map<string, Set<string>>|null} spots null = all in color */
  highlight(spots) {
    for (const mesh of this.meshes) {
      const { colors, owners } = mesh.userData;
      owners.forEach(({ itemId, partitionId }, i) => {
        color.fromArray(colors, i * 3);
        const found = spots?.get(itemId);
        if (spots && !(found && (partitionId === null || found.has(partitionId)))) color.lerp(PALE, PALE_AMOUNT);
        mesh.setColorAt(i, color);
      });
      mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    this.meshes.forEach((m) => m.dispose());
    this.disposables?.forEach((d) => d.dispose());
  }
}
