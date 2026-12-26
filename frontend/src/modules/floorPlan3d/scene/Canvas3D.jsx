import React, { useLayoutEffect, useRef } from 'react';
import { createRoot, extend } from '@react-three/fiber';
import { BoxGeometry, Color, ColorManagement, DirectionalLight, Group, HemisphereLight, Mesh, MeshLambertMaterial, MeshStandardMaterial, NeutralToneMapping, PlaneGeometry } from 'three';
import FailBoundary from '../../floorPlan/FailBoundary.jsx';
import { FOV } from './view.js';

// The three.js classes used as elements (<mesh>...); only these come into the bundle. Add new ones here.
// ColorManagement isn't one, but without it the library converts the colors a second time and they get too dark.
extend({ BoxGeometry, Color, ColorManagement, DirectionalLight, Group, HemisphereLight, Mesh, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry });

/**
 * The canvas of the 3D scene in `children`; it draws only when something changes.
 * Instead of React Three Fiber's <Canvas>: that one keeps its canvas element when React mounts it twice (StrictMode, in
 * development) and then sometimes throws away the graphics context in use. Here every mount has its own element.
 * Contexts of the page don't reach the scene: give it props.
 * @param {{ width: number, height: number }} size px
 * @param {object} quality see quality.js
 */
export default function Canvas3D({ size, quality, label, onFail, children }) {
  const hostRef = useRef(null);
  const rootRef = useRef(null);

  useLayoutEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0; // the arrow keys move the map
    canvas.setAttribute('role', 'img');
    hostRef.current.append(canvas);
    const root = createRoot(canvas);
    rootRef.current = { root, canvas };
    return () => {
      rootRef.current = null;
      root.unmount(); // also gives the graphics context back
      canvas.remove();
    };
  }, []);

  useLayoutEffect(() => {
    const { root, canvas } = rootRef.current;
    canvas.setAttribute('aria-label', label);
    if (!size.width || !size.height) return;
    root.configure({
      frameloop: 'demand',
      size: { ...size, top: 0, left: 0 },
      dpr: [1, quality.dpr],
      shadows: quality.shadows ? 'percentage' : false,
      camera: { fov: FOV, near: 1, far: 1500 }, // the depth is then fitted to the store (fitDepth)
      gl: { antialias: quality.antialias, toneMapping: NeutralToneMapping, powerPreference: 'high-performance' },
    });
    root.render(<FailBoundary onFail={onFail}>{children}</FailBoundary>);
  });

  return <div ref={hostRef} />;
}
