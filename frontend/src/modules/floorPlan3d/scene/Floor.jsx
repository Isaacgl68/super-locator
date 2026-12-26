import React, { useEffect, useMemo } from 'react';
import { CanvasTexture, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';

const WALL_HEIGHT = 5.6;
const WALL_COLOR = '#f1efe7';
const STRIPE_COLOR = '#7fb28c';
const GATE_TYPES = ['2029', '2030']; // entrance and exit: the wall is open there
const GATE_REACH = 2.5; // how near to a wall a gate must be to open it

/** Large light floor tiles: 4 x 4 of them, repeated. */
function makeTiles() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const shades = ['#dbd9d1', '#dfddd6', '#d7d5cd', '#dcdad3'];
  const tile = size / 4;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = shades[(i * 7 + (i >> 2)) % 4];
    ctx.fillRect((i % 4) * tile, (i >> 2) * tile, tile, tile);
  }
  ctx.strokeStyle = '#c5c3ba';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.strokeRect(i * tile, -4, tile, size + 8);
    ctx.strokeRect(-4, i * tile, size + 8, tile);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Parts of a wall from 0 to `length` that are left between the openings [[from, to]]. */
function between(length, openings) {
  const parts = [];
  let at = 0;
  for (const [from, to] of [...openings].sort((a, b) => a[0] - b[0])) {
    if (from > at) parts.push([at, from]);
    at = Math.max(at, to);
  }
  if (at < length) parts.push([at, length]);
  return parts;
}

/** The four walls as { x, z (middle), length, turn }, with openings at the gates. */
function wallsOf(floor, places) {
  const { width: w, height: h } = floor;
  const gates = places.filter(({ item }) => GATE_TYPES.includes(item.type)).map(({ item, frame }) => {
    const [x, z] = [frame.elements[12], frame.elements[14]];
    return { x, z, half: item.width / 2, alongX: Math.abs(frame.elements[0]) > 0.7 };
  });
  const open = (alongX, near, along) => gates.filter((g) => g.alongX === alongX && near(g)).map((g) => [along(g) - g.half, along(g) + g.half]);
  const reach = GATE_REACH;
  // turn: a plane looks to +z; each wall looks into the store
  return [
    ...between(w, open(true, (g) => g.z < reach, (g) => g.x)).map(([a, b]) => ({ x: (a + b) / 2, z: 0, length: b - a, turn: 0 })),
    ...between(w, open(true, (g) => h - g.z < reach, (g) => g.x)).map(([a, b]) => ({ x: (a + b) / 2, z: h, length: b - a, turn: Math.PI })),
    ...between(h, open(false, (g) => g.x < reach, (g) => g.z)).map(([a, b]) => ({ x: 0, z: (a + b) / 2, length: b - a, turn: Math.PI / 2 })),
    ...between(h, open(false, (g) => w - g.x < reach, (g) => g.z)).map(([a, b]) => ({ x: w, z: (a + b) / 2, length: b - a, turn: -Math.PI / 2 })),
  ];
}

/** Soft dark patches where the furniture touches the floor, all in one mesh. */
function makePatches(places) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.filter = 'blur(5px)';
  ctx.fillStyle = 'black';
  ctx.fillRect(11, 11, 42, 42);
  const texture = new CanvasTexture(canvas);
  const material = new MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.34, depthWrite: false });
  const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mesh = new InstancedMesh(geometry, material, places.length);
  const m = new Matrix4();
  places.forEach(({ item, frame }, i) => {
    // The dark part of the picture is 2/3 of it; a little of it shows around the furniture
    m.makeScale((item.width + 0.5) * 1.5, 1, (item.height + 0.5) * 1.5).setPosition(0, 0.02, 0).premultiply(frame);
    mesh.setMatrixAt(i, m);
  });
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.dispose = () => { texture.dispose(); material.dispose(); geometry.dispose(); };
  return mesh;
}

/** The store itself: floor, walls (seen from the inside only, so they never hide the store) and the shade under the furniture. */
export default function Floor({ floor, places, quality }) {
  const { width: w, height: h } = floor;
  const tiles = useMemo(() => {
    const texture = makeTiles();
    texture.repeat.set(w / 8, h / 8);
    return texture;
  }, [w, h]);
  useEffect(() => () => tiles.dispose(), [tiles]);
  const patches = useMemo(() => makePatches(places), [places]);
  useEffect(() => () => patches.dispose(), [patches]);
  const walls = useMemo(() => wallsOf(floor, places), [floor, places]);
  const Material = quality.standard ? 'meshStandardMaterial' : 'meshLambertMaterial';

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[w / 2, 0, h / 2]} receiveShadow={quality.shadows}>
        <planeGeometry args={[w, h]} />
        {quality.standard ? <meshStandardMaterial map={tiles} roughness={0.55} /> : <meshLambertMaterial map={tiles} />}
      </mesh>
      {/* The slab it stands on */}
      <mesh position={[w / 2, -0.42, h / 2]}>
        <boxGeometry args={[w + 0.7, 0.8, h + 0.7]} />
        <Material color="#c9cfca" />
      </mesh>
      <primitive object={patches} />
      {walls.map(({ x, z, length, turn }) => (
        <group key={`${x}/${z}/${turn}`} position={[x, 0, z]} rotation-y={turn}>
          <mesh position={[0, WALL_HEIGHT / 2, 0]} receiveShadow={quality.shadows}>
            <planeGeometry args={[length, WALL_HEIGHT]} />
            <Material color={WALL_COLOR} />
          </mesh>
          <mesh position={[0, WALL_HEIGHT - 0.55, 0.02]}>
            <planeGeometry args={[length, 0.4]} />
            <Material color={STRIPE_COLOR} />
          </mesh>
          {/* A low edge that is seen from all sides */}
          <mesh position={[0, 0.1, -0.12]}>
            <boxGeometry args={[length + 0.24, 0.24, 0.22]} />
            <Material color="#aab5ad" side={DoubleSide} />
          </mesh>
        </group>
      ))}
    </>
  );
}
