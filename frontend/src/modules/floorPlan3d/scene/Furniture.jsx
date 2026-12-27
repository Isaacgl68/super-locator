import React, { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { cartOnScreen } from './flight.js';
import Labels from './labels.js';
import { makeFrames, pinsOf } from './highlight.js';
import Sight from './sight.js';

const LONG = 5; // units, of a plan item: one who stands beside it doesn't see its middle, so its name can be near its ends too
const TO_END = 0.35; // of its length, from its middle

/** Where the name of a plan item can be: over its middle, over its ends. */
function nameSpots({ item: { width, height: depth }, frame, height }) {
  const length = Math.max(width, depth);
  return (length > LONG ? [0, TO_END, -TO_END] : [0])
    .map((k) => new Vector3(width >= depth ? k * length : 0, height + 0.25, width >= depth ? 0 : k * length).applyMatrix4(frame));
}

/** The furniture's instanced meshes; pale where nothing was found. */
export function Furniture({ batch, meshes, spots }) {
  const { invalidate } = useThree();
  useEffect(() => {
    batch.highlight(spots);
    invalidate();
  }, [batch, spots, invalidate]);
  return meshes.map((mesh) => <primitive key={mesh.name} object={mesh} />);
}

/** Red frames around what was found. `through` = also faintly through what stands before them. */
export function FoundFrames({ parts, through }) {
  const frames = useMemo(() => makeFrames(parts), [parts]);
  useEffect(() => () => frames.dispose(), [frames]);
  return frames.meshes.slice(0, through ? 2 : 1).map((mesh, i) => <primitive key={i} object={mesh} />);
}

/** The names of the furniture, and pins on what was found. `isDriving` = seen over the cart: no names of what is hidden; `onlyFound` = no other names. */
export function Names({ places, types, parts, isDriving, onlyFound }) {
  const { camera, size, invalidate } = useThree();
  const labels = useMemo(() => new Labels(places.map((place) => ({ item: place.item, spots: nameSpots(place) })).map(({ item, spots }) => ({
    id: item.id,
    text: item.name || types[item.type]?.name || '',
    color: types[item.type]?.color ?? '#90A4AE',
    spots,
    length: Math.max(item.width, item.height),
  })).filter((n) => n.text)), [places, types]);
  useEffect(() => () => labels.dispose(), [labels]);

  useEffect(() => {
    labels.setFound(pinsOf(parts));
    invalidate();
  }, [labels, parts, invalidate]);

  const sight = useMemo(() => new Sight(places), [places]);
  const seen = useMemo(() => (isDriving ? { sight, cart: cartOnScreen(size) } : { onlyFound }), [isDriving, onlyFound, sight, size]);
  useEffect(() => invalidate(), [seen, invalidate]);
  useFrame(() => { if (labels.update(camera, size, seen)) invalidate(); }, -1); // after the camera has moved
  return <primitive object={labels.mesh} />;
}
