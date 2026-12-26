import React, { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Object3D, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Reflections of a bright room, for metal, glass and packages. */
function Reflections() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = generator.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.32;
    room.dispose();
    generator.dispose();
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** Daylight from the front left. The furniture stands still, so its shadows are drawn once (`places` = redraw them). */
export default function Lighting({ floor, places, quality }) {
  const { gl, invalidate } = useThree();
  const { width: w, height: h } = floor;
  const reach = Math.hypot(w, h) / 2 + 4;
  const aim = useMemo(() => new Object3D(), []);
  aim.position.set(w / 2, 0, h / 2);

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, invalidate, places, quality]);

  return (
    <>
      <hemisphereLight args={['#ffffff', '#cfd3c8', quality.standard ? 0.85 : 1.9]} />
      <primitive object={aim} />
      <directionalLight
        key={`${reach}/${quality.shadows}`}
        target={aim}
        color="#fff6e6"
        intensity={quality.standard ? 2.2 : 1.8}
        position={[w / 2 - reach * 0.55, reach * 1.35, h / 2 + reach * 0.75]}
        castShadow={quality.shadows}
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-near={0.1}
        shadow-camera-far={reach * 4}
        shadow-normalBias={0.06}
        shadow-bias={-0.0004}
        shadow-intensity={0.62}
      />
      {quality.standard && <Reflections />}
    </>
  );
}
