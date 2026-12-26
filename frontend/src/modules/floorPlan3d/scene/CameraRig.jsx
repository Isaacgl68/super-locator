import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils } from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import turnOutside from './turnOutside.js';
import { FRONT, MAX_POLAR, MIN_DISTANCE, MIN_POLAR, ViewMove, applyView, currentView, fitDepth, viewOf, viewOfFound } from './view.js';

const HEIGHT = 4; // of the furniture, to have it all in view
const FAR_AWAY = 1.25; // how far one can go: times the distance that shows the whole floor
const FOUND_POLAR = { min: MathUtils.degToRad(30), max: MathUtils.degToRad(60) }; // looking at what was found
const margins = ({ width }) => (width < 500 ? { x: 14, top: 64, bottom: 28 } : { x: 48, top: 44, bottom: 36 });

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The camera and how it is moved: by hand (map controls), by the buttons (the handle given to `onReady`) and by itself to
 * the whole floor or to what was found. Until the user moves it, it also follows the size of the canvas.
 * @param {object} floor its size
 * @param {object|null} foundBox the box around what was found (see viewOf); null = show the whole floor
 * @param {() => void} onMove the camera moves
 */
export default function CameraRig({ floor, foundBox, onReady, onMove }) {
  const { camera, gl, size, invalidate } = useThree();
  // auto = the camera shows what it chose itself; azimuth = the side it then shows the whole floor from
  const state = useRef({ move: null, auto: true, started: false, azimuth: 0 }).current;
  const controls = useMemo(() => new MapControls(camera), [camera]);

  const whole = useCallback((azimuth) => viewOf(
    { left: 0, right: floor.width, top: 0, bottom: floor.height, height: HEIGHT }, size, { ...FRONT, azimuth }, margins(size),
  ), [floor.width, floor.height, size]);
  const farthest = useMemo(() => Math.max(whole(0).distance, whole(Math.PI / 2).distance) * FAR_AWAY, [whole]);

  // Before the controls are connected (below)
  useEffect(() => turnOutside(controls, camera, gl.domElement, { width: floor.width, height: floor.height }),
    [controls, camera, gl, floor.width, floor.height]);

  useEffect(() => {
    controls.connect(gl.domElement);
    controls.listenToKeyEvents(gl.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.14;
    controls.zoomToCursor = true;
    controls.zoomSpeed = 1.4;
    controls.rotateSpeed = 0.6;
    controls.minPolarAngle = MIN_POLAR;
    controls.maxPolarAngle = MAX_POLAR;
    controls.minDistance = MIN_DISTANCE;
    const onStart = () => {
      state.move = null;
      state.auto = false;
    };
    const onChange = () => invalidate();
    controls.addEventListener('start', onStart);
    controls.addEventListener('change', onChange);
    return () => {
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('change', onChange);
      controls.stopListenToKeyEvents();
      controls.disconnect();
    };
  }, [controls, gl, invalidate, state]);

  useEffect(() => { controls.maxDistance = farthest; }, [controls, farthest]);

  // Where it goes by itself: to what was found, from the side the user looks from, else to the whole store.
  const automatic = (turn = 0) => {
    if (!foundBox) return whole(state.azimuth);
    const { polar, azimuth } = state.started ? state.move?.to ?? currentView(camera, controls.target) : FRONT;
    const angles = { polar: MathUtils.clamp(polar, FOUND_POLAR.min, FOUND_POLAR.max), azimuth: azimuth + turn };
    const view = viewOfFound(foundBox, size, angles, margins(size));
    return { ...view, distance: Math.min(view.distance, farthest) };
  };

  const goTo = (view, ms) => {
    if (calm()) {
      state.move = null;
      applyView(camera, controls.target, view);
    } else {
      state.move = new ViewMove(currentView(camera, controls.target), view, performance.now(), ms);
    }
    invalidate();
  };

  // Another floor, something found, or the search cleared
  useLayoutEffect(() => {
    state.azimuth = 0;
    const view = automatic();
    if (!state.started) {
      // Opens from above, like the flat map, and leans down to the front view
      applyView(camera, controls.target, { ...view, polar: MIN_POLAR });
    }
    goTo(view, state.started ? undefined : 950);
    state.started = true;
    state.auto = true;
  }, [floor.id, foundBox]); // eslint-disable-line react-hooks/exhaustive-deps

  // Another canvas size: keep showing the same, until the user has moved the camera
  useLayoutEffect(() => {
    if (!state.auto) return;
    const view = automatic();
    if (state.move) state.move = new ViewMove(currentView(camera, controls.target), view, performance.now());
    else applyView(camera, controls.target, view);
    invalidate();
  }, [size]); // eslint-disable-line react-hooks/exhaustive-deps

  // For the buttons. A second press while it still moves goes on from where the first one ends.
  useEffect(() => {
    const from = () => state.move?.to ?? currentView(camera, controls.target);
    const byHand = (view) => {
      state.auto = false;
      goTo(view, 320);
    };
    onReady({
      zoomBy: (k) => {
        const view = from();
        byHand({ ...view, distance: MathUtils.clamp(view.distance / k, MIN_DISTANCE, farthest) });
      },
      turnBy: (degrees) => {
        const turn = MathUtils.degToRad(degrees);
        if (state.auto) { // still all in view from the other side
          state.azimuth += turn;
          goTo(automatic(turn), 450);
          return;
        }
        const view = from();
        byHand({ ...view, azimuth: view.azimuth + turn });
      },
      stats: () => ({ ...gl.info.render }), // draw calls and triangles of the last frame, for tests
      front: () => {
        state.azimuth = 0;
        goTo(whole(0));
        state.auto = !foundBox; // else a new canvas size would go back to what was found
      },
    });
    return () => onReady(null);
  }, [camera, gl, controls, whole, farthest, foundBox, onReady]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(() => {
    const { target } = controls;
    if (state.move) {
      const view = state.move.at(performance.now());
      applyView(camera, target, view);
      if (view.done) state.move = null;
      invalidate();
    } else {
      controls.update();
      // Keep looking at the store
      const x = MathUtils.clamp(target.x, 0, floor.width);
      const z = MathUtils.clamp(target.z, 0, floor.height);
      if (x !== target.x || z !== target.z) {
        camera.position.x += x - target.x;
        camera.position.z += z - target.z;
        target.x = x;
        target.z = z;
      }
    }
    fitDepth(camera, floor);
    camera.updateMatrixWorld();
    const place = camera.matrixWorld.elements.join();
    if (place !== state.place) {
      if (state.place) onMove();
      state.place = place;
    }
  }, -2); // before the labels, which follow the camera

  return null;
}
