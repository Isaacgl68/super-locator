import React, { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import Labels from './labels.js';
import { makeFrames, pinsOf } from './highlight.js';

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

/** The names of the furniture, and pins on what was found. `onlyFound` = no other names. */
export function Names({ places, types, parts, onlyFound }) {
  const { camera, size, invalidate } = useThree();
  const labels = useMemo(() => new Labels(places.map(({ item, frame, height }) => ({
    id: item.id,
    text: item.name || types[item.type]?.name || '',
    color: types[item.type]?.color ?? '#90A4AE',
    x: frame.elements[12],
    y: height + 0.25,
    z: frame.elements[14],
    length: Math.max(item.width, item.height),
  })).filter((n) => n.text)), [places, types]);
  useEffect(() => () => labels.dispose(), [labels]);

  useEffect(() => {
    labels.setFound(pinsOf(parts));
    invalidate();
  }, [labels, parts, invalidate]);

  useFrame(() => { if (labels.update(camera, size, onlyFound)) invalidate(); }, -1); // after the camera has moved
  return <primitive object={labels.mesh} />;
}
